import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';

// #732 (spec #715, #702), migration 0052: the database holds the same line the
// admin routes do, so a write that skips the routes (a script, a backfill, a
// future route) still cannot store a padded or misshapen Document Date or an
// over-long Document Description.

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

beforeEach(async () => {
  await env.DATABASE.exec('DELETE FROM documents');
});

let n = 0;

function insert(fields: {
  documentDate?: string | null;
  description?: string | null;
}) {
  n += 1;
  return env.DATABASE.prepare(
    `INSERT INTO documents (id, title, category, visibility, r2_key, filename,
       size_bytes, content_type, description, document_date, uploaded_at, updated_at)
     VALUES (?, 'T', 'Other', 'public', ?, 'f.txt', 1, 'text/plain', ?, ?, 0, 0)`,
  )
    .bind(
      `doc-${n}`,
      `documents/doc-${n}/f.txt`,
      fields.description ?? null,
      fields.documentDate ?? null,
    )
    .run();
}

describe('documents.document_date CHECK (0052)', () => {
  it.each([null, '2023', '2023-03', '2023-12-31', '1999-01-01'])(
    'accepts %j',
    async (documentDate) => {
      await expect(insert({ documentDate })).resolves.toBeDefined();
    },
  );

  it.each([
    '',
    '23',
    '20231',
    '2023-3',
    '2023-00',
    '2023-13',
    '2023-03-00',
    '2023-03-32',
    '2023-00-00',
    '2023-3-14',
    '2023/03/14',
    '2023-03-14T00:00',
    ' 2023',
    'abcd',
  ])('refuses %j', async (documentDate) => {
    await expect(insert({ documentDate })).rejects.toThrow(/CHECK/);
  });
});

describe('documents.description CHECK (0052)', () => {
  it('accepts no description and one of 300 characters', async () => {
    await expect(insert({ description: null })).resolves.toBeDefined();
    await expect(
      insert({ description: 'd'.repeat(300) }),
    ).resolves.toBeDefined();
  });

  it('counts characters, so 300 emoji fit', async () => {
    await expect(
      insert({ description: '🏡'.repeat(300) }),
    ).resolves.toBeDefined();
  });

  it.each([
    ['an empty string', ''],
    ['301 characters', 'd'.repeat(301)],
  ])('refuses %s', async (_label, description) => {
    await expect(insert({ description })).rejects.toThrow(/CHECK/);
  });
});

describe('migration 0052', () => {
  it('adds both columns in place, nullable with no default', async () => {
    const { results } = await env.DATABASE.prepare(
      `SELECT name, "notnull", dflt_value FROM pragma_table_info('documents')
        WHERE name IN ('description', 'document_date') ORDER BY name`,
    ).all();
    expect(results).toEqual([
      { name: 'description', notnull: 0, dflt_value: null },
      { name: 'document_date', notnull: 0, dflt_value: null },
    ]);
    // Additive: no rebuild, so every key into documents (meeting attachments,
    // Drive imports, audit evidence) stays as it was.
    const migration = env.MIGRATIONS!.find((m) => m.name.startsWith('0052'));
    expect(migration).toBeDefined();
    expect(migration!.queries.join('\n')).not.toMatch(/(CREATE|DROP) TABLE/i);
  });
});
