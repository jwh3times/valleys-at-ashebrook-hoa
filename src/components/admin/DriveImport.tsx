import { useCallback, useEffect, useState } from 'react';
import { DOCUMENT_CATEGORIES } from '../../lib/types';
import {
  fetchDriveStatus,
  importDriveFile,
  previewDriveFiles,
  startPickerSession,
  type DriveStatus,
  type ImportResult,
  type PreviewFile,
} from '../../lib/drive';
import { pickDriveFiles } from '../../lib/drive-picker';
import {
  DOCUMENT_DATE_HINT,
  DOCUMENT_DESCRIPTION_MAX,
  documentDetailsError,
} from '../../lib/document-dates';
import Alert from '../ui/Alert';
import StatusBadge from '../ui/StatusBadge';
import { TIER_LABELS } from '../ui/TierBadge';

// #290 slice 3 (spec decisions 2-4, 8): "Import from Google Drive" beside
// Upload. Pick in Google Picker, preview what each file would become, set
// category (required, no default) and visibility (default board) for the batch
// or per file, then import one file at a time with a result per row. The
// preview is a data table in the Announcements layout (#754), its rows
// stacked on a phone with each control under its column's name.

const MAX_FILES = 10;
const VISIBILITIES = ['board', 'homeowner', 'public'] as const;

const defaultPick = async () =>
  pickDriveFiles(await startPickerSession(), MAX_FILES);

interface RowSettings {
  title: string;
  category: string;
  visibility: string;
  /** #732: blank by default, never taken from Drive. */
  description: string;
  documentDate: string;
}

type RowOutcome = { kind: 'importing' } | ImportResult;

const importable = (f: PreviewFile) => f.plan !== 'refused';

export function DriveImportButton({
  onImported,
  pick = defaultPick,
}: {
  onImported: () => void;
  pick?: () => Promise<string[]>;
}) {
  const [status, setStatus] = useState<DriveStatus | null>(null);
  const loadStatus = useCallback(
    () => fetchDriveStatus().catch((): DriveStatus | null => null),
    [],
  );
  useEffect(() => {
    let live = true;
    async function start() {
      const loaded = await loadStatus();
      if (live) setStatus(loaded);
    }
    void start();
    return () => {
      live = false;
    };
  }, [loadStatus]);

  const [files, setFiles] = useState<PreviewFile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!status) return null;
  const connected = status.status === 'connected';

  async function open() {
    setError(null);
    setBusy(true);
    try {
      const fileIds = await pick();
      if (fileIds.length === 0) return;
      setFiles(await previewDriveFiles(fileIds.slice(0, MAX_FILES)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Drive failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="drive-import">
      <div className="drive-import__start">
        <button
          type="button"
          className="btn btn--secondary"
          disabled={!connected || busy}
          onClick={open}
        >
          Import from Google Drive
        </button>
        {status.status === 'none' && (
          <p className="admin-manager__note">
            Google Drive isn't connected. Ask a System Administrator to connect
            it.
          </p>
        )}
        {status.status === 'broken' && (
          <p className="admin-manager__note">
            The Google Drive connection stopped working. Ask a System
            Administrator to reconnect it.
          </p>
        )}
        {connected && (
          <p className="admin-manager__note">
            Google shows files from the association's Google account. If it asks
            you to sign in, sign in to that account in this browser. You can
            stay signed in to your own account too.
          </p>
        )}
      </div>
      {error && <Alert tone="danger">Error: {error}</Alert>}
      {files && (
        <ImportTable
          // A new pick is a new batch: fresh settings and results, never the
          // previous batch's state applied to different files.
          key={files.map((f) => f.fileId).join('|')}
          files={files}
          onDone={onImported}
          onClose={() => setFiles(null)}
        />
      )}
    </div>
  );
}

function ImportTable({
  files,
  onDone,
  onClose,
}: {
  files: PreviewFile[];
  onDone: () => void;
  onClose: () => void;
}) {
  const [batchCategory, setBatchCategory] = useState('');
  const [batchVisibility, setBatchVisibility] = useState('board');
  const [settings, setSettings] = useState<Record<string, RowSettings>>(() =>
    Object.fromEntries(
      files.filter(importable).map((f) => [
        f.fileId,
        {
          title: f.title ?? f.name,
          category: '',
          visibility: 'board',
          description: '',
          documentDate: '',
        },
      ]),
    ),
  );
  const [outcomes, setOutcomes] = useState<Record<string, RowOutcome>>({});
  const [running, setRunning] = useState(false);

  const rows = files.filter(importable);
  const detailErrors = rows
    .map((f) => {
      const { description, documentDate } = settings[f.fileId];
      const error = documentDetailsError(description, documentDate);
      return error ? { name: f.name, error } : null;
    })
    .filter((e) => e !== null);
  const ready =
    rows.length > 0 &&
    detailErrors.length === 0 &&
    rows.every(
      (f) => settings[f.fileId].title.trim() && settings[f.fileId].category,
    );

  function setRow(fileId: string, patch: Partial<RowSettings>) {
    setSettings((s) => ({ ...s, [fileId]: { ...s[fileId], ...patch } }));
  }
  function setAll(patch: Partial<RowSettings>) {
    setSettings((s) =>
      Object.fromEntries(
        Object.entries(s).map(([id, row]) => [id, { ...row, ...patch }]),
      ),
    );
  }

  async function importOne(file: PreviewFile, confirmDuplicate: boolean) {
    const row = settings[file.fileId];
    setOutcomes((o) => ({ ...o, [file.fileId]: { kind: 'importing' } }));
    const result = await importDriveFile({
      fileId: file.fileId,
      expectedModifiedTime: file.modifiedTime ?? '',
      title: row.title.trim(),
      category: row.category,
      visibility: row.visibility,
      description: row.description.trim(),
      documentDate: row.documentDate.trim(),
      confirmDuplicate,
    }).catch((err: unknown): ImportResult => ({
      kind: 'failed',
      message: err instanceof Error ? err.message : 'Import failed.',
    }));
    setOutcomes((o) => ({ ...o, [file.fileId]: result }));
    return result;
  }

  async function importAll() {
    setRunning(true);
    let any = false;
    for (const file of rows) {
      if (outcomes[file.fileId]?.kind === 'imported') continue;
      const result = await importOne(file, false);
      if (result.kind === 'imported') any = true;
    }
    setRunning(false);
    if (any) onDone();
  }

  async function importAnyway(file: PreviewFile) {
    const result = await importOne(file, true);
    if (result.kind === 'imported') onDone();
  }

  return (
    <section
      className="drive-import__preview"
      aria-labelledby="drive-import-heading"
    >
      <h2 id="drive-import-heading" className="admin-manager__editor-title">
        Import from Google Drive
      </h2>
      <div className="admin-manager__pair">
        <div className="field">
          <label htmlFor="drive-import-category">Category for every file</label>
          <select
            id="drive-import-category"
            value={batchCategory}
            onChange={(e) => {
              setBatchCategory(e.target.value);
              setAll({ category: e.target.value });
            }}
          >
            <option value="">Choose a category</option>
            {DOCUMENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="drive-import-visibility">
            Visible to, for every file
          </label>
          <select
            id="drive-import-visibility"
            value={batchVisibility}
            onChange={(e) => {
              setBatchVisibility(e.target.value);
              setAll({ visibility: e.target.value });
            }}
          >
            {VISIBILITIES.map((v) => (
              <option key={v} value={v}>
                {TIER_LABELS[v]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="admin-manager__table">
        <table className="data-table data-table--stack drive-import__table">
          <thead>
            <tr>
              <th scope="col">Drive file</th>
              <th scope="col">Stored as</th>
              <th scope="col">Title</th>
              <th scope="col">Category</th>
              <th scope="col">Visible to</th>
              <th scope="col">Document Date</th>
              <th scope="col">Description</th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {files.map((f) => {
              const row = settings[f.fileId];
              const outcome = outcomes[f.fileId];
              return (
                <tr key={f.fileId}>
                  <th scope="row" className="data-table__title">
                    {f.name}
                    {f.newerVersionOf?.map((d) => (
                      <span key={d.id} className="data-table__secondary">
                        A newer version of "{d.title}", already in the library.
                      </span>
                    ))}
                    {f.nearDuplicates?.map((d) => (
                      <span key={d.id} className="data-table__secondary">
                        Similar to "{d.title}", already in the library.
                      </span>
                    ))}
                  </th>
                  {f.plan === 'refused' ? (
                    <td colSpan={7}>{f.refusal}</td>
                  ) : (
                    <>
                      <td>
                        <span className="data-table__label">Stored as</span>{' '}
                        {f.storedAs?.toUpperCase()}
                      </td>
                      <td className="drive-import__control">
                        <span className="data-table__label" aria-hidden="true">
                          Title
                        </span>
                        <input
                          className="input"
                          aria-label={`Title: ${f.name}`}
                          value={row.title}
                          onChange={(e) =>
                            setRow(f.fileId, { title: e.target.value })
                          }
                        />
                      </td>
                      <td className="drive-import__control">
                        <span className="data-table__label" aria-hidden="true">
                          Category
                        </span>
                        <select
                          className="input"
                          aria-label={`Category: ${f.name}`}
                          value={row.category}
                          onChange={(e) =>
                            setRow(f.fileId, { category: e.target.value })
                          }
                        >
                          <option value="">Choose a category</option>
                          {DOCUMENT_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="drive-import__control">
                        <span className="data-table__label" aria-hidden="true">
                          Visible to
                        </span>
                        <select
                          className="input"
                          aria-label={`Visible to: ${f.name}`}
                          value={row.visibility}
                          onChange={(e) =>
                            setRow(f.fileId, { visibility: e.target.value })
                          }
                        >
                          {VISIBILITIES.map((v) => (
                            <option key={v} value={v}>
                              {TIER_LABELS[v]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="drive-import__control">
                        <span className="data-table__label" aria-hidden="true">
                          Document Date
                        </span>
                        <input
                          className="input"
                          aria-label={`Document Date: ${f.name}`}
                          aria-describedby="drive-import-date-hint"
                          inputMode="numeric"
                          autoComplete="off"
                          size={10}
                          value={row.documentDate}
                          onChange={(e) =>
                            setRow(f.fileId, { documentDate: e.target.value })
                          }
                        />
                      </td>
                      <td className="drive-import__control">
                        <span className="data-table__label" aria-hidden="true">
                          Description
                        </span>
                        <textarea
                          className="input"
                          aria-label={`Description: ${f.name}`}
                          maxLength={DOCUMENT_DESCRIPTION_MAX}
                          rows={2}
                          value={row.description}
                          onChange={(e) =>
                            setRow(f.fileId, { description: e.target.value })
                          }
                        />
                      </td>
                      <td className="drive-import__result">
                        <span className="data-table__label">Result</span>{' '}
                        <span>
                          {outcome?.kind === 'importing' && 'Importing…'}
                          {outcome?.kind === 'imported' && (
                            <StatusBadge tone="success">Imported</StatusBadge>
                          )}
                          {outcome?.kind === 'failed' && outcome.message}
                          {outcome?.kind === 'near-duplicate' && (
                            <>
                              Similar to{' '}
                              {outcome.similar
                                .map((d) => `"${d.title}"`)
                                .join(', ')}
                              , already in the library.{' '}
                              <button
                                type="button"
                                className="btn btn--small btn--secondary"
                                aria-label={`Import anyway: ${row.title}`}
                                onClick={() => importAnyway(f)}
                              >
                                Import anyway
                              </button>
                            </>
                          )}
                        </span>
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p id="drive-import-date-hint" className="admin-manager__note">
        Document Date is the date a file carries: {DOCUMENT_DATE_HINT}. Leave it
        blank if it has none; Drive's own dates are never used. A description is
        optional, up to {DOCUMENT_DESCRIPTION_MAX} characters.
      </p>
      {detailErrors.length > 0 && (
        <Alert tone="danger">
          {detailErrors.map((e) => (
            <p key={e.name}>
              {e.name}: {e.error}
            </p>
          ))}
        </Alert>
      )}
      <div className="admin-manager__actions">
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Close
        </button>
        <button
          type="button"
          className="btn"
          disabled={!ready || running}
          onClick={importAll}
        >
          Import
        </button>
      </div>
    </section>
  );
}
