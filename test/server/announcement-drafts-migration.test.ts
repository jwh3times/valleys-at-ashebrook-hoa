// #729: an Announcement is a Draft, Scheduled or Published, derived from one
// nullable Publish Day (`publish_on`) that replaces the hand-typed `date`.
// Migration 0048 rebuilds the table: existing rows keep their date as their
// Publish Day, a draft may leave its body, tier and category blank, and a
// CHECK holds every non-draft to the full set of fields.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll } from 'vitest';

// Names carry their .sql extension, so compare by prefix. The test stops at
// 0048 as shipped: 0049 (#795) later drops the `date` column it still reads.
const MIGRATION = '0048_';
const NEXT = '0049_';

beforeAll(async () => {
  const all = env.MIGRATIONS!;
  // Rows written before the migration, as production holds them.
  await applyD1Migrations(
    env.DATABASE,
    all.filter((m) => m.name < MIGRATION),
  );
  await env.DATABASE.prepare(
    `INSERT INTO announcements (id, title, body, date, pinned, visibility, category)
     VALUES ('before', 'Pool opens Saturday', 'Bring a towel.', '2026-05-20', 1, 'homeowner', 'community')`,
  ).run();
  await applyD1Migrations(
    env.DATABASE,
    all.filter((m) => m.name < NEXT),
  );
});

type Row = {
  title: string;
  body: string | null;
  publish_on: string | null;
  pinned: number;
  visibility: string | null;
  category: string | null;
};

async function rowOf(id: string) {
  return env.DATABASE.prepare(
    `SELECT title, body, publish_on, pinned, visibility, category
     FROM announcements WHERE id = ?`,
  )
    .bind(id)
    .first<Row>();
}

function insert(id: string, columns: Record<string, string | number | null>) {
  const names = Object.keys(columns);
  return env.DATABASE.prepare(
    `INSERT INTO announcements (id, ${names.join(', ')})
     VALUES (?, ${names.map(() => '?').join(', ')})`,
  )
    .bind(id, ...Object.values(columns))
    .run();
}

const complete = {
  title: 'Board meeting moves to Thursday',
  body: 'Same room, same time.',
  visibility: 'public',
  category: 'meetings',
};

describe('migration 0048', () => {
  it('keeps every announcement written before it, published on its date', async () => {
    expect(await rowOf('before')).toEqual({
      title: 'Pool opens Saturday',
      body: 'Bring a towel.',
      publish_on: '2026-05-20',
      pinned: 1,
      visibility: 'homeowner',
      category: 'community',
    });
  });

  // Safe to apply before the deploy: the Worker before #729 reads and writes
  // `date`, so it must keep working once this is applied.
  it('still answers the read and the write of the Worker before it', async () => {
    const { results } = await env.DATABASE.prepare(
      `SELECT id, title, body, date, pinned, visibility, category
       FROM announcements WHERE id = 'before' ORDER BY pinned DESC, date DESC`,
    ).all();
    expect(results).toHaveLength(1);
    await insert('old-worker', {
      title: 'Posted by the old Worker',
      body: 'b',
      date: '2026-06-02',
      pinned: 0,
      visibility: 'public',
      category: 'general',
    });
    // With no Publish Day it waits as a draft rather than going out unseen.
    expect((await rowOf('old-worker'))?.publish_on).toBeNull();
  });

  it('accepts a draft with only a title, and leaves its tier blank', async () => {
    await insert('title-only', { title: 'Spring yard sale' });
    expect(await rowOf('title-only')).toEqual({
      title: 'Spring yard sale',
      body: null,
      publish_on: null,
      pinned: 0,
      visibility: null,
      category: null,
    });
  });

  it.each(['body', 'visibility', 'category'] as const)(
    'refuses a published announcement with no %s',
    async (field) => {
      const { [field]: _gap, ...rest } = complete;
      await expect(
        insert(`gap-${field}`, { ...rest, publish_on: '2026-06-01' }),
      ).rejects.toThrow(
        /CHECK constraint failed: announcements_complete_unless_draft/,
      );
    },
  );

  it('accepts a published announcement with every field', async () => {
    await insert('complete', { ...complete, publish_on: '2026-06-01' });
    expect((await rowOf('complete'))?.publish_on).toBe('2026-06-01');
  });

  it('refuses a Publish Day that is not a day', async () => {
    await expect(
      insert('not-a-day', { ...complete, publish_on: 'soon' }),
    ).rejects.toThrow(
      /CHECK constraint failed: announcements_publish_on_shape/,
    );
  });

  it('still refuses a category outside the list', async () => {
    await expect(
      insert('bad-category', { title: 'Draft', category: 'events' }),
    ).rejects.toThrow(/CHECK constraint failed: announcements_category_check/);
  });

  it('indexes the reader predicate by tier and Publish Day', async () => {
    const { results } = await env.DATABASE.prepare(
      `SELECT name FROM pragma_index_info('announcements_visibility_publish_on_idx')`,
    ).all<{ name: string }>();
    expect(results.map((c) => c.name)).toEqual(['visibility', 'publish_on']);
  });
});
