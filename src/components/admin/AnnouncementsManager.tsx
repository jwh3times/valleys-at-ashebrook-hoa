import { useCallback, useEffect, useRef, useState } from 'react';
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
import { associationDateIso, dayAfter, formatDate } from '../../lib/format';
import {
  ANNOUNCEMENT_CATEGORIES,
  announcementCategoryLabel,
  type AdminAnnouncement,
  type AnnouncementAction,
  type AnnouncementState,
  type Visibility,
} from '../../lib/types';
import Alert from '../ui/Alert';
import StatusBadge, { type StatusTone } from '../ui/StatusBadge';
import TierBadge, { TIER_LABELS } from '../ui/TierBadge';
import { useAdminResource } from './useAdminResource';
import { EditParamNotice, useEditParam } from './useEditParam';
import { useNewParam, useSearchParam } from './useSearchParam';

// The Announcements panel (#748), the worked example of spec #715's admin
// layout that every later manager follows: a page title with one primary
// action, a toolbar of search and filters kept in the URL, the data table
// (stacked rows on a phone), and an editor that opens beside the table from
// "New announcement" (`?new`) or a row's Edit (`?edit=<id>`).

type Form = AnnouncementFields & { publishOn: string };

/** What the editor holds: a new announcement, a saved one, or nothing. */
type Editing = 'new' | AdminAnnouncement | null;

/**
 * Blank until the board chooses: no category defaults to General (#728) and no
 * audience to Everyone (#729). A draft may keep any blank but the title.
 */
const EMPTY_FORM: Form = {
  title: '',
  body: '',
  pinned: false,
  visibility: '',
  category: '',
  publishOn: '',
};

/** Who can see it, in the canvas's words: TierBadge's, widest first. */
const AUDIENCES = (['public', 'homeowner', 'board'] as const).map((key) => ({
  key: key as Visibility,
  label: TIER_LABELS[key],
}));

function parseAudience(value: string | null): Visibility | null {
  return AUDIENCES.find((a) => a.key === value)?.key ?? null;
}

/** Each action's button; Save on a draft reads Save draft. */
const LABELS: Record<AnnouncementAction, string> = {
  save: 'Save',
  publish: 'Publish now',
  schedule: 'Schedule…',
  draft: 'Back to draft',
  unpublish: 'Unpublish',
};

function labelFor(action: AnnouncementAction, state: AnnouncementState) {
  return action === 'save' && state === 'draft' ? 'Save draft' : LABELS[action];
}

/**
 * The editor's buttons, left to right: the state's actions in spec #715's
 * order, with its primary (Publish now where offered, else Save) moved last,
 * as the artboard draws them.
 */
function buttonOrder(state: AnnouncementState): AnnouncementAction[] {
  const offered = ACTIONS_OFFERED[state];
  const primary = offered.includes('publish') ? 'publish' : 'save';
  return [...offered.filter((a) => a !== primary), primary];
}

function buttonClass(action: AnnouncementAction, state: AnnouncementState) {
  if (action === buttonOrder(state).at(-1)) return 'btn';
  if (action === 'unpublish') return 'btn btn--secondary btn--danger-text';
  return 'btn btn--secondary';
}

const DONE: Record<AnnouncementAction, string> = {
  save: 'Announcement saved.',
  publish: 'Announcement published.',
  schedule: 'Announcement scheduled.',
  draft: 'Announcement moved back to draft.',
  unpublish: 'Announcement unpublished.',
};

const TONES: Record<AnnouncementState, StatusTone> = {
  draft: 'neutral',
  scheduled: 'accent',
  published: 'success',
};

/** The line beside the editor's status badge. */
function stateNote(post: {
  state: AnnouncementState;
  publishOn: string | null;
}) {
  if (post.state === 'published')
    return 'Saving never changes its Publish Day.';
  if (post.state === 'scheduled' && post.publishOn)
    return `Goes up at midnight on ${formatDate(post.publishOn)}.`;
  return 'Only the admin panel shows a draft.';
}

const NEW_POST = { state: 'draft', publishOn: null } as const;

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
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [editing, setEditing] = useState<Editing>(null);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useSearchParam('q');
  const [audienceParam, setAudience] = useSearchParam('visible');
  const audience = parseAudience(audienceParam);

  const record = editing === 'new' ? null : editing;
  const post = record ?? NEW_POST;
  const state = post.state;

  const newButton = useRef<HTMLButtonElement>(null);
  const titleField = useRef<HTMLInputElement>(null);
  const scheduleButton = useRef<HTMLButtonElement>(null);
  const dayField = useRef<HTMLInputElement>(null);
  /** The control that opened the editor, which gets focus when it closes. */
  const opener = useRef<HTMLElement | null>(null);

  const openNew = useCallback(() => {
    setEditing('new');
    setForm(EMPTY_FORM);
    setPicking(false);
  }, []);

  const startEdit = useCallback(
    (a: AdminAnnouncement) => {
      setEditing(a);
      setForm({
        title: a.title,
        body: a.body ?? '',
        pinned: a.pinned,
        visibility: a.visibility ?? '',
        category: a.category ?? '',
        publishOn: '',
      });
      setPicking(false);
      setMsg('');
    },
    [setMsg],
  );

  function close() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setPicking(false);
  }

  const editNotice = useEditParam({
    items,
    loading,
    loadFailed: loadError !== '',
    editingId: record?.id ?? null,
    open: startEdit,
  });
  useNewParam({ creating: editing === 'new', openNew });

  // Focus follows the editor: into its Title field when it opens or changes
  // record, and back to whatever opened it when it closes (the New button
  // when that control is gone).
  const editingKey = editing === null ? null : record ? record.id : 'new';
  const shownKey = useRef<string | null>(null);
  useEffect(() => {
    const was = shownKey.current;
    shownKey.current = editingKey;
    if (editingKey !== null && editingKey !== was) titleField.current?.focus();
    if (editingKey === null && was !== null) {
      const back = opener.current?.isConnected
        ? opener.current
        : newButton.current;
      back?.focus();
    }
  }, [editingKey]);

  // The Schedule… picker takes focus when it opens, and gives it back to
  // Schedule… on Cancel, once that button is enabled again.
  const returnToSchedule = useRef(false);
  useEffect(() => {
    if (picking) dayField.current?.focus();
    else if (returnToSchedule.current) {
      returnToSchedule.current = false;
      scheduleButton.current?.focus();
    }
  }, [picking]);

  function cancelPicking() {
    returnToSchedule.current = true;
    setPicking(false);
    setForm((f) => ({ ...f, publishOn: '' }));
  }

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
      setMsg('Error: Choose a day after today to schedule it for.');
      return;
    }
    const { publishOn, ...fields } = form;
    await run(async () => {
      await saveAnnouncement(
        action,
        action === 'schedule' ? { ...fields, publishOn } : fields,
        record?.id,
      );
      close();
      await reload();
    }, DONE[action]);
  }

  async function handleDelete(a: AdminAnnouncement) {
    if (!confirm('Delete this announcement? This cannot be undone.')) return;
    await run(async () => {
      await deleteAnnouncement(a.id);
      if (record?.id === a.id) close();
      await reload();
    }, 'Announcement deleted.');
  }

  const isError = msg.startsWith('Error:');
  const q = (query ?? '').trim().toLowerCase();
  const rows = items.filter(
    (a) =>
      (audience === null || a.visibility === audience) &&
      (!q || a.title.toLowerCase().includes(q)),
  );

  return (
    <div className="admin-manager">
      <div className="admin-manager__head">
        <div>
          <p className="admin-page__eyebrow">Content</p>
          <h1 className="admin-page__title">Announcements</h1>
        </div>
        <button
          ref={newButton}
          type="button"
          className="btn"
          onClick={(e) => {
            // Already creating: what was typed stays, and focus goes back to
            // it. Otherwise this button opened the editor, and takes focus
            // back when it closes.
            if (editing === 'new') {
              titleField.current?.focus();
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
          New announcement
        </button>
      </div>

      {msg && <Alert tone={isError ? 'danger' : 'success'}>{msg}</Alert>}
      <EditParamNotice notice={editNotice} />

      <div className="admin-manager__toolbar">
        <div className="admin-manager__search">
          <label htmlFor="announcement-search" className="sr-only">
            Search announcements
          </label>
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
          <input
            id="announcement-search"
            className="admin-manager__search-input"
            type="search"
            placeholder="Search titles"
            value={query ?? ''}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="chips" role="group" aria-label="Visible to">
          {[{ key: null, label: 'All' }, ...AUDIENCES].map((a) => (
            <button
              key={a.label}
              type="button"
              className="chip"
              aria-pressed={audience === a.key}
              onClick={() => setAudience(a.key)}
            >
              {a.label}
            </button>
          ))}
        </div>
        <p className="admin-manager__count">
          {rows.length === 1
            ? '1 announcement'
            : `${rows.length} announcements`}
        </p>
      </div>

      <div className="admin-manager__body">
        <div className="admin-manager__table">
          {loading ? (
            <p className="admin-manager__empty">Loading…</p>
          ) : items.length === 0 ? (
            <p className="admin-manager__empty">No announcements yet.</p>
          ) : rows.length === 0 ? (
            <p className="admin-manager__empty">No announcements match.</p>
          ) : (
            <table className="data-table data-table--stack">
              <thead>
                <tr>
                  <th scope="col">Title</th>
                  <th scope="col">Status</th>
                  <th scope="col">Category</th>
                  <th scope="col">Visible to</th>
                  <th scope="col">Publish Day</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr
                    key={a.id}
                    aria-current={record?.id === a.id ? 'true' : undefined}
                  >
                    <th scope="row" className="data-table__title">
                      {a.title}
                      {a.pinned && (
                        <span className="badge admin-manager__pinned">
                          Pinned
                        </span>
                      )}
                    </th>
                    <td className="admin-manager__nowrap">
                      <span className="data-table__label">Status</span>{' '}
                      <StatusBadge tone={TONES[a.state]}>
                        {announcementStateLabel(a)}
                      </StatusBadge>
                    </td>
                    <td>
                      <span className="data-table__label">Category</span>{' '}
                      {a.category ? announcementCategoryLabel(a.category) : '—'}
                    </td>
                    <td>
                      <span className="data-table__label">Visible to</span>{' '}
                      {a.visibility ? <TierBadge tier={a.visibility} /> : '—'}
                    </td>
                    <td className="admin-manager__nowrap">
                      <span className="data-table__label">Publish Day</span>{' '}
                      {a.publishOn ? formatDate(a.publishOn) : '—'}
                    </td>
                    <td className="data-table__actions">
                      <div className="data-table__buttons">
                        <button
                          type="button"
                          className="btn btn--small btn--secondary"
                          aria-label={`Edit announcement: ${a.title}`}
                          onClick={(e) => {
                            opener.current = e.currentTarget;
                            startEdit(a);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn--small btn--quiet btn--danger-text"
                          aria-label={`Delete announcement: ${a.title}`}
                          onClick={() => void handleDelete(a)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {editing !== null && (
          <form
            className="admin-manager__editor"
            aria-label={
              record ? `Edit announcement: ${record.title}` : 'New announcement'
            }
            onSubmit={(e) => {
              // Enter in a field takes the first action: Save draft, or Save.
              e.preventDefault();
              void act(ACTIONS_OFFERED[state][0]);
            }}
          >
            <div className="admin-manager__editor-head">
              <h2 className="admin-manager__editor-title">
                {record ? 'Edit announcement' : 'New announcement'}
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
            <div className="admin-manager__state">
              <StatusBadge tone={TONES[state]}>
                {announcementStateLabel(post)}
              </StatusBadge>
              <span className="admin-manager__note">{stateNote(post)}</span>
            </div>

            <div className="field">
              <label htmlFor="announcement-title">
                Title{' '}
                <span className="admin-manager__label-hint">
                  (required, even for a draft)
                </span>
              </label>
              <input
                ref={titleField}
                id="announcement-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="announcement-body">Message</label>
              <textarea
                id="announcement-body"
                rows={5}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
              />
            </div>
            <div className="admin-manager__pair">
              <div className="field">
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
              <div className="field">
                <label htmlFor="announcement-visibility">Visible to</label>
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
                  {AUDIENCES.map((a) => (
                    <option key={a.key} value={a.key}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <label className="admin-check">
              <input
                type="checkbox"
                checked={form.pinned}
                onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
              />
              <span className="admin-check__mark" aria-hidden="true" />
              Pin to top
            </label>
            <p className="admin-manager__note">
              A draft may leave the message, category and visibility blank.
              Publishing or scheduling needs all of them.
            </p>

            {picking && (
              <fieldset className="admin-manager__picker">
                <legend className="sr-only">Schedule</legend>
                <div className="field">
                  <label htmlFor="announcement-day">Publish on</label>
                  <input
                    ref={dayField}
                    id="announcement-day"
                    type="date"
                    min={dayAfter(associationDateIso())}
                    value={form.publishOn}
                    aria-describedby="announcement-day-hint"
                    onChange={(e) =>
                      setForm({ ...form, publishOn: e.target.value })
                    }
                  />
                  <span id="announcement-day-hint" className="field__hint">
                    A day after today. It goes up at midnight that day.
                  </span>
                </div>
                <div className="admin-manager__actions">
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={cancelPicking}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={busy}
                    onClick={() => void act('schedule')}
                  >
                    Schedule
                  </button>
                </div>
              </fieldset>
            )}

            <div className="admin-manager__actions">
              {buttonOrder(state).map((action) => (
                <button
                  key={action}
                  ref={action === 'schedule' ? scheduleButton : undefined}
                  type="button"
                  className={buttonClass(action, state)}
                  disabled={busy || (action === 'schedule' && picking)}
                  onClick={() =>
                    action === 'schedule' ? setPicking(true) : void act(action)
                  }
                >
                  {labelFor(action, state)}
                </button>
              ))}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
