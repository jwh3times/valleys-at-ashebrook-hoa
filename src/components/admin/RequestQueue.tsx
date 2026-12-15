import type { ReactNode } from 'react';

// The list half of a board request queue (#294 slice 3), the sibling of
// `QueueDialog`, drawn as the Tenancy Requests card queue (#749, spec #715):
// a labelled region with a count beside its heading, and a card per item
// with a title, a detail line, an optional note and its actions, which wrap
// below on a phone. The Tenants panel is the first queue; Review and
// Compliance draw their cards with the same `admin-queue__*` classes.

interface Props<T> {
  /** The region's heading and accessible name. */
  title: string;
  emptyText: string;
  items: T[];
  /** What the count beside the heading says, e.g. "3 requests". */
  countLabel: (count: number) => string;
  rowKey: (item: T) => string;
  rowTitle: (item: T) => ReactNode;
  rowDetail: (item: T) => ReactNode;
  rowNote?: (item: T) => ReactNode;
  /** An item that can only go one way takes the amber edge. */
  rowWarn?: (item: T) => boolean;
  rowActions: (item: T) => ReactNode;
}

export default function RequestQueue<T>({
  title,
  emptyText,
  items,
  countLabel,
  rowKey,
  rowTitle,
  rowDetail,
  rowNote,
  rowWarn,
  rowActions,
}: Props<T>) {
  const headingId = `queue-${title.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    <section aria-labelledby={headingId} className="admin-queue__section">
      <div className="admin-queue__section-head">
        <h2 id={headingId} className="admin-queue__heading">
          {title}
        </h2>
        {items.length > 0 && (
          <span className="admin-queue__count">{countLabel(items.length)}</span>
        )}
      </div>
      {items.length === 0 ? (
        <p className="admin-queue__empty">{emptyText}</p>
      ) : (
        <ul className="admin-queue__cards">
          {items.map((item) => (
            <li
              key={rowKey(item)}
              className={
                rowWarn?.(item)
                  ? 'admin-queue__card admin-queue__card--warn'
                  : 'admin-queue__card'
              }
            >
              <div className="admin-queue__main">
                <h3 className="admin-queue__title">{rowTitle(item)}</h3>
                <p className="admin-queue__detail">{rowDetail(item)}</p>
                {rowNote?.(item)}
              </div>
              <div className="admin-queue__actions">{rowActions(item)}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
