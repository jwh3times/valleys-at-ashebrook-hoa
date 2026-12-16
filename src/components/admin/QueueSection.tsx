import type { ReactNode } from 'react';

// One section of a card-queue panel (#749): a region named by its heading,
// a count beside the heading, an optional note under it, then its cards, rows
// or empty text. `RequestQueue` and the Review, Compliance, Reports and
// Tenants panels draw every section with it.

export default function QueueSection({
  id,
  title,
  count,
  note,
  children,
}: {
  /** The heading's id, which names the region. */
  id: string;
  title: ReactNode;
  count?: ReactNode;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="admin-queue__section">
      <div className="admin-queue__section-head">
        <h2 id={id} className="admin-queue__heading">
          {title}
        </h2>
        {count !== undefined && count !== null && count !== '' && (
          <span className="admin-queue__count">{count}</span>
        )}
      </div>
      {note && <p className="admin-queue__section-note">{note}</p>}
      {children}
    </section>
  );
}
