// Site Search (#734, spec #715): one keyword search across documents,
// announcements, meetings, resolutions, elections and Association Calendar
// entries, for the `/search` page and `GET /api/content/search`. Both call
// `runSiteSearch`, so they cannot disagree about what a caller finds or when
// it is refused.
//
// It is a D1 `LIKE` search over the fields each record's own page shows,
// never the contents of a document file. Each kind is filtered by exactly the
// predicate its public read uses, inside the same SQL, so a record above the
// caller's tier, a draft, or a Draft or Scheduled announcement is simply absent.
// Association Calendar entries (#740) are not in D1: they are matched on
// their title from the cached copy, as the Community Calendar lists them,
// and placed among the rows by the same ranking. No query is stored or
// logged.
import { and, inArray, sql, type SQL } from 'drizzle-orm';
import { itemHref } from '../../lib/calendar';
import type { Role } from '../authz/guards';
import {
  fetchAssociationEntriesFor,
  type AssociationCalendarItem,
} from '../calendar/community';
import { getDb } from '../db/client';
import {
  announcements,
  documents,
  elections,
  meetings,
  resolutions,
} from '../db/schema';
import { associationDateIso } from '../../lib/format';
import {
  announcementAnchor,
  electionAnchor,
  resolutionAnchor,
} from '../../lib/anchors';
import { LIBRARY_DEFAULT, libraryHref } from '../../lib/library';
import {
  isSearchable,
  normalizeSearchQuery,
  type SearchKind,
  type SearchResult,
} from '../../lib/search';
import {
  announcementCategoryLabel,
  DOCUMENT_CATEGORY_CHIPS,
  type AnnouncementCategory,
  type DocumentCategory,
  type ResolutionStatus,
  type Visibility,
} from '../../lib/types';
import {
  documentVisibleTo,
  PUBLIC_RESOLUTION_STATUSES,
  publishedBy,
  RECORDED_ELECTION_STATUSES,
  visibleTiers,
  type DocumentReader,
} from './visibility';

/** The most results the page lists and the endpoint returns. */
export const SEARCH_RESULT_LIMIT = 50;
/** Words past this many are ignored. */
export const SEARCH_MAX_WORDS = 8;
/**
 * The most bytes one word's escaped pattern may hold. With the two `%`
 * wildcards it stays inside D1's 50-byte `LIKE` pattern limit.
 */
export const SEARCH_WORD_MAX_BYTES = 40;

const encoder = new TextEncoder();

/** `%`, `_` and the escape character itself, made literal for `ESCAPE '\'`. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * The first `SEARCH_MAX_WORDS` words, each cut at a character boundary so
 * its escaped pattern holds at most `SEARCH_WORD_MAX_BYTES` bytes. The SQL
 * and the Association Calendar's title match (#740) both search these.
 */
export function searchWords(query: string): string[] {
  return query
    .split(' ')
    .filter(Boolean)
    .slice(0, SEARCH_MAX_WORDS)
    .map((word) => {
      let kept = '';
      let bytes = 0;
      for (const char of word) {
        const size = encoder.encode(escapeLike(char)).length;
        if (bytes + size > SEARCH_WORD_MAX_BYTES) break;
        kept += char;
        bytes += size;
      }
      return kept;
    });
}

// Every word must match one of a record's fields: no word may fail them all.
// The words are bound once, in the `search_words` CTE, however many fields
// and kinds read them.
function everyWordIn(fields: SQL[]): SQL {
  const matches = sql.join(
    fields.map(
      (f) =>
        sql`coalesce(${f}, '') LIKE '%' || search_words.p || '%' ESCAPE '\\'`,
    ),
    sql` OR `,
  );
  return sql`NOT EXISTS (SELECT 1 FROM search_words WHERE NOT (${matches}))`;
}

// The ranking (spec #715): the title equals the query, then starts with it,
// then a title word starts with it, then the title contains it, then the
// title holds every word, then another field matched. `instr`/`substr`, never
// a whole-query `LIKE`, so no pattern grows past D1's limit.
function rankOf(title: SQL): SQL {
  const t = sql`lower(${title})`;
  const q = sql`search_query.v`;
  return sql`CASE
    WHEN ${t} = ${q} THEN 0
    WHEN substr(${t}, 1, length(${q})) = ${q} THEN 1
    WHEN instr(' ' || ${t}, ' ' || ${q}) > 0 THEN 2
    WHEN instr(${t}, ${q}) > 0 THEN 3
    WHEN ${everyWordIn([title])} THEN 4
    ELSE 5 END`;
}

// The Association Calendar is not in D1, so its entries are matched and
// ranked here by the same rules (#740). SQLite's `lower()` and `LIKE` fold
// ASCII letters only, and so does this.
function foldCase(text: string): string {
  return text.replace(/[A-Z]/g, (c) => c.toLowerCase());
}

/** Whether every word is in `title`, as `everyWordIn` would find it. */
function titleHasEveryWord(title: string, words: string[]): boolean {
  const t = foldCase(title);
  return words.every((word) => t.includes(foldCase(word)));
}

/** `rankOf` for a title that holds every word. */
function titleRank(title: string, query: string): number {
  const t = foldCase(title);
  const q = foldCase(query);
  if (t === q) return 0;
  if (t.startsWith(q)) return 1;
  if (` ${t}`.includes(` ${q}`)) return 2;
  if (t.includes(q)) return 3;
  return 4;
}

// What the SQL orders by, so an entry can be placed among its rows.
interface Ranked {
  rank: number;
  date: string | null;
  /** A document's upload time; null for every other kind. */
  added: number | null;
  title: string;
  id: string;
  result: SearchResult;
}

function descending<T extends string | number>(a: T | null, b: T | null) {
  // SQLite sorts NULL lowest, so last when descending.
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a > b ? -1 : 1;
}

/** The SQL's `ORDER BY`, in the same order. */
function compareRanked(a: Ranked, b: Ranked): number {
  const titleA = foldCase(a.title);
  const titleB = foldCase(b.title);
  return (
    a.rank - b.rank ||
    // `date IS NULL, date DESC`: an undated document after every dated result.
    descending(a.date, b.date) ||
    descending(a.added, b.added) ||
    (titleA < titleB ? -1 : titleA > titleB ? 1 : 0) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

/**
 * The SQL's rows, already in order, with the entries placed among them, cut
 * to `SEARCH_RESULT_LIMIT`. The rows keep the SQL's own order.
 */
function mergeRanked(rows: Ranked[], entries: Ranked[]): SearchResult[] {
  const extra = [...entries].sort(compareRanked);
  const merged: SearchResult[] = [];
  let r = 0;
  let e = 0;
  while (
    merged.length < SEARCH_RESULT_LIMIT &&
    (r < rows.length || e < extra.length)
  ) {
    const takeRow =
      e >= extra.length ||
      (r < rows.length && compareRanked(rows[r], extra[e]) <= 0);
    merged.push(takeRow ? rows[r++].result : extra[e++].result);
  }
  return merged;
}

/**
 * The Association Calendar entries `reader` finds for `query`, ranked: title
 * only, from the cached copy, public, and none claimed by a record the reader
 * can see. An entry is the calendar's to show, so a copy that cannot be read
 * leaves the other kinds' results standing.
 */
async function searchCalendarEntries(
  env: Env,
  role: Role,
  today: string,
  query: string,
  words: string[],
): Promise<Ranked[]> {
  let items: AssociationCalendarItem[];
  try {
    items = await fetchAssociationEntriesFor(env, role, today, (entry) =>
      titleHasEveryWord(entry.title, words),
    );
  } catch (err) {
    console.error(
      '[search] Association Calendar entries not searched:',
      err instanceof Error ? err.message : 'unknown error',
    );
    return [];
  }
  return items.map((item) => ({
    rank: titleRank(item.title, query),
    date: item.day,
    added: null,
    title: item.title,
    id: item.id,
    result: {
      kind: 'calendar-entry',
      title: item.title,
      href: itemHref(item, today),
      date: item.day,
      chips: ['Event'],
      snippet: null,
    },
  }));
}

interface Row {
  kind: Exclude<SearchKind, 'calendar-entry'>;
  id: string;
  title: string;
  category: string | null;
  number: string | null;
  /**
   * A resolution's or an election's status, and for the board's match an
   * announcement's `draft` or `scheduled`; null otherwise.
   */
  status: string | null;
  snippet: string | null;
  date: string | null;
  added: number | null;
  rank: number;
}

/**
 * Whose search it is. A reader (Site Search) sees exactly what each kind's
 * public read shows them. The board (admin jump search, #746) sees every
 * record: drafts, Draft and Scheduled announcements, and every tier.
 */
type SearchScope =
  | { board: false; reader: DocumentReader | null; today: string }
  | { board: true; today: string };

// The columns of a `Row`, as both searches select them.
const ROW_COLUMNS = sql.raw(
  'kind, id, title, category, number, status, snippet, date, added, rank',
);

// The order every result list keeps: best rank, then newest, then by title.
const RESULT_ORDER = sql.raw(
  'rank, date IS NULL, date DESC, added DESC, title COLLATE NOCASE, id',
);

/**
 * The five record kinds' matches for `query`, unordered, as one `UNION ALL`
 * read by `search_words` and `search_query`, which `withSearchTerms` binds.
 */
function recordMatches(scope: SearchScope): SQL {
  // The board's match drops each kind's visibility filter, and nothing else.
  const visible = (
    filter: (
      reader: DocumentReader | null,
      tiers: Visibility[],
    ) => SQL | undefined,
  ): SQL => {
    if (scope.board) return sql`1`;
    const tiers = visibleTiers(scope.reader?.contentTier ?? 'visitor');
    return filter(scope.reader, tiers) ?? sql`1`;
  };

  // A meeting's summary is its Meeting Record, which its page shows only
  // once the minutes are approved (ADR 0031), so only then is it searched.
  // The board searches it from the first draft.
  const meetingSummary = scope.board
    ? sql`${meetings.summaryMd}`
    : sql`CASE WHEN ${meetings.status} = 'approved' THEN ${meetings.summaryMd} END`;
  // Listed as `/resolutions` heads the entry, but ranked on the title alone.
  const resolutionTitle = sql`${resolutions.number} || ' — ' || ${resolutions.title}`;
  // Whether an announcement is out yet; every one a reader finds is.
  const announcementState = sql`CASE
    WHEN ${announcements.publishOn} IS NULL THEN 'draft'
    WHEN ${announcements.publishOn} > ${scope.today} THEN 'scheduled' END`;

  return sql`
      SELECT 'document' AS kind, ${documents.id} AS id, ${documents.title} AS title,
        ${documents.category} AS category, NULL AS number, NULL AS status,
        ${documents.description} AS snippet, ${documents.documentDate} AS date,
        ${documents.uploadedAt} AS added, ${rankOf(sql`${documents.title}`)} AS rank
      FROM ${documents}, search_query
      WHERE ${visible((reader) => documentVisibleTo(reader))}
        AND ${everyWordIn([sql`${documents.title}`, sql`${documents.category}`, sql`${documents.description}`])}
      UNION ALL
      SELECT 'announcement', ${announcements.id}, ${announcements.title},
        ${announcements.category}, NULL, ${announcementState}, NULL,
        ${announcements.publishOn}, NULL, ${rankOf(sql`${announcements.title}`)}
      FROM ${announcements}, search_query
      WHERE ${visible((_, tiers) => and(inArray(announcements.visibility, tiers), publishedBy(scope.today)))}
        AND ${everyWordIn([sql`${announcements.title}`, sql`${announcements.body}`])}
      UNION ALL
      SELECT 'meeting', ${meetings.id}, ${meetings.title}, NULL, NULL, NULL, NULL,
        ${meetings.date}, NULL, ${rankOf(sql`${meetings.title}`)}
      FROM ${meetings}, search_query
      WHERE ${visible((_, tiers) => inArray(meetings.visibility, tiers))}
        AND ${everyWordIn([sql`${meetings.title}`, sql`${meetings.kind}`, sql`${meetings.date}`, meetingSummary])}
      UNION ALL
      SELECT 'resolution', ${resolutions.id}, ${resolutionTitle}, NULL, ${resolutions.number},
        ${resolutions.status}, NULL, ${resolutions.effectiveDate}, NULL,
        ${rankOf(sql`${resolutions.title}`)}
      FROM ${resolutions}, search_query
      WHERE ${visible((_, tiers) => and(inArray(resolutions.status, PUBLIC_RESOLUTION_STATUSES), inArray(resolutions.visibility, tiers)))}
        AND ${everyWordIn([sql`${resolutions.number}`, sql`${resolutions.title}`, sql`${resolutions.bodyMd}`])}
      UNION ALL
      SELECT 'election', ${elections.id}, ${elections.title}, NULL, NULL,
        ${elections.status}, NULL, ${elections.electionDate}, NULL,
        ${rankOf(sql`${elections.title}`)}
      FROM ${elections}, search_query
      WHERE ${visible((_, tiers) => and(inArray(elections.status, RECORDED_ELECTION_STATUSES), inArray(elections.visibility, tiers)))}
        AND ${everyWordIn([sql`${elections.title}`])}`;
}

/** `body` with the query's words and the query itself bound once, by name. */
function withSearchTerms(query: string, body: SQL): SQL {
  return sql`
    WITH search_words(p) AS (VALUES ${sql.join(
      searchWords(query).map((w) => sql`(${escapeLike(w)})`),
      sql`, `,
    )}),
    search_query(v) AS (SELECT lower(${query}))
    ${body}`;
}

/**
 * What `reader` finds for a searchable `query`, best match first, ties newest
 * first, at most `SEARCH_RESULT_LIMIT`.
 */
async function searchSite(
  env: Env,
  reader: DocumentReader | null,
  query: string,
): Promise<SearchResult[]> {
  const words = searchWords(query);
  const role = reader?.contentTier ?? 'visitor';
  const today = associationDateIso();

  const statement = withSearchTerms(
    query,
    sql`SELECT ${ROW_COLUMNS} FROM (
      ${recordMatches({ board: false, reader, today })}
    )
    ORDER BY ${RESULT_ORDER}
    LIMIT ${SEARCH_RESULT_LIMIT}`,
  );

  const [rows, entries] = await Promise.all([
    getDb(env).all<Row>(statement),
    searchCalendarEntries(env, role, today, query, words),
  ]);
  return mergeRanked(
    rows.map((row) => ({ ...row, result: toResult(row) })),
    entries,
  );
}

/** The most records of one kind the board's match returns. */
export const BOARD_SEARCH_PER_KIND = 8;

/** One record the board's match finds, for admin jump search (#746). */
export interface BoardSearchRecord {
  kind: Exclude<SearchKind, 'calendar-entry'>;
  id: string;
  /** As the public result titles it: a resolution's is its number and title. */
  title: string;
  /** The kind chip first, then the record's state when it is not public yet. */
  chips: string[];
}

// The state chip for a record the public cannot see yet, by `Row.status`:
// a Draft or Scheduled announcement, a draft resolution, or an election
// still a draft, open, or void.
const BOARD_STATE_CHIPS = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  open: 'Open',
  void: 'Void',
} as const;

function boardStateChip(row: Row): string | undefined {
  // A resolution's public chip already names superseded and repealed.
  if (row.kind === 'resolution' && row.status !== 'draft') return undefined;
  return row.status && Object.hasOwn(BOARD_STATE_CHIPS, row.status)
    ? BOARD_STATE_CHIPS[row.status as keyof typeof BOARD_STATE_CHIPS]
    : undefined;
}

/**
 * Admin jump search's record match (#746). Not Site Search, which returns
 * only what a tier may read: this is every record matching a searchable
 * `query`, drafts, Draft and Scheduled announcements and every tier
 * included, but not Association Calendar entries. At most `BOARD_SEARCH_PER_KIND` of each
 * kind, best match first, in the order Site Search ranks. Call it only for
 * a board caller: it applies no visibility rule at all.
 */
export async function searchRecordsForBoard(
  env: Env,
  query: string,
): Promise<BoardSearchRecord[]> {
  if (!isSearchable(query)) return [];
  const statement = withSearchTerms(
    query,
    sql`SELECT ${ROW_COLUMNS} FROM (
      SELECT *, ROW_NUMBER() OVER (PARTITION BY kind ORDER BY ${RESULT_ORDER}) AS place
      FROM (${recordMatches({ board: true, today: associationDateIso() })})
    )
    WHERE place <= ${BOARD_SEARCH_PER_KIND}
    ORDER BY ${RESULT_ORDER}`,
  );
  const rows = await getDb(env).all<Row>(statement);
  return rows.map((row) => {
    const kindChip = toResult(row).chips[0];
    const state = boardStateChip(row);
    return {
      kind: row.kind,
      id: row.id,
      title: row.title,
      chips: state ? [kindChip, state] : [kindChip],
    };
  });
}

// A resolution's kind chip, saying when it is no longer in force.
const RESOLUTION_CHIPS: Partial<Record<ResolutionStatus, string>> = {
  in_force: 'Resolution',
  superseded: 'Resolution · superseded',
  repealed: 'Resolution · repealed',
};

function toResult(row: Row): SearchResult {
  const base = { title: row.title, date: row.date };
  switch (row.kind) {
    case 'document':
      return {
        ...base,
        kind: 'document',
        href: libraryHref({ ...LIBRARY_DEFAULT, doc: row.id }),
        chips: [
          DOCUMENT_CATEGORY_CHIPS[row.category as DocumentCategory] ??
            'Document',
        ],
        snippet: row.snippet,
      };
    case 'announcement':
      return {
        ...base,
        kind: 'announcement',
        href: `/announcements#${encodeURIComponent(announcementAnchor(row.id))}`,
        chips: [
          'Announcement',
          announcementCategoryLabel(row.category as AnnouncementCategory),
        ],
        snippet: null,
      };
    case 'meeting':
      return {
        ...base,
        kind: 'meeting',
        href: `/meetings/${encodeURIComponent(row.id)}`,
        chips: ['Meeting'],
        snippet: null,
      };
    case 'resolution': {
      // `/resolutions` lists only resolutions in force; the rest are under
      // `?status=all`, and the fragment never reaches the server (#723).
      const anchor = encodeURIComponent(resolutionAnchor(row.number ?? ''));
      const inForce = row.status === 'in_force';
      return {
        ...base,
        kind: 'resolution',
        href: inForce
          ? `/resolutions#${anchor}`
          : `/resolutions?status=all#${anchor}`,
        chips: [
          RESOLUTION_CHIPS[row.status as ResolutionStatus] ?? 'Resolution',
        ],
        snippet: null,
      };
    }
    case 'election':
      return {
        ...base,
        kind: 'election',
        href: `/elections#${encodeURIComponent(electionAnchor(row.id))}`,
        chips: ['Election'],
        snippet: null,
      };
  }
}

/** The seconds a limited caller is told to wait. */
export const SEARCH_RETRY_AFTER_SECONDS = 60;

/**
 * Whether this client may search now: about 60 a minute per client IP, by the
 * `SEARCH_RATE_LIMITER` binding. A limiter that cannot answer refuses, so a
 * broken binding shows as "try again" rather than as unlimited D1 reads.
 */
async function searchAllowed(env: Env, request: Request): Promise<boolean> {
  // Cloudflare sets the header on every request it serves. Only a local run
  // lacks it, and there every caller sharing one counter is harmless.
  const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  try {
    const { success } = await env.SEARCH_RATE_LIMITER.limit({ key });
    return success;
  } catch {
    return false;
  }
}

/** A search as the page and the endpoint both run it. */
export interface SiteSearch {
  /** The query as searched: trimmed, collapsed, at most 100 characters. */
  query: string;
  /** False for a missing, blank or one-character query, which reads nothing. */
  searched: boolean;
  /** True when the rate limit refused it; then `results` is empty. */
  limited: boolean;
  results: SearchResult[];
}

/**
 * Site Search for one request: normalize `rawQuery`, spend a rate-limit token
 * only on a searchable one, then search as `reader`. A query too short to
 * search costs neither a token nor a D1 read.
 */
export async function runSiteSearch(
  env: Env,
  request: Request,
  reader: DocumentReader | null,
  rawQuery: unknown,
): Promise<SiteSearch> {
  const query = normalizeSearchQuery(rawQuery);
  if (!isSearchable(query)) {
    return { query, searched: false, limited: false, results: [] };
  }
  if (!(await searchAllowed(env, request))) {
    return { query, searched: true, limited: true, results: [] };
  }
  return {
    query,
    searched: true,
    limited: false,
    results: await searchSite(env, reader, query),
  };
}
