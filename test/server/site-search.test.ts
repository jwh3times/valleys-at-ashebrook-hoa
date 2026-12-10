// #734: Site Search through `GET /api/content/search`, invoked directly in the
// Workers runtime as each caller class. The page's own suite is
// `search-page.test.ts`. Every seeded value is synthetic.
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
import { GET } from '../../src/pages/api/content/search';
import { associationDay } from './fixtures';
import {
  calendarEntry,
  CALLERS,
  clearSearchTables,
  enableTenantAccess,
  resetAssociationCalendar,
  seedAnnouncement,
  seedCalendarEntries,
  seedDocument,
  seedElection,
  seedMeeting,
  seedResolution,
  type Caller,
} from './search-fixtures';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

beforeEach(async () => {
  await clearSearchTables();
  await resetAssociationCalendar();
});

afterEach(() => {
  vi.restoreAllMocks();
});

interface Result {
  kind: string;
  title: string;
  href: string;
  date: string | null;
  chips: string[];
  snippet: string | null;
}

async function search(
  q: string | null,
  caller: Caller = 'visitor',
  headers: Record<string, string> = {},
): Promise<Response> {
  const url = new URL('http://localhost/api/content/search');
  if (q !== null) url.searchParams.set('q', q);
  return GET({
    request: new Request(url, { headers }),
    locals: { authContext: CALLERS[caller] },
  } as unknown as Parameters<typeof GET>[0]);
}

async function results(q: string, caller: Caller = 'visitor') {
  const res = await search(q, caller);
  expect(res.status).toBe(200);
  return ((await res.json()) as { results: Result[] }).results;
}

const titles = async (q: string, caller: Caller = 'visitor') =>
  (await results(q, caller)).map((r) => r.title);

describe('GET /api/content/search', () => {
  it('finds a public document by a word in its title', async () => {
    await seedDocument({ id: 'd1', title: 'Fence height guidelines' });
    await seedDocument({ id: 'd2', title: 'Pool rules' });

    expect(await titles('fence')).toEqual(['Fence height guidelines']);
  });

  it('answers private, no-store', async () => {
    await seedDocument({ id: 'd1', title: 'Fence height guidelines' });
    const res = await search('fence');
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
  });
});

// One record of each kind and state, every title holding "Oak", so one query
// shows what each caller class may find.
async function seedEveryTier() {
  await seedDocument({ id: 'doc-pub', title: 'Oak doc public' });
  await seedDocument({
    id: 'doc-own',
    title: 'Oak doc homeowner',
    visibility: 'homeowner',
  });
  await seedDocument({
    id: 'doc-ten',
    title: 'Oak doc tenant visible',
    visibility: 'homeowner',
    tenantVisible: true,
  });
  await seedDocument({
    id: 'doc-brd',
    title: 'Oak doc board',
    visibility: 'board',
  });

  await seedAnnouncement({ id: 'ann-pub', title: 'Oak news public' });
  await seedAnnouncement({
    id: 'ann-own',
    title: 'Oak news homeowner',
    visibility: 'homeowner',
  });
  await seedAnnouncement({
    id: 'ann-brd',
    title: 'Oak news board',
    visibility: 'board',
  });
  await seedAnnouncement({
    id: 'ann-draft',
    title: 'Oak news draft',
    publishOn: null,
  });
  await seedAnnouncement({
    id: 'ann-later',
    title: 'Oak news scheduled',
    publishOn: '2999-01-01',
  });

  await seedMeeting({ id: 'm-pub', title: 'Oak meeting public' });
  await seedMeeting({
    id: 'm-own',
    title: 'Oak meeting homeowner',
    visibility: 'homeowner',
  });
  await seedMeeting({
    id: 'm-brd',
    title: 'Oak meeting board',
    visibility: 'board',
  });

  await seedResolution({
    id: 'r-pub',
    number: 'R-1',
    title: 'Oak resolution public',
  });
  await seedResolution({
    id: 'r-own',
    number: 'R-2',
    title: 'Oak resolution homeowner',
    visibility: 'homeowner',
  });
  await seedResolution({
    id: 'r-brd',
    number: 'R-3',
    title: 'Oak resolution board',
    visibility: 'board',
  });
  await seedResolution({
    id: 'r-draft',
    number: 'R-4',
    title: 'Oak resolution draft',
    status: 'draft',
    visibility: 'public',
  });

  await seedElection({ id: 'e-pub', title: 'Oak election public' });
  await seedElection({
    id: 'e-own',
    title: 'Oak election homeowner',
    status: 'closed',
    visibility: 'homeowner',
  });
  await seedElection({
    id: 'e-brd',
    title: 'Oak election board',
    visibility: 'board',
  });
  await seedElection({
    id: 'e-draft',
    title: 'Oak election draft',
    status: 'draft',
  });
  await seedElection({
    id: 'e-open',
    title: 'Oak election open',
    status: 'open',
  });
  await seedElection({
    id: 'e-void',
    title: 'Oak election void',
    status: 'void',
  });
}

const PUBLIC_TITLES = [
  'Oak doc public',
  'Oak news public',
  'Oak meeting public',
  'R-1 — Oak resolution public',
  'Oak election public',
];
const HOMEOWNER_TITLES = [
  'Oak doc homeowner',
  'Oak doc tenant visible',
  'Oak news homeowner',
  'Oak meeting homeowner',
  'R-2 — Oak resolution homeowner',
  'Oak election homeowner',
];
const BOARD_TITLES = [
  'Oak doc board',
  'Oak news board',
  'Oak meeting board',
  'R-3 — Oak resolution board',
  'Oak election board',
];

describe('Site Search finds only what each caller may already read', () => {
  const sorted = (xs: string[]) => [...xs].sort();

  it('shows a visitor public records only, and no drafts', async () => {
    await seedEveryTier();
    expect(sorted(await titles('oak', 'visitor'))).toEqual(
      sorted(PUBLIC_TITLES),
    );
  });

  it('shows a signed-in unverified caller what a visitor sees', async () => {
    await seedEveryTier();
    expect(sorted(await titles('oak', 'unverified'))).toEqual(
      sorted(PUBLIC_TITLES),
    );
  });

  it('shows a tenant the Tenant-Visible documents while both gates are on', async () => {
    await seedEveryTier();
    expect(sorted(await titles('oak', 'tenant'))).toEqual(
      sorted(PUBLIC_TITLES),
    );

    await enableTenantAccess();
    expect(sorted(await titles('oak', 'tenant'))).toEqual(
      sorted([...PUBLIC_TITLES, 'Oak doc tenant visible']),
    );
  });

  it('shows a homeowner the homeowner tier, and nothing at the board tier', async () => {
    await seedEveryTier();
    expect(sorted(await titles('oak', 'homeowner'))).toEqual(
      sorted([...PUBLIC_TITLES, ...HOMEOWNER_TITLES]),
    );
  });

  it('shows a board admin every tier but still no draft, scheduled, open or void record', async () => {
    await seedEveryTier();
    expect(sorted(await titles('oak', 'board'))).toEqual(
      sorted([...PUBLIC_TITLES, ...HOMEOWNER_TITLES, ...BOARD_TITLES]),
    );
  });

  it('searches a meeting summary only once its minutes are approved', async () => {
    await seedMeeting({
      id: 'm-held',
      title: 'March meeting',
      summary: 'Discussed the mulberry trees.',
    });
    await seedMeeting({
      id: 'm-approved',
      title: 'April meeting',
      status: 'approved',
      summary: 'Discussed the mulberry trees again.',
    });
    expect(await titles('mulberry')).toEqual(['April meeting']);
  });
});

describe('Site Search query handling', () => {
  it('needs every word to match, in any of a record’s fields', async () => {
    await seedDocument({
      id: 'd1',
      title: 'Fence rules',
      description: 'Heights for backyards.',
    });
    await seedDocument({ id: 'd2', title: 'Fence permit form' });
    expect(await titles('fence backyards')).toEqual(['Fence rules']);
  });

  it('does not let a blank field count as a match', async () => {
    await seedDocument({ id: 'd1', title: 'Fence rules', description: null });
    expect(await titles('fence zebra')).toEqual([]);
  });

  it('treats % and _ as ordinary characters', async () => {
    await seedDocument({ id: 'd1', title: 'Dues are 50% off' });
    await seedDocument({ id: 'd2', title: 'Dues are 500 dollars' });
    await seedDocument({ id: 'd3', title: 'Form a_b' });
    await seedDocument({ id: 'd4', title: 'Form axb' });

    expect(await titles('50%')).toEqual(['Dues are 50% off']);
    expect(await titles('%%')).toEqual([]);
    expect(await titles('a_b')).toEqual(['Form a_b']);
  });

  it('ignores the words past the eighth', async () => {
    await seedDocument({
      id: 'd1',
      title: 'one two three four five six seven eight',
    });
    expect(
      await titles('one two three four five six seven eight zebra'),
    ).toEqual(['one two three four five six seven eight']);
  });

  it('cuts a long word to 40 bytes at a character boundary', async () => {
    const a40 = 'a'.repeat(40);
    await seedDocument({ id: 'd1', title: `Code ${a40}` });
    // Holds only the first 39 of the 40, so a word cut any shorter matches it.
    await seedDocument({ id: 'd3', title: `Code ${'a'.repeat(39)}b` });
    expect(await titles(`${a40}zzzzz`)).toEqual([`Code ${a40}`]);

    const e20 = 'é'.repeat(20); // two bytes each: 40 bytes
    await seedDocument({ id: 'd2', title: `Accent ${e20}` });
    expect(await titles(`${e20}éééé`)).toEqual([`Accent ${e20}`]);
  });

  it('searches a two-character query', async () => {
    await seedDocument({ id: 'd1', title: '5k fun run' });
    expect(await titles('5k')).toEqual(['5k fun run']);
  });

  it('treats a backslash as an ordinary character', async () => {
    await seedDocument({ id: 'd1', title: 'Path a\\b' });
    await seedDocument({ id: 'd2', title: 'Path ab' });
    expect(await titles('a\\b')).toEqual(['Path a\\b']);
  });

  it('answers an empty result, never a 400, for a missing, blank or one-character q', async () => {
    await seedDocument({ id: 'd1', title: 'A' });
    for (const q of [null, '', '   ', 'a', ' a ']) {
      const res = await search(q);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ results: [] });
    }
  });
});

describe('Site Search ranking', () => {
  it('ranks title equal, starts with, word starts with, contains, then other fields', async () => {
    await seedDocument({
      id: 'other',
      title: 'Yard guide',
      description: 'About the fence.',
    });
    await seedDocument({ id: 'contains', title: 'Backfence notes' });
    await seedDocument({ id: 'word', title: 'Old fence policy' });
    await seedDocument({ id: 'starts', title: 'Fence permits' });
    await seedDocument({ id: 'equal', title: 'Fence' });

    expect(await titles('fence')).toEqual([
      'Fence',
      'Fence permits',
      'Old fence policy',
      'Backfence notes',
      'Yard guide',
    ]);
  });

  it('ranks a resolution by its title, not by its number', async () => {
    await seedDocument({ id: 'starts', title: 'Fence permits' });
    await seedResolution({ id: 'res', number: 'R-9', title: 'Fence' });

    expect(await titles('fence')).toEqual(['R-9 — Fence', 'Fence permits']);
  });

  it('breaks a tie newest first, across kinds, with undated documents last', async () => {
    await seedDocument({
      id: 'undated',
      title: 'Pool undated',
      documentDate: null,
    });
    await seedDocument({ id: 'old', title: 'Pool 2019', documentDate: '2019' });
    await seedAnnouncement({
      id: 'news',
      title: 'Pool news',
      publishOn: '2026-05-01',
    });
    await seedMeeting({
      id: 'meet',
      title: 'Pool meeting',
      date: '2025-06-01',
    });

    expect(await titles('pool')).toEqual([
      'Pool news',
      'Pool meeting',
      'Pool 2019',
      'Pool undated',
    ]);
  });
});

describe('Site Search results', () => {
  it('links each kind to where it is shown, with its chips', async () => {
    await seedDocument({
      id: 'doc-1',
      title: 'Maple policy',
      category: 'Policies',
      description: 'How we care for maples.',
      documentDate: '2024-03',
    });
    await seedAnnouncement({
      id: 'ann-1',
      title: 'Maple news',
      category: 'forms',
      publishOn: '2026-01-02',
    });
    await seedMeeting({
      id: 'meet-1',
      title: 'Maple meeting',
      date: '2026-02-03',
    });
    await seedResolution({
      id: 'res-1',
      number: 'R 7',
      title: 'Maple resolution',
      effectiveDate: '2026-03-04',
    });
    await seedResolution({
      id: 'res-2',
      number: 'R-8',
      title: 'Maple rule replaced',
      status: 'superseded',
      effectiveDate: '2020-01-01',
    });
    await seedResolution({
      id: 'res-3',
      number: 'R-9',
      title: 'Maple rule withdrawn',
      status: 'repealed',
      effectiveDate: '2019-01-01',
    });
    await seedElection({
      id: 'el-1',
      title: 'Maple election',
      date: '2026-04-05',
    });

    const byTitle = Object.fromEntries(
      (await results('maple')).map((r) => [r.title, r]),
    );
    expect(byTitle['Maple policy']).toEqual({
      kind: 'document',
      title: 'Maple policy',
      href: '/documents?doc=doc-1#row-doc-1',
      date: '2024-03',
      chips: ['Policy'],
      snippet: 'How we care for maples.',
    });
    expect(byTitle['Maple news']).toMatchObject({
      kind: 'announcement',
      href: '/announcements#a-ann-1',
      date: '2026-01-02',
      chips: ['Announcement', 'Forms'],
      snippet: null,
    });
    expect(byTitle['Maple meeting']).toMatchObject({
      kind: 'meeting',
      href: '/meetings/meet-1',
      chips: ['Meeting'],
    });
    expect(byTitle['R 7 — Maple resolution']).toMatchObject({
      kind: 'resolution',
      href: '/resolutions#r-R-7',
      chips: ['Resolution'],
    });
    expect(byTitle['R-8 — Maple rule replaced']).toMatchObject({
      href: '/resolutions?status=all#r-R-8',
      chips: ['Resolution · superseded'],
    });
    expect(byTitle['R-9 — Maple rule withdrawn']).toMatchObject({
      href: '/resolutions?status=all#r-R-9',
      chips: ['Resolution · repealed'],
    });
    expect(byTitle['Maple election']).toMatchObject({
      kind: 'election',
      href: '/elections#e-el-1',
      chips: ['Election'],
    });
  });
});

describe('Site Search Association Calendar entries (#740)', () => {
  it('finds an entry by its title and links to its month and anchor', async () => {
    const day = associationDay(3);
    await seedCalendarEntries([
      calendarEntry('pool1', 'Pool opening', day),
      calendarEntry('yard1', 'Yard sale', day),
    ]);

    expect(await results('pool')).toEqual([
      {
        kind: 'calendar-entry',
        title: 'Pool opening',
        href: `/calendar?month=${day.slice(0, 7)}&day=${day}#entry-pool1`,
        date: day,
        chips: ['Event'],
        snippet: null,
      },
    ]);
  });

  it('matches an entry on its title only, every word', async () => {
    await seedCalendarEntries([
      calendarEntry('pool1', 'Pool opening', associationDay(3), {
        description: 'Bring towels.',
        location: 'Clubhouse pool',
      }),
    ]);

    expect(await titles('towels')).toEqual([]);
    expect(await titles('clubhouse')).toEqual([]);
    expect(await titles('pool closing')).toEqual([]);
    expect(await titles('OPENING pool')).toEqual(['Pool opening']);
  });

  it('shows every caller class the same public entries', async () => {
    await seedCalendarEntries([
      calendarEntry('pool1', 'Pool opening', associationDay(3)),
    ]);

    for (const caller of Object.keys(CALLERS) as Caller[])
      expect(await titles('pool', caller)).toEqual(['Pool opening']);
  });

  it('has no Event kind, and no error, with no calendar configured', async () => {
    // A copy left in KV is not read while no calendar ID is set.
    await env.KV.put(
      'calendar:entries',
      JSON.stringify({
        entries: [calendarEntry('pool1', 'Pool opening', associationDay(3))],
      }),
    );
    await seedDocument({ id: 'd1', title: 'Pool rules' });

    const found = await results('pool');
    expect(found.map((r) => r.kind)).toEqual(['document']);
  });

  it('still answers, without entries, when the cached copy cannot be read', async () => {
    await seedCalendarEntries([
      calendarEntry('pool1', 'Pool opening', associationDay(3)),
    ]);
    await seedDocument({ id: 'd1', title: 'Pool rules' });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(env.KV, 'get').mockRejectedValue(new Error('KV down'));

    expect(await titles('pool')).toEqual(['Pool rules']);
  });

  it('leaves out an entry outside the Community Calendar’s range', async () => {
    // The last day of last month: the range starts on the first of this one.
    const before = new Date(`${associationDay(0).slice(0, 7)}-01T00:00:00Z`);
    before.setUTCDate(0);
    await seedCalendarEntries([
      calendarEntry('old1', 'Pool closing', before.toISOString().slice(0, 10)),
    ]);

    expect(await titles('pool')).toEqual([]);
  });

  it('lists a linked pair once, as the record', async () => {
    const day = associationDay(3);
    await seedCalendarEntries([
      calendarEntry('boardmeet', 'Oak board meeting (Google)', day),
    ]);
    await seedMeeting({
      id: 'm-linked',
      title: 'Oak board meeting',
      date: day,
      visibility: 'public',
      calendarEntryId: 'boardmeet',
    });

    expect(await results('oak')).toEqual([
      expect.objectContaining({ kind: 'meeting', title: 'Oak board meeting' }),
    ]);
  });

  it('lists a board meeting’s public entry to a visitor, and the meeting to the board', async () => {
    const day = associationDay(3);
    await seedCalendarEntries([calendarEntry('boardmeet', 'Oak session', day)]);
    await seedMeeting({
      id: 'm-board',
      title: 'Oak work session',
      date: day,
      visibility: 'board',
      calendarEntryId: 'boardmeet',
    });

    expect(await titles('oak')).toEqual(['Oak session']);
    expect(await titles('oak', 'board')).toEqual(['Oak work session']);
  });

  it('ranks an entry among the other kinds by the same rule', async () => {
    await seedCalendarEntries([
      calendarEntry('equal', 'Fence', associationDay(3)),
      calendarEntry('contains', 'Backfence social', associationDay(4)),
    ]);
    // Dated after every entry, so only the rank can put the equal title first.
    await seedDocument({
      id: 'starts',
      title: 'Fence permits',
      documentDate: '2999',
    });
    await seedDocument({ id: 'word', title: 'Old fence policy' });
    // Dated after every entry, so only the rank can put it last.
    await seedDocument({
      id: 'other',
      title: 'Yard guide',
      description: 'About the fence.',
      documentDate: '2999',
    });

    expect(await titles('fence')).toEqual([
      'Fence',
      'Fence permits',
      'Old fence policy',
      'Backfence social',
      'Yard guide',
    ]);
  });

  it('breaks a tie with the other kinds newest first', async () => {
    const day = associationDay(3);
    await seedCalendarEntries([calendarEntry('e1', 'Pool party', day)]);
    await seedAnnouncement({
      id: 'news',
      title: 'Pool news',
      publishOn: '2026-01-05',
    });
    await seedMeeting({
      id: 'later',
      title: 'Pool meeting',
      date: '2999-01-01',
    });

    expect(await titles('pool')).toEqual([
      'Pool meeting',
      'Pool party',
      'Pool news',
    ]);
  });
});

describe('Site Search rate limit', () => {
  const mutableEnv = env as unknown as Record<string, unknown>;
  const real = mutableEnv.SEARCH_RATE_LIMITER;
  afterEach(() => {
    mutableEnv.SEARCH_RATE_LIMITER = real;
  });

  it('answers 429 with Retry-After over the limit, keyed on the client IP', async () => {
    const keys: string[] = [];
    mutableEnv.SEARCH_RATE_LIMITER = {
      limit: async ({ key }: { key: string }) => {
        keys.push(key);
        return { success: false };
      },
    };
    await seedDocument({ id: 'd1', title: 'Fence rules' });

    const res = await search('fence', 'visitor', {
      'CF-Connecting-IP': '192.0.2.10',
    });
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('60');
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(((await res.json()) as { results: Result[] }).results).toEqual([]);
    expect(keys).toEqual(['192.0.2.10']);
  });

  it('refuses when the limiter cannot answer', async () => {
    mutableEnv.SEARCH_RATE_LIMITER = {
      limit: async () => {
        throw new Error('limiter down');
      },
    };
    expect((await search('fence')).status).toBe(429);
  });
});
