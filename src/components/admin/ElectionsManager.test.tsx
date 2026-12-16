import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  render,
  screen,
  within,
  waitFor,
  fireEvent,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ElectionsManager from './ElectionsManager';
import * as admin from '../../lib/admin';
import * as content from '../../lib/content';
import { ELECTION_STATUSES } from '../../lib/types';
import type {
  ElectionDetail,
  CandidateSummary,
  LotSummary,
} from '../../lib/types';

vi.mock('../../lib/admin');
vi.mock('../../lib/content');

const mocked = vi.mocked(admin);
const mockedContent = vi.mocked(content);

beforeEach(() => {
  vi.resetAllMocks();
  mocked.fetchLots.mockResolvedValue([]);
  mocked.fetchLotPeople.mockResolvedValue([]);
  mocked.fetchMeetingRosterPeople.mockResolvedValue([]);
  mocked.fetchCalendarEntryOptions.mockResolvedValue({
    configured: false,
    entries: [],
  });
  mocked.fetchRosterPeople.mockResolvedValue([]);
  mocked.fetchProxies.mockResolvedValue([]);
  mockedContent.fetchSiteSettings.mockResolvedValue({
    siteName: 'The Valleys at Ashebrook Residents',
    tagline: '',
    contactEmail: '',
    welcomeHeading: '',
    welcomeBody: '',
    officialMode: true,
    liveVotingEnabled: true,
    lotRecordsEnabled: false,
    tenantAccessEnabled: false,
    onlinePaymentsEnabled: false,
    disclaimerText: '',
    aboutBody: '',
    popularSearches: [],
    heroPhotoMode: false,
    heroPhoto: null,
  });
});

function candidate(
  overrides: Partial<CandidateSummary> = {},
): CandidateSummary {
  return {
    id: 'c1',
    fullName: 'Alice',
    personId: null,
    statementMd: null,
    sequence: 1,
    votes: null,
    won: false,
    withdrawn: false,
    ...overrides,
  };
}

function property(overrides: Partial<LotSummary> = {}): LotSummary {
  return {
    id: 'p1',
    address: '100 Main St',
    unit: null,
    status: 'active',
    voteWeight: 1,
    ...overrides,
  };
}

function election(overrides: Partial<ElectionDetail> = {}): ElectionDetail {
  return {
    id: 'e1',
    meetingId: null,
    title: 'Board Election 2026',
    seats: 2,
    electionDate: '2026-01-15',
    source: 'recorded',
    status: 'draft',
    visibility: 'board',
    candidates: [],
    turnout: {
      ballotsCast: 0,
      weightCast: 0,
      eligibleCount: 0,
      eligibleWeight: 0,
      eligibilityFrozen: false,
    },
    eligibleProperties: [],
    ballots: [],
    calendarEntryId: null,
    ...overrides,
  };
}

describe('ElectionsManager', () => {
  it('shows an empty state when no elections exist', async () => {
    mocked.fetchElections.mockResolvedValue([]);
    render(<ElectionsManager />);
    expect(await screen.findByText(/no elections yet/i)).toBeInTheDocument();
  });

  it('keeps draft and open elections in Active and settled elections in History', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({ id: 'e-void', title: 'Void one', status: 'void' }),
      election({
        id: 'e-certified',
        title: 'Certified one',
        status: 'certified',
      }),
      election({ id: 'e-closed', title: 'Closed one', status: 'closed' }),
      election({ id: 'e-open', title: 'Open one', status: 'open' }),
      election({ id: 'e-draft', title: 'Draft one', status: 'draft' }),
    ]);
    render(<ElectionsManager />);
    await screen.findByText('Draft one');

    expect(screen.getByText('Open one')).toBeInTheDocument();
    expect(screen.queryByText('Closed one')).not.toBeInTheDocument();
    expect(screen.queryByText('Certified one')).not.toBeInTheDocument();
    expect(screen.queryByText('Void one')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^history$/i }));

    expect(screen.queryByText('Draft one')).not.toBeInTheDocument();
    expect(screen.queryByText('Open one')).not.toBeInTheDocument();
    expect(screen.getByText('Closed one')).toBeInTheDocument();
    expect(screen.getByText('Certified one')).toBeInTheDocument();
    expect(screen.getByText('Void one')).toBeInTheDocument();

    const statuses = screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => [
        within(row).getByRole('rowheader').firstChild?.textContent,
        within(row).getByText('Status').closest('td')?.textContent?.trim(),
      ]);
    expect(statuses).toEqual([
      ['Closed one', 'Status Closed'],
      ['Certified one', 'Status Certified'],
      ['Void one', 'Status Void'],
    ]);
  });

  it('offers Recorded and Conducted election sources on create', async () => {
    mocked.fetchElections.mockResolvedValue([]);
    render(<ElectionsManager />);
    await screen.findByText(/no elections yet/i);
    await userEvent.click(screen.getByRole('button', { name: 'New election' }));

    const source = screen.getByLabelText(/^election type$/i);
    expect(
      within(source).getByRole('option', { name: 'Recorded' }),
    ).toHaveValue('recorded');
    expect(
      within(source).getByRole('option', { name: 'Conducted' }),
    ).toHaveValue('conducted');
  });

  it('reconciles conducted Open and Close controls from successive server states', async () => {
    const draft = election({
      id: 'e1',
      title: 'Conducted election',
      source: 'conducted',
    });
    mocked.fetchElections
      .mockResolvedValueOnce([draft])
      .mockResolvedValueOnce([{ ...draft, status: 'open' }])
      .mockResolvedValueOnce([{ ...draft, status: 'closed' }]);
    mocked.openElection.mockResolvedValue(undefined);
    mocked.closeElection.mockResolvedValue(undefined);
    render(<ElectionsManager />);
    await screen.findByText('Conducted election');

    await userEvent.click(
      screen.getByRole('button', { name: /open conducted election/i }),
    );

    await waitFor(() => expect(mocked.openElection).toHaveBeenCalledWith('e1'));
    expect(
      await screen.findByRole('button', { name: /close conducted election/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /open conducted election/i }),
    ).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: /close conducted election/i }),
    );
    await waitFor(() =>
      expect(mocked.closeElection).toHaveBeenCalledWith('e1'),
    );
    expect(screen.queryByText('Conducted election')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^history$/i }));
    expect(await screen.findByText('Conducted election')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /close conducted election/i }),
    ).not.toBeInTheDocument();
  });

  it('surfaces a readable election lifecycle error without falsely opening', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({
        id: 'e1',
        title: 'Conducted election',
        source: 'conducted',
      }),
    ]);
    mocked.openElection.mockRejectedValue(
      new Error('Official mode and live voting must both be enabled.'),
    );
    render(<ElectionsManager />);
    await screen.findByText('Conducted election');

    await userEvent.click(
      screen.getByRole('button', { name: /open conducted election/i }),
    );

    expect(
      await screen.findByText(/official mode and live voting/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /open conducted election/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /close conducted election/i }),
    ).not.toBeInTheDocument();
    expect(mocked.fetchElections).toHaveBeenCalledTimes(1);
  });

  it('shows turnout only while a conducted election is open', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({
        title: 'Open conducted election',
        source: 'conducted',
        status: 'open',
        candidates: [candidate({ votes: 42 })],
        turnout: {
          ballotsCast: 2,
          weightCast: 4,
          eligibleCount: 5,
          eligibleWeight: 8,
          eligibilityFrozen: true,
        },
      }),
    ]);
    render(<ElectionsManager />);
    const title = await screen.findByText('Open conducted election');
    const row = title.closest('tr') as HTMLElement;

    expect(within(row).getByText(/2 of 5 ballots cast/i)).toBeInTheDocument();
    expect(within(row).getByText(/4 of 8 weight cast/i)).toBeInTheDocument();
    expect(within(row).queryByText(/42 votes/i)).not.toBeInTheDocument();

    await userEvent.click(
      within(row).getByRole('button', { name: /details/i }),
    );
    const card = screen.getByRole('region', {
      name: 'Open conducted election',
    });
    expect(within(card).queryByText(/42 votes/i)).not.toBeInTheDocument();
    expect(
      within(card).queryByLabelText(/tally — alice/i),
    ).not.toBeInTheDocument();
    expect(
      within(card).queryByRole('button', { name: /save tallies/i }),
    ).not.toBeInTheDocument();
    expect(
      within(card).queryByRole('button', { name: /save ballots/i }),
    ).not.toBeInTheDocument();
  });

  it('marks an open conducted election paused globally without removing Close', async () => {
    mockedContent.fetchSiteSettings.mockResolvedValueOnce({
      siteName: 'The Valleys at Ashebrook Residents',
      tagline: '',
      contactEmail: '',
      welcomeHeading: '',
      welcomeBody: '',
      officialMode: true,
      liveVotingEnabled: false,
      lotRecordsEnabled: false,
      tenantAccessEnabled: false,
      onlinePaymentsEnabled: false,
      disclaimerText: '',
      aboutBody: '',
      popularSearches: [],
      heroPhotoMode: false,
      heroPhoto: null,
    });
    mocked.fetchElections.mockResolvedValue([
      election({
        title: 'Paused election',
        source: 'conducted',
        status: 'open',
      }),
    ]);
    render(<ElectionsManager />);
    const title = await screen.findByText('Paused election');
    const card = title.closest('tr') as HTMLElement;

    expect(within(card).getByText('Paused globally')).toBeInTheDocument();
    expect(
      within(card).getByRole('button', { name: /close paused election/i }),
    ).toBeInTheDocument();
  });

  it('marks an open conducted election paused when official mode is off', async () => {
    mockedContent.fetchSiteSettings.mockResolvedValueOnce({
      siteName: 'The Valleys at Ashebrook Residents',
      tagline: '',
      contactEmail: '',
      welcomeHeading: '',
      welcomeBody: '',
      officialMode: false,
      liveVotingEnabled: true,
      lotRecordsEnabled: false,
      tenantAccessEnabled: false,
      onlinePaymentsEnabled: false,
      disclaimerText: '',
      aboutBody: '',
      popularSearches: [],
      heroPhotoMode: false,
      heroPhoto: null,
    });
    mocked.fetchElections.mockResolvedValue([
      election({
        title: 'Official mode paused election',
        source: 'conducted',
        status: 'open',
      }),
    ]);
    render(<ElectionsManager />);
    const title = await screen.findByText('Official mode paused election');
    const card = title.closest('tr') as HTMLElement;

    expect(within(card).getByText('Paused globally')).toBeInTheDocument();
    expect(
      within(card).getByRole('button', {
        name: /close official mode paused election/i,
      }),
    ).toBeInTheDocument();
  });

  it('does not offer an add-candidate form on a closed recorded election', async () => {
    // The board used to get a working-looking form here; POST
    // /api/admin/candidates refuses a non-draft election with 409.
    mocked.fetchElections.mockResolvedValue([
      election({
        title: 'Closed recorded election',
        source: 'recorded',
        status: 'closed',
        candidates: [candidate({ fullName: 'Alice' })],
      }),
    ]);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    const title = screen.getByText('Closed recorded election');
    const row = title.closest('tr') as HTMLElement;
    await userEvent.click(
      within(row).getByRole('button', { name: /details/i }),
    );
    const card = screen.getByRole('region', {
      name: 'Closed recorded election',
    });

    expect(within(card).queryByText('Add candidate')).not.toBeInTheDocument();
    // The rest of the record is still editable, so this is not the panel
    // simply having gone read-only.
    expect(
      within(row).getByRole('button', {
        name: /edit closed recorded election/i,
      }),
    ).toBeInTheDocument();
  });

  it('shows closed conducted totals and the frozen eligible denominator read-only', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({
        title: 'Closed conducted election',
        source: 'conducted',
        status: 'closed',
        candidates: [candidate({ votes: 6 })],
        turnout: {
          ballotsCast: 3,
          weightCast: 6,
          eligibleCount: 4,
          eligibleWeight: 9,
          eligibilityFrozen: true,
        },
      }),
    ]);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    const title = screen.getByText('Closed conducted election');
    const row = title.closest('tr') as HTMLElement;
    await userEvent.click(
      within(row).getByRole('button', { name: /details/i }),
    );
    const card = screen.getByRole('region', {
      name: 'Closed conducted election',
    });

    expect(within(card).getByText(/^alice$/i)).toBeInTheDocument();
    expect(within(card).getByText(/6 votes/i)).toBeInTheDocument();
    expect(within(card).getByText(/9 eligible weight/i)).toBeInTheDocument();
    expect(
      within(card).queryByLabelText(/tally — alice/i),
    ).not.toBeInTheDocument();
    expect(
      within(card).queryByRole('button', { name: /save ballots/i }),
    ).not.toBeInTheDocument();
  });

  it('shows eligibility and turnout provenance without a selection field', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({
        title: 'Provenance election',
        source: 'conducted',
        status: 'open',
        eligibleProperties: [
          { propertyId: 'p1', address: '100 Main St', weight: 2 },
          { propertyId: 'p2', address: '102 Main St', weight: 3 },
        ],
        ballots: [
          {
            propertyId: 'p1',
            address: '100 Main St',
            weight: 2,
            viaProxy: false,
            castByPersonId: null,
            proxyId: null,
          },
        ],
      }),
    ]);
    render(<ElectionsManager />);
    const title = await screen.findByText('Provenance election');
    const row = title.closest('tr') as HTMLElement;
    await userEvent.click(
      within(row).getByRole('button', { name: /details/i }),
    );
    const card = screen.getByRole('region', { name: 'Provenance election' });

    const eligibility = within(card)
      .getByText('Eligibility register')
      .closest('.admin-record__card') as HTMLElement;
    expect(within(eligibility).getByText('100 Main St')).toBeInTheDocument();
    expect(within(eligibility).getByText('102 Main St')).toBeInTheDocument();
    expect(within(eligibility).getByText(/weight 2/i)).toBeInTheDocument();

    const turnout = within(card)
      .getByText('Turnout register')
      .closest('.admin-record__card') as HTMLElement;
    expect(within(turnout).getByText('100 Main St')).toBeInTheDocument();
    expect(within(turnout).getByText(/weight 2/i)).toBeInTheDocument();
    expect(within(turnout).queryByText(/selection/i)).not.toBeInTheDocument();
    expect(within(turnout).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(within(turnout).queryByRole('radio')).not.toBeInTheDocument();
  });

  it('retains tally and ballot editors for recorded elections', async () => {
    mocked.fetchLots.mockResolvedValue([property()]);
    mocked.fetchElections.mockResolvedValue([
      election({
        title: 'Recorded election',
        status: 'closed',
        candidates: [candidate()],
      }),
    ]);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    const title = screen.getByText('Recorded election');
    const row = title.closest('tr') as HTMLElement;
    await userEvent.click(
      within(row).getByRole('button', { name: /details/i }),
    );
    const card = screen.getByRole('region', { name: 'Recorded election' });

    expect(within(card).getByLabelText(/tally — alice/i)).toBeInTheDocument();
    expect(
      within(card).getByRole('button', { name: /save tallies/i }),
    ).toBeInTheDocument();
    expect(
      within(card).getByRole('button', { name: /save ballots/i }),
    ).toBeInTheDocument();
  });

  it('opens a recorded election with its saved tallies and ballots filled in', async () => {
    mocked.fetchLots.mockResolvedValue([property()]);
    mocked.fetchElections.mockResolvedValue([
      election({
        title: 'Recorded election',
        status: 'closed',
        candidates: [candidate({ votes: 42 })],
        ballots: [
          {
            propertyId: 'p1',
            address: '100 Main St',
            weight: 3,
            viaProxy: false,
            castByPersonId: null,
            proxyId: null,
          },
        ],
      }),
    ]);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    const row = screen
      .getByText('Recorded election')
      .closest('tr') as HTMLElement;
    await userEvent.click(
      within(row).getByRole('button', { name: /details/i }),
    );
    const card = screen.getByRole('region', { name: 'Recorded election' });

    expect(within(card).getByLabelText(/tally — alice/i)).toHaveValue(42);
    expect(
      within(card).getByLabelText(/ballot returned — 100 main st/i),
    ).toBeChecked();
    expect(
      within(card).getByLabelText(/weight override.*100 main st/i),
    ).toHaveValue(3);
  });

  it('adds an election and reloads', async () => {
    mocked.fetchElections.mockResolvedValue([]);
    mocked.saveElection.mockResolvedValue(undefined);
    render(<ElectionsManager />);
    await screen.findByText(/no elections yet/i);
    await userEvent.click(screen.getByRole('button', { name: 'New election' }));

    await userEvent.type(
      screen.getByLabelText(/^title$/i),
      'Board Election 2026',
    );
    const dateInput = screen.getByLabelText(/^election date$/i);
    await userEvent.clear(dateInput);
    await userEvent.type(dateInput, '2026-01-15');
    await userEvent.click(
      screen.getByRole('button', { name: /^add election$/i }),
    );

    await waitFor(() =>
      expect(mocked.saveElection).toHaveBeenCalledWith(
        {
          title: 'Board Election 2026',
          seats: 1,
          electionDate: '2026-01-15',
          meetingId: null,
          visibility: 'board',
          source: 'recorded',
          calendarEntryId: null,
        },
        undefined,
      ),
    );
    expect(await screen.findByText(/election added/i)).toBeInTheDocument();
  });

  it('closing an election calls closeElection', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({ id: 'e1', title: 'Board Election 2026', status: 'draft' }),
    ]);
    mocked.closeElection.mockResolvedValue(undefined);
    render(<ElectionsManager />);
    await screen.findByText('Board Election 2026');

    await userEvent.click(
      screen.getByRole('button', { name: /close board election 2026/i }),
    );

    await waitFor(() =>
      expect(mocked.closeElection).toHaveBeenCalledWith('e1'),
    );
    expect(await screen.findByText(/election closed/i)).toBeInTheDocument();
  });

  it('certifying collects the #218 winner shape and calls certifyElection with it', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({
        id: 'e1',
        title: 'Board Election 2026',
        status: 'closed',
        candidates: [candidate({ id: 'c1', fullName: 'Alice', sequence: 1 })],
      }),
    ]);
    mocked.fetchLots.mockResolvedValue([
      {
        id: 'lot-1',
        address: '1 Ashebrook Lane',
        unit: null,
        status: 'active' as const,
        voteWeight: 1,
      },
    ]);
    mocked.fetchRosterPeople.mockResolvedValue([
      { partyId: 'per-1', displayName: 'Alice Person' },
    ]);
    mocked.certifyElection.mockResolvedValue(undefined);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    await screen.findByText('Board Election 2026');

    await userEvent.click(screen.getByRole('button', { name: /details/i }));
    await userEvent.click(screen.getByLabelText(/winner — alice/i));
    await userEvent.selectOptions(
      screen.getByLabelText(/person — alice/i),
      'per-1',
    );
    await userEvent.selectOptions(
      screen.getByLabelText(/qualifying lot — alice/i),
      'lot-1',
    );
    await userEvent.type(
      screen.getByLabelText(/start day — alice/i),
      '2026-02-01',
    );
    await userEvent.type(
      screen.getByLabelText(/scheduled end day — alice/i),
      '2027-02-01',
    );
    await userEvent.selectOptions(
      screen.getByLabelText(/office \(optional\) — alice/i),
      'president',
    );
    await userEvent.click(
      screen.getByRole('button', { name: /^certify election$/i }),
    );

    await waitFor(() =>
      expect(mocked.certifyElection).toHaveBeenCalledWith('e1', [
        {
          candidateId: 'c1',
          personId: 'per-1',
          qualifyingLotId: 'lot-1',
          startDay: '2026-02-01',
          scheduledEndDay: '2027-02-01',
          office: 'president',
        },
      ]),
    );
  });

  it('certifying with no winner selected is refused before any request', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({
        id: 'e1',
        title: 'Board Election 2026',
        status: 'closed',
        candidates: [candidate({ id: 'c1', fullName: 'Alice' })],
      }),
    ]);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    await screen.findByText('Board Election 2026');

    await userEvent.click(screen.getByRole('button', { name: /details/i }));
    expect(
      screen.getByRole('button', { name: 'Withdraw candidate: Alice' }),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: /^certify election$/i }),
    );

    expect(mocked.certifyElection).not.toHaveBeenCalled();
    expect(
      await screen.findByText(/select at least one winner/i),
    ).toBeInTheDocument();
  });

  it('recording tallies calls setTallies with one entry per candidate', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({
        id: 'e1',
        title: 'Board Election 2026',
        status: 'closed',
        candidates: [
          candidate({ id: 'c1', fullName: 'Alice' }),
          candidate({ id: 'c2', fullName: 'Bob' }),
        ],
      }),
    ]);
    mocked.setTallies.mockResolvedValue(undefined);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    await screen.findByText('Board Election 2026');

    await userEvent.click(screen.getByRole('button', { name: /details/i }));
    const aliceTally = screen.getByLabelText(/tally — alice/i);
    await userEvent.clear(aliceTally);
    await userEvent.type(aliceTally, '42');
    const bobTally = screen.getByLabelText(/tally — bob/i);
    await userEvent.clear(bobTally);
    await userEvent.type(bobTally, '17');
    await userEvent.click(
      screen.getByRole('button', { name: /^save tallies$/i }),
    );

    await waitFor(() =>
      expect(mocked.setTallies).toHaveBeenCalledWith('e1', [
        { candidateId: 'c1', votes: 42 },
        { candidateId: 'c2', votes: 17 },
      ]),
    );
  });

  it('leaving a tally blank omits that candidate from the payload rather than recording a zero', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({
        id: 'e1',
        title: 'Board Election 2026',
        status: 'closed',
        candidates: [
          candidate({ id: 'c1', fullName: 'Alice' }),
          candidate({ id: 'c2', fullName: 'Bob' }),
        ],
      }),
    ]);
    mocked.setTallies.mockResolvedValue(undefined);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    await screen.findByText('Board Election 2026');

    await userEvent.click(screen.getByRole('button', { name: /details/i }));
    // Alice gets a real tally; Bob's field is left untouched (blank), the
    // same as a board member who has not yet counted Bob's ballots.
    const aliceTally = screen.getByLabelText(/tally — alice/i);
    await userEvent.clear(aliceTally);
    await userEvent.type(aliceTally, '42');
    await userEvent.click(
      screen.getByRole('button', { name: /^save tallies$/i }),
    );

    await waitFor(() =>
      expect(mocked.setTallies).toHaveBeenCalledWith('e1', [
        { candidateId: 'c1', votes: 42 },
      ]),
    );
    // Bob must be absent from the payload entirely — not present with
    // votes: 0 — since the server restores NULL ("not recorded") for any
    // candidate it doesn't see in `entries`.
    const [, entries] = mocked.setTallies.mock.calls[0];
    expect(entries.some((e) => e.candidateId === 'c2')).toBe(false);
  });

  it('a non-numeric tally surfaces the server error instead of being silently recorded as zero', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({
        id: 'e1',
        title: 'Board Election 2026',
        status: 'closed',
        candidates: [candidate({ id: 'c1', fullName: 'Alice' })],
      }),
    ]);
    mocked.setTallies.mockRejectedValue(
      new Error('votes must be a non-negative integer'),
    );
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    await screen.findByText('Board Election 2026');

    await userEvent.click(screen.getByRole('button', { name: /details/i }));
    const aliceTally = screen.getByLabelText(
      /tally — alice/i,
    ) as HTMLInputElement;
    // <input type="number"> sanitizes any non-numeric string to "" on both
    // typing and direct value assignment — jsdom does this the same as real
    // browsers — so a literal "1o" can never land in this field through
    // normal interaction. Force the DOM node's type to "text" for this one
    // change so the test can still exercise the client's Number(...) mapping
    // and confirm the server's own validation is what actually catches a bad
    // value, rather than relying entirely on the browser to prevent it.
    aliceTally.type = 'text';
    fireEvent.change(aliceTally, { target: { value: '1o' } });
    await userEvent.click(
      screen.getByRole('button', { name: /^save tallies$/i }),
    );

    await waitFor(() =>
      expect(mocked.setTallies).toHaveBeenCalledWith('e1', [
        { candidateId: 'c1', votes: NaN },
      ]),
    );
    expect(
      await screen.findByText(/votes must be a non-negative integer/i),
    ).toBeInTheDocument();
  });

  it('declining the delete confirmation does not call deleteElection, and shows no success banner', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    mocked.fetchElections.mockResolvedValue([
      election({ id: 'e1', title: 'Board Election 2026', status: 'draft' }),
    ]);
    render(<ElectionsManager />);
    await screen.findByText('Board Election 2026');

    await userEvent.click(
      screen.getByRole('button', { name: /delete board election 2026/i }),
    );

    expect(confirmSpy).toHaveBeenCalled();
    expect(mocked.deleteElection).not.toHaveBeenCalled();
    expect(screen.queryByText(/election deleted/i)).not.toBeInTheDocument();
    confirmSpy.mockRestore();
  });

  it('surfaces the 409 text when certifying an uncertified-state election', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({
        id: 'e1',
        title: 'Board Election 2026',
        status: 'closed',
        candidates: [candidate({ id: 'c1', fullName: 'Alice' })],
      }),
    ]);
    mocked.fetchLots.mockResolvedValue([
      {
        id: 'lot-1',
        address: '1 Ashebrook Lane',
        unit: null,
        status: 'active' as const,
        voteWeight: 1,
      },
    ]);
    mocked.certifyElection.mockRejectedValue(
      new Error('Close the election before certifying it'),
    );
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    await screen.findByText('Board Election 2026');

    await userEvent.click(screen.getByRole('button', { name: /details/i }));
    await userEvent.click(screen.getByLabelText(/winner — alice/i));
    await userEvent.selectOptions(
      screen.getByLabelText(/qualifying lot — alice/i),
      'lot-1',
    );
    await userEvent.type(
      screen.getByLabelText(/start day — alice/i),
      '2026-02-01',
    );
    await userEvent.type(
      screen.getByLabelText(/scheduled end day — alice/i),
      '2027-02-01',
    );
    await userEvent.click(
      screen.getByRole('button', { name: /^certify election$/i }),
    );

    expect(
      await screen.findByText(/close the election before certifying it/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/409/)).not.toBeInTheDocument();
  });

  it('the form offers no status control', async () => {
    mocked.fetchElections.mockResolvedValue([]);
    render(<ElectionsManager />);
    await screen.findByText(/no elections yet/i);
    await userEvent.click(screen.getByRole('button', { name: 'New election' }));

    const form = screen
      .getByRole('button', { name: /^add election$/i })
      .closest('form') as HTMLElement;
    expect(within(form).queryByLabelText(/status/i)).not.toBeInTheDocument();
    expect(within(form).queryByText(/^status$/i)).not.toBeInTheDocument();

    // Guard against a status control smuggled in without a matching label: no
    // combobox in the form may offer any election status as an option.
    for (const select of within(form).queryAllByRole('combobox')) {
      const optionText = within(select as HTMLElement)
        .getAllByRole('option')
        .map((o) => o.textContent)
        .join(' ')
        .toLowerCase();
      for (const status of ELECTION_STATUSES) {
        expect(optionText).not.toContain(status);
      }
    }
  });

  it('editing an existing election calls saveElection with its id', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({ id: 'e1', title: 'Board Election 2026', status: 'draft' }),
    ]);
    mocked.saveElection.mockResolvedValue(undefined);
    render(<ElectionsManager />);
    await screen.findByText('Board Election 2026');

    await userEvent.click(
      screen.getByRole('button', { name: /edit board election 2026/i }),
    );
    const titleInput = screen.getByLabelText(/^title$/i);
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, 'Updated Board Election');
    await userEvent.click(
      screen.getByRole('button', { name: /save election/i }),
    );

    await waitFor(() =>
      expect(mocked.saveElection).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Updated Board Election' }),
        'e1',
      ),
    );
  });

  it('adding a candidate calls saveCandidate with the election id and candidate fields, and no id', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({ id: 'e1', title: 'Board Election 2026', status: 'draft' }),
    ]);
    mocked.saveCandidate.mockResolvedValue(undefined);
    render(<ElectionsManager />);
    await screen.findByText('Board Election 2026');

    await userEvent.click(screen.getByRole('button', { name: /details/i }));
    await userEvent.type(screen.getByLabelText(/^full name$/i), 'Alice');
    await userEvent.click(
      screen.getByRole('button', { name: /^add candidate$/i }),
    );

    await waitFor(() =>
      expect(mocked.saveCandidate).toHaveBeenCalledWith(
        'e1',
        { fullName: 'Alice', statementMd: null, personId: null },
        undefined,
      ),
    );
  });

  it('editing an existing candidate calls saveCandidate with its id', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({
        id: 'e1',
        title: 'Board Election 2026',
        status: 'draft',
        candidates: [candidate({ id: 'c1', fullName: 'Alice' })],
      }),
    ]);
    mocked.saveCandidate.mockResolvedValue(undefined);
    render(<ElectionsManager />);
    await screen.findByText('Board Election 2026');

    await userEvent.click(screen.getByRole('button', { name: /details/i }));
    await userEvent.click(
      screen.getByRole('button', { name: /edit candidate alice/i }),
    );
    const nameInput = screen.getByLabelText(/^full name$/i);
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Alice Updated');
    await userEvent.click(
      screen.getByRole('button', { name: /^save candidate$/i }),
    );

    await waitFor(() =>
      expect(mocked.saveCandidate).toHaveBeenCalledWith(
        'e1',
        { fullName: 'Alice Updated', statementMd: null, personId: null },
        'c1',
      ),
    );
  });

  it('recording ballots calls setBallots with weight and castByPersonId per checked property', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({ id: 'e1', title: 'Board Election 2026', status: 'closed' }),
    ]);
    mocked.fetchLots.mockResolvedValue([
      property({ id: 'p1', address: '100 Main St' }),
      property({ id: 'p2', address: '200 Oak St' }),
    ]);
    // Who may act for each lot is the roster's answer now (#248 part 2), not
    // the lot's legacy owner rows: p1 has nobody, p2 has one Person.
    mocked.fetchLotPeople.mockResolvedValue([
      {
        lotId: 'p2',
        persons: [{ id: 'o2', fullName: 'Owner Two', current: true }],
      },
    ]);
    mocked.setBallots.mockResolvedValue(undefined);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    await screen.findByText('Board Election 2026');

    await userEvent.click(screen.getByRole('button', { name: /details/i }));
    // p1: returned a ballot, weight left untouched, nobody to cast by.
    await userEvent.click(
      screen.getByLabelText(/ballot returned — 100 main st/i),
    );
    // p2: returned a ballot, weight explicitly overridden, cast by the Person
    // holding the lot.
    // proxyId is not yet settable through this form — see Task 6's picker —
    // so it always sends null here.
    await userEvent.click(
      screen.getByLabelText(/ballot returned — 200 oak st/i),
    );
    await userEvent.type(
      screen.getByLabelText(/weight override.*200 oak st/i),
      '3',
    );
    await userEvent.selectOptions(
      screen.getByLabelText(/cast by — 200 oak st/i),
      'o2',
    );
    await userEvent.click(
      screen.getByRole('button', { name: /^save ballots$/i }),
    );

    await waitFor(() =>
      expect(mocked.setBallots).toHaveBeenCalledWith('e1', [
        {
          propertyId: 'p1',
          weight: undefined,
          proxyId: null,
          castByPersonId: null,
        },
        {
          propertyId: 'p2',
          weight: 3,
          proxyId: null,
          castByPersonId: 'o2',
        },
      ]),
    );
  });

  it('typing 0 seats surfaces the server error instead of silently defaulting to 1', async () => {
    mocked.fetchElections.mockResolvedValue([]);
    mocked.saveElection.mockRejectedValue(
      new Error('seats must be at least 1'),
    );
    render(<ElectionsManager />);
    await screen.findByText(/no elections yet/i);
    await userEvent.click(screen.getByRole('button', { name: 'New election' }));

    await userEvent.type(
      screen.getByLabelText(/^title$/i),
      'Board Election 2026',
    );
    const seatsInput = screen.getByLabelText(/^seats$/i);
    await userEvent.clear(seatsInput);
    await userEvent.type(seatsInput, '0');
    const dateInput = screen.getByLabelText(/^election date$/i);
    await userEvent.clear(dateInput);
    await userEvent.type(dateInput, '2026-01-15');
    await userEvent.click(
      screen.getByRole('button', { name: /^add election$/i }),
    );

    await waitFor(() =>
      expect(mocked.saveElection).toHaveBeenCalledWith(
        expect.objectContaining({ seats: 0 }),
        undefined,
      ),
    );
    expect(
      await screen.findByText(/seats must be at least 1/i),
    ).toBeInTheDocument();
  });

  it('selecting a proxy for a ballot sends its id and clears castByPersonId', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({ id: 'e1', title: 'Board Election 2026', status: 'closed' }),
    ]);
    mocked.fetchLots.mockResolvedValue([
      property({ id: 'p1', address: '100 Main St' }),
    ]);
    mocked.fetchLotPeople.mockResolvedValue([
      {
        lotId: 'p1',
        persons: [{ id: 'o1', fullName: 'Jane Doe', current: true }],
      },
    ]);
    mocked.fetchProxies.mockResolvedValue([
      {
        id: 'px1',
        propertyId: 'p1',
        address: '100 Main St',
        grantorPersonId: 'o1',
        grantorName: 'Jane Doe',
        holderName: 'Proxy Holder',
        holderPersonId: null,
        holderPersonName: null,
        meetingId: null,
        electionId: 'e1',
      },
    ]);
    mocked.setBallots.mockResolvedValue(undefined);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    await screen.findByText('Board Election 2026');

    await userEvent.click(screen.getByRole('button', { name: /details/i }));
    await userEvent.click(
      screen.getByLabelText(/ballot returned — 100 main st/i),
    );
    const castBySelect = screen.getByLabelText(/cast by — 100 main st/i);
    await userEvent.selectOptions(castBySelect, 'o1');
    expect(castBySelect).toHaveValue('o1');

    await userEvent.selectOptions(
      screen.getByLabelText(/proxy — 100 main st/i),
      'px1',
    );

    // Choosing the proxy clears AND disables the cast-by select.
    expect(castBySelect).toHaveValue('');
    expect(castBySelect).toBeDisabled();

    await userEvent.click(
      screen.getByRole('button', { name: /^save ballots$/i }),
    );

    await waitFor(() =>
      expect(mocked.setBallots).toHaveBeenCalledWith('e1', [
        {
          propertyId: 'p1',
          weight: undefined,
          proxyId: 'px1',
          castByPersonId: null,
        },
      ]),
    );
  });

  it("the ballot picker offers a proxy scoped only to the election's meeting, not the election itself", async () => {
    mocked.fetchElections.mockResolvedValue([
      election({
        id: 'e1',
        title: 'Board Election 2026',
        status: 'closed',
        meetingId: 'm1',
      }),
    ]);
    mocked.fetchLots.mockResolvedValue([
      property({ id: 'p1', address: '100 Main St' }),
    ]);
    mocked.fetchProxies.mockResolvedValue([
      {
        id: 'px1',
        propertyId: 'p1',
        address: '100 Main St',
        grantorPersonId: 'o1',
        grantorName: 'Jane Doe',
        holderName: 'Proxy Holder',
        holderPersonId: null,
        holderPersonName: null,
        // Scoped ONLY to the meeting the election was held at — not to the
        // election id itself — which is the fallback branch this test pins.
        meetingId: 'm1',
        electionId: null,
      },
    ]);
    mocked.setBallots.mockResolvedValue(undefined);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    await screen.findByText('Board Election 2026');

    await userEvent.click(screen.getByRole('button', { name: /details/i }));
    await userEvent.click(
      screen.getByLabelText(/ballot returned — 100 main st/i),
    );

    const proxySelect = screen.getByLabelText(/proxy — 100 main st/i);
    expect(
      within(proxySelect).getByText(/via proxy: proxy holder/i),
    ).toBeInTheDocument();
    await userEvent.selectOptions(proxySelect, 'px1');

    await userEvent.click(
      screen.getByRole('button', { name: /^save ballots$/i }),
    );

    await waitFor(() =>
      expect(mocked.setBallots).toHaveBeenCalledWith('e1', [
        expect.objectContaining({ propertyId: 'p1', proxyId: 'px1' }),
      ]),
    );
  });

  it('clearing the ballot proxy picker back to "no proxy" re-enables the cast-by select', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({ id: 'e1', title: 'Board Election 2026', status: 'closed' }),
    ]);
    mocked.fetchLots.mockResolvedValue([
      property({ id: 'p1', address: '100 Main St' }),
    ]);
    mocked.fetchLotPeople.mockResolvedValue([
      {
        lotId: 'p1',
        persons: [{ id: 'o1', fullName: 'Jane Doe', current: true }],
      },
    ]);
    mocked.fetchProxies.mockResolvedValue([
      {
        id: 'px1',
        propertyId: 'p1',
        address: '100 Main St',
        grantorPersonId: 'o1',
        grantorName: 'Jane Doe',
        holderName: 'Proxy Holder',
        holderPersonId: null,
        holderPersonName: null,
        meetingId: null,
        electionId: 'e1',
      },
    ]);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    await screen.findByText('Board Election 2026');

    await userEvent.click(screen.getByRole('button', { name: /details/i }));
    await userEvent.click(
      screen.getByLabelText(/ballot returned — 100 main st/i),
    );
    const castBySelect = screen.getByLabelText(/cast by — 100 main st/i);
    const proxySelect = screen.getByLabelText(/proxy — 100 main st/i);

    await userEvent.selectOptions(proxySelect, 'px1');
    expect(castBySelect).toBeDisabled();

    await userEvent.selectOptions(proxySelect, '');
    expect(castBySelect).not.toBeDisabled();
    // Clearing the proxy leaves cast-by blank rather than restoring a
    // previous value — there was none to restore, since choosing the proxy
    // is what cleared it in the first place.
    expect(castBySelect).toHaveValue('');
    await userEvent.selectOptions(castBySelect, 'o1');
    expect(castBySelect).toHaveValue('o1');
  });
});

describe('ElectionsManager challenge procedure', () => {
  it('shows the challenge procedure: recount first, then a board motion to void', async () => {
    mocked.fetchElections.mockResolvedValue([]);
    render(<ElectionsManager />);

    const procedure = await screen.findByRole('group', {
      name: /if a result is challenged/i,
    });
    expect(procedure).toHaveTextContent(/recount/i);
    expect(procedure).toHaveTextContent(/motion to void/i);
    expect(procedure).toHaveTextContent(/on the site or on paper/i);
  });

  it('points the void confirmation at the challenge procedure', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    mocked.fetchElections.mockResolvedValue([
      election({ id: 'e1', title: 'Board Election 2026', status: 'closed' }),
    ]);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    await screen.findByText('Board Election 2026');

    await userEvent.click(
      screen.getByRole('button', { name: /void board election 2026/i }),
    );

    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringMatching(/challenge procedure/i),
    );
    expect(mocked.voidElection).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it('points the uncertify confirmation at the challenge procedure', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    mocked.fetchElections.mockResolvedValue([
      election({ id: 'e1', title: 'Board Election 2026', status: 'certified' }),
    ]);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    await screen.findByText('Board Election 2026');

    await userEvent.click(
      screen.getByRole('button', { name: /uncertify board election 2026/i }),
    );

    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringMatching(/challenge procedure/i),
    );
    expect(mocked.uncertifyElection).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });
});

describe('ElectionsManager missing paper ballot procedure', () => {
  it('shows the four steps for correcting a missed paper ballot', async () => {
    mocked.fetchElections.mockResolvedValue([]);
    render(<ElectionsManager />);

    const procedure = await screen.findByRole('group', {
      name: /if a homeowner reports a missing paper ballot/i,
    });
    expect(procedure).toHaveTextContent(/verify against the physical ballots/i);
    expect(procedure).toHaveTextContent(/uncertify it first/i);
    expect(procedure).toHaveTextContent(/add the lot to the ballots/i);
    // The board-access consequence is the step most easily forgotten, and
    // certification never restores it.
    expect(procedure).toHaveTextContent(/re-grant board access/i);
  });

  it('tells the board the receipt never reveals what a ballot said', async () => {
    mocked.fetchElections.mockResolvedValue([]);
    render(<ElectionsManager />);

    const procedure = await screen.findByRole('group', {
      name: /if a homeowner reports a missing paper ballot/i,
    });
    expect(procedure).toHaveTextContent(/never see what any ballot said/i);
  });

  it('names both procedures in the uncertify confirmation', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    mocked.fetchElections.mockResolvedValue([
      election({ id: 'e1', title: 'Board Election 2026', status: 'certified' }),
    ]);
    render(<ElectionsManager />);
    await userEvent.click(
      await screen.findByRole('button', { name: /^history$/i }),
    );
    await screen.findByText('Board Election 2026');

    await userEvent.click(
      screen.getByRole('button', { name: /uncertify board election 2026/i }),
    );

    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringMatching(/missing-paper-ballot procedure/i),
    );
    // The access consequence belongs in the confirmation, not only in the
    // panel copy the board may not have opened.
    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringMatching(/does not resume automatically/i),
    );
    confirmSpy.mockRestore();
  });
});

// #739: the "Association Calendar entry" picker on the election form.
describe('ElectionsManager Association Calendar entry picker', () => {
  it('lists the entries on the election’s date, preselects the only one, and sends it', async () => {
    mocked.fetchElections.mockResolvedValue([]);
    mocked.saveElection.mockResolvedValue(undefined);
    mocked.fetchCalendarEntryOptions.mockResolvedValue({
      configured: true,
      entries: [
        {
          id: 'cal-vote',
          title: 'Annual election',
          time: 'All day',
          place: null,
        },
      ],
    });
    render(<ElectionsManager />);
    await screen.findByText(/no elections yet/i);
    await userEvent.click(screen.getByRole('button', { name: 'New election' }));

    await userEvent.type(
      screen.getByLabelText(/^title$/i),
      'Board Election 2026',
    );
    const dateInput = screen.getByLabelText(/^election date$/i);
    await userEvent.clear(dateInput);
    await userEvent.type(dateInput, '2026-01-15');

    const picker = await screen.findByLabelText(/^association calendar entry/i);
    await waitFor(() => expect(picker).toHaveValue('cal-vote'));
    expect(
      within(picker).getByRole('option', { name: 'Annual election · All day' }),
    ).toBeInTheDocument();
    expect(mocked.fetchCalendarEntryOptions).toHaveBeenLastCalledWith(
      '2026-01-15',
    );

    await userEvent.click(
      screen.getByRole('button', { name: /^add election$/i }),
    );
    await waitFor(() =>
      expect(mocked.saveElection).toHaveBeenCalledWith(
        expect.objectContaining({ calendarEntryId: 'cal-vote' }),
        undefined,
      ),
    );
  });

  it('keeps a linked election’s entry on edit, and None clears it', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({
        id: 'e1',
        title: 'Board Election 2026',
        status: 'draft',
        calendarEntryId: 'cal-vote',
      }),
    ]);
    mocked.saveElection.mockResolvedValue(undefined);
    mocked.fetchCalendarEntryOptions.mockResolvedValue({
      configured: true,
      entries: [
        { id: 'cal-vote', title: 'Annual election', time: null, place: null },
      ],
    });
    render(<ElectionsManager />);
    await screen.findByText('Board Election 2026');

    await userEvent.click(
      screen.getByRole('button', { name: /edit board election 2026/i }),
    );
    const picker = await screen.findByLabelText(/^association calendar entry/i);
    await waitFor(() => expect(picker).toHaveValue('cal-vote'));

    await userEvent.selectOptions(picker, '');
    await userEvent.click(
      screen.getByRole('button', { name: /save election/i }),
    );
    await waitFor(() =>
      expect(mocked.saveElection).toHaveBeenCalledWith(
        expect.objectContaining({ calendarEntryId: null }),
        'e1',
      ),
    );
  });
});

describe('?edit= (#746)', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
  });

  it('opens an election its row offers to edit', async () => {
    mocked.fetchElections.mockResolvedValue([election()]);
    window.history.replaceState(null, '', '/admin/elections?edit=e1');
    render(<ElectionsManager />);
    expect(await screen.findByDisplayValue('Board Election 2026')).toBe(
      screen.getByLabelText('Title'),
    );
    expect(window.location.search).toBe('?edit=e1');
  });

  it('leaves a certified election closed and says why', async () => {
    mocked.fetchElections.mockResolvedValue([
      election({ status: 'certified' }),
    ]);
    window.history.replaceState(null, '', '/admin/elections?edit=e1');
    render(<ElectionsManager />);
    expect(
      await screen.findByText('That election can no longer be edited.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByDisplayValue('Board Election 2026'),
    ).not.toBeInTheDocument();
    expect(window.location.search).toBe('');
  });

  it('opens the election ?edit= names, not the new form, when the URL has both', async () => {
    mocked.fetchElections.mockResolvedValue([election()]);
    window.history.replaceState(null, '', '/admin/elections?new&edit=e1');
    render(<ElectionsManager />);
    expect(await screen.findByRole('form')).toHaveAccessibleName(
      'Edit election: Board Election 2026',
    );
    expect(window.location.search).toBe('?edit=e1');
  });

  it('opens the new election form from ?new', async () => {
    mocked.fetchElections.mockResolvedValue([election()]);
    window.history.replaceState(null, '', '/admin/elections?new');
    render(<ElectionsManager />);
    expect(await screen.findByRole('form')).toHaveAccessibleName(
      'New election',
    );
    expect(screen.getByLabelText(/^election type$/i)).toBeInTheDocument();
    expect(window.location.search).toBe('?new');
  });
});

// The Announcements layout (#750, after #748): New election (`?new`) and a
// row's Edit open the editor beside the table, the search and the History
// view live in the URL, and an election's details open below the table.
describe('ElectionsManager layout (#750)', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/admin/elections');
  });

  async function renderPanel() {
    mocked.fetchElections.mockResolvedValue([
      election({ id: 'e1', title: 'Board Election 2026' }),
      election({ id: 'e2', title: 'Special Election', status: 'open' }),
      election({ id: 'e3', title: 'Board Election 2025', status: 'closed' }),
    ]);
    render(<ElectionsManager />);
    await screen.findByRole('rowheader', { name: /^Board Election 2026/ });
  }

  it('lists each election with its status, written-out date and audience', async () => {
    await renderPanel();
    const row = screen
      .getByRole('rowheader', { name: /^Board Election 2026/ })
      .closest('tr') as HTMLElement;
    expect(within(row).getByText('Draft')).toBeInTheDocument();
    expect(within(row).getByText('January 15, 2026')).toBeInTheDocument();
    expect(within(row).getByText('Board')).toBeInTheDocument();
    expect(within(row).getByText(/Recorded · 2 seats/)).toBeInTheDocument();
  });

  it('keeps the editor closed until New election opens it, focus in Title', async () => {
    await renderPanel();
    expect(screen.queryByRole('form')).toBeNull();
    const newButton = screen.getByRole('button', { name: 'New election' });
    await userEvent.click(newButton);
    expect(screen.getByRole('form')).toHaveAccessibleName('New election');
    expect(screen.getByLabelText(/^title$/i)).toHaveFocus();
    expect(window.location.search).toBe('?new');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('form')).toBeNull();
    expect(newButton).toHaveFocus();
    expect(window.location.search).toBe('');
  });

  it('closes the editor and drops ?new once the new election is saved', async () => {
    mocked.saveElection.mockResolvedValue(undefined);
    window.history.replaceState(null, '', '/admin/elections?new');
    await renderPanel();
    await userEvent.type(screen.getByLabelText(/^title$/i), 'Fall Election');
    await userEvent.type(
      screen.getByLabelText(/^election date$/i),
      '2026-10-01',
    );
    await userEvent.click(
      screen.getByRole('button', { name: /^add election$/i }),
    );
    expect(await screen.findByText('Election added.')).toBeVisible();
    expect(screen.queryByRole('form')).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('opens a row’s Edit beside the table, marks the row, and hands focus back on close', async () => {
    await renderPanel();
    const edit = screen.getByRole('button', {
      name: 'Edit Board Election 2026',
    });
    await userEvent.click(edit);
    expect(screen.getByRole('form')).toHaveAccessibleName(
      'Edit election: Board Election 2026',
    );
    expect(screen.getByLabelText(/^title$/i)).toHaveFocus();
    expect(edit.closest('tr')).toHaveAttribute('aria-current', 'true');
    expect(window.location.search).toBe('?edit=e1');
    await userEvent.click(
      screen.getByRole('button', { name: 'Close the editor' }),
    );
    expect(screen.queryByRole('form')).toBeNull();
    expect(edit).toHaveFocus();
    expect(window.location.search).toBe('');
  });

  it('closes the editor when the election it holds is deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    mocked.deleteElection.mockResolvedValue(undefined);
    await renderPanel();
    await userEvent.click(
      screen.getByRole('button', { name: 'Edit Board Election 2026' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Delete Board Election 2026' }),
    );
    expect(await screen.findByText('Election deleted.')).toBeVisible();
    expect(screen.queryByRole('form')).toBeNull();
  });

  it('narrows the table to titles matching the search, and keeps it in ?q=', async () => {
    await renderPanel();
    expect(screen.getByText('2 elections')).toBeInTheDocument();
    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Search elections' }),
      'special',
    );
    expect(
      screen
        .getAllByRole('rowheader')
        .map((cell) => cell.firstChild?.textContent),
    ).toEqual(['Special Election']);
    expect(screen.getByText('1 election')).toBeInTheDocument();
    expect(window.location.search).toBe('?q=special');
    expect(screen.getByRole('button', { name: 'Active' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('keeps the History view in ?view=, and opens on it from the URL', async () => {
    await renderPanel();
    await userEvent.click(screen.getByRole('button', { name: 'History' }));
    expect(window.location.search).toBe('?view=history');
    expect(
      screen
        .getAllByRole('rowheader')
        .map((cell) => cell.firstChild?.textContent),
    ).toEqual(['Board Election 2025']);
    await userEvent.click(screen.getByRole('button', { name: 'Active' }));
    expect(window.location.search).toBe('');
  });

  it('opens on the History view the URL names, and says so when the search matches nothing', async () => {
    window.history.replaceState(
      null,
      '',
      '/admin/elections?view=history&q=zzz',
    );
    mocked.fetchElections.mockResolvedValue([
      election({ id: 'e3', title: 'Board Election 2025', status: 'closed' }),
    ]);
    render(<ElectionsManager />);
    expect(await screen.findByText('No elections match.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'History' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('opens an election’s details below the table, focused, and closes back to the toggle', async () => {
    await renderPanel();
    const toggle = screen.getByRole('button', {
      name: 'Details for Board Election 2026',
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    const record = screen.getByRole('region', { name: 'Board Election 2026' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAttribute('aria-controls', record.id);
    expect(
      within(record).getByRole('heading', { name: 'Board Election 2026' }),
    ).toHaveFocus();
    await userEvent.click(
      within(record).getByRole('button', {
        name: 'Close the election record: Board Election 2026',
      }),
    );
    expect(
      screen.queryByRole('region', { name: 'Board Election 2026' }),
    ).toBeNull();
    expect(toggle).toHaveFocus();
  });

  it('hands focus to New election when the election whose details are open is deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    mocked.deleteElection.mockResolvedValue(undefined);
    await renderPanel();
    mocked.fetchElections.mockResolvedValue([
      election({ id: 'e2', title: 'Special Election', status: 'open' }),
    ]);
    await userEvent.click(
      screen.getByRole('button', { name: 'Details for Board Election 2026' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Delete Board Election 2026' }),
    );
    expect(await screen.findByText('Election deleted.')).toBeVisible();
    expect(
      screen.queryByRole('region', { name: 'Board Election 2026' }),
    ).toBeNull();
    expect(screen.getByRole('button', { name: 'New election' })).toHaveFocus();
  });
});
