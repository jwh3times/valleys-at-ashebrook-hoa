import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RosterAdminPanel from './RosterAdminPanel';
import * as rosterApi from '../../lib/roster-admin';
import * as transferApi from '../../lib/ownership-transfer';
import type { AdminRoster } from '../../lib/roster-admin';
import type { OwnershipTransferPreview } from '../../lib/ownership-transfer';
import { associationDateIso } from '../../lib/format';

vi.mock('../../lib/roster-admin');
vi.mock('../../lib/ownership-transfer');
const data: AdminRoster = {
  lots: [
    {
      id: 'lot',
      address: '100 Example Lane',
      unit: null,
      voteWeight: 1,
      retiredAt: null,
      retiredDay: null,
      ownerless: false,
      platLotNumber: null,
    },
  ],
  people: ['Seller', 'Buyer', 'Co-owner'].map((name) => ({
    partyId: name,
    displayName: `${name} Example`,
    nameRedacted: false,
    consolidatedIntoPartyId: null,
  })),
  organizations: [],
  ownerships: ['Seller', 'Co-owner'].map((name) => ({
    id: `ownership-${name}`,
    ownerPartyId: name,
    lotId: 'lot',
    startDay: '2025-01-01',
    endDay: null,
    voided: false,
    current: true,
  })),
  representations: [],
  contactMethods: [],
  advisories: { ownerlessLotIds: [] },
};
const review: OwnershipTransferPreview = {
  token: 'preview-1',
  lotId: 'lot',
  address: '100 Example Lane',
  effectiveDay: associationDateIso(),
  departing: [{ id: 'Seller', displayName: 'Seller Example' }],
  incoming: [{ id: 'Buyer', displayName: 'Buyer Example' }],
  retained: [{ id: 'Co-owner', displayName: 'Co-owner Example' }],
  authorityLost: [{ id: 'Seller', displayName: 'Seller Example' }],
  authorityGained: [{ id: 'Buyer', displayName: 'Buyer Example' }],
  access: [
    {
      personId: 'Seller',
      displayName: 'Seller Example',
      lotAuthority: 'lost',
      memberAccess: 'retained',
    },
  ],
  boardTerms: [],
  tenanciesEnding: [],
  resetMotionIds: ['motion'],
  reviewFlagCount: 1,
};
beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState(null, '', '/admin/roster');
  vi.mocked(rosterApi.fetchRoster).mockResolvedValue(data);
  vi.mocked(transferApi.previewOwnershipTransfer).mockResolvedValue(review);
  vi.mocked(transferApi.commitOwnershipTransfer).mockResolvedValue({
    ownershipIds: ['new'],
  });
});
async function start() {
  const user = userEvent.setup();
  render(<RosterAdminPanel />);
  await user.click(
    await screen.findByRole('button', {
      name: 'Transfer ownership: 100 Example Lane',
    }),
  );
  await user.click(screen.getByRole('checkbox', { name: 'Seller Example' }));
  await user.click(screen.getByRole('checkbox', { name: 'Buyer Example' }));
  return user;
}
it('requires a preview, invalidates it after an edit, and refreshes the roster after confirmation', async () => {
  const user = await start();
  expect(
    screen.queryByRole('button', { name: 'Confirm ownership transfer' }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Review transfer' }));
  const term = await screen.findByText('Unchanged co-owners');
  expect(term.tagName).toBe('DT');
  expect(term.nextElementSibling).toHaveTextContent('Co-owner Example');
  expect(screen.getByText(/Member Access retained/)).toBeInTheDocument();
  expect(transferApi.commitOwnershipTransfer).not.toHaveBeenCalled();
  await user.click(screen.getByRole('checkbox', { name: 'Buyer Example' }));
  expect(
    screen.queryByRole('button', { name: 'Confirm ownership transfer' }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole('checkbox', { name: 'Buyer Example' }));
  await user.click(screen.getByRole('button', { name: 'Review transfer' }));
  await user.click(
    await screen.findByRole('button', { name: 'Confirm ownership transfer' }),
  );
  await waitFor(() =>
    expect(transferApi.commitOwnershipTransfer).toHaveBeenCalledWith(
      expect.objectContaining({
        lotId: 'lot',
        departingOwnershipIds: ['ownership-Seller'],
        incomingPartyIds: ['Buyer'],
      }),
      'preview-1',
    ),
  );
  expect(
    await screen.findByText('Ownership transfer recorded.'),
  ).toBeInTheDocument();
  expect(rosterApi.fetchRoster).toHaveBeenCalledTimes(2);
});
it('shows a stale-preview error and requires another review before retrying', async () => {
  const user = await start();
  vi.mocked(transferApi.commitOwnershipTransfer).mockRejectedValue(
    new Error('Transfer data changed — review again'),
  );
  await user.click(screen.getByRole('button', { name: 'Review transfer' }));
  await user.click(
    await screen.findByRole('button', { name: 'Confirm ownership transfer' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Transfer data changed',
  );
  expect(
    screen.queryByRole('button', { name: 'Confirm ownership transfer' }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Review transfer' })).toBeEnabled();
});
it('requires a new preview after choosing a Board Term substitute', async () => {
  vi.mocked(rosterApi.fetchRoster).mockResolvedValue({
    ...data,
    lots: [
      ...data.lots,
      {
        ...data.lots[0],
        id: 'other',
        address: '200 Example Lane',
        unit: 'B',
        platLotNumber: '12A',
      },
    ],
  });
  vi.mocked(transferApi.previewOwnershipTransfer).mockResolvedValue({
    ...review,
    boardTerms: [
      {
        termId: 'term',
        personId: 'Seller',
        displayName: 'Seller Example',
        action: 'end',
        substituteLotId: null,
        availableLots: [{ id: 'other', address: '200 Example Lane' }],
        offices: ['president'],
        boardGrantsEnding: 1,
      },
    ],
  });
  const user = await start();
  await user.click(screen.getByRole('button', { name: 'Review transfer' }));
  const substitute = await screen.findByRole('combobox', {
    name: 'Board-qualifying Lot for Seller Example',
  });
  expect(
    within(substitute).getByRole('option', {
      name: '200 Example Lane B - Lot 12A',
    }),
  ).toHaveValue('other');
  await user.selectOptions(substitute, 'other');
  expect(
    screen.queryByRole('button', { name: 'Confirm ownership transfer' }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Review transfer' }));
  await waitFor(() =>
    expect(transferApi.previewOwnershipTransfer).toHaveBeenLastCalledWith(
      expect.objectContaining({
        substitutions: [{ termId: 'term', qualifyingLotId: 'other' }],
      }),
    ),
  );
});
it('cancels without committing a transfer', async () => {
  const user = await start();
  await user.click(screen.getByRole('button', { name: 'Review transfer' }));
  await screen.findByRole('button', { name: 'Confirm ownership transfer' });
  await user.click(screen.getByRole('button', { name: 'Cancel transfer' }));
  expect(
    screen.queryByRole('button', { name: 'Confirm ownership transfer' }),
  ).not.toBeInTheDocument();
  expect(transferApi.commitOwnershipTransfer).not.toHaveBeenCalled();
});

it('takes focus when it opens and hands it back to Transfer ownership when cancelled', async () => {
  const user = userEvent.setup();
  render(<RosterAdminPanel />);
  const open = await screen.findByRole('button', {
    name: 'Transfer ownership: 100 Example Lane',
  });
  await user.click(open);
  expect(
    screen.getByRole('heading', {
      name: 'Transfer ownership: 100 Example Lane',
    }),
  ).toHaveFocus();
  // Only one transfer at a time.
  expect(open).toBeDisabled();

  await user.click(screen.getByRole('button', { name: 'Cancel transfer' }));
  expect(
    screen.queryByRole('region', {
      name: 'Transfer ownership: 100 Example Lane',
    }),
  ).not.toBeInTheDocument();
  expect(open).toHaveFocus();
});

it('names each Tenancy the transfer will end', async () => {
  vi.mocked(transferApi.previewOwnershipTransfer).mockResolvedValue({
    ...review,
    tenanciesEnding: [
      {
        tenancyId: 'ten-1',
        personId: 'tenant',
        displayName: 'Tess Tenant',
        scheduledEndDay: '2099-01-01',
        endDay: '2098-02-01',
      },
    ],
  });
  const user = await start();
  await user.click(screen.getByRole('button', { name: 'Review transfer' }));
  expect(
    await screen.findByText(
      'Tess Tenant: Tenancy ends on February 1, 2098 (was scheduled to end January 1, 2099).',
    ),
  ).toBeInTheDocument();
});
