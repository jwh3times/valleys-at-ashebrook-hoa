// #795: migration 0049 drops `announcements.date`, which 0048 kept nullable and
// unread so it could be applied before the #729 Worker deployed. Nothing else
// about the table may change.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll } from 'vitest';

// Names carry their .sql extension, so compare by prefix. Stop after 0049, so a
// later migration on this table cannot change what this one is tested against.
const BEFORE = '0049_';
const NEXT = '0050_';

type Column = {
  name: string;
  type: string;
  notnull: number;
  dflt_value: string | null;
  pk: number;
};

let columnsBefore: Column[];
let definitionBefore: string;

async function columns() {
  const { results } = await env.DATABASE.prepare(
    `SELECT name, type, "notnull", dflt_value, pk FROM pragma_table_info('announcements')`,
  ).all<Column>();
  return results;
}

// The table's stored CREATE TABLE, whitespace collapsed.
async function definition() {
  const row = await env.DATABASE.prepare(
    `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'announcements'`,
  ).first<{ sql: string }>();
  return row!.sql.replace(/\s+/g, ' ');
}

beforeAll(async () => {
  const all = env.MIGRATIONS!;
  await applyD1Migrations(
    env.DATABASE,
    all.filter((m) => m.name < BEFORE),
  );
  // Rows as production holds them under 0048: one published, one draft.
  await env.DATABASE.batch([
    env.DATABASE.prepare(
      `INSERT INTO announcements (id, title, body, date, publish_on, pinned, visibility, category)
       VALUES ('published', 'Pool opens Saturday', 'Bring a towel.', '2026-05-20', '2026-05-20', 1, 'homeowner', 'community')`,
    ),
    env.DATABASE.prepare(
      `INSERT INTO announcements (id, title) VALUES ('draft', 'Holiday party')`,
    ),
  ]);
  columnsBefore = await columns();
  definitionBefore = await definition();
  await applyD1Migrations(
    env.DATABASE,
    all.filter((m) => m.name < NEXT),
  );
});

describe('migration 0049', () => {
  it('drops the date column', async () => {
    expect((await columns()).map((c) => c.name)).not.toContain('date');
  });

  it('keeps every other column exactly as 0048 left it', async () => {
    expect(columnsBefore.map((c) => c.name)).toContain('date');
    expect(await columns()).toEqual(
      columnsBefore.filter((c) => c.name !== 'date'),
    );
  });

  // Every CHECK's body as well as its name: the definition is 0048's with only
  // the `date` column taken out.
  it('keeps the rest of the table definition word for word', async () => {
    const dateColumn = ' `date` text,';
    expect(definitionBefore).toContain(dateColumn);
    expect(await definition()).toBe(definitionBefore.replace(dateColumn, ''));
  });

  it('keeps every row and its values', async () => {
    const { results } = await env.DATABASE.prepare(
      `SELECT id, title, body, publish_on, pinned, visibility, category
       FROM announcements ORDER BY id`,
    ).all();
    expect(results).toEqual([
      {
        id: 'draft',
        title: 'Holiday party',
        body: null,
        publish_on: null,
        pinned: 0,
        visibility: null,
        category: null,
      },
      {
        id: 'published',
        title: 'Pool opens Saturday',
        body: 'Bring a towel.',
        publish_on: '2026-05-20',
        pinned: 1,
        visibility: 'homeowner',
        category: 'community',
      },
    ]);
  });

  it('still refuses a published announcement with no message', async () => {
    await expect(
      env.DATABASE.prepare(
        `INSERT INTO announcements (id, title, publish_on, visibility, category)
         VALUES ('incomplete', 'No message', '2026-06-01', 'public', 'general')`,
      ).run(),
    ).rejects.toThrow(/announcements_complete_unless_draft/);
  });

  it('still refuses a Publish Day that is not a day', async () => {
    await expect(
      env.DATABASE.prepare(
        `INSERT INTO announcements (id, title, body, publish_on, visibility, category)
         VALUES ('bad-day', 'Bad day', 'Text.', 'next week', 'public', 'general')`,
      ).run(),
    ).rejects.toThrow(/announcements_publish_on_shape/);
  });

  it('still refuses a category outside the list', async () => {
    await expect(
      env.DATABASE.prepare(
        `INSERT INTO announcements (id, title, category)
         VALUES ('bad-category', 'Bad category', 'homeowners')`,
      ).run(),
    ).rejects.toThrow(/announcements_category_check/);
  });

  it('keeps the visibility and Publish Day index', async () => {
    const { results } = await env.DATABASE.prepare(
      `SELECT name FROM pragma_index_info('announcements_visibility_publish_on_idx')`,
    ).all<{ name: string }>();
    expect(results.map((c) => c.name)).toEqual(['visibility', 'publish_on']);
  });
});
