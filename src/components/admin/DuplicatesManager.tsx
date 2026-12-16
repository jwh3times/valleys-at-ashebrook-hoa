import { useState } from 'react';
import { fetchDuplicates, resolveDuplicates } from '../../lib/admin';
import type { DupeGroupView, DuplicatesView } from '../../lib/types';
import Alert from '../ui/Alert';
import StatusBadge, { type StatusTone } from '../ui/StatusBadge';
import TierBadge from '../ui/TierBadge';
import { useAdminResource } from './useAdminResource';

// The Duplicates panel (#754) in the Announcements layout (#748): a page
// title, the scan's progress, and each group of matching files as a data
// table (stacked rows on a phone) whose rows carry a Delete check and a View
// link, with the group's actions under it.

const EMPTY: DuplicatesView = { exact: [], near: [], remaining: 0 };

function HashCode({ hash }: { hash?: string | null }) {
  return (
    <code className="duplicates__hash">
      {hash && hash.length > 0 ? hash : 'not hashed yet'}
    </code>
  );
}

/** What kind of match a group is, and the tone its badge takes. */
function matchLabel(
  group: DupeGroupView,
  kind: 'exact' | 'near',
): { label: string; tone: StatusTone } {
  if (kind === 'near') return { label: 'Near match', tone: 'neutral' };
  if (group.autoResolvable)
    return { label: 'Same-tier exact', tone: 'success' };
  if (group.sameTier === false)
    return { label: 'Cross-tier exact', tone: 'accent' };
  return { label: 'Exact match', tone: 'success' };
}

function GroupCard({
  group,
  kind,
  onResolve,
  busy,
}: {
  group: DupeGroupView;
  kind: 'exact' | 'near';
  onResolve: (keepIds: string[], deleteIds: string[]) => void;
  busy: boolean;
}) {
  const [deleteIds, setDeleteIds] = useState<Set<string>>(new Set());
  const allIds = group.members.map((m) => m.id);
  const keepIds = allIds.filter((id) => !deleteIds.has(id));
  const deletingAll = deleteIds.size > 0 && keepIds.length === 0;

  const toggle = (id: string) =>
    setDeleteIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const selectAllButSuggested = () =>
    setDeleteIds(new Set(allIds.filter((id) => id !== group.suggestedKeepId)));

  const { label, tone } = matchLabel(group, kind);
  const recommendation =
    group.recommendation ??
    (kind === 'exact'
      ? 'These files have identical bytes.'
      : 'These files have similar metadata and should be reviewed manually.');
  const groupLabel = group.members.map((member) => member.title).join(', ');
  const headingId = `duplicates-${kind}-${group.members[0].id}`;
  const suggests = kind === 'exact' && group.autoResolvable;

  return (
    <section className="duplicates__group" aria-labelledby={headingId}>
      <div className="duplicates__group-head">
        <h2 id={headingId} className="admin-manager__editor-title">
          {kind === 'exact' ? 'Identical files' : 'Possibly the same document'}
          {group.reason ? ` - ${group.reason}` : ''}
        </h2>
        <StatusBadge tone={tone}>{label}</StatusBadge>
      </div>
      <p className="duplicates__advice">
        {recommendation} Check each file you want to delete; unchecked files are
        kept and marked reviewed.
      </p>
      {kind === 'exact' && group.contentHash && (
        <p className="duplicates__hash-line">
          SHA-256: <HashCode hash={group.contentHash} />
        </p>
      )}
      <div className="admin-manager__table">
        <table className="data-table data-table--stack">
          <thead>
            <tr>
              <th scope="col">Title</th>
              <th scope="col">File</th>
              <th scope="col">Category</th>
              <th scope="col">Visible to</th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {group.members.map((m) => (
              <tr key={m.id}>
                <th scope="row" className="data-table__title">
                  {m.title}
                  {suggests && m.id === group.suggestedKeepId && (
                    <span className="badge duplicates__badge">Suggested</span>
                  )}
                  {m.verifiedAt && (
                    <span className="badge duplicates__badge">Kept ✓</span>
                  )}
                  {kind === 'near' && (
                    <span className="data-table__secondary">
                      SHA-256: <HashCode hash={m.contentHash} />
                    </span>
                  )}
                </th>
                <td className="duplicates__file">
                  <span className="data-table__label">File</span> {m.filename}
                </td>
                <td>
                  <span className="data-table__label">Category</span>{' '}
                  {m.category}
                </td>
                <td>
                  <span className="data-table__label">Visible to</span>{' '}
                  <TierBadge tier={m.visibility} />
                </td>
                <td className="data-table__actions">
                  <div className="data-table__buttons">
                    <label className="admin-check">
                      <input
                        type="checkbox"
                        aria-label={`Delete: ${m.title}`}
                        checked={deleteIds.has(m.id)}
                        onChange={() => toggle(m.id)}
                      />
                      <span className="admin-check__mark" aria-hidden="true" />
                      Delete
                    </label>
                    <a
                      className="btn btn--small btn--secondary"
                      aria-label={`View document: ${m.title}`}
                      href={`/api/files/${m.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View
                    </a>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="duplicates__actions">
        {suggests && (
          <button
            type="button"
            className="btn btn--small btn--quiet"
            aria-label={`Select all but suggested in duplicate group: ${groupLabel}`}
            onClick={selectAllButSuggested}
          >
            Select all but suggested
          </button>
        )}
        <div className="admin-manager__actions">
          <button
            type="button"
            className="btn btn--secondary"
            aria-label={`Keep all files in duplicate group: ${groupLabel}`}
            disabled={busy}
            onClick={() => onResolve(allIds, [])}
          >
            Keep all (mark reviewed)
          </button>
          <button
            type="button"
            className="btn btn--danger"
            aria-label={`${deletingAll ? 'Keep at least one file' : `Delete ${deleteIds.size} selected`} from duplicate group: ${groupLabel}`}
            disabled={busy || deleteIds.size === 0 || deletingAll}
            onClick={() => onResolve(keepIds, [...deleteIds])}
          >
            {deletingAll
              ? 'Keep at least one file'
              : `Delete ${deleteIds.size} selected`}
          </button>
        </div>
      </div>
    </section>
  );
}

export default function DuplicatesManager() {
  const { data, loading, reload, busy, msg, run } =
    useAdminResource<DuplicatesView>(fetchDuplicates, EMPTY);

  async function handleResolve(keepIds: string[], deleteIds: string[]) {
    if (
      deleteIds.length > 0 &&
      !confirm(
        `Delete ${deleteIds.length} duplicate file(s)? This cannot be undone.`,
      )
    )
      return;
    await run(
      async () => {
        await resolveDuplicates(keepIds, deleteIds);
        await reload();
      },
      deleteIds.length > 0 ? 'Duplicates resolved.' : 'Marked as reviewed.',
    );
  }

  const total = data.exact.length + data.near.length;
  const isError = msg.startsWith('Error:');

  return (
    <div className="admin-manager">
      <div className="admin-manager__head">
        <div>
          <p className="admin-page__eyebrow">Tools</p>
          <h1 className="admin-page__title">Duplicates</h1>
        </div>
      </div>
      <p className="admin-manager__note duplicates__intro">
        Identical files share a SHA-256 hash. Check the files you want to delete
        and keep the rest; kept files are marked reviewed and drop off this list
        until a matching document is uploaded again.
      </p>

      {msg && <Alert tone={isError ? 'danger' : 'success'}>{msg}</Alert>}
      {data.remaining > 0 && (
        <div className="duplicates__scanning">
          <Alert tone="info">
            Still scanning... {data.remaining} file(s) not yet hashed.
          </Alert>
          <button
            type="button"
            className="btn btn--small btn--secondary"
            // reload() rethrows so `run()`-wrapped callers still see a failed
            // refresh; here there is no wrapper, and the error is already in
            // `msg`, so the catch just avoids an unhandled rejection.
            onClick={() => void reload().catch(() => {})}
          >
            Continue scanning
          </button>
        </div>
      )}

      {loading ? (
        <p className="admin-manager__empty duplicates__empty">
          Scanning documents...
        </p>
      ) : total === 0 ? (
        <p className="admin-manager__empty duplicates__empty">
          No duplicates found.
        </p>
      ) : (
        <>
          <p className="admin-manager__count duplicates__count">
            {total === 1 ? '1 group to review' : `${total} groups to review`}
          </p>
          {data.exact.map((g) => (
            <GroupCard
              key={g.members[0].id}
              group={g}
              kind="exact"
              busy={busy}
              onResolve={handleResolve}
            />
          ))}
          {data.near.map((g) => (
            <GroupCard
              key={g.members[0].id}
              group={g}
              kind="near"
              busy={busy}
              onResolve={handleResolve}
            />
          ))}
        </>
      )}
    </div>
  );
}
