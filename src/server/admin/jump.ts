// Admin jump search (#746, spec #715): one field that gets a board admin
// anywhere. It matches the admin sections by label, every content record
// through the board's record match in `content/search.ts` (drafts, Draft
// and Scheduled announcements, every tier; not Site Search, which keeps to a
// tier), and Lots by address, at most `JUMP_PER_KIND` of each. People are not
// searched, so a resident's name never comes back.
//
// Server-only, and for a board caller only: `GET /api/admin/jump` calls it
// after `requireBoard`, and `/admin/jump` after `adminPageRedirect`. It has
// no rate limit and keeps no query.
import { asc, sql } from 'drizzle-orm';
import { ADMIN_OVERVIEW, ADMIN_SECTIONS } from '../../lib/admin-sections';
import {
  isSearchable,
  normalizeSearchQuery,
  type SearchKind,
} from '../../lib/search';
import {
  BOARD_SEARCH_PER_KIND,
  escapeLike,
  searchRecordsForBoard,
  searchWords,
} from '../content/search';
import { getDb } from '../db/client';
import { lots } from '../db/schema';

/** The most results of one kind: sections, each record kind, Lots. */
const JUMP_PER_KIND = BOARD_SEARCH_PER_KIND;

export type JumpKind =
  'section' | 'lot' | Exclude<SearchKind, 'calendar-entry'>;

/** One place jump search can go. */
export interface JumpResult {
  kind: JumpKind;
  title: string;
  /** The admin page that opens it: a panel, a record's `?edit=`, a Lot's `?lot=`. */
  href: string;
  /** The kind chip first, then a state such as "Draft" or "Inactive". */
  chips: string[];
}

export interface JumpSearch {
  /** The query as searched: trimmed, collapsed, at most 100 characters. */
  query: string;
  /** False for a missing, blank or one-character query, which reads nothing. */
  searched: boolean;
  sections: JumpResult[];
  records: JumpResult[];
  lots: JumpResult[];
}

// The panel that edits each record kind, by its `?edit=<id>` (#746).
const RECORD_PANELS: Record<Exclude<JumpKind, 'section' | 'lot'>, string> = {
  document: 'documents',
  announcement: 'announcements',
  meeting: 'meetings',
  resolution: 'resolutions',
  election: 'elections',
};

// SQLite's `LIKE` and `lower()` fold ASCII letters only; so does this.
function foldCase(text: string): string {
  return text.replace(/[A-Z]/g, (c) => c.toLowerCase());
}

/** Site Search's title ranking, for a label that holds every word. */
function labelRank(label: string, query: string): number {
  const l = foldCase(label);
  const q = foldCase(query);
  if (l === q) return 0;
  if (l.startsWith(q)) return 1;
  if (` ${l}`.includes(` ${q}`)) return 2;
  if (l.includes(q)) return 3;
  return 4;
}

/** The Overview and every panel whose label holds every word of `query`. */
function matchSections(query: string): JumpResult[] {
  const words = query.split(' ').map(foldCase);
  const places = [
    { label: ADMIN_OVERVIEW.label, href: ADMIN_OVERVIEW.href },
    ...ADMIN_SECTIONS.map((s) => ({
      label: s.label,
      href: `/admin/${s.slug}`,
    })),
  ];
  return places
    .map((place, order) => ({
      ...place,
      order,
      rank: labelRank(place.label, query),
    }))
    .filter(({ label }) => words.every((w) => foldCase(label).includes(w)))
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .slice(0, JUMP_PER_KIND)
    .map(({ label, href }) => ({
      kind: 'section',
      title: label,
      href,
      chips: ['Section'],
    }));
}

/**
 * Lots whose address holds every word of `query`, by address. The words are
 * Site Search's, cut so no pattern passes D1's `LIKE` limit.
 */
async function matchLots(env: Env, query: string): Promise<JumpResult[]> {
  const rows = await getDb(env)
    .select({ id: lots.id, address: lots.address, status: lots.status })
    .from(lots)
    .where(
      sql.join(
        searchWords(query).map(
          (w) => sql`${lots.address} LIKE ${`%${escapeLike(w)}%`} ESCAPE '\\'`,
        ),
        sql` AND `,
      ),
    )
    .orderBy(asc(sql`${lots.address} COLLATE NOCASE`), asc(lots.id))
    .limit(JUMP_PER_KIND);
  return rows.map((row) => ({
    kind: 'lot',
    title: row.address,
    href: `/admin/lot-records?${new URLSearchParams({ lot: row.id })}`,
    chips: row.status === 'active' ? ['Lot'] : ['Lot', 'Inactive'],
  }));
}

/** Jump search for one request, for a caller already checked to be board. */
export async function runJumpSearch(
  env: Env,
  rawQuery: unknown,
): Promise<JumpSearch> {
  const query = normalizeSearchQuery(rawQuery);
  if (!isSearchable(query)) {
    return { query, searched: false, sections: [], records: [], lots: [] };
  }
  const [records, lotResults] = await Promise.all([
    searchRecordsForBoard(env, query),
    matchLots(env, query),
  ]);
  return {
    query,
    searched: true,
    sections: matchSections(query),
    records: records.map((r) => ({
      kind: r.kind,
      title: r.title,
      href: `/admin/${RECORD_PANELS[r.kind]}?${new URLSearchParams({ edit: r.id })}`,
      chips: r.chips,
    })),
    lots: lotResults,
  };
}
