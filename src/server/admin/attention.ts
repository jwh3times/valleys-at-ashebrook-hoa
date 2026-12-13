// The attention module (#745, spec #715): what needs a board admin, read on
// the server for the Overview and the sidebar. Server-only, with no JSON
// endpoint: each admin page calls it in its frontmatter after its own board
// check, fresh on every request.
import { getDb } from '../db/client';
import { and, asc, gte, lte, ne, sql } from 'drizzle-orm';
import { elections, meetings } from '../db/schema';
import { paymentProviderFor } from '../payments/registry';
import { getDuesSettings } from '../content/settings';
import { agendaItems } from '../../lib/meetings';

export interface AttentionCounts {
  /** Tenancy Requests still waiting for a decision. */
  tenancyRequests: number;
  /** Review Flags still open. */
  reviewFlags: number;
  /**
   * Payment exceptions with no resolution, or null while no payment provider
   * is configured: then every payment surface is absent, this tile included.
   */
  paymentExceptions: number | null;
  /**
   * Documents sharing a content hash with another, in a group where some copy
   * is not yet kept on purpose (`keep_verified_at` unset): the exact groups
   * the Duplicates panel shows. Near-duplicates are not counted, since
   * scoring them is too costly per request (#674).
   */
  identicalDocuments: number;
}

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
export const COMING_UP_LIMIT = 5;

/** The Association Day `days` after `day`, both `YYYY-MM-DD`. */
function addDays(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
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
      .orderBy(asc(meetings.date))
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

async function count(env: Env, query: ReturnType<typeof sql>): Promise<number> {
  const row = await getDb(env).get<{ n: number }>(query);
  return row?.n ?? 0;
}

/** The queue counts behind the Overview's tiles and the sidebar's badges. */
export async function readAttentionCounts(env: Env): Promise<AttentionCounts> {
  return {
    tenancyRequests: await count(
      env,
      sql`SELECT count(*) AS n FROM tenancy_requests WHERE status = 'open'`,
    ),
    reviewFlags: await count(
      env,
      sql`SELECT count(*) AS n FROM review_flags WHERE status = 'open'`,
    ),
    paymentExceptions: paymentProviderFor(env)
      ? await count(
          env,
          sql`SELECT count(*) AS n FROM payment_exceptions x
              WHERE NOT EXISTS (SELECT 1 FROM payment_exception_resolutions r
                                 WHERE r.exception_id = x.id)`,
        )
      : null,
    // A hash counts only in the shape the Duplicates panel trusts (64
    // lowercase hex characters); the panel treats anything else as no hash.
    identicalDocuments: await count(
      env,
      sql`SELECT count(*) AS n FROM documents
          WHERE content_hash IN (
            SELECT content_hash FROM documents
             WHERE length(content_hash) = 64
               AND content_hash NOT GLOB '*[^0-9a-f]*'
             GROUP BY content_hash
            HAVING count(*) >= 2 AND sum(keep_verified_at IS NULL) > 0)`,
    ),
  };
}
