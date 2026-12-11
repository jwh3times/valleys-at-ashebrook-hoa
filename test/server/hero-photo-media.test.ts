// #742: the hero photo's copies, served same-origin at
// `/media/hero/<id>/<width>.<avif|webp>` with long caching (a new id per
// upload), only while that photo is the stored one, and nothing else under
// that path.
import { env, applyD1Migrations } from 'cloudflare:test';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { GET } from '../../src/pages/media/hero/[id]/[file]';

const ID = '3f2c8a1e-5b7d-4c9a-8e21-6d4b0f9a7c13';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

async function storePhoto(id: string) {
  await env.DATABASE.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES ('site', ?, 1)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  )
    .bind(JSON.stringify({ heroPhoto: { id, alt: 'The sign', credit: '' } }))
    .run();
}

beforeEach(() => storePhoto(ID));

afterEach(async () => {
  await env.DATABASE.exec('DELETE FROM settings');
  const listed = await env.DOCS.list();
  if (listed.objects.length > 0)
    await env.DOCS.delete(listed.objects.map((o) => o.key));
});

function get(id: string, file: string) {
  return GET({
    params: { id, file },
    request: new Request(`http://localhost/media/hero/${id}/${file}`),
  } as never) as Promise<Response>;
}

describe('serving the hero photo', () => {
  it('serves a stored copy with its type and a year of public caching', async () => {
    await env.DOCS.put(`site/hero/${ID}/800.avif`, 'avif bytes', {
      httpMetadata: { contentType: 'image/avif' },
    });
    const res = await get(ID, '800.avif');
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('avif bytes');
    expect(res.headers.get('content-type')).toBe('image/avif');
    expect(res.headers.get('cache-control')).toBe(
      'public, max-age=31536000, immutable',
    );
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('names the type from the file name, whatever was stored with it', async () => {
    await env.DOCS.put(`site/hero/${ID}/400.webp`, 'webp bytes');
    const res = await get(ID, '400.webp');
    expect(res.headers.get('content-type')).toBe('image/webp');
  });

  it('answers 404 for a copy that is not stored', async () => {
    expect((await get(ID, '1200.webp')).status).toBe(404);
  });

  it('answers 404 for a photo that is no longer the stored one, even if its copies remain', async () => {
    // A removal or a replacement whose clean-up failed leaves copies behind;
    // a removed photo must still stop being public.
    await env.DOCS.put(`site/hero/${ID}/800.avif`, 'avif bytes');
    await storePhoto('9c3e1d7f-2a5b-4c8e-9f60-1b2d3e4f5a6b');
    expect((await get(ID, '800.avif')).status).toBe(404);
    await env.DATABASE.exec('DELETE FROM settings');
    expect((await get(ID, '800.avif')).status).toBe(404);
  });

  it.each([
    [ID, '800.png'],
    [ID, '640.avif'],
    [ID, 'original.jpg'],
    [ID, '..%2F..%2Fdocuments%2Fa.pdf'],
    ['not-an-id', '800.avif'],
  ])('answers 404 for %s/%s without reading the bucket', async (id, file) => {
    await env.DOCS.put(`site/hero/${id}/${file}`, 'bytes');
    expect((await get(id, file)).status).toBe(404);
  });
});
