// The Community Calendar (#736, #715): the Association Calendar merged with
// the site's own meetings and elections, at the caller's tier. The one place
// that builds it, for `/calendar`, the home grid, the hero chip, the "Next
// up" card and Site Search's Event kind (#740).

import {
  associationDayOf,
  associationItem,
  calendarRange,
  entryDays,
  sortItems,
  type CalendarEntry,
  type CalendarRange,
  type CommunityCalendarItem,
} from '../../lib/calendar';
import type { CalendarRecord } from '../../lib/types';
import type { Role } from '../authz/guards';
import { fetchCalendarRecordsFor } from '../content/reads';
import {
  calendarConfig,
  fallbackFailure,
  isStale,
  readCalendarCache,
  refreshAssociationCalendar,
  type CalendarCache,
  type CalendarRefresh,
} from './cache';

/** How long a page waits for Google when it has no copy at all. */
const EMPTY_CACHE_TIMEOUT_MS = 5_000;

export interface CommunityCalendar {
  /** Today's Association Day. */
  today: string;
  range: CalendarRange;
  /** Every item in the range the caller may see, by day and time. */
  items: CommunityCalendarItem[];
  /** The Association Calendar's ID, for Google's subscribe links; null when none is configured. */
  calendarId: string | null;
  /** When Google last answered, for the "as of" line; null when it never has. */
  checkedAt: string | null;
  /** A calendar is configured but no copy of it could be had. */
  unavailable: boolean;
}

function logRefreshFailure(err: unknown) {
  console.error(
    '[calendar] page refresh failed:',
    err instanceof Error ? err.message : 'unknown error',
  );
}

/**
 * A page refresh that read the public feed because the API failed (#738)
 * shows the feed's copy, and logs the API's failure as a failure.
 */
function refreshForPage(
  env: Env,
  options: { now: Date; timeoutMs?: number },
): Promise<CalendarRefresh> {
  return refreshAssociationCalendar(env, options).then((run) => {
    if (run.outcome === 'refreshed' && run.apiFailure)
      logRefreshFailure(fallbackFailure(run.apiFailure));
    return run;
  });
}

/**
 * The Community Calendar for `role` on today's Association Day.
 *
 * The Association Calendar comes from the cached copy, never from Google on
 * the way to a page, with two exceptions: a copy older than two hours is
 * refreshed through `defer` (the request's `waitUntil`) while the old copy
 * renders, and a page that finds no copy at all waits briefly for one. With
 * no `defer` (a direct render in tests) a stale copy is shown as it is.
 */
export async function fetchCommunityCalendarFor(
  env: Env,
  role: Role,
  options: { now?: Date; defer?: (work: Promise<unknown>) => void } = {},
): Promise<CommunityCalendar> {
  const now = options.now ?? new Date();
  const today = associationDayOf(now);
  const range = calendarRange(today);
  const { calendarId } = calendarConfig(env);

  const [records, cache] = await Promise.all([
    fetchCalendarRecordsFor(env, role, range.start, range.end),
    calendarId
      ? loadCache(env, now, options.defer)
      : Promise.resolve<CalendarCache>({ entries: null, checkedAt: null }),
  ]);

  return {
    today,
    range,
    items: mergeCalendar(records, cache.entries ?? [], range),
    calendarId,
    checkedAt: calendarId ? cache.checkedAt : null,
    unavailable: calendarId !== null && cache.entries === null,
  };
}

/**
 * The site's records and the Association Calendar's entries as one list, in
 * calendar order.
 *
 * A linked pair shows once (#739): the record keeps its title, tier and page,
 * and Google supplies when and where. Only records this caller may see
 * (`records` holds no others) claim their entries, so a board meeting linked
 * to a public entry leaves a visitor the plain Google entry, never a hint of
 * the meeting. A record whose entry is gone or cancelled (no longer in the
 * copy) shows from its own date and time.
 */
function mergeCalendar(
  records: CalendarRecord[],
  entries: CalendarEntry[],
  range: CalendarRange,
): CommunityCalendarItem[] {
  const entriesById = new Map(entries.map((entry) => [entry.id, entry]));
  const claimed = new Set<string>();
  const items: CommunityCalendarItem[] = records.map((r) => {
    const entry =
      r.calendarEntryId === null
        ? null
        : (entriesById.get(r.calendarEntryId) ?? null);
    if (entry) claimed.add(entry.id);
    const days = entry ? entryDays(entry) : { day: r.date, lastDay: r.date };
    return {
      kind: r.kind,
      id: r.id,
      title: r.title,
      ...days,
      time: r.startTime,
      place: r.location,
      entry,
      hasAgenda: r.hasAgenda,
      // An open election stays unlinked until `/elections` renders open
      // elections at `#e-<id>` (#715 names that link; the owner chose to wait
      // for it rather than link to an anchor that isn't there).
      href:
        r.kind === 'meeting' ? `/meetings/${encodeURIComponent(r.id)}` : null,
    };
  });
  for (const entry of entries) {
    if (claimed.has(entry.id)) continue;
    const item = associationItem(entry);
    if (item.lastDay < range.start || item.day > range.end) continue;
    items.push(item);
  }
  return sortItems(items);
}

/** An Association Calendar entry the Community Calendar lists on its own. */
export type AssociationCalendarItem = Extract<
  CommunityCalendarItem,
  { kind: 'association' }
>;

/**
 * The Association Calendar entries `role` finds on the Community Calendar
 * as entries of their own, for Site Search's Event kind (#740): those `only`
 * keeps, in the range, and claimed by no record the caller may see, so a
 * linked pair is found once, under the record's own kind.
 *
 * It reads the cached copy and nothing else: a search never waits on Google
 * and never refreshes the copy, and with no calendar configured it reads
 * nothing. The records are read only when `only` keeps some entry. `today`
 * is the caller's Association Day, so one request reads one clock.
 */
export async function fetchAssociationEntriesFor(
  env: Env,
  role: Role,
  today: string,
  only: (entry: CalendarEntry) => boolean,
): Promise<AssociationCalendarItem[]> {
  if (!calendarConfig(env).calendarId) return [];
  const entries = ((await readCalendarCache(env)).entries ?? []).filter(only);
  if (entries.length === 0) return [];
  const range = calendarRange(today);
  const records = await fetchCalendarRecordsFor(
    env,
    role,
    range.start,
    range.end,
  );
  return mergeCalendar(records, entries, range).filter(
    (item): item is AssociationCalendarItem => item.kind === 'association',
  );
}

async function loadCache(
  env: Env,
  now: Date,
  defer: ((work: Promise<unknown>) => void) | undefined,
): Promise<CalendarCache> {
  const cache = await readCalendarCache(env);
  if (cache.entries === null) {
    try {
      const run = await refreshForPage(env, {
        now,
        timeoutMs: EMPTY_CACHE_TIMEOUT_MS,
      });
      return run.outcome === 'refreshed' ? run.cache : cache;
    } catch (err) {
      logRefreshFailure(err);
      return cache;
    }
  }
  if (defer && isStale(cache.checkedAt, now))
    defer(refreshForPage(env, { now }).catch(logRefreshFailure));
  return cache;
}
