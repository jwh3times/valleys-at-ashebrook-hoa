// #738: the Association Calendar's `basic.ics` fallback, run under the
// Workers test pool so `ical.js` is exercised in the real runtime. One
// synthetic calendar goes through both readers, Google's expanded API answer
// and its unexpanded feed, and both must give the site the same entries.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readCalendarApi } from '../../src/server/calendar/google';
import {
  entriesFromIcs,
  icsFeedUrl,
  readCalendarIcs,
} from '../../src/server/calendar/ics';
import type { CalendarEntry } from '../../src/lib/calendar';

const CALENDAR_ID = 'association-calendar@example.test';
const TIME_MIN = '2026-09-30T00:00:00Z';
const TIME_MAX = '2027-05-02T00:00:00Z';
const MEET = 'https://meet.google.com/abc-defg-hij';

const NEW_YORK = [
  'BEGIN:VTIMEZONE',
  'TZID:America/New_York',
  'X-LIC-LOCATION:America/New_York',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:-0500',
  'TZOFFSETTO:-0400',
  'TZNAME:EDT',
  'DTSTART:19700308T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:-0400',
  'TZOFFSETTO:-0500',
  'TZNAME:EST',
  'DTSTART:19701101T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

function feed(...events: string[][]): string {
  return [
    'BEGIN:VCALENDAR',
    'PRODID:-//Google Inc//Google Calendar 70.9054//EN',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Association Calendar',
    'X-WR-TIMEZONE:America/New_York',
    ...NEW_YORK,
    ...events.flat(),
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

/** The block Google's feed appends to an entry with Meet, escaped as the feed holds it. */
const MARKER =
  '-::~:~::~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~:~::~:~::-';
const MEET_BLOCK = [
  MARKER,
  `Join with Google Meet: ${MEET}`,
  '',
  'Learn more about Meet at: https://support.google.com/a/users/answer/9282720',
  '',
  'Please do not edit this section.',
  MARKER,
].join('\\n');

/**
 * The synthetic calendar as its feed: a weekly series of six Tuesday
 * evenings across the end of daylight time (1 November 2026) with one
 * EXDATE and one instance moved to the Wednesday and another room, a
 * one-off in UTC with no Meet link, a monthly all-day series, an all-day
 * entry, and a floating time in the hour skipped when daylight time starts
 * (14 March 2027). The series' description carries the conferencing block
 * Google's feed appends, which the API's description doesn't.
 */
const SYNTHETIC_FEED = feed(
  [
    'BEGIN:VEVENT',
    'DTSTART;TZID=America/New_York:20261006T190000',
    'DTEND;TZID=America/New_York:20261006T203000',
    'RRULE:FREQ=WEEKLY;COUNT=6',
    'EXDATE;TZID=America/New_York:20261020T190000',
    'DTSTAMP:20261001T120000Z',
    'UID:work-session@google.com', // fixture-ok: a Google Calendar UID, whose @google.com suffix the reader strips
    `X-GOOGLE-CONFERENCE:${MEET}`,
    'CREATED:20260901T120000Z',
    `DESCRIPTION:Open to all homeowners.\\n\\n${MEET_BLOCK}`,
    'LAST-MODIFIED:20261001T120000Z',
    'LOCATION:Clubhouse',
    'SEQUENCE:0',
    'STATUS:CONFIRMED',
    'SUMMARY:Board work session',
    'TRANSP:OPAQUE',
    'END:VEVENT',
  ],
  [
    'BEGIN:VEVENT',
    'DTSTART;TZID=America/New_York:20261028T183000',
    'DTEND;TZID=America/New_York:20261028T200000',
    'DTSTAMP:20261001T120000Z',
    'UID:work-session@google.com', // fixture-ok: a Google Calendar UID, whose @google.com suffix the reader strips
    'RECURRENCE-ID;TZID=America/New_York:20261027T190000',
    `X-GOOGLE-CONFERENCE:${MEET}`,
    `DESCRIPTION:Open to all homeowners.\\n\\n${MEET_BLOCK}`,
    'LOCATION:Library meeting room',
    'SEQUENCE:1',
    'STATUS:CONFIRMED',
    'SUMMARY:Board work session',
    'END:VEVENT',
  ],
  [
    'BEGIN:VEVENT',
    'DTSTART:20261115T150000Z',
    'DTEND:20261115T160000Z',
    'DTSTAMP:20261001T120000Z',
    'UID:pool-committee@google.com', // fixture-ok: a Google Calendar UID, whose @google.com suffix the reader strips
    'LOCATION:Clubhouse pool',
    'STATUS:CONFIRMED',
    'SUMMARY:Pool committee',
    'END:VEVENT',
  ],
  [
    'BEGIN:VEVENT',
    'DTSTART;VALUE=DATE:20261205',
    'DTEND;VALUE=DATE:20261206',
    'DTSTAMP:20261001T120000Z',
    'UID:cleanup-day@google.com', // fixture-ok: a Google Calendar UID, whose @google.com suffix the reader strips
    'LOCATION:Front entrance',
    'STATUS:CONFIRMED',
    'SUMMARY:Neighborhood cleanup',
    'END:VEVENT',
  ],
  [
    'BEGIN:VEVENT',
    'DTSTART;VALUE=DATE:20261102',
    'DTEND;VALUE=DATE:20261103',
    'RRULE:FREQ=MONTHLY;COUNT=2',
    'DTSTAMP:20261001T120000Z',
    'UID:yard-waste@google.com', // fixture-ok: a Google Calendar UID, whose @google.com suffix the reader strips
    'STATUS:CONFIRMED',
    'SUMMARY:Yard waste pickup',
    'END:VEVENT',
  ],
  [
    'BEGIN:VEVENT',
    'DTSTART:20270314T023000',
    'DTEND:20270314T040000',
    'DTSTAMP:20261001T120000Z',
    'UID:night-owls@google.com', // fixture-ok: a Google Calendar UID, whose @google.com suffix the reader strips
    'STATUS:CONFIRMED',
    'SUMMARY:Night owls walk',
    'END:VEVENT',
  ],
);

const session = {
  status: 'confirmed',
  summary: 'Board work session',
  description: 'Open to all homeowners.',
  location: 'Clubhouse',
  hangoutLink: MEET,
  recurringEventId: 'work-session',
};

/** The same calendar as `events.list` answers it with `singleEvents=true`. */
const SYNTHETIC_API_ITEMS = [
  {
    ...session,
    id: 'work-session_20261006T230000Z',
    start: {
      dateTime: '2026-10-06T19:00:00-04:00',
      timeZone: 'America/New_York',
    },
    end: {
      dateTime: '2026-10-06T20:30:00-04:00',
      timeZone: 'America/New_York',
    },
    originalStartTime: { dateTime: '2026-10-06T19:00:00-04:00' },
  },
  {
    ...session,
    id: 'work-session_20261013T230000Z',
    start: {
      dateTime: '2026-10-13T19:00:00-04:00',
      timeZone: 'America/New_York',
    },
    end: {
      dateTime: '2026-10-13T20:30:00-04:00',
      timeZone: 'America/New_York',
    },
    originalStartTime: { dateTime: '2026-10-13T19:00:00-04:00' },
  },
  {
    ...session,
    id: 'work-session_20261027T230000Z',
    location: 'Library meeting room',
    start: {
      dateTime: '2026-10-28T18:30:00-04:00',
      timeZone: 'America/New_York',
    },
    end: {
      dateTime: '2026-10-28T20:00:00-04:00',
      timeZone: 'America/New_York',
    },
    originalStartTime: { dateTime: '2026-10-27T19:00:00-04:00' },
  },
  {
    id: 'yard-waste_20261102',
    status: 'confirmed',
    summary: 'Yard waste pickup',
    recurringEventId: 'yard-waste',
    start: { date: '2026-11-02' },
    end: { date: '2026-11-03' },
    originalStartTime: { date: '2026-11-02' },
  },
  {
    ...session,
    id: 'work-session_20261104T000000Z',
    start: {
      dateTime: '2026-11-03T19:00:00-05:00',
      timeZone: 'America/New_York',
    },
    end: {
      dateTime: '2026-11-03T20:30:00-05:00',
      timeZone: 'America/New_York',
    },
    originalStartTime: { dateTime: '2026-11-03T19:00:00-05:00' },
  },
  {
    ...session,
    id: 'work-session_20261111T000000Z',
    start: {
      dateTime: '2026-11-10T19:00:00-05:00',
      timeZone: 'America/New_York',
    },
    end: {
      dateTime: '2026-11-10T20:30:00-05:00',
      timeZone: 'America/New_York',
    },
    originalStartTime: { dateTime: '2026-11-10T19:00:00-05:00' },
  },
  {
    id: 'pool-committee',
    status: 'confirmed',
    summary: 'Pool committee',
    location: 'Clubhouse pool',
    start: { dateTime: '2026-11-15T10:00:00-05:00' },
    end: { dateTime: '2026-11-15T11:00:00-05:00' },
  },
  {
    id: 'yard-waste_20261202',
    status: 'confirmed',
    summary: 'Yard waste pickup',
    recurringEventId: 'yard-waste',
    start: { date: '2026-12-02' },
    end: { date: '2026-12-03' },
    originalStartTime: { date: '2026-12-02' },
  },
  {
    id: 'cleanup-day',
    status: 'confirmed',
    summary: 'Neighborhood cleanup',
    location: 'Front entrance',
    start: { date: '2026-12-05' },
    end: { date: '2026-12-06' },
  },
  {
    id: 'night-owls',
    status: 'confirmed',
    summary: 'Night owls walk',
    start: { dateTime: '2027-03-14T03:30:00-04:00' },
    end: { dateTime: '2027-03-14T04:00:00-04:00' },
  },
];

const fields = ({
  id,
  title,
  start,
  end,
  allDay,
  location,
  meetLink,
}: CalendarEntry) => ({
  id,
  title,
  start,
  end,
  allDay,
  location,
  meetLink,
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the basic.ics fallback', () => {
  it('reads one synthetic calendar exactly as the Calendar API does', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>((input) =>
        Promise.resolve(
          (input instanceof Request ? input.url : input.toString()).startsWith(
            'https://www.googleapis.com/',
          )
            ? Response.json({ items: SYNTHETIC_API_ITEMS })
            : new Response(SYNTHETIC_FEED, {
                headers: { 'content-type': 'text/calendar; charset=UTF-8' },
              }),
        ),
      ),
    );

    const fromApi = await readCalendarApi(
      CALENDAR_ID,
      'k',
      TIME_MIN,
      TIME_MAX,
      1000,
    );
    const fromIcs = await readCalendarIcs(
      CALENDAR_ID,
      TIME_MIN,
      TIME_MAX,
      1000,
    );

    // The API's answer, as the site keeps it: the known-good side.
    expect(fromApi.map(fields)).toEqual([
      {
        id: 'work-session_20261006T230000Z',
        title: 'Board work session',
        start: '2026-10-06T23:00:00Z',
        end: '2026-10-07T00:30:00Z',
        allDay: false,
        location: 'Clubhouse',
        meetLink: MEET,
      },
      {
        id: 'work-session_20261013T230000Z',
        title: 'Board work session',
        start: '2026-10-13T23:00:00Z',
        end: '2026-10-14T00:30:00Z',
        allDay: false,
        location: 'Clubhouse',
        meetLink: MEET,
      },
      {
        id: 'work-session_20261027T230000Z',
        title: 'Board work session',
        start: '2026-10-28T22:30:00Z',
        end: '2026-10-29T00:00:00Z',
        allDay: false,
        location: 'Library meeting room',
        meetLink: MEET,
      },
      {
        id: 'yard-waste_20261102',
        title: 'Yard waste pickup',
        start: '2026-11-02',
        end: '2026-11-03',
        allDay: true,
        location: null,
        meetLink: null,
      },
      {
        id: 'work-session_20261104T000000Z',
        title: 'Board work session',
        start: '2026-11-04T00:00:00Z',
        end: '2026-11-04T01:30:00Z',
        allDay: false,
        location: 'Clubhouse',
        meetLink: MEET,
      },
      {
        id: 'work-session_20261111T000000Z',
        title: 'Board work session',
        start: '2026-11-11T00:00:00Z',
        end: '2026-11-11T01:30:00Z',
        allDay: false,
        location: 'Clubhouse',
        meetLink: MEET,
      },
      {
        id: 'pool-committee',
        title: 'Pool committee',
        start: '2026-11-15T15:00:00Z',
        end: '2026-11-15T16:00:00Z',
        allDay: false,
        location: 'Clubhouse pool',
        meetLink: null,
      },
      {
        id: 'yard-waste_20261202',
        title: 'Yard waste pickup',
        start: '2026-12-02',
        end: '2026-12-03',
        allDay: true,
        location: null,
        meetLink: null,
      },
      {
        id: 'cleanup-day',
        title: 'Neighborhood cleanup',
        start: '2026-12-05',
        end: '2026-12-06',
        allDay: true,
        location: 'Front entrance',
        meetLink: null,
      },
      {
        // 02:30 doesn't exist that night: RFC 5545 reads it as 03:30 EDT.
        id: 'night-owls',
        title: 'Night owls walk',
        start: '2027-03-14T07:30:00Z',
        end: '2027-03-14T08:00:00Z',
        allDay: false,
        location: null,
        meetLink: null,
      },
    ]);
    // Every field, the description included, reads the same from either source.
    expect(fromIcs).toEqual(fromApi);
  });

  it('asks for the public feed only, in a request of its own', async () => {
    const fetchStub = vi.fn<typeof fetch>(() =>
      Promise.resolve(new Response(feed())),
    );
    vi.stubGlobal('fetch', fetchStub);

    await expect(
      readCalendarIcs(CALENDAR_ID, TIME_MIN, TIME_MAX, 1000),
    ).resolves.toEqual([]);

    const [input, init] = fetchStub.mock.calls[0];
    expect(input).toBe(
      'https://calendar.google.com/calendar/ical/association-calendar%40example.test/public/basic.ics',
    );
    expect(input).toBe(icsFeedUrl(CALENDAR_ID));
    expect([...new Headers(init?.headers).keys()]).toEqual(['accept']);
  });

  it('fails on an answer that is not a calendar', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(new Response('nope', { status: 404 }))
        .mockResolvedValueOnce(new Response('<html>sign in</html>'))
        .mockResolvedValueOnce(
          new Response(
            [
              'BEGIN:VEVENT',
              'DTSTART:20261110T150000Z',
              'UID:stray',
              'SUMMARY:Stray event',
              'END:VEVENT',
            ].join('\r\n'),
          ),
        ),
    );

    await expect(
      readCalendarIcs(CALENDAR_ID, TIME_MIN, TIME_MAX, 1000),
    ).rejects.toThrow('the ICS feed answered 404');
    await expect(
      readCalendarIcs(CALENDAR_ID, TIME_MIN, TIME_MAX, 1000),
    ).rejects.toThrow('the ICS feed was not iCalendar');
    // iCalendar, but no calendar: an empty list here would empty the cache.
    await expect(
      readCalendarIcs(CALENDAR_ID, TIME_MIN, TIME_MAX, 1000),
    ).rejects.toThrow('the ICS feed held no calendar');
  });

  it('keeps the instance id of a moved instance whose series the feed lacks', () => {
    const entries = entriesFromIcs(
      feed([
        'BEGIN:VEVENT',
        'DTSTART;TZID=America/New_York:20261115T190000',
        'DTEND;TZID=America/New_York:20261115T200000',
        'RECURRENCE-ID;TZID=America/New_York:20261115T180000',
        'UID:visiting-chef',
        'SUMMARY:Visiting chef night',
        'END:VEVENT',
      ]),
      TIME_MIN,
      TIME_MAX,
    );

    // Its original start, 18:00 EST, is 23:00 UTC.
    expect(entries.map((e) => [e.id, e.start, e.end])).toEqual([
      [
        'visiting-chef_20261115T230000Z',
        '2026-11-16T00:00:00Z',
        '2026-11-16T01:00:00Z',
      ],
    ]);
  });

  it('drops cancelled and untitled instances and keeps only the window', () => {
    const entries = entriesFromIcs(
      feed(
        [
          'BEGIN:VEVENT',
          'DTSTART:20260101T150000Z',
          'DTEND:20260101T160000Z',
          'UID:long-ago',
          'SUMMARY:Last winter',
          'END:VEVENT',
        ],
        [
          'BEGIN:VEVENT',
          'DTSTART:20260929T230000Z',
          'DTEND:20260930T000000Z',
          'UID:ends-at-time-min',
          'SUMMARY:Ends as the window opens',
          'END:VEVENT',
        ],
        [
          'BEGIN:VEVENT',
          'DTSTART:20270502T000000Z',
          'DTEND:20270502T010000Z',
          'UID:starts-at-time-max',
          'SUMMARY:Starts as the window closes',
          'END:VEVENT',
        ],
        [
          'BEGIN:VEVENT',
          'DTSTART:20261110T150000Z',
          'DTEND:20261110T160000Z',
          'UID:busy',
          'END:VEVENT',
        ],
        [
          'BEGIN:VEVENT',
          'DTSTART;VALUE=DATE:20261201',
          'DTEND;VALUE=DATE:20261202',
          'RRULE:FREQ=DAILY;COUNT=3',
          'UID:market',
          'SUMMARY:Holiday market',
          'END:VEVENT',
        ],
        [
          'BEGIN:VEVENT',
          'DTSTART;VALUE=DATE:20261202',
          'DTEND;VALUE=DATE:20261203',
          'RECURRENCE-ID;VALUE=DATE:20261202',
          'UID:market',
          'STATUS:CANCELLED',
          'SUMMARY:Holiday market',
          'END:VEVENT',
        ],
      ),
      TIME_MIN,
      TIME_MAX,
    );

    // An all-day series' instances carry their date, as the API's ids do.
    expect(entries.map((e) => [e.id, e.start, e.end])).toEqual([
      ['market_20261201', '2026-12-01', '2026-12-02'],
      ['market_20261203', '2026-12-03', '2026-12-04'],
    ]);
  });
});
