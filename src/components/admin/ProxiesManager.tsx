import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchProxies,
  saveProxy,
  deleteProxy,
  fetchLots,
  fetchLotPeople,
  fetchMeetings,
  fetchElections,
} from '../../lib/admin';
import type { LotPeople } from '../../lib/admin';
import type {
  ProxyDetail,
  MeetingSummary,
  ElectionDetail,
  LotSummary,
} from '../../lib/types';
import Alert from '../ui/Alert';
import { useAdminResource } from './useAdminResource';
import { useNewParam } from './useSearchParam';

// The Proxies panel in the Announcements layout (#752, spec #715): the
// recorded proxies as tables, one per occasion, and the editor beside them,
// opened by "New proxy" (`?new`) or a row's Edit.

const emptyProxy = {
  propertyId: '',
  grantorPersonId: '',
  holderName: '',
  holderPersonId: '',
  occasionKind: 'meeting' as 'meeting' | 'election',
  occasionId: '',
};

/** What the editor holds: a new proxy (no id yet), a saved one, or nothing. */
type Editing = { id: string | null } | null;

/** Focus the editor's first field the board may change. */
function focusFirstField(form: HTMLFormElement | null) {
  form
    ?.querySelector<HTMLElement>('select:not(:disabled), input:not(:disabled)')
    ?.focus();
}

export default function ProxiesManager() {
  const {
    data: proxies,
    loading,
    reload,
    busy,
    msg,
    setMsg,
    run,
  } = useAdminResource<ProxyDetail[]>(fetchProxies, []);
  const [form, setForm] = useState(emptyProxy);
  const [editing, setEditing] = useState<Editing>(null);
  const editingId = editing?.id ?? null;
  const creating = editing !== null && editing.id === null;
  const [properties, setProperties] = useState<LotSummary[]>([]);
  // Who may act for each lot — the roster's Lot Authority since #248 part 2,
  // including former holders so a historical paper proxy stays recordable.
  const [lotPeople, setLotPeople] = useState<LotPeople[]>([]);
  const [meetings, setMeetings] = useState<MeetingSummary[]>([]);
  const [elections, setElections] = useState<ElectionDetail[]>([]);

  useEffect(() => {
    fetchLots()
      .then(setProperties)
      .catch(() => {});
    fetchLotPeople()
      .then(setLotPeople)
      .catch(() => {});
    fetchMeetings()
      .then(setMeetings)
      .catch(() => {});
    fetchElections()
      .then(setElections)
      .catch(() => {});
  }, []);

  const newButton = useRef<HTMLButtonElement>(null);
  const editorForm = useRef<HTMLFormElement>(null);
  /** The control that opened the editor, which gets focus when it closes. */
  const opener = useRef<HTMLElement | null>(null);

  const openNew = useCallback(() => {
    setEditing({ id: null });
    setForm(emptyProxy);
  }, []);
  useNewParam({ creating, openNew });

  // Focus follows the editor: into its first open field when it opens or
  // changes record, and back to whatever opened it when it closes (New proxy
  // when that control is gone).
  const editingKey =
    editing === null ? null : editingId === null ? 'new' : `edit:${editingId}`;
  const shownKey = useRef<string | null>(null);
  useEffect(() => {
    const was = shownKey.current;
    shownKey.current = editingKey;
    if (editingKey !== null && editingKey !== was)
      focusFirstField(editorForm.current);
    if (editingKey === null && was !== null) {
      const back = opener.current?.isConnected
        ? opener.current
        : newButton.current;
      back?.focus();
    }
  }, [editingKey]);

  // Grouped by occasion — "who is covered for the March meeting" at a
  // glance, not a flat list. Meetings first (by date desc via the fetch
  // order), then elections, then any proxy whose occasion was deleted.
  const byMeeting = new Map<string, ProxyDetail[]>();
  const byElection = new Map<string, ProxyDetail[]>();
  for (const px of proxies) {
    if (px.meetingId) {
      byMeeting.set(px.meetingId, [...(byMeeting.get(px.meetingId) ?? []), px]);
    } else if (px.electionId) {
      byElection.set(px.electionId, [
        ...(byElection.get(px.electionId) ?? []),
        px,
      ]);
    }
  }
  const knownMeetingIds = new Set(meetings.map((m) => m.id));
  const knownElectionIds = new Set(elections.map((e) => e.id));
  // Proxies whose occasion no longer resolves against the loaded meeting/
  // election lists — the occasion tables CASCADE-delete their proxies, so
  // this should be empty in practice, but a proxy is never silently dropped
  // from the list if it somehow does happen.
  const orphaned = proxies.filter(
    (px) =>
      (px.meetingId != null && !knownMeetingIds.has(px.meetingId)) ||
      (px.electionId != null && !knownElectionIds.has(px.electionId)),
  );
  const groups: { key: string; title: string; rows: ProxyDetail[] }[] = [
    ...meetings
      .filter((m) => byMeeting.has(m.id))
      .map((m) => ({
        key: `meeting-${m.id}`,
        title: `${m.date} — ${m.title}`,
        rows: byMeeting.get(m.id)!,
      })),
    ...elections
      .filter((e) => byElection.has(e.id))
      .map((e) => ({
        key: `election-${e.id}`,
        title: `${e.electionDate} — ${e.title}`,
        rows: byElection.get(e.id)!,
      })),
    ...(orphaned.length > 0
      ? [{ key: 'orphaned', title: 'Unknown occasion', rows: orphaned }]
      : []),
  ];

  const grantorOptions =
    lotPeople.find((l) => l.lotId === form.propertyId)?.persons ?? [];
  // Every Person who has ever held any lot — the holder need not have any
  // connection to the lot whose proxy they hold, so this list is not scoped.
  const allPersons = [
    ...new Map(
      lotPeople.flatMap((l) => l.persons).map((p) => [p.id, p] as const),
    ).values(),
  ];

  // The route deliberately accepts a grantor who no longer holds the lot, so
  // that a historical paper proxy can still be entered. Use is checked on the
  // occasion's day, not against this current-state flag, so explain the
  // distinction without claiming every former grantor's proxy is unusable.
  const selectedGrantor = grantorOptions.find(
    (p) => p.id === form.grantorPersonId,
  );
  const grantorInactive =
    selectedGrantor !== undefined && !selectedGrantor.current;

  // Opening the editor fills the form afresh, so closing clears nothing.
  function close() {
    setEditing(null);
  }

  /** Close the editor if it still holds the proxy `id` (null: a new one)
   * once a write about it lands, not whatever the board opened meanwhile. */
  function closeAfter(id: string | null) {
    setEditing((current) => (current?.id === id ? null : current));
  }

  function startEdit(px: ProxyDetail) {
    setEditing({ id: px.id });
    setForm({
      propertyId: px.propertyId,
      grantorPersonId: px.grantorPersonId,
      holderName: px.holderName,
      holderPersonId: px.holderPersonId ?? '',
      occasionKind: px.meetingId ? 'meeting' : 'election',
      occasionId: px.meetingId ?? px.electionId ?? '',
    });
    setMsg('');
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const done = editingId ? 'Proxy updated.' : 'Proxy recorded.';
    void run(async () => {
      if (editingId) {
        await saveProxy(
          {
            grantorPersonId: form.grantorPersonId,
            holderName: form.holderName,
            holderPersonId: form.holderPersonId || null,
          },
          editingId,
        );
      } else {
        await saveProxy({
          propertyId: form.propertyId,
          grantorPersonId: form.grantorPersonId,
          holderName: form.holderName,
          holderPersonId: form.holderPersonId || null,
          meetingId: form.occasionKind === 'meeting' ? form.occasionId : null,
          electionId: form.occasionKind === 'election' ? form.occasionId : null,
        });
      }
      closeAfter(editingId);
      await reload();
    }, done);
  }

  function remove(px: ProxyDetail) {
    // confirm() BEFORE run() — the run wrapper flips `busy`, and a dialog
    // inside it would hold the whole panel busy while the prompt sits open.
    if (!window.confirm(`Delete the proxy for ${px.address}?`)) return;
    void run(async () => {
      await deleteProxy(px.id);
      closeAfter(px.id);
      await reload();
    }, 'Proxy deleted.');
  }

  const isError = msg.startsWith('Error:');
  const editingProxy = proxies.find((px) => px.id === editingId);

  return (
    <div className="admin-manager">
      <div className="admin-manager__head">
        <div>
          <p className="admin-page__eyebrow">Governance</p>
          <h1 className="admin-page__title">Proxies</h1>
        </div>
        <button
          ref={newButton}
          type="button"
          className="btn"
          onClick={(e) => {
            // Already creating: what was typed stays, and focus goes back to
            // it. Otherwise this button opened the editor, and takes focus
            // back when it closes.
            if (creating) {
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
          New proxy
        </button>
      </div>
      <p className="admin-manager__note">
        Paper proxy assignments recorded against a meeting or an election — who
        stands in for a lot, and for which occasion. A lot may have at most one
        proxy per occasion.
      </p>

      {msg && <Alert tone={isError ? 'danger' : 'success'}>{msg}</Alert>}

      <div className="admin-manager__body">
        <div className="admin-registers">
          {loading ? (
            <div className="admin-manager__table">
              <p className="admin-manager__empty">Loading…</p>
            </div>
          ) : proxies.length === 0 ? (
            <div className="admin-manager__table">
              <p className="admin-manager__empty">No proxies recorded yet.</p>
            </div>
          ) : (
            groups.map((group) => (
              <section
                key={group.key}
                className="admin-registers__section"
                aria-labelledby={`proxies-${group.key}`}
              >
                <h2
                  id={`proxies-${group.key}`}
                  className="admin-registers__title"
                >
                  {group.title}
                </h2>
                <div className="admin-manager__table">
                  <table className="data-table data-table--stack">
                    <thead>
                      <tr>
                        <th scope="col">Lot</th>
                        <th scope="col">Grantor</th>
                        <th scope="col">Proxy holder</th>
                        <th scope="col">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.rows.map((px) => (
                        <tr
                          key={px.id}
                          aria-current={
                            editingId === px.id ? 'true' : undefined
                          }
                        >
                          <th scope="row" className="data-table__title">
                            {px.address}
                          </th>
                          <td>
                            <span className="data-table__label">Grantor</span>{' '}
                            {px.grantorName}
                          </td>
                          <td>
                            <span className="data-table__label">
                              Proxy holder
                            </span>{' '}
                            {px.holderName}
                          </td>
                          <td className="data-table__actions">
                            <div className="data-table__buttons">
                              <button
                                type="button"
                                className="btn btn--small btn--secondary"
                                aria-label={`Edit proxy for ${px.address}`}
                                onClick={(e) => {
                                  opener.current = e.currentTarget;
                                  startEdit(px);
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn--small btn--quiet btn--danger-text"
                                aria-label={`Delete proxy for ${px.address}`}
                                onClick={() => remove(px)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))
          )}
        </div>

        {editing !== null && (
          <form
            ref={editorForm}
            className="admin-manager__editor"
            aria-label={
              editingId
                ? `Edit proxy for ${editingProxy?.address ?? 'a lot'}`
                : 'New proxy'
            }
            onSubmit={submit}
          >
            <div className="admin-manager__editor-head">
              <h2 className="admin-manager__editor-title">
                {editingId ? 'Edit proxy' : 'New proxy'}
              </h2>
              <button
                type="button"
                className="btn btn--secondary btn--icon"
                aria-label="Close the editor"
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
            {editingId && (
              <p className="admin-manager__note">
                A recorded proxy keeps its occasion and lot; delete it and
                record a new one to change either.
              </p>
            )}

            <div className="admin-manager__pair">
              <div className="field">
                <label htmlFor="proxy-occasion-kind">Occasion type</label>
                <select
                  id="proxy-occasion-kind"
                  value={form.occasionKind}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      occasionKind: e.target.value as 'meeting' | 'election',
                      occasionId: '',
                    })
                  }
                  disabled={busy || editingId !== null}
                >
                  <option value="meeting">Meeting</option>
                  <option value="election">Election</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="proxy-occasion">
                  {form.occasionKind === 'meeting' ? 'Meeting' : 'Election'}
                </label>
                <select
                  id="proxy-occasion"
                  value={form.occasionId}
                  onChange={(e) =>
                    setForm({ ...form, occasionId: e.target.value })
                  }
                  required
                  disabled={busy || editingId !== null}
                >
                  <option value="">— choose —</option>
                  {form.occasionKind === 'meeting'
                    ? meetings
                        // Only member meetings take proxies — the route 409s
                        // a board-body meeting (PR 7a); the grouped record
                        // tables are deliberately NOT filtered, so a legacy
                        // row never vanishes from view.
                        .filter((m) => m.body === 'member')
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.date} — {m.title}
                          </option>
                        ))
                    : elections.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.electionDate} — {e.title}
                        </option>
                      ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="proxy-property">Lot</label>
              <select
                id="proxy-property"
                value={form.propertyId}
                onChange={(e) =>
                  setForm({
                    ...form,
                    propertyId: e.target.value,
                    grantorPersonId: '',
                  })
                }
                required
                disabled={busy || editingId !== null}
              >
                <option value="">— choose a lot —</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.address}
                    {p.unit ? ` ${p.unit}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="proxy-grantor">
                Grantor (owner or representative)
              </label>
              <select
                id="proxy-grantor"
                value={form.grantorPersonId}
                onChange={(e) =>
                  setForm({ ...form, grantorPersonId: e.target.value })
                }
                required
                disabled={!form.propertyId}
              >
                <option value="">— choose a person —</option>
                {grantorOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.fullName}
                    {o.current ? '' : ' (no longer holds this lot)'}
                  </option>
                ))}
              </select>
            </div>
            {grantorInactive && (
              <Alert tone="warning">
                {selectedGrantor?.fullName} does not currently hold authority
                for this lot. The proxy can still be recorded for the paper
                record. When it is used, the server checks whether they held
                authority on that occasion&apos;s date.
              </Alert>
            )}
            <div className="field">
              <label htmlFor="proxy-holder-name">Proxy holder name</label>
              <input
                id="proxy-holder-name"
                type="text"
                value={form.holderName}
                onChange={(e) =>
                  setForm({ ...form, holderName: e.target.value })
                }
                required
              />
            </div>
            <div className="field">
              <label htmlFor="proxy-holder-owner">
                Holder is also on the roster (optional)
              </label>
              <select
                id="proxy-holder-owner"
                value={form.holderPersonId}
                onChange={(e) =>
                  setForm({ ...form, holderPersonId: e.target.value })
                }
              >
                <option value="">— none —</option>
                {allPersons.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div className="admin-manager__actions">
              <button className="btn" type="submit" disabled={busy}>
                {busy ? 'Saving…' : editingId ? 'Save changes' : 'Add proxy'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
