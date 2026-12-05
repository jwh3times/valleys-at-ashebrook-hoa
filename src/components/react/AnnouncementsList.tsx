import { formatDate } from '../../lib/format';
import type { Announcement } from '../../lib/types';
import StatusBadge from '../ui/StatusBadge';

interface Props {
  /** Announcements to render (read server-side and passed in). */
  items: Announcement[];
  /** Optionally cap how many announcements to show (e.g. on the home page). */
  limit?: number;
  /** Link to the full announcements page when truncated. */
  showMoreLink?: boolean;
}

// The home page's compact list. /announcements renders its own entries on the
// List template (#723); home's preview is redesigned with it (#727).
export default function AnnouncementsList({
  items,
  limit,
  showMoreLink,
}: Props) {
  if (items.length === 0)
    return <p className="muted">No announcements yet. Check back soon.</p>;

  const shown = limit ? items.slice(0, limit) : items;

  return (
    <div className="ann-list">
      {shown.map((a) => (
        <article key={a.id} className="ann">
          <div className="ann__date">
            {formatDate(a.date)}
            {a.pinned && (
              <>
                {' '}
                <StatusBadge tone="accent">Pinned</StatusBadge>
              </>
            )}
          </div>
          <div>
            <h3 className="ann__title">{a.title}</h3>
            <div className="ann__body">{a.body}</div>
          </div>
        </article>
      ))}
      {showMoreLink && limit && items.length > limit && (
        <p style={{ marginTop: '1.25rem' }}>
          <a className="link-more" href="/announcements">
            View all announcements →
          </a>
        </p>
      )}
    </div>
  );
}
