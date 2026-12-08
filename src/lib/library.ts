/**
 * The document library's Library Filter (#733, spec #715): what `/documents`
 * shows for a given URL. Pure and client-safe, so the server render and the
 * island compute the same view from the same state, and the URL the island
 * writes is the one the server would render.
 */
import {
  compareDocumentDatesNewestFirst,
  formatDocumentDate,
} from './document-dates';
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_CATEGORY_GROUPS,
  type Visibility,
} from './types';

/** A document as the library is sent it: already filtered to the reader. */
export interface LibraryDocument {
  id: string;
  title: string;
  category: string;
  visibility: Visibility;
  /** A homeowner document tenants may read too (#294). */
  tenantVisible: boolean;
  description: string | null;
  /** `YYYY`, `YYYY-MM` or `YYYY-MM-DD`; null when undated. */
  documentDate: string | null;
  /** The association day it was uploaded, `YYYY-MM-DD`. */
  addedOn: string;
  contentType: string;
}

export type LibrarySort = 'newest' | 'az';

/** Everything the URL says about the view. */
export interface LibraryState {
  q: string;
  /** One category, or null for the whole library. */
  category: string | null;
  sort: LibrarySort;
  /** The document previewed, or null. */
  doc: string | null;
}

export const LIBRARY_PATH = '/documents';

/** The longest word box kept from a URL; the rest is ignored. */
const MAX_QUERY = 200;

/** The whole library, newest first, nothing previewed. */
export const LIBRARY_DEFAULT: LibraryState = {
  q: '',
  category: null,
  sort: 'newest',
  doc: null,
};

/**
 * The state a URL names, for the documents this reader may see. A category
 * the reader has nothing in shows the whole library, and a document they
 * can't see previews nothing: the page reads the same as for an unknown
 * name, so it never confirms a hidden one exists.
 */
export function libraryStateFrom(
  params: URLSearchParams,
  docs: readonly LibraryDocument[],
): LibraryState {
  const category = params.get('category');
  const doc = params.get('doc');
  return {
    q: (params.get('q') ?? '').slice(0, MAX_QUERY).trim(),
    category:
      category !== null && docs.some((d) => d.category === category)
        ? category
        : null,
    sort: params.get('sort') === 'az' ? 'az' : 'newest',
    doc: doc !== null && docs.some((d) => d.id === doc) ? doc : null,
  };
}

/** The anchor of a document's row, which a preview link lands on. */
export function libraryRowId(id: string): string {
  return `row-${id}`;
}

/**
 * The URL the server renders for a state: only what differs from the
 * default, in a fixed order, and the previewed row as the fragment.
 */
export function libraryHref(state: LibraryState): string {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  if (state.category) params.set('category', state.category);
  if (state.sort === 'az') params.set('sort', 'az');
  if (state.doc) params.set('doc', state.doc);
  const query = params.toString();
  return `${LIBRARY_PATH}${query ? `?${query}` : ''}${
    state.doc ? `#${libraryRowId(state.doc)}` : ''
  }`;
}

/** Who may read a document, as the preview's Visible to says it. */
export function audienceLabel(doc: LibraryDocument): string {
  if (doc.visibility === 'public') return 'Everyone';
  if (doc.visibility === 'board') return 'Board';
  return doc.tenantVisible ? 'Homeowners and tenants' : 'Homeowners';
}

/** "1 document", "3 documents". */
export function documentCount(n: number): string {
  return `${n} ${n === 1 ? 'document' : 'documents'}`;
}

/** The id of the band's search box, which the island listens to. */
export const LIBRARY_SEARCH_ID = 'library-q';

/** "2023", "March 2023", "14 March 2023", or "Added 20 November 2026". */
export function documentDateLabel(doc: LibraryDocument): string {
  return doc.documentDate
    ? formatDocumentDate(doc.documentDate)
    : `Added ${formatDocumentDate(doc.addedOn)}`;
}

const byTitle = (a: LibraryDocument, b: LibraryDocument) =>
  a.title.localeCompare(b.title, 'en', { sensitivity: 'base' });

/**
 * Newest: dated documents by Document Date, newest first (a year-only date
 * just below that year's dated mates), then undated ones by the day they were
 * added. Title breaks a tie, so the order never depends on the read.
 */
function compareNewest(a: LibraryDocument, b: LibraryDocument): number {
  return (
    compareDocumentDatesNewestFirst(a.documentDate, b.documentDate) ||
    (a.addedOn === b.addedOn ? 0 : a.addedOn < b.addedOn ? 1 : -1) ||
    byTitle(a, b)
  );
}

/** The typed words, lower-cased; none for a blank box. */
function words(q: string): string[] {
  return q.toLowerCase().split(/\s+/).filter(Boolean);
}

function haystack(doc: LibraryDocument): string {
  return `${doc.title} ${doc.category} ${doc.description ?? ''}`.toLowerCase();
}

/** One group of the category column, with only the categories in use. */
export interface LibraryCategoryGroup {
  title: string;
  categories: string[];
}

export interface LibraryView {
  /** The rows to list, in order. */
  rows: LibraryDocument[];
  /** How many documents the word box matches, before the category. */
  total: number;
  /** Per category, how many of those it holds. */
  counts: Map<string, number>;
  /** The category column: each group's categories the reader has a document in. */
  groups: LibraryCategoryGroup[];
}

/**
 * What the library lists for a state. The word box needs every typed word
 * somewhere in the title, category or Document Description, and the rows keep
 * the chosen sort while it narrows them: ranking title matches first is Site
 * Search's (#734), not the library's. Counts follow the word box but not the
 * category, so each category says what choosing it would show.
 */
export function libraryView(
  docs: readonly LibraryDocument[],
  state: LibraryState,
): LibraryView {
  const typed = words(state.q);
  const matched = typed.length
    ? docs.filter((d) => typed.every((w) => haystack(d).includes(w)))
    : docs.slice();

  const counts = new Map<string, number>();
  for (const d of docs) counts.set(d.category, 0);
  for (const d of matched)
    counts.set(d.category, (counts.get(d.category) ?? 0) + 1);

  const rows = matched
    .filter((d) => state.category === null || d.category === state.category)
    .sort(state.sort === 'az' ? byTitle : compareNewest);

  return {
    rows,
    total: matched.length,
    counts,
    groups: categoryGroups(docs),
  };
}

/**
 * The category column, from every document the reader may see (not just the
 * matches), so a category doesn't vanish while its count is zero. A category
 * outside the known list joins the last group.
 */
function categoryGroups(
  docs: readonly LibraryDocument[],
): LibraryCategoryGroup[] {
  const present = new Set(docs.map((d) => d.category));
  const known = new Set<string>(DOCUMENT_CATEGORIES);
  const others = [...present].filter((c) => !known.has(c)).sort();
  return DOCUMENT_CATEGORY_GROUPS.map((group, i, all) => ({
    title: group.title,
    categories: [
      ...group.categories.filter((c) => present.has(c)),
      ...(i === all.length - 1 ? others : []),
    ],
  })).filter((group) => group.categories.length > 0);
}
