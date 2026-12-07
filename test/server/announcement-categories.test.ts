// #728: every announcement has one Announcement Category. The migration files
// existing rows under General and bounds the column with a CHECK; the admin
// route refuses a missing or unknown category.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, vi } from 'vitest';

vi.mock('../../src/server/authz/context', async (importActual) => ({
  ...(await importActual<typeof import('../../src/server/authz/context')>()),
  getAuthContext: async () => callerContext('b', 'board', []),
}));

import { POST, PATCH } from '../../src/pages/api/admin/announcements';
import { getDb } from '../../src/server/db/client';
import { announcements } from '../../src/server/db/schema';
import { eq } from 'drizzle-orm';
import { ANNOUNCEMENT_CATEGORIES } from '../../src/lib/types';
import { callerContext } from './caller-context';

// Migration names carry their .sql extension, so compare by number: every
// migration before 0047, as production held them when it was written.
const BEFORE = '0047_';

beforeAll(async () => {
  const all = env.MIGRATIONS!;
  // A row written before the migration, as production holds today.
  await applyD1Migrations(
    env.DATABASE,
    all.filter((m) => m.name < BEFORE),
  );
  await env.DATABASE.prepare(
    `INSERT INTO announcements (id, title, body, date, pinned, visibility)
     VALUES ('before', 'Written before categories', 'b', '2026-01-01', 0, 'public')`,
  ).run();
  await applyD1Migrations(env.DATABASE, all);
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

const valid = {
  action: 'publish',
  title: 'Board meeting moves to Thursday',
  body: 'Same room, same time.',
  visibility: 'public',
  category: 'meetings',
};

/** A row of the test's own, so no test depends on another's edits. */
async function insertRow(id: string) {
  await env.DATABASE.prepare(
    `INSERT INTO announcements (id, title, body, publish_on, pinned, visibility, category)
     VALUES (?, ?, 'b', '2026-01-02', 0, 'public', 'general')`,
  )
    .bind(id, `Row ${id}`)
    .run();
}

async function categoryOfId(id: string) {
  const [row] = await getDb(env)
    .select({ category: announcements.category })
    .from(announcements)
    .where(eq(announcements.id, id));
  return row?.category;
}

async function categoryOf(title: string) {
  const [row] = await getDb(env)
    .select({ category: announcements.category })
    .from(announcements)
    .where(eq(announcements.title, title));
  return row?.category;
}

describe('the migration', () => {
  it('files every announcement written before it under General', async () => {
    expect(await categoryOf('Written before categories')).toBe('general');
  });

  it('refuses a category outside the list', async () => {
    await insertRow('checked');
    await expect(
      env.DATABASE.prepare(
        `UPDATE announcements SET category = 'events' WHERE id = 'checked'`,
      ).run(),
    ).rejects.toThrow(/CHECK constraint failed/);
  });

  it('accepts every category the code lists, which run in tab order', async () => {
    expect(ANNOUNCEMENT_CATEGORIES.map((c) => [c.key, c.label])).toEqual([
      ['meetings', 'Meetings'],
      ['forms', 'Forms'],
      ['community', 'Community'],
      ['general', 'General'],
    ]);
    await insertRow('each');
    for (const { key } of ANNOUNCEMENT_CATEGORIES) {
      await env.DATABASE.prepare(
        `UPDATE announcements SET category = ? WHERE id = 'each'`,
      )
        .bind(key)
        .run();
      expect(await categoryOfId('each')).toBe(key);
    }
  });
});

describe('the admin route', () => {
  it('stores the category an announcement is posted under', async () => {
    const res = await send('POST', valid);
    expect(res.status).toBe(201);
    expect(await categoryOf(valid.title)).toBe('meetings');
  });

  it('refuses to post an announcement with no category', async () => {
    const { category: _omitted, ...noCategory } = valid;
    const res = await send('POST', { ...noCategory, title: 'No category' });
    expect(res.status).toBe(400);
    expect(await categoryOf('No category')).toBeUndefined();
  });

  it('refuses an unknown category on a post or an edit', async () => {
    const posted = await send('POST', {
      ...valid,
      title: 'Unknown category',
      category: 'events',
    });
    expect(posted.status).toBe(400);
    expect(await categoryOf('Unknown category')).toBeUndefined();

    await insertRow('unknown-edit');
    const edited = await send('PATCH', {
      id: 'unknown-edit',
      action: 'save',
      category: 'Meetings',
    });
    expect(edited.status).toBe(400);
    expect(await categoryOfId('unknown-edit')).toBe('general');
  });

  it('moves an announcement to another category on an edit', async () => {
    await insertRow('moved');
    const res = await send('PATCH', {
      id: 'moved',
      action: 'save',
      category: 'community',
    });
    expect(res.status).toBe(204);
    expect(await categoryOfId('moved')).toBe('community');
  });
});
