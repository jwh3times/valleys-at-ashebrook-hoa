import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, vi } from 'vitest';

vi.mock('../../src/server/authz/context', async (importActual) => ({
  ...(await importActual<typeof import('../../src/server/authz/context')>()),
  getAuthContext: async () => callerContext('b', 'board', []),
}));

import { GET, PATCH, POST } from '../../src/pages/api/admin/documents';
import { getDb } from '../../src/server/db/client';
import { documents } from '../../src/server/db/schema';
import { eq } from 'drizzle-orm';
import { callerContext } from './caller-context';

// #732 (spec #715, #702): a Document Date is a day, a month or a year, stored
// as written and never padded; a Document Description is plain text of at most
// 300 characters. Both are optional, and a blank one is stored as NULL.

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

let fileCounter = 0;

/** Upload a fresh file (unique bytes, so no duplicate check fires). */
async function upload(fields: Record<string, string>) {
  fileCounter += 1;
  const form = new FormData();
  form.set(
    'file',
    new File(
      [`document body ${fileCounter} ${crypto.randomUUID()}`],
      `doc-${fileCounter}-${crypto.randomUUID()}.txt`,
      {
        type: 'text/plain',
      },
    ),
  );
  form.set('title', fields.title ?? `Document ${fileCounter}`);
  form.set('category', 'Policies');
  form.set('visibility', 'public');
  // These files resemble each other by design; the near-duplicate check is
  // not what this suite is about.
  form.set('confirmDuplicate', 'true');
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return POST({
    request: new Request('http://localhost/api/admin/documents', {
      method: 'POST',
      body: form,
    }),
  } as never);
}

async function rowTitled(title: string) {
  const [row] = await getDb(env)
    .select()
    .from(documents)
    .where(eq(documents.title, title));
  return row;
}

describe('upload — Document Date', () => {
  it.each([
    ['a year', '2023'],
    ['a month', '2023-03'],
    ['a day', '2023-03-14'],
  ])('stores %s exactly as written', async (_label, value) => {
    const title = `Dated ${value}`;
    const res = await upload({ title, documentDate: value });
    expect(res.status).toBe(201);
    expect((await rowTitled(title)).documentDate).toBe(value);
  });

  it.each([
    ['a padded month', '2023-00'],
    ['a padded day', '2023-03-00'],
    ['a year padded to a day', '2023-00-00'],
    ['an unpadded month', '2023-3'],
    ['a two-digit year', '23'],
    ['a month past December', '2023-13'],
    ['a day the calendar lacks', '2023-02-29'],
    ['a US-style date', '03/14/2023'],
    ['a timestamp', '2023-03-14T00:00:00Z'],
    ['words', 'March 2023'],
  ])('refuses %s with 400 and stores nothing', async (_label, value) => {
    const title = `Refused date ${value}`;
    const res = await upload({ title, documentDate: value });
    expect(res.status).toBe(400);
    expect(await res.text()).toMatch(/Document Date/);
    expect(await rowTitled(title)).toBeUndefined();
  });

  it('accepts a leap day', async () => {
    const res = await upload({ title: 'Leap day', documentDate: '2024-02-29' });
    expect(res.status).toBe(201);
    expect((await rowTitled('Leap day')).documentDate).toBe('2024-02-29');
  });

  it('stores a blank date as NULL', async () => {
    const res = await upload({ title: 'Undated', documentDate: '  ' });
    expect(res.status).toBe(201);
    expect((await rowTitled('Undated')).documentDate).toBeNull();
  });
});

describe('upload — Document Description', () => {
  it('stores a description of exactly 300 characters', async () => {
    const description = 'd'.repeat(300);
    const res = await upload({ title: 'Described', description });
    expect(res.status).toBe(201);
    expect((await rowTitled('Described')).description).toBe(description);
  });

  it('refuses a description over 300 characters with 400', async () => {
    const res = await upload({
      title: 'Over-long',
      description: 'd'.repeat(301),
    });
    expect(res.status).toBe(400);
    expect(await res.text()).toMatch(/300 characters/);
    expect(await rowTitled('Over-long')).toBeUndefined();
  });

  it('counts characters, not UTF-16 units, as the database does', async () => {
    // 300 emoji are 600 UTF-16 units but 300 characters to SQLite's length().
    const description = '🏡'.repeat(300);
    const res = await upload({ title: 'Emoji', description });
    expect(res.status).toBe(201);
    expect((await rowTitled('Emoji')).description).toBe(description);
  });

  it('stores a blank description as NULL', async () => {
    const res = await upload({ title: 'Plain', description: '   ' });
    expect(res.status).toBe(201);
    expect((await rowTitled('Plain')).description).toBeNull();
  });
});

async function edit(body: Record<string, unknown>) {
  return PATCH({
    request: new Request('http://localhost/api/admin/documents', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  } as never);
}

/** Upload a document with the given fields and return its id. */
async function seeded(title: string, fields: Record<string, string> = {}) {
  expect((await upload({ title, ...fields })).status).toBe(201);
  return (await rowTitled(title)).id;
}

describe('edit — Document Date and Description', () => {
  it.each(['2019', '2019-11', '2019-11-30'])(
    'sets a Document Date of %s',
    async (value) => {
      const title = `Edit to ${value}`;
      const id = await seeded(title);
      expect((await edit({ id, documentDate: value })).status).toBe(204);
      expect((await rowTitled(title)).documentDate).toBe(value);
    },
  );

  it('sets a description', async () => {
    const id = await seeded('Edit description');
    const res = await edit({ id, description: '  The 2019 pool rules.  ' });
    expect(res.status).toBe(204);
    expect((await rowTitled('Edit description')).description).toBe(
      'The 2019 pool rules.',
    );
  });

  it.each([null, '', '  '])(
    'clears both fields when sent %j',
    async (blank) => {
      const title = `Clear with ${JSON.stringify(blank)}`;
      const id = await seeded(title, {
        documentDate: '2020-05',
        description: 'Something',
      });
      // The seed stored both, so clearing them is a change this test sees.
      const before = await rowTitled(title);
      expect(before.documentDate).toBe('2020-05');
      expect(before.description).toBe('Something');
      const res = await edit({ id, documentDate: blank, description: blank });
      expect(res.status).toBe(204);
      const row = await rowTitled(title);
      expect(row.documentDate).toBeNull();
      expect(row.description).toBeNull();
    },
  );

  it('leaves both fields alone when the edit does not name them', async () => {
    const id = await seeded('Untouched', {
      documentDate: '2018',
      description: 'Kept',
    });
    expect((await edit({ id, title: 'Untouched, renamed' })).status).toBe(204);
    const row = await rowTitled('Untouched, renamed');
    expect(row.documentDate).toBe('2018');
    expect(row.description).toBe('Kept');
  });

  it.each([
    ['a padded month', { documentDate: '2023-00' }, /Document Date/],
    ['a padded day', { documentDate: '2023-03-00' }, /Document Date/],
    ['another shape', { documentDate: '14 March 2023' }, /Document Date/],
    ['a number', { documentDate: 2023 }, /Document Date/],
    ['an over-long description', { description: 'd'.repeat(301) }, /300/],
    ['a description that is not text', { description: 42 }, /description/],
  ])('refuses %s with 400 and changes nothing', async (_l, patch, message) => {
    const title = `Refused edit ${JSON.stringify(patch).slice(0, 40)}`;
    const id = await seeded(title, {
      documentDate: '2021',
      description: 'Was',
    });
    const res = await edit({ id, title: 'Should not apply', ...patch });
    expect(res.status).toBe(400);
    expect(await res.text()).toMatch(message);
    const row = await rowTitled(title);
    expect(row.documentDate).toBe('2021');
    expect(row.description).toBe('Was');
  });
});

describe('admin list', () => {
  it('returns each document with its Document Date and Description', async () => {
    const id = await seeded('Listed', {
      documentDate: '2017-06-01',
      description: 'Listed description',
    });
    const res = await GET({
      request: new Request('http://localhost/api/admin/documents'),
    } as never);
    const docs = (await res.json()) as {
      id: string;
      documentDate: string | null;
      description: string | null;
    }[];
    const doc = docs.find((d) => d.id === id)!;
    expect(doc.documentDate).toBe('2017-06-01');
    expect(doc.description).toBe('Listed description');
  });
});
