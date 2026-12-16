import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchDuesLedger,
  fetchDuesEntryEvents,
  postDuesCharge,
  postDuesPayment,
  postDuesAdjustment,
  reverseDuesEntry,
  postBulkAssessment,
  newOperationKey,
  fetchLots,
} from '../../lib/admin';
import { fetchSiteSettings } from '../../lib/content';
import {
  DUES_CHARGE_CATEGORY_LABELS,
  DUES_LEDGER_KIND_LABELS,
  DUES_PAYMENT_METHOD_LABELS,
} from '../../lib/lot-records';
import { associationDateIso } from '../../lib/format';
import {
  parseDollarsToCents,
  formatCents,
  describeBalance,
} from '../../lib/money';
import {
  DUES_CHARGE_CATEGORIES,
  DUES_PAYMENT_METHODS,
  type AdminDuesEntryDetail,
  type DuesChargeCategory,
  type DuesPaymentMethod,
  type LotRecordEventDetail,
  type LotSummary,
} from '../../lib/types';
import Alert from '../ui/Alert';
import { useNewParam } from './useSearchParam';

/**
 * The board's dues ledger (ADR 0025, #295 slice 3), in the manager layout of
 * #748 (#753): a title with "Post an entry" (`?new`) and the bulk assessment,
 * the Lot filter and the balance in the toolbar, the table (stacked rows on a
 * phone, the description as each row's title), and the editor beside it.
 *
 * What shapes this panel is that the ledger cannot be edited. Every other
 * admin surface here has an Edit button; this one has "Reverse", which appends
 * the opposite entry and leaves both visible. So the panel has to make the
 * consequences legible BEFORE the click rather than offer an undo after it,
 * and it has to show a running balance, because a list of entries without one
 * is not something a board member can check against anything.
 *
 * Amounts are typed in dollars and sent in whole cents. That conversion lives
 * in `src/lib/money.ts` and is exact by construction, never
 * `parseFloat(x) * 100`.
 *
 * Every write carries an operation key, taken once per form instance and
 * refreshed after a success: a double click sends the same key and posts
 * nothing twice, while a genuine second entry gets a new one.
 */

// The words themselves live in `src/lib/lot-records.ts`, so this panel and the
// homeowner's page at /lot-records cannot word the same entry differently.
const CATEGORY_LABELS = DUES_CHARGE_CATEGORY_LABELS;
const METHOD_LABELS = DUES_PAYMENT_METHOD_LABELS;
const KIND_LABELS = DUES_LEDGER_KIND_LABELS;

/** The methods a board member may record by hand. */
const OFFLINE_METHODS = DUES_PAYMENT_METHODS.filter(
  (m): m is Exclude<DuesPaymentMethod, 'online'> => m !== 'online',
);

type EntryForm = {
  kind: 'charge' | 'payment' | 'adjustment';
  lotId: string;
  category: DuesChargeCategory;
  method: Exclude<DuesPaymentMethod, 'online'>;
  amount: string;
  effectiveDay: string;
  description: string;
  reference: string;
};

const emptyEntry: EntryForm = {
  kind: 'charge',
  lotId: '',
  category: 'assessment',
  method: 'check',
  amount: '',
  effectiveDay: '',
  description: '',
  reference: '',
};

const emptyBulk = {
  category: 'assessment' as DuesChargeCategory,
  amount: '',
  effectiveDay: '',
  description: '',
};

export default function DuesLedgerManager() {
  const [rows, setRows] = useState<AdminDuesEntryDetail[]>([]);
  const [lots, setLots] = useState<LotSummary[]>([]);
  const [gateOff, setGateOff] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const [filterLotId, setFilterLotId] = useState('');
  const [entry, setEntry] = useState<EntryForm>(emptyEntry);
  const [bulk, setBulk] = useState(emptyBulk);
  /** Which form the editor beside the table holds, if any. */
  const [editor, setEditor] = useState<'entry' | 'bulk' | null>(null);
  const showBulk = editor === 'bulk';

  const entryButton = useRef<HTMLButtonElement>(null);
  const kindField = useRef<HTMLSelectElement>(null);
  const bulkCategoryField = useRef<HTMLSelectElement>(null);
  /** The control that opened the editor, which gets focus when it closes. */
  const opener = useRef<HTMLElement | null>(null);

  const [reversingId, setReversingId] = useState<string | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  const [historyId, setHistoryId] = useState<string | null>(null);
  const [history, setHistory] = useState<LotRecordEventDetail[]>([]);

  /**
   * One key per form instance. Taken in a ref rather than state so a re-render
   * cannot mint a new one mid-submission — which would turn a retry into a
   * second entry, the exact thing the key exists to prevent.
   */
  const entryKey = useRef(newOperationKey());
  const bulkKey = useRef(newOperationKey());
  const reverseKey = useRef(newOperationKey());

  /** Only the newest read may write; a row action's reload races the filter. */
  const latestRead = useRef(0);

  /**
   * Whether the site settings have answered, and what they said.
   *
   * Two sources could set the gate — the settings, and the ledger read's 404 —
   * and they race. The settings are the authority: they are what the switch
   * actually is. The 404 is only a fallback for when the settings could not be
   * read at all, which is the case the mapping exists for.
   */
  const settingsAnswered = useRef(false);

  const refresh = useCallback(
    async (isStale: () => boolean = () => false) => {
      const seq = ++latestRead.current;
      const superseded = () => isStale() || seq !== latestRead.current;
      try {
        const ledger = await fetchDuesLedger(filterLotId || undefined);
        if (superseded()) return;
        if (!ledger.enabled && !settingsAnswered.current) setGateOff(true);
        setRows(ledger.rows);
        setLoadError('');
      } catch (err: unknown) {
        if (superseded()) return;
        setLoadError(
          (err as { message?: string } | null)?.message ??
            'Could not load the ledger.',
        );
      }
    },
    [filterLotId],
  );

  const loadContext = useCallback(async (isStale: () => boolean) => {
    const [site, properties] = await Promise.all([
      fetchSiteSettings().catch(() => null),
      fetchLots().catch(() => [] as LotSummary[]),
    ]);
    if (isStale()) return;
    if (site) {
      settingsAnswered.current = true;
      setGateOff(!(site.officialMode && site.lotRecordsEnabled));
    }
    setLots(properties);
  }, []);

  useEffect(() => {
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
    let ignore = false;
    async function loadLedger() {
      await refresh(() => ignore);
      if (!ignore) setLoading(false);
    }
    void loadLedger();
    return () => {
      ignore = true;
    };
  }, [refresh]);

  async function run(action: () => Promise<void>, successMsg: string) {
    setBusy(true);
    setMsg('');
    try {
      await action();
      await refresh();
      // An empty `successMsg` means the action set its own — the bulk post
      // reports how many lots it reached, which is the whole answer — so it
      // must not be overwritten with nothing here.
      if (successMsg) setMsg(successMsg);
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

  /** What a row control's accessible name says it acts on. */
  const identityOf = (row: AdminDuesEntryDetail) =>
    // The description is included because without it two $25 late fees on one
    // lot on one day — routine — give both rows' controls the same accessible
    // name, which is the ambiguity the rule exists to prevent.
    `${addressOf(row.lotId)}, ${row.effectiveDay}, ${formatCents(row.amountCents)}, ${row.description}`;

  /**
   * The balance of whatever is on screen. When the list is filtered to one
   * lot this is that lot's balance; unfiltered it is the association's total,
   * which is labelled as such rather than left to be mistaken for one home's.
   */
  const shownBalance = rows.reduce((sum, r) => sum + r.amountCents, 0);

  function submitEntry(e: React.FormEvent) {
    e.preventDefault();
    const amount = parseDollarsToCents(entry.amount);
    if (!amount.ok) {
      setMsg(`Error: ${amount.error}`);
      return;
    }
    if (!entry.lotId || !entry.effectiveDay || !entry.description.trim()) {
      setMsg('Error: lot, date, and description are all required.');
      return;
    }
    if (entry.kind !== 'adjustment' && amount.cents < 0) {
      setMsg(
        `Error: enter a ${entry.kind} as a positive amount — a credit is an adjustment.`,
      );
      return;
    }

    const common = {
      lotId: entry.lotId,
      amountCents: amount.cents,
      effectiveDay: entry.effectiveDay,
      description: entry.description.trim(),
      ...(entry.reference.trim() ? { reference: entry.reference.trim() } : {}),
      operationKey: entryKey.current,
    };

    void run(async () => {
      if (entry.kind === 'charge')
        await postDuesCharge({ ...common, category: entry.category });
      else if (entry.kind === 'payment')
        await postDuesPayment({ ...common, method: entry.method });
      else await postDuesAdjustment(common);
      // A fresh key only after the post succeeded: a failed attempt must be
      // retryable under the SAME key, or the retry becomes a second entry.
      entryKey.current = newOperationKey();
      setEntry({ ...emptyEntry, lotId: entry.lotId });
    }, 'Entry posted.');
  }

  function submitBulk(e: React.FormEvent) {
    e.preventDefault();
    const amount = parseDollarsToCents(bulk.amount);
    if (!amount.ok) {
      setMsg(`Error: ${amount.error}`);
      return;
    }
    if (!bulk.effectiveDay || !bulk.description.trim()) {
      setMsg('Error: date and description are both required.');
      return;
    }
    void run(async () => {
      const { posted } = await postBulkAssessment({
        category: bulk.category,
        amountCents: amount.cents,
        effectiveDay: bulk.effectiveDay,
        description: bulk.description.trim(),
        operationKey: bulkKey.current,
      });
      bulkKey.current = newOperationKey();
      setBulk(emptyBulk);
      setEditor(null);
      setMsg(`Assessment posted to ${posted} lot${posted === 1 ? '' : 's'}.`);
    }, '');
  }

  /**
   * The entry form. Its operation key is the form's, not the opening's: it
   * changes only after a post succeeds, so a retry after a failure, even
   * after closing and reopening the editor, is still the same submission.
   */
  const openEntry = useCallback(() => setEditor('entry'), []);

  /** The bulk form: a new intent each time it opens, so a fresh key. */
  function toggleBulk() {
    if (!showBulk) bulkKey.current = newOperationKey();
    setEditor(showBulk ? null : 'bulk');
  }

  // Focus follows the editor: into its first field when it opens or changes
  // form, and back to whatever opened it when it closes. The bulk post closes
  // it while the write is still busy, and the bulk button is disabled until
  // it is done, so focus goes back once nothing is busy.
  const shownEditor = useRef<typeof editor>(null);
  const focusBack = useRef(false);
  useEffect(() => {
    const was = shownEditor.current;
    shownEditor.current = editor;
    if (editor !== null && editor !== was) {
      focusBack.current = false;
      (editor === 'entry' ? kindField : bulkCategoryField).current?.focus();
    }
    if (editor === null && was !== null) focusBack.current = true;
    if (focusBack.current && !busy) {
      focusBack.current = false;
      const back = opener.current?.isConnected
        ? opener.current
        : entryButton.current;
      back?.focus();
    }
  }, [editor, busy]);

  function toggleHistory(row: AdminDuesEntryDetail) {
    if (historyId === row.id) {
      setHistoryId(null);
      return;
    }
    void (async () => {
      try {
        setHistory(await fetchDuesEntryEvents(row.id));
        setHistoryId(row.id);
      } catch (err: unknown) {
        setMsg(
          'Error: ' +
            ((err as { message?: string } | null)?.message ??
              'could not load the entry history.'),
        );
      }
    })();
  }

  const head = (actions?: React.ReactNode) => (
    <div className="admin-manager__head">
      <div>
        <p className="admin-page__eyebrow">Lots and money</p>
        <h1 className="admin-page__title">Dues ledger</h1>
      </div>
      {actions}
    </div>
  );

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
          The dues ledger is switched off. It records what each lot owes and has
          paid, and it needs both <strong>Official mode</strong> and{' '}
          <strong>Lot records</strong> turned on in Site Settings. Turn them on
          only once the balances are loaded and checked — a homeowner reading
          their own balance is the point, and a wrong one is worse than none.
        </Alert>
      </div>
    );

  const banner = loadError ? `Error: ${loadError}` : msg;

  return (
    <div className="admin-manager">
      {head(
        loadError ? null : (
          <div className="admin-manager__actions">
            <button
              type="button"
              className="btn btn--secondary"
              disabled={busy}
              aria-expanded={showBulk}
              onClick={(e) => {
                if (!showBulk) opener.current = e.currentTarget;
                toggleBulk();
              }}
            >
              Post an assessment to every lot
            </button>
            <button
              ref={entryButton}
              type="button"
              className="btn"
              // Locked during a write, as the bulk button is: a bulk post
              // that lands closes the editor, and would take a form opened
              // meanwhile with it.
              disabled={busy}
              onClick={(e) => {
                // Already open: what was typed stays, and focus goes back to
                // it. Otherwise this button opened the editor, and takes
                // focus back when it closes.
                if (editor === 'entry') {
                  kindField.current?.focus();
                  return;
                }
                opener.current = e.currentTarget;
                openEntry();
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
              Post an entry
            </button>
          </div>
        ),
      )}
      <p className="admin-money__lead">
        What each lot owes and has paid. Entries are never edited or deleted — a
        mistake is corrected by reversing it, which leaves both the original and
        the correction on the record.
      </p>

      {/* `?new` opens the entry form, read once the ledger can take one:
          after the first read, and never while it failed. */}
      {!loadError && (
        <NewParam creating={editor === 'entry'} openNew={openEntry} />
      )}
      {banner && (
        <Alert tone={banner.startsWith('Error:') ? 'danger' : 'success'}>
          {banner}
        </Alert>
      )}

      <div className="admin-manager__toolbar">
        <div className="field admin-money__filter">
          <label htmlFor="ledger-filter">Show entries for</label>
          <select
            id="ledger-filter"
            value={filterLotId}
            disabled={busy}
            onChange={(e) => setFilterLotId(e.target.value)}
          >
            <option value="">Every lot</option>
            {lots.map((lot) => (
              <option key={lot.id} value={lot.id}>
                {lot.address}
              </option>
            ))}
          </select>
        </div>
        {!loadError && rows.length > 0 && (
          <p className="admin-money__balance">
            {filterLotId
              ? `${addressOf(filterLotId)}: ${describeBalance(shownBalance)}`
              : `All lots together: ${describeBalance(shownBalance)}`}
          </p>
        )}
        {!loadError && (
          <p className="admin-manager__count">
            {rows.length === 1 ? '1 entry' : `${rows.length} entries`}
          </p>
        )}
      </div>

      <div className="admin-manager__body">
        <div className="admin-manager__table">
          {loadError ? (
            <p className="admin-manager__empty">
              The ledger could not be read, so nothing is shown and nothing can
              be posted. This is not the same as a lot owing nothing.
            </p>
          ) : rows.length === 0 ? (
            <p className="admin-manager__empty">No entries yet.</p>
          ) : (
            <table className="data-table data-table--stack">
              <thead>
                <tr>
                  <th scope="col">Description</th>
                  <th scope="col">Lot</th>
                  <th scope="col">Date</th>
                  <th scope="col" className="data-table__number">
                    Amount
                  </th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <EntryRows
                    key={row.id}
                    row={row}
                    address={addressOf(row.lotId)}
                    identity={identityOf(row)}
                    busy={busy}
                    reversing={reversingId === row.id}
                    reverseReason={reverseReason}
                    onReverseReason={setReverseReason}
                    historyOpen={historyId === row.id}
                    history={history}
                    onToggleReverse={() => {
                      setReverseReason('');
                      // A fresh key each time a reversal form OPENS, so a
                      // key identifies one intended entry. Shared across
                      // rows, a key left over from a failed reversal of one
                      // row would be sent for a different row's — refused as
                      // a reused key, which is safe but unexplainable. It
                      // stays stable while the form is open, so a retry after
                      // a failure is still a retry.
                      if (reversingId !== row.id)
                        reverseKey.current = newOperationKey();
                      setReversingId(reversingId === row.id ? null : row.id);
                    }}
                    onConfirmReverse={() => {
                      if (!reverseReason.trim()) {
                        setMsg(
                          'Error: say why, in a line the homeowner will read.',
                        );
                        return;
                      }
                      void run(async () => {
                        await reverseDuesEntry({
                          entryId: row.id,
                          // The ASSOCIATION's day. `toISOString()` is UTC,
                          // so a board member in New York clicking at 8pm
                          // would date the correction tomorrow — and the
                          // ledger is ordered by this column.
                          effectiveDay: associationDateIso(),
                          description: reverseReason.trim(),
                          operationKey: reverseKey.current,
                        });
                        reverseKey.current = newOperationKey();
                        setReversingId(null);
                        setReverseReason('');
                      }, 'Entry reversed.');
                    }}
                    onToggleHistory={() => toggleHistory(row)}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>

        {editor === 'entry' && !loadError && (
          <form
            className="admin-manager__editor"
            aria-label="Post an entry"
            onSubmit={submitEntry}
          >
            <EditorHead
              title="Post an entry"
              busy={busy}
              onClose={() => setEditor(null)}
            />
            <div className="admin-manager__pair">
              <div className="field">
                <label htmlFor="entry-kind">Kind</label>
                <select
                  ref={kindField}
                  id="entry-kind"
                  value={entry.kind}
                  disabled={busy}
                  onChange={(e) =>
                    setEntry({
                      ...entry,
                      kind: e.target.value as EntryForm['kind'],
                    })
                  }
                >
                  <option value="charge">Charge — the lot owes this</option>
                  <option value="payment">Payment — the lot paid this</option>
                  <option value="adjustment">
                    Adjustment — a waiver or correction
                  </option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="entry-lot">Lot</label>
                <select
                  id="entry-lot"
                  value={entry.lotId}
                  disabled={busy}
                  onChange={(e) =>
                    setEntry({ ...entry, lotId: e.target.value })
                  }
                >
                  <option value="">— choose a lot —</option>
                  {lots.map((lot) => (
                    <option key={lot.id} value={lot.id}>
                      {lot.address}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="admin-manager__pair">
              {entry.kind === 'charge' && (
                <div className="field">
                  <label htmlFor="entry-category">Category</label>
                  <select
                    id="entry-category"
                    value={entry.category}
                    disabled={busy}
                    onChange={(e) =>
                      setEntry({
                        ...entry,
                        category: e.target.value as DuesChargeCategory,
                      })
                    }
                  >
                    {DUES_CHARGE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {entry.kind === 'payment' && (
                <div className="field">
                  <label htmlFor="entry-method">How it was paid</label>
                  <select
                    id="entry-method"
                    value={entry.method}
                    disabled={busy}
                    onChange={(e) =>
                      setEntry({
                        ...entry,
                        method: e.target.value as EntryForm['method'],
                      })
                    }
                  >
                    {OFFLINE_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {METHOD_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="field">
                <label htmlFor="entry-amount">
                  Amount
                  {entry.kind === 'adjustment' && (
                    <span className="admin-manager__label-hint">
                      {' '}
                      (a minus sign credits the lot)
                    </span>
                  )}
                </label>
                <input
                  id="entry-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="450.00"
                  value={entry.amount}
                  disabled={busy}
                  onChange={(e) =>
                    setEntry({ ...entry, amount: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="entry-day">Date</label>
              <input
                id="entry-day"
                type="date"
                value={entry.effectiveDay}
                disabled={busy}
                onChange={(e) =>
                  setEntry({ ...entry, effectiveDay: e.target.value })
                }
              />
            </div>
            <div className="field">
              <label htmlFor="entry-description">
                Description{' '}
                <span className="admin-manager__label-hint">
                  (the homeowner sees this)
                </span>
              </label>
              <input
                id="entry-description"
                type="text"
                value={entry.description}
                disabled={busy}
                onChange={(e) =>
                  setEntry({ ...entry, description: e.target.value })
                }
              />
            </div>
            <div className="field">
              <label htmlFor="entry-reference">
                Board reference{' '}
                <span className="admin-manager__label-hint">
                  (never shown to the homeowner) — a check number, say
                </span>
              </label>
              <input
                id="entry-reference"
                type="text"
                value={entry.reference}
                disabled={busy}
                onChange={(e) =>
                  setEntry({ ...entry, reference: e.target.value })
                }
              />
            </div>

            <div className="admin-manager__actions">
              <button
                type="button"
                className="btn btn--secondary"
                disabled={busy}
                onClick={() => setEditor(null)}
              >
                Cancel
              </button>
              <button className="btn" type="submit" disabled={busy}>
                {busy ? 'Posting…' : 'Post entry'}
              </button>
            </div>
          </form>
        )}

        {showBulk && !loadError && (
          <form
            className="admin-manager__editor"
            aria-label="Assessment for every active lot"
            onSubmit={submitBulk}
          >
            <EditorHead
              title="Assessment for every active lot"
              busy={busy}
              onClose={() => setEditor(null)}
            />
            <p className="admin-manager__note">
              This posts one charge to every lot that has not been retired.
              Re-running it is safe: a lot that already has this assessment is
              left alone, and a lot added since will receive it.
            </p>
            <div className="admin-manager__pair">
              <div className="field">
                <label htmlFor="bulk-category">Category</label>
                <select
                  ref={bulkCategoryField}
                  id="bulk-category"
                  value={bulk.category}
                  disabled={busy}
                  onChange={(e) =>
                    setBulk({
                      ...bulk,
                      category: e.target.value as DuesChargeCategory,
                    })
                  }
                >
                  {DUES_CHARGE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="bulk-amount">Amount per lot</label>
                <input
                  id="bulk-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="450.00"
                  value={bulk.amount}
                  disabled={busy}
                  onChange={(e) => setBulk({ ...bulk, amount: e.target.value })}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="bulk-day">Date</label>
              <input
                id="bulk-day"
                type="date"
                value={bulk.effectiveDay}
                disabled={busy}
                onChange={(e) =>
                  setBulk({ ...bulk, effectiveDay: e.target.value })
                }
              />
            </div>
            <div className="field">
              <label htmlFor="bulk-description">
                Description{' '}
                <span className="admin-manager__label-hint">
                  (every homeowner sees this)
                </span>
              </label>
              <input
                id="bulk-description"
                type="text"
                value={bulk.description}
                disabled={busy}
                onChange={(e) =>
                  setBulk({ ...bulk, description: e.target.value })
                }
              />
            </div>
            <div className="admin-manager__actions">
              <button
                type="button"
                className="btn btn--secondary"
                disabled={busy}
                onClick={() => setEditor(null)}
              >
                Cancel
              </button>
              <button className="btn" type="submit" disabled={busy}>
                {busy ? 'Posting…' : 'Post to every active lot'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/**
 * `?new` (#748's `useNewParam`), mounted only once the ledger can take an
 * entry: the hook reads the URL when it mounts, and this panel's first read
 * decides whether there is anything to open.
 */
function NewParam(props: { creating: boolean; openNew: () => void }) {
  useNewParam(props);
  return null;
}

/** The editor's title and its close button, locked like Cancel while a
 * write is in flight. */
function EditorHead({
  title,
  busy,
  onClose,
}: {
  title: string;
  busy: boolean;
  onClose: () => void;
}) {
  return (
    <div className="admin-manager__editor-head">
      <h2 className="admin-manager__editor-title">{title}</h2>
      <button
        type="button"
        className="btn btn--secondary btn--icon"
        aria-label="Close the editor"
        disabled={busy}
        onClick={onClose}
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
    </div>
  );
}

/** The columns a row's disclosure spans. */
const COLUMNS = 5;

/**
 * One entry's row, and under it, when open, its reversal form or its
 * history: a row of its own spanning the table, so on a phone it reads as the
 * foot of the row's card. The description is the row's title, as on the
 * homeowner's own Lot records page.
 */
function EntryRows({
  row,
  address,
  identity,
  busy,
  reversing,
  reverseReason,
  onReverseReason,
  historyOpen,
  history,
  onToggleReverse,
  onConfirmReverse,
  onToggleHistory,
}: {
  row: AdminDuesEntryDetail;
  address: string;
  identity: string;
  busy: boolean;
  reversing: boolean;
  reverseReason: string;
  onReverseReason: (reason: string) => void;
  historyOpen: boolean;
  history: LotRecordEventDetail[];
  onToggleReverse: () => void;
  onConfirmReverse: () => void;
  onToggleHistory: () => void;
}) {
  const kind =
    KIND_LABELS[row.kind] +
    (row.category ? ` (${CATEGORY_LABELS[row.category]})` : '') +
    (row.method ? ` (${METHOD_LABELS[row.method]})` : '');
  return (
    <>
      <tr>
        <th scope="row" className="data-table__title">
          <span className="data-table__primary">{row.description}</span>
          <span className="data-table__secondary">
            {kind}
            {row.source === 'provider' ? ' · from the payment provider' : ''}
          </span>
          {row.reference && (
            <span className="admin-money__board-note">
              <strong>Board only</strong> — never shown to the homeowner:{' '}
              {row.reference}
            </span>
          )}
        </th>
        <td>
          <span className="data-table__label">Lot</span> {address}
        </td>
        <td className="admin-manager__nowrap">
          <span className="data-table__label">Date</span> {row.effectiveDay}
        </td>
        <td
          className={
            row.amountCents < 0
              ? 'data-table__number data-table__credit'
              : 'data-table__number'
          }
        >
          <span className="data-table__label">Amount</span>{' '}
          {formatCents(row.amountCents)}
        </td>
        <td className="data-table__actions admin-money__actions">
          <div className="data-table__buttons admin-money__buttons">
            {row.kind !== 'reversal' && row.source === 'board' && (
              <button
                type="button"
                className="btn btn--small btn--secondary btn--danger-text"
                disabled={busy}
                aria-expanded={reversing}
                aria-label={`Reverse entry: ${identity}`}
                onClick={onToggleReverse}
              >
                Reverse
              </button>
            )}
            <button
              type="button"
              className="btn btn--small btn--quiet"
              disabled={busy}
              aria-expanded={historyOpen}
              aria-label={`History of entry: ${identity}`}
              onClick={onToggleHistory}
            >
              History
            </button>
          </div>
        </td>
      </tr>

      {reversing && (
        <tr className="admin-money__disclosure-row">
          <td colSpan={COLUMNS} className="admin-money__disclosure">
            <div className="admin-money__disclosure-body">
              <p>
                Reversing posts the opposite entry —{' '}
                {formatCents(-row.amountCents)} — dated today. Both stay on the
                record and the homeowner sees both. It cannot be undone, and an
                entry can only be reversed once.
              </p>
              <div className="field">
                <label htmlFor={`reverse-why-${row.id}`}>
                  Description for the reversal{' '}
                  <span className="admin-manager__label-hint">
                    (the homeowner sees this)
                  </span>
                </label>
                <input
                  id={`reverse-why-${row.id}`}
                  type="text"
                  value={reverseReason}
                  disabled={busy}
                  onChange={(e) => onReverseReason(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="btn btn--small btn--secondary btn--danger-text"
                disabled={busy}
                aria-label={`Confirm reversing entry: ${identity}`}
                onClick={onConfirmReverse}
              >
                Reverse this entry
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
                  Recorded — {new Date(event.recordedAt).toLocaleString()} — by{' '}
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
