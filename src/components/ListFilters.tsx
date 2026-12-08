import type { MouseEvent, ReactNode } from 'react';

// The List template's filters (#723), shared by ListLayout and the document
// library's island (#733). On a wide screen they are a column beside the
// list; on a narrow one a sheet: a native popover the Filters button opens
// with `popovertarget`, so it works without JavaScript. Every filter is a link
// to a URL the server renders, the current one marked `aria-current`.
//
// The phone Documents artboard draws four more parts, built here so every
// List page with filters picks them up (decided on #733): a Clear action in
// the sheet's header, a full-width "Show N results" button at its foot, a chip
// beside the Filters button naming the active filter, and a count beside each
// option.
//
// ListLayout renders these on the server with no client directive. The
// library's island renders them too, passing `onNavigate` to take a link's
// click in place; without it every link simply navigates.

export const LIST_FILTERS_ID = 'list-filters';

export interface ListFilterLink {
  href: string;
  label: string;
  current: boolean;
  /** How many the option would show; left out where a page doesn't count. */
  count?: number;
}

export interface ListFilterGroup {
  title: string;
  links: ListFilterLink[];
  /**
   * Shown in the sheet only. The library's sort is a pair of links in its
   * toolbar on a wide screen and a group in the sheet on a narrow one.
   */
  sheetOnly?: boolean;
}

/** The filter that narrows the list, and the link that lifts it. */
export interface ListActiveFilter {
  label: string;
  clearHref: string;
}

/** Takes a link's click in place; leaves it to navigate otherwise. */
export type ListNavigate = (
  href: string,
  event: MouseEvent<HTMLAnchorElement>,
) => void;

/**
 * Whether a click is a plain one the page may take in place. A new tab or
 * window, or any button but the main one, is the browser's to handle.
 */
export function isPlainClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return !(
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  );
}

function CloseIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
      <path
        d="m3 3 8 8M11 3l-8 8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function FilterGroup({
  group,
  onNavigate,
}: {
  group: ListFilterGroup;
  onNavigate?: ListNavigate;
}) {
  return (
    <div
      className={
        group.sheetOnly
          ? 'list-page__filter-group list-page__filter-group--sheet'
          : 'list-page__filter-group'
      }
    >
      <p className="list-page__filter-heading">{group.title}</p>
      <ul className="list-page__filter-list">
        {group.links.map(({ href, label, current, count }) => (
          <li key={href}>
            <a
              className="list-page__filter"
              href={href}
              aria-current={current ? 'page' : undefined}
              onClick={onNavigate ? (e) => onNavigate(href, e) : undefined}
            >
              <span className="list-page__filter-label">{label}</span>
              {count !== undefined && (
                <span className="list-page__filter-count">{count}</span>
              )}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The filters: a column beside the list on a wide screen, the sheet on a
 * narrow one. Clear shows while a filter is active; the foot's button closes
 * the sheet on the list it now shows.
 */
export function ListFilterSheet({
  groups,
  active,
  resultsLabel,
  onNavigate,
}: {
  groups: ListFilterGroup[];
  active?: ListActiveFilter | null;
  /** The foot's button, such as "Show 3 resolutions". */
  resultsLabel?: string;
  onNavigate?: ListNavigate;
}) {
  return (
    <div id={LIST_FILTERS_ID} className="list-page__filters" popover="auto">
      <div className="list-page__sheet-top">
        <span className="list-page__sheet-title">Filters</span>
        {active && (
          <a
            className="list-page__sheet-clear"
            href={active.clearHref}
            onClick={
              onNavigate ? (e) => onNavigate(active.clearHref, e) : undefined
            }
          >
            Clear
          </a>
        )}
        <button
          type="button"
          className="list-page__sheet-close"
          popoverTarget={LIST_FILTERS_ID}
          popoverTargetAction="hide"
          aria-label="Close filters"
        >
          <CloseIcon size={16} />
        </button>
      </div>
      <nav aria-label="Filters" className="list-page__filters-nav">
        {groups.map((group) => (
          <FilterGroup
            key={group.title}
            group={group}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
      {resultsLabel && (
        <button
          type="button"
          className="list-page__sheet-show"
          popoverTarget={LIST_FILTERS_ID}
          popoverTargetAction="hide"
        >
          {resultsLabel}
        </button>
      )}
    </div>
  );
}

/**
 * The line above the list: the Filters button and the active filter's chip
 * on a narrow screen, then the count. `children` go at the far end (the
 * library's sort on a wide screen).
 */
export function ListToolbar({
  hasFilters,
  active,
  count,
  countContext,
  onNavigate,
  children,
}: {
  hasFilters: boolean;
  active?: ListActiveFilter | null;
  /** What the list holds, such as "3 meetings". Left out of an empty list. */
  count?: string;
  /** Read after the count: "in force", "in all". */
  countContext?: string;
  onNavigate?: ListNavigate;
  children?: ReactNode;
}) {
  if (!hasFilters && !count && !children) return null;
  return (
    <div className="list-page__toolbar">
      {hasFilters && (
        <button
          type="button"
          className="list-page__filters-button"
          popoverTarget={LIST_FILTERS_ID}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          Filters
        </button>
      )}
      {hasFilters && active && (
        <a
          className="list-page__chip"
          href={active.clearHref}
          aria-label={`Remove filter: ${active.label}`}
          onClick={
            onNavigate ? (e) => onNavigate(active.clearHref, e) : undefined
          }
        >
          {active.label}
          <CloseIcon size={12} />
        </a>
      )}
      {count && (
        <p className="list-page__count" aria-live="polite">
          <strong>{count}</strong>
          {countContext && ` ${countContext}`}
        </p>
      )}
      {children && <div className="list-page__toolbar-end">{children}</div>}
    </div>
  );
}
