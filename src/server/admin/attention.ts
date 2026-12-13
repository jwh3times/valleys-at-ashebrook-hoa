// The attention module (#745, spec #715): what needs a board admin, read on
// the server for the Overview and the sidebar. Server-only, with no JSON
// endpoint: each admin page calls it in its frontmatter after its own board
// check, fresh on every request.
import { getDb } from '../db/client';
import { and, asc, gte, lte, ne, sql } from 'drizzle-orm';
import { documents, elections, meetings } from '../db/schema';
import { paymentProviderFor } from '../payments/registry';
import { listOpenPaymentExceptions } from '../payments/board';
import { getDuesSettings } from '../content/settings';
import {
  groupExact,
  hasUnverifiedMember,
  validContentHash,
} from '../content/dedupe';
import { agendaItems } from '../../lib/meetings';
import { addDays } from '../../lib/calendar';

/** One queue on the Overview's Needs attention tiles. */
export interface AttentionTile {
  /** The admin panel that holds the queue. */
  slug: string;
  label: string;
  count: number;
}

/** The sidebar's badges: each badged queue's count by its panel's slug. */
export type AttentionBadges = Record<string, number>;

/** One dated item on the Overview's Coming up list. */
export interface ComingUpItem {
  /** The Association Day it falls on, `YYYY-MM-DD`. */
  date: string;
  title: string;
  /** The line under the title, such as the meeting's agenda state. */
  meta: string;
  /** The admin panel it belongs to. */
  href: string;
}

/** How far ahead Coming up looks, in days, today included. */
export const COMING_UP_DAYS = 60;

/** The most items Coming up lists. */
const COMING_UP_LIMIT = 5;

async function countRows(
  env: Env,
  query: ReturnType<typeof sql>,
): Promise<number> {
  const row = await getDb(env).get<{ n: number }>(query);
  return row?.n ?? 0;
}

/**
 * Documents in the Duplicates panel's exact groups: sharing a trusted content
 * hash with another, where some copy is not yet kept on purpose. Grouped by
 * the panel's own rules, so the tile and the panel cannot disagree.
 * Near-duplicates are not counted, since scoring them is too costly per
 * request (#674).
 */
async function countIdenticalDocuments(env: Env): Promise<number> {
  const rows = await getDb(env)
    .select({
      id: documents.id,
      title: documents.title,
      filename: documents.filename,
      visibility: documents.visibility,
      sizeBytes: documents.sizeBytes,
      contentType: documents.contentType,
      contentHash: documents.contentHash,
      uploadedAt: documents.uploadedAt,
      keepVerifiedAt: documents.keepVerifiedAt,
    })
    .from(documents);
  return groupExact(
    rows.map((r) => ({
      ...r,
      contentHash: validContentHash(r.contentHash) ? r.contentHash : null,
    })),
  )
    .filter(hasUnverifiedMember)
    .reduce((n, group) => n + group.members.length, 0);
}

/**
 * Every queue the board is told about, in the artboard's order. `read`
 * answers null when the queue's feature is off: payment exceptions while no
 * payment provider is configured, when every payment surface is absent.
 * Duplicates is a tool, not a queue someone waits in, so it has a tile and no
 * sidebar badge.
 */
const QUEUES: {
  slug: string;
  label: string;
  badge: boolean;
  read: (env: Env) => Promise<number | null>;
}[] = [
  {
    slug: 'tenants',
    label: 'Tenancy requests waiting',
    badge: true,
    read: (env) =>
      countRows(
        env,
        sql`SELECT count(*) AS n FROM tenancy_requests WHERE status = 'open'`,
      ),
  },
  {
    slug: 'review',
    label: 'Open review flags',
    badge: true,
    read: (env) =>
      countRows(
        env,
        sql`SELECT count(*) AS n FROM review_flags WHERE status = 'open'`,
      ),
  },
  {
    slug: 'payments',
    label: 'Payment exceptions to resolve',
    badge: true,
    read: async (env) =>
      paymentProviderFor(env)
        ? (await listOpenPaymentExceptions(env)).length
        : null,
  },
  {
    slug: 'duplicates',
    label: 'Identical documents',
    badge: false,
    read: countIdenticalDocuments,
  },
];

type Queue = (typeof QUEUES)[number];

async function readTiles(
  env: Env,
  queues: Queue[],
): Promise<(AttentionTile & { badge: boolean })[]> {
  const counts = await Promise.all(queues.map((q) => q.read(env)));
  return queues.flatMap((q, i) => {
    const count = counts[i];
    return count === null
      ? []
      : [{ slug: q.slug, label: q.label, count, badge: q.badge }];
  });
}

function badgesOf(
  tiles: (AttentionTile & { badge: boolean })[],
): AttentionBadges {
  return Object.fromEntries(
    tiles.filter((t) => t.badge).map((t) => [t.slug, t.count]),
  );
}

/** The sidebar's badge counts, for every admin page but the Overview. */
export async function readAttentionBadges(env: Env): Promise<AttentionBadges> {
  return badgesOf(
    await readTiles(
      env,
      QUEUES.filter((q) => q.badge),
    ),
  );
}

/** Everything the Overview shows: its tiles, the badges and Coming up. */
export async function readAttention(
  env: Env,
  today: string,
): Promise<{
  tiles: AttentionTile[];
  badges: AttentionBadges;
  comingUp: ComingUpItem[];
}> {
  const [tiles, comingUp] = await Promise.all([
    readTiles(env, QUEUES),
    readComingUp(env, today),
  ]);
  return {
    tiles: tiles.map(({ slug, label, count }) => ({ slug, label, count })),
    badges: badgesOf(tiles),
    comingUp,
  };
}

// A month by name or its common short form, then a day of the month, as in
// "January 31", "Jan. 31st" or "Sept 5".
const MONTH_DAY =
  /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/gi;
const MONTHS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];

/** `YYYY-MM-DD` for a real calendar day, or null for one like February 30. */
function calendarDay(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date.toISOString().slice(0, 10)
    : null;
}

/**
 * The next day on or after `today` that the board's free-text due date names
 * ("Due January 31 each year"), or null. Dues settings hold the due date as
 * prose, so a date is read only when the text names exactly one month and day:
 * text with none, or with two ("Due January 31; late after February 15"),
 * gives nothing rather than a guess.
 */
function nextDueDay(text: string, today: string): string | null {
  const found = [...text.matchAll(MONTH_DAY)];
  if (found.length !== 1) return null;
  const month = MONTHS.indexOf(found[0][1].slice(0, 3).toLowerCase()) + 1;
  const day = Number(found[0][2]);
  const year = Number(today.slice(0, 4));
  const thisYear = calendarDay(year, month, day);
  if (thisYear && thisYear >= today) return thisYear;
  return calendarDay(year + 1, month, day);
}

/**
 * What is scheduled from `today` to `COMING_UP_DAYS` days out, soonest first,
 * from the site's own records only (never the Association Calendar, so the
 * Overview never waits on Google). Meetings show at every tier, each with
 * whether its agenda is posted.
 */
export async function readComingUp(
  env: Env,
  today: string,
): Promise<ComingUpItem[]> {
  const last = addDays(today, COMING_UP_DAYS);
  const db = getDb(env);
  const [meetingRows, electionRows, dues] = await Promise.all([
    db
      .select({
        date: meetings.date,
        title: meetings.title,
        agenda: meetings.agenda,
      })
      .from(meetings)
      .where(and(gte(meetings.date, today), lte(meetings.date, last)))
      .orderBy(asc(meetings.date), asc(meetings.startTime))
      .limit(COMING_UP_LIMIT),
    // A voided election is not happening.
    db
      .select({ date: elections.electionDate, title: elections.title })
      .from(elections)
      .where(
        and(
          gte(elections.electionDate, today),
          lte(elections.electionDate, last),
          ne(elections.status, 'void'),
        ),
      )
      .orderBy(asc(elections.electionDate))
      .limit(COMING_UP_LIMIT),
    getDuesSettings(env),
  ]);
  const dueDay = nextDueDay(dues.dueDate, today);
  const items: ComingUpItem[] = [
    ...meetingRows.map((m) => ({
      date: m.date,
      title: m.title,
      meta:
        agendaItems(m.agenda).length > 0
          ? 'Agenda posted'
          : 'Agenda not posted yet',
      href: '/admin/meetings',
    })),
    ...electionRows.map((e) => ({
      date: e.date,
      title: e.title,
      meta: 'Election',
      href: '/admin/elections',
    })),
    ...(dueDay && dueDay <= last
      ? [
          {
            date: dueDay,
            title: 'Dues due',
            meta: dues.dueDate,
            href: '/admin/dues',
          },
        ]
      : []),
  ];
  // A stable sort keeps meetings before elections on the same day.
  return items
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, COMING_UP_LIMIT);
}
