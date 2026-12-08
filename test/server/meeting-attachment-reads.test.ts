// #731 (spec #715): each Meeting Attachment keeps its document's tier. The
// notice read returns the non-Minutes attachments and the record read the
// Minutes attachment, each filtered with `documentVisibleTo` in the same
// query: one the caller can't read is left out, never shown locked.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import {
  fetchAdminMeeting,
  fetchMeetingNoticeFor,
  fetchMeetingRecordFor,
} from '../../src/server/content/reads';
import { getDb } from '../../src/server/db/client';
import { documents, meetingDocuments } from '../../src/server/db/schema';
import type { Visibility } from '../../src/lib/types';
import { now, seedMeeting, truncateAll } from './fixtures';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

async function seedDocument(id: string, title: string, visibility: Visibility) {
  await getDb(env)
    .insert(documents)
    .values({
      id,
      title,
      category: 'Minutes',
      visibility,
      r2Key: `documents/${id}/file.pdf`,
      filename: 'file.pdf',
      sizeBytes: 10,
      contentType: 'application/pdf',
      uploadedAt: now,
      updatedAt: now,
    });
}

beforeEach(async () => {
  await truncateAll();
  await seedDocument('agenda', 'November agenda', 'public');
  await seedDocument('report', 'Treasurer report', 'homeowner');
  await seedDocument('form', 'Request form', 'board');
  await seedDocument('minutes', 'November minutes', 'public');
  await seedDocument('board-minutes', 'Closed-session minutes', 'board');
});

async function attach(
  meetingId: string,
  rows: [
    documentId: string,
    role: 'agenda' | 'minutes' | 'treasurers_report' | 'supporting',
  ][],
) {
  await getDb(env)
    .insert(meetingDocuments)
    .values(
      rows.map(([documentId, role], position) => ({
        meetingId,
        documentId,
        role,
        position,
      })),
    );
}

describe('Meeting Attachments on the notice', () => {
  beforeEach(async () => {
    await seedMeeting('m1', { visibility: 'public', status: 'draft' });
    await attach('m1', [
      ['report', 'treasurers_report'],
      ['minutes', 'minutes'],
      ['agenda', 'agenda'],
      ['form', 'supporting'],
    ]);
  });

  it('lists the non-Minutes attachments a visitor may read, in order', async () => {
    const notice = await fetchMeetingNoticeFor(env, 'visitor', 'm1');
    // Positions are the board's order across every role, gaps included.
    expect(notice?.attachments).toEqual([
      {
        documentId: 'agenda',
        title: 'November agenda',
        contentType: 'application/pdf',
        role: 'agenda',
        position: 2,
      },
    ]);
  });

  it('adds the attachments a homeowner may read, and never the Minutes', async () => {
    const notice = await fetchMeetingNoticeFor(env, 'homeowner', 'm1');
    expect(notice?.attachments.map((a) => a.documentId)).toEqual([
      'report',
      'agenda',
    ]);
    const board = await fetchMeetingNoticeFor(env, 'board', 'm1');
    expect(board?.attachments.map((a) => a.documentId)).toEqual([
      'report',
      'agenda',
      'form',
    ]);
  });

  it('reads the caller from a full reader as well as a tier', async () => {
    const notice = await fetchMeetingNoticeFor(
      env,
      { contentTier: 'homeowner', capabilities: new Set(['member']) },
      'm1',
    );
    expect(notice?.attachments.map((a) => a.documentId)).toEqual([
      'report',
      'agenda',
    ]);
    const anonymous = await fetchMeetingNoticeFor(env, null, 'm1');
    expect(anonymous?.attachments.map((a) => a.documentId)).toEqual(['agenda']);
  });
});

describe('Meeting Attachments on the record', () => {
  it('shows the Minutes attachment once approved, and only to a caller who may read it', async () => {
    await seedMeeting('approved', { visibility: 'public', status: 'approved' });
    await attach('approved', [
      ['agenda', 'agenda'],
      ['board-minutes', 'minutes'],
    ]);
    // The minutes document is board-only: a visitor gets no link to it.
    expect(
      (await fetchMeetingRecordFor(env, 'visitor', 'approved'))?.attachments,
    ).toEqual([]);
    expect(
      (await fetchMeetingRecordFor(env, 'board', 'approved'))?.attachments,
    ).toEqual([
      {
        documentId: 'board-minutes',
        title: 'Closed-session minutes',
        contentType: 'application/pdf',
        role: 'minutes',
        position: 1,
      },
    ]);
  });

  it('lists a public Minutes attachment for a visitor', async () => {
    await seedMeeting('approved', { visibility: 'public', status: 'approved' });
    await attach('approved', [['minutes', 'minutes']]);
    expect(
      (await fetchMeetingRecordFor(env, 'visitor', 'approved'))?.attachments,
    ).toEqual([
      {
        documentId: 'minutes',
        title: 'November minutes',
        contentType: 'application/pdf',
        role: 'minutes',
        position: 0,
      },
    ]);
  });
});

describe('Meeting Attachments on the board read', () => {
  it('lists every attachment, whatever its tier or role, in order', async () => {
    await seedMeeting('m1', { visibility: 'board', status: 'draft' });
    await attach('m1', [
      ['form', 'supporting'],
      ['board-minutes', 'minutes'],
      ['agenda', 'agenda'],
    ]);
    const detail = await fetchAdminMeeting(env, 'm1');
    expect(detail?.attachments.map((a) => [a.documentId, a.role])).toEqual([
      ['form', 'supporting'],
      ['board-minutes', 'minutes'],
      ['agenda', 'agenda'],
    ]);
  });
});
