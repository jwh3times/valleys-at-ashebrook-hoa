import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchAccessGrants,
  fetchBoardService,
  fetchPersonLinks,
  fetchRoster,
  grantAccess,
  manualVerifyPersonLink,
  revokeAccess,
  unlinkPersonLink,
} from '../../lib/roster-admin';
import type {
  AccessGrantRow,
  BoardServiceTermRow,
  GrantType,
  IdentityEvidence,
  ManualVerifyReason,
  PersonLinkEndReason,
  PersonLinkRow,
  RosterPersonRow,
} from '../../lib/roster-admin';
import Alert from '../ui/Alert';
import StatusBadge from '../ui/StatusBadge';
import { useAdminResource } from './useAdminResource';
import { useNewParam } from './useSearchParam';

// ADR 0022 phase 3e (#221): the Access surface of the new model — the stored
// Access Grants authorization reads after the cutover, and the Person Links
// they hang off. Everything here goes through src/lib/roster-admin.ts; this
// panel never names a table and never fetches directly.
//
// In the Announcements layout since #752 (spec #715): the two registers as
// tables, and one editor beside them, opened by "New access grant" (`?new`)
// or by the Person links table's "Verify by hand".

/** The two registers load together: ending a Person Link also ends every grant
 * it supported, so a write to either can change both. */
interface AccessRegisters {
  grants: AccessGrantRow[];
  links: PersonLinkRow[];
}

async function loadRegisters(): Promise<AccessRegisters> {
  const [grants, links] = await Promise.all([
    fetchAccessGrants(),
    fetchPersonLinks(),
  ]);
  return { grants, links };
}

const GRANT_TYPES: { value: GrantType; label: string }[] = [
  { value: 'board', label: 'Board access' },
  { value: 'system_admin', label: 'System administration' },
];

const MANUAL_VERIFY_REASONS: { value: ManualVerifyReason; label: string }[] = [
  { value: 'manual_board_decision', label: 'Manual board decision' },
  { value: 'migration_reverification', label: 'Migration re-verification' },
];

// `self_unlink` is deliberately absent from PersonLinkEndReason itself — it
// belongs to the applicant's own unlink route — so this list is simply every
// reason the type allows, and a typo here is a compile error.
const END_REASONS: { value: PersonLinkEndReason; label: string }[] = [
  { value: 'account_replaced', label: 'Account replaced' },
  { value: 'no_longer_qualifies', label: 'No longer qualifies' },
  { value: 'suspected_compromise', label: 'Suspected compromise' },
  { value: 'recorded_in_error', label: 'Recorded in error' },
  { value: 'resident_request', label: 'Resident request' },
];

/** Manual verification REQUIRES evidence, and each kind but observation
 * carries its own locator column — hence the per-kind label. */
const EVIDENCE_KINDS: {
  value: IdentityEvidence['kind'];
  label: string;
  locator: string | null;
}[] = [
  {
    value: 'operator_observation',
    label: 'Operator observation',
    locator: null,
  },
  { value: 'document', label: 'Document', locator: 'Document ID' },
  { value: 'meeting', label: 'Meeting', locator: 'Meeting ID' },
  { value: 'request', label: 'Request', locator: 'Request ID' },
  {
    value: 'external',
    label: 'External reference',
    locator: 'External reference',
  },
];

function buildEvidence(
  kind: IdentityEvidence['kind'],
  reference: string,
): IdentityEvidence | null {
  switch (kind) {
    case 'operator_observation':
      return { kind };
    case 'document':
      return reference ? { kind, documentId: reference } : null;
    case 'meeting':
      return reference ? { kind, meetingId: reference } : null;
    case 'request':
      return reference ? { kind, requestId: reference } : null;
    case 'external':
      return reference ? { kind, externalReference: reference } : null;
  }
}

/** These routes return epoch milliseconds, not the ISO strings the legacy
 * admin API returns. Rendered in the reader's local time. */
function formatMs(ms: number | null): string {
  if (ms === null) return '—';
  return new Date(ms).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function termLabel(t: BoardServiceTermRow): string {
  const lot = t.qualifyingLotAddress ?? 'no qualifying lot';
  return `${t.personName} — ${lot} (${t.startDay} → ${t.scheduledEndDay})`;
}

/** Focus the editor's first field. */
function focusFirstField(form: HTMLFormElement | null) {
  form
    ?.querySelector<HTMLElement>('select:not(:disabled), input:not(:disabled)')
    ?.focus();
}

const emptyGrantForm = {
  accountId: '',
  grantType: 'board' as GrantType,
  qualifyingBoardTermId: '',
};

const emptyVerifyForm = {
  accountId: '',
  personId: '',
  reason: 'manual_board_decision' as ManualVerifyReason,
  evidenceKind: '' as IdentityEvidence['kind'] | '',
  evidenceReference: '',
};

/** What the editor holds: a new grant, a manual verification, or nothing. */
type Editing = 'grant' | 'link' | null;

export default function AccessPanel() {
  const {
    data: registers,
    loading,
    reload,
    busy,
    msg,
    setMsg,
    run,
  } = useAdminResource<AccessRegisters>(loadRegisters, {
    grants: [],
    links: [],
  });

  const [editing, setEditing] = useState<Editing>(null);
  const [grantForm, setGrantForm] = useState(emptyGrantForm);
  const [verifyForm, setVerifyForm] = useState(emptyVerifyForm);
  const [endReasons, setEndReasons] = useState<Record<string, string>>({});

  // Pickers. Both are loaded separately from the registers so that a failure
  // reading the roster or board service still leaves the registers — and
  // revoke/unlink — usable.
  const [terms, setTerms] = useState<BoardServiceTermRow[]>([]);
  const [people, setPeople] = useState<RosterPersonRow[]>([]);
  useEffect(() => {
    fetchBoardService()
      .then((detail) => setTerms(detail.terms))
      .catch(() => {});
    fetchRoster()
      .then((roster) => setPeople(roster.people))
      .catch(() => {});
  }, []);

  const newButton = useRef<HTMLButtonElement>(null);
  const editorForm = useRef<HTMLFormElement>(null);
  /** The control that opened the editor, which gets focus when it closes. */
  const opener = useRef<HTMLElement | null>(null);

  const openNew = useCallback(() => {
    setEditing('grant');
    setGrantForm(emptyGrantForm);
  }, []);
  useNewParam({ creating: editing === 'grant', openNew });

  // Focus follows the editor: into its first field when it opens or changes
  // form, and back to whatever opened it when it closes.
  const shownKey = useRef<Editing>(null);
  useEffect(() => {
    const was = shownKey.current;
    shownKey.current = editing;
    if (editing !== null && editing !== was)
      focusFirstField(editorForm.current);
    if (editing === null && was !== null) {
      const back = opener.current?.isConnected
        ? opener.current
        : newButton.current;
      back?.focus();
    }
  }, [editing]);

  /** Open one of the two forms from `from`, keeping what was typed in it. */
  function open(form: 'grant' | 'link', from: HTMLElement) {
    if (editing === form) {
      focusFirstField(editorForm.current);
      return;
    }
    opener.current = from;
    if (form === 'grant') setGrantForm(emptyGrantForm);
    else setVerifyForm(emptyVerifyForm);
    setEditing(form);
  }

  // Each form starts afresh when `open` opens it, so closing clears nothing.
  function close() {
    setEditing(null);
  }

  /** Close `form` after its write, unless the board has opened the other
   * form while the write was in flight. */
  function closeAfter(form: 'grant' | 'link') {
    setEditing((current) => (current === form ? null : current));
  }

  // A board grant hangs off a term that is still live or scheduled; an ended,
  // cancelled, or voided term cannot qualify one, and the route re-checks the
  // whole account → link → term chain anyway.
  const termOptions = terms.filter(
    (t) => !t.voided && t.cancelledDay === null && t.actualEndDay === null,
  );
  // Manual verification links an EXISTING Person and refuses a consolidated
  // one, so a consolidated party is never offered.
  const personOptions = people.filter(
    (p) => p.consolidatedIntoPartyId === null,
  );

  // Account ids are opaque, so the two registers double as the directory of
  // accounts the board has already seen — offered as suggestions, never as a
  // closed list (a brand-new account appears in neither).
  const knownAccounts = new Map<string, string>();
  for (const g of registers.grants) {
    if (!knownAccounts.has(g.accountId)) {
      knownAccounts.set(g.accountId, g.accountEmail ?? '');
    }
  }
  for (const l of registers.links) {
    if (!knownAccounts.has(l.accountId)) {
      knownAccounts.set(l.accountId, l.accountEmail ?? '');
    }
  }

  function submitGrant(e: React.FormEvent) {
    e.preventDefault();
    const accountId = grantForm.accountId.trim();
    if (!accountId) {
      setMsg('Error: Enter the account this grant is for.');
      return;
    }
    if (grantForm.grantType === 'board' && !grantForm.qualifyingBoardTermId) {
      setMsg('Error: Choose the board term that qualifies this grant.');
      return;
    }
    void run(async () => {
      await grantAccess(
        grantForm.grantType === 'board'
          ? {
              accountId,
              grantType: 'board',
              qualifyingBoardTermId: grantForm.qualifyingBoardTermId,
            }
          : // A system administration grant refuses a qualifying term, so the
            // key is omitted rather than sent empty.
            { accountId, grantType: 'system_admin' },
      );
      closeAfter('grant');
      await reload();
    }, 'Access granted.');
  }

  function revoke(g: AccessGrantRow) {
    void run(async () => {
      await revokeAccess(g.id);
      await reload();
    }, 'Access revoked.');
  }

  function submitVerify(e: React.FormEvent) {
    e.preventDefault();
    const accountId = verifyForm.accountId.trim();
    if (!accountId) {
      setMsg('Error: Enter the account to link.');
      return;
    }
    if (!verifyForm.personId) {
      setMsg('Error: Choose the person this account belongs to.');
      return;
    }
    if (verifyForm.evidenceKind === '') {
      setMsg('Error: Evidence is required to record a manual verification.');
      return;
    }
    const evidence = buildEvidence(
      verifyForm.evidenceKind,
      verifyForm.evidenceReference.trim(),
    );
    if (!evidence) {
      setMsg('Error: Enter the reference for the evidence you chose.');
      return;
    }
    void run(async () => {
      await manualVerifyPersonLink({
        accountId,
        personId: verifyForm.personId,
        reason: verifyForm.reason,
        evidence,
      });
      closeAfter('link');
      await reload();
    }, 'Person link recorded.');
  }

  function unlink(l: PersonLinkRow) {
    const endReason = endReasons[l.id];
    if (!endReason) {
      setMsg('Error: Choose why this link is ending.');
      return;
    }
    void run(async () => {
      await unlinkPersonLink({
        linkId: l.id,
        endReason: endReason as PersonLinkEndReason,
      });
      setEndReasons({ ...endReasons, [l.id]: '' });
      await reload();
    }, 'Person link ended.');
  }

  /** A grant's term rendered as the picker renders it, falling back to the
   * bare id when the board-service read is unavailable. */
  function qualifyingTerm(termId: string): string {
    const term = terms.find((t) => t.id === termId);
    return term ? termLabel(term) : termId;
  }

  const evidenceLocator =
    EVIDENCE_KINDS.find((k) => k.value === verifyForm.evidenceKind)?.locator ??
    null;
  const isError = msg.startsWith('Error:');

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
          <p className="admin-page__eyebrow">People and access</p>
          <h1 className="admin-page__title">Access</h1>
        </div>
        <button
          ref={newButton}
          type="button"
          className="btn"
          onClick={(e) => open('grant', e.currentTarget)}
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
          New access grant
        </button>
      </div>
      <p className="admin-manager__note">
        The Access Grants that authorization reads, and the Person Links each
        grant hangs off. A board grant is an access level, not board service:
        the term that qualifies it is recorded on the Board service panel.
      </p>

      {msg && <Alert tone={isError ? 'danger' : 'success'}>{msg}</Alert>}

      <datalist id="access-accounts">
        {[...knownAccounts].map(([id, email]) => (
          <option key={id} value={id}>
            {email}
          </option>
        ))}
      </datalist>

      <div className="admin-manager__body">
        <div className="admin-registers">
          <section
            className="admin-registers__section"
            aria-labelledby="access-grants"
          >
            <h2 id="access-grants" className="admin-registers__title">
              Access grants
            </h2>
            <p className="admin-manager__note">
              Board Access is never implicit — a grant is recorded here or it
              does not exist. A board grant names the board term that qualifies
              it; a system administration grant is taken by a System
              Administrator, and the last one cannot be revoked.
            </p>
            <div className="admin-manager__table">
              {loading ? (
                <p className="admin-manager__empty">Loading…</p>
              ) : registers.grants.length === 0 ? (
                <p className="admin-manager__empty">
                  No access grants recorded.
                </p>
              ) : (
                <table className="data-table data-table--stack">
                  <thead>
                    <tr>
                      <th scope="col">Account</th>
                      <th scope="col">Access</th>
                      <th scope="col">Status</th>
                      <th scope="col">Started</th>
                      <th scope="col">Ended</th>
                      <th scope="col">Qualifying term</th>
                      <th scope="col">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {registers.grants.map((g) => (
                      <tr key={g.id}>
                        <th scope="row" className="data-table__title">
                          {g.accountEmail ?? g.accountId}
                        </th>
                        <td>
                          <span className="data-table__label">Access</span>{' '}
                          {GRANT_TYPES.find((t) => t.value === g.grantType)
                            ?.label ?? g.grantType}
                        </td>
                        <td className="admin-manager__nowrap">
                          <span className="data-table__label">Status</span>{' '}
                          <StatusBadge tone={g.live ? 'success' : 'ended'}>
                            {g.live ? 'Live' : 'Ended'}
                          </StatusBadge>
                        </td>
                        <td>
                          <span className="data-table__label">Started</span>{' '}
                          {formatMs(g.startedAt)}
                          {g.grantReason ? ` (${g.grantReason})` : ''}
                        </td>
                        <td>
                          <span className="data-table__label">Ended</span>{' '}
                          {g.live
                            ? '—'
                            : `${formatMs(g.endedAt)}${
                                g.endReason ? ` (${g.endReason})` : ''
                              }`}
                        </td>
                        <td>
                          <span className="data-table__label">
                            Qualifying term
                          </span>{' '}
                          {g.qualifyingBoardTermId
                            ? qualifyingTerm(g.qualifyingBoardTermId)
                            : 'None'}
                        </td>
                        <td className="data-table__actions">
                          {g.live && (
                            <div className="data-table__buttons">
                              <button
                                type="button"
                                className="btn btn--small btn--quiet btn--danger-text"
                                aria-label={`Revoke ${g.grantType} grant for ${
                                  g.accountEmail ?? g.accountId
                                }`}
                                onClick={() => revoke(g)}
                              >
                                Revoke
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>

          <section
            className="admin-registers__section"
            aria-labelledby="access-person-links"
          >
            <div className="admin-manager__head">
              <h2 id="access-person-links" className="admin-registers__title">
                Person links
              </h2>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={(e) => open('link', e.currentTarget)}
              >
                Verify by hand
              </button>
            </div>
            <p className="admin-manager__note">
              Which account belongs to which person, and how that was proved.
              Manual verification links an existing person — it never creates
              one — and unlinking also ends every access grant the link
              supported.
            </p>
            <div className="admin-manager__table">
              {loading ? (
                <p className="admin-manager__empty">Loading…</p>
              ) : registers.links.length === 0 ? (
                <p className="admin-manager__empty">
                  No person links recorded.
                </p>
              ) : (
                <table className="data-table data-table--stack">
                  <thead>
                    <tr>
                      <th scope="col">Account</th>
                      <th scope="col">Person</th>
                      <th scope="col">Status</th>
                      <th scope="col">Verified</th>
                      <th scope="col">Linked</th>
                      <th scope="col">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {registers.links.map((l) => (
                      <tr key={l.id}>
                        <th scope="row" className="data-table__title">
                          {l.accountEmail ?? l.accountName ?? l.accountId}
                        </th>
                        <td>
                          <span className="data-table__label">Person</span>{' '}
                          {l.personDisplayName}
                        </td>
                        <td className="admin-manager__nowrap">
                          <span className="data-table__label">Status</span>{' '}
                          <StatusBadge tone={l.current ? 'success' : 'ended'}>
                            {l.current ? 'Current' : 'Ended'}
                          </StatusBadge>
                        </td>
                        <td>
                          <span className="data-table__label">Verified</span>{' '}
                          {l.verification.method}
                          {l.verification.reason
                            ? ` (${l.verification.reason})`
                            : ''}{' '}
                          on {formatMs(l.verification.verifiedAt)}
                        </td>
                        <td>
                          <span className="data-table__label">Linked</span>{' '}
                          {formatMs(l.startedAt)}
                          {l.current
                            ? ''
                            : ` · Ended ${formatMs(l.endedAt)}${
                                l.endReason ? ` (${l.endReason})` : ''
                              }`}
                        </td>
                        <td className="data-table__actions">
                          {l.current && (
                            <div className="data-table__buttons admin-registers__buttons">
                              <label
                                htmlFor={`end-reason-${l.id}`}
                                className="sr-only"
                              >
                                {`End reason for ${l.accountEmail ?? l.accountId}`}
                              </label>
                              <select
                                id={`end-reason-${l.id}`}
                                className="input admin-registers__control"
                                value={endReasons[l.id] ?? ''}
                                onChange={(e) =>
                                  setEndReasons({
                                    ...endReasons,
                                    [l.id]: e.target.value,
                                  })
                                }
                              >
                                <option value="">— end reason —</option>
                                {END_REASONS.map((r) => (
                                  <option key={r.value} value={r.value}>
                                    {r.label}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                className="btn btn--small btn--quiet btn--danger-text"
                                aria-label={`Unlink ${l.accountEmail ?? l.accountId}`}
                                onClick={() => unlink(l)}
                              >
                                Unlink
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </div>

        {editing === 'grant' && (
          <form
            ref={editorForm}
            className="admin-manager__editor"
            aria-label="Grant access"
            onSubmit={submitGrant}
          >
            <div className="admin-manager__editor-head">
              <h2 className="admin-manager__editor-title">Grant access</h2>
              {closeButton}
            </div>
            <div className="field">
              <label htmlFor="grant-account">Account ID to grant</label>
              <input
                id="grant-account"
                type="text"
                list="access-accounts"
                value={grantForm.accountId}
                onChange={(e) =>
                  setGrantForm({ ...grantForm, accountId: e.target.value })
                }
              />
            </div>
            <div className="field">
              <label htmlFor="grant-type">Grant type</label>
              <select
                id="grant-type"
                value={grantForm.grantType}
                onChange={(e) =>
                  setGrantForm({
                    ...grantForm,
                    grantType: e.target.value as GrantType,
                    qualifyingBoardTermId: '',
                  })
                }
              >
                {GRANT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            {grantForm.grantType === 'board' && (
              <div className="field">
                <label htmlFor="grant-term">Qualifying board term</label>
                <select
                  id="grant-term"
                  value={grantForm.qualifyingBoardTermId}
                  onChange={(e) =>
                    setGrantForm({
                      ...grantForm,
                      qualifyingBoardTermId: e.target.value,
                    })
                  }
                >
                  <option value="">— choose a term —</option>
                  {termOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {termLabel(t)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="admin-manager__actions">
              <button className="btn" type="submit" disabled={busy}>
                {busy ? 'Working…' : 'Grant access'}
              </button>
            </div>
          </form>
        )}

        {editing === 'link' && (
          <form
            ref={editorForm}
            className="admin-manager__editor"
            aria-label="Verify by hand"
            onSubmit={submitVerify}
          >
            <div className="admin-manager__editor-head">
              <h2 className="admin-manager__editor-title">Verify by hand</h2>
              {closeButton}
            </div>
            <div className="field">
              <label htmlFor="verify-account">Account ID to link</label>
              <input
                id="verify-account"
                type="text"
                list="access-accounts"
                value={verifyForm.accountId}
                onChange={(e) =>
                  setVerifyForm({ ...verifyForm, accountId: e.target.value })
                }
              />
            </div>
            <div className="field">
              <label htmlFor="verify-person">Person</label>
              <select
                id="verify-person"
                value={verifyForm.personId}
                onChange={(e) =>
                  setVerifyForm({ ...verifyForm, personId: e.target.value })
                }
              >
                <option value="">— choose a person —</option>
                {personOptions.map((p) => (
                  <option key={p.partyId} value={p.partyId}>
                    {p.displayName}
                  </option>
                ))}
              </select>
            </div>
            <div className="admin-manager__pair">
              <div className="field">
                <label htmlFor="verify-reason">Reason</label>
                <select
                  id="verify-reason"
                  value={verifyForm.reason}
                  onChange={(e) =>
                    setVerifyForm({
                      ...verifyForm,
                      reason: e.target.value as ManualVerifyReason,
                    })
                  }
                >
                  {MANUAL_VERIFY_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="verify-evidence">Evidence (required)</label>
                <select
                  id="verify-evidence"
                  value={verifyForm.evidenceKind}
                  onChange={(e) =>
                    setVerifyForm({
                      ...verifyForm,
                      evidenceKind: e.target.value as
                        IdentityEvidence['kind'] | '',
                      evidenceReference: '',
                    })
                  }
                >
                  <option value="">— choose evidence —</option>
                  {EVIDENCE_KINDS.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {evidenceLocator && (
              <div className="field">
                <label htmlFor="verify-evidence-ref">{evidenceLocator}</label>
                <input
                  id="verify-evidence-ref"
                  type="text"
                  value={verifyForm.evidenceReference}
                  onChange={(e) =>
                    setVerifyForm({
                      ...verifyForm,
                      evidenceReference: e.target.value,
                    })
                  }
                />
              </div>
            )}
            <div className="admin-manager__actions">
              <button className="btn" type="submit" disabled={busy}>
                {busy ? 'Working…' : 'Record person link'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
