import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchElections,
  saveElection,
  openElection,
  deleteElection,
  closeElection,
  voidElection,
  certifyElection,
  uncertifyElection,
  setTallies,
  setBallots,
  saveCandidate,
  deleteCandidate,
  fetchLots,
  fetchLotPeople,
  fetchMeetingRosterPeople,
  fetchRosterPeople,
  fetchProxies,
} from '../../lib/admin';
import { fetchSiteSettings } from '../../lib/content';
import {
  electionAffordances,
  canWithdrawCandidate,
} from '../../lib/affordances';
import type {
  ElectionDetail,
  ElectionStatus,
  ElectionSource,
  ElectionInput,
  CandidateInput,
  CandidateSummary,
  Visibility,
  LotSummary,
  ProxyDetail,
} from '../../lib/types';
import type { LotPeople } from '../../lib/admin';
import { formatDate } from '../../lib/format';
import Alert from '../ui/Alert';
import StatusBadge, { type StatusTone } from '../ui/StatusBadge';
import TierBadge, { TIER_LABELS } from '../ui/TierBadge';
import {
  CloseEditorButton,
  ManagerSearch,
  PlusIcon,
  countOf,
  useEditorFocus,
} from './ContentManagerParts';
import { useAdminResource } from './useAdminResource';
import { EditParamNotice, useEditParam } from './useEditParam';
import { useNewParam, useSearchParam } from './useSearchParam';
import ProxyPicker, { proxiesForOccasion } from './ProxyPicker';
import CalendarEntryPicker from './CalendarEntryPicker';

// The Elections panel (#750) in the Announcements layout (#748): a title with
// New election (`?new`), the two procedures the board follows, a toolbar of
// search and the Active and History views kept in the URL, the data table, an
// editor beside it (`?edit=<id>`) that carries the Calendar Entry picker, and
// below them the open election's candidates, registers, tallies, ballots and
// certification.

// Render order for the table: a board member managing an election is almost
// always looking at what's still open, so drafts lead, followed by closed
// (awaiting certification), then the settled states.
const STATUS_GROUPS: { status: ElectionStatus; label: string }[] = [
  { status: 'draft', label: 'Draft' },
  { status: 'open', label: 'Open' },
  { status: 'closed', label: 'Closed' },
  { status: 'certified', label: 'Certified' },
  { status: 'void', label: 'Void' },
];

const STATUS_TONES: Record<ElectionStatus, StatusTone> = {
  draft: 'neutral',
  open: 'accent',
  closed: 'ended',
  certified: 'success',
  void: 'danger',
};

/** Who can see it, in the canvas's words: TierBadge's, widest first. */
const VISIBILITY_OPTIONS = (['public', 'homeowner', 'board'] as const).map(
  (value) => ({ value: value as Visibility, label: TIER_LABELS[value] }),
);

const emptyElection = {
  title: '',
  seats: '1',
  electionDate: '',
  meetingId: '',
  visibility: 'board' as Visibility,
  source: 'recorded' as ElectionSource,
  // The Association Calendar entry the election is (#739).
  calendarEntryId: null as string | null,
};

const emptyCandidate = { fullName: '', statementMd: '', personId: '' };

/**
 * The Persons offerable as a ballot's caster for one lot — current holders and
 * former ones alike, since a recorded paper election may predate a sale.
 */
function personsForLot(lotId: string, lotPeople: LotPeople[]) {
  return lotPeople.find((l) => l.lotId === lotId)?.persons ?? [];
}

/** Per-property ballot draft, keyed by propertyId. */
interface BallotFormRow {
  selected: boolean;
  weight: string;
  /** Empty string = no proxy. Picking a proxy clears castByPersonId. */
  proxyId: string;
  castByPersonId: string;
}

/** Per-candidate winner draft for certification, keyed by candidateId.
 * #218 shape: a party-roster Person, a qualifying Lot, term days, and an
 * optional bylaws office — certification writes board_service_terms now,
 * never the retired legacy board roster. */
interface WinnerFormRow {
  selected: boolean;
  personId: string;
  qualifyingLotId: string;
  startDay: string;
  scheduledEndDay: string;
  office: string;
}

const emptyWinnerRow: WinnerFormRow = {
  selected: false,
  personId: '',
  qualifyingLotId: '',
  startDay: '',
  scheduledEndDay: '',
  office: '',
};

/**
 * Why `?edit=` (#746) will not open `election`: the rule that decides
 * whether its row offers Edit.
 */
function editRefusal(election: ElectionDetail): string | null {
  return electionAffordances(election).canEditElection
    ? null
    : 'That election can no longer be edited.';
}

export default function ElectionsManager() {
  const {
    data: elections,
    loading,
    loadError,
    reload,
    busy,
    msg,
    setMsg,
    run,
  } = useAdminResource<ElectionDetail[]>(fetchElections, []);
  const [votingAvailable, setVotingAvailable] = useState(false);
  // Draft and open elections are Active; closed, certified and void ones
  // are History (`?view=history`), a durable association record.
  const [viewParam, setViewParam] = useSearchParam('view');
  const view = viewParam === 'history' ? 'history' : 'active';
  const [query, setQuery] = useSearchParam('q');

  useEffect(() => {
    fetchSiteSettings()
      .then((site) =>
        setVotingAvailable(site.officialMode && site.liveVotingEnabled),
      )
      .catch(() => setVotingAvailable(false));
  }, []);

  // The property roster backs the ballot picker — loaded once alongside the
  // elections, independent of useAdminResource since it isn't the panel's
  // primary save/delete target. Only active properties are eligible to cast
  // a ballot, matching ADR 0015's treatment of member-meeting attendance.
  const [properties, setProperties] = useState<LotSummary[]>([]);
  // Who may act for each lot, for the ballot caster picker — the roster's Lot
  // Authority since #248 part 2, former holders included so a paper election
  // from before a sale stays recordable.
  const [lotPeople, setLotPeople] = useState<LotPeople[]>([]);
  useEffect(() => {
    fetchLots()
      .then(setProperties)
      .catch((err: unknown) => {
        const message =
          (err as { message?: string } | null)?.message ??
          'could not load the property roster.';
        setMsg('Error: ' + message);
      });
    fetchLotPeople()
      .then(setLotPeople)
      .catch((err: unknown) => {
        const message =
          (err as { message?: string } | null)?.message ??
          'could not load who may act for each lot.';
        setMsg('Error: ' + message);
      });
  }, [setMsg]);
  const activeProperties = properties.filter((p) => p.status === 'active');

  // The meeting-record people list backs the candidate's optional "link to
  // board member" picker (legacy board_people ids the meeting record still
  // references); the PARTY-ROSTER people list backs the certification form's
  // person picker — empty until the flip's backfill populates the roster.
  const [boardPeople, setBoardPeople] = useState<
    { id: string; fullName: string }[]
  >([]);
  const [rosterPeople, setRosterPeople] = useState<
    { partyId: string; displayName: string }[]
  >([]);
  useEffect(() => {
    fetchMeetingRosterPeople()
      .then(setBoardPeople)
      .catch((err: unknown) => {
        const message =
          (err as { message?: string } | null)?.message ??
          'could not load the board roster.';
        setMsg('Error: ' + message);
      });
    fetchRosterPeople()
      .then(setRosterPeople)
      .catch((err: unknown) => {
        const message =
          (err as { message?: string } | null)?.message ??
          'could not load the party roster.';
        setMsg('Error: ' + message);
      });
  }, [setMsg]);

  // Recorded proxies back the ballot picker below — loaded once alongside
  // properties/board people, independent of useAdminResource.
  const [proxyList, setProxyList] = useState<ProxyDetail[]>([]);
  useEffect(() => {
    fetchProxies()
      .then(setProxyList)
      .catch(() => {});
  }, []);

  const [electionForm, setElectionForm] = useState(emptyElection);
  const [editingElectionId, setEditingElectionId] = useState<string | null>(
    null,
  );
  // Whether the editor holds a new election; a saved one is editingElectionId.
  const [creating, setCreating] = useState(false);

  const editNotice = useEditParam({
    items: elections,
    loading,
    loadFailed: loadError !== '',
    editingId: editingElectionId,
    open: startEdit,
    refusal: editRefusal,
  });
  const openNew = useCallback(() => {
    setEditingElectionId(null);
    setElectionForm(emptyElection);
    setCreating(true);
  }, []);
  useNewParam({ creating, openNew });

  const newButton = useRef<HTMLButtonElement>(null);
  const titleField = useRef<HTMLInputElement>(null);
  const openerRef = useEditorFocus(
    editingElectionId ?? (creating ? 'new' : null),
    titleField,
    newButton,
  );

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [candidateForm, setCandidateForm] = useState(emptyCandidate);
  const [editingCandidateId, setEditingCandidateId] = useState<string | null>(
    null,
  );
  const [tallyForm, setTallyForm] = useState<Record<string, string>>({});
  const [ballotForm, setBallotForm] = useState<Record<string, BallotFormRow>>(
    {},
  );
  const [winnerForm, setWinnerForm] = useState<Record<string, WinnerFormRow>>(
    {},
  );

  // Seed the candidate/tally/ballot/winner drafts from the election's own
  // data the moment its panel opens — not re-synced on every subsequent
  // reload, the same choice MeetingsManager makes for its attendance forms,
  // so a half-typed tally isn't clobbered by the panel's own save-then-reload.
  // Called from toggleExpand, the only place a panel opens, rather than from
  // an effect on `expandedId`, so the seed lands in the same render.
  function seedPanelForms(found: ElectionDetail) {
    setTallyForm(
      Object.fromEntries(
        found.candidates.map((c) => [
          c.id,
          c.votes === null ? '' : String(c.votes),
        ]),
      ),
    );
    setBallotForm(
      Object.fromEntries(
        (found.ballots ?? []).map((b) => [
          b.propertyId,
          {
            selected: true,
            weight: String(b.weight),
            proxyId: b.proxyId ?? '',
            castByPersonId: b.castByPersonId ?? '',
          },
        ]),
      ),
    );
    setWinnerForm({});
  }

  /** Close the editor, dropping what it held. */
  function resetElection() {
    setEditingElectionId(null);
    setCreating(false);
    setElectionForm(emptyElection);
  }
  function resetCandidate() {
    setEditingCandidateId(null);
    setCandidateForm(emptyCandidate);
  }
  function startEdit(e: ElectionDetail) {
    setEditingElectionId(e.id);
    setCreating(false);
    setElectionForm({
      title: e.title,
      seats: String(e.seats),
      electionDate: e.electionDate,
      meetingId: e.meetingId ?? '',
      visibility: e.visibility,
      source: e.source,
      calendarEntryId: e.calendarEntryId,
    });
    setMsg('');
  }

  // The open election's details sit below the table: its heading takes focus
  // when it opens, and closing it from its own button hands focus back to the
  // row's Details that opened it.
  const recordHeading = useRef<HTMLHeadingElement>(null);
  const recordOpener = useRef<HTMLElement | null>(null);
  const shownRecord = useRef<string | null>(null);
  useEffect(() => {
    const was = shownRecord.current;
    shownRecord.current = expandedId;
    if (expandedId !== null && expandedId !== was) {
      recordHeading.current?.focus();
    } else if (expandedId === null && was !== null) {
      if (recordOpener.current?.isConnected) recordOpener.current.focus();
    }
  }, [expandedId]);

  function toggleExpand(id: string) {
    const next = expandedId === id ? null : id;
    setExpandedId(next);
    const found = next ? elections.find((e) => e.id === next) : undefined;
    if (found) seedPanelForms(found);
    resetCandidate();
    setMsg('');
  }

  function winnerRow(candidateId: string): WinnerFormRow {
    return winnerForm[candidateId] ?? emptyWinnerRow;
  }

  async function submitElection(e: React.FormEvent) {
    e.preventDefault();
    await run(
      async () => {
        // Distinguish blank from zero: `Number(x) || 1` would silently turn a
        // typed 0 into 1, which means the server never sees the bad value and
        // never gets the chance to explain why it's bad — the same class of
        // bug as an earlier PR's `Number(form) || 1` silently substituting a
        // vote weight nobody typed. A blank field sends `undefined` (dropped
        // by JSON.stringify, so create's own "seats is required" guard fires
        // and edit leaves the value unchanged); a typed 0 sends the real 0 so
        // the server's "seats must be at least 1" 400 reaches the board.
        const trimmedSeats = electionForm.seats.trim();
        const seats = trimmedSeats === '' ? undefined : Number(trimmedSeats);
        const data: ElectionInput = {
          title: electionForm.title,
          seats,
          electionDate: electionForm.electionDate,
          meetingId: electionForm.meetingId || null,
          visibility: electionForm.visibility,
          source: electionForm.source,
          calendarEntryId: electionForm.calendarEntryId,
        };
        await saveElection(data, editingElectionId ?? undefined);
        resetElection();
        await reload();
      },
      editingElectionId ? 'Election updated.' : 'Election added.',
    );
  }

  async function handleOpen(e: ElectionDetail) {
    await run(async () => {
      await openElection(e.id);
      await reload();
    }, 'Election opened.');
  }

  async function handleClose(e: ElectionDetail) {
    await run(async () => {
      await closeElection(e.id);
      await reload();
    }, 'Election closed.');
  }

  async function handleVoid(e: ElectionDetail) {
    if (
      !confirm(
        `Void "${e.title}"? This cannot be undone. If the result is being challenged, follow the challenge procedure on this panel first.`,
      )
    )
      return;
    await run(async () => {
      await voidElection(e.id);
      await reload();
    }, 'Election voided.');
  }

  async function handleUncertify(e: ElectionDetail) {
    if (
      !confirm(
        `Uncertify "${e.title}"? This voids the terms of service it created and ends the board access they qualified, which does not resume automatically. Follow the procedure on this panel first: the challenge procedure if the result is being challenged, or the missing-paper-ballot procedure if you are correcting the ballot register.`,
      )
    )
      return;
    await run(async () => {
      await uncertifyElection(e.id);
      await reload();
    }, 'Election uncertified.');
  }

  async function handleDelete(e: ElectionDetail) {
    if (!confirm(`Delete "${e.title}"? This cannot be undone.`)) return;
    await run(async () => {
      await deleteElection(e.id);
      if (expandedId === e.id) setExpandedId(null);
      if (editingElectionId === e.id) resetElection();
      await reload();
    }, 'Election deleted.');
  }

  async function submitCandidate(evt: React.FormEvent, electionId: string) {
    evt.preventDefault();
    await run(
      async () => {
        const data: CandidateInput = {
          fullName: candidateForm.fullName,
          statementMd: candidateForm.statementMd || null,
          personId: candidateForm.personId || null,
        };
        await saveCandidate(electionId, data, editingCandidateId ?? undefined);
        resetCandidate();
        await reload();
      },
      editingCandidateId ? 'Candidate updated.' : 'Candidate added.',
    );
  }

  function startEditCandidate(c: CandidateSummary) {
    setEditingCandidateId(c.id);
    setCandidateForm({
      fullName: c.fullName,
      statementMd: c.statementMd ?? '',
      personId: c.personId ?? '',
    });
    setMsg('');
  }

  async function toggleWithdrawn(electionId: string, c: CandidateSummary) {
    await run(
      async () => {
        await saveCandidate(electionId, { withdrawn: !c.withdrawn }, c.id);
        await reload();
      },
      c.withdrawn ? 'Candidate reinstated.' : 'Candidate withdrawn.',
    );
  }

  async function removeCandidate(c: CandidateSummary) {
    if (!confirm(`Remove candidate "${c.fullName}"? This cannot be undone.`))
      return;
    await run(async () => {
      await deleteCandidate(c.id);
      if (editingCandidateId === c.id) resetCandidate();
      await reload();
    }, 'Candidate removed.');
  }

  async function submitTallies(evt: React.FormEvent, e: ElectionDetail) {
    evt.preventDefault();
    await run(async () => {
      // Blank means omit, not zero: `votes` is nullable so NULL ("not
      // recorded") stays distinguishable from a recorded 0. A candidate left
      // blank is dropped from `entries` entirely — the server restores NULL
      // for any candidate it doesn't see — rather than defaulting to 0 the
      // way `Number(x) || 0` would, which would silently record a tally
      // nobody typed. A non-numeric entry (e.g. "1o") is still sent through
      // as `Number(x.raw)` so the server's own validation rejects it with a
      // readable 400 instead of the client swallowing it into a false zero.
      const entries = e.candidates
        .map((c) => ({
          candidateId: c.id,
          raw: (tallyForm[c.id] ?? '').trim(),
        }))
        .filter((x) => x.raw !== '')
        .map((x) => ({ candidateId: x.candidateId, votes: Number(x.raw) }));
      await setTallies(e.id, entries);
      await reload();
    }, 'Tallies saved.');
  }

  async function submitBallots(evt: React.FormEvent, e: ElectionDetail) {
    evt.preventDefault();
    await run(async () => {
      // Only properties whose checkbox is checked go in — unlike attendance,
      // a ballot row means "this lot returned a ballot"; there is no
      // "did not vote" row to keep, so an unchecked property is simply
      // omitted, the same as an untouched motion vote.
      const entries = activeProperties
        .filter((p) => ballotForm[p.id]?.selected)
        .map((p) => {
          const row = ballotForm[p.id];
          const trimmedWeight = row.weight.trim();
          return {
            propertyId: p.id,
            weight: trimmedWeight === '' ? undefined : Number(trimmedWeight),
            proxyId: row.proxyId || null,
            castByPersonId: row.castByPersonId || null,
          };
        });
      await setBallots(e.id, entries);
      await reload();
    }, 'Ballots saved.');
  }

  async function submitCertify(evt: React.FormEvent, e: ElectionDetail) {
    evt.preventDefault();
    // Per-winner term fields — collected before certifyElection is ever
    // called, so a board member who forgot to select anyone gets refused
    // client-side rather than a wasted round trip and a 400.
    const winners = e.candidates
      .filter((c) => winnerForm[c.id]?.selected)
      .map((c) => {
        const row = winnerRow(c.id);
        return {
          candidateId: c.id,
          personId: row.personId || null,
          qualifyingLotId: row.qualifyingLotId,
          startDay: row.startDay,
          scheduledEndDay: row.scheduledEndDay,
          office: row.office || null,
        };
      });
    if (winners.length === 0) {
      setMsg('Error: Select at least one winner before certifying.');
      return;
    }
    await run(async () => {
      await certifyElection(e.id, winners);
      setWinnerForm({});
      await reload();
    }, 'Election certified.');
  }

  const isError = msg.startsWith('Error:');
  const q = (query ?? '').trim().toLowerCase();
  const rows = STATUS_GROUPS.filter(({ status }) =>
    view === 'active'
      ? status === 'draft' || status === 'open'
      : status === 'closed' || status === 'certified' || status === 'void',
  )
    .flatMap(({ status }) => elections.filter((e) => e.status === status))
    .filter((e) => !q || e.title.toLowerCase().includes(q));
  const expanded = elections.find((e) => e.id === expandedId) ?? null;
  const expandedCan = expanded ? electionAffordances(expanded) : null;
  const editorOpen = creating || editingElectionId !== null;
  // The editor's name keeps the saved title while the field is retyped.
  const editingTitle =
    elections.find((e) => e.id === editingElectionId)?.title ??
    electionForm.title;

  return (
    <div className="admin-manager">
      <div className="admin-manager__head">
        <div>
          <p className="admin-page__eyebrow">Governance</p>
          <h1 className="admin-page__title">Elections</h1>
        </div>
        <button
          ref={newButton}
          type="button"
          className="btn"
          onClick={(e) => {
            // Already creating: what was typed stays, and focus goes back.
            if (creating) {
              titleField.current?.focus();
              return;
            }
            openerRef.current = e.currentTarget;
            openNew();
          }}
        >
          <PlusIcon />
          New election
        </button>
      </div>

      <div className="admin-manager__procedures">
        <details
          className="admin-manager__procedure"
          aria-label="If a result is challenged"
        >
          <summary>If a result is challenged</summary>
          <ol>
            <li>
              Recount first. A paper election is recounted from its paper
              ballots. For an election conducted on the site, ask the site
              operator to recount from the stored selections and compare the
              totals with the recorded result. Record the outcome in the
              minutes.
            </li>
            <li>
              If the recount matches and the challenge was only about the count,
              the result stands.
            </li>
            <li>
              Otherwise, the board votes on a motion to void the result,
              uncertifying it first if it is certified. The same motion decides
              whether the new election is held on the site or on paper.
            </li>
          </ol>
          <p>
            Selections cast on the site are not linked to any lot, so no one can
            see or correct how a particular household voted.
          </p>
        </details>
        <details
          className="admin-manager__procedure"
          aria-label="If a homeowner reports a missing paper ballot"
        >
          <summary>If a homeowner reports a missing paper ballot</summary>
          <p>
            A homeowner can see, for each lot they held on a paper election's
            date, whether that lot is recorded as having returned a ballot. They
            never see what any ballot said. A homeowner who disputes a missing
            record contacts the board.
          </p>
          <ol>
            <li>
              Verify against the physical ballots. If none was returned, tell
              the homeowner and record it in the minutes; there is nothing to
              correct.
            </li>
            <li>
              If the ballot was missed and the result is certified, uncertify it
              first. <strong>This interrupts board members' site access</strong>
              : it voids the terms certification created and ends the board
              access those terms qualified, and access never resumes
              automatically.
            </li>
            <li>
              Add the lot to the ballots for that election, and re-enter the
              tallies if the physical recount shows the ballot was never
              counted. Correcting one lot leaves every other recorded ballot
              untouched.
            </li>
            <li>
              Certify again if you uncertified, then re-grant board access
              explicitly under Roles. Certifying does not restore it.
            </li>
          </ol>
        </details>
      </div>

      {msg && <Alert tone={isError ? 'danger' : 'success'}>{msg}</Alert>}
      <EditParamNotice notice={editNotice} />

      <div className="admin-manager__toolbar">
        <ManagerSearch
          id="election-search"
          label="Search elections"
          placeholder="Search titles"
          value={query}
          onChange={setQuery}
        />
        <div className="chips" role="group" aria-label="Election view">
          <button
            type="button"
            className="chip"
            aria-pressed={view === 'active'}
            onClick={() => setViewParam(null)}
          >
            Active
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={view === 'history'}
            onClick={() => setViewParam('history')}
          >
            History
          </button>
        </div>
        <p className="admin-manager__count">
          {countOf(rows.length, 'election', 'elections')}
        </p>
      </div>

      <div className="admin-manager__body">
        <div className="admin-manager__table admin-manager__table--wrap">
          {loading ? (
            <p className="admin-manager__empty">Loading…</p>
          ) : elections.length === 0 ? (
            <p className="admin-manager__empty">No elections yet.</p>
          ) : rows.length === 0 ? (
            <p className="admin-manager__empty">
              {q
                ? 'No elections match.'
                : view === 'active'
                  ? 'No draft or open elections.'
                  : 'No closed, certified or void elections.'}
            </p>
          ) : (
            <table className="data-table data-table--stack">
              <thead>
                <tr>
                  <th scope="col">Title</th>
                  <th scope="col">Status</th>
                  <th scope="col">Election date</th>
                  <th scope="col">Turnout</th>
                  <th scope="col">Visible to</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => {
                  const can = electionAffordances(e);
                  return (
                    <tr
                      key={e.id}
                      aria-current={
                        editingElectionId === e.id ? 'true' : undefined
                      }
                    >
                      <th scope="row" className="data-table__title">
                        {e.title}
                        <span className="data-table__secondary">
                          {e.source === 'conducted' ? 'Conducted' : 'Recorded'}{' '}
                          · {countOf(e.seats, 'seat', 'seats')} ·{' '}
                          {countOf(
                            e.candidates.length,
                            'candidate',
                            'candidates',
                          )}
                        </span>
                      </th>
                      <td>
                        <span className="data-table__label">Status</span>{' '}
                        <span className="admin-manager__badges">
                          <StatusBadge tone={STATUS_TONES[e.status]}>
                            {STATUS_GROUPS.find((g) => g.status === e.status)
                              ?.label ?? e.status}
                          </StatusBadge>
                          {e.source === 'conducted' &&
                            e.status === 'open' &&
                            !votingAvailable && (
                              <StatusBadge tone="danger">
                                Paused globally
                              </StatusBadge>
                            )}
                        </span>
                      </td>
                      <td className="admin-manager__nowrap">
                        <span className="data-table__label">Election date</span>{' '}
                        {formatDate(e.electionDate)}
                      </td>
                      <td>
                        <span className="data-table__label">Turnout</span>{' '}
                        {e.turnout.ballotsCast} of {e.turnout.eligibleCount}{' '}
                        ballots cast
                        {e.source === 'conducted' && (
                          <>
                            {' '}
                            · {e.turnout.weightCast} of{' '}
                            {e.turnout.eligibleWeight} weight cast
                          </>
                        )}
                      </td>
                      <td>
                        <span className="data-table__label">Visible to</span>{' '}
                        <TierBadge tier={e.visibility} />
                      </td>
                      <td className="data-table__actions">
                        <div className="data-table__buttons">
                          {can.canEditElection && (
                            <button
                              type="button"
                              className="btn btn--small btn--secondary"
                              aria-label={`Edit ${e.title}`}
                              onClick={(evt) => {
                                openerRef.current = evt.currentTarget;
                                startEdit(e);
                              }}
                            >
                              Edit
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn--small btn--secondary"
                            aria-label={
                              expandedId === e.id
                                ? `Hide details for ${e.title}`
                                : `Details for ${e.title}`
                            }
                            aria-expanded={expandedId === e.id}
                            aria-controls={
                              expandedId === e.id
                                ? 'election-record'
                                : undefined
                            }
                            onClick={(evt) => {
                              recordOpener.current = evt.currentTarget;
                              toggleExpand(e.id);
                            }}
                          >
                            {expandedId === e.id ? 'Hide details' : 'Details'}
                          </button>
                          {e.status === 'draft' &&
                            (e.source === 'conducted' ? (
                              <button
                                type="button"
                                className="btn btn--small btn--secondary"
                                aria-label={`Open ${e.title}`}
                                onClick={() => void handleOpen(e)}
                              >
                                Open
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn--small btn--secondary"
                                aria-label={`Close ${e.title}`}
                                onClick={() => void handleClose(e)}
                              >
                                Close
                              </button>
                            ))}
                          {e.status === 'open' && (
                            <button
                              type="button"
                              className="btn btn--small btn--secondary"
                              aria-label={`Close ${e.title}`}
                              onClick={() => void handleClose(e)}
                            >
                              Close
                            </button>
                          )}
                          {can.canUncertify && (
                            <button
                              type="button"
                              className="btn btn--small btn--secondary"
                              aria-label={`Uncertify ${e.title}`}
                              onClick={() => void handleUncertify(e)}
                            >
                              Uncertify
                            </button>
                          )}
                          {e.status === 'draft' && (
                            <button
                              type="button"
                              className="btn btn--small btn--quiet btn--danger-text"
                              aria-label={`Delete ${e.title}`}
                              onClick={() => void handleDelete(e)}
                            >
                              Delete
                            </button>
                          )}
                          {can.canVoid && (
                            <button
                              type="button"
                              className="btn btn--small btn--quiet btn--danger-text"
                              aria-label={`Void ${e.title}`}
                              onClick={() => void handleVoid(e)}
                            >
                              Void
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {editorOpen && (
          <form
            className="admin-manager__editor"
            aria-label={
              editingElectionId
                ? `Edit election: ${editingTitle}`
                : 'New election'
            }
            onSubmit={submitElection}
          >
            <div className="admin-manager__editor-head">
              <h2 className="admin-manager__editor-title">
                {editingElectionId ? 'Edit election' : 'New election'}
              </h2>
              <CloseEditorButton onClick={resetElection} />
            </div>
            <p className="admin-manager__note">
              {editingElectionId
                ? 'Saving keeps its status: open, close or certify it from the table.'
                : 'Record a paper election or conduct homeowner voting through the site. Certifying seats the winners on the board.'}
            </p>
            <div className="field">
              <label htmlFor="election-title">Title</label>
              <input
                ref={titleField}
                id="election-title"
                type="text"
                value={electionForm.title}
                onChange={(e) =>
                  setElectionForm({ ...electionForm, title: e.target.value })
                }
                placeholder="2026 Board Election"
                required
              />
            </div>
            <div className="admin-manager__pair">
              <div className="field">
                <label htmlFor="election-seats">Seats</label>
                <input
                  id="election-seats"
                  type="number"
                  value={electionForm.seats}
                  onChange={(e) =>
                    setElectionForm({ ...electionForm, seats: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="election-date">Election date</label>
                <input
                  id="election-date"
                  type="date"
                  value={electionForm.electionDate}
                  onChange={(e) =>
                    setElectionForm({
                      ...electionForm,
                      electionDate: e.target.value,
                    })
                  }
                  required
                />
              </div>
            </div>
            <CalendarEntryPicker
              id="election-calendar-entry"
              date={electionForm.electionDate}
              value={electionForm.calendarEntryId}
              onChange={(calendarEntryId) =>
                setElectionForm((form) => ({ ...form, calendarEntryId }))
              }
              preselect={!editingElectionId}
            />
            <div className="field">
              <label htmlFor="election-meeting">Meeting ID (optional)</label>
              <input
                id="election-meeting"
                type="text"
                value={electionForm.meetingId}
                onChange={(e) =>
                  setElectionForm({
                    ...electionForm,
                    meetingId: e.target.value,
                  })
                }
                placeholder="From the Meetings tab"
              />
            </div>
            <div className="field">
              <label htmlFor="election-visibility">Visible to</label>
              <select
                id="election-visibility"
                value={electionForm.visibility}
                onChange={(e) =>
                  setElectionForm({
                    ...electionForm,
                    visibility: e.target.value as Visibility,
                  })
                }
              >
                {VISIBILITY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            {!editingElectionId && (
              <div className="field">
                <label htmlFor="election-source">Election type</label>
                <select
                  id="election-source"
                  aria-describedby="election-source-hint"
                  value={electionForm.source}
                  onChange={(event) =>
                    setElectionForm({
                      ...electionForm,
                      source: event.target.value as ElectionSource,
                    })
                  }
                >
                  <option value="recorded">Recorded</option>
                  <option value="conducted">Conducted</option>
                </select>
                <span id="election-source-hint" className="field__hint">
                  Recorded elections preserve paper results. Conducted elections
                  accept homeowner ballots through this site once opened.
                </span>
              </div>
            )}
            <div className="admin-manager__actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={resetElection}
              >
                Cancel
              </button>
              <button className="btn" type="submit" disabled={busy}>
                {busy
                  ? 'Saving…'
                  : editingElectionId
                    ? 'Save election'
                    : 'Add election'}
              </button>
            </div>
          </form>
        )}
      </div>

      {expanded && expandedCan && (
        <section
          id="election-record"
          className="admin-record"
          aria-labelledby="election-record-title"
        >
          <div className="admin-record__head">
            <div>
              <p className="admin-page__eyebrow">Election details</p>
              <h2
                ref={recordHeading}
                id="election-record-title"
                className="admin-record__title"
                tabIndex={-1}
              >
                {expanded.title}
              </h2>
            </div>
            <button
              type="button"
              className="btn btn--secondary btn--icon"
              aria-label={`Close the election record: ${expanded.title}`}
              onClick={() => toggleExpand(expanded.id)}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 14 14"
                aria-hidden="true"
              >
                <path
                  d="m3 3 8 8M11 3l-8 8"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          <div className="admin-record__card">
            <h3 className="admin-record__card-title">Candidates</h3>
            {expanded.candidates.length === 0 ? (
              <p className="admin-manager__note">No candidates recorded yet.</p>
            ) : (
              <table className="data-table data-table--stack">
                <thead>
                  <tr>
                    <th scope="col">Candidate</th>
                    <th scope="col">Tally</th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {expanded.candidates.map((c) => (
                    <tr
                      key={c.id}
                      aria-current={
                        editingCandidateId === c.id ? 'true' : undefined
                      }
                    >
                      <th scope="row" className="data-table__title">
                        {c.fullName}
                        {(c.won || c.withdrawn) && (
                          <span className="admin-manager__badges">
                            {c.won && (
                              <StatusBadge tone="success">Won</StatusBadge>
                            )}
                            {c.withdrawn && (
                              <StatusBadge tone="ended">Withdrawn</StatusBadge>
                            )}
                          </span>
                        )}
                      </th>
                      <td>
                        <span className="data-table__label">Tally</span>{' '}
                        {expanded.source === 'conducted' &&
                        expanded.status === 'open'
                          ? 'Counted at close'
                          : c.votes === null
                            ? 'No tally recorded'
                            : `${c.votes} votes`}
                      </td>
                      <td className="data-table__actions">
                        {(expandedCan.canEditCandidate ||
                          canWithdrawCandidate(expanded, c)) && (
                          <div className="data-table__buttons">
                            {expandedCan.canEditCandidate && (
                              <button
                                type="button"
                                className="btn btn--small btn--secondary"
                                aria-label={`Edit candidate ${c.fullName}`}
                                onClick={() => startEditCandidate(c)}
                              >
                                Edit
                              </button>
                            )}
                            {canWithdrawCandidate(expanded, c) && (
                              <button
                                type="button"
                                className="btn btn--small btn--secondary"
                                aria-label={`${c.withdrawn ? 'Reinstate' : 'Withdraw'} candidate: ${c.fullName}`}
                                onClick={() =>
                                  void toggleWithdrawn(expanded.id, c)
                                }
                              >
                                {c.withdrawn ? 'Reinstate' : 'Withdraw'}
                              </button>
                            )}
                            {expandedCan.canRemoveCandidate && (
                              <button
                                type="button"
                                className="btn btn--small btn--quiet btn--danger-text"
                                aria-label={`Remove candidate ${c.fullName}`}
                                onClick={() => void removeCandidate(c)}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {(editingCandidateId
              ? expandedCan.canEditCandidate
              : expandedCan.canAddCandidate) && (
              <form
                className="admin-record__subform"
                aria-labelledby="candidate-form-title"
                onSubmit={(evt) => submitCandidate(evt, expanded.id)}
              >
                <h4 id="candidate-form-title" className="admin-record__legend">
                  {editingCandidateId ? 'Edit candidate' : 'Add candidate'}
                </h4>
                <div className="admin-manager__pair">
                  <div className="field">
                    <label htmlFor={`candidate-name-${expanded.id}`}>
                      Full name
                    </label>
                    <input
                      id={`candidate-name-${expanded.id}`}
                      type="text"
                      value={candidateForm.fullName}
                      onChange={(evt) =>
                        setCandidateForm({
                          ...candidateForm,
                          fullName: evt.target.value,
                        })
                      }
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`candidate-person-${expanded.id}`}>
                      Link to a resident (optional)
                    </label>
                    <select
                      id={`candidate-person-${expanded.id}`}
                      value={candidateForm.personId}
                      onChange={(evt) =>
                        setCandidateForm({
                          ...candidateForm,
                          personId: evt.target.value,
                        })
                      }
                    >
                      <option value="">— none —</option>
                      {boardPeople.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor={`candidate-statement-${expanded.id}`}>
                    Statement (optional)
                  </label>
                  <textarea
                    id={`candidate-statement-${expanded.id}`}
                    value={candidateForm.statementMd}
                    onChange={(evt) =>
                      setCandidateForm({
                        ...candidateForm,
                        statementMd: evt.target.value,
                      })
                    }
                  />
                </div>
                <div className="admin-manager__actions">
                  {editingCandidateId && (
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={resetCandidate}
                    >
                      Cancel
                    </button>
                  )}
                  <button className="btn" type="submit" disabled={busy}>
                    {busy
                      ? 'Saving…'
                      : editingCandidateId
                        ? 'Save candidate'
                        : 'Add candidate'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {expanded.source === 'conducted' && (
            <div className="admin-record__grid">
              <div className="admin-record__card">
                <h3 className="admin-record__card-title">
                  Eligibility register
                </h3>
                <p className="admin-manager__note">
                  {expanded.turnout.eligibleWeight} eligible weight ·{' '}
                  {countOf(expanded.turnout.eligibleCount, 'lot', 'lots')} ·{' '}
                  {expanded.turnout.eligibilityFrozen
                    ? 'Frozen at open'
                    : 'Current roster'}
                </p>
                {(expanded.eligibleProperties?.length ?? 0) === 0 ? (
                  <p className="admin-manager__note">
                    No eligible properties recorded.
                  </p>
                ) : (
                  <ul className="admin-record__register">
                    {expanded.eligibleProperties!.map((property) => (
                      <li key={property.propertyId}>
                        <span className="admin-record__register-name">
                          {property.address}
                        </span>
                        <span className="admin-manager__note">
                          Weight {property.weight}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="admin-record__card">
                <h3 className="admin-record__card-title">Turnout register</h3>
                {(expanded.ballots?.length ?? 0) === 0 ? (
                  <p className="admin-manager__note">
                    No ballots received yet.
                  </p>
                ) : (
                  <ul className="admin-record__register">
                    {expanded.ballots!.map((ballot) => (
                      <li key={ballot.propertyId}>
                        <span className="admin-record__register-name">
                          {ballot.address}
                          {ballot.viaProxy && (
                            <span className="data-table__secondary">
                              Via proxy
                            </span>
                          )}
                        </span>
                        <span className="admin-manager__note">
                          Weight {ballot.weight}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {expandedCan.canEditTallies && expanded.candidates.length > 0 && (
            <form
              className="admin-record__card"
              aria-labelledby="election-tallies-title"
              onSubmit={(evt) => submitTallies(evt, expanded)}
            >
              <h3
                id="election-tallies-title"
                className="admin-record__card-title"
              >
                Tallies
              </h3>
              <div className="admin-record__fields">
                {expanded.candidates.map((c) => (
                  <div key={c.id} className="field">
                    <label htmlFor={`tally-${expanded.id}-${c.id}`}>
                      Tally — {c.fullName}
                    </label>
                    <input
                      id={`tally-${expanded.id}-${c.id}`}
                      type="number"
                      value={tallyForm[c.id] ?? ''}
                      onChange={(evt) =>
                        setTallyForm((prev) => ({
                          ...prev,
                          [c.id]: evt.target.value,
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
              <div className="admin-manager__actions">
                <button className="btn" type="submit" disabled={busy}>
                  {busy ? 'Saving…' : 'Save tallies'}
                </button>
              </div>
            </form>
          )}

          {expandedCan.canEditBallots && (
            <form
              className="admin-record__card"
              aria-labelledby="election-ballots-title"
              onSubmit={(evt) => submitBallots(evt, expanded)}
            >
              <h3
                id="election-ballots-title"
                className="admin-record__card-title"
              >
                Ballots
              </h3>
              {activeProperties.length === 0 ? (
                <p className="admin-manager__note">
                  No properties yet — add homes on The Roster tab.
                </p>
              ) : (
                activeProperties.map((p) => {
                  const row = ballotForm[p.id];
                  return (
                    <div key={p.id} className="admin-record__lot">
                      <label
                        className="admin-check"
                        htmlFor={`ballot-${expanded.id}-${p.id}`}
                      >
                        <input
                          id={`ballot-${expanded.id}-${p.id}`}
                          type="checkbox"
                          checked={!!row?.selected}
                          onChange={(evt) =>
                            setBallotForm((prev) => ({
                              ...prev,
                              [p.id]: {
                                selected: evt.target.checked,
                                weight: prev[p.id]?.weight ?? '',
                                proxyId: prev[p.id]?.proxyId ?? '',
                                castByPersonId:
                                  prev[p.id]?.castByPersonId ?? '',
                              },
                            }))
                          }
                        />
                        <span
                          className="admin-check__mark"
                          aria-hidden="true"
                        />
                        Ballot returned — {p.address}
                        {p.unit ? ` ${p.unit}` : ''}
                      </label>
                      {row?.selected && (
                        <div className="admin-record__fields">
                          <div className="field">
                            <label
                              htmlFor={`ballot-weight-${expanded.id}-${p.id}`}
                            >
                              Weight override (optional) — {p.address}
                            </label>
                            <input
                              id={`ballot-weight-${expanded.id}-${p.id}`}
                              type="number"
                              value={row?.weight ?? ''}
                              onChange={(evt) =>
                                setBallotForm((prev) => ({
                                  ...prev,
                                  [p.id]: {
                                    selected: prev[p.id]?.selected ?? true,
                                    weight: evt.target.value,
                                    proxyId: prev[p.id]?.proxyId ?? '',
                                    castByPersonId:
                                      prev[p.id]?.castByPersonId ?? '',
                                  },
                                }))
                              }
                              placeholder={String(p.voteWeight)}
                            />
                          </div>
                          {personsForLot(p.id, lotPeople).length > 0 && (
                            <div className="field">
                              <label
                                htmlFor={`ballot-cast-by-${expanded.id}-${p.id}`}
                              >
                                Cast by — {p.address}
                              </label>
                              <select
                                id={`ballot-cast-by-${expanded.id}-${p.id}`}
                                value={row?.castByPersonId ?? ''}
                                disabled={busy || !!row?.proxyId}
                                onChange={(evt) =>
                                  setBallotForm((prev) => ({
                                    ...prev,
                                    [p.id]: {
                                      selected: prev[p.id]?.selected ?? true,
                                      weight: prev[p.id]?.weight ?? '',
                                      proxyId: prev[p.id]?.proxyId ?? '',
                                      castByPersonId: evt.target.value,
                                    },
                                  }))
                                }
                              >
                                <option value="">— none —</option>
                                {personsForLot(p.id, lotPeople).map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {o.fullName}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                          <div className="field admin-record__proxy">
                            <ProxyPicker
                              id={`ballot-proxy-${expanded.id}-${p.id}`}
                              address={p.address}
                              lotProxies={proxiesForOccasion(proxyList, p.id, {
                                kind: 'election',
                                electionId: expanded.id,
                                meetingId: expanded.meetingId,
                              })}
                              value={row?.proxyId ?? ''}
                              bare
                              onChange={(proxyId) =>
                                setBallotForm((prev) => ({
                                  ...prev,
                                  [p.id]: {
                                    selected: prev[p.id]?.selected ?? true,
                                    weight: prev[p.id]?.weight ?? '',
                                    proxyId,
                                    // Mutual exclusion, mirrored from the
                                    // server: picking a proxy clears the
                                    // cast-by owner.
                                    castByPersonId: proxyId
                                      ? ''
                                      : (prev[p.id]?.castByPersonId ?? ''),
                                  },
                                }))
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div className="admin-manager__actions">
                <button
                  className="btn"
                  type="submit"
                  disabled={busy || activeProperties.length === 0}
                >
                  {busy ? 'Saving…' : 'Save ballots'}
                </button>
              </div>
            </form>
          )}

          {expandedCan.canCertify && (
            <form
              className="admin-record__card"
              aria-labelledby="election-certify-title"
              onSubmit={(evt) => submitCertify(evt, expanded)}
            >
              <h3
                id="election-certify-title"
                className="admin-record__card-title"
              >
                Certify this election
              </h3>
              {expanded.candidates.filter((c) => !c.withdrawn).length === 0 ? (
                <p className="admin-manager__note">
                  No eligible candidates to certify.
                </p>
              ) : (
                expanded.candidates
                  .filter((c) => !c.withdrawn)
                  .map((c) => {
                    const row = winnerRow(c.id);
                    return (
                      <div key={c.id} className="admin-record__lot">
                        <label
                          className="admin-check"
                          htmlFor={`winner-${expanded.id}-${c.id}`}
                        >
                          <input
                            id={`winner-${expanded.id}-${c.id}`}
                            type="checkbox"
                            checked={row.selected}
                            onChange={(evt) =>
                              setWinnerForm((prev) => ({
                                ...prev,
                                [c.id]: {
                                  ...winnerRow(c.id),
                                  selected: evt.target.checked,
                                },
                              }))
                            }
                          />
                          <span
                            className="admin-check__mark"
                            aria-hidden="true"
                          />
                          Winner — {c.fullName}
                        </label>
                        {row.selected && (
                          <div className="admin-record__fields">
                            <div className="field">
                              <label
                                htmlFor={`winner-person-${expanded.id}-${c.id}`}
                              >
                                Person — {c.fullName}
                              </label>
                              <select
                                id={`winner-person-${expanded.id}-${c.id}`}
                                value={row.personId}
                                onChange={(evt) =>
                                  setWinnerForm((prev) => ({
                                    ...prev,
                                    [c.id]: {
                                      ...winnerRow(c.id),
                                      personId: evt.target.value,
                                    },
                                  }))
                                }
                              >
                                <option value="">
                                  {'—'} select the person {'—'}
                                </option>
                                {rosterPeople.map((p) => (
                                  <option key={p.partyId} value={p.partyId}>
                                    {p.displayName}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="field">
                              <label
                                htmlFor={`winner-lot-${expanded.id}-${c.id}`}
                              >
                                Qualifying lot — {c.fullName}
                              </label>
                              <select
                                id={`winner-lot-${expanded.id}-${c.id}`}
                                value={row.qualifyingLotId}
                                onChange={(evt) =>
                                  setWinnerForm((prev) => ({
                                    ...prev,
                                    [c.id]: {
                                      ...winnerRow(c.id),
                                      qualifyingLotId: evt.target.value,
                                    },
                                  }))
                                }
                                required
                              >
                                <option value="">
                                  {'—'} select a lot {'—'}
                                </option>
                                {activeProperties.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.address}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="field">
                              <label
                                htmlFor={`start-day-${expanded.id}-${c.id}`}
                              >
                                Start day — {c.fullName}
                              </label>
                              <input
                                id={`start-day-${expanded.id}-${c.id}`}
                                type="date"
                                value={row.startDay}
                                onChange={(evt) =>
                                  setWinnerForm((prev) => ({
                                    ...prev,
                                    [c.id]: {
                                      ...winnerRow(c.id),
                                      startDay: evt.target.value,
                                    },
                                  }))
                                }
                                required
                              />
                            </div>
                            <div className="field">
                              <label
                                htmlFor={`scheduled-end-${expanded.id}-${c.id}`}
                              >
                                Scheduled end day — {c.fullName}
                              </label>
                              <input
                                id={`scheduled-end-${expanded.id}-${c.id}`}
                                type="date"
                                value={row.scheduledEndDay}
                                onChange={(evt) =>
                                  setWinnerForm((prev) => ({
                                    ...prev,
                                    [c.id]: {
                                      ...winnerRow(c.id),
                                      scheduledEndDay: evt.target.value,
                                    },
                                  }))
                                }
                                required
                              />
                            </div>
                            <div className="field">
                              <label
                                htmlFor={`winner-office-${expanded.id}-${c.id}`}
                              >
                                Office (optional) — {c.fullName}
                              </label>
                              <select
                                id={`winner-office-${expanded.id}-${c.id}`}
                                value={row.office}
                                onChange={(evt) =>
                                  setWinnerForm((prev) => ({
                                    ...prev,
                                    [c.id]: {
                                      ...winnerRow(c.id),
                                      office: evt.target.value,
                                    },
                                  }))
                                }
                              >
                                <option value="">
                                  {'—'} none {'—'}
                                </option>
                                <option value="president">President</option>
                                <option value="vice_president">
                                  Vice President
                                </option>
                                <option value="secretary_treasurer">
                                  Secretary-Treasurer
                                </option>
                              </select>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
              )}
              <div className="admin-manager__actions">
                <button className="btn" type="submit" disabled={busy}>
                  {busy ? 'Certifying…' : 'Certify election'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
