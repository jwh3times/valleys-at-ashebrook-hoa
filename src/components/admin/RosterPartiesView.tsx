import { useState } from 'react';
import {
  consolidateParties,
  correctConsolidation,
  correctOrganizationName,
  correctPersonName,
  createOrganization,
  createPerson,
} from '../../lib/roster-admin';
import RosterContactMethods from './RosterContactMethods';
import { EditorActions, RosterEditor, RosterPane } from './RosterEditor';
import {
  BASIC_KINDS,
  EvidenceFields,
  NO_EVIDENCE,
  buildBasicEvidence,
  type EvidenceState,
} from './RosterEvidenceFields';
import type { RosterTools } from './roster-view';

// The Roster's Parties view (#751): People and Organizations in one flat
// table, in the Announcements layout, with Add a person, Add an organization,
// Consolidate duplicates and Correct a name. A party's Contact Methods open
// beside the table too, for anyone who owns no lot (a representative, a
// former owner), whom the By lot view never shows.

interface NameEdit {
  partyId: string;
  kind: 'person' | 'organization';
  fullName: string;
  legalName: string;
  displayName: string;
}

/** What the editor beside the table holds. */
type PartyEditor =
  | { kind: 'person' }
  | { kind: 'organization' }
  | { kind: 'consolidate' }
  | { kind: 'name'; edit: NameEdit }
  | { kind: 'contacts'; partyId: string; name: string }
  | null;

interface PartyRow {
  partyId: string;
  name: string;
  kind: 'Person' | 'Organization';
  /** The name its Correct name and Correct consolidation buttons carry. */
  actionName: string;
  details: string[];
  consolidated: boolean;
  startEdit: NameEdit;
}

export default function RosterPartiesView({ tools }: { tools: RosterTools }) {
  const { roster, labels, busy, run, reload } = tools;
  const { partyLabel, partyOptions } = labels;

  const [editor, setEditor] = useState<PartyEditor>(null);
  const [personName, setPersonName] = useState('');
  const [personEvidence, setPersonEvidence] =
    useState<EvidenceState>(NO_EVIDENCE);
  const [orgForm, setOrgForm] = useState({ legalName: '', displayName: '' });
  const [orgEvidence, setOrgEvidence] = useState<EvidenceState>(NO_EVIDENCE);
  const [nameEvidence, setNameEvidence] = useState<EvidenceState>(NO_EVIDENCE);
  const [consolidation, setConsolidation] = useState({
    duplicatePartyId: '',
    survivorPartyId: '',
  });
  const [consolidateEvidence, setConsolidateEvidence] =
    useState<EvidenceState>(NO_EVIDENCE);
  const [consolidateReview, setConsolidateReview] = useState(false);

  const close = () => setEditor(null);

  function submitPerson() {
    void run(async () => {
      await createPerson({
        fullName: personName.trim(),
        evidence: buildBasicEvidence(personEvidence),
      });
      setPersonName('');
      setPersonEvidence(NO_EVIDENCE);
      close();
      await reload();
    }, 'Person recorded.');
  }

  function submitOrganization() {
    const displayName = orgForm.displayName.trim();
    // A normalized-name collision is a WARNING on a successful create, not a
    // refusal, so it has to be read off the response rather than the error;
    // returning it makes run() show it in place of the plain success message.
    void run(async () => {
      const created = await createOrganization({
        legalName: orgForm.legalName.trim(),
        displayName: displayName === '' ? undefined : displayName,
        evidence: buildBasicEvidence(orgEvidence),
      });
      setOrgForm({ legalName: '', displayName: '' });
      setOrgEvidence(NO_EVIDENCE);
      close();
      await reload();
      return created.warning
        ? `Organization recorded. ${created.warning}`
        : undefined;
    }, 'Organization recorded.');
  }

  function submitNameCorrection() {
    if (editor?.kind !== 'name') return;
    const edit = editor.edit;
    void run(async () => {
      if (edit.kind === 'person') {
        await correctPersonName({
          personId: edit.partyId,
          fullName: edit.fullName.trim(),
          evidence: buildBasicEvidence(nameEvidence),
        });
      } else {
        const displayName = edit.displayName.trim();
        await correctOrganizationName(edit.partyId, {
          legalName: edit.legalName.trim(),
          // Blank clears the display name; the route decides by key presence.
          displayName: displayName === '' ? null : displayName,
        });
      }
      close();
      setNameEvidence(NO_EVIDENCE);
      await reload();
    }, 'Name corrected.');
  }

  function confirmConsolidation() {
    void run(async () => {
      await consolidateParties({
        duplicatePartyId: consolidation.duplicatePartyId,
        survivorPartyId: consolidation.survivorPartyId,
        evidence: buildBasicEvidence(consolidateEvidence),
      });
      setConsolidation({ duplicatePartyId: '', survivorPartyId: '' });
      setConsolidateEvidence(NO_EVIDENCE);
      setConsolidateReview(false);
      close();
      await reload();
    }, 'Parties consolidated.');
  }

  function undoConsolidation(duplicatePartyId: string) {
    void run(async () => {
      await correctConsolidation(duplicatePartyId);
      await reload();
    }, 'Consolidation corrected.');
  }

  const rows: PartyRow[] = [
    ...roster.people.map((person) => ({
      partyId: person.partyId,
      name:
        person.displayName + (person.nameRedacted ? ' — name redacted' : ''),
      kind: 'Person' as const,
      actionName: person.displayName,
      details: person.consolidatedIntoPartyId
        ? [`Consolidated into ${partyLabel(person.consolidatedIntoPartyId)}`]
        : [],
      consolidated: person.consolidatedIntoPartyId !== null,
      startEdit: {
        partyId: person.partyId,
        kind: 'person' as const,
        fullName: person.nameRedacted ? '' : person.displayName,
        legalName: '',
        displayName: '',
      },
    })),
    ...roster.organizations.map((org) => ({
      partyId: org.partyId,
      name: org.displayName ?? org.legalName,
      kind: 'Organization' as const,
      actionName: org.legalName,
      details: [
        `Legal name: ${org.legalName}`,
        ...(org.consolidatedIntoPartyId
          ? [`Consolidated into ${partyLabel(org.consolidatedIntoPartyId)}`]
          : []),
      ],
      consolidated: org.consolidatedIntoPartyId !== null,
      startEdit: {
        partyId: org.partyId,
        kind: 'organization' as const,
        fullName: '',
        legalName: org.legalName,
        displayName: org.displayName ?? '',
      },
    })),
  ];

  const liveContacts = (partyId: string) =>
    roster.contactMethods.filter(
      (contact) =>
        contact.partyId === partyId &&
        !contact.voided &&
        contact.endDay === null,
    ).length;

  const current = (row: PartyRow) =>
    (editor?.kind === 'name' && editor.edit.partyId === row.partyId) ||
    (editor?.kind === 'contacts' && editor.partyId === row.partyId);

  return (
    <>
      <div className="admin-manager__toolbar">
        <div className="roster-buttons">
          <button
            type="button"
            className="btn btn--small btn--secondary"
            aria-expanded={editor?.kind === 'person'}
            onClick={() => setEditor({ kind: 'person' })}
          >
            Add a person
          </button>
          <button
            type="button"
            className="btn btn--small btn--secondary"
            aria-expanded={editor?.kind === 'organization'}
            onClick={() => setEditor({ kind: 'organization' })}
          >
            Add an organization
          </button>
          <button
            type="button"
            className="btn btn--small btn--secondary"
            aria-expanded={editor?.kind === 'consolidate'}
            onClick={() => setEditor({ kind: 'consolidate' })}
          >
            Consolidate duplicates
          </button>
        </div>
        <p className="admin-manager__count">
          {rows.length === 1 ? '1 party' : `${rows.length} parties`}
        </p>
      </div>

      <div className="admin-manager__body">
        <div className="admin-manager__table">
          {rows.length === 0 ? (
            <p className="admin-manager__empty">No parties recorded yet.</p>
          ) : (
            <table className="data-table data-table--stack">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Kind</th>
                  <th scope="col">Details</th>
                  <th scope="col">Contact methods</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const contacts = liveContacts(row.partyId);
                  return (
                    <tr
                      key={row.partyId}
                      aria-current={current(row) ? 'true' : undefined}
                    >
                      <th scope="row" className="data-table__title">
                        {row.name}
                      </th>
                      <td>
                        <span className="data-table__label">Kind</span>{' '}
                        {row.kind}
                      </td>
                      <td>
                        <span className="data-table__label">Details</span>{' '}
                        {row.details.length === 0 ? (
                          '—'
                        ) : (
                          <span>
                            {row.details.map((line) => (
                              <span key={line} className="roster-line">
                                {line}
                              </span>
                            ))}
                          </span>
                        )}
                      </td>
                      <td className="admin-manager__nowrap">
                        <span className="data-table__label">
                          Contact methods
                        </span>{' '}
                        {contacts === 0
                          ? 'None current'
                          : `${contacts} current`}
                      </td>
                      <td className="data-table__actions">
                        <div className="data-table__buttons">
                          <button
                            className="btn btn--small btn--secondary"
                            type="button"
                            aria-label={`Contact methods: ${partyLabel(row.partyId)}`}
                            onClick={() =>
                              setEditor({
                                kind: 'contacts',
                                partyId: row.partyId,
                                name: partyLabel(row.partyId),
                              })
                            }
                          >
                            Contact methods
                          </button>
                          <button
                            className="btn btn--small btn--secondary"
                            type="button"
                            aria-label={`Correct name of ${row.actionName}`}
                            onClick={() => {
                              setNameEvidence(NO_EVIDENCE);
                              setEditor({ kind: 'name', edit: row.startEdit });
                            }}
                          >
                            Correct name
                          </button>
                          {row.consolidated && (
                            <button
                              className="btn btn--small btn--secondary"
                              type="button"
                              aria-label={`Correct consolidation of ${row.actionName}`}
                              onClick={() => undoConsolidation(row.partyId)}
                              disabled={busy}
                            >
                              Correct consolidation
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

        {editor?.kind === 'person' && (
          <RosterEditor
            level={2}
            title="Add a person"
            onClose={close}
            onSubmit={submitPerson}
          >
            <div className="field">
              <label htmlFor="person-name">Full name</label>
              <input
                id="person-name"
                type="text"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                required
                disabled={busy}
              />
            </div>
            <EvidenceFields
              idPrefix="person"
              kinds={BASIC_KINDS}
              value={personEvidence}
              onChange={setPersonEvidence}
              disabled={busy}
            />
            <EditorActions submit="Add person" busy={busy} onCancel={close} />
          </RosterEditor>
        )}

        {editor?.kind === 'organization' && (
          <RosterEditor
            level={2}
            title="Add an organization"
            onClose={close}
            onSubmit={submitOrganization}
          >
            <p className="admin-manager__note">
              Organization names are not unique. A name that matches an existing
              organization is recorded with a warning, never merged.
            </p>
            <div className="field">
              <label htmlFor="org-legal-name">Legal name</label>
              <input
                id="org-legal-name"
                type="text"
                value={orgForm.legalName}
                onChange={(e) =>
                  setOrgForm({ ...orgForm, legalName: e.target.value })
                }
                required
                disabled={busy}
              />
            </div>
            <div className="field">
              <label htmlFor="org-display-name">Display name (optional)</label>
              <input
                id="org-display-name"
                type="text"
                value={orgForm.displayName}
                onChange={(e) =>
                  setOrgForm({ ...orgForm, displayName: e.target.value })
                }
                disabled={busy}
              />
            </div>
            <EvidenceFields
              idPrefix="org"
              kinds={BASIC_KINDS}
              value={orgEvidence}
              onChange={setOrgEvidence}
              disabled={busy}
            />
            <EditorActions
              submit="Add organization"
              busy={busy}
              onCancel={close}
            />
          </RosterEditor>
        )}

        {editor?.kind === 'consolidate' && (
          <RosterEditor
            level={2}
            title="Consolidate duplicates"
            onClose={close}
          >
            <p className="admin-manager__note">
              Choose the duplicate and, separately, the party that survives. The
              survivor is never chosen for you. Consolidation is a one-hop
              pointer between two parties of the same kind, and is refused when
              both are already linked to accounts.
            </p>
            <div className="field">
              <label htmlFor="consolidate-duplicate">Duplicate party</label>
              <select
                id="consolidate-duplicate"
                value={consolidation.duplicatePartyId}
                onChange={(e) => {
                  setConsolidateReview(false);
                  setConsolidation({
                    ...consolidation,
                    duplicatePartyId: e.target.value,
                  });
                }}
                disabled={busy}
              >
                <option value="">— choose the duplicate —</option>
                {partyOptions.map((party) => (
                  <option key={party.id} value={party.id}>
                    {party.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="consolidate-survivor">Surviving party</label>
              <select
                id="consolidate-survivor"
                value={consolidation.survivorPartyId}
                onChange={(e) => {
                  setConsolidateReview(false);
                  setConsolidation({
                    ...consolidation,
                    survivorPartyId: e.target.value,
                  });
                }}
                disabled={busy}
              >
                <option value="">— choose the survivor —</option>
                {partyOptions
                  .filter(
                    (party) => party.id !== consolidation.duplicatePartyId,
                  )
                  .map((party) => (
                    <option key={party.id} value={party.id}>
                      {party.label}
                    </option>
                  ))}
              </select>
            </div>
            <EvidenceFields
              idPrefix="consolidate"
              kinds={BASIC_KINDS}
              value={consolidateEvidence}
              onChange={setConsolidateEvidence}
              disabled={busy}
            />
            {consolidateReview ? (
              <div role="status" className="roster-confirm">
                <p className="roster-confirm__text">
                  <strong>{partyLabel(consolidation.duplicatePartyId)}</strong>{' '}
                  will be consolidated into{' '}
                  <strong>{partyLabel(consolidation.survivorPartyId)}</strong>.
                </p>
                <div className="admin-manager__actions">
                  <button
                    className="btn btn--secondary"
                    type="button"
                    onClick={() => setConsolidateReview(false)}
                    disabled={busy}
                  >
                    Cancel
                  </button>
                  <button
                    className="btn"
                    type="button"
                    onClick={confirmConsolidation}
                    disabled={busy}
                  >
                    Confirm consolidation
                  </button>
                </div>
              </div>
            ) : (
              <div className="admin-manager__actions">
                <button
                  className="btn"
                  type="button"
                  onClick={() => setConsolidateReview(true)}
                  disabled={
                    busy ||
                    consolidation.duplicatePartyId === '' ||
                    consolidation.survivorPartyId === ''
                  }
                >
                  Review consolidation
                </button>
              </div>
            )}
          </RosterEditor>
        )}

        {editor?.kind === 'name' && (
          <RosterEditor
            key={editor.edit.partyId}
            level={2}
            title="Correct a name"
            onClose={close}
            onSubmit={submitNameCorrection}
          >
            {editor.edit.kind === 'person' ? (
              <div className="field">
                <label htmlFor="correct-person-name">Full name</label>
                <input
                  id="correct-person-name"
                  type="text"
                  value={editor.edit.fullName}
                  onChange={(e) =>
                    setEditor({
                      kind: 'name',
                      edit: { ...editor.edit, fullName: e.target.value },
                    })
                  }
                  required
                  disabled={busy}
                />
              </div>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="correct-org-legal">Legal name</label>
                  <input
                    id="correct-org-legal"
                    type="text"
                    value={editor.edit.legalName}
                    onChange={(e) =>
                      setEditor({
                        kind: 'name',
                        edit: { ...editor.edit, legalName: e.target.value },
                      })
                    }
                    required
                    disabled={busy}
                  />
                </div>
                <div className="field">
                  <label htmlFor="correct-org-display">
                    Display name (blank clears it)
                  </label>
                  <input
                    id="correct-org-display"
                    type="text"
                    value={editor.edit.displayName}
                    onChange={(e) =>
                      setEditor({
                        kind: 'name',
                        edit: { ...editor.edit, displayName: e.target.value },
                      })
                    }
                    disabled={busy}
                  />
                </div>
              </>
            )}
            {editor.edit.kind === 'person' && (
              <EvidenceFields
                idPrefix="correct-name"
                kinds={BASIC_KINDS}
                value={nameEvidence}
                onChange={setNameEvidence}
                disabled={busy}
              />
            )}
            <EditorActions
              submit="Save correction"
              busy={busy}
              onCancel={close}
            />
          </RosterEditor>
        )}

        {editor?.kind === 'contacts' && (
          <RosterPane
            key={editor.partyId}
            title={`Contact methods: ${editor.name}`}
            onClose={close}
          >
            <RosterContactMethods
              tools={tools}
              partyId={editor.partyId}
              partyName={editor.name}
              idPrefix="party"
            />
            <p className="admin-manager__note">
              The ledger records that a contact changed and on which channel —
              never the value itself.
            </p>
          </RosterPane>
        )}
      </div>
    </>
  );
}
