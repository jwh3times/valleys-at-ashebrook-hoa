// The Community Calendar's shapes and the pure helpers its pages share
// (#736). Client-safe: the home grid island (#737) renders from the same
// helpers, so nothing here may import server code.
//
// Every day here is an Association Day (`YYYY-MM-DD` in America/New_York) and
// every month a `YYYY-MM`; both compare as strings.

export const CALENDAR_TIME_ZONE = 'America/New_York';

/**
 * The months the Community Calendar covers after the current one: the range
 * runs from the first day of the current month through the last day of the
 * month this many months ahead.
 */
export const CALENDAR_MONTHS_AHEAD = 6;

/**
 * One Association Calendar entry as the site keeps it: the display fields
 * only, in plain text. `start` and `end` are a `YYYY-MM-DD` date for an
 * all-day entry (Google's `end` is the day after), and otherwise a UTC
 * instant (`YYYY-MM-DDTHH:MM:SSZ`).
 */
export interface CalendarEntry {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  location: string | null;
  description: string | null;
  meetLink: string | null;
}

/**
 * One item the Community Calendar shows. A site meeting or election carries
 * only its scheduled existence (title, day, time, place) and the page it
 * leads to; an Association Calendar entry carries its own details and opens
 * in place.
 */
export type CommunityCalendarItem =
  | {
      kind: 'association';
      id: string;
      title: string;
      day: string;
      /** The last day an all-day entry covers; `day` for anything else. */
      lastDay: string;
      entry: CalendarEntry;
    }
  | {
      kind: 'meeting' | 'election';
      id: string;
      title: string;
      day: string;
      lastDay: string;
      /** The meeting's own start time as the board typed it; null for an election. */
      time: string | null;
      place: string | null;
      /**
       * The page the item leads to, or null for none. An open election has
       * none yet: `/elections` renders only closed and certified ones, and a
       * link must lead to a record that renders for the same caller.
       */
      href: string | null;
    };

export interface CalendarRange {
  /** The first day of the current month. */
  start: string;
  /** The last day of the month `CALENDAR_MONTHS_AHEAD` months ahead. */
  end: string;
  /** Every month in the range, in order. */
  months: string[];
}

const pad = (n: number) => String(n).padStart(2, '0');

/** `YYYY-MM` plus `n` months. */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/** How many days `YYYY-MM` has. */
export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** The range the Community Calendar covers on Association Day `today`. */
export function calendarRange(today: string): CalendarRange {
  const first = today.slice(0, 7);
  const months = Array.from({ length: CALENDAR_MONTHS_AHEAD + 1 }, (_, i) =>
    addMonths(first, i),
  );
  const last = months[months.length - 1];
  return {
    start: `${first}-01`,
    end: `${last}-${pad(daysInMonth(last))}`,
    months,
  };
}

/** The Association Day an instant falls on. */
export function associationDayOf(instant: string | Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CALENDAR_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** The day before `YYYY-MM-DD`. */
function dayBefore(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** The first and last Association Day an entry covers. */
export function entryDays(entry: CalendarEntry): {
  day: string;
  lastDay: string;
} {
  if (entry.allDay) {
    // Google's all-day `end` is exclusive: a one-day entry ends the next day.
    const lastDay =
      entry.end > entry.start ? dayBefore(entry.end) : entry.start;
    return { day: entry.start, lastDay };
  }
  const day = associationDayOf(entry.start);
  return { day, lastDay: day };
}

/**
 * A month as the grid draws it: weeks from Sunday, each seven cells, a cell
 * holding its day or null outside the month.
 */
export function monthWeeks(month: string): (string | null)[][] {
  const [y, m] = month.split('-').map(Number);
  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= daysInMonth(month); d++)
    cells.push(`${month}-${pad(d)}`);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "December 2026". */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

/** "December". */
export function monthName(month: string): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? '';
}

/** "December 12", from the stored day, so no time zone can move it. */
export function dayLabel(day: string): string {
  return `${monthName(day.slice(0, 7))} ${Number(day.slice(8, 10))}`;
}

/** "Saturday, December 12". */
export function longDayLabel(day: string): string {
  const weekday = new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    timeZone: 'UTC',
  });
  return `${weekday}, ${dayLabel(day)}`;
}

const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: CALENDAR_TIME_ZONE,
  hour: 'numeric',
  minute: '2-digit',
});

/** "7:00 PM" in Eastern time. */
export function clockLabel(instant: string): string {
  return clock.format(new Date(instant));
}

/** When an item happens, as a line of text: "10:00 AM – 12:00 PM", "All day". */
export function itemTimeLabel(item: CommunityCalendarItem): string | null {
  if (item.kind !== 'association') return item.time;
  const { entry } = item;
  if (entry.allDay)
    return item.lastDay === item.day
      ? 'All day'
      : `All day, through ${dayLabel(item.lastDay)}`;
  return `${clockLabel(entry.start)} – ${clockLabel(entry.end)}`;
}

/** Where an item happens, if it says. */
export function itemPlace(item: CommunityCalendarItem): string | null {
  return item.kind === 'association' ? item.entry.location : item.place;
}

/**
 * Minutes after midnight for a board-typed meeting time ("7 PM", "7:30 pm",
 * "19:00"), for ordering only; null when it reads as neither.
 */
export function clockMinutes(text: string | null): number | null {
  if (!text) return null;
  const match = /^\s*(\d{1,2})(?::(\d{2}))?\s*([ap])?\.?\s*m?\.?/i.exec(text);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === 'p' && hour < 12) hour += 12;
  if (meridiem === 'a' && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

const clock24 = new Intl.DateTimeFormat('en-US', {
  timeZone: CALENDAR_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/**
 * Minutes after Eastern midnight an item starts, for ordering within a day:
 * all-day items first, and a meeting whose time can't be read last.
 */
function startMinutes(item: CommunityCalendarItem): number {
  if (item.kind !== 'association') return clockMinutes(item.time) ?? 24 * 60;
  if (item.entry.allDay) return -1;
  const parts = clock24.formatToParts(new Date(item.entry.start));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  return part('hour') * 60 + part('minute');
}

/** Items by day, then by start time, with the all-day ones first. */
export function sortItems(
  items: CommunityCalendarItem[],
): CommunityCalendarItem[] {
  return [...items].sort(
    (a, b) =>
      a.day.localeCompare(b.day) ||
      startMinutes(a) - startMinutes(b) ||
      a.title.localeCompare(b.title),
  );
}

/** Whether an item is on the calendar on `day`. */
export function itemIsOn(item: CommunityCalendarItem, day: string): boolean {
  return item.day <= day && day <= item.lastDay;
}

/**
 * Plain text cut into text and link pieces: each bare `https://` URL is a
 * link, and nothing else is. Trailing punctuation stays out of the link.
 */
export function linkedText(
  text: string,
): { text: string; href: string | null }[] {
  const pieces: { text: string; href: string | null }[] = [];
  const pattern = /https:\/\/[^\s<>"]+/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    let url = match[0];
    while (/[.,;:!?)\]]$/.test(url)) url = url.slice(0, -1);
    const at = match.index;
    if (at > last) pieces.push({ text: text.slice(last, at), href: null });
    pieces.push({ text: url, href: url });
    last = at + url.length;
  }
  if (last < text.length) pieces.push({ text: text.slice(last), href: null });
  return pieces;
}

/** The anchor an Association Calendar entry is shown at: `#entry-<id>`. */
export function calendarEntryAnchor(id: string): string {
  return `entry-${id}`;
}

/**
 * Google's own page for one entry. It is the link the API calls `htmlLink`,
 * whose `eid` is the entry id and the calendar ID, space-separated, in
 * base64 without padding. The site builds it rather than asking Google for
 * it, so the cached entry stays the same whichever source filled it.
 */
export function googleEntryLink(entryId: string, calendarId: string): string {
  // Through UTF-8 bytes: `btoa` throws on a character outside Latin-1.
  let binary = '';
  for (const byte of new TextEncoder().encode(`${entryId} ${calendarId}`))
    binary += String.fromCharCode(byte);
  const eid = btoa(binary).replace(/=+$/, '');
  return `https://www.google.com/calendar/event?eid=${encodeURIComponent(eid)}`;
}

/** Google's "Add to Google Calendar" link for the Association Calendar. */
export function googleSubscribeLink(calendarId: string): string {
  return `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(calendarId)}`;
}

/** The Association Calendar's public iCalendar feed, for Apple or Outlook. */
export function icsFeedLink(calendarId: string): string {
  return `https://calendar.google.com/calendar/ical/${encodeURIComponent(calendarId)}/public/basic.ics`;
}
