import { useRef, useState } from 'react';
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
import { useAdminResource } from './useAdminResource';
import { EditParamNotice, useEditParam } from './useEditParam';
import { DOCUMENT_EXTENSIONS } from '../../lib/document-types';
import { DriveImportButton } from './DriveImport';
import {
  DOCUMENT_DATE_HINT,
  DOCUMENT_DESCRIPTION_MAX,
  compareDocumentDatesNewestFirst,
  documentDetailsError,
  formatDocumentDate,
} from '../../lib/document-dates';

type EditForm = {
  title: string;
  category: string;
  visibility: Visibility;
  tenantVisible: boolean;
  description: string;
  documentDate: string;
};

// #732: the list as loaded (most recently updated first), or by Document
// Date. Newest first puts undated documents last, the library's Newest rule;
// oldest first puts them first, so the blanks are easy to find and fill.
type Sort = 'updated' | 'date-desc' | 'date-asc';
const SORT_OPTIONS: { value: Sort; label: string }[] = [
  { value: 'updated', label: 'Last updated' },
  { value: 'date-desc', label: 'Document Date, newest first' },
  { value: 'date-asc', label: 'Document Date, oldest first' },
];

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
  const hintStyle = {
    fontSize: '13px',
    color: 'var(--color-text-muted)',
    marginTop: '6px',
  };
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
        <p id={`${idPrefix}-description-hint`} style={hintStyle}>
          A sentence or two on what this is, shown with the document. Up to{' '}
          {DOCUMENT_DESCRIPTION_MAX} characters.
        </p>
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
        <p id={`${idPrefix}-date-hint`} style={hintStyle}>
          The date the document carries: {DOCUMENT_DATE_HINT}. Leave it blank if
          it has none.
        </p>
      </div>
    </>
  );
}

const VISIBILITY_OPTIONS: { value: Visibility; label: string }[] = [
  { value: 'public', label: 'Public (everyone)' },
  { value: 'homeowner', label: 'Homeowners only' },
  { value: 'board', label: 'Board only' },
];

// Segmented filter for the document list. 'all' is the reset that shows every
// doc; 'tenant' is the homeowner documents marked Tenant-Visible (#294).
type Filter = Visibility | 'all' | 'tenant';
const FILTER_TABS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'public', label: 'Public' },
  { value: 'homeowner', label: 'Homeowners' },
  { value: 'board', label: 'Board' },
  { value: 'tenant', label: 'Tenant-Visible' },
];

function matchesFilter(d: AdminDocumentItem, filter: Filter): boolean {
  if (filter === 'all') return true;
  if (filter === 'tenant') return d.tenantVisible;
  return d.visibility === filter;
}

const ACCEPT_ATTR = DOCUMENT_EXTENSIONS.map((e) => `.${e}`).join(',');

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
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const editNotice = useEditParam({
    items,
    loading,
    loadFailed: loadError !== '',
    editingId: editingId,
    open: startEdit,
  });
  const [editForm, setEditForm] = useState<EditForm>({
    title: '',
    category: DOCUMENT_CATEGORIES[0],
    visibility: 'public',
    tenantVisible: false,
    description: '',
    documentDate: '',
  });
  const fileInput = useRef<HTMLInputElement>(null);

  function startEdit(d: AdminDocumentItem) {
    setEditingId(d.id);
    setEditForm({
      title: d.title,
      category: d.category,
      visibility: d.visibility,
      tenantVisible: d.tenantVisible,
      description: d.description ?? '',
      documentDate: d.documentDate ?? '',
    });
    setMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetEdit() {
    setEditingId(null);
  }

  async function submitUpload(confirmDuplicate: boolean) {
    setMsg('');
    if (!file) {
      setMsg('Please choose a file.');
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
      setDupWarning(null);
      setTitle('');
      setDescription('');
      setDocumentDate('');
      setFile(null);
      if (fileInput.current) fileInput.current.value = '';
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
      setMsg('Please choose a file.');
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!DOCUMENT_EXTENSIONS.includes(ext)) {
      setMsg(
        'Unsupported file type. Allowed: PDF, Word, Excel, CSV, text, Markdown.',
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
    if (!editingId) return;
    const invalid = documentDetailsError(
      editForm.description,
      editForm.documentDate,
    );
    if (invalid) {
      setMsg(`Error: ${invalid}`);
      return;
    }
    await run(async () => {
      await editDocument(editingId, editForm);
      resetEdit();
      await reload();
    }, 'Document updated.');
  }

  async function handleDelete(item: AdminDocumentItem) {
    if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    // run() shows a refusal, such as a document cited as evidence (#442),
    // instead of dropping it; the list reloads either way.
    await run(async () => {
      await deleteDocument(item.id);
    }, 'Document deleted.');
    await reload();
  }

  const q = query.trim().toLowerCase();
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
    <div className="admin-panel">
      <div className="admin-bar">
        <h1>Documents</h1>
      </div>
      <p className="admin-panel__intro">
        Upload, organize, and remove the documents shown on the public Documents
        page.
      </p>

      {msg && <div className="form-message form-message--success">{msg}</div>}
      <EditParamNotice notice={editNotice} />

      {editingId ? (
        <form
          className="panel-card"
          onSubmit={handleEdit}
          style={{ marginBottom: '26px' }}
        >
          <div className="panel-editor__title">Edit Document</div>
          <div className="field-grid" style={{ marginBottom: '16px' }}>
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="doc-edit-title">Title</label>
              <input
                id="doc-edit-title"
                type="text"
                value={editForm.title}
                onChange={(e) =>
                  setEditForm({ ...editForm, title: e.target.value })
                }
                required
              />
            </div>
            <div className="field" style={{ margin: 0 }}>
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
          </div>
          <div className="field">
            <label htmlFor="doc-edit-visibility">Visibility</label>
            <select
              id="doc-edit-visibility"
              value={editForm.visibility}
              onChange={(e) =>
                setEditForm({
                  ...editForm,
                  visibility: e.target.value as Visibility,
                  // The mark belongs to the homeowner tier only; the server
                  // clears it too when a document leaves that tier.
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
          {editForm.visibility === 'homeowner' && (
            <div className="field">
              <label>
                <input
                  type="checkbox"
                  checked={editForm.tenantVisible}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      tenantVisible: e.target.checked,
                    })
                  }
                />{' '}
                Tenant-Visible
              </label>
              <p
                style={{
                  fontSize: '13px',
                  color: 'var(--color-text-muted)',
                  marginTop: '6px',
                }}
              >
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
          <div className="btn-row">
            <button className="btn btn--small" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save Changes'}
            </button>
            <button
              type="button"
              className="btn btn--outline btn--small"
              onClick={resetEdit}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <form
          className="panel-card"
          onSubmit={handleUpload}
          style={{ marginBottom: '26px' }}
        >
          <div className="panel-editor__title">Upload a document</div>
          <div className="field-grid" style={{ marginBottom: '16px' }}>
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="doc-upload-title">Title</label>
              <input
                id="doc-upload-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Bylaws (2024)"
                required
              />
            </div>
            <div className="field" style={{ margin: 0 }}>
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
          </div>
          <div className="field">
            <label htmlFor="doc-upload-visibility">Visibility</label>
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
              ref={fileInput}
              type="file"
              accept={ACCEPT_ATTR}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              required
            />
            <p
              style={{
                fontSize: '13px',
                color: 'var(--color-text-muted)',
                marginTop: '6px',
              }}
            >
              Allowed: PDF, Word (.doc/.docx), Excel (.xls/.xlsx), CSV, text,
              Markdown.
            </p>
          </div>
          <div className="btn-row">
            <button
              className="btn btn--small"
              type="submit"
              disabled={uploading}
            >
              {uploading ? 'Uploading…' : 'Upload document'}
            </button>
          </div>
          {dupWarning && (
            <div
              className="form-message"
              style={{ marginTop: '12px' }}
              role="alert"
            >
              <p style={{ margin: '0 0 8px' }}>
                A similar document is already on the site:
              </p>
              <ul style={{ margin: '0 0 10px 18px' }}>
                {dupWarning.similar.map((s) => (
                  <li key={s.id}>
                    {s.title ?? 'Untitled'}{' '}
                    <span className="muted">
                      ({s.filename ?? 'unknown filename'})
                    </span>
                  </li>
                ))}
              </ul>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn--small"
                  disabled={uploading}
                  onClick={() => submitUpload(true)}
                >
                  Upload anyway
                </button>
                <button
                  type="button"
                  className="btn btn--outline btn--small"
                  onClick={() => setDupWarning(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      {/* #290 slice 3: imports go through the same store as uploads. */}
      <DriveImportButton onImported={() => void reload()} />

      {!loading && items.length > 0 && (
        <div className="field" style={{ marginBottom: '14px' }}>
          <label htmlFor="doc-search">Search</label>
          <input
            id="doc-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title or filename…"
          />
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="field" style={{ marginBottom: '14px' }}>
          <label htmlFor="doc-sort">Sort by</label>
          <select
            id="doc-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {!loading && items.length > 0 && (
        <div
          className="doc-filter"
          role="group"
          aria-label="Filter documents by visibility"
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            marginBottom: '14px',
          }}
        >
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              className={`btn btn--small${filter === tab.value ? '' : ' btn--outline'}`}
              aria-pressed={filter === tab.value}
              onClick={() => setFilter(tab.value)}
            >
              {tab.label} ({countFor(tab.value)})
            </button>
          ))}
        </div>
      )}

      <div className="panel-list">
        {loading ? (
          <p className="loading panel-pad">Loading…</p>
        ) : items.length === 0 ? (
          <p className="muted panel-pad">None yet.</p>
        ) : shown.length === 0 ? (
          <p className="muted panel-pad">
            {q
              ? 'No documents match your search.'
              : 'No documents are set to this visibility.'}
          </p>
        ) : (
          shown.map((d) => (
            <div key={d.id} className="list-row">
              <div className="admin-row-main">
                <div className="admin-row-title">{d.title}</div>
                <div className="admin-row-sub">
                  {d.category} &middot; {d.visibility} &middot;{' '}
                  {d.documentDate
                    ? `Dated ${formatDocumentDate(d.documentDate)}`
                    : 'No Document Date'}
                  {d.uploadedBy && (
                    <>
                      {' '}
                      &middot; Uploaded by{' '}
                      {d.uploadedByName ?? 'a former account'}
                    </>
                  )}
                  {d.tenantVisible && (
                    <span
                      className="pinned-badge"
                      title="Tenants can see this homeowner document."
                    >
                      Tenant-Visible
                    </span>
                  )}
                  {d.ragStatus === 'unsupported' && (
                    <span
                      className="pinned-badge"
                      title="This file (a scan or unsupported format) couldn't be made searchable — download still works."
                    >
                      Not searchable
                    </span>
                  )}
                </div>
              </div>
              <div className="row-actions">
                <a
                  className="row-link"
                  aria-label={`View document: ${d.title}`}
                  href={`/api/files/${d.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View
                </a>
                <button
                  className="row-link"
                  aria-label={`Edit document: ${d.title}`}
                  onClick={() => startEdit(d)}
                >
                  Edit
                </button>
                <button
                  className="row-link row-link--danger"
                  aria-label={`Delete document: ${d.title}`}
                  onClick={() => handleDelete(d)}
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
