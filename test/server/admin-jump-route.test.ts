// #746: `GET /api/admin/jump`, as a board caller. Who else is refused is the
// permission matrix's and `admin-routes-all-gated`'s to prove; what the search
// finds is `admin-jump.test.ts`'s. Every value is synthetic.
import { env, applyD1Migrations } from 'cloudflare:test';
import { sql } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/server/authz/context', async (importActual) => ({
  ...(await importActual<typeof import('../../src/server/authz/context')>()),
  getAuthContext: async () => callerContext('b', 'board', []),
}));

import { GET } from '../../src/pages/api/admin/jump';
import { getDb } from '../../src/server/db/client';
import { callerContext } from './caller-context';
import { clearSearchTables, NOW, seedDocument } from './search-fixtures';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

beforeEach(async () => {
  await clearSearchTables();
  await getDb(env).run(sql`DELETE FROM lots WHERE id LIKE 'jump-%'`);
});

function get(q: string | null) {
  const url = new URL('http://localhost/api/admin/jump');
  if (q !== null) url.searchParams.set('q', q);
  return GET({ request: new Request(url) } as never);
}

describe('GET /api/admin/jump', () => {
  it('lists sections, then records, then Lots, uncached', async () => {
    await seedDocument({ id: 'doc-pay', title: 'Payments policy' });
    await getDb(env).run(sql`
      INSERT INTO lots (id, address, address_normalized, status, vote_weight,
        created_at, updated_at)
      VALUES ('jump-lot-pay', '9 Payments Path', '9 payments path', 'active', 1,
        ${NOW}, ${NOW})`);

    const res = await get('payments');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    const body = (await res.json()) as {
      results: { kind: string; href: string }[];
    };
    expect(body.results.map((r) => [r.kind, r.href])).toEqual([
      ['section', '/admin/payments'],
      ['document', '/admin/documents?edit=doc-pay'],
      ['lot', '/admin/lot-records?lot=jump-lot-pay'],
    ]);
  });

  it('answers an empty list for a missing or one-character query', async () => {
    for (const q of [null, '', 'p']) {
      const res = await get(q);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ results: [] });
    }
  });
});
