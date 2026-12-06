import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';

const fetchAnnouncements = vi.fn().mockResolvedValue([
  {
    id: 'announcement-1',
    title: 'Pool closure',
    body: 'Closed for repairs.',
    date: '2026-09-03',
    pinned: false,
    visibility: 'public',
    category: 'community',
  },
]);
const saveAnnouncement = vi.fn().mockResolvedValue(undefined);

vi.mock('../../lib/content', () => ({
  fetchAnnouncements: (...args: unknown[]) => fetchAnnouncements(...args),
}));
vi.mock('../../lib/admin', () => ({
  deleteAnnouncement: vi.fn(),
  saveAnnouncement: (...args: unknown[]) => saveAnnouncement(...args),
}));

import AnnouncementsManager from './AnnouncementsManager';

beforeEach(() => {
  saveAnnouncement.mockClear();
});

describe('AnnouncementsManager', () => {
  it('names each row action with the announcement title', async () => {
    render(<AnnouncementsManager />);

    expect(
      await screen.findByRole('button', {
        name: 'Edit announcement: Pool closure',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Delete announcement: Pool closure' }),
    ).toBeInTheDocument();
  });

  it('shows each row’s category in the list', async () => {
    render(<AnnouncementsManager />);
    const edit = await screen.findByRole('button', {
      name: 'Edit announcement: Pool closure',
    });
    const row = edit.closest('.list-row') as HTMLElement;
    expect(within(row).getByText('Community')).toBeInTheDocument();
  });

  it('starts a new announcement on “Choose a category”, required, with the four categories', async () => {
    render(<AnnouncementsManager />);
    const select = await screen.findByRole('combobox', { name: 'Category' });
    expect(select).toBeRequired();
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

  it('sends nothing while the category is still blank', async () => {
    render(<AnnouncementsManager />);
    const select = await screen.findByRole('combobox', { name: 'Category' });
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Pool reopens' },
    });
    fireEvent.change(screen.getByLabelText('Message'), {
      target: { value: 'Tomorrow at ten.' },
    });
    // `required` stops a browser; this submits past it, as a script could.
    fireEvent.submit(select.closest('form') as HTMLFormElement);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(saveAnnouncement).not.toHaveBeenCalled();
  });

  it('sends the chosen category, and loads a row’s category to edit it', async () => {
    render(<AnnouncementsManager />);
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Edit announcement: Pool closure',
      }),
    );
    const select = screen.getByRole('combobox', { name: 'Category' });
    expect(select).toHaveValue('community');

    fireEvent.change(select, { target: { value: 'forms' } });
    fireEvent.submit(select.closest('form') as HTMLFormElement);

    await vi.waitFor(() => expect(saveAnnouncement).toHaveBeenCalled());
    expect(saveAnnouncement.mock.calls[0]).toEqual([
      expect.objectContaining({ category: 'forms' }),
      'announcement-1',
    ]);
  });
});
