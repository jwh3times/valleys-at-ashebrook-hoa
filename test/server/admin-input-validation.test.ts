import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, vi } from 'vitest';

vi.mock('../../src/server/authz/context', async (importActual) => ({
  ...(await importActual<typeof import('../../src/server/authz/context')>()),
  getAuthContext: async () => callerContext('b', 'board', []),
}));

import { POST as announcementsPost } from '../../src/pages/api/admin/announcements';
import { POST as documentsPost } from '../../src/pages/api/admin/documents';
import { GET as announcementsGet } from '../../src/pages/api/content/announcements';
import { getDb } from '../../src/server/db/client';
import { announcements } from '../../src/server/db/schema';
import { eq } from 'drizzle-orm';
import { INPUT_LIMITS } from '../../src/lib/types';
import { callerContext } from './caller-context';

const jsonPost = (url: string, body: unknown) =>
  new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
  const db = getDb(env);
  await db.insert(announcements).values([
    {
      id: 'an1',
      title: 'A1',
      body: 'b',
      publishOn: '2026-01-01',
      visibility: 'public',
      category: 'general',
    },
    {
      id: 'an2',
      title: 'A2',
      body: 'b',
      publishOn: '2026-01-02',
      visibility: 'public',
      category: 'general',
    },
    {
      id: 'an3',
      title: 'A3',
      body: 'b',
      publishOn: '2026-01-03',
      visibility: 'public',
      category: 'general',
    },
  ]);
});

describe('announcements write validation', () => {
  it('rejects a malformed JSON body with 400', async () => {
    const res = await announcementsPost({
      request: new Request('http://localhost/api/admin/announcements', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{ not valid json',
      }),
    } as never);
    expect(res.status).toBe(400);
  });

  it('rejects a whitespace-only title with 400', async () => {
    const res = await announcementsPost({
      request: jsonPost('http://localhost/api/admin/announcements', {
        action: 'save',
        title: '   ',
        body: 'ok',
      }),
    } as never);
    expect(res.status).toBe(400);
  });

  it('rejects an over-length body with 400', async () => {
    const res = await announcementsPost({
      request: jsonPost('http://localhost/api/admin/announcements', {
        title: 'T',
        action: 'save',
        body: 'x'.repeat(INPUT_LIMITS.body + 1),
      }),
    } as never);
    expect(res.status).toBe(400);
  });

  it('rejects a malformed schedule day with 400', async () => {
    const res = await announcementsPost({
      request: jsonPost('http://localhost/api/admin/announcements', {
        action: 'schedule',
        title: 'T',
        body: 'B',
        visibility: 'public',
        category: 'general',
        publishOn: '02/02/2027',
      }),
    } as never);
    expect(res.status).toBe(400);
  });

  it('trims a valid announcement before storing', async () => {
    const res = await announcementsPost({
      request: jsonPost('http://localhost/api/admin/announcements', {
        title: '  Trimmed Notice  ',
        action: 'save',
        body: '  hello  ',
        category: 'general',
        sneaky: 'ignored',
      }),
    } as never);
    expect(res.status).toBe(201);
    const [row] = await getDb(env)
      .select()
      .from(announcements)
      .where(eq(announcements.title, 'Trimmed Notice'));
    expect(row).toBeTruthy();
    expect(row.body).toBe('hello');
  });
});

describe('documents write validation', () => {
  const upload = (fields: Record<string, string>) => {
    const form = new FormData();
    form.set('file', new File(['x'], 'doc.pdf', { type: 'application/pdf' }));
    for (const [k, v] of Object.entries(fields)) form.set(k, v);
    return {
      request: new Request('http://localhost/api/admin/documents', {
        method: 'POST',
        body: form,
      }),
    } as never;
  };

  it('rejects an unknown category with 400', async () => {
    const res = await documentsPost(
      upload({ title: 'X', category: 'Bogus', visibility: 'public' }),
    );
    expect(res.status).toBe(400);
  });

  it('rejects an over-length title with 400', async () => {
    const res = await documentsPost(
      upload({
        title: 'x'.repeat(INPUT_LIMITS.title + 1),
        category: 'Other',
        visibility: 'public',
      }),
    );
    expect(res.status).toBe(400);
  });

  it('accepts a newly added category (Insurance) with 201', async () => {
    const res = await documentsPost(
      upload({
        title: 'Master Policy',
        category: 'Insurance',
        visibility: 'homeowner',
      }),
    );
    expect(res.status).toBe(201);
  });
});

describe('public announcements limit clamp', () => {
  it('a negative limit does not drop items off the end', async () => {
    const all = (await (
      await announcementsGet({
        request: new Request('http://localhost/api/content/announcements'),
      } as never)
    ).json()) as unknown[];
    const negative = (await (
      await announcementsGet({
        request: new Request(
          'http://localhost/api/content/announcements?limit=-1',
        ),
      } as never)
    ).json()) as unknown[];
    expect(all.length).toBeGreaterThanOrEqual(3);
    expect(negative.length).toBe(all.length);
  });
});
