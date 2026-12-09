// The Association Calendar's cached copy in the app KV namespace (#736).
//
// Two values, both written without an expiry so the last good copy outlives
// any outage:
//
// - `calendar:entries` holds the last good entry list, rewritten only when a
//   fetch returns something different;
// - `calendar:checked-at` records when Google last answered, through the
//   Calendar API or its public feed (#738), rewritten on every successful
//   read, so an unchanged calendar still reads as current.
//   The page's "as of" line and its 2-hour stale test read it.
//
// The refresh runs from the `*/15` cron (`runScheduledJobs`) and, when the
// copy is stale or missing, from a page read.

import {
  associationDayOf,
  calendarRange,
  type CalendarEntry,
} from '../../lib/calendar';
import { CalendarReadError, readCalendarApi } from './google';
import { readCalendarIcs } from './ics';

export const ENTRIES_KEY = 'calendar:entries';
export const CHECKED_AT_KEY = 'calendar:checked-at';

/** A page read older than this refreshes the copy in the background. */
export const STALE_AFTER_MS = 2 * 60 * 60 * 1000;

/** How long the cron waits for Google; a page waiting on an empty cache waits less. */
const CRON_TIMEOUT_MS = 10_000;

/** A calendar ID with no key: a deployment mistake, reported on every run. */
export class CalendarConfigError extends Error {
  constructor() {
    super(
      'PUBLIC_GOOGLE_CALENDAR_ID is set but the GOOGLE_CALENDAR_API_KEY secret is not',
    );
    this.name = 'CalendarConfigError';
  }
}

export interface CalendarConfig {
  /** The Association Calendar's ID; null means no calendar is configured. */
  calendarId: string | null;
  apiKey: string | null;
}

function nonEmpty(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

/**
 * The calendar ID is a build-time `PUBLIC_*` variable that Astro inlines, as
 * the old embed read it. A runtime binding of the same name wins when there
 * is one, which is how `wrangler dev` and the tests supply it.
 */
export function calendarConfig(env: Env): CalendarConfig {
  const runtime = (env as { PUBLIC_GOOGLE_CALENDAR_ID?: unknown })
    .PUBLIC_GOOGLE_CALENDAR_ID;
  const calendarId = nonEmpty(
    typeof runtime === 'string'
      ? runtime
      : import.meta.env.PUBLIC_GOOGLE_CALENDAR_ID,
  );
  return { calendarId, apiKey: nonEmpty(env.GOOGLE_CALENDAR_API_KEY) };
}

export interface CalendarCache {
  /** The last good entry list, or null when there has never been one. */
  entries: CalendarEntry[] | null;
  /** When Google last answered (ISO), or null. */
  checkedAt: string | null;
}

export async function readCalendarCache(env: Env): Promise<CalendarCache> {
  const [rawEntries, rawCheckedAt] = await Promise.all([
    env.KV.get(ENTRIES_KEY),
    env.KV.get(CHECKED_AT_KEY),
  ]);
  let entries: CalendarEntry[] | null = null;
  if (rawEntries) {
    try {
      const parsed = JSON.parse(rawEntries) as { entries?: unknown };
      if (Array.isArray(parsed.entries))
        entries = parsed.entries as CalendarEntry[];
    } catch {
      entries = null;
    }
  }
  const checkedAt =
    rawCheckedAt && !Number.isNaN(Date.parse(rawCheckedAt))
      ? rawCheckedAt
      : null;
  return { entries, checkedAt };
}

/** Whether a copy checked at `checkedAt` is due a refresh at `now`. */
export function isStale(checkedAt: string | null, now: Date): boolean {
  return (
    checkedAt === null || now.getTime() - Date.parse(checkedAt) > STALE_AFTER_MS
  );
}

export type CalendarRefresh =
  | { outcome: 'unconfigured' }
  | {
      outcome: 'refreshed';
      /** What was read, so a caller need not read KV back (KV is eventually consistent). */
      cache: { entries: CalendarEntry[]; checkedAt: string };
      changed: boolean;
      /**
       * Why the Calendar API read failed when the copy came from the public
       * feed instead (#738); null when the API answered. A run that used the
       * feed still reports this as its failure.
       */
      apiFailure: string | null;
    };

/** The failure a run that refreshed from the public feed reports (#738). */
export function fallbackFailure(apiFailure: string): Error {
  return new Error(
    `${apiFailure}; the copy was refreshed from the public feed`,
  );
}

/** Midnight UTC of the day `offset` days after `day`, as RFC 3339. */
function utcMidnight(day: string, offset: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Read the Association Calendar over the Community Calendar's range and
 * cache it. With no calendar ID this does nothing: the calendar simply isn't
 * configured (a key alone configures nothing).
 *
 * The Calendar API is read first. When that fails (`CalendarConfigError` for
 * an ID with no key, or the read's own `CalendarReadError`), the public
 * `basic.ics` feed is read over the same window instead (#738), and its copy
 * is cached by the same rules; the result names the API's failure in
 * `apiFailure`, which the caller still reports.
 *
 * Throws when both sources fail, and then writes nothing, so the last good
 * copy stays.
 */
export async function refreshAssociationCalendar(
  env: Env,
  options: { now?: Date; timeoutMs?: number } = {},
): Promise<CalendarRefresh> {
  const now = options.now ?? new Date();
  const { calendarId, apiKey } = calendarConfig(env);
  if (!calendarId) return { outcome: 'unconfigured' };

  const range = calendarRange(associationDayOf(now));
  // A day of padding each side covers every Eastern-time offset; the reader
  // keeps only what falls in the range.
  const timeMin = utcMidnight(range.start, -1);
  const timeMax = utcMidnight(range.end, 2);
  const timeoutMs = options.timeoutMs ?? CRON_TIMEOUT_MS;

  let entries: CalendarEntry[];
  let apiFailure: string | null = null;
  try {
    if (!apiKey) throw new CalendarConfigError();
    entries = await readCalendarApi(
      calendarId,
      apiKey,
      timeMin,
      timeMax,
      timeoutMs,
    );
  } catch (err) {
    if (!(
      err instanceof CalendarConfigError || err instanceof CalendarReadError
    ))
      throw err;
    apiFailure = err.message;
    try {
      entries = await readCalendarIcs(calendarId, timeMin, timeMax, timeoutMs);
    } catch (feedErr) {
      if (!(feedErr instanceof CalendarReadError)) throw feedErr;
      throw new CalendarReadError(
        `${apiFailure}, and the fallback failed too: ${feedErr.message}`,
      );
    }
  }

  const next = JSON.stringify({ entries });
  const changed = (await env.KV.get(ENTRIES_KEY)) !== next;
  if (changed) await env.KV.put(ENTRIES_KEY, next);
  const checkedAt = now.toISOString();
  await env.KV.put(CHECKED_AT_KEY, checkedAt);
  return {
    outcome: 'refreshed',
    cache: { entries, checkedAt },
    changed,
    apiFailure,
  };
}
