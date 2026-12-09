// The Association Calendar's public `basic.ics` feed, the fallback when the
// Calendar API read fails (#738, the Community Calendar in #715). Server-only.
//
// The feed is the whole calendar, unexpanded, so the Worker does what the API
// does with `singleEvents=true`: it expands each series with `ical.js` over
// the same window, applies EXDATEs and moved instances (RECURRENCE-ID), and
// derives the API's own ids, so the cached copy reads the same whichever
// source answered, and so will a stored Calendar Entry link (#739).
//
// The feed needs no credential: it is the calendar's public address, built
// from the public calendar ID. Each request is built fresh here and never
// carries anything from a visitor's request.

import ICAL from 'ical.js';
import { CALENDAR_TIME_ZONE, type CalendarEntry } from '../../lib/calendar';
import { CalendarReadError, httpsLink, plainText, text } from './google';

type IcalTime = InstanceType<typeof ICAL.Time>;
type IcalEvent = InstanceType<typeof ICAL.Event>;
type IcalComponent = InstanceType<typeof ICAL.Component>;

const FEED_URL = 'https://calendar.google.com/calendar/ical';

/**
 * A series stops expanding after this many instances, a guard against a rule
 * that repeats far more often than a neighborhood calendar would. A daily
 * series started 27 years before the window still reaches it.
 */
const MAX_INSTANCES = 10_000;

/** The calendar's public iCal address. */
export function icsFeedUrl(calendarId: string): string {
  return `${FEED_URL}/${encodeURIComponent(calendarId)}/public/basic.ics`;
}

/** A UTC instant as the site stores it: ISO 8601 without milliseconds. */
function iso(ms: number): string {
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** `YYYY-MM-DD` for an all-day value, never through `toJSDate()`. */
function dateOf(t: IcalTime): string {
  return `${pad(t.year, 4)}-${pad(t.month)}-${pad(t.day)}`;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

/** One formatter per zone: a series can ask for thousands of readings. */
function formatterFor(zone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(zone, formatter);
  }
  return formatter;
}

/** The wall-clock reading of instant `ms` in `zone`, as if it were UTC. */
function wallClock(ms: number, zone: string): number {
  const parts = formatterFor(zone).formatToParts(ms);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour'),
    part('minute'),
    part('second'),
  );
}

/**
 * The instant a wall-clock time in `zone` names, from the runtime's own zone
 * database. Throws a RangeError for a zone the runtime doesn't know.
 *
 * A time repeated when the clocks go back is its first occurrence, and a time
 * skipped when they go forward takes the offset from before the gap (02:30 on
 * a spring-forward night is 03:30), both as RFC 5545 §3.3.5 says.
 */
function zonedInstant(t: IcalTime, zone: string): number {
  const wall = Date.UTC(
    t.year,
    t.month - 1,
    t.day,
    t.isDate ? 0 : t.hour,
    t.isDate ? 0 : t.minute,
    t.isDate ? 0 : t.second,
  );
  // The offset in force just before `wall`, read as if UTC, then corrected
  // once: the correction stands only when it reads back as `wall`.
  const first = wall - (wallClock(wall, zone) - wall);
  const second = wall - (wallClock(first, zone) - first);
  return wallClock(second, zone) === wall ? second : first;
}

/** The marker line Google draws around the block it adds to a feed's description. */
const CONFERENCE_MARKER = /-::~[:~]*::-/;

/**
 * A feed description without the conferencing block Google appends to it
 * (the "Join with Google Meet" lines between two `-::~:~::~…::-` markers,
 * or after one left unclosed): the API's description has no such block, and
 * the Meet link comes from `X-GOOGLE-CONFERENCE` instead.
 */
function withoutConferenceBlock(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const block = new RegExp(
    `${CONFERENCE_MARKER.source}[^]*?(?:${CONFERENCE_MARKER.source}|$)`,
    'g',
  );
  return value.replace(block, '');
}

/** The instants the API was asked about: an entry must end after `min` and start before `max`. */
interface FeedWindow {
  min: number;
  max: number;
}

class FeedReader {
  readonly entries: { entry: CalendarEntry; at: number }[] = [];

  constructor(
    private readonly window: FeedWindow,
    /** The calendar's own zone, which places all-day and floating times. */
    private readonly feedZone: string,
  ) {}

  /**
   * An instant in ms, or null when it can't be placed. A date-time in UTC or
   * in a zone the feed described is placed by `ical.js`; any other is read as
   * wall-clock time in its TZID, or in the calendar's zone, never in the
   * host's. An all-day value starts at midnight in the calendar's zone, as
   * the API reads one against `timeMin` and `timeMax`.
   *
   * The wall-clock reading only places a time. A series whose TZID has no
   * VTIMEZONE in the feed is expanded by `ical.js` as floating time, so its
   * EXDATEs and moved instances match only when written in that same form.
   * RFC 5545 §3.2.19 requires the VTIMEZONE, and Google's feed carries one.
   */
  instant(t: IcalTime, tzid: string | null): number | null {
    if (!t.isDate && t.zone !== ICAL.Timezone.localTimezone)
      return t.toUnixTime() * 1000;
    try {
      return zonedInstant(t, (!t.isDate && tzid) || this.feedZone);
    } catch {
      return null;
    }
  }

  /**
   * One occurrence as the site keeps it, mirroring `toCalendarEntry`: none
   * for a cancelled instance, one with no title, or one outside the window
   * the API would have been asked for (it ends after `min` and starts before
   * `max`).
   */
  add(
    item: IcalEvent,
    start: IcalTime,
    end: IcalTime,
    recurrenceId: IcalTime | null,
    seriesTzid: string | null,
  ) {
    const component = item.component;
    const status = component.getFirstPropertyValue('status');
    if (typeof status === 'string' && status.toUpperCase() === 'CANCELLED')
      return;
    const uid = text(item.uid);
    const title = text(item.summary);
    if (!uid || !title || start.isDate !== end.isDate) return;

    const allDay = start.isDate;
    const startTzid = tzidOf(component, 'dtstart') ?? seriesTzid;
    const startMs = this.instant(start, startTzid);
    const endMs = this.instant(end, tzidOf(component, 'dtend') ?? startTzid);
    if (startMs === null || endMs === null) return;
    if (endMs <= this.window.min || startMs >= this.window.max) return;

    // The API's ids: the UID without Google's domain, and for an instance of
    // a series its original start, in UTC (`YYYYMMDDTHHMMSSZ`), or its date
    // (`YYYYMMDD`) in an all-day series.
    let id = uid.replace(/@google\.com$/i, '');
    if (recurrenceId) {
      if (recurrenceId.isDate) {
        id += `_${dateOf(recurrenceId).replace(/-/g, '')}`;
      } else {
        const original = this.instant(
          recurrenceId,
          tzidOf(component, 'recurrence-id') ?? seriesTzid,
        );
        if (original === null) return;
        id += `_${iso(original).replace(/[-:]/g, '')}`;
      }
    }

    const description = text(withoutConferenceBlock(item.description));
    this.entries.push({
      at: startMs,
      entry: {
        id,
        title,
        start: allDay ? dateOf(start) : iso(startMs),
        end: allDay ? dateOf(end) : iso(endMs),
        allDay,
        location: text(item.location),
        description: description ? plainText(description) || null : null,
        meetLink: httpsLink(
          component.getFirstPropertyValue('x-google-conference'),
        ),
      },
    });
  }

  /** A series' instances up to the window's end, then any moved into it from past it. */
  expand(series: IcalEvent) {
    const seriesTzid = tzidOf(series.component, 'dtstart');
    const shown = new Set<IcalEvent>();
    const iterator = series.iterator();
    for (let n = 0; n < MAX_INSTANCES; n++) {
      const next = iterator.next();
      if (!next) break;
      const at = this.instant(next, seriesTzid);
      if (at !== null && at >= this.window.max) break;
      const details = series.getOccurrenceDetails(next);
      shown.add(details.item);
      this.add(
        details.item,
        details.startDate,
        details.endDate,
        next,
        seriesTzid,
      );
    }
    for (const moved of Object.values(series.exceptions)) {
      if (shown.has(moved)) continue;
      this.add(
        moved,
        moved.startDate,
        moved.endDate,
        moved.recurrenceId,
        seriesTzid,
      );
    }
  }

  /** The entries in start order, as the API's `orderBy=startTime` lists them. */
  sorted(): CalendarEntry[] {
    return this.entries
      .sort((a, b) => a.at - b.at || a.entry.id.localeCompare(b.entry.id))
      .map(({ entry }) => entry);
  }
}

function tzidOf(component: IcalComponent, name: string): string | null {
  const value: unknown = component.getFirstProperty(name)?.getParameter('tzid');
  return typeof value === 'string' && value !== '' ? value : null;
}

/**
 * Every entry in the iCalendar `source` that the API would list for
 * `timeMin`..`timeMax` (RFC 3339) with `singleEvents=true`: series expanded
 * into instances with the API's ids, in start order.
 *
 * Throws `CalendarReadError` for a body that isn't iCalendar.
 */
export function entriesFromIcs(
  source: string,
  timeMin: string,
  timeMax: string,
): CalendarEntry[] {
  let root: IcalComponent;
  try {
    root = new ICAL.Component(ICAL.parse(source));
  } catch {
    throw new CalendarReadError('the ICS feed was not iCalendar');
  }
  if (root.name !== 'vcalendar')
    throw new CalendarReadError('the ICS feed held no calendar');

  try {
    for (const zone of root.getAllSubcomponents('vtimezone')) {
      try {
        ICAL.TimezoneService.register(zone);
      } catch {
        // An unreadable zone leaves its times to the runtime's zone database.
      }
    }
    const reader = new FeedReader(
      { min: Date.parse(timeMin), max: Date.parse(timeMax) },
      text(root.getFirstPropertyValue('x-wr-timezone')) ?? CALENDAR_TIME_ZONE,
    );

    const series = new Map<string, IcalEvent>();
    const moved: IcalEvent[] = [];
    for (const vevent of root.getAllSubcomponents('vevent')) {
      // An explicit, empty exception list: left out, `ical.js` relates every
      // RECURRENCE-ID event in the calendar to each series, whatever its UID,
      // so one series' moved instance would show again under every other
      // (with `strictExceptions`, the read would fail instead). The
      // exceptions are related below, by UID.
      const event = new ICAL.Event(vevent, {
        exceptions: [],
        strictExceptions: true,
      });
      const uid = text(event.uid);
      if (!uid) continue;
      if (vevent.hasProperty('recurrence-id')) moved.push(event);
      else series.set(uid, event);
    }
    const orphans: IcalEvent[] = [];
    for (const event of moved) {
      const parent = series.get(text(event.uid) ?? '');
      if (parent?.isRecurring()) parent.relateException(event);
      else orphans.push(event);
    }

    for (const event of series.values()) {
      if (event.isRecurring()) reader.expand(event);
      else reader.add(event, event.startDate, event.endDate, null, null);
    }
    // An instance whose series the feed doesn't hold keeps its instance id.
    for (const event of orphans)
      reader.add(
        event,
        event.startDate,
        event.endDate,
        event.recurrenceId,
        null,
      );
    return reader.sorted();
  } catch (err) {
    if (err instanceof CalendarReadError) throw err;
    throw new CalendarReadError('the ICS feed could not be expanded');
  }
}

/**
 * The Association Calendar from its public `basic.ics` feed, over the same
 * window and in the same shape as `readCalendarApi`.
 *
 * Throws `CalendarReadError` for a non-2xx answer, a timeout or a body that
 * isn't iCalendar.
 */
export async function readCalendarIcs(
  calendarId: string,
  timeMin: string,
  timeMax: string,
  timeoutMs: number,
): Promise<CalendarEntry[]> {
  let response: Response;
  try {
    response = await fetch(icsFeedUrl(calendarId), {
      headers: { accept: 'text/calendar' },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const reason = err instanceof Error ? err.name : 'unknown error';
    throw new CalendarReadError(`the ICS feed did not answer (${reason})`);
  }
  if (!response.ok)
    throw new CalendarReadError(`the ICS feed answered ${response.status}`);
  let body: string;
  try {
    body = await response.text();
  } catch {
    throw new CalendarReadError('the ICS feed answer could not be read');
  }
  return entriesFromIcs(body, timeMin, timeMax);
}
