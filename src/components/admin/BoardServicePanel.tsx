import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchBoardService,
  createBoardTerm,
  endBoardTerm,
  cancelBoardTerm,
  voidBoardTerm,
  substituteQualifyingLot,
  correctBoardTerm,
  assignOffice,
  endOffice,
  voidOffice,
  OFFICES,
} from '../../lib/roster-admin';
import type {
  BoardServiceDetail,
  BoardServiceTermRow,
  BoardOfficeRow,
  BoardTermCreateReason,
  BoardTermEndReason,
  BoardTermCancelReason,
  CorrectBoardTermPatch,
  Office,
} from '../../lib/roster-admin';
import {
  fetchRosterPeople,
  fetchRosterLots,
  fetchElections,
} from '../../lib/admin';
import { associationDateIso } from '../../lib/format';
import Alert from '../ui/Alert';
import StatusBadge, { type StatusTone } from '../ui/StatusBadge';
import { useAdminResource } from './useAdminResource';
import { useNewParam } from './useSearchParam';

// ADR 0022 phase 3e (#221): the Board service panel (`/admin/board-service`) over /api/admin/board-service,
// in the Announcements layout since #752 (spec #715): the terms and offices
// as tables, and one editor beside them for recording a term ("New term",
// `?new`) or for the row action the board opened.
//
// The three ending kinds are three separately named controls — "End term"
// (it ran and stopped), "Cancel term" (it never started), "Void term" (it was
// never a fact). They are disjoint facts with different reason sets, so they
// are never collapsed into one "remove" button with a hidden mode; the record
// would then no longer mean what it says.

const EMPTY: BoardServiceDetail = {
  terms: [],
  offices: [],
  advisories: {
    currentMemberCount: 0,
    belowMinimum: false,
    aboveMaximum: false,
    vacantOffices: [],
    expiringTermIds: [],
    lapsedTermIds: [],
  },
};

const OFFICE_LABELS: Record<Office, string> = {
  president: 'President',
  vice_president: 'Vice President',
  secretary_treasurer: 'Secretary / Treasurer',
};

const CREATE_REASONS: { value: BoardTermCreateReason; label: string }[] = [
  { value: 'elected', label: 'Elected' },
  { value: 'vacancy_appointment', label: 'Appointed to a vacancy' },
];

const END_REASONS: { value: BoardTermEndReason; label: string }[] = [
  { value: 'term_expired', label: 'Term expired' },
  { value: 'resigned', label: 'Resigned' },
  { value: 'removed', label: 'Removed' },
  { value: 'declared_vacant_absences', label: 'Declared vacant (absences)' },
];

const CANCEL_REASONS: { value: BoardTermCancelReason; label: string }[] = [
  { value: 'resigned', label: 'Resigned before the term began' },
  { value: 'removed', label: 'Removed before the term began' },
  { value: 'recorded_in_error', label: 'Recorded in error' },
];

const emptyCreate = {
  personId: '',
  qualifyingLotId: '',
  reasonCode: 'elected' as BoardTermCreateReason,
  startDay: '',
  scheduledEndDay: '',
  electionId: '',
};

// One draft covers every row action; only the fields the open action renders
// are ever read, and the whole draft resets when a different action opens.
const emptyRowForm = {
  endReason: 'term_expired' as BoardTermEndReason,
  endDay: '',
  cancelReason: 'resigned' as BoardTermCancelReason,
  substituteLotId: '',
  correctLotId: '',
  // Three states, because the route decides by KEY PRESENCE: leave the
  // provenance alone, clear it (null), or point it at an election.
  correctElection: 'unchanged' as 'unchanged' | 'clear' | 'set',
  correctElectionId: '',
  office: 'president' as Office,
  officeStartDay: '',
};

type RowActionKind = 'end' | 'cancel' | 'substitute' | 'correct' | 'office';

const ROW_ACTION_TITLES: Record<RowActionKind, string> = {
  end: 'End term',
  cancel: 'Cancel term',
  substitute: 'Substitute qualifying lot',
  correct: 'Correct term',
  office: 'Assign office',
};

/** What the one editor holds: a new term, a term's row action, an office
 * assignment being ended, or nothing. */
type Editing =
  | { kind: 'new' }
  | { kind: RowActionKind; termId: string }
  | { kind: 'end-office'; assignmentId: string }
  | null;

function editingKey(editing: Editing): string | null {
  if (editing === null) return null;
  if (editing.kind === 'new') return 'new';
  if (editing.kind === 'end-office')
    return `end-office:${editing.assignmentId}`;
  return `${editing.kind}:${editing.termId}`;
}

/** Focus the editor's first field. */
function focusFirstField(form: HTMLFormElement | null) {
  form
    ?.querySelector<HTMLElement>('select:not(:disabled), input:not(:disabled)')
    ?.focus();
}

function termConcluded(t: BoardServiceTermRow): boolean {
  return t.voided || t.actualEndDay !== null || t.cancelledDay !== null;
}

/** A row's status: its words, and the badge tone that repeats them. */
interface RowStatus {
  label: string;
  tone: StatusTone;
}

function termStatus(t: BoardServiceTermRow, today: string): RowStatus {
  if (t.voided) return { label: 'Voided', tone: 'neutral' };
  if (t.cancelledDay)
    return { label: `Cancelled ${t.cancelledDay}`, tone: 'ended' };
  if (t.actualEndDay)
    return { label: `Ended ${t.actualEndDay}`, tone: 'ended' };
  if (t.current) return { label: 'Current', tone: 'success' };
  if (t.startDay > today) return { label: 'Scheduled', tone: 'accent' };
  return { label: 'Concluded', tone: 'ended' };
}

function officeStatus(o: BoardOfficeRow): RowStatus {
  if (o.voided) return { label: 'Voided', tone: 'neutral' };
  if (o.endDay) return { label: `Ended ${o.endDay}`, tone: 'ended' };
  return o.current
    ? { label: 'Current', tone: 'success' }
    : { label: 'Not current', tone: 'neutral' };
}

export default function BoardServicePanel() {
  const {
    data: service,
    loading,
    reload,
    busy,
    msg,
    setMsg,
    run,
  } = useAdminResource<BoardServiceDetail>(fetchBoardService, EMPTY);

  const [editing, setEditing] = useState<Editing>(null);
  const [createForm, setCreateForm] = useState(emptyCreate);
  const [rowForm, setRowForm] = useState(emptyRowForm);
  const [officeEndDay, setOfficeEndDay] = useState('');
  const rowAction =
    editing && editing.kind !== 'new' && editing.kind !== 'end-office'
      ? editing
      : null;
  const endingOfficeId =
    editing?.kind === 'end-office' ? editing.assignmentId : null;

  // Pickers. People and Lots come from the roster read the legacy admin
  // client already exposes for the certification pickers; elections supply the
  // optional provenance link a term may carry.
  const [people, setPeople] = useState<
    { partyId: string; displayName: string }[]
  >([]);
  const [lots, setLots] = useState<{ id: string; address: string }[]>([]);
  const [elections, setElections] = useState<
    { id: string; title: string; electionDate: string }[]
  >([]);

  useEffect(() => {
    // React's documented mount-fetch shape: the load runs in a function
    // declared inside the effect and guarded by `cancelled`, which the cleanup
    // flips so a late response can't write state.
    let cancelled = false;
    async function loadPickers() {
      try {
        const [peopleRows, lotRows, electionRows] = await Promise.all([
          fetchRosterPeople(),
          fetchRosterLots(),
          fetchElections(),
        ]);
        if (cancelled) return;
        setPeople(peopleRows);
        setLots(lotRows);
        setElections(
          electionRows.map((e) => ({
            id: e.id,
            title: e.title,
            electionDate: e.electionDate,
          })),
        );
      } catch (err: unknown) {
        if (cancelled) return;
        const message =
          (err as { message?: string } | null)?.message ??
          'could not load the pickers.';
        setMsg('Error: ' + message);
      }
    }
    void loadPickers();
    return () => {
      cancelled = true;
    };
  }, [setMsg]);

  const newButton = useRef<HTMLButtonElement>(null);
  const editorForm = useRef<HTMLFormElement>(null);
  /** The control that opened the editor, which gets focus when it closes. */
  const opener = useRef<HTMLElement | null>(null);

  const openNew = useCallback(() => {
    setEditing({ kind: 'new' });
    setCreateForm(emptyCreate);
  }, []);
  useNewParam({ creating: editing?.kind === 'new', openNew });

  // Focus follows the editor: into its first field when it opens or changes
  // what it holds, and back to whatever opened it when it closes (New term
  // when that control is gone, as a concluded term's actions are).
  const key = editingKey(editing);
  const shownKey = useRef<string | null>(null);
  useEffect(() => {
    const was = shownKey.current;
    shownKey.current = key;
    if (key !== null && key !== was) focusFirstField(editorForm.current);
    if (key === null && was !== null) {
      const back = opener.current?.isConnected
        ? opener.current
        : newButton.current;
      back?.focus();
    }
  }, [key]);

  const today = associationDateIso();
  const termById = new Map(service.terms.map((t) => [t.id, t]));
  const lotLabel = (id: string) => lots.find((l) => l.id === id)?.address ?? id;

  function openRowAction(
    kind: RowActionKind,
    term: BoardServiceTermRow,
    from: HTMLElement,
  ) {
    opener.current = from;
    setEditing({ kind, termId: term.id });
    setRowForm({
      ...emptyRowForm,
      correctLotId: term.qualifyingLotId ?? '',
      substituteLotId: '',
    });
    setMsg('');
  }

  function openEndOffice(o: BoardOfficeRow, from: HTMLElement) {
    opener.current = from;
    setEditing({ kind: 'end-office', assignmentId: o.id });
    setOfficeEndDay('');
    setMsg('');
  }

  function close() {
    setEditing(null);
  }

  /** Close the editor after a write, unless the board has opened something
   * else in it while the write was in flight. */
  function closeAfter(done: Editing) {
    const doneKey = editingKey(done);
    setEditing((current) => (editingKey(current) === doneKey ? null : current));
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    await run(async () => {
      await createBoardTerm({
        personId: createForm.personId,
        qualifyingLotId: createForm.qualifyingLotId,
        reasonCode: createForm.reasonCode,
        startDay: createForm.startDay,
        scheduledEndDay: createForm.scheduledEndDay,
        // Omitted rather than sent empty: provenance is optional and the
        // route treats an empty string as an unknown election.
        ...(createForm.electionId ? { electionId: createForm.electionId } : {}),
      });
      closeAfter({ kind: 'new' });
      await reload();
    }, 'Term recorded.');
  }

  async function submitRowAction(e: React.FormEvent) {
    e.preventDefault();
    if (!rowAction) return;
    const { kind, termId } = rowAction;
    if (kind === 'end') {
      await run(async () => {
        await endBoardTerm({
          termId,
          reasonCode: rowForm.endReason,
          endDay: rowForm.endDay,
        });
        closeAfter(rowAction);
        await reload();
      }, 'Term ended.');
      return;
    }
    if (kind === 'cancel') {
      await run(async () => {
        await cancelBoardTerm({ termId, reasonCode: rowForm.cancelReason });
        closeAfter(rowAction);
        await reload();
      }, 'Term cancelled.');
      return;
    }
    if (kind === 'substitute') {
      await run(async () => {
        await substituteQualifyingLot({
          termId,
          qualifyingLotId: rowForm.substituteLotId,
        });
        closeAfter(rowAction);
        await reload();
      }, 'Qualifying lot substituted.');
      return;
    }
    if (kind === 'correct') {
      const term = termById.get(termId);
      // Key presence is the contract: only a field the board actually
      // changed is sent, so an untouched field is never rewritten and
      // `electionId: null` can mean "clear this".
      const patch: CorrectBoardTermPatch = {};
      if (
        rowForm.correctLotId &&
        rowForm.correctLotId !== term?.qualifyingLotId
      )
        patch.qualifyingLotId = rowForm.correctLotId;
      if (rowForm.correctElection === 'clear') patch.electionId = null;
      if (rowForm.correctElection === 'set' && rowForm.correctElectionId)
        patch.electionId = rowForm.correctElectionId;
      await run(async () => {
        await correctBoardTerm(termId, patch);
        closeAfter(rowAction);
        await reload();
      }, 'Term corrected.');
      return;
    }
    await run(async () => {
      await assignOffice({
        termId,
        office: rowForm.office,
        ...(rowForm.officeStartDay ? { startDay: rowForm.officeStartDay } : {}),
      });
      closeAfter(rowAction);
      await reload();
    }, 'Office assigned.');
  }

  function handleVoidTerm(t: BoardServiceTermRow) {
    // confirm() outside run(): the wrapper flips `busy`, and a dialog inside
    // it would hold the panel busy while the prompt sits open.
    if (
      !window.confirm(
        `Void ${t.personName}'s term? A void says the term was never a fact — end or cancel it instead if it really happened.`,
      )
    )
      return;
    void run(async () => {
      await voidBoardTerm(t.id);
      // A row action held open (for any term) closes, as it always has.
      if (rowAction) closeAfter(rowAction);
      await reload();
    }, 'Term voided.');
  }

  async function submitEndOffice(e: React.FormEvent) {
    e.preventDefault();
    if (!endingOfficeId) return;
    const assignmentId = endingOfficeId;
    const endDay = officeEndDay;
    await run(async () => {
      await endOffice({ assignmentId, ...(endDay ? { endDay } : {}) });
      closeAfter({ kind: 'end-office', assignmentId });
      await reload();
    }, 'Office ended.');
  }

  function handleVoidOffice(o: BoardOfficeRow) {
    if (
      !window.confirm(
        `Void the ${OFFICE_LABELS[o.office]} assignment for ${o.personName}? A void says it was never a fact.`,
      )
    )
      return;
    void run(async () => {
      await voidOffice(o.id);
      if (endingOfficeId === o.id)
        closeAfter({ kind: 'end-office', assignmentId: o.id });
      await reload();
    }, 'Office voided.');
  }

  const { advisories } = service;
  const expiring = advisories.expiringTermIds
    .map((id) => termById.get(id))
    .filter((t): t is BoardServiceTermRow => t !== undefined);
  const lapsed = advisories.lapsedTermIds
    .map((id) => termById.get(id))
    .filter((t): t is BoardServiceTermRow => t !== undefined);
  const hasAdvisory =
    advisories.belowMinimum ||
    advisories.aboveMaximum ||
    advisories.vacantOffices.length > 0 ||
    advisories.expiringTermIds.length > 0 ||
    advisories.lapsedTermIds.length > 0;
  const memberCount = `${advisories.currentMemberCount} current board ${
    advisories.currentMemberCount === 1 ? 'member' : 'members'
  }.`;

  const isError = msg.startsWith('Error:');
  const endingOffice = service.offices.find((o) => o.id === endingOfficeId);
  const rowActionPerson = rowAction
    ? (termById.get(rowAction.termId)?.personName ?? rowAction.termId)
    : '';

  const closeButton = (
    <button
      type="button"
      className="btn btn--secondary btn--icon"
      aria-label="Close the editor"
      onClick={close}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path
          d="m3 3 8 8M11 3l-8 8"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );

  return (
    <div className="admin-manager">
      <div className="admin-manager__head">
        <div>
          <p className="admin-page__eyebrow">Governance</p>
          <h1 className="admin-page__title">Board service</h1>
        </div>
        <button
          ref={newButton}
          type="button"
          className="btn"
          onClick={(e) => {
            // Already recording one: what was typed stays, and focus goes
            // back to it. Otherwise this button opened the editor, and takes
            // focus back when it closes.
            if (editing?.kind === 'new') {
              focusFirstField(editorForm.current);
              return;
            }
            opener.current = e.currentTarget;
            openNew();
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          New term
        </button>
      </div>
      <p className="admin-manager__note">
        Board service terms and office assignments: who serves on the board, not
        who has board admin access. A term is qualified by a lot its holder owns
        or represents; ending, cancelling, and voiding are three different
        facts, not three ways to delete one.
      </p>

      {msg && <Alert tone={isError ? 'danger' : 'success'}>{msg}</Alert>}

      {hasAdvisory ? (
        <Alert tone="warning" title={memberCount}>
          <ul className="admin-registers__list">
            {advisories.belowMinimum && (
              <li>Below the three-member minimum.</li>
            )}
            {advisories.aboveMaximum && <li>Above the five-member maximum.</li>}
            {advisories.vacantOffices.length > 0 && (
              <li>
                Vacant{' '}
                {advisories.vacantOffices.length === 1 ? 'office' : 'offices'}:{' '}
                {advisories.vacantOffices
                  .map((o) => OFFICE_LABELS[o])
                  .join(', ')}
                .
              </li>
            )}
            {expiring.map((t) => (
              <li key={`expiring-${t.id}`}>
                Expiring within thirty days: {t.personName} — scheduled end{' '}
                {t.scheduledEndDay}.
              </li>
            ))}
            {lapsed.map((t) => (
              <li key={`lapsed-${t.id}`}>
                Lapsed with no successor recorded: {t.personName} — scheduled
                end {t.scheduledEndDay}.
              </li>
            ))}
          </ul>
        </Alert>
      ) : (
        <Alert tone="info" title={memberCount}>
          No advisories.
        </Alert>
      )}

      <div className="admin-manager__body">
        <div className="admin-registers">
          <section
            className="admin-registers__section"
            aria-labelledby="board-service-terms"
          >
            <h2 id="board-service-terms" className="admin-registers__title">
              Terms
            </h2>
            <div className="admin-manager__table">
              {loading ? (
                <p className="admin-manager__empty">Loading…</p>
              ) : service.terms.length === 0 ? (
                <p className="admin-manager__empty">
                  No board terms recorded yet.
                </p>
              ) : (
                <table className="data-table data-table--stack">
                  <thead>
                    <tr>
                      <th scope="col">Person</th>
                      <th scope="col">Qualifying lot</th>
                      <th scope="col">Term</th>
                      <th scope="col">Status</th>
                      <th scope="col">Office</th>
                      <th scope="col">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {service.terms.map((t) => {
                      const held = service.offices.filter(
                        (o) => o.boardTermId === t.id && o.current,
                      );
                      const concluded = termConcluded(t);
                      return (
                        <tr
                          key={t.id}
                          aria-current={
                            rowAction?.termId === t.id ? 'true' : undefined
                          }
                        >
                          <th scope="row" className="data-table__title">
                            {t.personName}
                          </th>
                          <td>
                            <span className="data-table__label">
                              Qualifying lot
                            </span>{' '}
                            {t.qualifyingLotAddress ??
                              (t.qualifyingLotId
                                ? lotLabel(t.qualifyingLotId)
                                : 'None recorded')}
                          </td>
                          <td className="admin-manager__nowrap">
                            <span className="data-table__label">Term</span>{' '}
                            {t.startDay} → {t.scheduledEndDay}
                          </td>
                          <td className="admin-manager__nowrap">
                            <span className="data-table__label">Status</span>{' '}
                            <StatusBadge tone={termStatus(t, today).tone}>
                              {termStatus(t, today).label}
                            </StatusBadge>
                          </td>
                          <td>
                            <span className="data-table__label">Office</span>{' '}
                            {held.length === 0
                              ? '—'
                              : held
                                  .map((o) => OFFICE_LABELS[o.office])
                                  .join(', ')}
                          </td>
                          <td className="data-table__actions">
                            <div className="data-table__buttons admin-registers__buttons">
                              {!concluded && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn--small btn--secondary"
                                    aria-label={`End term for ${t.personName}`}
                                    onClick={(e) =>
                                      openRowAction('end', t, e.currentTarget)
                                    }
                                  >
                                    End term
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn--small btn--secondary"
                                    aria-label={`Cancel term for ${t.personName}`}
                                    onClick={(e) =>
                                      openRowAction(
                                        'cancel',
                                        t,
                                        e.currentTarget,
                                      )
                                    }
                                  >
                                    Cancel term
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn--small btn--secondary"
                                    aria-label={`Substitute lot for ${t.personName}`}
                                    onClick={(e) =>
                                      openRowAction(
                                        'substitute',
                                        t,
                                        e.currentTarget,
                                      )
                                    }
                                  >
                                    Substitute lot
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn--small btn--secondary"
                                    aria-label={`Correct term for ${t.personName}`}
                                    onClick={(e) =>
                                      openRowAction(
                                        'correct',
                                        t,
                                        e.currentTarget,
                                      )
                                    }
                                  >
                                    Correct term
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn--small btn--secondary"
                                    aria-label={`Assign office to ${t.personName}`}
                                    onClick={(e) =>
                                      openRowAction(
                                        'office',
                                        t,
                                        e.currentTarget,
                                      )
                                    }
                                  >
                                    Assign office
                                  </button>
                                </>
                              )}
                              {!t.voided && (
                                <button
                                  type="button"
                                  className="btn btn--small btn--quiet btn--danger-text"
                                  aria-label={`Void term for ${t.personName}`}
                                  onClick={() => handleVoidTerm(t)}
                                >
                                  Void term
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
          </section>

          <section
            className="admin-registers__section"
            aria-labelledby="board-service-offices"
          >
            <h2 id="board-service-offices" className="admin-registers__title">
              Offices
            </h2>
            {loading ? (
              <div className="admin-manager__table">
                <p className="admin-manager__empty">Loading…</p>
              </div>
            ) : service.offices.length === 0 ? (
              <div className="admin-manager__table">
                <p className="admin-manager__empty">
                  No office assignments recorded yet.
                </p>
              </div>
            ) : (
              <div className="admin-manager__table">
                <table className="data-table data-table--stack">
                  <thead>
                    <tr>
                      <th scope="col">Person</th>
                      <th scope="col">Office</th>
                      <th scope="col">Held</th>
                      <th scope="col">Status</th>
                      <th scope="col">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {service.offices.map((o) => (
                      <tr
                        key={o.id}
                        aria-current={
                          endingOfficeId === o.id ? 'true' : undefined
                        }
                      >
                        <th scope="row" className="data-table__title">
                          {o.personName}
                        </th>
                        <td>
                          <span className="data-table__label">Office</span>{' '}
                          {OFFICE_LABELS[o.office]}
                        </td>
                        <td className="admin-manager__nowrap">
                          <span className="data-table__label">Held</span>{' '}
                          {o.startDay} → {o.endDay ?? 'open'}
                        </td>
                        <td className="admin-manager__nowrap">
                          <span className="data-table__label">Status</span>{' '}
                          <StatusBadge tone={officeStatus(o).tone}>
                            {officeStatus(o).label}
                          </StatusBadge>
                        </td>
                        <td className="data-table__actions">
                          <div className="data-table__buttons">
                            {!o.voided && !o.endDay && (
                              <button
                                type="button"
                                className="btn btn--small btn--secondary"
                                aria-label={`End office: ${OFFICE_LABELS[o.office]}, ${o.personName}`}
                                onClick={(e) =>
                                  openEndOffice(o, e.currentTarget)
                                }
                              >
                                End office
                              </button>
                            )}
                            {!o.voided && (
                              <button
                                type="button"
                                className="btn btn--small btn--quiet btn--danger-text"
                                aria-label={`Void office: ${OFFICE_LABELS[o.office]}, ${o.personName}`}
                                onClick={() => handleVoidOffice(o)}
                              >
                                Void office
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {editing?.kind === 'new' && (
          <form
            ref={editorForm}
            className="admin-manager__editor"
            aria-label="Record a term"
            onSubmit={submitCreate}
          >
            <div className="admin-manager__editor-head">
              <h2 className="admin-manager__editor-title">Record a term</h2>
              {closeButton}
            </div>
            <div className="field">
              <label htmlFor="term-person">Person</label>
              <select
                id="term-person"
                value={createForm.personId}
                onChange={(e) =>
                  setCreateForm({ ...createForm, personId: e.target.value })
                }
                required
              >
                <option value="">— choose a person —</option>
                {people.map((p) => (
                  <option key={p.partyId} value={p.partyId}>
                    {p.displayName}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="term-lot">Qualifying lot</label>
              <select
                id="term-lot"
                value={createForm.qualifyingLotId}
                onChange={(e) =>
                  setCreateForm({
                    ...createForm,
                    qualifyingLotId: e.target.value,
                  })
                }
                required
              >
                <option value="">— choose a lot —</option>
                {lots.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.address}
                  </option>
                ))}
              </select>
            </div>
            <div className="admin-manager__pair">
              <div className="field">
                <label htmlFor="term-start">Start day</label>
                <input
                  id="term-start"
                  type="date"
                  value={createForm.startDay}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, startDay: e.target.value })
                  }
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="term-end">Scheduled end day</label>
                <input
                  id="term-end"
                  type="date"
                  value={createForm.scheduledEndDay}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      scheduledEndDay: e.target.value,
                    })
                  }
                  required
                />
              </div>
            </div>
            <div className="admin-manager__pair">
              <div className="field">
                <label htmlFor="term-reason">Reason</label>
                <select
                  id="term-reason"
                  value={createForm.reasonCode}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      reasonCode: e.target.value as BoardTermCreateReason,
                    })
                  }
                >
                  {CREATE_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="term-election">Election (optional)</label>
                <select
                  id="term-election"
                  value={createForm.electionId}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, electionId: e.target.value })
                  }
                >
                  <option value="">— no election —</option>
                  {elections.map((el) => (
                    <option key={el.id} value={el.id}>
                      {el.electionDate} — {el.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="admin-manager__actions">
              <button className="btn" type="submit" disabled={busy}>
                {busy ? 'Saving…' : 'Record term'}
              </button>
            </div>
          </form>
        )}

        {rowAction && (
          <form
            ref={editorForm}
            className="admin-manager__editor"
            aria-label={`${ROW_ACTION_TITLES[rowAction.kind]}: ${rowActionPerson}`}
            onSubmit={submitRowAction}
          >
            <div className="admin-manager__editor-head">
              <h2 className="admin-manager__editor-title">
                {ROW_ACTION_TITLES[rowAction.kind]}
                {' — '}
                {rowActionPerson}
              </h2>
              {closeButton}
            </div>

            {rowAction.kind === 'end' && (
              <div className="admin-manager__pair">
                <div className="field">
                  <label htmlFor="end-reason">End reason</label>
                  <select
                    id="end-reason"
                    value={rowForm.endReason}
                    onChange={(e) =>
                      setRowForm({
                        ...rowForm,
                        endReason: e.target.value as BoardTermEndReason,
                      })
                    }
                  >
                    {END_REASONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="end-day">End day</label>
                  <input
                    id="end-day"
                    type="date"
                    value={rowForm.endDay}
                    onChange={(e) =>
                      setRowForm({ ...rowForm, endDay: e.target.value })
                    }
                    required
                  />
                </div>
              </div>
            )}

            {rowAction.kind === 'cancel' && (
              <div className="field">
                <label htmlFor="cancel-reason">Cancellation reason</label>
                <select
                  id="cancel-reason"
                  value={rowForm.cancelReason}
                  onChange={(e) =>
                    setRowForm({
                      ...rowForm,
                      cancelReason: e.target.value as BoardTermCancelReason,
                    })
                  }
                >
                  {CANCEL_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {rowAction.kind === 'substitute' && (
              <div className="field">
                <label htmlFor="substitute-lot">
                  Replacement qualifying lot
                </label>
                <select
                  id="substitute-lot"
                  value={rowForm.substituteLotId}
                  onChange={(e) =>
                    setRowForm({ ...rowForm, substituteLotId: e.target.value })
                  }
                  required
                >
                  <option value="">— choose a lot —</option>
                  {lots.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.address}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {rowAction.kind === 'correct' && (
              <>
                <div className="field">
                  <label htmlFor="correct-lot">
                    Qualifying lot (correction)
                  </label>
                  <select
                    id="correct-lot"
                    value={rowForm.correctLotId}
                    onChange={(e) =>
                      setRowForm({ ...rowForm, correctLotId: e.target.value })
                    }
                  >
                    <option value="">— leave unchanged —</option>
                    {lots.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.address}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="admin-manager__pair">
                  <div className="field">
                    <label htmlFor="correct-election-mode">
                      Election provenance
                    </label>
                    <select
                      id="correct-election-mode"
                      value={rowForm.correctElection}
                      onChange={(e) =>
                        setRowForm({
                          ...rowForm,
                          correctElection: e.target.value as
                            'unchanged' | 'clear' | 'set',
                        })
                      }
                    >
                      <option value="unchanged">Leave unchanged</option>
                      <option value="clear">Clear the election link</option>
                      <option value="set">Point at an election</option>
                    </select>
                  </div>
                  {rowForm.correctElection === 'set' && (
                    <div className="field">
                      <label htmlFor="correct-election">Election</label>
                      <select
                        id="correct-election"
                        value={rowForm.correctElectionId}
                        onChange={(e) =>
                          setRowForm({
                            ...rowForm,
                            correctElectionId: e.target.value,
                          })
                        }
                        required
                      >
                        <option value="">— choose an election —</option>
                        {elections.map((el) => (
                          <option key={el.id} value={el.id}>
                            {el.electionDate} — {el.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </>
            )}

            {rowAction.kind === 'office' && (
              <div className="admin-manager__pair">
                <div className="field">
                  <label htmlFor="assign-office">Office</label>
                  <select
                    id="assign-office"
                    value={rowForm.office}
                    onChange={(e) =>
                      setRowForm({
                        ...rowForm,
                        office: e.target.value as Office,
                      })
                    }
                  >
                    {OFFICES.map((o) => (
                      <option key={o} value={o}>
                        {OFFICE_LABELS[o]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="assign-office-start">
                    Start day (optional)
                  </label>
                  <input
                    id="assign-office-start"
                    type="date"
                    value={rowForm.officeStartDay}
                    onChange={(e) =>
                      setRowForm({
                        ...rowForm,
                        officeStartDay: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
            )}

            <div className="admin-manager__actions">
              <button className="btn" type="submit" disabled={busy}>
                {busy ? 'Saving…' : 'Confirm'}
              </button>
            </div>
          </form>
        )}

        {endingOfficeId && (
          <form
            ref={editorForm}
            className="admin-manager__editor"
            aria-label={`End office assignment: ${
              endingOffice
                ? `${OFFICE_LABELS[endingOffice.office]}, ${endingOffice.personName}`
                : endingOfficeId
            }`}
            onSubmit={submitEndOffice}
          >
            <div className="admin-manager__editor-head">
              <h2 className="admin-manager__editor-title">
                End office assignment
              </h2>
              {closeButton}
            </div>
            {endingOffice && (
              <p className="admin-manager__note">
                {OFFICE_LABELS[endingOffice.office]} · {endingOffice.personName}
              </p>
            )}
            <div className="field">
              <label htmlFor="office-end-day">End day (optional)</label>
              <input
                id="office-end-day"
                type="date"
                value={officeEndDay}
                onChange={(e) => setOfficeEndDay(e.target.value)}
              />
            </div>
            <div className="admin-manager__actions">
              <button className="btn" type="submit" disabled={busy}>
                {busy ? 'Saving…' : 'Confirm end office'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
