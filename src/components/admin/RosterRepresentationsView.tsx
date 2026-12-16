import { useState } from 'react';
import {
  correctRepresentationScope,
  createRepresentation,
  endRepresentation,
  voidRepresentation,
  type RepresentationScopeInput,
  type RepresentationScopeKind,
  type RosterRepresentationRow,
} from '../../lib/roster-admin';
import { associationDateIso } from '../../lib/format';
import StatusBadge, { type StatusTone } from '../ui/StatusBadge';
import {
  EditorActions,
  RosterEditor,
  SubstitutionEditor,
  buildSubstitutions,
  type SubstitutionDraft,
} from './RosterEditor';
import {
  EvidenceFields,
  NO_EVIDENCE,
  ROSTER_KINDS,
  buildEvidence,
  type EvidenceState,
} from './RosterEvidenceFields';
import { dayText, type RosterOption, type RosterTools } from './roster-view';

// The Roster's Representations view (#751): the flat list, in the
// Announcements layout — the representative, the organization, the scope
// (every lot the organization owns, or named lots) and the dates, with End,
// Correct scope and Void, and Record a representation beside the table.

const EMPTY_REP_FORM = {
  representativePersonId: '',
  organizationPartyId: '',
  startDay: '',
  endDay: '',
  scopeKind: 'organization' as RepresentationScopeKind,
  lotIds: [] as string[],
};

type RepEditor =
  | { kind: 'record' }
  | { kind: 'end'; rep: RosterRepresentationRow }
  | { kind: 'scope'; rep: RosterRepresentationRow }
  | null;

function status(rep: RosterRepresentationRow): [StatusTone, string] {
  if (rep.voided) return ['neutral', 'Voided'];
  if (rep.current) return ['success', 'Current'];
  return ['ended', rep.endDay ? 'Ended' : 'Not current'];
}

/**
 * Whether the scope can still be corrected: the server refuses a voided
 * representation, or one whose end day has come (#751 offers no action the
 * server refuses).
 */
function scopeCorrectable(rep: RosterRepresentationRow, today: string) {
  return !rep.voided && (rep.endDay === null || rep.endDay > today);
}

/** The scope's two choices, and the lots for a named-lots scope. */
function ScopeFields({
  idPrefix,
  scopeKind,
  lotIds,
  lots,
  onChange,
  disabled,
}: {
  idPrefix: string;
  scopeKind: RepresentationScopeKind;
  lotIds: string[];
  lots: RosterOption[];
  onChange: (next: {
    scopeKind: RepresentationScopeKind;
    lotIds: string[];
  }) => void;
  disabled: boolean;
}) {
  return (
    <div className="admin-manager__pair">
      <div className="field">
        <label htmlFor={`${idPrefix}-scope`}>Scope</label>
        <select
          id={`${idPrefix}-scope`}
          value={scopeKind}
          onChange={(e) =>
            onChange({
              scopeKind: e.target.value as RepresentationScopeKind,
              lotIds: [],
            })
          }
          disabled={disabled}
        >
          <option value="organization">Every lot the organization owns</option>
          <option value="lots">Named lots only</option>
        </select>
      </div>
      {scopeKind === 'lots' && (
        <div className="field">
          <label htmlFor={`${idPrefix}-lots`}>Lots in scope</label>
          <select
            id={`${idPrefix}-lots`}
            multiple
            value={lotIds}
            onChange={(e) =>
              onChange({
                scopeKind,
                lotIds: Array.from(
                  e.target.selectedOptions,
                  (option) => option.value,
                ),
              })
            }
            disabled={disabled}
          >
            {lots.map((lot) => (
              <option key={lot.id} value={lot.id}>
                {lot.label}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

export default function RosterRepresentationsView({
  tools,
}: {
  tools: RosterTools;
}) {
  const { roster, labels, busy, run, reload } = tools;
  const today = associationDateIso();
  const { lotLabel, partyLabel, lotOptions } = labels;

  const [editor, setEditor] = useState<RepEditor>(null);
  const [repForm, setRepForm] = useState(EMPTY_REP_FORM);
  const [repEvidence, setRepEvidence] = useState<EvidenceState>(NO_EVIDENCE);
  const [endDay, setEndDay] = useState('');
  const [endEvidence, setEndEvidence] = useState<EvidenceState>(NO_EVIDENCE);
  const [endSubs, setEndSubs] = useState<SubstitutionDraft[]>([]);
  const [scopeEdit, setScopeEdit] = useState({
    scopeKind: 'organization' as RepresentationScopeKind,
    lotIds: [] as string[],
  });

  const close = () => setEditor(null);

  function submitRepresentation() {
    const day = repForm.endDay.trim();
    void run(async () => {
      const base = {
        representativePersonId: repForm.representativePersonId,
        organizationPartyId: repForm.organizationPartyId,
        startDay: repForm.startDay,
        endDay: day === '' ? undefined : day,
        evidence: buildEvidence(repEvidence),
      };
      await createRepresentation(
        repForm.scopeKind === 'organization'
          ? { ...base, scopeKind: 'organization' }
          : { ...base, scopeKind: 'lots', lotIds: repForm.lotIds },
      );
      setRepForm(EMPTY_REP_FORM);
      setRepEvidence(NO_EVIDENCE);
      close();
      await reload();
    }, 'Representation recorded.');
  }

  function submitRepresentationEnd() {
    if (editor?.kind !== 'end') return;
    const representationId = editor.rep.id;
    const day = endDay.trim();
    void run(async () => {
      await endRepresentation({
        representationId,
        endDay: day === '' ? undefined : day,
        substitutions: buildSubstitutions(endSubs),
        evidence: buildEvidence(endEvidence),
      });
      close();
      setEndDay('');
      setEndSubs([]);
      setEndEvidence(NO_EVIDENCE);
      await reload();
    }, 'Representation ended.');
  }

  function removeRepresentation(representationId: string) {
    void run(async () => {
      await voidRepresentation(representationId);
      await reload();
    }, 'Representation voided.');
  }

  function submitScopeCorrection() {
    if (editor?.kind !== 'scope') return;
    const representationId = editor.rep.id;
    const scope: RepresentationScopeInput =
      scopeEdit.scopeKind === 'organization'
        ? { scopeKind: 'organization' }
        : { scopeKind: 'lots', lotIds: scopeEdit.lotIds };
    void run(async () => {
      await correctRepresentationScope(representationId, scope);
      close();
      await reload();
    }, 'Scope corrected.');
  }

  /** "<representative> for <organization>", the row's identity. */
  const repName = (rep: RosterRepresentationRow) =>
    `${partyLabel(rep.representativePersonId)} for ${partyLabel(rep.organizationPartyId)}`;

  const count = roster.representations.length;

  return (
    <>
      <div className="admin-manager__toolbar">
        <button
          type="button"
          className="btn btn--small btn--secondary"
          aria-expanded={editor?.kind === 'record'}
          onClick={() => setEditor({ kind: 'record' })}
        >
          Record a representation
        </button>
        <p className="admin-manager__count">
          {count === 1 ? '1 representation' : `${count} representations`}
        </p>
      </div>

      <div className="admin-manager__body">
        <div className="admin-manager__table">
          {count === 0 ? (
            <p className="admin-manager__empty">
              No representations recorded yet.
            </p>
          ) : (
            <table className="data-table data-table--stack">
              <thead>
                <tr>
                  <th scope="col">Representation</th>
                  <th scope="col">Scope</th>
                  <th scope="col">From</th>
                  <th scope="col">To</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {roster.representations.map((rep) => {
                  const name = repName(rep);
                  const [tone, word] = status(rep);
                  return (
                    <tr
                      key={rep.id}
                      aria-current={
                        editor &&
                        editor.kind !== 'record' &&
                        editor.rep.id === rep.id
                          ? 'true'
                          : undefined
                      }
                    >
                      <th scope="row" className="data-table__title">
                        {name}
                      </th>
                      <td>
                        <span className="data-table__label">Scope</span>{' '}
                        {rep.scopeKind === 'organization'
                          ? 'Every lot the organization owns'
                          : `Lots: ${rep.scopeLotIds.map(lotLabel).join(', ') || 'none'}`}
                      </td>
                      <td className="admin-manager__nowrap">
                        <span className="data-table__label">From</span>{' '}
                        {dayText(rep.startDay)}
                      </td>
                      <td className="admin-manager__nowrap">
                        <span className="data-table__label">To</span>{' '}
                        {dayText(rep.endDay)}
                      </td>
                      <td>
                        <span className="data-table__label">Status</span>{' '}
                        <StatusBadge tone={tone}>{word}</StatusBadge>
                      </td>
                      <td className="data-table__actions">
                        {!rep.voided && (
                          <div className="data-table__buttons">
                            {rep.endDay === null && (
                              <button
                                className="btn btn--small btn--secondary"
                                type="button"
                                aria-label={`End representation: ${name}`}
                                onClick={() => {
                                  setEditor({ kind: 'end', rep });
                                  setEndDay('');
                                  setEndSubs([]);
                                  setEndEvidence(NO_EVIDENCE);
                                }}
                              >
                                End
                              </button>
                            )}
                            {scopeCorrectable(rep, today) && (
                              <button
                                className="btn btn--small btn--secondary"
                                type="button"
                                aria-label={`Correct scope: ${name}`}
                                onClick={() => {
                                  setEditor({ kind: 'scope', rep });
                                  setScopeEdit({
                                    scopeKind: rep.scopeKind,
                                    lotIds: rep.scopeLotIds,
                                  });
                                }}
                              >
                                Correct scope
                              </button>
                            )}
                            <button
                              className="btn btn--small btn--quiet btn--danger-text"
                              type="button"
                              aria-label={`Void representation: ${name}`}
                              onClick={() => removeRepresentation(rep.id)}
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
          )}
        </div>

        {editor?.kind === 'record' && (
          <RosterEditor
            level={2}
            title="Record a representation"
            onClose={close}
            onSubmit={submitRepresentation}
          >
            <p className="admin-manager__note">
              A representation covers either every lot the organization
              currently owns, or a named list of them — never both.
            </p>
            <div className="admin-manager__pair">
              <div className="field">
                <label htmlFor="rep-person">Representative</label>
                <select
                  id="rep-person"
                  value={repForm.representativePersonId}
                  onChange={(e) =>
                    setRepForm({
                      ...repForm,
                      representativePersonId: e.target.value,
                    })
                  }
                  required
                  disabled={busy}
                >
                  <option value="">— choose a person —</option>
                  {roster.people.map((person) => (
                    <option key={person.partyId} value={person.partyId}>
                      {person.displayName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="rep-org">Organization</label>
                <select
                  id="rep-org"
                  value={repForm.organizationPartyId}
                  onChange={(e) =>
                    setRepForm({
                      ...repForm,
                      organizationPartyId: e.target.value,
                    })
                  }
                  required
                  disabled={busy}
                >
                  <option value="">— choose an organization —</option>
                  {roster.organizations.map((org) => (
                    <option key={org.partyId} value={org.partyId}>
                      {org.displayName ?? org.legalName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="admin-manager__pair">
              <div className="field">
                <label htmlFor="rep-start">Start day</label>
                <input
                  id="rep-start"
                  type="date"
                  value={repForm.startDay}
                  onChange={(e) =>
                    setRepForm({ ...repForm, startDay: e.target.value })
                  }
                  required
                  disabled={busy}
                />
              </div>
              <div className="field">
                <label htmlFor="rep-end">
                  End day (optional; may be future)
                </label>
                <input
                  id="rep-end"
                  type="date"
                  value={repForm.endDay}
                  onChange={(e) =>
                    setRepForm({ ...repForm, endDay: e.target.value })
                  }
                  disabled={busy}
                />
              </div>
            </div>
            <ScopeFields
              idPrefix="rep"
              scopeKind={repForm.scopeKind}
              lotIds={repForm.lotIds}
              lots={lotOptions}
              onChange={(scope) => setRepForm({ ...repForm, ...scope })}
              disabled={busy}
            />
            <EvidenceFields
              idPrefix="rep"
              kinds={ROSTER_KINDS}
              value={repEvidence}
              onChange={setRepEvidence}
              disabled={busy}
            />
            <EditorActions
              submit="Record representation"
              busy={busy}
              onCancel={close}
            />
          </RosterEditor>
        )}

        {editor?.kind === 'end' && (
          <RosterEditor
            key={editor.rep.id}
            level={2}
            title={`End representation: ${repName(editor.rep)}`}
            onClose={close}
            onSubmit={submitRepresentationEnd}
          >
            <div className="field">
              <label htmlFor="rep-end-day">End day (defaults to today)</label>
              <input
                id="rep-end-day"
                type="date"
                value={endDay}
                onChange={(e) => setEndDay(e.target.value)}
                disabled={busy}
              />
            </div>
            <SubstitutionEditor
              idPrefix="rep-end"
              rows={endSubs}
              lots={lotOptions}
              onChange={setEndSubs}
              disabled={busy}
            />
            <EvidenceFields
              idPrefix="rep-end"
              kinds={ROSTER_KINDS}
              value={endEvidence}
              onChange={setEndEvidence}
              disabled={busy}
            />
            <EditorActions
              submit="End representation"
              busy={busy}
              onCancel={close}
            />
          </RosterEditor>
        )}

        {editor?.kind === 'scope' && (
          <RosterEditor
            key={editor.rep.id}
            level={2}
            title={`Correct scope: ${repName(editor.rep)}`}
            onClose={close}
            onSubmit={submitScopeCorrection}
          >
            <p className="admin-manager__note">
              Replaced scope rows are voided, never deleted.
            </p>
            <ScopeFields
              idPrefix="correct"
              scopeKind={scopeEdit.scopeKind}
              lotIds={scopeEdit.lotIds}
              lots={lotOptions}
              onChange={setScopeEdit}
              disabled={busy}
            />
            <EditorActions submit="Save scope" busy={busy} onCancel={close} />
          </RosterEditor>
        )}
      </div>
    </>
  );
}
