import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import type { AdminAnnouncement } from '../../lib/types';

const post = (
  id: string,
  title: string,
  state: AdminAnnouncement['state'],
  publishOn: string | null,
  extra: Partial<AdminAnnouncement> = {},
): AdminAnnouncement => ({
  id,
  title,
  body: `${title}, in full.`,
  publishOn,
  pinned: false,
  visibility: 'public',
  category: 'community',
  state,
  ...extra,
});

const ROWS = [
  post('draft-1', 'Yard sale', 'draft', null, {
    body: null,
    visibility: null,
    category: null,
  }),
  post('scheduled-1', 'Holiday lights', 'scheduled', '2026-12-05'),
  post('announcement-1', 'Pool closure', 'published', '2026-09-03'),
];

const fetchAdminAnnouncements = vi.fn().mockResolvedValue(ROWS);
const saveAnnouncement = vi.fn().mockResolvedValue(undefined);

vi.mock('../../lib/admin', () => ({
  deleteAnnouncement: vi.fn(),
  fetchAdminAnnouncements: (...args: unknown[]) =>
    fetchAdminAnnouncements(...args),
  saveAnnouncement: (...args: unknown[]) => saveAnnouncement(...args),
}));

import AnnouncementsManager from './AnnouncementsManager';

// 10 a.m. in Raleigh on 6 December 2026: the Association Day is the 6th.
beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['Date'],
    now: Date.parse('2026-12-06T15:00:00Z'),
  });
  saveAnnouncement.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

/** A new announcement with every field filled in, ready to go out. */
function fillComplete() {
  type('Title', 'Holiday party');
  type('Message', 'At the clubhouse.');
  fireEvent.change(screen.getByRole('combobox', { name: 'Visibility' }), {
    target: { value: 'public' },
  });
  fireEvent.change(screen.getByRole('combobox', { name: 'Category' }), {
    target: { value: 'community' },
  });
}

async function openEditor(title?: string) {
  render(<AnnouncementsManager />);
  const edit = await screen.findByRole('button', {
    name: 'Edit announcement: Pool closure',
  });
  if (title)
    fireEvent.click(
      title === 'Pool closure'
        ? edit
        : screen.getByRole('button', { name: `Edit announcement: ${title}` }),
    );
}

/** The editor's action buttons, in order. */
function actions(): string[] {
  const form = screen.getByLabelText('Title').closest('form') as HTMLElement;
  return within(form)
    .getAllByRole('button')
    .map((b) => b.textContent ?? '');
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('AnnouncementsManager', () => {
  it('names each row action with the announcement title', async () => {
    await openEditor();
    expect(
      screen.getByRole('button', { name: 'Delete announcement: Pool closure' }),
    ).toBeInTheDocument();
  });

  it('shows each row’s state: Draft, “Scheduled · Dec 5” or Published', async () => {
    await openEditor();
    const rowOf = (title: string) =>
      screen
        .getByRole('button', { name: `Edit announcement: ${title}` })
        .closest('.list-row') as HTMLElement;
    expect(within(rowOf('Yard sale')).getByText('Draft')).toBeInTheDocument();
    expect(
      within(rowOf('Holiday lights')).getByText('Scheduled · Dec 5'),
    ).toBeInTheDocument();
    expect(
      within(rowOf('Pool closure')).getByText('Published'),
    ).toBeInTheDocument();
  });

  it('shows each row’s category, or that a draft has none yet', async () => {
    await openEditor();
    const rowOf = (title: string) =>
      screen
        .getByRole('button', { name: `Edit announcement: ${title}` })
        .closest('.list-row') as HTMLElement;
    expect(within(rowOf('Pool closure')).getByText('Community')).toBeTruthy();
    expect(within(rowOf('Yard sale')).getByText('No category')).toBeTruthy();
  });

  it('starts a new announcement on “Choose a category”, with the four categories', async () => {
    await openEditor();
    const select = screen.getByRole('combobox', { name: 'Category' });
    expect(select).toHaveValue('');
    expect(
      within(select)
        .getAllByRole('option', { hidden: true })
        .map((o) => [
          o.getAttribute('value'),
          o.textContent,
          o.hasAttribute('disabled'),
        ]),
    ).toEqual([
      ['', 'Choose a category', true],
      ['meetings', 'Meetings', false],
      ['forms', 'Forms', false],
      ['community', 'Community', false],
      ['general', 'General', false],
    ]);
  });

  it('starts a new announcement with no visibility, so nothing defaults to Public', async () => {
    await openEditor();
    expect(screen.getByRole('combobox', { name: 'Visibility' })).toHaveValue(
      '',
    );
  });

  it('offers Save draft, Publish now and Schedule for a new announcement', async () => {
    await openEditor();
    expect(actions()).toEqual(['Save draft', 'Publish now', 'Schedule']);
  });

  it('saves a draft with only a title', async () => {
    await openEditor();
    type('Title', 'Spring yard sale');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await vi.waitFor(() => expect(saveAnnouncement).toHaveBeenCalled());
    expect(saveAnnouncement.mock.calls[0]).toEqual([
      'save',
      {
        title: 'Spring yard sale',
        body: '',
        pinned: false,
        visibility: '',
        category: '',
      },
      undefined,
    ]);
  });

  it.each([
    ['Publish now', 'Message'],
    ['Publish now', 'Visibility'],
    ['Publish now', 'Category'],
    ['Schedule', 'Message'],
    ['Schedule', 'Visibility'],
    ['Schedule', 'Category'],
  ])(
    'sends nothing on %s while the %s is blank, and says what is missing',
    async (button, blank) => {
      await openEditor();
      fillComplete();
      // Back to blank: the selects' blank option is disabled, so set it directly.
      if (blank === 'Message') type('Message', '');
      else
        fireEvent.change(screen.getByRole('combobox', { name: blank }), {
          target: { value: '' },
        });
      type('Schedule for', '2026-12-20');
      fireEvent.click(screen.getByRole('button', { name: button }));
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(saveAnnouncement).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent(
        'needs a message, a visibility and a category',
      );
    },
  );

  it('schedules a new announcement for the chosen day', async () => {
    await openEditor();
    type('Title', 'Holiday party');
    type('Message', 'At the clubhouse.');
    fireEvent.change(screen.getByRole('combobox', { name: 'Visibility' }), {
      target: { value: 'homeowner' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Category' }), {
      target: { value: 'community' },
    });
    type('Schedule for', '2026-12-20');
    fireEvent.click(screen.getByRole('button', { name: 'Schedule' }));
    await vi.waitFor(() => expect(saveAnnouncement).toHaveBeenCalled());
    expect(saveAnnouncement.mock.calls[0]).toEqual([
      'schedule',
      expect.objectContaining({
        title: 'Holiday party',
        visibility: 'homeowner',
        category: 'community',
        publishOn: '2026-12-20',
      }),
      undefined,
    ]);
  });

  it.each([
    ['no day', ''],
    ['an earlier day', '2026-12-05'],
  ])('sends nothing on Schedule with %s', async (_label, day) => {
    await openEditor();
    fillComplete();
    type('Schedule for', day);
    fireEvent.click(screen.getByRole('button', { name: 'Schedule' }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(saveAnnouncement).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a day');
  });

  it('publishes now when the day picked to schedule is today', async () => {
    await openEditor();
    fillComplete();
    type('Schedule for', '2026-12-06');
    fireEvent.click(screen.getByRole('button', { name: 'Schedule' }));
    await vi.waitFor(() => expect(saveAnnouncement).toHaveBeenCalled());
    const [action, fields] = saveAnnouncement.mock.calls[0];
    expect(action).toBe('publish');
    expect(fields).not.toHaveProperty('publishOn');
  });

  it('offers Save, Publish now and Back to draft for a scheduled post', async () => {
    await openEditor('Holiday lights');
    expect(actions()).toEqual([
      'Save',
      'Publish now',
      'Back to draft',
      'Cancel',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Back to draft' }));
    await vi.waitFor(() => expect(saveAnnouncement).toHaveBeenCalled());
    expect(saveAnnouncement.mock.calls[0]).toEqual([
      'draft',
      expect.objectContaining({ title: 'Holiday lights' }),
      'scheduled-1',
    ]);
  });

  it.each([
    ['Pool closure', 'published'],
    ['Holiday lights', 'scheduled'],
  ])(
    'sends nothing on Save while the %s post (%s) has a blank field',
    async (title) => {
      await openEditor(title);
      type('Message', '');
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(saveAnnouncement).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent(
        'needs a message, a visibility and a category',
      );
    },
  );

  it.each([
    ['Unpublish', 'Pool closure', 'unpublish'],
    ['Back to draft', 'Holiday lights', 'draft'],
  ])(
    'still sends %s with a blank field, since the post becomes a draft',
    async (button, title, action) => {
      await openEditor(title);
      type('Message', '');
      fireEvent.click(screen.getByRole('button', { name: button }));
      await vi.waitFor(() => expect(saveAnnouncement).toHaveBeenCalled());
      expect(saveAnnouncement.mock.calls[0][0]).toBe(action);
    },
  );

  it('offers Save and Unpublish for a published post', async () => {
    await openEditor('Pool closure');
    expect(actions()).toEqual(['Save', 'Unpublish', 'Cancel']);
    fireEvent.click(screen.getByRole('button', { name: 'Unpublish' }));
    await vi.waitFor(() => expect(saveAnnouncement).toHaveBeenCalled());
    expect(saveAnnouncement.mock.calls[0]).toEqual([
      'unpublish',
      expect.objectContaining({ title: 'Pool closure' }),
      'announcement-1',
    ]);
  });

  it('offers Save draft, Publish now and Schedule for a draft, and loads its blanks', async () => {
    await openEditor('Yard sale');
    expect(actions()).toEqual([
      'Save draft',
      'Publish now',
      'Schedule',
      'Cancel',
    ]);
    expect(screen.getByLabelText('Message')).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Category' })).toHaveValue('');
  });

  it('saves a published post’s edits with Save, chosen category included', async () => {
    await openEditor('Pool closure');
    const select = screen.getByRole('combobox', { name: 'Category' });
    expect(select).toHaveValue('community');
    fireEvent.change(select, { target: { value: 'forms' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => expect(saveAnnouncement).toHaveBeenCalled());
    expect(saveAnnouncement.mock.calls[0]).toEqual([
      'save',
      expect.objectContaining({ category: 'forms' }),
      'announcement-1',
    ]);
  });
});

describe('AnnouncementsManager ?edit= (#746)', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
  });

  it('opens the record ?edit= names once the list loads', async () => {
    window.history.replaceState(
      null,
      '',
      '/admin/announcements?edit=scheduled-1#top',
    );
    render(<AnnouncementsManager />);
    expect(await screen.findByDisplayValue('Holiday lights')).toBe(
      screen.getByLabelText('Title'),
    );
    expect(window.location.search).toBe('?edit=scheduled-1');
    expect(window.location.hash).toBe('#top');
    expect(
      screen.queryByText('That record wasn’t found.'),
    ).not.toBeInTheDocument();
  });

  it('shows the list and says so for an unknown id, dropping it from the URL', async () => {
    window.history.replaceState(null, '', '/admin/announcements?edit=gone-1');
    render(<AnnouncementsManager />);
    expect(
      await screen.findByText('That record wasn’t found.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('');
    expect(window.location.search).toBe('');
  });

  it('claims nothing about ?edit= when the list fails to load, and keeps it', async () => {
    fetchAdminAnnouncements.mockRejectedValueOnce(new Error('offline'));
    window.history.replaceState(
      null,
      '',
      '/admin/announcements?edit=scheduled-1',
    );
    render(<AnnouncementsManager />);
    expect(await screen.findByText('Error: offline')).toBeInTheDocument();
    expect(
      screen.queryByText('That record wasn’t found.'),
    ).not.toBeInTheDocument();
    expect(window.location.search).toBe('?edit=scheduled-1');
  });

  it('keeps ?edit= in step as records are opened and the editor closes', async () => {
    window.history.replaceState(null, '', '/admin/announcements?edit=gone-1');
    await openEditor('Pool closure');
    expect(window.location.search).toBe('?edit=announcement-1');
    expect(
      screen.queryByText('That record wasn’t found.'),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(window.location.search).toBe('');
  });
});
