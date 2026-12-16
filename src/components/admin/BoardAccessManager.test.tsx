import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';

const fetchBoardMembers = vi.fn();
const promoteToBoard = vi.fn().mockResolvedValue(undefined);
const demoteFromBoard = vi.fn().mockResolvedValue(undefined);
vi.mock('../../lib/admin', () => ({
  fetchBoardMembers: (...a: unknown[]) => fetchBoardMembers(...a),
  promoteToBoard: (...a: unknown[]) => promoteToBoard(...a),
  demoteFromBoard: (...a: unknown[]) => demoteFromBoard(...a),
}));

import BoardAccessManager from './BoardAccessManager';

/** Render the panel and wait for its table. */
async function renderPanel() {
  render(<BoardAccessManager />);
  await screen.findByRole('rowheader', { name: 'Alice' });
}

function openButton() {
  return screen.getByRole('button', { name: 'Promote an account' });
}

describe('BoardAccessManager', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/admin/board-access');
    fetchBoardMembers.mockReset().mockResolvedValue([
      {
        id: 'u1',
        name: 'Alice',
        email: 'alice@example.com',
        createdAt: '2026-01-01',
      },
    ]);
    promoteToBoard.mockReset().mockResolvedValue(undefined);
    demoteFromBoard.mockReset().mockResolvedValue(undefined);
  });

  it('lists board admins as table rows headed by name', async () => {
    await renderPanel();
    const row = screen
      .getByRole('rowheader', { name: 'Alice' })
      .closest('tr') as HTMLElement;
    expect(within(row).getByText('alice@example.com')).toBeInTheDocument();
  });

  it('lists board members and promotes by email', async () => {
    await renderPanel();
    fireEvent.click(openButton());
    fireEvent.change(screen.getByPlaceholderText(/person@example.com/i), {
      target: { value: 'bob@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /promote to board/i }));
    await waitFor(() =>
      expect(promoteToBoard).toHaveBeenCalledWith('bob@example.com'),
    );
    expect(await screen.findByText('Promoted to board admin.')).toBeVisible();
    // The editor closes once the account is promoted.
    expect(screen.queryByRole('form')).toBeNull();
  });

  it('demotes a board member', async () => {
    render(<BoardAccessManager />);
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Demote board administrator: Alice (alice@example.com)',
      }),
    );
    await waitFor(() => expect(demoteFromBoard).toHaveBeenCalledWith('u1'));
    expect(await screen.findByText('Board admin demoted.')).toBeVisible();
  });

  it('shows a refused demote as an error', async () => {
    demoteFromBoard.mockRejectedValue(
      new Error('The last board admin cannot be demoted.'),
    );
    await renderPanel();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Demote board administrator: Alice (alice@example.com)',
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Error: The last board admin cannot be demoted.',
    );
  });

  it('keeps the promote form closed until Promote an account opens it', async () => {
    await renderPanel();
    expect(screen.queryByRole('form')).toBeNull();
    fireEvent.click(openButton());
    expect(
      screen.getByRole('form', { name: 'Promote an account' }),
    ).toBeVisible();
    expect(screen.getByLabelText('Promote account by email')).toHaveFocus();
  });

  it('closes from its close button and hands focus back', async () => {
    await renderPanel();
    fireEvent.click(openButton());
    fireEvent.click(screen.getByRole('button', { name: 'Close the editor' }));
    expect(screen.queryByRole('form')).toBeNull();
    expect(openButton()).toHaveFocus();
  });

  it('opens the promote form from ?new, and keeps ?new in step', async () => {
    window.history.replaceState(null, '', '/admin/board-access?new');
    await renderPanel();
    expect(
      screen.getByRole('form', { name: 'Promote an account' }),
    ).toBeVisible();
    expect(window.location.search).toBe('?new');
    fireEvent.click(screen.getByRole('button', { name: 'Close the editor' }));
    expect(window.location.search).toBe('');
    fireEvent.click(openButton());
    expect(window.location.search).toBe('?new');
  });
});
