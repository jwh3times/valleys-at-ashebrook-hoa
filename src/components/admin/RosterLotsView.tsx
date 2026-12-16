import { useState } from 'react';
import {
  correctLotRetirement,
  createLot,
  createOwnership,
  endOwnership,
  retireLot,
  updateLot,
  voidOwnership,
  type RosterLotRow,
  type RosterOwnershipRow,
} from '../../lib/roster-admin';
import { formatDate, formatLotLabel } from '../../lib/format';
import Alert from '../ui/Alert';
import StatusBadge from '../ui/StatusBadge';
import OwnershipTransferForm from './OwnershipTransferForm';
import RosterContactMethods from './RosterContactMethods';
import {
  EditorActions,
  RosterEditor,
  SubstitutionEditor,
  buildSubstitutions,
  type SubstitutionDraft,
} from './RosterEditor';
import {
  BASIC_KINDS,
  EvidenceFields,
  NO_EVIDENCE,
  ROSTER_KINDS,
  buildBasicEvidence,
  buildEvidence,
  type EvidenceState,
} from './RosterEvidenceFields';
import { dayText, stampText, type RosterTools } from './roster-view';

// The Roster's By lot view (#751), as the artboard draws it: lot → Owners →
// Contact Methods. A finder and the lot list on one side; on the other, the
// chosen lot with Edit, Retire and Transfer ownership, its current owners
// (each with End, Void and their Contact Methods), and its earlier
// ownerships. Every write the old Lots, Ownerships and Contact methods
// sections made is here, sent exactly as before.

const EMPTY_LOT_FORM = {
  address: '',
  unit: '',
  voteWeight: '',
  platLotNumber: '',
};

/** The Lot editor's text state; the weight stays a string until the
 * blank-first parse on save. */
interface LotEditState {
  platLotNumber: string;
  address: string;
  unit: string;
  voteWeight: string;
  /** What the editor loaded, sent so a stale save refuses instead of
   * restoring a value someone else changed meanwhile. */
  loaded: {
    address: string;
    unit: string | null;
    voteWeight: number;
    platLotNumber: string | null;
  };
  evidence: EvidenceState;
}

/** The one form open under the chosen lot. */
type LotEditor =
  | { kind: 'edit'; lotId: string; state: LotEditState }
  | { kind: 'retire'; lotId: string }
  | { kind: 'record'; lotId: string }
  | { kind: 'end'; ownershipId: string }
  | null;

function lotName(lot: RosterLotRow): string {
  return formatLotLabel(lot) + (lot.ownerless ? ' — ownerless' : '');
}

function lotStatus(lot: RosterLotRow): string {
  return `Vote weight ${lot.voteWeight} · ${
    lot.retiredDay
      ? `Retired ${dayText(lot.retiredDay)} (recorded ${stampText(lot.retiredAt)})`
      : 'Active'
  }`;
}

const SEARCH_ICON = (
  <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
    <circle
      cx="9"
      cy="9"
      r="6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="m14 14 4 4"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

export default function RosterLotsView({
  tools,
  query,
  setQuery,
  lotParam,
  setLotParam,
  adding,
  closeAdding,
}: {
  tools: RosterTools;
  /** `?q=`: the finder's words. */
  query: string;
  setQuery: (value: string | null) => void;
  /** `?lot=`: the chosen lot. */
  lotParam: string | null;
  setLotParam: (value: string | null) => void;
  /** Whether Add a lot (`?new`) is open. */
  adding: boolean;
  closeAdding: () => void;
}) {
  const { roster, labels, busy, run, reload, setMsg } = tools;
  const { lotLabel, partyLabel, lotOptions, partyOptions } = labels;

  const [lotForm, setLotForm] = useState(EMPTY_LOT_FORM);
  const [lotEvidence, setLotEvidence] = useState<EvidenceState>(NO_EVIDENCE);
  const [editor, setEditor] = useState<LotEditor>(null);
  const [retireDay, setRetireDay] = useState('');
  const [retireEvidence, setRetireEvidence] =
    useState<EvidenceState>(NO_EVIDENCE);
  const [ownershipForm, setOwnershipForm] = useState({
    ownerPartyId: '',
    startDay: '',
  });
  const [ownershipEvidence, setOwnershipEvidence] =
    useState<EvidenceState>(NO_EVIDENCE);
  const [endDay, setEndDay] = useState('');
  const [endEvidence, setEndEvidence] = useState<EvidenceState>(NO_EVIDENCE);
  const [endSubs, setEndSubs] = useState<SubstitutionDraft[]>([]);
  const [transferLotId, setTransferLotId] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const shownLots = roster.lots.filter(
    (lot) => !q || lotName(lot).toLowerCase().includes(q),
  );
  // The chosen lot is always one the finder still lists.
  const lot =
    shownLots.find((row) => row.id === lotParam) ?? shownLots[0] ?? null;

  function pick(id: string) {
    setLotParam(id);
    setEditor(null);
    setTransferLotId(null);
  }

  // ---- Lots ---------------------------------------------------------------

  function submitLot() {
    const unit = lotForm.unit.trim();
    // Blank-first: a blank weight is absent (the server's default of 1),
    // never `Number('') || 1`.
    const rawWeight = lotForm.voteWeight.trim();
    void run(async () => {
      await createLot({
        address: lotForm.address.trim(),
        platLotNumber: lotForm.platLotNumber.trim() || null,
        unit: unit === '' ? undefined : unit,
        voteWeight: rawWeight === '' ? undefined : Number(rawWeight),
        evidence: buildBasicEvidence(lotEvidence),
      });
      setLotForm(EMPTY_LOT_FORM);
      setLotEvidence(NO_EVIDENCE);
      closeAdding();
      await reload();
    }, 'Lot recorded.');
  }

  function saveLotEdit() {
    if (editor?.kind !== 'edit') return;
    const { lotId, state } = editor;
    const rawWeight = state.voteWeight.trim();
    // An edit states the weight outright: blank is refused, not guessed.
    if (rawWeight === '') {
      setMsg('Error: Enter a vote weight of 1 or more.');
      return;
    }
    const unit = state.unit.trim();
    void run(async () => {
      await updateLot({
        lotId,
        address: state.address.trim(),
        platLotNumber: state.platLotNumber.trim() || null,
        unit: unit === '' ? null : unit,
        voteWeight: Number(rawWeight),
        evidence: buildBasicEvidence(state.evidence),
        expected: state.loaded,
      });
      setEditor(null);
      await reload();
    }, 'Lot updated.');
  }

  function submitRetire() {
    if (editor?.kind !== 'retire') return;
    const { lotId } = editor;
    const effectiveDay = retireDay.trim();
    void run(async () => {
      await retireLot({
        lotId,
        effectiveDay: effectiveDay === '' ? undefined : effectiveDay,
        evidence: buildBasicEvidence(retireEvidence),
      });
      setRetireDay('');
      setRetireEvidence(NO_EVIDENCE);
      setEditor(null);
      await reload();
    }, 'Lot retired.');
  }

  function undoRetirement(lotId: string) {
    void run(async () => {
      await correctLotRetirement(lotId);
      await reload();
    }, 'Retirement corrected. Ownerships are not restored.');
  }

  // ---- Ownerships ---------------------------------------------------------

  function submitOwnership() {
    if (editor?.kind !== 'record') return;
    const { lotId } = editor;
    void run(async () => {
      await createOwnership({
        ownerPartyId: ownershipForm.ownerPartyId,
        lotId,
        startDay: ownershipForm.startDay,
        evidence: buildEvidence(ownershipEvidence),
      });
      setOwnershipForm({ ownerPartyId: '', startDay: '' });
      setOwnershipEvidence(NO_EVIDENCE);
      setEditor(null);
      await reload();
    }, 'Ownership recorded.');
  }

  function openEnd(ownershipId: string) {
    setEditor({ kind: 'end', ownershipId });
    setEndDay('');
    setEndSubs([]);
    setEndEvidence(NO_EVIDENCE);
  }

  function submitOwnershipEnd() {
    if (editor?.kind !== 'end') return;
    const { ownershipId } = editor;
    void run(async () => {
      await endOwnership({
        ownershipId,
        endDay,
        substitutions: buildSubstitutions(endSubs),
        evidence: buildEvidence(endEvidence),
      });
      setEditor(null);
      setEndDay('');
      setEndSubs([]);
      setEndEvidence(NO_EVIDENCE);
      await reload();
    }, 'Ownership ended.');
  }

  function removeOwnership(ownershipId: string) {
    void run(async () => {
      await voidOwnership(ownershipId);
      await reload();
    }, 'Ownership voided.');
  }

  // ---- Forms --------------------------------------------------------------

  const addLotEditor = adding && (
    <RosterEditor
      title="Add a lot"
      level={2}
      onClose={closeAdding}
      onSubmit={submitLot}
    >
      <div className="field">
        <label htmlFor="add-lot-plat-number">Plat lot number</label>
        <input
          id="add-lot-plat-number"
          value={lotForm.platLotNumber}
          maxLength={7}
          aria-describedby="add-lot-plat-number-hint"
          onChange={(e) =>
            setLotForm({ ...lotForm, platLotNumber: e.target.value })
          }
          disabled={busy}
        />
        <span id="add-lot-plat-number-hint" className="field__hint">
          Use the recorded plat number; leave blank if unverified.
        </span>
      </div>
      <div className="field">
        <label htmlFor="add-lot-address">Address</label>
        <input
          id="add-lot-address"
          value={lotForm.address}
          onChange={(e) => setLotForm({ ...lotForm, address: e.target.value })}
          required
          disabled={busy}
        />
      </div>
      <div className="admin-manager__pair">
        <div className="field">
          <label htmlFor="add-lot-unit">Unit (optional)</label>
          <input
            id="add-lot-unit"
            value={lotForm.unit}
            onChange={(e) => setLotForm({ ...lotForm, unit: e.target.value })}
            disabled={busy}
          />
        </div>
        <div className="field">
          <label htmlFor="add-lot-weight">Vote weight (blank means 1)</label>
          <input
            id="add-lot-weight"
            type="number"
            min={1}
            step={1}
            value={lotForm.voteWeight}
            onChange={(e) =>
              setLotForm({ ...lotForm, voteWeight: e.target.value })
            }
            disabled={busy}
          />
        </div>
      </div>
      <EvidenceFields
        idPrefix="add-lot"
        kinds={BASIC_KINDS}
        value={lotEvidence}
        onChange={setLotEvidence}
        disabled={busy}
      />
      <EditorActions
        submit={busy ? 'Saving…' : 'Add lot'}
        busy={busy}
        onCancel={closeAdding}
      />
    </RosterEditor>
  );

  function lotEditor(row: RosterLotRow) {
    if (editor?.kind === 'edit' && editor.lotId === row.id) {
      const state = editor.state;
      const change = (patch: Partial<LotEditState>) =>
        setEditor({ ...editor, state: { ...state, ...patch } });
      return (
        <RosterEditor
          inline
          title={`Edit lot: ${lotLabel(row.id)}`}
          onClose={() => setEditor(null)}
          onSubmit={saveLotEdit}
        >
          <div className="field">
            <label htmlFor="edit-lot-plat-number">Plat lot number</label>
            <input
              id="edit-lot-plat-number"
              value={state.platLotNumber}
              maxLength={7}
              aria-describedby="edit-lot-plat-number-hint"
              onChange={(e) => change({ platLotNumber: e.target.value })}
              disabled={busy}
            />
            <span id="edit-lot-plat-number-hint" className="field__hint">
              Correct only against the recorded plat. Ownership changes keep
              this number.
            </span>
          </div>
          <div className="field">
            <label htmlFor="edit-lot-address">Address</label>
            <input
              id="edit-lot-address"
              value={state.address}
              onChange={(e) => change({ address: e.target.value })}
              required
              disabled={busy}
            />
          </div>
          <div className="admin-manager__pair">
            <div className="field">
              <label htmlFor="edit-lot-unit">Unit</label>
              <input
                id="edit-lot-unit"
                value={state.unit}
                onChange={(e) => change({ unit: e.target.value })}
                disabled={busy}
              />
            </div>
            <div className="field">
              <label htmlFor="edit-lot-weight">Vote weight</label>
              <input
                id="edit-lot-weight"
                type="number"
                min={1}
                step={1}
                value={state.voteWeight}
                aria-describedby="edit-lot-weight-hint"
                onChange={(e) => change({ voteWeight: e.target.value })}
                disabled={busy}
              />
            </div>
          </div>
          <p id="edit-lot-weight-hint" className="admin-manager__note">
            A weight change is a board decision taking effect today. Occasions
            that have already frozen their eligibility keep the weights they
            froze.
          </p>
          <EvidenceFields
            idPrefix="edit-lot"
            kinds={BASIC_KINDS}
            value={state.evidence}
            onChange={(evidence) => change({ evidence })}
            disabled={busy}
          />
          <EditorActions
            submit={busy ? 'Saving…' : 'Save lot'}
            busy={busy}
            onCancel={() => setEditor(null)}
          />
        </RosterEditor>
      );
    }
    if (editor?.kind === 'retire' && editor.lotId === row.id) {
      return (
        <RosterEditor
          inline
          title={`Retire lot: ${lotLabel(row.id)}`}
          onClose={() => setEditor(null)}
          onSubmit={submitRetire}
        >
          <p className="admin-manager__note">
            Retiring ends the lot’s current ownerships. It is refused while a
            current board term names the lot as its qualifying lot, or while an
            open occasion has frozen its eligibility.
          </p>
          <div className="field">
            <label htmlFor="retire-day">
              Effective day (defaults to today)
            </label>
            <input
              id="retire-day"
              type="date"
              value={retireDay}
              onChange={(e) => setRetireDay(e.target.value)}
              disabled={busy}
            />
          </div>
          <EvidenceFields
            idPrefix="retire"
            kinds={BASIC_KINDS}
            value={retireEvidence}
            onChange={setRetireEvidence}
            disabled={busy}
          />
          <EditorActions
            submit={busy ? 'Saving…' : 'Retire lot'}
            busy={busy}
            onCancel={() => setEditor(null)}
          />
        </RosterEditor>
      );
    }
    return null;
  }

  function endEditor(ownership: RosterOwnershipRow) {
    if (editor?.kind !== 'end' || editor.ownershipId !== ownership.id)
      return null;
    return (
      <RosterEditor
        inline
        title={`End ownership: ${partyLabel(ownership.ownerPartyId)}`}
        onClose={() => setEditor(null)}
        onSubmit={submitOwnershipEnd}
      >
        <p className="admin-manager__note">
          Ending a current ownership is a transfer: it resets the lot’s open
          member-motion votes and opens review flags for anything else it
          disturbs.
        </p>
        <div className="field">
          <label htmlFor="ownership-end-day">End day</label>
          <input
            id="ownership-end-day"
            type="date"
            value={endDay}
            onChange={(e) => setEndDay(e.target.value)}
            required
            disabled={busy}
          />
        </div>
        <SubstitutionEditor
          idPrefix="ownership-end"
          rows={endSubs}
          lots={lotOptions}
          onChange={setEndSubs}
          disabled={busy}
        />
        <EvidenceFields
          idPrefix="ownership-end"
          kinds={ROSTER_KINDS}
          value={endEvidence}
          onChange={setEndEvidence}
          disabled={busy}
        />
        <EditorActions
          submit="End ownership"
          busy={busy}
          onCancel={() => setEditor(null)}
        />
      </RosterEditor>
    );
  }

  // ---- The view -----------------------------------------------------------

  const ownerless = roster.advisories.ownerlessLotIds;

  return (
    <div className="roster-lots">
      <div className="roster-lots__aside">
        <div className="admin-manager__search">
          <label htmlFor="roster-lot-search" className="sr-only">
            Find a lot by address or plat number
          </label>
          {SEARCH_ICON}
          <input
            id="roster-lot-search"
            className="admin-manager__search-input"
            type="search"
            placeholder="Address or plat number"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {ownerless.length > 0 && (
          <Alert tone="warning" title={`Ownerless lots (${ownerless.length})`}>
            <p>
              These lots are not retired and have no current ownership recorded.
            </p>
            <ul>
              {ownerless.map((id) => (
                <li key={id}>{lotLabel(id)}</li>
              ))}
            </ul>
          </Alert>
        )}
        {roster.lots.length === 0 ? (
          <p className="roster-empty">No lots recorded yet.</p>
        ) : shownLots.length === 0 ? (
          <p className="roster-empty">No lots match.</p>
        ) : (
          <ul className="roster-lots__list" aria-label="Lots">
            {shownLots.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className="roster-lot"
                  aria-current={row.id === lot?.id ? 'true' : undefined}
                  onClick={() => pick(row.id)}
                >
                  <span className="roster-lot__label">{lotName(row)}</span>
                  <span
                    className={`roster-lot__sub${row.ownerless ? ' roster-lot__sub--warn' : ''}`}
                  >
                    {lotStatus(row)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="roster-lots__detail">
        {addLotEditor}
        {lot && (
          <LotDetail
            key={lot.id}
            tools={tools}
            lot={lot}
            busy={busy}
            transferOpen={transferLotId !== null}
            onEdit={() =>
              setEditor({
                kind: 'edit',
                lotId: lot.id,
                state: {
                  address: lot.address,
                  platLotNumber: lot.platLotNumber ?? '',
                  unit: lot.unit ?? '',
                  voteWeight: String(lot.voteWeight),
                  loaded: {
                    address: lot.address,
                    platLotNumber: lot.platLotNumber,
                    unit: lot.unit,
                    voteWeight: lot.voteWeight,
                  },
                  evidence: NO_EVIDENCE,
                },
              })
            }
            onRetire={() => {
              setEditor({ kind: 'retire', lotId: lot.id });
              setRetireDay('');
              setRetireEvidence(NO_EVIDENCE);
            }}
            onUndoRetirement={() => undoRetirement(lot.id)}
            onTransfer={() => {
              setEditor(null);
              setTransferLotId(lot.id);
            }}
            lotEditor={lotEditor(lot)}
            transfer={
              transferLotId === lot.id && (
                <OwnershipTransferForm
                  key={transferLotId}
                  roster={roster}
                  lotId={transferLotId}
                  onCancel={() => setTransferLotId(null)}
                  onComplete={async () => {
                    setTransferLotId(null);
                    try {
                      await reload();
                      setMsg('Ownership transfer recorded.');
                    } catch {
                      setMsg(
                        'Ownership transfer recorded, but the roster could not refresh. Reload the page before another change.',
                      );
                    }
                  }}
                />
              )
            }
            onEnd={openEnd}
            onVoid={removeOwnership}
            endEditor={endEditor}
            recordOpen={editor?.kind === 'record' && editor.lotId === lot.id}
            onRecord={() => {
              setEditor({ kind: 'record', lotId: lot.id });
              setOwnershipForm({ ownerPartyId: '', startDay: '' });
              setOwnershipEvidence(NO_EVIDENCE);
            }}
            recordEditor={
              editor?.kind === 'record' &&
              editor.lotId === lot.id && (
                <RosterEditor
                  inline
                  title={`Record an ownership: ${lotLabel(lot.id)}`}
                  onClose={() => setEditor(null)}
                  onSubmit={submitOwnership}
                >
                  <p className="admin-manager__note">
                    An ownership starts on a real day and is never future-dated.
                    Ending one is a separate act.
                  </p>
                  <div className="admin-manager__pair">
                    <div className="field">
                      <label htmlFor="ownership-party">Owner</label>
                      <select
                        id="ownership-party"
                        value={ownershipForm.ownerPartyId}
                        onChange={(e) =>
                          setOwnershipForm({
                            ...ownershipForm,
                            ownerPartyId: e.target.value,
                          })
                        }
                        required
                        disabled={busy}
                      >
                        <option value="">— choose a party —</option>
                        {partyOptions.map((party) => (
                          <option key={party.id} value={party.id}>
                            {party.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="ownership-start">Start day</label>
                      <input
                        id="ownership-start"
                        type="date"
                        value={ownershipForm.startDay}
                        onChange={(e) =>
                          setOwnershipForm({
                            ...ownershipForm,
                            startDay: e.target.value,
                          })
                        }
                        required
                        disabled={busy}
                      />
                    </div>
                  </div>
                  <EvidenceFields
                    idPrefix="ownership"
                    kinds={ROSTER_KINDS}
                    value={ownershipEvidence}
                    onChange={setOwnershipEvidence}
                    disabled={busy}
                  />
                  <EditorActions
                    submit="Record ownership"
                    busy={busy}
                    onCancel={() => setEditor(null)}
                  />
                </RosterEditor>
              )
            }
          />
        )}
      </div>
    </div>
  );
}

/** The chosen lot: its card, its forms, its owners and earlier owners. */
function LotDetail({
  tools,
  lot,
  busy,
  transferOpen,
  onEdit,
  onRetire,
  onUndoRetirement,
  onTransfer,
  lotEditor,
  transfer,
  onEnd,
  onVoid,
  endEditor,
  recordOpen,
  onRecord,
  recordEditor,
}: {
  tools: RosterTools;
  lot: RosterLotRow;
  busy: boolean;
  transferOpen: boolean;
  onEdit: () => void;
  onRetire: () => void;
  onUndoRetirement: () => void;
  onTransfer: () => void;
  lotEditor: React.ReactNode;
  transfer: React.ReactNode;
  onEnd: (ownershipId: string) => void;
  onVoid: (ownershipId: string) => void;
  endEditor: (ownership: RosterOwnershipRow) => React.ReactNode;
  recordOpen: boolean;
  onRecord: () => void;
  recordEditor: React.ReactNode;
}) {
  const { roster, labels } = tools;
  const { lotLabel, partyLabel } = labels;
  const label = lotLabel(lot.id);
  const ownerships = roster.ownerships.filter((row) => row.lotId === lot.id);
  const owners = ownerships.filter((row) => row.current);
  const earlier = ownerships.filter((row) => !row.current);

  /** Who acts for an owning organization on this lot, today. */
  function representedBy(partyId: string): string[] {
    return roster.representations
      .filter(
        (rep) =>
          rep.current &&
          rep.organizationPartyId === partyId &&
          (rep.scopeKind === 'organization' ||
            rep.scopeLotIds.includes(lot.id)),
      )
      .map((rep) => partyLabel(rep.representativePersonId));
  }

  return (
    <>
      <div className="roster-card">
        <div className="roster-card__text">
          <h2 className="roster-card__title">{lotName(lot)}</h2>
          <p className="roster-card__sub">{lotStatus(lot)}</p>
        </div>
        <div className="roster-buttons">
          {lot.retiredDay && (
            <button
              className="btn btn--small btn--secondary"
              type="button"
              aria-label={`Correct retirement of ${label}`}
              onClick={onUndoRetirement}
              disabled={busy}
            >
              Correct retirement
            </button>
          )}
          {lot.retiredAt === null && (
            <>
              <button
                className="btn btn--small btn--secondary"
                type="button"
                aria-label={`Edit lot: ${label}`}
                onClick={onEdit}
              >
                Edit
              </button>
              {lot.retiredDay === null && (
                <button
                  className="btn btn--small btn--secondary btn--danger-text"
                  type="button"
                  aria-label={`Retire lot: ${label}`}
                  onClick={onRetire}
                >
                  Retire
                </button>
              )}
              <button
                className="btn btn--small"
                type="button"
                aria-label={`Transfer ownership: ${label}`}
                disabled={busy || transferOpen || owners.length === 0}
                onClick={onTransfer}
              >
                Transfer ownership
              </button>
            </>
          )}
        </div>
      </div>

      {lotEditor}
      {transfer}

      <h3 className="roster-eyebrow">Owners</h3>
      {owners.length === 0 ? (
        <p className="roster-empty roster-empty--boxed">
          No current ownership is recorded for this lot.
        </p>
      ) : (
        owners.map((ownership) => {
          const name = partyLabel(ownership.ownerPartyId);
          const reps = representedBy(ownership.ownerPartyId);
          const since = ownership.startDay
            ? `Owner since ${formatDate(ownership.startDay)}`
            : 'Owner since a day not recorded';
          return (
            <article
              key={ownership.id}
              className="roster-owner"
              aria-label={`Owner: ${name}`}
            >
              <div className="roster-owner__head">
                <div className="roster-owner__who">
                  <span className="roster-owner__avatar" aria-hidden="true">
                    {name.replace(/[^\p{L}]/gu, '').charAt(0) || '?'}
                  </span>
                  <span>
                    <span className="roster-owner__name">{name}</span>
                    <span className="roster-owner__since">
                      {since}
                      {reps.length > 0 &&
                        ` · represented by ${reps.join(', ')}`}
                    </span>
                  </span>
                </div>
                <div className="roster-buttons">
                  {ownership.endDay === null && (
                    <button
                      className="btn btn--small btn--secondary"
                      type="button"
                      aria-label={`End ownership of ${label} by ${name}`}
                      onClick={() => onEnd(ownership.id)}
                    >
                      End
                    </button>
                  )}
                  <button
                    className="btn btn--small btn--quiet btn--danger-text"
                    type="button"
                    aria-label={`Void ownership of ${label} by ${name}`}
                    onClick={() => onVoid(ownership.id)}
                    disabled={busy}
                  >
                    Void
                  </button>
                </div>
              </div>
              {endEditor(ownership)}
              <div className="roster-owner__body">
                <h4 className="roster-eyebrow roster-eyebrow--small">
                  Contact methods
                </h4>
                <RosterContactMethods
                  tools={tools}
                  partyId={ownership.ownerPartyId}
                  partyName={name}
                  idPrefix={`owner-${ownership.id}`}
                />
              </div>
            </article>
          );
        })
      )}

      {lot.retiredDay === null && (
        <>
          <button
            type="button"
            className="roster-add"
            aria-label={`Record an ownership of ${label}`}
            aria-expanded={recordOpen}
            onClick={onRecord}
          >
            Record an ownership
          </button>
          {recordEditor}
        </>
      )}

      {earlier.length > 0 && (
        <>
          <h3 className="roster-eyebrow">Earlier ownerships</h3>
          <div className="admin-manager__table">
            <table className="data-table data-table--stack">
              <thead>
                <tr>
                  <th scope="col">Owner</th>
                  <th scope="col">From</th>
                  <th scope="col">To</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {earlier.map((ownership) => {
                  const name = partyLabel(ownership.ownerPartyId);
                  return (
                    <tr key={ownership.id}>
                      <th scope="row" className="data-table__title">
                        {name}
                      </th>
                      <td className="admin-manager__nowrap">
                        <span className="data-table__label">From</span>{' '}
                        {dayText(ownership.startDay)}
                      </td>
                      <td className="admin-manager__nowrap">
                        <span className="data-table__label">To</span>{' '}
                        {dayText(ownership.endDay)}
                      </td>
                      <td>
                        <span className="data-table__label">Status</span>{' '}
                        <StatusBadge
                          tone={ownership.voided ? 'neutral' : 'ended'}
                        >
                          {ownership.voided ? 'Voided' : 'Ended'}
                        </StatusBadge>
                      </td>
                      <td className="data-table__actions">
                        {!ownership.voided && (
                          <div className="data-table__buttons">
                            <button
                              className="btn btn--small btn--quiet btn--danger-text"
                              type="button"
                              aria-label={`Void ownership of ${label} by ${name}`}
                              onClick={() => onVoid(ownership.id)}
                              disabled={busy}
                            >
                              Void
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="admin-manager__note">
        The ledger records that a contact changed and on which channel — never
        the value itself.
      </p>
    </>
  );
}
