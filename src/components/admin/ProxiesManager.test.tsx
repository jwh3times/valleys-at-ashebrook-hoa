import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProxiesManager from './ProxiesManager';
import * as admin from '../../lib/admin';
import type {
  ProxyDetail,
  MeetingSummary,
  ElectionDetail,
  LotSummary,
} from '../../lib/types';

vi.mock('../../lib/admin');

const mocked = vi.mocked(admin);

beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState(null, '', '/admin/proxies');
  mocked.fetchLots.mockResolvedValue([]);
  mocked.fetchLotPeople.mockResolvedValue([]);
  mocked.fetchMeetings.mockResolvedValue([]);
  mocked.fetchElections.mockResolvedValue([]);
});

// A test's `window.confirm` spy never outlives it, even when it fails early.
afterEach(() => {
  vi.restoreAllMocks();
});

function proxy(overrides: Partial<ProxyDetail> = {}): ProxyDetail {
  return {
    id: 'px1',
    propertyId: 'p1',
    address: '100 Main St',
    grantorPersonId: 'o1',
    grantorName: 'Jane Doe',
    holderName: 'Alice Holder',
    holderPersonId: null,
    holderPersonName: null,
    meetingId: null,
    electionId: null,
    ...overrides,
  };
}

function meeting(overrides: Partial<MeetingSummary> = {}): MeetingSummary {
  return {
    id: 'm1',
    body: 'member',
    kind: 'annual',
    date: '2026-09-14',
    title: 'September meeting',
    status: 'approved',
    visibility: 'board',
    motionCount: 0,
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
    status: 'closed',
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

/** Open the editor for a new proxy. */
async function openNewProxy() {
  await userEvent.click(screen.getByRole('button', { name: 'New proxy' }));
}

describe('ProxiesManager', () => {
  it('shows an empty state when there are no proxies', async () => {
    mocked.fetchProxies.mockResolvedValue([]);
    render(<ProxiesManager />);
    expect(
      await screen.findByText(/no proxies recorded yet/i),
    ).toBeInTheDocument();
  });

  it('groups proxies under their meeting or election', async () => {
    mocked.fetchMeetings.mockResolvedValue([
      meeting({ id: 'm1', date: '2026-09-14', title: 'September meeting' }),
    ]);
    mocked.fetchElections.mockResolvedValue([
      election({
        id: 'e1',
        electionDate: '2026-01-15',
        title: 'Board Election 2026',
      }),
    ]);
    mocked.fetchProxies.mockResolvedValue([
      proxy({
        id: 'px1',
        propertyId: 'p1',
        address: '100 Main St',
        holderName: 'Alice Holder',
        meetingId: 'm1',
        electionId: null,
      }),
      proxy({
        id: 'px2',
        propertyId: 'p2',
        address: '200 Oak St',
        holderName: 'Bob Holder',
        meetingId: null,
        electionId: 'e1',
      }),
    ]);
    render(<ProxiesManager />);

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: /2026-09-14.*september meeting/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: /2026-01-15.*board election 2026/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/alice holder/i)).toBeInTheDocument();
    expect(screen.getByText(/bob holder/i)).toBeInTheDocument();
  });

  it('heads each row with its lot, then the grantor and the holder', async () => {
    mocked.fetchMeetings.mockResolvedValue([meeting({ id: 'm1' })]);
    mocked.fetchProxies.mockResolvedValue([proxy({ meetingId: 'm1' })]);
    render(<ProxiesManager />);
    const row = (
      await screen.findByRole('rowheader', { name: '100 Main St' })
    ).closest('tr') as HTMLElement;
    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Grantor Jane Doe', 'Proxy holder Alice Holder', 'EditDelete']);
  });

  it('creating a proxy posts propertyId, grantorPersonId, holderName and the chosen occasion', async () => {
    mocked.fetchProxies.mockResolvedValue([]);
    mocked.fetchLots.mockResolvedValue([
      property({ id: 'p1', address: '100 Main St' }),
    ]);
    mocked.fetchLotPeople.mockResolvedValue([
      {
        lotId: 'p1',
        persons: [{ id: 'o1', fullName: 'Jane Doe', current: true }],
      },
    ]);
    mocked.fetchMeetings.mockResolvedValue([
      meeting({ id: 'm1', date: '2026-09-14', title: 'September meeting' }),
    ]);
    mocked.saveProxy.mockResolvedValue(undefined);
    render(<ProxiesManager />);
    await screen.findByText(/no proxies recorded yet/i);
    await openNewProxy();

    await userEvent.selectOptions(screen.getByLabelText(/^lot$/i), 'p1');
    await userEvent.selectOptions(screen.getByLabelText(/^grantor/i), 'o1');
    await userEvent.type(
      screen.getByLabelText(/proxy holder name/i),
      'Alice Holder',
    );
    await userEvent.selectOptions(screen.getByLabelText(/^meeting$/i), 'm1');
    await userEvent.click(screen.getByRole('button', { name: /^add proxy$/i }));

    await waitFor(() =>
      expect(mocked.saveProxy).toHaveBeenCalledWith({
        propertyId: 'p1',
        grantorPersonId: 'o1',
        holderName: 'Alice Holder',
        holderPersonId: null,
        meetingId: 'm1',
        electionId: null,
      }),
    );
    expect(await screen.findByText(/proxy recorded/i)).toBeInTheDocument();
    // The editor closes once the proxy is recorded.
    expect(screen.queryByRole('form')).toBeNull();
  });

  it('delete asks for confirmation before calling deleteProxy', async () => {
    mocked.fetchMeetings.mockResolvedValue([
      meeting({ id: 'm1', date: '2026-09-14', title: 'September meeting' }),
    ]);
    mocked.fetchProxies.mockResolvedValue([
      proxy({
        id: 'px1',
        propertyId: 'p1',
        address: '100 Main St',
        holderName: 'Alice Holder',
        meetingId: 'm1',
      }),
    ]);
    render(<ProxiesManager />);
    await screen.findByText(/alice holder/i);

    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await userEvent.click(
      screen.getByRole('button', { name: /delete proxy for 100 main st/i }),
    );
    expect(confirmSpy).toHaveBeenCalled();
    expect(mocked.deleteProxy).not.toHaveBeenCalled();

    confirmSpy.mockReturnValue(true);
    await userEvent.click(
      screen.getByRole('button', { name: /delete proxy for 100 main st/i }),
    );
    await waitFor(() => expect(mocked.deleteProxy).toHaveBeenCalledWith('px1'));
    confirmSpy.mockRestore();
  });

  it('occasion picker offers member meetings only, but board-meeting proxies still render in the list', async () => {
    mocked.fetchMeetings.mockResolvedValue([
      meeting({ id: 'm1', body: 'member', title: 'Annual meeting' }),
      meeting({ id: 'mB', body: 'board', title: 'Board session' }),
    ]);
    mocked.fetchProxies.mockResolvedValue([proxy({ meetingId: 'mB' })]);
    render(<ProxiesManager />);
    await screen.findByText(/Alice Holder/);
    await openNewProxy();
    await waitFor(() =>
      expect(
        screen.getByRole('option', { name: /Annual meeting/ }),
      ).toBeInTheDocument(),
    );
    // The board meeting is not offered as a new-proxy occasion…
    expect(
      screen.queryByRole('option', { name: /Board session/ }),
    ).not.toBeInTheDocument();
    // …but the legacy proxy recorded against it still shows in the record list
    // (positive control that the filter is scoped to the picker).
    expect(screen.getByText(/Board session/)).toBeInTheDocument();
    expect(screen.getByText(/Alice Holder/)).toBeInTheDocument();
  });

  describe('inactive grantor warning', () => {
    // The route accepts a grantor who no longer holds the lot on purpose
    // (historical paper records). Use is validated on the occasion day, so the
    // current-state warning explains that distinction. The picker offers
    // former holders flagged `current: false`.
    function grantorLotPeople() {
      return [
        {
          lotId: 'p1',
          persons: [
            { id: 'o1', fullName: 'Jane Doe', current: true },
            { id: 'o2', fullName: 'Prior Owner', current: false },
          ],
        },
      ];
    }

    it('explains occasion-date validation when the grantor is no longer current', async () => {
      mocked.fetchProxies.mockResolvedValue([]);
      mocked.fetchLots.mockResolvedValue([
        property({ id: 'p1', address: '100 Main St' }),
      ]);
      mocked.fetchLotPeople.mockResolvedValue(grantorLotPeople());
      render(<ProxiesManager />);
      await screen.findByText(/no proxies recorded yet/i);
      await openNewProxy();

      await userEvent.selectOptions(screen.getByLabelText(/^lot$/i), 'p1');
      await userEvent.selectOptions(screen.getByLabelText(/^grantor/i), 'o2');

      expect(
        await screen.findByText(
          /server checks whether they held authority on that occasion's date/i,
        ),
      ).toBeInTheDocument();
      // Entry is still allowed — the warning never disables the form.
      expect(
        screen.getByRole('button', { name: /^add proxy$/i }),
      ).not.toBeDisabled();
    });

    it('does not warn when the grantor is an active owner', async () => {
      mocked.fetchProxies.mockResolvedValue([]);
      mocked.fetchLots.mockResolvedValue([
        property({ id: 'p1', address: '100 Main St' }),
      ]);
      mocked.fetchLotPeople.mockResolvedValue(grantorLotPeople());
      render(<ProxiesManager />);
      await screen.findByText(/no proxies recorded yet/i);
      await openNewProxy();

      await userEvent.selectOptions(screen.getByLabelText(/^lot$/i), 'p1');
      await userEvent.selectOptions(screen.getByLabelText(/^grantor/i), 'o1');

      expect(
        screen.queryByText(/does not currently hold authority for this lot/i),
      ).not.toBeInTheDocument();
    });
  });

  describe('edit affordance', () => {
    function setupEditFixtures() {
      mocked.fetchLots.mockResolvedValue([
        property({ id: 'p1', address: '100 Main St' }),
      ]);
      mocked.fetchLotPeople.mockResolvedValue([
        {
          lotId: 'p1',
          persons: [
            { id: 'o1', fullName: 'Jane Doe', current: true },
            { id: 'o2', fullName: 'John Roe', current: true },
          ],
        },
      ]);
      mocked.fetchMeetings.mockResolvedValue([meeting({ id: 'm1' })]);
      mocked.fetchProxies.mockResolvedValue([
        proxy({ id: 'px1', meetingId: 'm1' }),
      ]);
    }

    it('Edit loads the proxy, disables scope fields, and PATCHes only editable keys', async () => {
      const user = userEvent.setup();
      setupEditFixtures();
      mocked.saveProxy.mockResolvedValue();
      render(<ProxiesManager />);
      await user.click(
        await screen.findByRole('button', {
          name: 'Edit proxy for 100 Main St',
        }),
      );

      // Form is in edit mode with the proxy loaded…
      expect(
        screen.getByRole('form', { name: 'Edit proxy for 100 Main St' }),
      ).toBeVisible();
      expect(
        screen.getByRole('heading', { level: 2, name: 'Edit proxy' }),
      ).toBeInTheDocument();
      expect(screen.getByLabelText('Proxy holder name')).toHaveValue(
        'Alice Holder',
      );
      // …and the non-editable fields are disabled (PATCH rejects them on key
      // presence — the UI must not even offer the change).
      expect(screen.getByLabelText('Occasion type')).toBeDisabled();
      expect(screen.getByLabelText('Meeting')).toBeDisabled();
      expect(screen.getByLabelText('Lot')).toBeDisabled();
      expect(
        screen.getByLabelText('Grantor (owner or representative)'),
      ).not.toBeDisabled();
      // Focus lands on the first field it lets the board change.
      expect(
        screen.getByLabelText('Grantor (owner or representative)'),
      ).toHaveFocus();
      // The row it holds is marked.
      expect(
        screen.getByRole('rowheader', { name: '100 Main St' }).closest('tr'),
      ).toHaveAttribute('aria-current', 'true');

      await user.clear(screen.getByLabelText('Proxy holder name'));
      await user.type(
        screen.getByLabelText('Proxy holder name'),
        'Bob Carrier',
      );
      await user.click(screen.getByRole('button', { name: 'Save changes' }));

      await waitFor(() =>
        expect(mocked.saveProxy).toHaveBeenCalledWith(
          {
            grantorPersonId: 'o1',
            holderName: 'Bob Carrier',
            holderPersonId: null,
          },
          'px1',
        ),
      );
      expect(await screen.findByText('Proxy updated.')).toBeInTheDocument();
    });

    it('closes from its close button and hands focus back', async () => {
      const user = userEvent.setup();
      setupEditFixtures();
      render(<ProxiesManager />);
      const edit = await screen.findByRole('button', {
        name: 'Edit proxy for 100 Main St',
      });
      await user.click(edit);
      await user.click(
        screen.getByRole('button', { name: 'Close the editor' }),
      );
      expect(screen.queryByRole('form')).toBeNull();
      expect(edit).toHaveFocus();

      // Opened again as new, the form starts blank with every field open.
      await openNewProxy();
      expect(screen.getByLabelText('Proxy holder name')).toHaveValue('');
      expect(screen.getByLabelText('Lot')).not.toBeDisabled();
      expect(screen.getByLabelText('Occasion type')).toHaveFocus();
    });

    it('closes the editor when the proxy it holds is deleted', async () => {
      const user = userEvent.setup();
      setupEditFixtures();
      mocked.deleteProxy.mockResolvedValue();
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      render(<ProxiesManager />);
      await user.click(
        await screen.findByRole('button', {
          name: 'Edit proxy for 100 Main St',
        }),
      );
      await user.click(
        screen.getByRole('button', { name: 'Delete proxy for 100 Main St' }),
      );
      expect(await screen.findByText('Proxy deleted.')).toBeInTheDocument();
      expect(screen.queryByRole('form')).toBeNull();
    });
  });

  describe('?new', () => {
    it('stays closed until New proxy opens it', async () => {
      mocked.fetchProxies.mockResolvedValue([]);
      render(<ProxiesManager />);
      await screen.findByText(/no proxies recorded yet/i);
      expect(screen.queryByRole('form')).toBeNull();
      await openNewProxy();
      expect(screen.getByRole('form', { name: 'New proxy' })).toBeVisible();
      expect(screen.getByLabelText('Occasion type')).toHaveFocus();
    });

    it('opens the new proxy form from ?new, and keeps ?new in step', async () => {
      window.history.replaceState(null, '', '/admin/proxies?new');
      mocked.fetchProxies.mockResolvedValue([]);
      render(<ProxiesManager />);
      expect(
        await screen.findByRole('form', { name: 'New proxy' }),
      ).toBeVisible();
      expect(window.location.search).toBe('?new');
      await userEvent.click(
        screen.getByRole('button', { name: 'Close the editor' }),
      );
      expect(window.location.search).toBe('');
      await openNewProxy();
      expect(window.location.search).toBe('?new');
    });

    it('keeps what was typed when New proxy is pressed again', async () => {
      mocked.fetchProxies.mockResolvedValue([]);
      render(<ProxiesManager />);
      await screen.findByText(/no proxies recorded yet/i);
      await openNewProxy();
      await userEvent.type(
        screen.getByLabelText('Proxy holder name'),
        'Alice Holder',
      );
      await openNewProxy();
      expect(screen.getByLabelText('Proxy holder name')).toHaveValue(
        'Alice Holder',
      );
      expect(screen.getByLabelText('Occasion type')).toHaveFocus();
    });
  });
});
