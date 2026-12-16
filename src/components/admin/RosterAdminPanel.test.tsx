import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RosterAdminPanel from './RosterAdminPanel';
import * as rosterAdmin from '../../lib/roster-admin';
import type { AdminRoster } from '../../lib/roster-admin';
import { associationDateIso } from '../../lib/format';

vi.mock('../../lib/roster-admin');

const mocked = vi.mocked(rosterAdmin);

function roster(overrides: Partial<AdminRoster> = {}): AdminRoster {
  return {
    lots: [],
    people: [],
    organizations: [],
    ownerships: [],
    representations: [],
    contactMethods: [],
    advisories: { ownerlessLotIds: [] },
    ...overrides,
  };
}

function lot(overrides: Partial<AdminRoster['lots'][number]> = {}) {
  return {
    id: 'l1',
    address: '100 Main St',
    unit: null,
    voteWeight: 1,
    retiredDay: null,
    retiredAt: null,
    ownerless: false,
    platLotNumber: null,
    ...overrides,
  };
}

function person(overrides: Partial<AdminRoster['people'][number]> = {}) {
  return {
    partyId: 'p1',
    displayName: 'Jane Doe',
    nameRedacted: false,
    consolidatedIntoPartyId: null,
    ...overrides,
  };
}

function ownership(overrides: Partial<AdminRoster['ownerships'][number]> = {}) {
  return {
    id: 'o1',
    ownerPartyId: 'p1',
    lotId: 'l1',
    startDay: '2019-03-01',
    endDay: null,
    voided: false,
    current: true,
    ...overrides,
  };
}

function contact(
  overrides: Partial<AdminRoster['contactMethods'][number]> = {},
) {
  return {
    id: 'c1',
    partyId: 'p1',
    channel: 'email' as const,
    value: 'jane@example.test',
    redacted: false,
    isPreferred: true,
    startDay: '2019-03-01',
    endDay: null,
    voided: false,
    ...overrides,
  };
}

function organization(
  overrides: Partial<AdminRoster['organizations'][number]> = {},
) {
  return {
    partyId: 'org1',
    legalName: 'Oak Holdings LLC',
    displayName: null,
    consolidatedIntoPartyId: null,
    ...overrides,
  };
}

function representation(
  overrides: Partial<AdminRoster['representations'][number]> = {},
) {
  return {
    id: 'r1',
    representativePersonId: 'p2',
    organizationPartyId: 'org1',
    scopeKind: 'organization' as const,
    scopeLotIds: [],
    startDay: '2021-02-02',
    endDay: null,
    voided: false,
    current: true,
    ...overrides,
  };
}

/** A lot with one owner, who has a preferred email and a second email. */
const OWNED = roster({
  lots: [lot()],
  people: [person()],
  ownerships: [ownership()],
  contactMethods: [
    contact(),
    contact({
      id: 'c2',
      value: 'jane.second@example.test',
      isPreferred: false,
      startDay: '2024-01-04',
    }),
  ],
});

let createObjectUrl = vi.fn(() => 'blob:roster');

beforeEach(() => {
  vi.resetAllMocks();
  // The panel keeps its view, lot and finder in the URL; every test starts
  // from the bare panel URL.
  window.history.replaceState(null, '', '/admin/roster');
  mocked.fetchRoster.mockResolvedValue(roster());
  // jsdom implements neither of these; the export path needs both.
  createObjectUrl = vi.fn(() => 'blob:roster');
  Object.defineProperty(URL, 'createObjectURL', {
    value: createObjectUrl,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    value: vi.fn(),
    configurable: true,
    writable: true,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('RosterAdminPanel', () => {
  it('shows an empty state when the roster has no lots', async () => {
    render(<RosterAdminPanel />);
    expect(
      await screen.findByText(/no lots recorded yet/i),
    ).toBeInTheDocument();
  });

  it('renders the ownerless-lot advisory with addresses', async () => {
    mocked.fetchRoster.mockResolvedValue(
      roster({
        lots: [
          lot({ id: 'l1', address: '100 Main St', ownerless: true }),
          lot({ id: 'l2', address: '200 Oak St' }),
        ],
        advisories: { ownerlessLotIds: ['l1'] },
      }),
    );
    render(<RosterAdminPanel />);

    const advisory = await screen.findByRole('status');
    expect(advisory).toHaveTextContent('Ownerless lots (1)');
    expect(advisory).toHaveTextContent('100 Main St');
    expect(advisory).not.toHaveTextContent('200 Oak St');
  });

  it('retires a lot through the helper and reports it', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(roster({ lots: [lot()] }));
    mocked.retireLot.mockResolvedValue(undefined);
    render(<RosterAdminPanel />);

    await user.click(
      await screen.findByRole('button', { name: 'Retire lot: 100 Main St' }),
    );
    await user.click(screen.getByRole('button', { name: 'Retire lot' }));

    await waitFor(() =>
      expect(mocked.retireLot).toHaveBeenCalledWith(
        expect.objectContaining({ lotId: 'l1' }),
      ),
    );
    expect(await screen.findByText('Lot retired.')).toBeInTheDocument();
  });

  it('surfaces the server refusal verbatim', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(roster({ lots: [lot()] }));
    mocked.retireLot.mockRejectedValue(
      new Error(
        'A current board term names this lot as its qualifying lot — substitute or end the term first',
      ),
    );
    render(<RosterAdminPanel />);

    await user.click(
      await screen.findByRole('button', { name: 'Retire lot: 100 Main St' }),
    );
    await user.click(screen.getByRole('button', { name: 'Retire lot' }));

    expect(
      await screen.findByText(
        /A current board term names this lot as its qualifying lot — substitute or end the term first/,
      ),
    ).toBeInTheDocument();
  });

  it('consolidation requires an explicitly chosen survivor', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(
      roster({
        people: [
          person({ partyId: 'p1', displayName: 'Jane Doe' }),
          person({ partyId: 'p2', displayName: 'Jane A. Doe' }),
        ],
      }),
    );
    mocked.consolidateParties.mockResolvedValue(undefined);
    render(<RosterAdminPanel />);

    await user.click(await screen.findByRole('tab', { name: 'Parties' }));
    await user.click(
      screen.getByRole('button', { name: 'Consolidate duplicates' }),
    );

    // The survivor is never preselected, so the flow cannot advance on the
    // duplicate alone.
    const survivor = screen.getByLabelText('Surviving party');
    expect(survivor).toHaveValue('');
    await user.selectOptions(screen.getByLabelText('Duplicate party'), 'p1');
    expect(
      screen.getByRole('button', { name: 'Review consolidation' }),
    ).toBeDisabled();

    await user.selectOptions(survivor, 'p2');
    await user.click(
      screen.getByRole('button', { name: 'Review consolidation' }),
    );

    // Reviewing summarises the direction; nothing is written until confirmed.
    expect(screen.getByText(/will be consolidated into/i)).toBeInTheDocument();
    expect(mocked.consolidateParties).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole('button', { name: 'Confirm consolidation' }),
    );
    await waitFor(() =>
      expect(mocked.consolidateParties).toHaveBeenCalledWith(
        expect.objectContaining({
          duplicatePartyId: 'p1',
          survivorPartyId: 'p2',
        }),
      ),
    );
  });

  it('exports only after a confirm stating the permanent record and the loss of control', async () => {
    const user = userEvent.setup();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    mocked.exportRoster.mockResolvedValue({
      generatedAt: Date.UTC(2026, 7, 17, 16),
      roster: roster(),
    });
    render(<RosterAdminPanel />);
    await screen.findByText(/no lots recorded yet/i);

    await user.click(screen.getByRole('button', { name: 'Export roster' }));
    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringMatching(/permanently recorded as an Access Event/),
    );
    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringMatching(/removes personal data from the system/),
    );
    expect(mocked.exportRoster).not.toHaveBeenCalled();

    confirmSpy.mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: 'Export roster' }));
    await waitFor(() => expect(mocked.exportRoster).toHaveBeenCalled());
    expect(createObjectUrl).toHaveBeenCalled();
  });
});

describe('RosterAdminPanel lot records', () => {
  it('adds a lot, leaving a blank weight to the server default', async () => {
    const user = userEvent.setup();
    mocked.createLot.mockResolvedValue(undefined);
    render(<RosterAdminPanel />);

    await user.click(await screen.findByRole('button', { name: 'Add a lot' }));
    await user.type(screen.getByLabelText('Address'), '5 Pine Way');
    await user.click(screen.getByRole('button', { name: 'Add lot' }));

    await waitFor(() =>
      expect(mocked.createLot).toHaveBeenCalledWith(
        expect.objectContaining({
          address: '5 Pine Way',
          unit: undefined,
          voteWeight: undefined,
        }),
      ),
    );
    expect(await screen.findByText('Lot recorded.')).toBeInTheDocument();
  });

  it('sends a typed weight as a number', async () => {
    const user = userEvent.setup();
    mocked.createLot.mockResolvedValue(undefined);
    render(<RosterAdminPanel />);

    await user.click(await screen.findByRole('button', { name: 'Add a lot' }));
    await user.type(screen.getByLabelText('Address'), '5 Pine Way');
    await user.type(screen.getByLabelText('Vote weight (blank means 1)'), '2');
    await user.click(screen.getByRole('button', { name: 'Add lot' }));

    await waitFor(() =>
      expect(mocked.createLot).toHaveBeenCalledWith(
        expect.objectContaining({ voteWeight: 2 }),
      ),
    );
  });

  it('edits a lot through a row action named for the lot', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(roster({ lots: [lot()] }));
    mocked.updateLot.mockResolvedValue(undefined);
    render(<RosterAdminPanel />);

    await user.click(
      await screen.findByRole('button', { name: 'Edit lot: 100 Main St' }),
    );
    const weight = screen.getByLabelText('Vote weight');
    await user.clear(weight);
    await user.type(weight, '3');
    await user.click(screen.getByRole('button', { name: 'Save lot' }));

    await waitFor(() =>
      expect(mocked.updateLot).toHaveBeenCalledWith(
        expect.objectContaining({
          lotId: 'l1',
          address: '100 Main St',
          unit: null,
          voteWeight: 3,
          expected: {
            address: '100 Main St',
            unit: null,
            voteWeight: 1,
            platLotNumber: null,
          },
        }),
      ),
    );
    expect(await screen.findByText('Lot updated.')).toBeInTheDocument();
  });

  it('refuses a blank weight on edit instead of guessing one', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(roster({ lots: [lot()] }));
    render(<RosterAdminPanel />);

    await user.click(
      await screen.findByRole('button', { name: 'Edit lot: 100 Main St' }),
    );
    await user.clear(screen.getByLabelText('Vote weight'));
    await user.click(screen.getByRole('button', { name: 'Save lot' }));

    expect(
      await screen.findByText(/Enter a vote weight of 1 or more/),
    ).toBeInTheDocument();
    expect(mocked.updateLot).not.toHaveBeenCalled();
  });

  it('offers no edit on a retired lot', async () => {
    mocked.fetchRoster.mockResolvedValue(
      roster({
        lots: [lot({ retiredDay: '2026-01-01', retiredAt: 1767225600000 })],
      }),
    );
    render(<RosterAdminPanel />);

    expect(
      await screen.findByRole('button', {
        name: 'Correct retirement of 100 Main St',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Edit lot: 100 Main St' }),
    ).not.toBeInTheDocument();
  });
});

it('shows the recorded plat label beside the address and sends corrections with the loaded label', async () => {
  const user = userEvent.setup();
  mocked.fetchRoster.mockResolvedValue(
    roster({ lots: [lot({ platLotNumber: '12A' })] }),
  );
  mocked.updateLot.mockResolvedValue(undefined);
  render(<RosterAdminPanel />);
  await user.click(
    await screen.findByRole('button', {
      name: 'Edit lot: 100 Main St - Lot 12A',
    }),
  );
  const input = screen.getByDisplayValue('12A');
  await user.clear(input);
  await user.type(input, '12B');
  await user.click(screen.getByRole('button', { name: 'Save lot' }));
  await waitFor(() =>
    expect(mocked.updateLot).toHaveBeenCalledWith(
      expect.objectContaining({
        platLotNumber: '12B',
        expected: expect.objectContaining({ platLotNumber: '12A' }),
      }),
    ),
  );
});
it('allows a supplied plat number on creation without inventing one for a blank field', async () => {
  const user = userEvent.setup();
  mocked.createLot.mockResolvedValue(undefined);
  render(<RosterAdminPanel />);
  await user.click(await screen.findByRole('button', { name: 'Add a lot' }));
  const number = screen.getByLabelText('Plat lot number');
  expect(number).toHaveValue('');
  await user.type(number, '12A');
  await user.type(screen.getByLabelText('Address'), '5 Example Way');
  await user.click(screen.getByRole('button', { name: 'Add lot' }));
  await waitFor(() =>
    expect(mocked.createLot).toHaveBeenCalledWith(
      expect.objectContaining({ platLotNumber: '12A' }),
    ),
  );
});

describe('RosterAdminPanel contact methods', () => {
  it('caps the typed value at the roster’s length for the chosen channel', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(OWNED);
    render(<RosterAdminPanel />);
    await user.click(
      await screen.findByRole('button', {
        name: 'Add a contact method for Jane Doe',
      }),
    );
    const value = screen.getByLabelText('Value');
    expect(value).toHaveAttribute('maxLength', '320');
    await user.selectOptions(screen.getByLabelText('Channel'), 'sms');
    expect(value).toHaveAttribute('maxLength', '32');
  });

  it('names each open contact form, and its close button, for the owner and row it acts on', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(
      roster({
        ...OWNED,
        people: [
          person(),
          person({ partyId: 'p2', displayName: 'Sam Sample' }),
        ],
        ownerships: [ownership(), ownership({ id: 'o2', ownerPartyId: 'p2' })],
      }),
    );
    render(<RosterAdminPanel />);

    for (const name of ['Jane Doe', 'Sam Sample']) {
      await user.click(
        await screen.findByRole('button', {
          name: `Add a contact method for ${name}`,
        }),
      );
    }
    for (const name of ['Jane Doe', 'Sam Sample']) {
      const form = screen.getByRole('form', {
        name: `Add a contact method for ${name}`,
      });
      expect(
        within(form).getByRole('button', {
          name: `Close: Add a contact method for ${name}`,
        }),
      ).toBeInTheDocument();
    }

    const row = 'Jane Doe: Email jane@example.test';
    await user.click(
      screen.getByRole('button', { name: `End contact method for ${row}` }),
    );
    expect(
      screen.getByRole('form', { name: `End contact method: ${row}` }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `Close: End contact method: ${row}` }),
    ).toBeInTheDocument();
  });

  it('adds a contact method for the owner it sits under', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(OWNED);
    mocked.addContactMethod.mockResolvedValue({ id: 'new' });
    render(<RosterAdminPanel />);
    await user.click(
      await screen.findByRole('button', {
        name: 'Add a contact method for Jane Doe',
      }),
    );
    await user.selectOptions(screen.getByLabelText('Channel'), 'sms');
    await user.type(screen.getByLabelText('Value'), ' +15555550123 ');
    await user.click(
      screen.getByRole('checkbox', {
        name: 'Make this the preferred method on its channel',
      }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Add contact method' }),
    );

    await waitFor(() =>
      expect(mocked.addContactMethod).toHaveBeenCalledWith({
        partyId: 'p1',
        channel: 'sms',
        value: '+15555550123',
        startDay: undefined,
        isPreferred: true,
      }),
    );
    expect(
      await screen.findByText('Contact method added.'),
    ).toBeInTheDocument();
  });

  it('sets preferred, ends and voids a contact method by the row it names', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(OWNED);
    render(<RosterAdminPanel />);
    const second = 'Jane Doe: Email jane.second@example.test';

    await user.click(
      await screen.findByRole('button', {
        name: `Set preferred contact method for ${second}`,
      }),
    );
    await waitFor(() =>
      expect(mocked.setPreferredContactMethod).toHaveBeenCalledWith('c2'),
    );
    // The preferred one offers no Set preferred of its own.
    expect(
      screen.queryByRole('button', {
        name: 'Set preferred contact method for Jane Doe: Email jane@example.test',
      }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: `End contact method for ${second}` }),
    );
    await user.type(
      screen.getByLabelText('End day (defaults to today)'),
      '2026-05-01',
    );
    await user.click(
      screen.getByRole('button', { name: 'End contact method' }),
    );
    await waitFor(() =>
      expect(mocked.endContactMethod).toHaveBeenCalledWith({
        contactMethodId: 'c2',
        endDay: '2026-05-01',
      }),
    );

    await user.click(
      screen.getByRole('button', { name: `Void contact method for ${second}` }),
    );
    await waitFor(() =>
      expect(mocked.voidContactMethod).toHaveBeenCalledWith('c2'),
    );
  });

  it('offers only Void on an ended contact method, and nothing on a voided one', async () => {
    mocked.fetchRoster.mockResolvedValue(
      roster({
        ...OWNED,
        contactMethods: [
          contact({ id: 'c1', isPreferred: false, endDay: '2025-01-01' }),
          contact({
            id: 'c2',
            value: 'old@example.test',
            isPreferred: false,
            voided: true,
          }),
        ],
      }),
    );
    render(<RosterAdminPanel />);
    const ended = 'Jane Doe: Email jane@example.test';

    expect(
      await screen.findByRole('button', {
        name: `Void contact method for ${ended}`,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: `End contact method for ${ended}` }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: `Set preferred contact method for ${ended}`,
      }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Ended January 1, 2025/)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /old@example\.test/ }),
    ).not.toBeInTheDocument();
  });
});

describe('RosterAdminPanel by lot', () => {
  const TWO_LOTS = roster({
    lots: [lot(), lot({ id: 'l2', address: '200 Oak St' })],
    people: [person(), person({ partyId: 'p2', displayName: 'Sam Sample' })],
    ownerships: [
      ownership(),
      ownership({ id: 'o2', ownerPartyId: 'p2', lotId: 'l2' }),
    ],
    contactMethods: [
      contact({ id: 'c9', partyId: 'p2', value: 'sam@example.test' }),
    ],
  });

  it('shows the chosen lot with its owners and their contact methods', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(TWO_LOTS);
    render(<RosterAdminPanel />);

    // The first lot is chosen until another is picked.
    const first = await screen.findByRole('button', { name: /^100 Main St/ });
    expect(first).toHaveAttribute('aria-current', 'true');
    expect(
      screen.getByRole('heading', { level: 2, name: '100 Main St' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('article', { name: 'Owner: Jane Doe' }),
    ).toBeVisible();

    await user.click(screen.getByRole('button', { name: /^200 Oak St/ }));

    expect(screen.getByRole('button', { name: /^200 Oak St/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(first).not.toHaveAttribute('aria-current');
    const owner = screen.getByRole('article', { name: 'Owner: Sam Sample' });
    expect(owner).toHaveTextContent('Owner since March 1, 2019');
    expect(
      within(owner).getByRole('list', {
        name: 'Contact methods: Sam Sample',
      }),
    ).toHaveTextContent('sam@example.test');
    expect(
      screen.queryByRole('article', { name: 'Owner: Jane Doe' }),
    ).not.toBeInTheDocument();
    expect(window.location.search).toBe('?lot=l2');
  });

  it('opens the lot the URL names', async () => {
    window.history.replaceState(null, '', '/admin/roster?lot=l2');
    mocked.fetchRoster.mockResolvedValue(TWO_LOTS);
    render(<RosterAdminPanel />);

    expect(
      await screen.findByRole('heading', { level: 2, name: '200 Oak St' }),
    ).toBeInTheDocument();
  });

  it('shows a listed lot when the finder hides the one picked', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/admin/roster?lot=l1');
    mocked.fetchRoster.mockResolvedValue(TWO_LOTS);
    render(<RosterAdminPanel />);
    expect(
      await screen.findByRole('heading', { level: 2, name: '100 Main St' }),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText('Find a lot by address or plat number'),
      'oak',
    );

    expect(
      screen.getByRole('heading', { level: 2, name: '200 Oak St' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { level: 2, name: '100 Main St' }),
    ).not.toBeInTheDocument();
  });

  it('finds a lot by address and keeps the words in the URL', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(TWO_LOTS);
    render(<RosterAdminPanel />);

    await user.type(
      await screen.findByLabelText('Find a lot by address or plat number'),
      'oak',
    );

    const list = screen.getByRole('list', { name: 'Lots' });
    expect(within(list).getAllByRole('button')).toHaveLength(1);
    expect(list).toHaveTextContent('200 Oak St');
    expect(window.location.search).toBe('?q=oak');
    // The lot shown is always one the finder still lists.
    expect(
      screen.getByRole('heading', { level: 2, name: '200 Oak St' }),
    ).toBeInTheDocument();

    await user.clear(
      screen.getByLabelText('Find a lot by address or plat number'),
    );
    await user.type(
      screen.getByLabelText('Find a lot by address or plat number'),
      'nowhere',
    );
    expect(screen.getByText('No lots match.')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { level: 2, name: /Main St|Oak St/ }),
    ).not.toBeInTheDocument();
  });

  it('names who represents an organization that owns the lot', async () => {
    mocked.fetchRoster.mockResolvedValue(
      roster({
        lots: [lot()],
        people: [person({ partyId: 'p2', displayName: 'Rae Agent' })],
        organizations: [organization()],
        ownerships: [ownership({ ownerPartyId: 'org1' })],
        representations: [
          representation(),
          representation({
            id: 'r2',
            representativePersonId: 'p2',
            current: false,
            endDay: '2020-01-01',
          }),
        ],
      }),
    );
    render(<RosterAdminPanel />);

    expect(
      await screen.findByRole('article', { name: 'Owner: Oak Holdings LLC' }),
    ).toHaveTextContent('Owner since March 1, 2019 · represented by Rae Agent');
  });

  it('ends an ownership with its day', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(OWNED);
    mocked.endOwnership.mockResolvedValue(undefined);
    render(<RosterAdminPanel />);

    await user.click(
      await screen.findByRole('button', {
        name: 'End ownership of 100 Main St by Jane Doe',
      }),
    );
    await user.type(screen.getByLabelText('End day'), '2026-06-30');
    await user.click(screen.getByRole('button', { name: 'End ownership' }));

    await waitFor(() =>
      expect(mocked.endOwnership).toHaveBeenCalledWith({
        ownershipId: 'o1',
        endDay: '2026-06-30',
        substitutions: undefined,
        evidence: undefined,
      }),
    );
    expect(await screen.findByText('Ownership ended.')).toBeInTheDocument();
  });

  it('sends a board term substitution with an ending', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(
      roster({
        ...OWNED,
        lots: [lot(), lot({ id: 'l2', address: '200 Oak St' })],
      }),
    );
    render(<RosterAdminPanel />);

    await user.click(
      await screen.findByRole('button', {
        name: 'End ownership of 100 Main St by Jane Doe',
      }),
    );
    await user.type(screen.getByLabelText('End day'), '2026-06-30');
    await user.click(screen.getByRole('button', { name: 'Add substitution' }));
    await user.type(screen.getByLabelText('Term ID'), ' term-1 ');
    await user.selectOptions(
      screen.getByLabelText('Replacement qualifying lot'),
      'l2',
    );
    await user.click(screen.getByRole('button', { name: 'End ownership' }));

    await waitFor(() =>
      expect(mocked.endOwnership).toHaveBeenCalledWith(
        expect.objectContaining({
          substitutions: [{ termId: 'term-1', qualifyingLotId: 'l2' }],
        }),
      ),
    );
  });

  it('voids an ownership, and offers only Void on an earlier one', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(
      roster({
        lots: [lot()],
        people: [
          person(),
          person({ partyId: 'p2', displayName: 'Sam Sample' }),
        ],
        ownerships: [
          ownership(),
          ownership({
            id: 'o0',
            ownerPartyId: 'p2',
            startDay: '2010-01-01',
            endDay: '2019-03-01',
            current: false,
          }),
        ],
      }),
    );
    render(<RosterAdminPanel />);

    const earlier = await screen.findByRole('row', { name: /Sam Sample/ });
    expect(earlier).toHaveTextContent('Ended');
    expect(
      within(earlier).queryByRole('button', { name: /^End/ }),
    ).not.toBeInTheDocument();
    await user.click(
      within(earlier).getByRole('button', {
        name: 'Void ownership of 100 Main St by Sam Sample',
      }),
    );
    await waitFor(() =>
      expect(mocked.voidOwnership).toHaveBeenCalledWith('o0'),
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Void ownership of 100 Main St by Jane Doe',
      }),
    );
    await waitFor(() =>
      expect(mocked.voidOwnership).toHaveBeenCalledWith('o1'),
    );
  });

  it('records an ownership of the chosen lot', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(
      roster({
        lots: [
          lot(),
          lot({ id: 'l2', address: '200 Oak St', ownerless: true }),
        ],
        people: [person()],
        advisories: { ownerlessLotIds: ['l2'] },
      }),
    );
    mocked.createOwnership.mockResolvedValue({ id: 'new' });
    render(<RosterAdminPanel />);

    await user.click(
      await screen.findByRole('button', { name: /^200 Oak St — ownerless/ }),
    );
    expect(
      screen.getByText('No current ownership is recorded for this lot.'),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', {
        name: 'Record an ownership of 200 Oak St',
      }),
    );
    await user.selectOptions(screen.getByLabelText('Owner'), 'p1');
    await user.type(screen.getByLabelText('Start day'), '2026-04-01');
    await user.click(screen.getByRole('button', { name: 'Record ownership' }));

    await waitFor(() =>
      expect(mocked.createOwnership).toHaveBeenCalledWith({
        ownerPartyId: 'p1',
        lotId: 'l2',
        startDay: '2026-04-01',
        evidence: undefined,
      }),
    );
    expect(await screen.findByText('Ownership recorded.')).toBeInTheDocument();
  });

  it('corrects a retirement and offers no new ownership on a retired lot', async () => {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(
      roster({
        lots: [lot({ retiredDay: '2026-01-01', retiredAt: 1767225600000 })],
      }),
    );
    render(<RosterAdminPanel />);

    await user.click(
      await screen.findByRole('button', {
        name: 'Correct retirement of 100 Main St',
      }),
    );
    await waitFor(() =>
      expect(mocked.correctLotRetirement).toHaveBeenCalledWith('l1'),
    );
    expect(
      screen.queryByRole('button', { name: /^Record an ownership/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^Retire lot/ }),
    ).not.toBeInTheDocument();
  });

  it('keeps Add a lot in the URL as ?new and hands focus back when it closes', async () => {
    const user = userEvent.setup();
    render(<RosterAdminPanel />);
    const add = await screen.findByRole('button', { name: 'Add a lot' });

    await user.click(add);
    expect(screen.getByLabelText('Plat lot number')).toHaveFocus();
    expect(window.location.search).toBe('?new');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(
      screen.queryByRole('form', { name: 'Add a lot' }),
    ).not.toBeInTheDocument();
    expect(add).toHaveFocus();
    expect(window.location.search).toBe('');
  });

  it('opens Add a lot from ?new', async () => {
    window.history.replaceState(null, '', '/admin/roster?new');
    render(<RosterAdminPanel />);

    expect(
      await screen.findByRole('form', { name: 'Add a lot' }),
    ).toBeInTheDocument();
    // It sits above the lot card's own h2, so it is a section of the
    // panel, not of that lot.
    expect(
      screen.getByRole('heading', { level: 2, name: 'Add a lot' }),
    ).toBeInTheDocument();
  });
});

describe('RosterAdminPanel views', () => {
  it('opens the view the URL names and keeps the chosen tab there', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/admin/roster?view=parties');
    mocked.fetchRoster.mockResolvedValue(roster({ people: [person()] }));
    render(<RosterAdminPanel />);

    expect(await screen.findByRole('tab', { name: 'Parties' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(
      await screen.findByRole('rowheader', { name: 'Jane Doe' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Representations' }));
    expect(window.location.search).toBe('?view=representations');
    expect(
      screen.getByText('No representations recorded yet.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'By lot' }));
    expect(window.location.search).toBe('');
  });

  it('moves between views with the arrow keys, Home and End', async () => {
    const user = userEvent.setup();
    render(<RosterAdminPanel />);
    const byLot = await screen.findByRole('tab', { name: 'By lot' });
    expect(byLot).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: 'Parties' })).toHaveAttribute(
      'tabindex',
      '-1',
    );

    byLot.focus();
    await user.keyboard('{ArrowRight}');
    const parties = screen.getByRole('tab', { name: 'Parties' });
    expect(parties).toHaveFocus();
    expect(parties).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAttribute(
      'aria-labelledby',
      parties.id,
    );

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Representations' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(byLot).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Representations' })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(byLot).toHaveFocus();
    expect(byLot).toHaveAttribute('aria-selected', 'true');
  });
});

describe('RosterAdminPanel parties', () => {
  async function openParties(data: AdminRoster) {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(data);
    render(<RosterAdminPanel />);
    await user.click(await screen.findByRole('tab', { name: 'Parties' }));
    return user;
  }

  it('adds a person', async () => {
    mocked.createPerson.mockResolvedValue({ id: 'new' });
    const user = await openParties(roster());
    await user.click(screen.getByRole('button', { name: 'Add a person' }));
    await user.type(screen.getByLabelText('Full name'), '  Pat Example ');
    await user.click(screen.getByRole('button', { name: 'Add person' }));

    await waitFor(() =>
      expect(mocked.createPerson).toHaveBeenCalledWith({
        fullName: 'Pat Example',
        evidence: undefined,
      }),
    );
    expect(await screen.findByText('Person recorded.')).toBeInTheDocument();
  });

  it('corrects a person’s name with its evidence', async () => {
    const user = await openParties(roster({ people: [person()] }));
    await user.click(
      screen.getByRole('button', { name: 'Correct name of Jane Doe' }),
    );
    const name = screen.getByLabelText('Full name');
    expect(name).toHaveValue('Jane Doe');
    await user.clear(name);
    await user.type(name, 'Jane Q. Doe');
    await user.selectOptions(
      screen.getByLabelText('Evidence (optional)'),
      'operator_observation',
    );
    await user.click(screen.getByRole('button', { name: 'Save correction' }));

    await waitFor(() =>
      expect(mocked.correctPersonName).toHaveBeenCalledWith({
        personId: 'p1',
        fullName: 'Jane Q. Doe',
        evidence: { kind: 'operator_observation' },
      }),
    );
  });

  it('starts a redacted name blank rather than from its fallback', async () => {
    const user = await openParties(
      roster({
        people: [person({ displayName: 'Person p1', nameRedacted: true })],
      }),
    );
    expect(
      screen.getByRole('rowheader', { name: 'Person p1 — name redacted' }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Correct name of Person p1' }),
    );
    expect(screen.getByLabelText('Full name')).toHaveValue('');
  });

  it('corrects an organization’s name, a blank display name clearing it', async () => {
    const user = await openParties(
      roster({
        organizations: [organization({ displayName: 'Oak Holdings' })],
      }),
    );
    expect(screen.getByRole('row', { name: /Oak Holdings/ })).toHaveTextContent(
      'Legal name: Oak Holdings LLC',
    );
    await user.click(
      screen.getByRole('button', { name: 'Correct name of Oak Holdings LLC' }),
    );
    await user.clear(screen.getByLabelText('Display name (blank clears it)'));
    await user.click(screen.getByRole('button', { name: 'Save correction' }));

    await waitFor(() =>
      expect(mocked.correctOrganizationName).toHaveBeenCalledWith('org1', {
        legalName: 'Oak Holdings LLC',
        displayName: null,
      }),
    );
  });

  it('corrects a consolidation from the duplicate’s row', async () => {
    const user = await openParties(
      roster({
        people: [
          person({ consolidatedIntoPartyId: 'p2' }),
          person({ partyId: 'p2', displayName: 'Jane A. Doe' }),
        ],
      }),
    );
    expect(screen.getByRole('row', { name: /^Jane Doe/ })).toHaveTextContent(
      'Consolidated into Jane A. Doe',
    );
    expect(
      screen.queryByRole('button', {
        name: 'Correct consolidation of Jane A. Doe',
      }),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('button', {
        name: 'Correct consolidation of Jane Doe',
      }),
    );
    await waitFor(() =>
      expect(mocked.correctConsolidation).toHaveBeenCalledWith('p1'),
    );
  });

  it('opens a party’s contact methods beside the table', async () => {
    mocked.addContactMethod.mockResolvedValue({ id: 'new' });
    const user = await openParties(
      roster({
        people: [person({ partyId: 'p2', displayName: 'Rae Agent' })],
        contactMethods: [contact({ partyId: 'p2', value: 'rae@example.test' })],
      }),
    );
    expect(screen.getByRole('row', { name: /Rae Agent/ })).toHaveTextContent(
      '1 current',
    );
    await user.click(
      screen.getByRole('button', { name: 'Contact methods: Rae Agent' }),
    );
    const pane = screen.getByRole('region', {
      name: 'Contact methods: Rae Agent',
    });
    expect(
      within(pane).getByRole('heading', { name: 'Contact methods: Rae Agent' }),
    ).toHaveFocus();
    expect(pane).toHaveTextContent('rae@example.test');

    await user.click(
      within(pane).getByRole('button', {
        name: 'Add a contact method for Rae Agent',
      }),
    );
    await user.type(within(pane).getByLabelText('Value'), 'rae2@example.test');
    await user.click(
      within(pane).getByRole('button', { name: 'Add contact method' }),
    );
    await waitFor(() =>
      expect(mocked.addContactMethod).toHaveBeenCalledWith(
        expect.objectContaining({
          partyId: 'p2',
          value: 'rae2@example.test',
        }),
      ),
    );
  });
});

describe('RosterAdminPanel organizations', () => {
  async function addOrganization(legalName: string) {
    const user = userEvent.setup();
    render(<RosterAdminPanel />);
    await user.click(await screen.findByRole('tab', { name: 'Parties' }));
    await user.click(
      screen.getByRole('button', { name: 'Add an organization' }),
    );
    fireEvent.change(screen.getByLabelText('Legal name'), {
      target: { value: legalName },
    });
    await user.click(screen.getByRole('button', { name: 'Add organization' }));
  }

  it('reports a plain success when the name matches no organization', async () => {
    mocked.createOrganization.mockResolvedValue({ id: 'o1' });
    await addOrganization('Oak Holdings LLC');

    expect(
      await screen.findByText('Organization recorded.'),
    ).toBeInTheDocument();
    expect(mocked.createOrganization).toHaveBeenCalledWith(
      expect.objectContaining({ legalName: 'Oak Holdings LLC' }),
    );
  });

  it('shows the name-collision warning from a successful create', async () => {
    mocked.createOrganization.mockResolvedValue({
      id: 'o2',
      warning: 'An organization with this name already exists.',
    });
    await addOrganization('Oak Holdings LLC');

    expect(
      await screen.findByText(
        'Organization recorded. An organization with this name already exists.',
      ),
    ).toBeInTheDocument();
  });
});

describe('RosterAdminPanel representations', () => {
  const ORG = {
    lots: [lot(), lot({ id: 'l2', address: '200 Oak St' })],
    people: [person({ partyId: 'p2', displayName: 'Rae Agent' })],
    organizations: [organization()],
  };

  async function openRepresentations(data: AdminRoster) {
    const user = userEvent.setup();
    mocked.fetchRoster.mockResolvedValue(data);
    render(<RosterAdminPanel />);
    await user.click(
      await screen.findByRole('tab', { name: 'Representations' }),
    );
    return user;
  }

  it('records a representation for named lots', async () => {
    mocked.createRepresentation.mockResolvedValue({ id: 'new' });
    const user = await openRepresentations(roster(ORG));
    await user.click(
      screen.getByRole('button', { name: 'Record a representation' }),
    );
    await user.selectOptions(screen.getByLabelText('Representative'), 'p2');
    await user.selectOptions(screen.getByLabelText('Organization'), 'org1');
    await user.type(screen.getByLabelText('Start day'), '2026-02-01');
    await user.selectOptions(screen.getByLabelText('Scope'), 'lots');
    await user.selectOptions(screen.getByLabelText('Lots in scope'), ['l2']);
    await user.click(
      screen.getByRole('button', { name: 'Record representation' }),
    );

    await waitFor(() =>
      expect(mocked.createRepresentation).toHaveBeenCalledWith({
        representativePersonId: 'p2',
        organizationPartyId: 'org1',
        startDay: '2026-02-01',
        endDay: undefined,
        evidence: undefined,
        scopeKind: 'lots',
        lotIds: ['l2'],
      }),
    );
  });

  it('ends, corrects the scope of, and voids a representation by its row', async () => {
    const user = await openRepresentations(
      roster({ ...ORG, representations: [representation()] }),
    );
    const name = 'Rae Agent for Oak Holdings LLC';
    const row = screen.getByRole('row', { name: new RegExp(name) });
    expect(row).toHaveTextContent('Every lot the organization owns');
    expect(row).toHaveTextContent('Current');

    await user.click(
      screen.getByRole('button', { name: `End representation: ${name}` }),
    );
    await user.click(
      screen.getByRole('button', { name: 'End representation' }),
    );
    await waitFor(() =>
      expect(mocked.endRepresentation).toHaveBeenCalledWith({
        representationId: 'r1',
        endDay: undefined,
        substitutions: undefined,
        evidence: undefined,
      }),
    );

    await user.click(
      screen.getByRole('button', { name: `Correct scope: ${name}` }),
    );
    await user.selectOptions(screen.getByLabelText('Scope'), 'lots');
    await user.selectOptions(screen.getByLabelText('Lots in scope'), ['l1']);
    await user.click(screen.getByRole('button', { name: 'Save scope' }));
    await waitFor(() =>
      expect(mocked.correctRepresentationScope).toHaveBeenCalledWith('r1', {
        scopeKind: 'lots',
        lotIds: ['l1'],
      }),
    );

    await user.click(
      screen.getByRole('button', { name: `Void representation: ${name}` }),
    );
    await waitFor(() =>
      expect(mocked.voidRepresentation).toHaveBeenCalledWith('r1'),
    );
  });

  it('offers only Void on an ended representation and nothing on a voided one', async () => {
    await openRepresentations(
      roster({
        ...ORG,
        representations: [
          representation({ endDay: '2025-01-01', current: false }),
          representation({
            id: 'r2',
            organizationPartyId: 'org1',
            representativePersonId: 'p2',
            voided: true,
            current: false,
          }),
        ],
      }),
    );
    const [ended, voided] = screen
      .getAllByRole('row')
      .filter((row) => within(row).queryByRole('rowheader'));
    expect(ended).toHaveTextContent('Ended');
    expect(within(ended).queryByRole('button', { name: /^End/ })).toBeNull();
    // The server refuses a scope correction once the end day has come.
    expect(
      within(ended).queryByRole('button', { name: /^Correct scope/ }),
    ).toBeNull();
    expect(
      within(ended).getByRole('button', { name: /^Void/ }),
    ).toBeInTheDocument();
    expect(voided).toHaveTextContent('Voided');
    expect(within(voided).queryAllByRole('button')).toHaveLength(0);
  });

  it('offers no scope correction on the day a representation ends', async () => {
    await openRepresentations(
      roster({
        ...ORG,
        representations: [representation({ endDay: associationDateIso() })],
      }),
    );
    expect(
      screen.getByRole('button', {
        name: 'Void representation: Rae Agent for Oak Holdings LLC',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^Correct scope/ }),
    ).not.toBeInTheDocument();
  });

  it('still corrects the scope of a representation whose end day is to come', async () => {
    await openRepresentations(
      roster({
        ...ORG,
        representations: [representation({ endDay: '2999-01-01' })],
      }),
    );
    expect(
      screen.getByRole('button', {
        name: 'Correct scope: Rae Agent for Oak Holdings LLC',
      }),
    ).toBeInTheDocument();
  });
});
