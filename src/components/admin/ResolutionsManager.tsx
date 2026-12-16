import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchResolutions,
  saveResolution,
  deleteResolution,
  adoptResolution,
  supersedeResolution,
  repealResolution,
  fetchAllMotions,
} from '../../lib/admin';
import { formatDate } from '../../lib/format';
import type {
  ResolutionDetail,
  ResolutionStatus,
  Visibility,
} from '../../lib/types';
import Alert from '../ui/Alert';
import StatusBadge, { type StatusTone } from '../ui/StatusBadge';
import TierBadge, { TIER_LABELS } from '../ui/TierBadge';
import {
  CloseEditorButton,
  ManagerSearch,
  PlusIcon,
  countOf,
  useEditorFocus,
} from './ContentManagerParts';
import { useAdminResource } from './useAdminResource';
import { EditParamNotice, useEditParam } from './useEditParam';
import { useNewParam, useSearchParam } from './useSearchParam';

// The Resolutions panel (#750) in the Announcements layout (#748): a title
// with New resolution (`?new`), a toolbar of search and status filters, the
// data table, and an editor beside it that holds a resolution's fields
// (`?edit=<id>`) or one of its two transitions, Adopt and Supersede.

// Render order for the table: a board member's question is almost always
// "what is in force", so that group leads, followed by the two closed
// states, with drafts (not yet part of the record) last.
const STATUS_GROUPS: { status: ResolutionStatus; label: string }[] = [
  { status: 'in_force', label: 'In force' },
  { status: 'superseded', label: 'Superseded' },
  { status: 'repealed', label: 'Repealed' },
  { status: 'draft', label: 'Drafts' },
];

const STATUS_LABELS: Record<ResolutionStatus, string> = {
  in_force: 'In force',
  superseded: 'Superseded',
  repealed: 'Repealed',
  draft: 'Draft',
};

const TONES: Record<ResolutionStatus, StatusTone> = {
  in_force: 'success',
  superseded: 'ended',
  repealed: 'ended',
  draft: 'neutral',
};

function parseStatus(value: string | null): ResolutionStatus | null {
  return STATUS_GROUPS.find((g) => g.status === value)?.status ?? null;
}

/** Who can see it, in the canvas's words: TierBadge's, widest first. */
const VISIBILITY_OPTIONS = (['public', 'homeowner', 'board'] as const).map(
  (value) => ({ value: value as Visibility, label: TIER_LABELS[value] }),
);

const emptyResolution = {
  number: '',
  title: '',
  bodyMd: '',
  effectiveDate: '',
  visibility: 'board' as Visibility,
};

// Shared draft for both transition forms. supersedesId is unused by the adopt
// form; effectiveDate/motionId are shared by both.
const emptyTransition = { effectiveDate: '', motionId: '', supersedesId: '' };

/**
 * What the editor holds: a new resolution, a saved one's fields, or one of
 * the two transitions a draft can take. Status itself is never a field (the
 * invariant this panel exists to protect): adopt and supersede are the only
 * ways a draft leaves that state, and each needs an effective date the server
 * won't infer, so each is a small form of its own.
 */
type Editor =
  | { kind: 'new' }
  | { kind: 'edit' | 'adopt' | 'supersede'; record: ResolutionDetail }
  | null;

function editorKey(editor: Editor): string | null {
  if (editor === null) return null;
  return editor.kind === 'new' ? 'new' : `${editor.kind}:${editor.record.id}`;
}

function nameOf(r: ResolutionDetail) {
  return `${r.number} — ${r.title}`;
}

export default function ResolutionsManager() {
  const {
    data: resolutions,
    loading,
    loadError,
    reload,
    busy,
    msg,
    setMsg,
    run,
  } = useAdminResource<ResolutionDetail[]>(fetchResolutions, []);

  const [form, setForm] = useState(emptyResolution);
  const [transitionForm, setTransitionForm] = useState(emptyTransition);
  const [editor, setEditor] = useState<Editor>(null);
  const [query, setQuery] = useSearchParam('q');
  const [statusParam, setStatus] = useSearchParam('status');
  const status = parseStatus(statusParam);

  const editing = editor?.kind === 'edit' ? editor.record : null;

  const newButton = useRef<HTMLButtonElement>(null);
  const firstField = useRef<HTMLInputElement & HTMLSelectElement>(null);
  const openerRef = useEditorFocus(editorKey(editor), firstField, newButton);

  const openNew = useCallback(() => {
    setEditor({ kind: 'new' });
    setForm(emptyResolution);
    setTransitionForm(emptyTransition);
  }, []);

  const startEdit = useCallback(
    (r: ResolutionDetail) => {
      setEditor({ kind: 'edit', record: r });
      setForm({
        number: r.number,
        title: r.title,
        bodyMd: r.bodyMd,
        effectiveDate: r.effectiveDate ?? '',
        visibility: r.visibility,
      });
      setMsg('');
    },
    [setMsg],
  );

  const editNotice = useEditParam({
    items: resolutions,
    loading,
    loadFailed: loadError !== '',
    editingId: editing?.id ?? null,
    open: startEdit,
  });
  useNewParam({ creating: editor?.kind === 'new', openNew });

  // The supersede picker only offers currently-in-force resolutions — a
  // draft or already-closed resolution can't be a legal predecessor, and
  // the route would reject anything else with a 409 anyway.
  const inForce = resolutions.filter((r) => r.status === 'in_force');

  // Flattened motion picker for the adopt/supersede transitions and for
  // resolving an already-recorded adoptedByMotionId back to something
  // human. `fetchAllMotions` is the bulk archive-wide read (#237): it
  // replaced a client-side fan-out — the meeting list, then one detail fetch
  // per meeting with motions — that cost 1+N requests on every mount. The
  // route returns newest-meeting-first, then each meeting's motions in
  // sequence, which is exactly the order the fan-out produced, so this still
  // preserves it without re-sorting.
  const [motionOptions, setMotionOptions] = useState<
    { id: string; label: string }[]
  >([]);
  useEffect(() => {
    // React's documented mount-fetch shape: the load runs in a function
    // declared inside the effect and guarded by `cancelled`, which the cleanup
    // flips so a late response can't write state.
    let cancelled = false;
    async function loadMotionOptions() {
      try {
        const allMotions = await fetchAllMotions();
        if (cancelled) return;
        setMotionOptions(
          allMotions.map((mo) => ({
            id: mo.id,
            label: `${mo.date} — ${mo.text}`,
          })),
        );
      } catch (err: unknown) {
        if (cancelled) return;
        const message =
          (err as { message?: string } | null)?.message ??
          'could not load motions.';
        setMsg('Error: ' + message);
      }
    }
    void loadMotionOptions();
    return () => {
      cancelled = true;
    };
  }, [setMsg]);

  // Resolves a resolution's adoptedByMotionId to the same "date — motion
  // text" shape the picker uses, never the bare id — a board member reading
  // the list has no use for a UUID.
  function motionLabel(motionId: string | null): string | null {
    if (!motionId) return null;
    return motionOptions.find((o) => o.id === motionId)?.label ?? null;
  }

  function close() {
    setEditor(null);
    setForm(emptyResolution);
    setTransitionForm(emptyTransition);
  }

  function startTransition(kind: 'adopt' | 'supersede', r: ResolutionDetail) {
    setEditor({ kind, record: r });
    setForm(emptyResolution);
    setTransitionForm(emptyTransition);
    setMsg('');
  }

  async function submitResolution(e: React.FormEvent) {
    e.preventDefault();
    await run(
      async () => {
        await saveResolution(
          {
            number: form.number,
            title: form.title,
            bodyMd: form.bodyMd,
            effectiveDate: form.effectiveDate || null,
            visibility: form.visibility,
          },
          editing?.id ?? undefined,
        );
        close();
        await reload();
      },
      editing ? 'Resolution updated.' : 'Resolution added.',
    );
  }

  async function submitTransition(e: React.FormEvent) {
    e.preventDefault();
    if (editor === null || editor.kind === 'new' || editor.kind === 'edit')
      return;
    const id = editor.record.id;
    const kind = editor.kind;
    await run(
      async () => {
        if (kind === 'adopt') {
          await adoptResolution(
            id,
            transitionForm.effectiveDate,
            transitionForm.motionId || undefined,
          );
        } else {
          await supersedeResolution(
            id,
            transitionForm.supersedesId,
            transitionForm.effectiveDate,
            transitionForm.motionId || undefined,
          );
        }
        close();
        await reload();
      },
      kind === 'adopt' ? 'Resolution adopted.' : 'Resolution now in force.',
    );
  }

  /** Whether the editor holds `r` in any form, so a delete or repeal closes it. */
  function holds(r: ResolutionDetail) {
    return (
      editor !== null && editor.kind !== 'new' && editor.record.id === r.id
    );
  }

  async function handleRepeal(r: ResolutionDetail) {
    if (!confirm(`Repeal "${nameOf(r)}"? This cannot be undone.`)) return;
    await run(async () => {
      await repealResolution(r.id);
      if (holds(r)) close();
      await reload();
    }, 'Resolution repealed.');
  }

  async function handleDelete(r: ResolutionDetail) {
    if (!confirm(`Delete "${nameOf(r)}"? This cannot be undone.`)) return;
    await run(async () => {
      await deleteResolution(r.id);
      if (holds(r)) close();
      await reload();
    }, 'Resolution deleted.');
  }

  const isError = msg.startsWith('Error:');
  const q = (query ?? '').trim().toLowerCase();
  const rows = STATUS_GROUPS.flatMap((g) =>
    resolutions.filter((r) => r.status === g.status),
  ).filter(
    (r) =>
      (status === null || r.status === status) &&
      (!q ||
        r.number.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q)),
  );
  const heldId =
    editor !== null && editor.kind !== 'new' ? editor.record.id : null;

  function opens(e: React.MouseEvent<HTMLElement>) {
    openerRef.current = e.currentTarget;
  }

  return (
    <div className="admin-manager">
      <div className="admin-manager__head">
        <div>
          <p className="admin-page__eyebrow">Content</p>
          <h1 className="admin-page__title">Resolutions</h1>
        </div>
        <button
          ref={newButton}
          type="button"
          className="btn"
          onClick={(e) => {
            // Already creating: what was typed stays, and focus goes back.
            if (editor?.kind === 'new') {
              firstField.current?.focus();
              return;
            }
            opens(e);
            openNew();
          }}
        >
          <PlusIcon />
          New resolution
        </button>
      </div>

      {msg && <Alert tone={isError ? 'danger' : 'success'}>{msg}</Alert>}
      <EditParamNotice notice={editNotice} />

      <div className="admin-manager__toolbar">
        <ManagerSearch
          id="resolution-search"
          label="Search resolutions"
          placeholder="Search numbers and titles"
          value={query}
          onChange={setQuery}
        />
        <div className="chips" role="group" aria-label="Status">
          {[{ status: null, label: 'All' }, ...STATUS_GROUPS].map((g) => (
            <button
              key={g.label}
              type="button"
              className="chip"
              aria-pressed={status === g.status}
              onClick={() => setStatus(g.status)}
            >
              {g.label}
            </button>
          ))}
        </div>
        <p className="admin-manager__count">
          {countOf(rows.length, 'resolution', 'resolutions')}
        </p>
      </div>

      <div className="admin-manager__body">
        <div className="admin-manager__table admin-manager__table--wrap">
          {loading ? (
            <p className="admin-manager__empty">Loading…</p>
          ) : resolutions.length === 0 ? (
            <p className="admin-manager__empty">No resolutions yet.</p>
          ) : rows.length === 0 ? (
            <p className="admin-manager__empty">No resolutions match.</p>
          ) : (
            <table className="data-table data-table--stack">
              <thead>
                <tr>
                  <th scope="col">Resolution</th>
                  <th scope="col">Status</th>
                  <th scope="col">Effective</th>
                  <th scope="col">Visible to</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    aria-current={heldId === r.id ? 'true' : undefined}
                  >
                    <th scope="row" className="data-table__title">
                      {r.number} — {r.title}
                      {r.status === 'superseded' && r.supersededByNumber && (
                        <span className="data-table__secondary">
                          Superseded by {r.supersededByNumber}
                        </span>
                      )}
                      {r.adoptedByMotionId && (
                        <span className="data-table__secondary">
                          Adopted by motion:{' '}
                          {motionLabel(r.adoptedByMotionId) ??
                            'motion record unavailable'}
                        </span>
                      )}
                    </th>
                    <td className="admin-manager__nowrap">
                      <span className="data-table__label">Status</span>{' '}
                      <StatusBadge tone={TONES[r.status]}>
                        {STATUS_LABELS[r.status]}
                      </StatusBadge>
                    </td>
                    <td className="admin-manager__nowrap">
                      <span className="data-table__label">Effective</span>{' '}
                      {r.effectiveDate ? formatDate(r.effectiveDate) : '—'}
                    </td>
                    <td>
                      <span className="data-table__label">Visible to</span>{' '}
                      <TierBadge tier={r.visibility} />
                    </td>
                    <td className="data-table__actions">
                      <div className="data-table__buttons">
                        <button
                          type="button"
                          className="btn btn--small btn--secondary"
                          aria-label={`Edit resolution: ${r.number}`}
                          onClick={(e) => {
                            opens(e);
                            startEdit(r);
                          }}
                        >
                          Edit
                        </button>
                        {r.status === 'draft' && (
                          <>
                            <button
                              type="button"
                              className="btn btn--small btn--secondary"
                              aria-label={`Adopt resolution: ${r.number}`}
                              onClick={(e) => {
                                opens(e);
                                startTransition('adopt', r);
                              }}
                            >
                              Adopt
                            </button>
                            {inForce.length > 0 && (
                              <button
                                type="button"
                                className="btn btn--small btn--secondary"
                                aria-label={`Supersede resolution: ${r.number}`}
                                onClick={(e) => {
                                  opens(e);
                                  startTransition('supersede', r);
                                }}
                              >
                                Supersede…
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn--small btn--quiet btn--danger-text"
                              aria-label={`Delete ${r.number}`}
                              onClick={() => void handleDelete(r)}
                            >
                              Delete
                            </button>
                          </>
                        )}
                        {r.status === 'in_force' && (
                          <button
                            type="button"
                            className="btn btn--small btn--quiet btn--danger-text"
                            aria-label={`Repeal ${r.number}`}
                            onClick={() => void handleRepeal(r)}
                          >
                            Repeal
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {editor !== null &&
          (editor.kind === 'new' || editor.kind === 'edit') && (
            <form
              className="admin-manager__editor"
              aria-label={
                editing
                  ? `Edit resolution: ${editing.number}`
                  : 'New resolution'
              }
              onSubmit={submitResolution}
            >
              <div className="admin-manager__editor-head">
                <h2 className="admin-manager__editor-title">
                  {editing ? 'Edit resolution' : 'New resolution'}
                </h2>
                <CloseEditorButton onClick={close} />
              </div>
              <p className="admin-manager__note">
                {editing
                  ? 'Saving changes its words, never its status: adopt, supersede or repeal it from the table.'
                  : 'A resolution starts as a draft. Adopting it puts it in force, optionally superseding an earlier one, and it can later be repealed: each step is its own action, not an edit, so the chain stays a record of what came before.'}
              </p>
              <div className="admin-manager__pair">
                <div className="field">
                  <label htmlFor="resolution-number">Number</label>
                  <input
                    ref={firstField}
                    id="resolution-number"
                    type="text"
                    value={form.number}
                    onChange={(e) =>
                      setForm({ ...form, number: e.target.value })
                    }
                    placeholder="2024-01"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="resolution-effective-date">
                    Effective date (optional)
                  </label>
                  <input
                    id="resolution-effective-date"
                    type="date"
                    value={form.effectiveDate}
                    onChange={(e) =>
                      setForm({ ...form, effectiveDate: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="resolution-title">Title</label>
                <input
                  id="resolution-title"
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="resolution-body">Text</label>
                <textarea
                  id="resolution-body"
                  rows={6}
                  value={form.bodyMd}
                  onChange={(e) => setForm({ ...form, bodyMd: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="resolution-visibility">Visible to</label>
                <select
                  id="resolution-visibility"
                  value={form.visibility}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      visibility: e.target.value as Visibility,
                    })
                  }
                >
                  {VISIBILITY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="admin-manager__actions">
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={close}
                >
                  Cancel
                </button>
                <button className="btn" type="submit" disabled={busy}>
                  {busy
                    ? 'Saving…'
                    : editing
                      ? 'Save resolution'
                      : 'Add resolution'}
                </button>
              </div>
            </form>
          )}

        {editor !== null &&
          (editor.kind === 'adopt' || editor.kind === 'supersede') && (
            <form
              className="admin-manager__editor"
              aria-label={
                editor.kind === 'adopt'
                  ? `Adopt resolution: ${editor.record.number}`
                  : `Supersede with resolution: ${editor.record.number}`
              }
              onSubmit={submitTransition}
            >
              <div className="admin-manager__editor-head">
                <h2 className="admin-manager__editor-title">
                  {editor.kind === 'adopt'
                    ? 'Adopt resolution'
                    : 'Supersede with this resolution'}
                </h2>
                <CloseEditorButton onClick={close} />
              </div>
              <p className="admin-manager__note">
                {nameOf(editor.record)}.{' '}
                {editor.kind === 'adopt'
                  ? 'Adopting puts it in force from its effective date.'
                  : 'It comes into force and the resolution it supersedes stops being in force.'}
              </p>
              {editor.kind === 'supersede' && (
                <div className="field">
                  <label htmlFor="transition-supersedes">Supersedes</label>
                  <select
                    ref={firstField}
                    id="transition-supersedes"
                    value={transitionForm.supersedesId}
                    onChange={(e) =>
                      setTransitionForm({
                        ...transitionForm,
                        supersedesId: e.target.value,
                      })
                    }
                    required
                  >
                    <option value="">— choose a resolution in force —</option>
                    {inForce.map((r) => (
                      <option key={r.id} value={r.id}>
                        {nameOf(r)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="field">
                <label htmlFor="transition-effective-date">
                  Effective date
                </label>
                <input
                  ref={editor.kind === 'adopt' ? firstField : undefined}
                  id="transition-effective-date"
                  type="date"
                  value={transitionForm.effectiveDate}
                  onChange={(e) =>
                    setTransitionForm({
                      ...transitionForm,
                      effectiveDate: e.target.value,
                    })
                  }
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="transition-motion">Motion (optional)</label>
                <select
                  id="transition-motion"
                  value={transitionForm.motionId}
                  onChange={(e) =>
                    setTransitionForm({
                      ...transitionForm,
                      motionId: e.target.value,
                    })
                  }
                >
                  <option value="">— no motion —</option>
                  {motionOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="admin-manager__actions">
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={close}
                >
                  Cancel
                </button>
                <button className="btn" type="submit" disabled={busy}>
                  {busy
                    ? 'Saving…'
                    : editor.kind === 'adopt'
                      ? 'Confirm adopt'
                      : 'Confirm supersede'}
                </button>
              </div>
            </form>
          )}
      </div>
    </div>
  );
}
