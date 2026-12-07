// #731 (spec #715): Meeting Attachments. A meeting carries several library
// documents, each with a role and a position. A document attaches to a meeting
// at most once, a meeting has at most one Minutes attachment, and deleting the
// meeting or the document removes the attachment, never the other side.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { truncateAll, seedMeeting, now } from './fixtures';
import { getDb } from '../../src/server/db/client';
import { documents } from '../../src/server/db/schema';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});
beforeEach(truncateAll);

async function seedDocument(id: string) {
  await getDb(env)
    .insert(documents)
    .values({
      id,
      title: `Document ${id}`,
      category: 'Minutes',
      visibility: 'public',
      r2Key: `documents/${id}/file.pdf`,
      filename: 'file.pdf',
      sizeBytes: 10,
      contentType: 'application/pdf',
      uploadedAt: now,
      updatedAt: now,
    });
}

function attach(
  meetingId: string,
  documentId: string,
  role: string,
  position: number,
) {
  return env.DATABASE.prepare(
    'INSERT INTO meeting_documents (meeting_id, document_id, role, position) VALUES (?, ?, ?, ?)',
  )
    .bind(meetingId, documentId, role, position)
    .run();
}

async function attachmentsOf(meetingId: string) {
  const { results } = await env.DATABASE.prepare(
    'SELECT document_id, role FROM meeting_documents WHERE meeting_id = ? ORDER BY position',
  )
    .bind(meetingId)
    .all<{ document_id: string; role: string }>();
  return results;
}

describe('meeting_documents', () => {
  beforeEach(async () => {
    await seedMeeting('m1');
    await seedMeeting('m2');
    await seedDocument('d1');
    await seedDocument('d2');
    await seedDocument('d3');
  });

  it('holds several attachments per meeting, one per role and position', async () => {
    await attach('m1', 'd1', 'agenda', 0);
    await attach('m1', 'd2', 'treasurers_report', 1);
    await attach('m1', 'd3', 'supporting', 2);
    expect(await attachmentsOf('m1')).toEqual([
      { document_id: 'd1', role: 'agenda' },
      { document_id: 'd2', role: 'treasurers_report' },
      { document_id: 'd3', role: 'supporting' },
    ]);
  });

  it('refuses to attach one document to a meeting twice', async () => {
    await attach('m1', 'd1', 'agenda', 0);
    await expect(attach('m1', 'd1', 'supporting', 1)).rejects.toThrow(
      /UNIQUE constraint failed: meeting_documents\.meeting_id, meeting_documents\.document_id/,
    );
  });

  it('lets one document attach to several meetings', async () => {
    await attach('m1', 'd1', 'supporting', 0);
    await attach('m2', 'd1', 'supporting', 0);
    expect(await attachmentsOf('m2')).toEqual([
      { document_id: 'd1', role: 'supporting' },
    ]);
  });

  it('refuses a second Minutes attachment on one meeting, but not on another', async () => {
    await attach('m1', 'd1', 'minutes', 0);
    await expect(attach('m1', 'd2', 'minutes', 1)).rejects.toThrow(
      /UNIQUE constraint failed: meeting_documents\.meeting_id/,
    );
    await attach('m2', 'd2', 'minutes', 0);
    // Other roles repeat freely.
    await attach('m1', 'd2', 'supporting', 1);
    await attach('m1', 'd3', 'supporting', 2);
    expect(await attachmentsOf('m1')).toHaveLength(3);
  });

  it('refuses two attachments at one position in a meeting', async () => {
    await attach('m1', 'd1', 'agenda', 0);
    await expect(attach('m1', 'd2', 'supporting', 0)).rejects.toThrow(
      /UNIQUE constraint failed: meeting_documents\.meeting_id, meeting_documents\.position/,
    );
  });

  it.each([
    ['an unknown role', 'notes', 0, /meeting_documents_role_check/],
    ['a negative position', 'agenda', -1, /meeting_documents_position_check/],
    [
      'a fractional position',
      'agenda',
      1.5,
      /meeting_documents_position_check/,
    ],
  ])('refuses %s', async (_label, role, position, error) => {
    await expect(attach('m1', 'd1', role, position)).rejects.toThrow(error);
  });

  it('refuses an attachment to a document or meeting that does not exist', async () => {
    await expect(attach('m1', 'missing', 'agenda', 0)).rejects.toThrow(
      /FOREIGN KEY constraint failed/,
    );
    await expect(attach('missing', 'd1', 'agenda', 0)).rejects.toThrow(
      /FOREIGN KEY constraint failed/,
    );
  });

  it('removes the attachments, not the meeting, when a document is deleted', async () => {
    await attach('m1', 'd1', 'minutes', 0);
    await attach('m1', 'd2', 'agenda', 1);
    await env.DATABASE.prepare("DELETE FROM documents WHERE id = 'd1'").run();
    expect(await attachmentsOf('m1')).toEqual([
      { document_id: 'd2', role: 'agenda' },
    ]);
    const meeting = await env.DATABASE.prepare(
      "SELECT id FROM meetings WHERE id = 'm1'",
    ).first();
    expect(meeting).not.toBeNull();
  });

  it('removes the attachments, not the documents, when a meeting is deleted', async () => {
    await attach('m1', 'd1', 'minutes', 0);
    await attach('m2', 'd1', 'supporting', 0);
    await env.DATABASE.prepare("DELETE FROM meetings WHERE id = 'm1'").run();
    expect(await attachmentsOf('m1')).toEqual([]);
    expect(await attachmentsOf('m2')).toEqual([
      { document_id: 'd1', role: 'supporting' },
    ]);
    const doc = await env.DATABASE.prepare(
      "SELECT id FROM documents WHERE id = 'd1'",
    ).first();
    expect(doc).not.toBeNull();
  });

  it('leaves the document when an attachment is removed', async () => {
    await attach('m1', 'd1', 'agenda', 0);
    await env.DATABASE.prepare(
      "DELETE FROM meeting_documents WHERE meeting_id = 'm1' AND document_id = 'd1'",
    ).run();
    const doc = await env.DATABASE.prepare(
      "SELECT id FROM documents WHERE id = 'd1'",
    ).first();
    expect(doc).not.toBeNull();
  });
});
