// Site Search's shapes and URLs (#734, #735), shared by the server module
// (`src/server/content/search.ts`), the `/search` page and the suggestions
// island, which may not import server code.

/** `calendar-entry` is an Association Calendar entry (#740), under the "Event" chip. */
export type SearchKind =
  | 'document'
  | 'announcement'
  | 'meeting'
  | 'resolution'
  | 'election'
  | 'calendar-entry';

/** One match, as the page lists it and the endpoint returns it. */
export interface SearchResult {
  kind: SearchKind;
  title: string;
  /** Where the record is shown: its page, its list entry's anchor, or its library row. */
  href: string;
  /** `YYYY`, `YYYY-MM` or `YYYY-MM-DD`; null for an undated document. An entry's is the day it starts. */
  date: string | null;
  /** The kind chip first, then any second chip (an announcement's category). */
  chips: string[];
  /** A document's Document Description; null for everything else. */
  snippet: string | null;
}

/** A shorter query finds nothing, so the suggestions do not ask. */
export const SEARCH_QUERY_MIN = 2;
/** The longest query kept, in characters. */
export const SEARCH_QUERY_MAX = 100;

/**
 * The query as searched: trimmed, whitespace collapsed, and cut to
 * `SEARCH_QUERY_MAX` characters. Anything that is not a string is blank.
 */
export function normalizeSearchQuery(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  return Array.from(collapsed).slice(0, SEARCH_QUERY_MAX).join('').trimEnd();
}

/** Whether a normalized query is long enough to search. */
export function isSearchable(query: string): boolean {
  return Array.from(query).length >= SEARCH_QUERY_MIN;
}

/** The results page for `q`, as a Popular chip links to it. */
export function searchHref(q: string): string {
  return `/search?${new URLSearchParams({ q })}`;
}

/** The endpoint the suggestions read. */
export function searchEndpoint(q: string): string {
  return `/api/content/search?${new URLSearchParams({ q })}`;
}

/** Admin jump search's no-JavaScript page for `q` (#746). */
export function jumpHref(q: string): string {
  return `/admin/jump?${new URLSearchParams({ q })}`;
}

/** The board-only endpoint the jump field's suggestions read (#746). */
export function jumpEndpoint(q: string): string {
  return `/api/admin/jump?${new URLSearchParams({ q })}`;
}
