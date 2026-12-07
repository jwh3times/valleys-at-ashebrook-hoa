// #729: every reader shows Published announcements only. Drafts and Scheduled
// posts never appear on a public surface, a board admin's view included, and a
// Scheduled post appears on its Publish Day with no write. Rendered through the
// Astro Container API in the Workers runtime.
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
import HomePage from '../../src/pages/index.astro';
import AnnouncementsPage from '../../src/pages/announcements.astro';
import { GET as contentAnnouncements } from '../../src/pages/api/content/announcements';
import { DEFAULT_SITE_SETTINGS, type Announcement } from '../../src/lib/types';
import { getDb } from '../../src/server/db/client';
import { announcements } from '../../src/server/db/schema';
import { callerContext } from './caller-context';

// 10 p.m. in Raleigh on Sunday 6 December 2026 (03:00 UTC on the 7th): the
// Association Day is still the 6th.
const LATE_ON_THE_SIXTH = Date.parse('2026-12-07T03:00:00Z');
// Midnight in Raleigh: the 7th has begun.
const MIDNIGHT = Date.parse('2026-12-07T05:00:00Z');

const board = callerContext('b', 'board', []);

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: LATE_ON_THE_SIXTH });
  await getDb(env).delete(announcements);
  const post = {
    body: 'Same room, same time.',
    pinned: false,
    visibility: 'board' as const,
    category: 'meetings' as const,
  };
  await getDb(env)
    .insert(announcements)
    .values([
      { ...post, id: 'out', title: 'Already out', publishOn: '2026-12-06' },
      { ...post, id: 'soon', title: 'Out tomorrow', publishOn: '2026-12-07' },
      { id: 'draft', title: 'Still a draft', pinned: true },
      { ...post, id: 'ready', title: 'Finished draft', publishOn: null },
    ]);
});

afterEach(() => {
  vi.useRealTimers();
});

async function container() {
  const c = await AstroContainer.create();
  c.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  return c;
}

async function renderAnnouncements() {
  return (await container()).renderToString(AnnouncementsPage, {
    request: new Request('http://localhost/announcements'),
    locals: { authContext: board } as unknown as App.Locals,
  });
}

async function renderHome() {
  return (await container()).renderToString(HomePage, {
    request: new Request('http://localhost/'),
    locals: {
      site: DEFAULT_SITE_SETTINGS,
      authContext: board,
    } as unknown as App.Locals,
  });
}

async function readContent(): Promise<Announcement[]> {
  const res = await contentAnnouncements({
    request: new Request('http://localhost/api/content/announcements'),
    locals: { authContext: board },
  } as never);
  expect(res.status).toBe(200);
  return res.json();
}

const HIDDEN = ['Out tomorrow', 'Still a draft', 'Finished draft'];

describe.each([
  ['/announcements', renderAnnouncements],
  ['the home page', renderHome],
  ['the content endpoint', async () => JSON.stringify(await readContent())],
])('%s, for a board admin', (_surface, read) => {
  it('shows a published post, and no draft or scheduled post', async () => {
    const text = await read();
    expect(text).toContain('Already out');
    for (const title of HIDDEN) expect(text).not.toContain(title);
  });

  it('shows a scheduled post on its day, with no write', async () => {
    expect(await read()).not.toContain('Out tomorrow');
    vi.setSystemTime(MIDNIGHT);
    expect(await read()).toContain('Out tomorrow');
  });
});

describe('the content endpoint', () => {
  it('gives each post its Publish Day', async () => {
    expect(
      (await readContent()).map(({ id, publishOn }) => ({ id, publishOn })),
    ).toEqual([{ id: 'out', publishOn: '2026-12-06' }]);
  });
});
