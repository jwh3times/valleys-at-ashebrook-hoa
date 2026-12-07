// #731: migration 0051 creates `meeting_documents` and turns every existing
// `meetings.document_id` into that meeting's Minutes attachment. The column
// stays, unread by the #731 Worker, so the Worker before it keeps working once
// 0051 is applied; a later migration drops it.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll } from 'vitest';

// Names carry their .sql extension, so compare by prefix. The test stops at
// 0051 as shipped: a later migration drops `meetings.document_id`, which the
// rows below are written through.
const MIGRATION = '0051_';
const NEXT = '0052_';

const NOW = 1_790_000_000;

function insertDocument(id: string) {
  return env.DATABASE.prepare(
    `INSERT INTO documents (id, title, category, visibility, r2_key, filename, size_bytes, content_type, uploaded_at, updated_at)
     VALUES (?, ?, 'Minutes', 'public', ?, 'file.pdf', 10, 'application/pdf', ?, ?)`,
  )
    .bind(id, `Document ${id}`, `documents/${id}/file.pdf`, NOW, NOW)
    .run();
}

function insertMeeting(id: string, documentId: string | null) {
  return env.DATABASE.prepare(
    `INSERT INTO meetings (id, body, kind, date, title, document_id, created_by, created_at, updated_at)
     VALUES (?, 'board', 'regular', '2026-05-12', ?, ?, 'u1', ?, ?)`,
  )
    .bind(id, `Meeting ${id}`, documentId, NOW, NOW)
    .run();
}

beforeAll(async () => {
  const all = env.MIGRATIONS!;
  // Rows written before the migration, as the Worker before #731 wrote them.
  await applyD1Migrations(
    env.DATABASE,
    all.filter((m) => m.name < MIGRATION),
  );
  await insertDocument('minutes-may');
  await insertDocument('minutes-june');
  await insertMeeting('may', 'minutes-may');
  await insertMeeting('june', 'minutes-june');
  await insertMeeting('no-minutes', null);
  await applyD1Migrations(
    env.DATABASE,
    all.filter((m) => m.name < NEXT),
  );
});

describe('migration 0051', () => {
  it("turns each meeting's minutes link into its Minutes attachment", async () => {
    const { results } = await env.DATABASE.prepare(
      'SELECT meeting_id, document_id, role, position FROM meeting_documents ORDER BY meeting_id',
    ).all();
    expect(results).toEqual([
      {
        meeting_id: 'june',
        document_id: 'minutes-june',
        role: 'minutes',
        position: 0,
      },
      {
        meeting_id: 'may',
        document_id: 'minutes-may',
        role: 'minutes',
        position: 0,
      },
    ]);
  });

  // Safe to apply before the deploy: the Worker before #731 reads and writes
  // `meetings.document_id`, so it must keep working once this is applied.
  it('still answers the read and the write of the Worker before it', async () => {
    const row = await env.DATABASE.prepare(
      "SELECT document_id FROM meetings WHERE id = 'may'",
    ).first<{ document_id: string | null }>();
    expect(row?.document_id).toBe('minutes-may');
    await env.DATABASE.prepare(
      "UPDATE meetings SET document_id = 'minutes-june' WHERE id = 'no-minutes'",
    ).run();
    // ON DELETE SET NULL on the old column still holds beside the new cascade.
    await env.DATABASE.prepare(
      "DELETE FROM documents WHERE id = 'minutes-june'",
    ).run();
    const cleared = await env.DATABASE.prepare(
      "SELECT document_id FROM meetings WHERE id IN ('june', 'no-minutes') AND document_id IS NOT NULL",
    ).all();
    expect(cleared.results).toEqual([]);
    const { results } = await env.DATABASE.prepare(
      'SELECT meeting_id FROM meeting_documents',
    ).all();
    expect(results).toEqual([{ meeting_id: 'may' }]);
  });

  it('creates the table without rebuilding meetings', () => {
    const migration = env.MIGRATIONS!.find((m) => m.name.startsWith('0051'));
    expect(migration).toBeDefined();
    const sql = migration!.queries.join('\n');
    expect(sql).not.toMatch(/DROP TABLE|ALTER TABLE/i);
    expect(sql).not.toMatch(/PRAGMA/i);
  });
});
