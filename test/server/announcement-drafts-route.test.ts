// #729: the admin announcements route's explicit actions. A draft needs only a
// title; Publish now sets today's Association Day on the server; Schedule takes
// a later day; Back to draft and Unpublish clear the Publish Day. Each action is
// offered only in the states spec #715's editor table lists, and GET returns
// every post with its derived state.
import { env, applyD1Migrations } from 'cloudflare:test';
import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterEach,
  vi,
} from 'vitest';

vi.mock('../../src/server/authz/context', async (importActual) => ({
  ...(await importActual<typeof import('../../src/server/authz/context')>()),
  getAuthContext: async () => callerContext('b', 'board', []),
}));

import { GET, POST, PATCH } from '../../src/pages/api/admin/announcements';
import { getDb } from '../../src/server/db/client';
import { announcements } from '../../src/server/db/schema';
import { cutoverSettings } from '../../src/server/db/cutover-schema';
import type { AdminAnnouncement } from '../../src/lib/types';
import { callerContext } from './caller-context';

// 10 a.m. in Raleigh on Sunday 6 December 2026: the Association Day is the 6th.
const TODAY = '2026-12-06';
const NOW = Date.parse('2026-12-06T15:00:00Z');

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  await getDb(env).delete(announcements);
  await getDb(env).delete(cutoverSettings);
});

afterEach(() => {
  vi.useRealTimers();
});

function send(method: 'POST' | 'PATCH', body: unknown) {
  const handler = method === 'POST' ? POST : PATCH;
  return handler({
    request: new Request('http://localhost/api/admin/announcements', {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  } as never);
}

async function list(): Promise<AdminAnnouncement[]> {
  const res = await GET({
    request: new Request('http://localhost/api/admin/announcements'),
  } as never);
  expect(res.status).toBe(200);
  return res.json();
}

async function byTitle(title: string) {
  return (await list()).find((a) => a.title === title);
}

/** A post of the test's own, straight into the table, in any state. */
async function seed(id: string, publishOn: string | null) {
  await env.DATABASE.prepare(
    `INSERT INTO announcements (id, title, body, publish_on, pinned, visibility, category)
     VALUES (?, ?, 'Same room, same time.', ?, 0, 'public', 'meetings')`,
  )
    .bind(id, `Post ${id}`, publishOn)
    .run();
}

async function stateOf(id: string) {
  const post = (await list()).find((a) => a.id === id);
  return post && { state: post.state, publishOn: post.publishOn };
}

const complete = {
  title: 'Board meeting moves to Thursday',
  body: 'Same room, same time.',
  pinned: false,
  visibility: 'homeowner',
  category: 'meetings',
};

describe('a new post', () => {
  it('saves as a draft with only a title', async () => {
    const res = await send('POST', { action: 'save', title: 'Yard sale' });
    expect(res.status).toBe(201);
    expect(await byTitle('Yard sale')).toMatchObject({
      state: 'draft',
      publishOn: null,
      body: null,
      visibility: null,
      category: null,
    });
  });

  it('keeps a blank tier blank on a draft, never public', async () => {
    const res = await send('POST', {
      action: 'save',
      title: 'Blank fields',
      body: '',
      visibility: '',
      category: '',
    });
    expect(res.status).toBe(201);
    expect(await byTitle('Blank fields')).toMatchObject({
      body: null,
      visibility: null,
      category: null,
    });
  });

  it("publishes now on today's Association Day, whatever day the client sends", async () => {
    const res = await send('POST', {
      ...complete,
      action: 'publish',
      publishOn: '2020-01-01',
    });
    expect(res.status).toBe(201);
    expect(await byTitle(complete.title)).toMatchObject({
      state: 'published',
      publishOn: TODAY,
      visibility: 'homeowner',
    });
  });

  it('schedules for a later day', async () => {
    const res = await send('POST', {
      ...complete,
      action: 'schedule',
      publishOn: '2026-12-10',
    });
    expect(res.status).toBe(201);
    expect(await byTitle(complete.title)).toMatchObject({
      state: 'scheduled',
      publishOn: '2026-12-10',
    });
  });

  it.each(['body', 'visibility', 'category'] as const)(
    'refuses to publish or schedule with no %s',
    async (field) => {
      for (const action of ['publish', 'schedule']) {
        const res = await send('POST', {
          ...complete,
          [field]: '',
          title: `${action} with no ${field}`,
          action,
          publishOn: '2026-12-10',
        });
        expect({ action, status: res.status }).toEqual({ action, status: 400 });
      }
      expect(await list()).toEqual([]);
    },
  );

  it.each([
    ['today', TODAY],
    ['yesterday', '2026-12-05'],
    ['no day', undefined],
    ['a day that does not exist', '2026-02-31'],
  ])('refuses to schedule for %s', async (_label, publishOn) => {
    const res = await send('POST', {
      ...complete,
      action: 'schedule',
      publishOn,
    });
    expect(res.status).toBe(400);
    expect(await list()).toEqual([]);
  });

  it.each([
    ['no title', { action: 'save', title: ' ' }],
    ['no action', { ...complete }],
    [
      'an action a new post has no use for',
      { ...complete, action: 'unpublish' },
    ],
    [
      'an unknown category',
      { ...complete, action: 'save', category: 'events' },
    ],
  ])('refuses a post with %s', async (_label, body) => {
    const res = await send('POST', body);
    expect(res.status).toBe(400);
    expect(await list()).toEqual([]);
  });
});

describe('an existing post', () => {
  it('saves a draft with gaps and stays a draft', async () => {
    await seed('d', null);
    const res = await send('PATCH', {
      id: 'd',
      action: 'save',
      title: 'Retitled',
      body: '',
      visibility: '',
      category: '',
    });
    expect(res.status).toBe(204);
    expect(await byTitle('Retitled')).toMatchObject({
      state: 'draft',
      body: null,
      visibility: null,
      category: null,
    });
  });

  it('keeps its Publish Day when a published post is saved', async () => {
    await seed('p', '2026-11-01');
    const res = await send('PATCH', {
      id: 'p',
      action: 'save',
      title: 'Edited',
    });
    expect(res.status).toBe(204);
    expect(await byTitle('Edited')).toMatchObject({
      state: 'published',
      publishOn: '2026-11-01',
    });
  });

  it('refuses to save a published post with a gap', async () => {
    await seed('gap', '2026-11-01');
    const res = await send('PATCH', { id: 'gap', action: 'save', body: '' });
    expect(res.status).toBe(400);
    expect((await byTitle('Post gap'))?.body).toBe('Same room, same time.');
  });

  it('unpublishes a post published today', async () => {
    await seed('today', TODAY);
    const res = await send('PATCH', { id: 'today', action: 'unpublish' });
    expect(res.status).toBe(204);
    expect(await stateOf('today')).toEqual({ state: 'draft', publishOn: null });
  });

  it('sets a new Publish Day when it is unpublished and published again', async () => {
    await seed('again', '2026-11-01');
    expect(
      (await send('PATCH', { id: 'again', action: 'unpublish' })).status,
    ).toBe(204);
    expect(await stateOf('again')).toEqual({ state: 'draft', publishOn: null });
    expect(
      (await send('PATCH', { id: 'again', action: 'publish' })).status,
    ).toBe(204);
    expect(await stateOf('again')).toEqual({
      state: 'published',
      publishOn: TODAY,
    });
  });

  it('publishes a scheduled post now, or moves it back to draft', async () => {
    await seed('now', '2026-12-20');
    await seed('back', '2026-12-20');
    expect((await send('PATCH', { id: 'now', action: 'publish' })).status).toBe(
      204,
    );
    expect((await send('PATCH', { id: 'back', action: 'draft' })).status).toBe(
      204,
    );
    expect(await stateOf('now')).toEqual({
      state: 'published',
      publishOn: TODAY,
    });
    expect(await stateOf('back')).toEqual({ state: 'draft', publishOn: null });
  });

  it('schedules a draft, saving its edits with it', async () => {
    await seed('later', null);
    const res = await send('PATCH', {
      id: 'later',
      action: 'schedule',
      publishOn: '2026-12-24',
      title: 'Carols on the green',
    });
    expect(res.status).toBe(204);
    expect(await byTitle('Carols on the green')).toMatchObject({
      state: 'scheduled',
      publishOn: '2026-12-24',
    });
  });

  it('refuses to publish a draft that still has a gap', async () => {
    await env.DATABASE.prepare(
      `INSERT INTO announcements (id, title) VALUES ('bare', 'Only a title')`,
    ).run();
    const res = await send('PATCH', { id: 'bare', action: 'publish' });
    expect(res.status).toBe(400);
    expect(await stateOf('bare')).toEqual({ state: 'draft', publishOn: null });
  });

  it.each([
    ['Unpublish', 'draft', 'unpublish', null],
    ['Back to draft', 'draft', 'draft', null],
    ['Unpublish', 'scheduled', 'unpublish', '2026-12-20'],
    ['Schedule', 'scheduled', 'schedule', '2026-12-20'],
    ['Publish now', 'published', 'publish', '2026-11-01'],
    ['Schedule', 'published', 'schedule', '2026-11-01'],
    ['Back to draft', 'published', 'draft', '2026-11-01'],
    // Published today is Published, not Scheduled.
    ['Publish now', 'published', 'publish', TODAY],
    ['Back to draft', 'published', 'draft', TODAY],
  ])(
    'refuses %s on a %s post (%s, Publish Day %s) with 409 and changes nothing',
    async (_label, state, action, publishOn) => {
      await seed('wrong', publishOn);
      const res = await send('PATCH', {
        id: 'wrong',
        action,
        title: 'Changed',
        publishOn: '2026-12-30',
      });
      expect(res.status).toBe(409);
      expect(await stateOf('wrong')).toEqual({ state, publishOn });
      expect(await byTitle('Changed')).toBeUndefined();
    },
  );

  it('answers 404 for a post that does not exist', async () => {
    const res = await send('PATCH', { id: 'gone', action: 'save', title: 'X' });
    expect(res.status).toBe(404);
  });
});

describe('the admin list', () => {
  it('returns every post with its derived state', async () => {
    await seed('draft', null);
    await seed('scheduled', '2026-12-07');
    await seed('published', TODAY);
    const states = Object.fromEntries(
      (await list()).map((a) => [a.id, a.state]),
    );
    expect(states).toEqual({
      draft: 'draft',
      scheduled: 'scheduled',
      published: 'published',
    });
  });

  it('shows a scheduled post as published on its day, with no write', async () => {
    await seed('tomorrow', '2026-12-07');
    expect((await stateOf('tomorrow'))?.state).toBe('scheduled');
    vi.setSystemTime(Date.parse('2026-12-07T05:00:00Z')); // midnight in Raleigh
    expect((await stateOf('tomorrow'))?.state).toBe('published');
  });
});

describe('a frozen site', () => {
  it('refuses every action, so nothing publishes during a freeze', async () => {
    await seed('held', null);
    await getDb(env)
      .insert(cutoverSettings)
      .values({ key: 'write_freeze', value: 'on', updatedAt: new Date() });
    const created = await send('POST', { ...complete, action: 'publish' });
    const published = await send('PATCH', { id: 'held', action: 'publish' });
    expect([created.status, published.status]).toEqual([503, 503]);
    await getDb(env).delete(cutoverSettings);
    expect((await list()).map((a) => a.state)).toEqual(['draft']);
  });
});
