import { useState } from 'react';
import {
  deleteAnnouncement,
  fetchAdminAnnouncements,
  saveAnnouncement,
  type AnnouncementFields,
} from '../../lib/admin';
import {
  ACTIONS_OFFERED,
  INCOMPLETE_ANNOUNCEMENT,
  announcementStateLabel,
  needsEveryField,
} from '../../lib/announcements';
import { associationDateIso, formatDate } from '../../lib/format';
import {
  ANNOUNCEMENT_CATEGORIES,
  announcementCategoryLabel,
  type AdminAnnouncement,
  type AnnouncementAction,
  type AnnouncementState,
} from '../../lib/types';
import { useAdminResource } from './useAdminResource';
import { EditParamNotice, useEditParam } from './useEditParam';

type Form = AnnouncementFields & { publishOn: string };

/**
 * Blank until the board chooses: no category defaults to General (#728) and no
 * visibility to Public (#729). A draft may keep any blank but the title.
 */
const empty: Form = {
  title: '',
  body: '',
  pinned: false,
  visibility: '',
  category: '',
  publishOn: '',
};

/** Each action's button; Save on a draft reads Save draft. */
const LABELS: Record<AnnouncementAction, string> = {
  save: 'Save',
  publish: 'Publish now',
  schedule: 'Schedule',
  draft: 'Back to draft',
  unpublish: 'Unpublish',
};

function labelFor(action: AnnouncementAction, state: AnnouncementState) {
  return action === 'save' && state === 'draft' ? 'Save draft' : LABELS[action];
}

const DONE: Record<AnnouncementAction, string> = {
  save: 'Announcement saved.',
  publish: 'Announcement published.',
  schedule: 'Announcement scheduled.',
  draft: 'Announcement moved back to draft.',
  unpublish: 'Announcement unpublished.',
};

export default function AnnouncementsManager() {
  const {
    data: items,
    loading,
    loadError,
    reload,
    busy,
    msg,
    setMsg,
    run,
  } = useAdminResource<AdminAnnouncement[]>(fetchAdminAnnouncements, []);
  const [form, setForm] = useState<Form>(empty);
  const [editing, setEditing] = useState<AdminAnnouncement | null>(null);
  const state = editing?.state ?? 'draft';

  function startEdit(a: AdminAnnouncement) {
    setEditing(a);
    setForm({
      title: a.title,
      body: a.body ?? '',
      pinned: a.pinned,
      visibility: a.visibility ?? '',
      category: a.category ?? '',
      publishOn: '',
    });
    setMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function reset() {
    setEditing(null);
    setForm(empty);
  }

  const editNotice = useEditParam({
    items,
    loading,
    loadFailed: loadError !== '',
    editingId: editing?.id ?? null,
    open: startEdit,
  });

  async function act(chosen: AnnouncementAction) {
    // Picking today to schedule is the same as Publish now (spec #715).
    const today = associationDateIso();
    const action =
      chosen === 'schedule' && form.publishOn === today ? 'publish' : chosen;
    if (!form.title.trim()) {
      setMsg('Error: An announcement needs a title.');
      return;
    }
    if (
      needsEveryField(action, state) &&
      (!form.body.trim() || !form.visibility || !form.category)
    ) {
      setMsg(`Error: ${INCOMPLETE_ANNOUNCEMENT}.`);
      return;
    }
    if (action === 'schedule' && !(form.publishOn > today)) {
      setMsg('Error: Choose a day to schedule it for: today or later.');
      return;
    }
    const { publishOn, ...fields } = form;
    await run(async () => {
      await saveAnnouncement(
        action,
        action === 'schedule' ? { ...fields, publishOn } : fields,
        editing?.id,
      );
      reset();
      await reload();
    }, DONE[action]);
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this announcement? This cannot be undone.')) return;
    await deleteAnnouncement(id);
    await reload();
  }

  const isError = msg.startsWith('Error:');
  const offered = ACTIONS_OFFERED[state];

  return (
    <div className="admin-panel">
      <div className="admin-bar">
        <h1>Announcements</h1>
      </div>
      <p className="admin-panel__intro">
        Announcements appear on the Home and Announcements pages once they are
        published. Save a draft with just a title and finish it later, publish
        it now, or schedule it to go up at midnight on a later day. Use the
        Visibility field to control who sees each one: Public (everyone),
        Homeowners only, or Board only.
      </p>

      {msg && (
        <div
          className={
            isError
              ? 'form-message form-message--error'
              : 'form-message form-message--success'
          }
          role={isError ? 'alert' : undefined}
        >
          {msg}
        </div>
      )}
      <EditParamNotice notice={editNotice} />

      <form
        className="panel-card"
        onSubmit={(e) => {
          // Enter in a field takes the first action: Save draft, or Save.
          e.preventDefault();
          void act(offered[0]);
        }}
        style={{ marginBottom: '26px' }}
      >
        <div className="panel-editor__title">
          {editing ? 'Edit Announcement' : 'New Announcement'}
        </div>
        <div className="field">
          <label htmlFor="announcement-title">Title</label>
          <input
            id="announcement-title"
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Announcement title"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="announcement-body">Message</label>
          <textarea
            id="announcement-body"
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            placeholder="Write the announcement…"
          />
        </div>
        <label className="admin-check" style={{ marginBottom: '18px' }}>
          <input
            type="checkbox"
            checked={form.pinned}
            onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
          />
          <span className="admin-check__mark" aria-hidden="true" />
          Pin to top
        </label>
        <div className="field-grid" style={{ marginBottom: '18px' }}>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor="announcement-visibility">Visibility</label>
            <select
              id="announcement-visibility"
              value={form.visibility}
              onChange={(e) =>
                setForm({
                  ...form,
                  visibility: e.target.value as Form['visibility'],
                })
              }
            >
              <option value="" disabled>
                Choose who can see it
              </option>
              <option value="public">Public</option>
              <option value="homeowner">Homeowners only</option>
              <option value="board">Board only</option>
            </select>
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor="announcement-category">Category</label>
            <select
              id="announcement-category"
              value={form.category}
              onChange={(e) =>
                setForm({
                  ...form,
                  category: e.target.value as Form['category'],
                })
              }
            >
              <option value="" disabled>
                Choose a category
              </option>
              {ANNOUNCEMENT_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        {state === 'draft' && (
          <div className="field" style={{ marginBottom: '18px' }}>
            <label htmlFor="announcement-publish-on">Schedule for</label>
            <input
              id="announcement-publish-on"
              type="date"
              value={form.publishOn}
              min={associationDateIso()}
              onChange={(e) => setForm({ ...form, publishOn: e.target.value })}
            />
          </div>
        )}
        <div className="btn-row">
          {offered.map((action, i) => (
            <button
              key={action}
              type="button"
              className={
                i === 0 ? 'btn btn--small' : 'btn btn--outline btn--small'
              }
              disabled={busy}
              onClick={() => void act(action)}
            >
              {labelFor(action, state)}
            </button>
          ))}
          {editing && (
            <button
              type="button"
              className="btn btn--outline btn--small"
              onClick={reset}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="panel-list">
        {loading ? (
          <p className="loading panel-pad">Loading…</p>
        ) : items.length === 0 ? (
          <p className="muted panel-pad">None yet.</p>
        ) : (
          items.map((a) => (
            <div key={a.id} className="list-row">
              <div className="admin-row-date">
                {a.publishOn ? formatDate(a.publishOn) : '—'}
              </div>
              <div className="admin-row-main">
                <div className="admin-row-title">
                  {a.title}
                  {a.pinned && <span className="pinned-badge">Pinned</span>}
                </div>
                <div className="admin-row-sub">
                  <span className="badge">{announcementStateLabel(a)}</span>{' '}
                  {a.category
                    ? announcementCategoryLabel(a.category)
                    : 'No category'}
                </div>
                {a.body && <div className="admin-row-sub">{a.body}</div>}
              </div>
              <div className="row-actions">
                <button
                  className="row-link"
                  aria-label={`Edit announcement: ${a.title}`}
                  onClick={() => startEdit(a)}
                >
                  Edit
                </button>
                <button
                  className="row-link row-link--danger"
                  aria-label={`Delete announcement: ${a.title}`}
                  onClick={() => handleDelete(a.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
