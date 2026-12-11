// #736: `/calendar`, the Community Calendar, rendered through the Astro
// Container API in the Workers runtime as each caller class. The Association
// Calendar is seeded straight into KV, and Google is stubbed where a test
// needs it to answer.
import { env, applyD1Migrations } from 'cloudflare:test';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import CalendarPage from '../../src/pages/calendar.astro';
import { DEFAULT_SITE_SETTINGS } from '../../src/lib/types';
import type { CalendarEntry } from '../../src/lib/calendar';
import { associationDay, seedElection, seedMeeting } from './fixtures';
import { CALLERS, clearSearchTables, type Caller } from './search-fixtures';

const CALENDAR_ID = 'association-calendar@example.test';
const mutableEnv = env as unknown as Record<string, unknown>;

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

beforeEach(async () => {
  await clearSearchTables();
  await env.KV.delete('calendar:entries');
  await env.KV.delete('calendar:checked-at');
  // Unconfigured unless a test says otherwise, whatever the machine's .env.
  mutableEnv.PUBLIC_GOOGLE_CALENDAR_ID = '';
  delete mutableEnv.GOOGLE_CALENDAR_API_KEY;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function configure(withKey = true) {
  mutableEnv.PUBLIC_GOOGLE_CALENDAR_ID = CALENDAR_ID;
  if (withKey) mutableEnv.GOOGLE_CALENDAR_API_KEY = 'test-calendar-key';
}

async function seedCache(
  entries: CalendarEntry[],
  checkedAt = new Date().toISOString(),
) {
  await env.KV.put('calendar:entries', JSON.stringify({ entries }));
  await env.KV.put('calendar:checked-at', checkedAt);
}

/** An all-day Association Calendar entry on `day`. */
function entryOn(day: string, overrides: Partial<CalendarEntry> = {}) {
  const next = new Date(`${day}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return {
    id: 'pool2026',
    title: 'Pool opening',
    start: day,
    end: next.toISOString().slice(0, 10),
    allDay: true,
    location: 'Clubhouse pool',
    description: 'Bring towels.\nDetails: https://example.com/pool',
    meetLink: 'https://meet.google.com/abc-defg-hij',
    ...overrides,
  } satisfies CalendarEntry;
}

async function render(
  options: {
    caller?: Caller;
    query?: Record<string, string>;
    waitUntil?: (p: Promise<unknown>) => void;
  } = {},
) {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  const url = new URL('http://localhost/calendar');
  for (const [k, v] of Object.entries(options.query ?? {}))
    url.searchParams.set(k, v);
  const locals = {
    site: DEFAULT_SITE_SETTINGS,
    authContext: CALLERS[options.caller ?? 'visitor'],
    ...(options.waitUntil
      ? { cfContext: { waitUntil: options.waitUntil } }
      : {}),
  } as unknown as App.Locals;
  const res = await container.renderToResponse(CalendarPage, {
    locals,
    request: new Request(url),
  });
  return res.text();
}

/** The month and day query that shows Association Day `day`. */
function showing(day: string) {
  return { month: day.slice(0, 7), day };
}

describe('/calendar with no Association Calendar', () => {
  it('shows the site’s meetings, with no developer notice or subscribe links', async () => {
    const today = associationDay(0);
    await seedMeeting('m-pub', {
      title: 'Annual meeting',
      date: today,
      visibility: 'public',
    });

    const html = await render({ query: showing(today) });

    expect(html).toContain('href="/meetings/m-pub"');
    expect(html).toContain('Annual meeting');
    expect(html).not.toContain('Setup needed');
    expect(html).not.toContain('PUBLIC_GOOGLE_CALENDAR_ID');
    expect(html).not.toContain('calendar.google.com');
    expect(html).not.toContain('<iframe');
    expect(html).not.toMatch(/as of/i);
  });

  it('says nothing is scheduled yet when there is nothing to show', async () => {
    // A meeting before this month is outside the calendar's range.
    await seedMeeting('m-old', {
      title: 'Last year’s meeting',
      date: associationDay(-400),
      visibility: 'public',
    });

    const html = await render();

    expect(html).not.toContain('Last year’s meeting');

    expect(html).toContain('Nothing scheduled yet');
    expect(html).not.toContain('Setup needed');
  });
});

describe('/calendar tiers', () => {
  beforeEach(async () => {
    const day = associationDay(0);
    await seedMeeting('m-pub', {
      title: 'Public meeting',
      date: day,
      visibility: 'public',
      status: 'approved',
    });
    await seedMeeting('m-own', {
      title: 'Owners meeting',
      date: day,
      visibility: 'homeowner',
    });
    await seedMeeting('m-board', {
      title: 'Board work session',
      body: 'board',
      date: day,
      visibility: 'board',
      status: 'draft',
      agenda: 'Discuss the private matter',
      summaryMd: 'Minutes nobody may read yet',
      location: 'Clubhouse',
      startTime: '7:00 PM',
    });
    await seedElection('e-open', {
      title: 'Board election',
      electionDate: day,
      status: 'open',
      visibility: 'public',
    });
    await seedElection('e-board', {
      title: 'Board-only ballot',
      electionDate: day,
      status: 'open',
      visibility: 'board',
    });
    await seedElection('e-draft', {
      title: 'Unpublished ballot',
      electionDate: day,
      status: 'draft',
      visibility: 'public',
    });
    await seedElection('e-closed', {
      title: 'Last year’s election',
      electionDate: day,
      status: 'closed',
      visibility: 'public',
    });
  });

  const titles = (html: string) =>
    [
      'Public meeting',
      'Owners meeting',
      'Board work session',
      'Board election',
      'Board-only ballot',
      'Unpublished ballot',
    ]
      .filter((t) => html.includes(t))
      .sort();

  it('shows a visitor only the public meetings and open elections', async () => {
    const html = await render({ query: showing(associationDay(0)) });

    expect(titles(html)).toEqual(['Board election', 'Public meeting']);
    // No link yet: /elections renders no open election to land on.
    expect(html).not.toContain('/elections#e-e-open');
    expect(html).not.toContain('Last year’s election');
  });

  it('adds homeowner meetings for a verified homeowner', async () => {
    const html = await render({
      caller: 'homeowner',
      query: showing(associationDay(0)),
    });

    expect(titles(html)).toEqual([
      'Board election',
      'Owners meeting',
      'Public meeting',
    ]);
  });

  it('shows a board admin board-body and Upcoming meetings, by time and place only', async () => {
    const html = await render({
      caller: 'board',
      query: showing(associationDay(0)),
    });

    expect(titles(html)).toEqual([
      'Board election',
      'Board work session',
      'Board-only ballot',
      'Owners meeting',
      'Public meeting',
    ]);
    expect(html).toContain('href="/meetings/m-board"');
    expect(html).toContain('7:00 PM');
    expect(html).toContain('Clubhouse');
    expect(html).not.toContain('Discuss the private matter');
    expect(html).not.toContain('Minutes nobody may read yet');
  });

  it('never shows a tenant or an unverified account more than a visitor', async () => {
    for (const caller of ['tenant', 'unverified'] as const) {
      const html = await render({ caller, query: showing(associationDay(0)) });
      expect(titles(html)).toEqual(['Board election', 'Public meeting']);
    }
  });
});

describe('/calendar with the Association Calendar', () => {
  it('opens a Google-only entry in place, with its details and Meet link', async () => {
    configure();
    const day = associationDay(2);
    await seedCache([
      entryOn(day, {
        description:
          'Bring towels.\nDetails: https://example.com/pool\nOld page: http://example.com/old javascript:alert(1)',
      }),
    ]);

    const html = await render({ query: showing(day) });

    expect(html).toMatch(/<details[^>]*id="entry-pool2026"/);
    expect(html).toContain('aria-label="Join with Google Meet: Pool opening"');
    expect(html).toContain(
      'aria-label="Open in Google Calendar: Pool opening"',
    );
    expect(html).toContain('http://example.com/old');
    expect(html).not.toContain('href="http://example.com/old"');
    expect(html).not.toContain('href="javascript:');
    expect(html).toContain('Pool opening');
    expect(html).toContain('Clubhouse pool');
    expect(html).toContain('href="https://meet.google.com/abc-defg-hij"');
    // Plain text, with its bare link made a link and nothing else.
    expect(html).toContain('href="https://example.com/pool"');
    expect(html).toContain('Open in Google Calendar');
  });

  // On the first of a month there is no earlier day in it to show.
  it.runIf(!associationDay(0).endsWith('-01'))(
    'anchors an entry from an earlier day this month on that day',
    async () => {
      configure();
      const yesterday = associationDay(-1);
      await seedCache([entryOn(yesterday)]);

      const html = await render({ query: showing(yesterday) });

      expect(html).toMatch(/<details[^>]*id="entry-pool2026"/);
      expect(html.match(/id="entry-pool2026"/g)).toHaveLength(1);
    },
  );

  it.each([
    ['today', 0],
    ['a later day', 2],
  ])(
    'anchors an entry on %s once, in Upcoming, when that day is shown',
    async (_label, offset) => {
      configure();
      const day = associationDay(offset);
      await seedCache([entryOn(day)]);

      const html = await render({ query: showing(day) });

      expect(html.match(/id="entry-pool2026"/g)).toHaveLength(1);
    },
  );

  it('offers Google’s subscribe links and says how old the copy is', async () => {
    configure();
    await seedCache([], '2026-12-08T15:00:00.000Z');

    const html = await render();

    const id = encodeURIComponent(CALENDAR_ID);
    expect(html).toContain(`https://calendar.google.com/calendar/r?cid=${id}`);
    expect(html).toContain(
      `https://calendar.google.com/calendar/ical/${id}/public/basic.ics`,
    );
    expect(html).toMatch(/Association Calendar as of/);
    expect(html).toContain('datetime="2026-12-08T15:00:00.000Z"');
  });

  it('shows the subscribe links and a notice when no copy can be had', async () => {
    configure();
    const fetchStub = vi
      .fn<typeof fetch>()
      .mockImplementation(() =>
        Promise.resolve(new Response('unavailable', { status: 503 })),
      );
    vi.stubGlobal('fetch', fetchStub);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const html = await render();

    // The API, then the public feed: both failed.
    expect(fetchStub).toHaveBeenCalledTimes(2);
    expect(html).toContain('The Association Calendar couldn’t be loaded');
    expect(html).toContain('https://calendar.google.com/calendar/r?cid=');
    expect(html).not.toContain('Nothing scheduled yet');
  });

  it('renders an ID with no key from the public feed, and logs the failure', async () => {
    // An ID with no key is a configuration error, but the feed needs no key.
    configure(false);
    const day = associationDay(2);
    const fetchStub = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(
          [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'BEGIN:VEVENT',
            `DTSTART;VALUE=DATE:${day.replace(/-/g, '')}`,
            'UID:cleanup',
            'SUMMARY:Neighborhood cleanup',
            'END:VEVENT',
            'END:VCALENDAR',
            '',
          ].join('\r\n'),
        ),
      );
    vi.stubGlobal('fetch', fetchStub);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    const html = await render({ query: showing(day) });

    expect(fetchStub).toHaveBeenCalledTimes(1);
    expect(fetchStub.mock.calls[0][0]).toContain('/public/basic.ics');
    expect(html).toContain('Neighborhood cleanup');
    expect(html).not.toContain('The Association Calendar couldn’t be loaded');
    expect(error.mock.calls.flat().map(String).join('\n')).toContain(
      'GOOGLE_CALENDAR_API_KEY',
    );
  });

  it('reads Google on the way to the page when it has no copy at all', async () => {
    configure();
    const day = associationDay(2);
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockResolvedValue(
        Response.json({
          items: [
            {
              id: 'cleanup',
              status: 'confirmed',
              summary: 'Neighborhood cleanup',
              start: { date: day },
              end: { date: day },
            },
          ],
        }),
      ),
    );

    const html = await render({ query: showing(day) });

    expect(html).toContain('Neighborhood cleanup');
    expect(await env.KV.get('calendar:entries')).toContain('cleanup');
  });

  it('refreshes a copy over two hours old after the page, showing the old copy meanwhile', async () => {
    configure();
    const day = associationDay(2);
    const threeHoursAgo = new Date(Date.now() - 3 * 3600_000).toISOString();
    await seedCache([entryOn(day)], threeHoursAgo);
    const fetchStub = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        items: [
          {
            id: 'pool2026',
            status: 'confirmed',
            summary: 'Pool opening (moved)',
            start: { date: day },
            end: { date: day },
          },
        ],
      }),
    );
    vi.stubGlobal('fetch', fetchStub);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const deferred: Promise<unknown>[] = [];

    const html = await render({
      query: showing(day),
      waitUntil: (p) => deferred.push(p),
    });

    expect(html).toContain('Pool opening');
    expect(html).not.toContain('Pool opening (moved)');
    expect(deferred).toHaveLength(1);
    await Promise.all(deferred);
    expect(fetchStub).toHaveBeenCalledTimes(1);
    // The API answered: no failure to report.
    expect(error).not.toHaveBeenCalled();
    expect(await env.KV.get('calendar:entries')).toContain(
      'Pool opening (moved)',
    );
  });

  it('leaves a fresh copy alone', async () => {
    configure();
    await seedCache([entryOn(associationDay(2))]);
    const fetchStub = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchStub);
    const deferred: Promise<unknown>[] = [];

    await render({ waitUntil: (p) => deferred.push(p) });

    expect(deferred).toEqual([]);
    expect(fetchStub).not.toHaveBeenCalled();
  });
});

/** A timed Association Calendar entry on `day`, from 23:00 to 00:30 UTC. */
function timedEntryOn(day: string, overrides: Partial<CalendarEntry> = {}) {
  const next = new Date(`${day}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return {
    id: 'boardmeet',
    title: 'Google’s own title',
    start: `${day}T23:00:00Z`,
    end: `${next.toISOString().slice(0, 10)}T00:30:00Z`,
    allDay: false,
    location: 'Clubhouse, upstairs',
    description: 'Dial-in details from Google.',
    meetLink: 'https://meet.google.com/xyz-abcd-efg',
    ...overrides,
  } satisfies CalendarEntry;
}

/** "6:00 PM": how Raleigh's clock reads an instant, worked out apart from the site's helpers. */
function easternClock(instant: string) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(instant));
}

describe('/calendar Calendar Entry links (#739)', () => {
  it('shows a linked meeting once, with its own title and page and Google’s time, place and Meet link', async () => {
    configure();
    const day = associationDay(2);
    const entry = timedEntryOn(day);
    // Checked at a time whose "as of" line reads "9 AM", the record's own
    // time (#836): the assertions below must read the calendar, not that line.
    await seedCache([entry], '2026-12-08T14:09:00.000Z');
    await seedMeeting('m-linked', {
      date: day,
      startTime: '9 AM',
      location: 'The old room',
      title: 'Annual meeting',
      visibility: 'public',
      calendarEntryId: 'boardmeet',
    });

    const html = await render({ query: showing(day) });

    expect(html).toContain('href="/meetings/m-linked"');
    expect(html).toContain('Annual meeting');
    expect(html).toContain(easternClock(entry.start));
    expect(html).toContain('Clubhouse, upstairs');
    expect(html).toContain(
      'aria-label="Join with Google Meet: Annual meeting"',
    );
    expect(html).toContain('href="https://meet.google.com/xyz-abcd-efg"');
    // Shown once: Google's own copy of the pair is not shown beside it.
    expect(html).not.toContain('Google’s own title');
    expect(html).not.toContain('id="entry-boardmeet"');
    // The record's own time and place give way to Google's, in the month and
    // its lists. The "as of" line above them holds a time of its own.
    expect(html).toContain('Dec 8, 9:09 AM');
    const calendar = html.slice(html.indexOf('id="cal"'));
    expect(calendar).toContain('href="/meetings/m-linked"');
    expect(calendar).not.toContain('9 AM');
    expect(calendar).not.toContain('The old room');
  });

  it('shows a linked open election once, at Google’s time', async () => {
    configure();
    const day = associationDay(3);
    const entry = timedEntryOn(day, { id: 'vote1' });
    await seedCache([entry]);
    await seedElection('e-linked', {
      electionDate: day,
      status: 'open',
      visibility: 'public',
      title: 'Board election',
      calendarEntryId: 'vote1',
    });

    const html = await render({ query: showing(day) });

    expect(html).toContain('Board election');
    expect(html).toContain(easternClock(entry.start));
    expect(html).not.toContain('Google’s own title');
    expect(html).not.toContain('id="entry-vote1"');
  });

  it('shows a record from its own date and time when its entry is gone', async () => {
    configure();
    const day = associationDay(2);
    await seedCache([]);
    await seedMeeting('m-orphan', {
      date: day,
      startTime: '9 AM',
      location: 'The old room',
      title: 'Annual meeting',
      visibility: 'public',
      calendarEntryId: 'deleted-in-google',
    });

    const html = await render({ query: showing(day) });

    expect(html).toContain('href="/meetings/m-orphan"');
    expect(html).toContain('9 AM');
    expect(html).toContain('The old room');
  });

  it('shows a linked meeting on the day Google moved its entry to, not its own date', async () => {
    configure();
    const ownDay = associationDay(2);
    const movedTo = associationDay(4);
    await seedCache([timedEntryOn(movedTo)]);
    await seedMeeting('m-moved', {
      date: ownDay,
      title: 'Annual meeting',
      visibility: 'public',
      calendarEntryId: 'boardmeet',
    });

    const on = (html: string) => {
      const from = html.indexOf('class="calendar-month__day-panel"');
      return html.slice(from, html.indexOf('</section>', from));
    };

    expect(on(await render({ query: showing(movedTo) }))).toContain(
      'href="/meetings/m-moved"',
    );
    expect(on(await render({ query: showing(ownDay) }))).toContain(
      'Nothing scheduled that day',
    );
  });

  it('shows a board meeting linked to a public entry to a visitor as the plain entry, and to the board as the meeting', async () => {
    configure();
    const day = associationDay(2);
    await seedCache([timedEntryOn(day)]);
    await seedMeeting('m-board', {
      body: 'board',
      date: day,
      title: 'Board work session',
      visibility: 'board',
      calendarEntryId: 'boardmeet',
    });

    const visitor = await render({ query: showing(day) });
    expect(visitor).toContain('Google’s own title');
    expect(visitor).toMatch(/<details[^>]*id="entry-boardmeet"/);
    expect(visitor).not.toContain('Board work session');
    expect(visitor).not.toContain('/meetings/m-board');

    const board = await render({ caller: 'board', query: showing(day) });
    expect(board).toContain('Board work session');
    expect(board).toContain('href="/meetings/m-board"');
    expect(board).not.toContain('Google’s own title');
  });
});

describe('/calendar month grid without JavaScript', () => {
  it('links each day to its own URL, and pages only within the range', async () => {
    const today = associationDay(0);
    const month = today.slice(0, 7);
    await seedMeeting('m-pub', { date: today, visibility: 'public' });

    const html = await render();

    expect(html).toContain('id="cal"');
    expect(html).toContain(`href="?month=${month}&amp;day=${today}#cal"`);
    // The range starts this month: no link back, one link on.
    expect(html).toMatch(/aria-disabled="true"[^>]*>[^]*?Previous month/);
    expect(html).toMatch(
      /href="\?month=\d{4}-\d{2}#cal"[^>]*aria-label="Next month"/,
    );
  });

  it('falls back to this month for a month outside the range', async () => {
    const thisMonth = associationDay(0).slice(0, 7);

    const html = await render({ query: { month: '1999-01' } });

    expect(html).toContain(`href="?month=${thisMonth}&amp;day=`);
    expect(html).not.toMatch(/href="\?month=1999-01/);
  });
});
