import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchLotViolations,
  fetchLotRecordEvents,
  createLotViolation,
  transitionLotViolation,
  editLotViolation,
  fetchLots,
} from '../../lib/admin';
import { fetchSiteSettings } from '../../lib/content';
import {
  LOT_RECORD_REASON_CODES,
  LOT_VIOLATION_CATEGORIES,
  type LotRecordEventDetail,
  type LotRecordReasonCode,
  type LotViolationCategory,
  type LotViolationDetail,
  type LotViolationStatus,
  type LotSummary,
} from '../../lib/types';
// Shared with the homeowner page, so the board and the homeowner cannot word
// the same category differently.
import {
  LOT_RECORD_EVENT_LABELS as EVENT_LABELS,
  LOT_RECORD_REASON_LABELS as REASON_LABELS,
  LOT_VIOLATION_CATEGORY_LABELS as CATEGORY_LABELS,
  LOT_VIOLATION_STATUS_LABELS as STATUS_LABELS,
} from '../../lib/lot-records';
import { replaceSearchParam } from '../../lib/url-params';
import Alert from '../ui/Alert';
import StatusBadge, { type StatusTone } from '../ui/StatusBadge';
import { EditParamNotice, RECORD_NOT_FOUND } from './useEditParam';
import { useNewParam } from './useSearchParam';

/**
 * The Lot `?lot=` names (#746): jump search links a Lot here. The server
 * renders "Loading…" whatever it says, so its render and the hydrating one
 * still agree.
 */
function lotFromUrl(): string {
  if (typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get('lot') ?? '';
}

/**
 * The board's Lot Record surface (ADR 0024, #291 slice 3), in the manager
 * layout of #748 (#753): a title with "Record a violation" (`?new`), the Lot
 * filter in the toolbar, the table (stacked rows on a phone, the Lot as each
 * row's title), and the editor beside it.
 *
 * Three things shape this panel more than the CRUD does.
 *
 * **What it shows belongs to one Lot, not to the association.** Every row is
 * headed by its Lot, and the create form asks for the Lot first, because
 * recording a violation against the wrong Lot publishes it to the wrong
 * people. The filter narrows a list; it never becomes a bulk action, and it is
 * locked while a write is in flight so the list and the filter cannot disagree
 * about which Lot is on screen.
 *
 * **Status is not a field.** It moves only through the named actions, which is
 * what lets the record's history describe its lifecycle, so the row offers
 * buttons rather than a dropdown. Voiding asks first: it is the correction
 * path, it is terminal, and its reason is recorded.
 *
 * **A failed read is not an empty list.** "No violations recorded" is a claim
 * about a Lot, and making it when the truth is "we could not read" is the most
 * consequential thing this panel could get wrong. A load failure suppresses
 * both the empty state and the create form, which could not work anyway
 * without the Lot list.
 */

/** The actions each status offers, in the order a board member wants them. */
const ACTIONS: Record<
  LotViolationDetail['status'],
  { action: 'cure' | 'close' | 'reopen'; label: string }[]
> = {
  open: [
    { action: 'cure', label: 'Cured' },
    { action: 'close', label: 'Close' },
  ],
  cured: [{ action: 'close', label: 'Close' }],
  closed: [{ action: 'reopen', label: 'Reopen' }],
  voided: [],
};

/** Open waits on the board; the others are settled, one way or another. */
const TONES: Record<LotViolationStatus, StatusTone> = {
  open: 'accent',
  cured: 'success',
  closed: 'ended',
  voided: 'neutral',
};

const emptyForm = {
  lotId: '',
  category: 'other' as LotViolationCategory,
  effectiveDay: '',
  summary: '',
  internalNote: '',
};

/** The columns a row's disclosure spans. */
const COLUMNS = 6;

export default function LotViolationsManager() {
  const [rows, setRows] = useState<LotViolationDetail[]>([]);
  const [lots, setLots] = useState<LotSummary[]>([]);
  const [gateOff, setGateOff] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const [filterLotId, setFilterLotId] = useState(lotFromUrl);
  /** Whether `?lot=` named a Lot the list lacks. */
  const [lotMissing, setLotMissing] = useState(false);
  const [form, setForm] = useState(emptyForm);
  /** Whether the editor is open: to record a violation, or to correct one. */
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  /** The record being corrected, as its row named it when Correct was
   * pressed: the filter may since have moved the row off the list. */
  const [editingName, setEditingName] = useState('');

  /** Which record is being voided, and with which reason. */
  const [voidingId, setVoidingId] = useState<string | null>(null);
  const [voidReason, setVoidReason] =
    useState<LotRecordReasonCode>('entered_in_error');

  /** Which record's history is open, and what it holds. */
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [history, setHistory] = useState<LotRecordEventDetail[]>([]);

  const newButton = useRef<HTMLButtonElement>(null);
  const lotField = useRef<HTMLSelectElement>(null);
  const categoryField = useRef<HTMLSelectElement>(null);
  /** The control that opened the editor, which gets focus when it closes. */
  const opener = useRef<HTMLElement | null>(null);

  /**
   * Every read is numbered, and only the newest may write. The mount effect
   * has its own unmount flag, but a row action's reload has no effect to hang
   * a flag on — and it races the filter's reload, which is how one Lot's
   * records can land under another Lot's heading.
   */
  const latestRead = useRef(0);

  const refresh = useCallback(
    async (isStale: () => boolean = () => false) => {
      const seq = ++latestRead.current;
      const superseded = () => isStale() || seq !== latestRead.current;
      try {
        const violations = await fetchLotViolations(filterLotId || undefined);
        if (superseded()) return;
        setGateOff(!violations.enabled);
        setRows(violations.rows);
        setLoadError('');
      } catch (err: unknown) {
        if (superseded()) return;
        setLoadError(
          (err as { message?: string } | null)?.message ??
            'Could not load lot records.',
        );
      }
    },
    [filterLotId],
  );

  /**
   * The Lot list and the gate, read once. They are a separate loader from the
   * records on purpose: they do not change when the filter does, and reloading
   * them after every row action would refetch the whole property table to
   * throw it away.
   *
   * The gate is read here rather than inferred from the API's 404, so an
   * unexplained 404 — a renamed route, a client bundle ahead of its deploy —
   * cannot masquerade as "the feature is switched off" and send the board to a
   * Site Settings page where the switch is already on.
   */
  const loadContext = useCallback(async (isStale: () => boolean) => {
    const [site, properties] = await Promise.all([
      fetchSiteSettings().catch(() => null),
      fetchLots().catch(() => [] as LotSummary[]),
    ]);
    if (isStale()) return;
    if (site) setGateOff(!(site.officialMode && site.lotRecordsEnabled));
    setLots(properties);
    // A `?lot=` naming no Lot shows every Lot, and says so. An empty list
    // may be a failed read, so it proves nothing either way.
    const wanted = lotFromUrl();
    if (
      wanted &&
      properties.length > 0 &&
      !properties.some((l) => l.id === wanted)
    ) {
      setLotMissing(true);
      setFilterLotId('');
    }
  }, []);

  // The URL follows the filter, so copying or refreshing it keeps the Lot.
  useEffect(() => {
    replaceSearchParam('lot', filterLotId || null);
  }, [filterLotId]);

  useEffect(() => {
    // The documented mount-fetch shape: a memoized loader as the effect's
    // dependency, started from a function declared inside the callback, with a
    // flag the cleanup flips so a late response cannot write.
    let ignore = false;
    async function loadOnMount() {
      await loadContext(() => ignore);
    }
    void loadOnMount();
    return () => {
      ignore = true;
    };
  }, [loadContext]);

  useEffect(() => {
    // The records, reloaded whenever the filter changes. Only the first load
    // replaces the panel with "Loading…"; a filter change keeps the list and
    // its controls mounted, so focus stays where the board member put it.
    let ignore = false;
    async function loadRecords() {
      await refresh(() => ignore);
      if (!ignore) setLoading(false);
    }
    void loadRecords();
    return () => {
      ignore = true;
    };
  }, [refresh]);

  /** A write, then a reload of the records only — the Lot list has not moved. */
  async function run(action: () => Promise<void>, successMsg: string) {
    setBusy(true);
    setMsg('');
    try {
      await action();
      await refresh();
      setMsg(successMsg);
    } catch (err: unknown) {
      setMsg(
        'Error: ' +
          ((err as { message?: string } | null)?.message ?? 'action failed.'),
      );
    } finally {
      setBusy(false);
    }
  }

  const addressOf = (lotId: string) =>
    lots.find((l) => l.id === lotId)?.address ?? lotId;

  /** The row's visible identity, for accessible names on its controls. */
  const identityOf = (row: LotViolationDetail) =>
    `${addressOf(row.lotId)}: ${row.summary}`;

  // Already recording one, a draft stays: `?new` is read again whenever the
  // panel recovers from a failed read, and must not wipe what was typed.
  const creating = editorOpen && editingId === null;
  const openNew = useCallback(() => {
    if (creating) return;
    setEditingId(null);
    setForm(emptyForm);
    setEditorOpen(true);
  }, [creating]);

  function close() {
    setEditorOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  // Focus follows the editor: into its first field it can change when it
  // opens or changes record (Category when correcting, since the Lot is
  // fixed), and back to whatever opened it when it closes. A save closes it
  // while the write is still busy, and a row's Correct is disabled until it
  // is done, so focus goes back once nothing is busy.
  const editorKey = editorOpen ? (editingId ?? 'new') : null;
  const shownKey = useRef<string | null>(null);
  const focusBack = useRef(false);
  useEffect(() => {
    const was = shownKey.current;
    shownKey.current = editorKey;
    if (editorKey !== null && editorKey !== was) {
      focusBack.current = false;
      (editorKey === 'new' ? lotField : categoryField).current?.focus();
    }
    if (editorKey === null && was !== null) focusBack.current = true;
    if (focusBack.current && !busy) {
      focusBack.current = false;
      const back = opener.current?.isConnected
        ? opener.current
        : newButton.current;
      back?.focus();
    }
  }, [editorKey, busy]);

  function submitForm(e: React.FormEvent) {
    e.preventDefault();
    const summary = form.summary.trim();
    if (!form.lotId || !form.effectiveDay || !summary) {
      setMsg('Error: lot, date, and summary are all required.');
      return;
    }
    const note = form.internalNote.trim();
    if (editingId) {
      const id = editingId;
      void run(async () => {
        // No lotId and no status: `edit` owns neither, and the lot IS the
        // audience.
        await editLotViolation(id, {
          category: form.category,
          effectiveDay: form.effectiveDay,
          summary,
          internalNote: note,
        });
        close();
      }, 'Violation updated.');
      return;
    }
    void run(async () => {
      await createLotViolation({
        lotId: form.lotId,
        category: form.category,
        effectiveDay: form.effectiveDay,
        summary,
        ...(note ? { internalNote: note } : {}),
      });
      // Inside the action, after the await: a failed create keeps the lot the
      // board chose, so a retry cannot attach to a different one. A success
      // leaves the editor open and empty, for the next violation.
      setForm(emptyForm);
    }, 'Violation recorded.');
  }

  function startEdit(row: LotViolationDetail) {
    setEditingId(row.id);
    setEditingName(identityOf(row));
    setForm({
      lotId: row.lotId,
      category: row.category,
      effectiveDay: row.effectiveDay,
      summary: row.summary,
      internalNote: row.internalNote ?? '',
    });
    setEditorOpen(true);
  }

  function toggleVoid(row: LotViolationDetail) {
    const opening = voidingId !== row.id;
    // Reset the reason per record: a code chosen for one violation must never
    // ride along to the next, because it lands in that record's own history.
    setVoidReason('entered_in_error');
    setVoidingId(opening ? row.id : null);
  }

  function toggleHistory(row: LotViolationDetail) {
    if (historyId === row.id) {
      setHistoryId(null);
      return;
    }
    // Deliberately not through `run`: opening a history is a read, and it must
    // not clear the banner reporting what the last write did.
    void (async () => {
      try {
        setHistory(await fetchLotRecordEvents(row.id));
        setHistoryId(row.id);
      } catch (err: unknown) {
        setMsg(
          'Error: ' +
            ((err as { message?: string } | null)?.message ??
              'could not load the record history.'),
        );
      }
    })();
  }

  const head = (action?: React.ReactNode) => (
    <div className="admin-manager__head">
      <div>
        <p className="admin-page__eyebrow">Lots and money</p>
        <h1 className="admin-page__title">Lot records</h1>
      </div>
      {action}
    </div>
  );

  // Only the first load replaces the panel. A filter change keeps the list and
  // its controls mounted, so focus stays where the board member put it.
  if (loading)
    return (
      <div className="admin-manager">
        {head()}
        <p className="admin-manager__empty">Loading…</p>
      </div>
    );

  if (gateOff)
    return (
      <div className="admin-manager">
        {head()}
        <Alert tone="info">
          Lot records are switched off. They hold what belongs to one lot rather
          than to the association — dues balances and violations — and they need
          both <strong>Official mode</strong> and <strong>Lot records</strong>{' '}
          turned on in Site Settings before anything can be recorded or shown.
          Turn them on only once the records are loaded and checked: a homeowner
          reading their own record is the point, and a wrong one is worse than
          none.
        </Alert>
      </div>
    );

  const banner = loadError ? `Error: ${loadError}` : msg;

  return (
    <div className="admin-manager">
      {head(
        loadError ? null : (
          <button
            ref={newButton}
            type="button"
            className="btn"
            // Locked during a write, as the editor is: a save that lands
            // closes or clears the editor, and would take a form opened
            // meanwhile with it.
            disabled={busy}
            onClick={(e) => {
              // Already recording one: what was typed stays, and focus goes
              // back to it. Otherwise this button opened the editor, and
              // takes focus back when it closes.
              if (creating) {
                lotField.current?.focus();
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
            Record a violation
          </button>
        ),
      )}
      <p className="admin-money__lead">
        Violations recorded against one lot. Everyone who holds that lot sees
        them — co-owners and an organization&rsquo;s representatives alike —
        from the day their ownership began. Board notes stay here and are never
        shown to a homeowner.
      </p>

      {/* `?new` is read once the panel can record anything: after the first
          read, and never while it failed. */}
      {!loadError && (
        <NewParam
          creating={editorOpen && editingId === null}
          openNew={openNew}
        />
      )}
      {banner && (
        <Alert tone={banner.startsWith('Error:') ? 'danger' : 'success'}>
          {banner}
        </Alert>
      )}
      <EditParamNotice notice={lotMissing ? RECORD_NOT_FOUND : ''} />

      <div className="admin-manager__toolbar">
        <div className="field admin-money__filter">
          <label htmlFor="violation-filter">Show violations for</label>
          <select
            id="violation-filter"
            value={filterLotId}
            // Locked during a write: the list is reloaded when the write
            // returns, and a filter changed mid-flight would label those rows
            // with the wrong lot.
            disabled={busy}
            onChange={(e) => {
              setLotMissing(false);
              setFilterLotId(e.target.value);
            }}
          >
            <option value="">Every lot</option>
            {lots.map((lot) => (
              <option key={lot.id} value={lot.id}>
                {lot.address}
              </option>
            ))}
          </select>
        </div>
        {!loadError && (
          <p className="admin-manager__count">
            {rows.length === 1 ? '1 violation' : `${rows.length} violations`}
          </p>
        )}
      </div>

      <div className="admin-manager__body">
        <div className="admin-manager__table">
          {loadError ? (
            <p className="admin-manager__empty">
              The records could not be read, so nothing is shown and nothing can
              be recorded. This is not the same as a lot having no violations.
            </p>
          ) : rows.length === 0 ? (
            <p className="admin-manager__empty">No violations recorded.</p>
          ) : (
            <table className="data-table data-table--stack">
              <thead>
                <tr>
                  <th scope="col">Lot</th>
                  <th scope="col">Summary</th>
                  <th scope="col">Category</th>
                  <th scope="col">Observed</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <ViolationRows
                    key={row.id}
                    row={row}
                    address={addressOf(row.lotId)}
                    identity={identityOf(row)}
                    busy={busy}
                    editing={editingId === row.id}
                    voiding={voidingId === row.id}
                    historyOpen={historyId === row.id}
                    history={history}
                    voidReason={voidReason}
                    onVoidReason={setVoidReason}
                    onTransition={(action, label) =>
                      void run(
                        () => transitionLotViolation(action, row.id),
                        `Violation marked ${label.toLowerCase()}.`,
                      )
                    }
                    onCorrect={(opened) => {
                      opener.current = opened;
                      startEdit(row);
                    }}
                    onToggleVoid={() => toggleVoid(row)}
                    onConfirmVoid={() =>
                      void run(async () => {
                        await transitionLotViolation(
                          'void',
                          row.id,
                          voidReason,
                        );
                        setVoidingId(null);
                      }, 'Violation voided.')
                    }
                    onToggleHistory={() => toggleHistory(row)}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>

        {editorOpen && !loadError && (
          <form
            className="admin-manager__editor"
            aria-label={
              editingId
                ? `Correct violation: ${editingName}`
                : 'Record a violation'
            }
            onSubmit={submitForm}
          >
            <div className="admin-manager__editor-head">
              <h2 className="admin-manager__editor-title">
                {editingId ? 'Correct this violation' : 'Record a violation'}
              </h2>
              <button
                type="button"
                className="btn btn--secondary btn--icon"
                aria-label="Close the editor"
                disabled={busy}
                onClick={close}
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
            <div className="admin-manager__pair">
              <div className="field">
                <label htmlFor="violation-lot">Lot</label>
                <select
                  ref={lotField}
                  id="violation-lot"
                  value={form.lotId}
                  // The lot is the audience, so it is fixed once a record
                  // exists; the server refuses to move it either.
                  disabled={editingId !== null || busy}
                  onChange={(e) => setForm({ ...form, lotId: e.target.value })}
                >
                  <option value="">— choose a lot —</option>
                  {lots.map((lot) => (
                    <option key={lot.id} value={lot.id}>
                      {lot.address}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="violation-category">Category</label>
                <select
                  ref={categoryField}
                  id="violation-category"
                  value={form.category}
                  disabled={busy}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      category: e.target.value as LotViolationCategory,
                    })
                  }
                >
                  {LOT_VIOLATION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="violation-day">Date observed</label>
              <input
                id="violation-day"
                type="date"
                value={form.effectiveDay}
                disabled={busy}
                onChange={(e) =>
                  setForm({ ...form, effectiveDay: e.target.value })
                }
              />
            </div>
            <div className="field">
              <label htmlFor="violation-summary">
                Summary{' '}
                <span className="admin-manager__label-hint">
                  (the homeowner sees this)
                </span>
              </label>
              <input
                id="violation-summary"
                type="text"
                value={form.summary}
                disabled={busy}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="violation-note">
                Board note{' '}
                <span className="admin-manager__label-hint">
                  (never shown to the homeowner)
                </span>
              </label>
              <textarea
                id="violation-note"
                value={form.internalNote}
                rows={2}
                disabled={busy}
                onChange={(e) =>
                  setForm({ ...form, internalNote: e.target.value })
                }
              />
            </div>
            <div className="admin-manager__actions">
              <button
                type="button"
                className="btn btn--secondary"
                disabled={busy}
                onClick={close}
              >
                Cancel
              </button>
              <button className="btn" type="submit" disabled={busy}>
                {busy
                  ? 'Saving…'
                  : editingId
                    ? 'Save correction'
                    : 'Record violation'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/**
 * `?new` (#748's `useNewParam`), mounted only once the panel can record:
 * the hook reads the URL when it mounts, and this panel's first read decides
 * whether there is anything to open.
 */
function NewParam(props: { creating: boolean; openNew: () => void }) {
  useNewParam(props);
  return null;
}

/**
 * One violation's row, and under it, when open, its void form or its
 * history: a row of its own spanning the table, so on a phone it reads as the
 * foot of the row's card.
 */
function ViolationRows({
  row,
  address,
  identity,
  busy,
  editing,
  voiding,
  historyOpen,
  history,
  voidReason,
  onVoidReason,
  onTransition,
  onCorrect,
  onToggleVoid,
  onConfirmVoid,
  onToggleHistory,
}: {
  row: LotViolationDetail;
  address: string;
  identity: string;
  busy: boolean;
  editing: boolean;
  voiding: boolean;
  historyOpen: boolean;
  history: LotRecordEventDetail[];
  voidReason: LotRecordReasonCode;
  onVoidReason: (code: LotRecordReasonCode) => void;
  onTransition: (action: 'cure' | 'close' | 'reopen', label: string) => void;
  onCorrect: (opener: HTMLElement) => void;
  onToggleVoid: () => void;
  onConfirmVoid: () => void;
  onToggleHistory: () => void;
}) {
  return (
    <>
      <tr aria-current={editing ? 'true' : undefined}>
        <th scope="row" className="data-table__title">
          {address}
        </th>
        <td>
          <span className="data-table__label">Summary</span>{' '}
          <span className="admin-money__cell">
            <span>{row.summary}</span>
            {row.internalNote && (
              <span className="admin-money__board-note">
                <strong>Board only</strong> — never shown to the homeowner:{' '}
                {row.internalNote}
              </span>
            )}
          </span>
        </td>
        <td>
          <span className="data-table__label">Category</span>{' '}
          {CATEGORY_LABELS[row.category]}
        </td>
        <td className="admin-manager__nowrap">
          <span className="data-table__label">Observed</span> {row.effectiveDay}
        </td>
        <td className="admin-manager__nowrap">
          <span className="data-table__label">Status</span>{' '}
          <StatusBadge tone={TONES[row.status]}>
            {STATUS_LABELS[row.status]}
          </StatusBadge>
        </td>
        <td className="data-table__actions admin-money__actions">
          <div className="data-table__buttons admin-money__buttons">
            {ACTIONS[row.status].map(({ action, label }) => (
              <button
                key={action}
                type="button"
                className="btn btn--small btn--secondary"
                disabled={busy}
                aria-label={`${label} violation: ${identity}`}
                onClick={() => onTransition(action, label)}
              >
                {label}
              </button>
            ))}
            {row.status !== 'voided' && (
              <>
                <button
                  type="button"
                  className="btn btn--small btn--secondary"
                  disabled={busy}
                  aria-label={`Correct violation: ${identity}`}
                  onClick={(e) => onCorrect(e.currentTarget)}
                >
                  Correct
                </button>
                <button
                  type="button"
                  className="btn btn--small btn--quiet btn--danger-text"
                  disabled={busy}
                  aria-expanded={voiding}
                  aria-label={`Void violation: ${identity}`}
                  onClick={onToggleVoid}
                >
                  Void
                </button>
              </>
            )}
            <button
              type="button"
              className="btn btn--small btn--quiet"
              disabled={busy}
              aria-expanded={historyOpen}
              aria-label={`History of violation: ${identity}`}
              onClick={onToggleHistory}
            >
              History
            </button>
          </div>
        </td>
      </tr>

      {voiding && (
        <tr className="admin-money__disclosure-row">
          <td colSpan={COLUMNS} className="admin-money__disclosure">
            <div className="admin-money__disclosure-body">
              <p>
                Voiding keeps the record here and removes it from the
                lot&rsquo;s own view. It cannot be undone, and a voided record
                cannot be corrected — record a new violation instead.
              </p>
              <div className="field">
                <label htmlFor={`void-reason-${row.id}`}>Reason</label>
                <select
                  id={`void-reason-${row.id}`}
                  value={voidReason}
                  disabled={busy}
                  onChange={(e) =>
                    onVoidReason(e.target.value as LotRecordReasonCode)
                  }
                >
                  {LOT_RECORD_REASON_CODES.map((code) => (
                    <option key={code} value={code}>
                      {REASON_LABELS[code]}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className="btn btn--small btn--secondary btn--danger-text"
                disabled={busy}
                aria-label={`Confirm voiding violation: ${identity}`}
                onClick={onConfirmVoid}
              >
                Void this violation
              </button>
            </div>
          </td>
        </tr>
      )}

      {historyOpen && (
        <tr className="admin-money__disclosure-row">
          <td colSpan={COLUMNS} className="admin-money__disclosure">
            <ol className="admin-money__events">
              {history.map((event) => (
                <li key={event.id}>
                  {EVENT_LABELS[event.action]}
                  {event.reasonCode
                    ? ` — ${REASON_LABELS[event.reasonCode]}`
                    : ''}{' '}
                  — {new Date(event.recordedAt).toLocaleString()} — by{' '}
                  {event.actingAccountId}
                </li>
              ))}
            </ol>
          </td>
        </tr>
      )}
    </>
  );
}
