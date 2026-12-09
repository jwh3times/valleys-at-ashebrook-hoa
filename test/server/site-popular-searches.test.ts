// #735: the Popular chips are a `site` setting the board edits in Site
// Settings: up to 5 words of at most 24 characters each, Fence, Budget and
// Minutes until the board saves its own. `PUT /api/admin/site` refuses a list
// past those limits rather than cutting it down unseen.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { sql } from 'drizzle-orm';
import { getDb } from '../../src/server/db/client';
import { getSiteSettings } from '../../src/server/content/settings';
import { DEFAULT_SITE_SETTINGS } from '../../src/lib/types';
import { callerContext } from './caller-context';
import { PUT } from '../../src/pages/api/admin/site';

const board = callerContext('board-1', 'board', []);

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

beforeEach(async () => {
  await getDb(env).run(sql.raw('DELETE FROM settings'));
});

function put(popularSearches: unknown) {
  return PUT({
    request: new Request('http://localhost/api/admin/site', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...DEFAULT_SITE_SETTINGS, popularSearches }),
    }),
    locals: { authContext: board },
  } as never) as Promise<Response>;
}

describe('the Popular chips in PUT /api/admin/site', () => {
  it('are Fence, Budget and Minutes before the board saves any', async () => {
    expect((await getSiteSettings(env)).popularSearches).toEqual([
      'Fence',
      'Budget',
      'Minutes',
    ]);
  });

  it('are Fence, Budget and Minutes on a site row saved before they existed', async () => {
    const { popularSearches: _, ...before } = DEFAULT_SITE_SETTINGS;
    await getDb(env).run(
      sql`INSERT INTO settings (key, value, updated_at) VALUES ('site', ${JSON.stringify(before)}, 0)`,
    );
    expect((await getSiteSettings(env)).popularSearches).toEqual([
      'Fence',
      'Budget',
      'Minutes',
    ]);
  });

  it('accepts a save that leaves them out, which reads as the default', async () => {
    const { popularSearches: _, ...rest } = DEFAULT_SITE_SETTINGS;
    const res = await PUT({
      request: new Request('http://localhost/api/admin/site', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(rest),
      }),
      locals: { authContext: board },
    } as never);
    expect(res.status).toBe(204);
    expect((await getSiteSettings(env)).popularSearches).toEqual([
      'Fence',
      'Budget',
      'Minutes',
    ]);
  });

  it('saves up to five words, trimmed', async () => {
    const res = await put([' Pool ', 'Fence', 'Budget', 'Minutes', 'Trash']);
    expect(res.status).toBe(204);
    expect((await getSiteSettings(env)).popularSearches).toEqual([
      'Pool',
      'Fence',
      'Budget',
      'Minutes',
      'Trash',
    ]);
  });

  it('saves an empty list, which hides the line', async () => {
    expect((await put([])).status).toBe(204);
    expect((await getSiteSettings(env)).popularSearches).toEqual([]);
  });

  it('accepts a word of exactly 24 characters', async () => {
    const word = 'Architectural guideline'.padEnd(24, 's');
    expect(word).toHaveLength(24);
    expect((await put([word])).status).toBe(204);
    expect((await getSiteSettings(env)).popularSearches).toEqual([word]);
  });

  it.each([
    ['six words', ['a1', 'b2', 'c3', 'd4', 'e5', 'f6'], 'Up to 5'],
    ['a word over 24 characters', ['x'.repeat(25)], 'longer than 24'],
    ['a blank word', ['Fence', '   '], 'blank'],
    ['the same word twice', ['Fence', ' fence '], 'twice'],
    ['a word that is not text', ['Fence', 7], 'text'],
    ['something that is not a list', 'Fence, Budget', 'list'],
  ])(
    'refuses %s with a 400, keeping what was saved',
    async (_, value, says) => {
      expect((await put(['Pool'])).status).toBe(204);
      const res = await put(value);
      expect(res.status).toBe(400);
      expect(await res.text()).toContain(says);
      expect((await getSiteSettings(env)).popularSearches).toEqual(['Pool']);
    },
  );
});
