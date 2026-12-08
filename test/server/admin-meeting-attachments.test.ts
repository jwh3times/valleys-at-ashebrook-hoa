// #731 (spec #715): the board attaches library documents to a meeting from the
// meeting editor, each with a role, in an order. The create and the edit carry
// the whole set; an edit without `attachments` leaves the set as it was.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';

vi.mock('../../src/server/authz/context', async (importActual) => ({
  ...(await importActual<typeof import('../../src/server/authz/context')>()),
  getAuthContext: async () => callerContext('b', 'board', []),
}));

import { GET, POST, PATCH } from '../../src/pages/api/admin/meetings';
import { getDb } from '../../src/server/db/client';
import { documents } from '../../src/server/db/schema';
import { callerContext } from './caller-context';
import { now, truncateAll } from './fixtures';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

const url = 'http://localhost/api/admin/meetings';

function req(u: string, method: string, body?: unknown) {
  return {
    request: new Request(u, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  } as never;
}

async function seedDocument(
  id: string,
  title: string,
  visibility: 'public' | 'homeowner' | 'board' = 'public',
) {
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

const meeting = {
  body: 'board',
  kind: 'regular',
  date: '2026-11-11',
  title: 'November board meeting',
};

async function create(extra: Record<string, unknown> = {}) {
  const res = await POST(req(url, 'POST', { ...meeting, ...extra }));
  expect(res.status).toBe(201);
  return ((await res.json()) as { id: string }).id;
}

async function attachmentsOf(id: string) {
  const res = await GET(req(`${url}?id=${id}`, 'GET'));
  expect(res.status).toBe(200);
  const { attachments } = (await res.json()) as {
    attachments: { position: number; contentType?: string }[];
  };
  // Positions follow the list's order, from 0, with no gaps.
  expect(attachments.map((a) => a.position)).toEqual(
    attachments.map((_, i) => i),
  );
  // The file type is the reads' to pin (meeting-attachment-reads.test.ts).
  return attachments.map(
    ({ position: _position, contentType: _contentType, ...rest }) => rest,
  );
}

beforeEach(async () => {
  await truncateAll();
  await seedDocument('agenda', 'November agenda');
  await seedDocument('report', 'Treasurer report, October', 'homeowner');
  await seedDocument('minutes', 'October minutes', 'board');
  await seedDocument('form', 'Architectural request form');
});

describe('meeting attachments on the admin meetings route', () => {
  it('stores the attachments a new meeting is created with, in their order', async () => {
    const id = await create({
      attachments: [
        { documentId: 'report', role: 'treasurers_report' },
        { documentId: 'agenda', role: 'agenda' },
        { documentId: 'minutes', role: 'minutes' },
      ],
    });
    // The board read lists every attachment, whatever its document's tier.
    expect(await attachmentsOf(id)).toEqual([
      {
        documentId: 'report',
        title: 'Treasurer report, October',
        role: 'treasurers_report',
      },
      { documentId: 'agenda', title: 'November agenda', role: 'agenda' },
      { documentId: 'minutes', title: 'October minutes', role: 'minutes' },
    ]);
  });

  it('creates a meeting with no attachments when none are sent', async () => {
    const id = await create();
    expect(await attachmentsOf(id)).toEqual([]);
  });

  it('replaces the whole set on an edit, and keeps it on an edit without attachments', async () => {
    const id = await create({
      attachments: [
        { documentId: 'agenda', role: 'agenda' },
        { documentId: 'report', role: 'treasurers_report' },
      ],
    });
    let res = await PATCH(
      req(url, 'PATCH', {
        id,
        attachments: [
          { documentId: 'form', role: 'supporting' },
          { documentId: 'agenda', role: 'agenda' },
        ],
      }),
    );
    expect(res.status).toBe(204);
    expect(await attachmentsOf(id)).toEqual([
      {
        documentId: 'form',
        title: 'Architectural request form',
        role: 'supporting',
      },
      { documentId: 'agenda', title: 'November agenda', role: 'agenda' },
    ]);

    res = await PATCH(req(url, 'PATCH', { id, title: 'Renamed' }));
    expect(res.status).toBe(204);
    expect(await attachmentsOf(id)).toHaveLength(2);

    res = await PATCH(req(url, 'PATCH', { id, attachments: [] }));
    expect(res.status).toBe(204);
    expect(await attachmentsOf(id)).toEqual([]);
    // Removing an attachment leaves the document in the library.
    const left = await getDb(env).select({ id: documents.id }).from(documents);
    expect(left).toHaveLength(4);
  });

  it.each([
    [
      'the same document twice',
      [
        { documentId: 'agenda', role: 'agenda' },
        { documentId: 'agenda', role: 'supporting' },
      ],
      'A document can be attached to a meeting only once',
    ],
    [
      'a second Minutes attachment',
      [
        { documentId: 'minutes', role: 'minutes' },
        { documentId: 'agenda', role: 'minutes' },
      ],
      'A meeting can have only one Minutes attachment',
    ],
    [
      'an unknown role',
      [{ documentId: 'agenda', role: 'notes' }],
      'attachments role must be one of',
    ],
    [
      'an attachment with no document',
      [{ documentId: '', role: 'agenda' }],
      'Each attachment needs a documentId',
    ],
    [
      'a document that does not exist',
      [{ documentId: 'missing', role: 'agenda' }],
      'Unknown documentId in attachments',
    ],
  ])(
    'refuses %s with 400 and keeps the set as it was',
    async (_label, attachments, message) => {
      const id = await create({
        attachments: [{ documentId: 'form', role: 'supporting' }],
      });
      const res = await PATCH(req(url, 'PATCH', { id, attachments }));
      expect(res.status).toBe(400);
      expect(await res.text()).toContain(message);
      expect(await attachmentsOf(id)).toEqual([
        {
          documentId: 'form',
          title: 'Architectural request form',
          role: 'supporting',
        },
      ]);
    },
  );

  it('refuses attachments that are not a list, with 400', async () => {
    const res = await POST(
      req(url, 'POST', { ...meeting, attachments: { documentId: 'agenda' } }),
    );
    expect(res.status).toBe(400);
    expect(await res.text()).toContain('attachments must be an array');
  });

  it('refuses a create with an unknown document, with 400, and creates no meeting', async () => {
    const res = await POST(
      req(url, 'POST', {
        ...meeting,
        attachments: [{ documentId: 'missing', role: 'agenda' }],
      }),
    );
    expect(res.status).toBe(400);
    const list = (await (await GET(req(url, 'GET'))).json()) as unknown[];
    expect(list).toEqual([]);
  });

  it('keeps the order of a set larger than one insert can bind, and refuses more than 50', async () => {
    const ids = Array.from({ length: 51 }, (_, i) => `bulk-${i}`);
    for (const id of ids) await seedDocument(id, `Supporting ${id}`);
    const set = ids.map((documentId) => ({ documentId, role: 'supporting' }));
    // Reversed, so the stored order can only come from the list's order.
    const fifty = set.slice(0, 50).reverse();
    const id = await create({ attachments: fifty });
    expect(
      ((await attachmentsOf(id)) as { documentId: string }[]).map(
        (a) => a.documentId,
      ),
    ).toEqual(fifty.map((a) => a.documentId));

    const res = await PATCH(req(url, 'PATCH', { id, attachments: set }));
    expect(res.status).toBe(400);
    expect(await res.text()).toContain('at most 50 attachments');
    expect(await attachmentsOf(id)).toHaveLength(50);
  });

  // A document deleted after the preflight passed: the batch fails on its
  // foreign key and rolls back whole, so the edit answers 409 and writes
  // nothing, neither the fields nor the attachments. A trigger stands in for
  // the concurrent delete, firing between the preflight and the insert.
  it('answers 409 and writes nothing when a document is deleted mid-save', async () => {
    const id = await create({
      attachments: [{ documentId: 'form', role: 'supporting' }],
    });
    await env.DATABASE.prepare(
      `CREATE TRIGGER race_delete_document BEFORE INSERT ON meeting_documents
       WHEN NEW.document_id = 'agenda'
       BEGIN DELETE FROM documents WHERE id = 'agenda'; END`,
    ).run();
    try {
      const res = await PATCH(
        req(url, 'PATCH', {
          id,
          title: 'Renamed mid-race',
          attachments: [{ documentId: 'agenda', role: 'agenda' }],
        }),
      );
      expect(res.status).toBe(409);
    } finally {
      await env.DATABASE.prepare('DROP TRIGGER race_delete_document').run();
    }
    const detail = (await (
      await GET(req(`${url}?id=${id}`, 'GET'))
    ).json()) as { title: string };
    expect(detail.title).toBe(meeting.title);
    expect(await attachmentsOf(id)).toEqual([
      {
        documentId: 'form',
        title: 'Architectural request form',
        role: 'supporting',
      },
    ]);
  });
});
