import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const fetchReviewFlags = vi.fn();
const resolveReviewFlag = vi.fn().mockResolvedValue(undefined);
// The reads and writes are stubbed; the resolution codes are the module's
// own, so "offers exactly the three manual codes" tests the real list.
vi.mock('../../lib/roster-admin', async (importActual) => ({
  REVIEW_RESOLUTION_CODES: (
    await importActual<typeof import('../../lib/roster-admin')>()
  ).REVIEW_RESOLUTION_CODES,
  fetchReviewFlags: (...a: unknown[]) => fetchReviewFlags(...a),
  resolveReviewFlag: (...a: unknown[]) => resolveReviewFlag(...a),
}));

import ReviewPanel from './ReviewPanel';

const flag = (over: Record<string, unknown> = {}) => ({
  id: 'flag-1',
  category: 'intervening_action_backdated',
  status: 'open',
  openedAt: 1_755_000_000_000,
  resolvedAt: null,
  resolutionCode: null,
  sourceEventId: 'evt-1',
  sourceEvent: {
    eventKind: 'ownership_ended',
    family: 'roster_change',
    recordedAt: 1_755_000_000_000,
    actorKind: 'account',
    actorAccountId: 'acct-9',
    automaticCause: null,
  },
  impacted: { kind: 'member_vote', id: 'mv-7' },
  ...over,
});

describe('ReviewPanel', () => {
  beforeEach(() => {
    fetchReviewFlags.mockReset();
    resolveReviewFlag.mockClear();
    resolveReviewFlag.mockResolvedValue(undefined);
  });

  it('shows an empty state when there are no flags', async () => {
    fetchReviewFlags.mockResolvedValue([]);
    render(<ReviewPanel />);
    expect(await screen.findByText(/no review flags/i)).toBeInTheDocument();
  });

  it('renders an open flag with its category label, source event, and impacted record', async () => {
    fetchReviewFlags.mockResolvedValue([flag()]);
    render(<ReviewPanel />);
    expect(
      await screen.findByText(/Intervening action \(backdated change\)/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/roster_change \/ ownership_ended/),
    ).toBeInTheDocument();
    expect(screen.getByText(/acct-9/)).toBeInTheDocument();
    expect(screen.getByText(/Member vote: mv-7/)).toBeInTheDocument();
  });

  it('renders a flag whose impacted record is gone as deleted or replaced', async () => {
    fetchReviewFlags.mockResolvedValue([flag({ impacted: null })]);
    render(<ReviewPanel />);
    expect(
      await screen.findByText(
        /referenced record has since been deleted or replaced/i,
      ),
    ).toBeInTheDocument();
  });

  const RESOLVE = 'Resolve Intervening action (backdated change) flag: flag-1';

  /** Opens the flag's Resolve dialog the way a board member does. */
  async function openResolve(user: ReturnType<typeof userEvent.setup>) {
    const opener = await screen.findByRole('button', { name: RESOLVE });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', {
      name: RESOLVE,
    });
    return { opener, dialog };
  }

  it('keeps the outcome choice off the card, in the Resolve dialog', async () => {
    fetchReviewFlags.mockResolvedValue([flag()]);
    render(<ReviewPanel />);
    const user = userEvent.setup();
    await screen.findByText('Review flag: flag-1');
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    const { dialog } = await openResolve(user);
    expect(
      within(dialog).getByText(/^Review flag flag-1\./),
    ).toBeInTheDocument();
  });

  it('offers exactly the three manual resolution codes and never superseded', async () => {
    fetchReviewFlags.mockResolvedValue([flag()]);
    render(<ReviewPanel />);
    const { dialog } = await openResolve(userEvent.setup());
    const group = within(dialog).getByRole('group', {
      name: /how was this reviewed/i,
    });
    const values = within(group)
      .getAllByRole('radio')
      .map((r) => (r as HTMLInputElement).value);
    expect(values).toEqual(['remediated', 'confirmed_valid', 'no_effect']);
    expect(values).not.toContain('superseded');
  });

  it('resolves an open flag with the outcome chosen in its dialog, and reloads', async () => {
    fetchReviewFlags.mockResolvedValue([flag()]);
    render(<ReviewPanel />);
    const user = userEvent.setup();
    const { dialog } = await openResolve(user);
    const confirm = within(dialog).getByRole('button', { name: RESOLVE });
    // Nothing is chosen yet, so there is nothing to record.
    expect(confirm).toBeDisabled();
    await user.click(within(dialog).getByLabelText(/^Confirmed valid/));
    await user.click(confirm);
    await waitFor(() =>
      expect(resolveReviewFlag).toHaveBeenCalledWith(
        'flag-1',
        'confirmed_valid',
      ),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(fetchReviewFlags).toHaveBeenCalledTimes(2));
  });

  it('records nothing when the Resolve dialog is cancelled, and hands focus back', async () => {
    fetchReviewFlags.mockResolvedValue([flag()]);
    render(<ReviewPanel />);
    const user = userEvent.setup();
    const { opener, dialog } = await openResolve(user);
    await user.click(within(dialog).getByLabelText(/^No effect/));
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
    expect(resolveReviewFlag).not.toHaveBeenCalled();
  });

  it('takes focus into the Resolve dialog, and Escape closes it recording nothing', async () => {
    fetchReviewFlags.mockResolvedValue([flag()]);
    render(<ReviewPanel />);
    const user = userEvent.setup();
    const { opener, dialog } = await openResolve(user);
    expect(within(dialog).getByLabelText(/^Remediated/)).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
    expect(resolveReviewFlag).not.toHaveBeenCalled();
  });

  it('shows a resolved flag with its resolution code and no resolve control', async () => {
    fetchReviewFlags.mockResolvedValue([
      flag({
        status: 'resolved',
        resolvedAt: 1_755_100_000_000,
        resolutionCode: 'superseded',
        category: 'vote_reset_on_transfer',
      }),
    ]);
    render(<ReviewPanel />);
    expect(
      await screen.findByText(/superseded by a correction/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /resolve/i }),
    ).not.toBeInTheDocument();
  });

  it('surfaces the server message when a resolve is refused', async () => {
    fetchReviewFlags.mockResolvedValue([flag()]);
    resolveReviewFlag.mockRejectedValue(
      new Error('This flag has already been resolved'),
    );
    render(<ReviewPanel />);
    const user = userEvent.setup();
    const { dialog } = await openResolve(user);
    await user.click(within(dialog).getByLabelText(/^No effect/));
    await user.click(within(dialog).getByRole('button', { name: RESOLVE }));
    expect(
      await screen.findByText(/This flag has already been resolved/i),
    ).toBeInTheDocument();
    expect(resolveReviewFlag).toHaveBeenCalledWith('flag-1', 'no_effect');
  });

  it('starts a reopened Resolve dialog with no outcome chosen', async () => {
    fetchReviewFlags.mockResolvedValue([flag()]);
    render(<ReviewPanel />);
    const user = userEvent.setup();
    const first = await openResolve(user);
    await user.click(within(first.dialog).getByLabelText(/^Remediated/));
    await user.click(
      within(first.dialog).getByRole('button', { name: 'Cancel' }),
    );

    const { dialog } = await openResolve(user);
    for (const radio of within(dialog).getAllByRole('radio')) {
      expect(radio).not.toBeChecked();
    }
    expect(
      within(dialog).getByRole('button', { name: RESOLVE }),
    ).toBeDisabled();
  });
});
