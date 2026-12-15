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
  post('scheduled-1', 'Holiday lights', 'scheduled', '2026-12-05', {
    visibility: 'homeowner',
  }),
  post('announcement-1', 'Pool closure', 'published', '2026-09-03', {
    pinned: true,
  }),
  post('announcement-2', 'Budget session', 'published', '2026-08-14', {
    visibility: 'board',
    category: 'meetings',
  }),
];

const fetchAdminAnnouncements = vi.fn().mockResolvedValue(ROWS);
const saveAnnouncement = vi.fn().mockResolvedValue(undefined);
const deleteAnnouncement = vi.fn().mockResolvedValue(undefined);

vi.mock('../../lib/admin', () => ({
  deleteAnnouncement: (...args: unknown[]) => deleteAnnouncement(...args),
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
  window.history.replaceState(null, '', '/admin/announcements');
  saveAnnouncement.mockClear();
  deleteAnnouncement.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Render the panel and wait for its list. */
async function renderPanel() {
  render(<AnnouncementsManager />);
  await screen.findByRole('rowheader', { name: /Pool closure/ });
}

/** Render, then open the editor: a new announcement, or the named post. */
async function openEditor(title?: string) {
  await renderPanel();
  fireEvent.click(
    title
      ? screen.getByRole('button', { name: `Edit announcement: ${title}` })
      : screen.getByRole('button', { name: 'New announcement' }),
  );
}

/** The open editor. */
function editor(): HTMLElement {
  return screen.getByRole('form', { name: /announcement/i });
}

/** The editor's action buttons, in order, without the close button. */
function actions(): string[] {
  return within(editor())
    .getAllByRole('button')
    .map((b) => b.textContent ?? '')
    .filter((label) => label !== '');
}

function titleField() {
  return screen.getByRole('textbox', { name: /^Title/ });
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

/** A new announcement with every field filled in, ready to go out. */
function fillComplete() {
  fireEvent.change(titleField(), { target: { value: 'Holiday party' } });
  type('Message', 'At the clubhouse.');
  fireEvent.change(screen.getByRole('combobox', { name: 'Visible to' }), {
    target: { value: 'public' },
  });
  fireEvent.change(screen.getByRole('combobox', { name: 'Category' }), {
    target: { value: 'community' },
  });
}

/** Open the Schedule… picker, choose a day, and schedule. */
function scheduleFor(day: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Schedule…' }));
  type('Publish on', day);
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Schedule' })).getByRole(
      'button',
      { name: 'Schedule' },
    ),
  );
}

/**
 * No editor is open: neither the named form nor its Title field, so a form
 * that lost its name still fails this.
 */
function expectEditorClosed() {
  expect(screen.queryByRole('form')).toBeNull();
  expect(screen.queryByRole('textbox', { name: /^Title/ })).toBeNull();
}

/** The table row whose header is `title`. */
function rowOf(title: string): HTMLElement {
  return screen
    .getByRole('rowheader', { name: new RegExp(title) })
    .closest('tr') as HTMLElement;
}

/** The titles the table shows, in order. */
function shownTitles(): string[] {
  return screen
    .queryAllByRole('rowheader')
    .map((cell) => cell.firstChild?.textContent ?? '');
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('AnnouncementsManager table', () => {
  it('heads each row with the announcement’s title', async () => {
    await renderPanel();
    expect(shownTitles()).toEqual([
      'Yard sale',
      'Holiday lights',
      'Pool closure',
      'Budget session',
    ]);
  });

  it('names each row action with the announcement title', async () => {
    await renderPanel();
    expect(
      screen.getByRole('button', { name: 'Edit announcement: Pool closure' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Delete announcement: Pool closure' }),
    ).toBeInTheDocument();
  });

  it('shows each row’s state: Draft, “Scheduled · Dec 5” or Published', async () => {
    await renderPanel();
    expect(within(rowOf('Yard sale')).getByText('Draft')).toBeInTheDocument();
    expect(
      within(rowOf('Holiday lights')).getByText('Scheduled · Dec 5'),
    ).toBeInTheDocument();
    expect(
      within(rowOf('Pool closure')).getByText('Published'),
    ).toBeInTheDocument();
  });

  it('shows each row’s category, audience and Publish Day, or a dash for a draft’s blanks', async () => {
    await renderPanel();
    const pool = within(rowOf('Pool closure'));
    expect(pool.getByText('Community')).toBeInTheDocument();
    expect(pool.getByText('Everyone')).toBeInTheDocument();
    expect(pool.getByText('September 3, 2026')).toBeInTheDocument();
    expect(
      within(rowOf('Holiday lights')).getByText('Homeowners'),
    ).toBeInTheDocument();
    expect(
      within(rowOf('Yard sale'))
        .getAllByRole('cell')
        .filter((cell) => cell.textContent?.endsWith('—')),
    ).toHaveLength(3);
  });

  it('marks a pinned announcement', async () => {
    await renderPanel();
    expect(within(rowOf('Pool closure')).getByText('Pinned')).toBeTruthy();
    expect(within(rowOf('Yard sale')).queryByText('Pinned')).toBeNull();
  });

  it('deletes an announcement after the board confirms', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await renderPanel();
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete announcement: Yard sale' }),
    );
    await vi.waitFor(() =>
      expect(deleteAnnouncement).toHaveBeenCalledWith('draft-1'),
    );
  });

  it('closes the editor when the record it holds is deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await openEditor('Pool closure');
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete announcement: Pool closure' }),
    );
    await vi.waitFor(expectEditorClosed);
    expect(window.location.search).toBe('');
  });

  it('says so when a delete fails', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    deleteAnnouncement.mockRejectedValueOnce(new Error('offline'));
    await renderPanel();
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete announcement: Yard sale' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('offline');
  });

  it('deletes nothing when the board cancels', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    await renderPanel();
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete announcement: Yard sale' }),
    );
    await settle();
    expect(deleteAnnouncement).not.toHaveBeenCalled();
  });
});

describe('AnnouncementsManager search and Visible to (#748)', () => {
  it('counts what it shows', async () => {
    await renderPanel();
    expect(screen.getByText('4 announcements')).toBeInTheDocument();
  });

  it('narrows the table to titles matching the search, and keeps it in ?q=', async () => {
    await renderPanel();
    fireEvent.change(
      screen.getByRole('searchbox', { name: 'Search announcements' }),
      { target: { value: 'POOL' } },
    );
    expect(shownTitles()).toEqual(['Pool closure']);
    expect(screen.getByText('1 announcement')).toBeInTheDocument();
    expect(window.location.search).toBe('?q=POOL');
    // Cleared, the search leaves the address altogether, not as a bare `?q`.
    fireEvent.change(
      screen.getByRole('searchbox', { name: 'Search announcements' }),
      { target: { value: '' } },
    );
    expect(shownTitles()).toHaveLength(4);
    expect(window.location.search).toBe('');
  });

  it('narrows the table to one audience, and keeps it in ?visible=', async () => {
    await renderPanel();
    const group = screen.getByRole('group', { name: 'Visible to' });
    fireEvent.click(within(group).getByRole('button', { name: 'Homeowners' }));
    expect(shownTitles()).toEqual(['Holiday lights']);
    expect(
      within(group).getByRole('button', { name: 'Homeowners' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(within(group).getByRole('button', { name: 'All' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(window.location.search).toBe('?visible=homeowner');
    fireEvent.click(within(group).getByRole('button', { name: 'All' }));
    expect(shownTitles()).toHaveLength(4);
    expect(window.location.search).toBe('');
  });

  it('opens on the search and audience the URL names', async () => {
    window.history.replaceState(
      null,
      '',
      '/admin/announcements?q=session&visible=board',
    );
    render(<AnnouncementsManager />);
    await screen.findByRole('rowheader', { name: /Budget session/ });
    expect(shownTitles()).toEqual(['Budget session']);
    expect(
      screen.getByRole('searchbox', { name: 'Search announcements' }),
    ).toHaveValue('session');
  });

  it('shows All for an audience it does not know', async () => {
    window.history.replaceState(null, '', '/admin/announcements?visible=staff');
    await renderPanel();
    expect(shownTitles()).toHaveLength(4);
    expect(
      within(screen.getByRole('group', { name: 'Visible to' })).getByRole(
        'button',
        { name: 'All' },
      ),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('says so when nothing matches', async () => {
    await renderPanel();
    fireEvent.change(
      screen.getByRole('searchbox', { name: 'Search announcements' }),
      { target: { value: 'fireworks' } },
    );
    expect(screen.getByText('No announcements match.')).toBeInTheDocument();
    expect(screen.getByText('0 announcements')).toBeInTheDocument();
  });

  it('says there are none yet when the list is empty', async () => {
    fetchAdminAnnouncements.mockResolvedValueOnce([]);
    render(<AnnouncementsManager />);
    expect(
      await screen.findByText('No announcements yet.'),
    ).toBeInTheDocument();
  });
});

describe('AnnouncementsManager editor', () => {
  it('stays closed until New announcement opens it', async () => {
    await renderPanel();
    expectEditorClosed();
    fireEvent.click(screen.getByRole('button', { name: 'New announcement' }));
    expect(editor()).toHaveAccessibleName('New announcement');
    expect(titleField()).toHaveFocus();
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

  it('starts a new announcement with no audience, so nothing defaults to Everyone', async () => {
    await openEditor();
    const select = screen.getByRole('combobox', { name: 'Visible to' });
    expect(select).toHaveValue('');
    expect(
      within(select)
        .getAllByRole('option', { hidden: true })
        .map((o) => [o.getAttribute('value'), o.textContent]),
    ).toEqual([
      ['', 'Choose who can see it'],
      ['public', 'Everyone'],
      ['homeowner', 'Homeowners'],
      ['board', 'Board'],
    ]);
  });

  it('says a title is required even for a draft', async () => {
    await openEditor();
    expect(titleField()).toHaveAccessibleName(
      'Title (required, even for a draft)',
    );
    expect(titleField()).toBeRequired();
  });

  it('keeps what was typed when New announcement is pressed again', async () => {
    await openEditor();
    fireEvent.change(titleField(), { target: { value: 'Holiday party' } });
    type('Message', 'At the clubhouse.');
    // A real click moves focus to the button; fireEvent alone does not.
    const newButton = screen.getByRole('button', { name: 'New announcement' });
    newButton.focus();
    fireEvent.click(newButton);
    expect(titleField()).toHaveValue('Holiday party');
    expect(screen.getByLabelText('Message')).toHaveValue('At the clubhouse.');
    expect(titleField()).toHaveFocus();
  });

  it('closes from its close button and hands focus back', async () => {
    await openEditor('Pool closure');
    fireEvent.click(screen.getByRole('button', { name: 'Close the editor' }));
    expectEditorClosed();
    expect(
      screen.getByRole('button', { name: 'Edit announcement: Pool closure' }),
    ).toHaveFocus();
  });

  it.each([
    [
      'a new announcement',
      undefined,
      'Draft',
      'Only the admin panel shows a draft.',
    ],
    ['a draft', 'Yard sale', 'Draft', 'Only the admin panel shows a draft.'],
    [
      'a scheduled post',
      'Holiday lights',
      'Scheduled · Dec 5',
      'Goes up at midnight on December 5, 2026.',
    ],
    [
      'a published post',
      'Pool closure',
      'Published',
      'Saving never changes its Publish Day.',
    ],
  ])('says what state %s is in', async (_label, title, state, note) => {
    await openEditor(title);
    expect(within(editor()).getByText(state)).toBeInTheDocument();
    expect(within(editor()).getByText(note)).toBeInTheDocument();
  });
});

describe('AnnouncementsManager actions by state (spec #715)', () => {
  it('offers Save draft, Schedule… and Publish now for a new announcement', async () => {
    await openEditor();
    expect(actions()).toEqual(['Save draft', 'Schedule…', 'Publish now']);
  });

  it('offers Save draft, Schedule… and Publish now for a draft, and loads its blanks', async () => {
    await openEditor('Yard sale');
    expect(editor()).toHaveAccessibleName('Edit announcement: Yard sale');
    expect(actions()).toEqual(['Save draft', 'Schedule…', 'Publish now']);
    expect(screen.getByLabelText('Message')).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Category' })).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Visible to' })).toHaveValue(
      '',
    );
  });

  it('offers Save, Back to draft and Publish now for a scheduled post', async () => {
    await openEditor('Holiday lights');
    expect(actions()).toEqual(['Save', 'Back to draft', 'Publish now']);
    fireEvent.click(screen.getByRole('button', { name: 'Back to draft' }));
    await vi.waitFor(() => expect(saveAnnouncement).toHaveBeenCalled());
    expect(saveAnnouncement.mock.calls[0]).toEqual([
      'draft',
      expect.objectContaining({ title: 'Holiday lights' }),
      'scheduled-1',
    ]);
  });

  it('offers Unpublish and Save for a published post', async () => {
    await openEditor('Pool closure');
    expect(actions()).toEqual(['Unpublish', 'Save']);
    // The artboard draws Unpublish in danger's words, not its fill.
    expect(screen.getByRole('button', { name: 'Unpublish' })).toHaveClass(
      'btn--danger-text',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Unpublish' }));
    await vi.waitFor(() => expect(saveAnnouncement).toHaveBeenCalled());
    expect(saveAnnouncement.mock.calls[0]).toEqual([
      'unpublish',
      expect.objectContaining({ title: 'Pool closure' }),
      'announcement-1',
    ]);
  });

  it('publishes a complete new announcement now', async () => {
    await openEditor();
    fillComplete();
    fireEvent.click(screen.getByRole('button', { name: 'Publish now' }));
    await vi.waitFor(() => expect(saveAnnouncement).toHaveBeenCalled());
    const [action, fields, id] = saveAnnouncement.mock.calls[0];
    expect([action, id]).toEqual(['publish', undefined]);
    expect(fields).not.toHaveProperty('publishOn');
  });

  it('saves a draft with only a title, and closes the editor', async () => {
    await openEditor();
    fireEvent.change(titleField(), { target: { value: 'Spring yard sale' } });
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
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Announcement saved.',
    );
    expectEditorClosed();
  });

  it('takes Save draft on Enter in a field', async () => {
    await openEditor();
    fireEvent.change(titleField(), { target: { value: 'Spring yard sale' } });
    fireEvent.submit(editor());
    await vi.waitFor(() => expect(saveAnnouncement).toHaveBeenCalled());
    expect(saveAnnouncement.mock.calls[0][0]).toBe('save');
  });

  it('sends nothing without a title', async () => {
    await openEditor();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await settle();
    expect(saveAnnouncement).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'An announcement needs a title.',
    );
  });

  it.each([
    ['Publish now', 'Message'],
    ['Publish now', 'Visible to'],
    ['Publish now', 'Category'],
    ['Schedule', 'Message'],
    ['Schedule', 'Visible to'],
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
      if (button === 'Schedule') scheduleFor('2026-12-20');
      else fireEvent.click(screen.getByRole('button', { name: button }));
      await settle();
      expect(saveAnnouncement).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent(
        'needs a message, a visibility and a category',
      );
    },
  );

  it.each([
    ['Pool closure', 'published'],
    ['Holiday lights', 'scheduled'],
  ])(
    'sends nothing on Save while the %s post (%s) has a blank field',
    async (title) => {
      await openEditor(title);
      type('Message', '');
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      await settle();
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

  it('saves a published post’s edits with Save, chosen category included', async () => {
    await openEditor('Pool closure');
    const select = screen.getByRole('combobox', { name: 'Category' });
    expect(select).toHaveValue('community');
    fireEvent.change(select, { target: { value: 'forms' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => expect(saveAnnouncement).toHaveBeenCalled());
    expect(saveAnnouncement.mock.calls[0]).toEqual([
      'save',
      expect.objectContaining({ category: 'forms', pinned: true }),
      'announcement-1',
    ]);
  });
});

describe('AnnouncementsManager Schedule… (#748)', () => {
  it('asks for a day after today, which goes up at midnight', async () => {
    await openEditor();
    expect(screen.queryByLabelText('Publish on')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Schedule…' }));
    const day = screen.getByLabelText('Publish on');
    expect(day).toHaveAttribute('min', '2026-12-07');
    expect(day).toHaveAccessibleDescription(
      'A day after today. It goes up at midnight that day.',
    );
    expect(day).toHaveFocus();
  });

  it('holds Schedule… while its picker is open', async () => {
    await openEditor();
    const schedule = screen.getByRole('button', { name: 'Schedule…' });
    fireEvent.click(schedule);
    expect(schedule).toBeDisabled();
  });

  it('closes the picker on Cancel, sending nothing', async () => {
    await openEditor();
    fireEvent.click(screen.getByRole('button', { name: 'Schedule…' }));
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Schedule' })).getByRole(
        'button',
        { name: 'Cancel' },
      ),
    );
    expect(screen.queryByLabelText('Publish on')).toBeNull();
    expect(screen.getByRole('button', { name: 'Schedule…' })).toHaveFocus();
    expect(saveAnnouncement).not.toHaveBeenCalled();
  });

  it('schedules a new announcement for the chosen day', async () => {
    await openEditor();
    fillComplete();
    fireEvent.change(screen.getByRole('combobox', { name: 'Visible to' }), {
      target: { value: 'homeowner' },
    });
    scheduleFor('2026-12-20');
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
    scheduleFor(day);
    await settle();
    expect(saveAnnouncement).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Choose a day after today to schedule it for.',
    );
  });

  it('publishes now when the day picked to schedule is today', async () => {
    await openEditor();
    fillComplete();
    scheduleFor('2026-12-06');
    await vi.waitFor(() => expect(saveAnnouncement).toHaveBeenCalled());
    const [action, fields] = saveAnnouncement.mock.calls[0];
    expect(action).toBe('publish');
    expect(fields).not.toHaveProperty('publishOn');
  });
});

describe('AnnouncementsManager ?new (#748)', () => {
  it('opens the new announcement form from ?new', async () => {
    window.history.replaceState(null, '', '/admin/announcements?new#top');
    await renderPanel();
    expect(editor()).toHaveAccessibleName('New announcement');
    expect(window.location.search).toBe('?new');
    expect(window.location.hash).toBe('#top');
  });

  it('keeps ?new in step as the form opens and closes', async () => {
    await renderPanel();
    expect(window.location.search).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'New announcement' }));
    expect(window.location.search).toBe('?new');
    fireEvent.click(screen.getByRole('button', { name: 'Close the editor' }));
    expect(window.location.search).toBe('');
    expect(
      screen.getByRole('button', { name: 'New announcement' }),
    ).toHaveFocus();
  });

  it('opens the record ?edit= names, not the new form, when the URL has both', async () => {
    window.history.replaceState(
      null,
      '',
      '/admin/announcements?new&edit=scheduled-1',
    );
    render(<AnnouncementsManager />);
    expect(await screen.findByDisplayValue('Holiday lights')).toBe(
      titleField(),
    );
    expect(editor()).toHaveAccessibleName('Edit announcement: Holiday lights');
    expect(window.location.search).toBe('?edit=scheduled-1');
  });

  it('leaves the list showing when ?edit= beside ?new names no record', async () => {
    window.history.replaceState(
      null,
      '',
      '/admin/announcements?new&edit=gone-1',
    );
    render(<AnnouncementsManager />);
    expect(
      await screen.findByText('That record wasn’t found.'),
    ).toBeInTheDocument();
    expectEditorClosed();
  });

  it('trades ?new for ?edit= when a record is opened instead', async () => {
    await openEditor();
    fireEvent.click(
      screen.getByRole('button', { name: 'Edit announcement: Pool closure' }),
    );
    expect(window.location.search).toBe('?edit=announcement-1');
  });

  it('drops ?new once a new announcement is saved', async () => {
    window.history.replaceState(null, '', '/admin/announcements?new');
    await renderPanel();
    fireEvent.change(titleField(), { target: { value: 'Spring yard sale' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await vi.waitFor(expectEditorClosed);
    expect(window.location.search).toBe('');
  });
});

describe('AnnouncementsManager ?edit= (#746)', () => {
  it('opens the record ?edit= names once the list loads', async () => {
    window.history.replaceState(
      null,
      '',
      '/admin/announcements?edit=scheduled-1#top',
    );
    render(<AnnouncementsManager />);
    expect(await screen.findByDisplayValue('Holiday lights')).toBe(
      titleField(),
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
    expectEditorClosed();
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
    fireEvent.click(screen.getByRole('button', { name: 'Close the editor' }));
    expect(window.location.search).toBe('');
  });

  it('marks the row the editor holds', async () => {
    await openEditor('Pool closure');
    expect(rowOf('Pool closure')).toHaveAttribute('aria-current', 'true');
    expect(rowOf('Yard sale')).not.toHaveAttribute('aria-current');
  });
});
