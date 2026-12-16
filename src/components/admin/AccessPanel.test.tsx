import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AccessPanel from './AccessPanel';
import * as rosterAdmin from '../../lib/roster-admin';
import type {
  AccessGrantRow,
  BoardServiceTermRow,
  PersonLinkRow,
} from '../../lib/roster-admin';

vi.mock('../../lib/roster-admin');

const mocked = vi.mocked(rosterAdmin);

function grant(overrides: Partial<AccessGrantRow> = {}): AccessGrantRow {
  return {
    id: 'g1',
    accountId: 'acct-1',
    accountEmail: 'alice@example.com',
    grantType: 'board',
    qualifyingBoardTermId: 't1',
    startedAt: Date.UTC(2026, 0, 5, 15, 0),
    endedAt: null,
    grantReason: 'certification',
    endReason: null,
    live: true,
    ...overrides,
  };
}

function link(overrides: Partial<PersonLinkRow> = {}): PersonLinkRow {
  return {
    id: 'l1',
    accountId: 'acct-1',
    accountEmail: 'alice@example.com',
    accountName: 'Alice Owner',
    personId: 'party-1',
    personDisplayName: 'Alice Owner',
    startedAt: Date.UTC(2026, 0, 5, 15, 0),
    endedAt: null,
    endedByAccountId: null,
    endReason: null,
    current: true,
    verification: {
      id: 'v1',
      method: 'otp_email',
      reason: 'automatic_contact_proof',
      verifiedAt: Date.UTC(2026, 0, 5, 15, 0),
      approverAccountId: null,
    },
    ...overrides,
  };
}

function term(
  overrides: Partial<BoardServiceTermRow> = {},
): BoardServiceTermRow {
  return {
    id: 't1',
    personId: 'party-1',
    personName: 'Alice Owner',
    qualifyingLotId: 'lot-1',
    qualifyingLotAddress: '100 Main St',
    electionId: null,
    startDay: '2026-01-01',
    scheduledEndDay: '2027-01-01',
    actualEndDay: null,
    cancelledDay: null,
    voided: false,
    current: true,
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState(null, '', '/admin/access');
  mocked.fetchAccessGrants.mockResolvedValue([]);
  mocked.fetchPersonLinks.mockResolvedValue([]);
  mocked.fetchBoardService.mockResolvedValue({
    terms: [term()],
    offices: [],
    advisories: {
      currentMemberCount: 1,
      belowMinimum: true,
      aboveMaximum: false,
      vacantOffices: [],
      expiringTermIds: [],
      lapsedTermIds: [],
    },
  });
  mocked.fetchRoster.mockResolvedValue({
    lots: [],
    people: [
      {
        partyId: 'party-1',
        displayName: 'Alice Owner',
        nameRedacted: false,
        consolidatedIntoPartyId: null,
      },
    ],
    organizations: [],
    ownerships: [],
    representations: [],
    contactMethods: [],
    advisories: { ownerlessLotIds: [] },
  });
});

/** The table row a row header heads. */
function rowOf(header: HTMLElement): HTMLElement {
  return header.closest('tr') as HTMLElement;
}

/** A row's cells as text, its header and actions aside. */
function cellsOf(row: HTMLElement): (string | null)[] {
  return within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);
}

/** Open the grant form, or the manual verification form. */
async function openForm(
  user: ReturnType<typeof userEvent.setup>,
  name: 'New access grant' | 'Verify by hand',
) {
  await user.click(screen.getByRole('button', { name }));
}

describe('AccessPanel', () => {
  it('shows an empty state for both registers', async () => {
    render(<AccessPanel />);
    expect(
      await screen.findByText(/no access grants recorded/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/no person links recorded/i)).toBeInTheDocument();
  });

  it('lists grants, distinguishing live from ended', async () => {
    mocked.fetchAccessGrants.mockResolvedValue([
      grant({ id: 'g1', accountEmail: 'alice@example.com', live: true }),
      grant({
        id: 'g2',
        accountId: 'acct-2',
        accountEmail: 'bob@example.com',
        grantType: 'system_admin',
        qualifyingBoardTermId: null,
        live: false,
        endedAt: Date.UTC(2026, 5, 1, 12, 0),
        endReason: 'revoked',
      }),
    ]);
    render(<AccessPanel />);

    const alice = rowOf(
      await screen.findByRole('rowheader', { name: 'alice@example.com' }),
    );
    expect(cellsOf(alice).slice(0, 3)).toEqual([
      'Access Board access',
      'Status Live',
      expect.stringMatching(/^Started .*2026.* \(certification\)$/),
    ]);
    expect(cellsOf(alice)[3]).toBe('Ended —');
    // The term reads as the picker names it, once the board service loads.
    await waitFor(() =>
      expect(cellsOf(alice)[4]).toBe(
        'Qualifying term Alice Owner — 100 Main St (2026-01-01 → 2027-01-01)',
      ),
    );
    const bob = rowOf(
      screen.getByRole('rowheader', { name: 'bob@example.com' }),
    );
    expect(cellsOf(bob).slice(0, 2)).toEqual([
      'Access System administration',
      'Status Ended',
    ]);
    expect(cellsOf(bob)[3]).toMatch(/^Ended .*2026.* \(revoked\)$/);
    expect(cellsOf(bob)[4]).toBe('Qualifying term None');
    // Only the live grant offers a revoke.
    expect(
      screen.getByRole('button', { name: /revoke board grant for alice/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: /revoke system_admin grant for bob/i,
      }),
    ).not.toBeInTheDocument();
  });

  it('revokes a live grant and reloads', async () => {
    const user = userEvent.setup();
    mocked.fetchAccessGrants.mockResolvedValue([grant()]);
    mocked.revokeAccess.mockResolvedValue(undefined);
    render(<AccessPanel />);

    await user.click(
      await screen.findByRole('button', {
        name: /revoke board grant for alice/i,
      }),
    );

    await waitFor(() => expect(mocked.revokeAccess).toHaveBeenCalledWith('g1'));
    expect(await screen.findByText('Access revoked.')).toBeInTheDocument();
    expect(mocked.fetchAccessGrants).toHaveBeenCalledTimes(2);
  });

  it('surfaces the last-System-Administrator refusal verbatim', async () => {
    const user = userEvent.setup();
    const refusal =
      'Revoking this grant would leave no System Administrator — grant another first.';
    mocked.fetchAccessGrants.mockResolvedValue([
      grant({ grantType: 'system_admin', qualifyingBoardTermId: null }),
    ]);
    mocked.revokeAccess.mockRejectedValue(new Error(refusal));
    render(<AccessPanel />);

    await user.click(
      await screen.findByRole('button', {
        name: /revoke system_admin grant for alice/i,
      }),
    );

    expect(await screen.findByText(`Error: ${refusal}`)).toBeInTheDocument();
  });

  it('grants board access against the chosen qualifying term', async () => {
    const user = userEvent.setup();
    mocked.grantAccess.mockResolvedValue({ id: 'g9' });
    render(<AccessPanel />);
    await screen.findByText(/no access grants recorded/i);
    await openForm(user, 'New access grant');

    await user.type(screen.getByLabelText(/account id to grant/i), 'acct-9');
    await waitFor(() =>
      expect(
        screen.getByRole('option', { name: /100 Main St/ }),
      ).toBeInTheDocument(),
    );
    await user.selectOptions(
      screen.getByLabelText(/qualifying board term/i),
      't1',
    );
    await user.click(screen.getByRole('button', { name: 'Grant access' }));

    await waitFor(() =>
      expect(mocked.grantAccess).toHaveBeenCalledWith({
        accountId: 'acct-9',
        grantType: 'board',
        qualifyingBoardTermId: 't1',
      }),
    );
    expect(await screen.findByText('Access granted.')).toBeInTheDocument();
    // The editor closes once the grant is recorded.
    expect(screen.queryByRole('form')).toBeNull();
  });

  it('refuses a board grant with no qualifying term chosen', async () => {
    const user = userEvent.setup();
    render(<AccessPanel />);
    await screen.findByText(/no access grants recorded/i);
    await openForm(user, 'New access grant');

    await user.type(screen.getByLabelText(/account id to grant/i), 'acct-9');
    await user.click(screen.getByRole('button', { name: 'Grant access' }));

    expect(
      await screen.findByText(/choose the board term that qualifies/i),
    ).toBeInTheDocument();
    expect(mocked.grantAccess).not.toHaveBeenCalled();
  });

  it('requires evidence before recording a manual verification', async () => {
    const user = userEvent.setup();
    mocked.manualVerifyPersonLink.mockResolvedValue({
      id: 'l9',
      verificationId: 'v9',
    });
    render(<AccessPanel />);
    await screen.findByText(/no person links recorded/i);
    await openForm(user, 'Verify by hand');

    await user.type(screen.getByLabelText(/account id to link/i), 'acct-9');
    await waitFor(() =>
      expect(
        screen.getByRole('option', { name: 'Alice Owner' }),
      ).toBeInTheDocument(),
    );
    await user.selectOptions(screen.getByLabelText(/^person$/i), 'party-1');
    await user.click(
      screen.getByRole('button', { name: /record person link/i }),
    );

    expect(
      await screen.findByText(/evidence is required to record/i),
    ).toBeInTheDocument();
    expect(mocked.manualVerifyPersonLink).not.toHaveBeenCalled();

    // A locator-carrying kind still needs its reference before the call.
    await user.selectOptions(screen.getByLabelText(/evidence/i), 'document');
    await user.click(
      screen.getByRole('button', { name: /record person link/i }),
    );
    expect(
      await screen.findByText(/enter the reference for the evidence/i),
    ).toBeInTheDocument();
    expect(mocked.manualVerifyPersonLink).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/document id/i), 'doc-1');
    await user.click(
      screen.getByRole('button', { name: /record person link/i }),
    );
    await waitFor(() =>
      expect(mocked.manualVerifyPersonLink).toHaveBeenCalledWith({
        accountId: 'acct-9',
        personId: 'party-1',
        reason: 'manual_board_decision',
        evidence: { kind: 'document', documentId: 'doc-1' },
      }),
    );
  });

  it('unlinks a current person link with the chosen end reason', async () => {
    const user = userEvent.setup();
    mocked.fetchPersonLinks.mockResolvedValue([link()]);
    mocked.unlinkPersonLink.mockResolvedValue(undefined);
    render(<AccessPanel />);

    await user.click(
      await screen.findByRole('button', { name: /unlink alice@example\.com/i }),
    );
    // No reason chosen yet: the helper is never called.
    expect(
      await screen.findByText(/choose why this link is ending/i),
    ).toBeInTheDocument();
    expect(mocked.unlinkPersonLink).not.toHaveBeenCalled();

    await user.selectOptions(
      screen.getByLabelText(/end reason for alice@example\.com/i),
      'recorded_in_error',
    );
    await user.click(
      screen.getByRole('button', { name: /unlink alice@example\.com/i }),
    );
    await waitFor(() =>
      expect(mocked.unlinkPersonLink).toHaveBeenCalledWith({
        linkId: 'l1',
        endReason: 'recorded_in_error',
      }),
    );
  });

  it('lists person links, heading each row with the account', async () => {
    mocked.fetchPersonLinks.mockResolvedValue([
      link(),
      link({
        id: 'l2',
        accountId: 'acct-2',
        accountEmail: null,
        accountName: 'Bob Former',
        personDisplayName: 'Bob Former',
        current: false,
        endedAt: Date.UTC(2026, 5, 1, 12, 0),
        endReason: 'account_replaced',
      }),
    ]);
    render(<AccessPanel />);

    const alice = rowOf(
      await screen.findByRole('rowheader', { name: 'alice@example.com' }),
    );
    expect(cellsOf(alice).slice(0, 3)).toEqual([
      'Person Alice Owner',
      'Status Current',
      expect.stringMatching(
        /^Verified otp_email \(automatic_contact_proof\) on .*2026/,
      ),
    ]);
    // Only a current link offers its end reason and Unlink.
    expect(
      within(alice).getByRole('combobox', {
        name: 'End reason for alice@example.com',
      }),
    ).toBeInTheDocument();
    const bob = rowOf(screen.getByRole('rowheader', { name: 'Bob Former' }));
    expect(cellsOf(bob)[1]).toBe('Status Ended');
    expect(cellsOf(bob)[3]).toMatch(/· Ended .*2026.* \(account_replaced\)$/);
    expect(within(bob).queryByRole('button')).toBeNull();
    expect(within(bob).queryByRole('combobox')).toBeNull();
  });

  it('keeps both forms closed until their buttons open them, one at a time', async () => {
    const user = userEvent.setup();
    render(<AccessPanel />);
    await screen.findByText(/no access grants recorded/i);
    expect(screen.queryByRole('form')).toBeNull();

    await openForm(user, 'New access grant');
    expect(screen.getByRole('form', { name: 'Grant access' })).toBeVisible();
    expect(screen.getByLabelText(/account id to grant/i)).toHaveFocus();

    await openForm(user, 'Verify by hand');
    expect(screen.queryByRole('form', { name: 'Grant access' })).toBeNull();
    expect(screen.getByRole('form', { name: 'Verify by hand' })).toBeVisible();
    expect(screen.getByLabelText(/account id to link/i)).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Close the editor' }));
    expect(screen.queryByRole('form')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Verify by hand' }),
    ).toHaveFocus();
  });

  it('keeps what was typed when its button is pressed again', async () => {
    const user = userEvent.setup();
    render(<AccessPanel />);
    await screen.findByText(/no access grants recorded/i);
    await openForm(user, 'New access grant');
    await user.type(screen.getByLabelText(/account id to grant/i), 'acct-9');
    await openForm(user, 'New access grant');
    expect(screen.getByLabelText(/account id to grant/i)).toHaveValue('acct-9');
    expect(screen.getByLabelText(/account id to grant/i)).toHaveFocus();
  });

  it('opens the grant form from ?new, and keeps ?new in step', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/admin/access?new');
    render(<AccessPanel />);
    expect(
      await screen.findByRole('form', { name: 'Grant access' }),
    ).toBeVisible();
    expect(window.location.search).toBe('?new');
    // The manual verification form is no create form of `?new`'s.
    await openForm(user, 'Verify by hand');
    expect(window.location.search).toBe('');
    await openForm(user, 'New access grant');
    expect(window.location.search).toBe('?new');
  });
});
