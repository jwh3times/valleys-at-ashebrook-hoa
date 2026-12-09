// Reading the Association Calendar from Google Calendar API v3 (#736, the
// Community Calendar in #715). Server-only: the API key never leaves the
// Worker.
//
// What Google learns is the Worker's own request: a Cloudflare address, the
// zone, the key and the calendar ID. Each request is built fresh here and
// never carries anything from a visitor's request.

import type { CalendarEntry } from '../../lib/calendar';

/**
 * The fields the site asks for, and nothing else. In particular never the
 * organizer, the creator or the attendees, which carry people's addresses.
 */
export const CALENDAR_FIELDS =
  'timeZone,updated,nextPageToken,items(id,status,summary,description,location,start,end,recurringEventId,originalStartTime,hangoutLink,conferenceData(entryPoints(entryPointType,uri)))';

const EVENTS_URL = 'https://www.googleapis.com/calendar/v3/calendars';

/** A runaway `nextPageToken` stops here; a page holds up to 250 entries. */
const MAX_PAGES = 10;

/** Why a read failed, for the log. Never carries the key or the URL. */
export class CalendarReadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CalendarReadError';
  }
}

interface ApiTime {
  date?: string;
  dateTime?: string;
}

interface ApiItem {
  id?: unknown;
  status?: unknown;
  summary?: unknown;
  description?: unknown;
  location?: unknown;
  start?: ApiTime;
  end?: ApiTime;
  hangoutLink?: unknown;
  conferenceData?: {
    entryPoints?: { entryPointType?: unknown; uri?: unknown }[];
  };
}

interface ApiPage {
  nextPageToken?: unknown;
  items?: unknown;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A UTC instant without milliseconds, or null for an unreadable time. */
function instant(value: string): string | null {
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function time(t: ApiTime | undefined): { at: string; allDay: boolean } | null {
  if (typeof t?.date === 'string' && DAY.test(t.date))
    return { at: t.date, allDay: true };
  if (typeof t?.dateTime === 'string') {
    const at = instant(t.dateTime);
    return at ? { at, allDay: false } : null;
  }
  return null;
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/**
 * An entry's description as plain text. Google keeps whatever HTML its editor
 * wrote, so line-ending tags become line breaks, every other tag goes, and
 * entities are decoded once, after the tags are gone.
 *
 * Decoding can make `<` and `>` again (`&lt;script&gt;`), and an unclosed tag
 * survives the tag pass, so the result swaps every one left for its
 * full-width sign (＜ ＞). It reads the same, and the text can never hold a
 * tag, whatever later renders it.
 */
export function plainText(html: string): string {
  let stripped = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])\s*>/gi, '\n');
  // Strip until nothing changes, the form CodeQL's multi-character
  // sanitization rule accepts; the swap below is what keeps tags out.
  let previous: string;
  do {
    previous = stripped;
    stripped = stripped.replace(/<[^>]*>/g, '');
  } while (stripped !== previous);
  return stripped
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
      if (name[0] === '#') {
        const code =
          name[1] === 'x' || name[1] === 'X'
            ? parseInt(name.slice(2), 16)
            : parseInt(name.slice(1), 10);
        return Number.isFinite(code) && code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : whole;
      }
      return ENTITIES[name.toLowerCase()] ?? whole;
    })
    .replace(/</g, '＜')
    .replace(/>/g, '＞')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function text(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/** An `https://` link, or null: an entry's links are rendered as hrefs. */
export function httpsLink(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function meetLink(item: ApiItem): string | null {
  const hangout = httpsLink(item.hangoutLink);
  if (hangout) return hangout;
  const video = item.conferenceData?.entryPoints?.find(
    (point) => point.entryPointType === 'video',
  );
  return httpsLink(video?.uri);
}

/**
 * One API item as the site keeps it, or null for one the site doesn't show:
 * a cancelled instance, or one with no title (a private entry reads as busy
 * time to a public reader).
 */
export function toCalendarEntry(item: ApiItem): CalendarEntry | null {
  const id = text(item.id);
  const title = text(item.summary);
  if (!id || !title || item.status === 'cancelled') return null;
  const start = time(item.start);
  const end = time(item.end);
  if (!start || !end || start.allDay !== end.allDay) return null;
  const description = text(item.description);
  return {
    id,
    title,
    start: start.at,
    end: end.at,
    allDay: start.allDay,
    location: text(item.location),
    description: description ? plainText(description) || null : null,
    meetLink: meetLink(item),
  };
}

/**
 * Every entry Google holds between `timeMin` and `timeMax` (RFC 3339), with
 * recurring entries expanded into their instances, in start order.
 *
 * Throws `CalendarReadError` for a non-2xx answer, a timeout or a body that
 * isn't the API's JSON.
 */
export async function readCalendarApi(
  calendarId: string,
  apiKey: string,
  timeMin: string,
  timeMax: string,
  timeoutMs: number,
): Promise<CalendarEntry[]> {
  const entries: CalendarEntry[] = [];
  let pageToken: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const url = new URL(
      `${EVENTS_URL}/${encodeURIComponent(calendarId)}/events`,
    );
    url.searchParams.set('singleEvents', 'true');
    url.searchParams.set('orderBy', 'startTime');
    url.searchParams.set('timeMin', timeMin);
    url.searchParams.set('timeMax', timeMax);
    url.searchParams.set('maxResults', '250');
    url.searchParams.set('fields', CALENDAR_FIELDS);
    if (pageToken) url.searchParams.set('pageToken', pageToken);
    url.searchParams.set('key', apiKey);

    let response: Response;
    try {
      response = await fetch(url.href, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      const reason = err instanceof Error ? err.name : 'unknown error';
      throw new CalendarReadError(
        `the Calendar API did not answer (${reason})`,
      );
    }
    if (!response.ok)
      throw new CalendarReadError(
        `the Calendar API answered ${response.status}`,
      );
    let body: ApiPage;
    try {
      body = (await response.json()) as ApiPage;
    } catch {
      throw new CalendarReadError('the Calendar API answer was not JSON');
    }
    if (!body || typeof body !== 'object' || !Array.isArray(body.items))
      throw new CalendarReadError('the Calendar API answer had no items');
    for (const item of body.items as ApiItem[]) {
      const entry =
        item && typeof item === 'object' ? toCalendarEntry(item) : null;
      if (entry) entries.push(entry);
    }
    pageToken = text(body.nextPageToken);
    if (!pageToken) return entries;
  }
  throw new CalendarReadError(
    `the Calendar API still had more pages after ${MAX_PAGES}`,
  );
}
