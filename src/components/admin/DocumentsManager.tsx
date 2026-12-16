import { useCallback, useRef, useState } from 'react';
import {
  deleteDocument,
  editDocument,
  uploadDocument,
  fetchAdminDocuments,
  DuplicateError,
} from '../../lib/admin';
import {
  DOCUMENT_CATEGORIES,
  type AdminDocumentItem,
  type Visibility,
} from '../../lib/types';
import Alert from '../ui/Alert';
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
import { DOCUMENT_EXTENSIONS } from '../../lib/document-types';
import { DriveImportButton } from './DriveImport';
import {
  DOCUMENT_DATE_HINT,
  DOCUMENT_DESCRIPTION_MAX,
  compareDocumentDatesNewestFirst,
  documentDetailsError,
  formatDocumentDate,
} from '../../lib/document-dates';

// The Documents panel (#750) in the Announcements layout (#748): a title with
// Upload a document (`?new`), Drive import below it, a toolbar of search and a
// Visible to filter kept in the URL, the data table with its sortable
// Document Date column, and an editor beside it that uploads a new document
// or edits one (`?edit=<id>`).

type EditForm = {
  title: string;
  category: string;
  visibility: Visibility;
  tenantVisible: boolean;
  description: string;
  documentDate: string;
};

// #732: the table as loaded (most recently updated first), or by Document
// Date. Newest first puts undated documents last, the library's Newest rule;
// oldest first puts them first, so the blanks are easy to find and fill. The
// Document Date heading steps through them: newest, oldest, then as loaded.
type Sort = 'updated' | 'date-desc' | 'date-asc';
const NEXT_SORT: Record<Sort, Sort> = {
  updated: 'date-desc',
  'date-desc': 'date-asc',
  'date-asc': 'updated',
};
const ARIA_SORT: Record<Sort, 'none' | 'descending' | 'ascending'> = {
  updated: 'none',
  'date-desc': 'descending',
  'date-asc': 'ascending',
};
const SORT_NOTE: Record<Sort, string> = {
  updated: 'Last updated first.',
  'date-desc': 'Newest Document Date first, undated last.',
  'date-asc': 'Oldest Document Date first, undated first.',
};

function sortDocuments(
  docs: AdminDocumentItem[],
  sort: Sort,
): AdminDocumentItem[] {
  if (sort === 'updated') return docs;
  const newestFirst = [...docs].sort((a, b) =>
    compareDocumentDatesNewestFirst(a.documentDate, b.documentDate),
  );
  return sort === 'date-desc' ? newestFirst : newestFirst.reverse();
}

/** The Description and Document Date fields, shared by upload and edit. */
function DetailFields({
  idPrefix,
  description,
  documentDate,
  onChange,
}: {
  idPrefix: string;
  description: string;
  documentDate: string;
  onChange: (patch: { description?: string; documentDate?: string }) => void;
}) {
  return (
    <>
      <div className="field">
        <label htmlFor={`${idPrefix}-description`}>
          Description (optional)
        </label>
        <textarea
          id={`${idPrefix}-description`}
          value={description}
          maxLength={DOCUMENT_DESCRIPTION_MAX}
          rows={3}
          aria-describedby={`${idPrefix}-description-hint`}
          onChange={(e) => onChange({ description: e.target.value })}
        />
        <span id={`${idPrefix}-description-hint`} className="field__hint">
          A sentence or two on what this is, shown with the document. Up to{' '}
          {DOCUMENT_DESCRIPTION_MAX} characters.
        </span>
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-date`}>Document Date (optional)</label>
        <input
          id={`${idPrefix}-date`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={documentDate}
          aria-describedby={`${idPrefix}-date-hint`}
          onChange={(e) => onChange({ documentDate: e.target.value })}
        />
        <span id={`${idPrefix}-date-hint`} className="field__hint">
          The date the document carries: {DOCUMENT_DATE_HINT}. Leave it blank if
          it has none.
        </span>
      </div>
    </>
  );
}

/** Who can see it, in the canvas's words: TierBadge's, widest first. */
const VISIBILITY_OPTIONS = (['public', 'homeowner', 'board'] as const).map(
  (value) => ({ value: value as Visibility, label: TIER_LABELS[value] }),
);

// The Visible to filter. 'all' is the reset that shows every doc; 'tenant'
// is the homeowner documents marked Tenant-Visible (#294).
type Filter = Visibility | 'all' | 'tenant';
const FILTER_TABS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  ...VISIBILITY_OPTIONS,
  { value: 'tenant', label: 'Tenant-Visible' },
];

function parseFilter(value: string | null): Filter {
  return FILTER_TABS.find((t) => t.value === value)?.value ?? 'all';
}

function matchesFilter(d: AdminDocumentItem, filter: Filter): boolean {
  if (filter === 'all') return true;
  if (filter === 'tenant') return d.tenantVisible;
  return d.visibility === filter;
}

const ACCEPT_ATTR = DOCUMENT_EXTENSIONS.map((e) => `.${e}`).join(',');

/** What the editor holds: an upload, a saved document, or nothing. */
type Editing = 'new' | AdminDocumentItem | null;

export default function DocumentsManager() {
  const {
    data: items,
    loading,
    loadError,
    reload,
    busy,
    msg,
    setMsg,
    run,
  } = useAdminResource<AdminDocumentItem[]>(fetchAdminDocuments, []);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(DOCUMENT_CATEGORIES[0]);
  const [visibility, setVisibility] = useState<Visibility>('board');
  const [description, setDescription] = useState('');
  const [documentDate, setDocumentDate] = useState('');
  const [sort, setSort] = useState<Sort>('updated');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dupWarning, setDupWarning] = useState<{
    similar: { id: string; title?: string; filename?: string }[];
  } | null>(null);
  const [filterParam, setFilter] = useSearchParam('visible');
  const filter = parseFilter(filterParam);
  const [query, setQuery] = useSearchParam('q');
  const [editing, setEditing] = useState<Editing>(null);
  const [editForm, setEditForm] = useState<EditForm>({
    title: '',
    category: DOCUMENT_CATEGORIES[0],
    visibility: 'public',
    tenantVisible: false,
    description: '',
    documentDate: '',
  });
  const record = editing === 'new' ? null : editing;

  const newButton = useRef<HTMLButtonElement>(null);
  const titleField = useRef<HTMLInputElement>(null);
  const openerRef = useEditorFocus(
    editing === null ? null : record ? record.id : 'new',
    titleField,
    newButton,
  );

  // A fresh upload form each time it opens; pressing Upload a document while
  // it is open keeps what was typed (the button's own handler).
  const openNew = useCallback(() => {
    setEditing('new');
    setTitle('');
    setCategory(DOCUMENT_CATEGORIES[0]);
    setVisibility('board');
    setDescription('');
    setDocumentDate('');
    setFile(null);
    setDupWarning(null);
  }, []);

  function startEdit(d: AdminDocumentItem) {
    setEditing(d);
    setEditForm({
      title: d.title,
      category: d.category,
      visibility: d.visibility,
      tenantVisible: d.tenantVisible,
      description: d.description ?? '',
      documentDate: d.documentDate ?? '',
    });
    setMsg('');
  }

  const editNotice = useEditParam({
    items,
    loading,
    loadFailed: loadError !== '',
    editingId: record?.id ?? null,
    open: startEdit,
  });
  useNewParam({ creating: editing === 'new', openNew });

  function close() {
    setEditing(null);
    setDupWarning(null);
  }

  async function submitUpload(confirmDuplicate: boolean) {
    setMsg('');
    if (!file) {
      setMsg('Error: Please choose a file.');
      return;
    }
    setUploading(true);
    try {
      await uploadDocument(
        file,
        title,
        category,
        visibility,
        confirmDuplicate,
        {
          description: description.trim(),
          documentDate: documentDate.trim(),
        },
      );
      close();
      await reload();
      setMsg('Document uploaded.');
    } catch (err: unknown) {
      if (err instanceof DuplicateError && err.kind === 'exact') {
        setDupWarning(null);
        setMsg(
          `Error: This exact file is already on the site as "${err.existing?.title ?? 'an existing document'}". Nothing was uploaded.`,
        );
      } else if (err instanceof DuplicateError && err.kind === 'near') {
        setMsg('');
        setDupWarning({ similar: err.similar ?? [] });
      } else {
        setDupWarning(null);
        setMsg(
          'Error: ' +
            ((err as { message?: string } | null)?.message ??
              'could not upload.'),
        );
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setMsg('Error: Please choose a file.');
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!DOCUMENT_EXTENSIONS.includes(ext)) {
      setMsg(
        'Error: Unsupported file type. Allowed: PDF, Word, Excel, CSV, text, Markdown.',
      );
      return;
    }
    const invalid = documentDetailsError(description, documentDate);
    if (invalid) {
      setMsg(`Error: ${invalid}`);
      return;
    }
    setDupWarning(null);
    await submitUpload(false);
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!record) return;
    const invalid = documentDetailsError(
      editForm.description,
      editForm.documentDate,
    );
    if (invalid) {
      setMsg(`Error: ${invalid}`);
      return;
    }
    await run(async () => {
      await editDocument(record.id, editForm);
      close();
      await reload();
    }, 'Document updated.');
  }

  async function handleDelete(item: AdminDocumentItem) {
    if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    // run() shows a refusal, such as a document cited as evidence (#442),
    // instead of dropping it; the list reloads either way.
    await run(async () => {
      await deleteDocument(item.id);
      if (record?.id === item.id) close();
    }, 'Document deleted.');
    await reload();
  }

  const isError = msg.startsWith('Error:');
  const q = (query ?? '').trim().toLowerCase();
  const byVisibility = items.filter((d) => matchesFilter(d, filter));
  const shown = sortDocuments(
    q
      ? byVisibility.filter(
          (d) =>
            d.title.toLowerCase().includes(q) ||
            d.filename.toLowerCase().includes(q),
        )
      : byVisibility,
    sort,
  );
  const countFor = (value: Filter) =>
    items.filter((d) => matchesFilter(d, value)).length;

  return (
    <div className="admin-manager">
      <div className="admin-manager__head">
        <div>
          <p className="admin-page__eyebrow">Content</p>
          <h1 className="admin-page__title">Documents</h1>
        </div>
        <button
          ref={newButton}
          type="button"
          className="btn"
          onClick={(e) => {
            if (editing === 'new') {
              titleField.current?.focus();
              return;
            }
            openerRef.current = e.currentTarget;
            openNew();
          }}
        >
          <PlusIcon />
          Upload a document
        </button>
      </div>

      {msg && <Alert tone={isError ? 'danger' : 'success'}>{msg}</Alert>}
      <EditParamNotice notice={editNotice} />

      {/* #290 slice 3: imports go through the same store as uploads. */}
      <DriveImportButton onImported={() => void reload()} />

      <div className="admin-manager__toolbar">
        <ManagerSearch
          id="doc-search"
          label="Search documents"
          placeholder="Search by title or filename"
          value={query}
          onChange={setQuery}
        />
        <div className="chips" role="group" aria-label="Visible to">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              className="chip"
              aria-pressed={filter === tab.value}
              onClick={() => setFilter(tab.value === 'all' ? null : tab.value)}
            >
              {tab.label} ({countFor(tab.value)})
            </button>
          ))}
        </div>
        <p className="admin-manager__count">
          {countOf(shown.length, 'document', 'documents')}
        </p>
      </div>

      <div className="admin-manager__body">
        <div className="admin-manager__table admin-manager__table--wrap">
          {loading ? (
            <p className="admin-manager__empty">Loading…</p>
          ) : items.length === 0 ? (
            <p className="admin-manager__empty">None yet.</p>
          ) : shown.length === 0 ? (
            <p className="admin-manager__empty">
              {q
                ? 'No documents match your search.'
                : 'No documents are set to this visibility.'}
            </p>
          ) : (
            <table className="data-table data-table--stack">
              <thead>
                <tr>
                  <th scope="col">Title</th>
                  <th scope="col">Category</th>
                  <th scope="col">Visible to</th>
                  <th scope="col" aria-sort={ARIA_SORT[sort]}>
                    <button
                      type="button"
                      className="admin-manager__sort"
                      aria-describedby="doc-sort-note"
                      onClick={() => setSort(NEXT_SORT[sort])}
                    >
                      Document Date
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 12 12"
                        aria-hidden="true"
                      >
                        <path
                          d={
                            sort === 'date-asc'
                              ? 'm3 7.5 3-3 3 3'
                              : sort === 'date-desc'
                                ? 'm3 4.5 3 3 3-3'
                                : 'm3 4.5 3-3 3 3M3 7.5l3 3 3-3'
                          }
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                    <span id="doc-sort-note" className="sr-only">
                      {SORT_NOTE[sort]}
                    </span>
                  </th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((d) => (
                  <tr
                    key={d.id}
                    aria-current={record?.id === d.id ? 'true' : undefined}
                  >
                    <th scope="row" className="data-table__title">
                      {d.title}
                      {d.ragStatus === 'unsupported' && (
                        <span
                          className="badge admin-manager__flag"
                          title="This file (a scan or unsupported format) couldn't be made searchable — download still works."
                        >
                          Not searchable
                        </span>
                      )}
                      <span className="data-table__secondary">
                        {d.uploadedBy
                          ? `${d.filename} · Uploaded by ${d.uploadedByName ?? 'a former account'}`
                          : d.filename}
                      </span>
                    </th>
                    <td>
                      <span className="data-table__label">Category</span>{' '}
                      {d.category}
                    </td>
                    <td>
                      <span className="data-table__label">Visible to</span>{' '}
                      <span className="admin-manager__badges">
                        <TierBadge tier={d.visibility} />
                        {d.tenantVisible && (
                          <span
                            className="badge admin-manager__flag"
                            title="Tenants can see this homeowner document."
                          >
                            Tenant-Visible
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="admin-manager__nowrap">
                      <span className="data-table__label">Document Date</span>{' '}
                      {d.documentDate
                        ? formatDocumentDate(d.documentDate)
                        : '—'}
                    </td>
                    <td className="data-table__actions">
                      <div className="data-table__buttons">
                        <a
                          className="btn btn--small btn--secondary"
                          aria-label={`View document: ${d.title}`}
                          href={`/api/files/${d.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          View
                        </a>
                        <button
                          type="button"
                          className="btn btn--small btn--secondary"
                          aria-label={`Edit document: ${d.title}`}
                          onClick={(e) => {
                            openerRef.current = e.currentTarget;
                            startEdit(d);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn--small btn--quiet btn--danger-text"
                          aria-label={`Delete document: ${d.title}`}
                          onClick={() => void handleDelete(d)}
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

        {record && (
          <form
            className="admin-manager__editor"
            aria-label={`Edit document: ${record.title}`}
            onSubmit={handleEdit}
          >
            <div className="admin-manager__editor-head">
              <h2 className="admin-manager__editor-title">Edit document</h2>
              <CloseEditorButton onClick={close} />
            </div>
            <p className="admin-manager__note">{record.filename}</p>
            <div className="field">
              <label htmlFor="doc-edit-title">Title</label>
              <input
                ref={titleField}
                id="doc-edit-title"
                type="text"
                value={editForm.title}
                onChange={(e) =>
                  setEditForm({ ...editForm, title: e.target.value })
                }
                required
              />
            </div>
            <div className="admin-manager__pair">
              <div className="field">
                <label htmlFor="doc-edit-category">Category</label>
                <select
                  id="doc-edit-category"
                  value={editForm.category}
                  onChange={(e) =>
                    setEditForm({ ...editForm, category: e.target.value })
                  }
                >
                  {DOCUMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="doc-edit-visibility">Visible to</label>
                <select
                  id="doc-edit-visibility"
                  value={editForm.visibility}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      visibility: e.target.value as Visibility,
                      // The mark belongs to the homeowner tier only; the
                      // server clears it too when a document leaves that tier.
                      tenantVisible: false,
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
            </div>
            {editForm.visibility === 'homeowner' && (
              <div>
                <label className="admin-check">
                  <input
                    type="checkbox"
                    checked={editForm.tenantVisible}
                    aria-describedby="doc-edit-tenant-hint"
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        tenantVisible: e.target.checked,
                      })
                    }
                  />
                  <span className="admin-check__mark" aria-hidden="true" />
                  Tenant-Visible
                </label>
                <p id="doc-edit-tenant-hint" className="admin-manager__note">
                  Tenants see this document as well as homeowners, such as the
                  architectural rules or amenity policy. They see it only once
                  tenant access is turned on in the site settings.
                </p>
              </div>
            )}
            <DetailFields
              idPrefix="doc-edit"
              description={editForm.description}
              documentDate={editForm.documentDate}
              onChange={(patch) => setEditForm({ ...editForm, ...patch })}
            />
            <div className="admin-manager__actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={close}
              >
                Cancel
              </button>
              <button className="btn" type="submit" disabled={busy}>
                {busy ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
        )}

        {editing === 'new' && (
          <form
            className="admin-manager__editor"
            aria-label="Upload a document"
            onSubmit={handleUpload}
          >
            <div className="admin-manager__editor-head">
              <h2 className="admin-manager__editor-title">Upload a document</h2>
              <CloseEditorButton onClick={close} />
            </div>
            <p className="admin-manager__note">
              It shows on the Documents page to everyone it is visible to as
              soon as it uploads.
            </p>
            <div className="field">
              <label htmlFor="doc-upload-title">Title</label>
              <input
                ref={titleField}
                id="doc-upload-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Bylaws (2024)"
                required
              />
            </div>
            <div className="admin-manager__pair">
              <div className="field">
                <label htmlFor="doc-upload-category">Category</label>
                <select
                  id="doc-upload-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {DOCUMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="doc-upload-visibility">Visible to</label>
                <select
                  id="doc-upload-visibility"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as Visibility)}
                >
                  {VISIBILITY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <DetailFields
              idPrefix="doc-upload"
              description={description}
              documentDate={documentDate}
              onChange={(patch) => {
                if (patch.description !== undefined)
                  setDescription(patch.description);
                if (patch.documentDate !== undefined)
                  setDocumentDate(patch.documentDate);
              }}
            />
            <div className="field">
              <label htmlFor="doc-upload-file">File (max 25 MB)</label>
              <input
                id="doc-upload-file"
                className="admin-manager__file"
                type="file"
                accept={ACCEPT_ATTR}
                aria-describedby="doc-upload-file-hint"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                required
              />
              <span id="doc-upload-file-hint" className="field__hint">
                Allowed: PDF, Word (.doc/.docx), Excel (.xls/.xlsx), CSV, text,
                Markdown.
              </span>
            </div>
            {dupWarning && (
              <Alert
                tone="warning"
                title="A similar document is already on the site:"
              >
                <ul className="admin-manager__list">
                  {dupWarning.similar.map((s) => (
                    <li key={s.id}>
                      {s.title ?? 'Untitled'}{' '}
                      <span className="admin-manager__note">
                        ({s.filename ?? 'unknown filename'})
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="admin-manager__actions">
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => setDupWarning(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={uploading}
                    onClick={() => void submitUpload(true)}
                  >
                    Upload anyway
                  </button>
                </div>
              </Alert>
            )}
            <div className="admin-manager__actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={close}
              >
                Cancel
              </button>
              <button className="btn" type="submit" disabled={uploading}>
                {uploading ? 'Uploading…' : 'Upload document'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
