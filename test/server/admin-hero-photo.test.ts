// #742: the hero photo routes, `/api/admin/site/hero-photo`. A board admin
// uploads an entrance-sign photo, which the Images binding converts to six
// copies in R2; edits its alt text and credit; and removes it. The binding is
// a stand-in here: the test pool has none, and these tests are about what the
// routes accept, store and leave alone.
import { env, applyD1Migrations } from 'cloudflare:test';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { getDb } from '../../src/server/db/client';
import { settings } from '../../src/server/db/schema';
import { normalizeSiteSettings, type HeroPhoto } from '../../src/lib/types';
import { callerContext } from './caller-context';
import { DELETE, PATCH, POST } from '../../src/pages/api/admin/site/hero-photo';
import { PUT } from '../../src/pages/api/admin/site';

const board = callerContext('board-1', 'board', []);
const mutableEnv = env as unknown as Record<string, unknown>;

const OLD: HeroPhoto = {
  id: '0b6f3c2a-9d41-4e7b-8a35-2c1d9e0f4b67',
  alt: 'The old sign',
  credit: 'B. Neighbor',
};

/** Every copy one upload writes, by file name. */
const COPIES = [
  '1200.avif',
  '1200.webp',
  '400.avif',
  '400.webp',
  '800.avif',
  '800.webp',
];

interface FakeImages {
  /** What `info` reports, or an error it throws. */
  info: { format: string; width: number } | Error;
  /** The 1-based output call that throws, if any. */
  failOnOutput?: number;
  outputs: string[];
}

let images: FakeImages;

/** An Images binding stand-in: `info` reports `images.info`, and each output
 * is the text `<format> <width>`, so a stored copy names what made it. */
function fakeBinding(state: FakeImages) {
  return {
    info: async (stream: ReadableStream) => {
      await new Response(stream).arrayBuffer();
      if (state.info instanceof Error) throw state.info;
      return { ...state.info, height: 900, fileSize: 1 };
    },
    input(stream: ReadableStream) {
      let width = 0;
      const chain = {
        transform(t: { width?: number }) {
          width = t.width ?? width;
          return chain;
        },
        async output({ format }: { format: string }) {
          await new Response(stream).arrayBuffer();
          state.outputs.push(`${format} ${width}`);
          if (state.outputs.length === state.failOnOutput)
            throw new Error('IMAGES_TRANSFORM_ERROR 9422');
          return {
            image: () => new Response(`${format} ${width}`).body!,
            contentType: () => format,
            response: () => new Response(`${format} ${width}`),
          };
        },
      };
      return chain;
    },
  };
}

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

async function emptyBucket() {
  const listed = await env.DOCS.list();
  if (listed.objects.length > 0)
    await env.DOCS.delete(listed.objects.map((o) => o.key));
}

beforeEach(async () => {
  images = { info: { format: 'image/jpeg', width: 4032 }, outputs: [] };
  mutableEnv.IMAGES = fakeBinding(images);
  await getDb(env).run(sql.raw('DELETE FROM settings'));
  await emptyBucket();
});

afterEach(async () => {
  delete mutableEnv.IMAGES;
  await emptyBucket();
});

async function seedSite(value: Record<string, unknown>) {
  await getDb(env)
    .insert(settings)
    .values({
      key: 'site',
      value: JSON.stringify(value),
      updatedAt: new Date(),
    });
}

/** The old photo stored, with its six copies, and photo mode on. */
async function seedOldPhoto() {
  await seedSite({ heroPhotoMode: true, heroPhoto: OLD });
  for (const file of COPIES)
    await env.DOCS.put(`site/hero/${OLD.id}/${file}`, 'old');
}

async function storedSite() {
  const [row] = await getDb(env)
    .select()
    .from(settings)
    .where(eq(settings.key, 'site'));
  return normalizeSiteSettings(row ? JSON.parse(row.value) : {});
}

async function keys(): Promise<string[]> {
  return (await env.DOCS.list()).objects.map((o) => o.key).sort();
}

interface UploadFields {
  photo?: File | null;
  alt?: string;
  credit?: string;
  permission?: string | null;
}

function upload(fields: UploadFields = {}) {
  const form = new FormData();
  const photo =
    fields.photo === undefined
      ? new File([new Uint8Array(64)], 'sign.jpg', { type: 'image/jpeg' })
      : fields.photo;
  if (photo) form.set('photo', photo);
  form.set('alt', fields.alt ?? 'The Valleys at Ashebrook entrance sign');
  if (fields.credit !== undefined) form.set('credit', fields.credit);
  const permission = fields.permission === undefined ? 'on' : fields.permission;
  if (permission !== null) form.set('permission', permission);
  return POST({
    request: new Request('http://localhost/api/admin/site/hero-photo', {
      method: 'POST',
      body: form,
    }),
    locals: { authContext: board },
  } as never) as Promise<Response>;
}

function json(handler: typeof PATCH, method: string, body: unknown) {
  return handler({
    request: new Request('http://localhost/api/admin/site/hero-photo', {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    locals: { authContext: board },
  } as never) as Promise<Response>;
}

describe('uploading the hero photo', () => {
  it('stores 400, 800 and 1,200 px AVIF and WebP copies, and never the original', async () => {
    const res = await upload({ credit: '  A. Neighbor ' });
    expect(res.status).toBe(201);
    const { heroPhoto } = (await res.json()) as { heroPhoto: HeroPhoto };
    expect(heroPhoto).toMatchObject({
      alt: 'The Valleys at Ashebrook entrance sign',
      credit: 'A. Neighbor',
    });
    expect(await keys()).toEqual(
      COPIES.map((file) => `site/hero/${heroPhoto.id}/${file}`),
    );
    const copy = await env.DOCS.get(`site/hero/${heroPhoto.id}/800.avif`);
    expect(await copy!.text()).toBe('image/avif 800');
    expect(copy!.httpMetadata?.contentType).toBe('image/avif');
    expect((await storedSite()).heroPhoto).toEqual(heroPhoto);
  });

  it('replaces the stored photo and deletes its copies, leaving the switch alone', async () => {
    await seedOldPhoto();
    const res = await upload();
    expect(res.status).toBe(201);
    const stored = await storedSite();
    expect(stored.heroPhoto?.id).not.toBe(OLD.id);
    expect(stored.heroPhotoMode).toBe(true);
    expect(await keys()).toEqual(
      COPIES.map((file) => `site/hero/${stored.heroPhoto!.id}/${file}`),
    );
  });

  it('does not turn photo mode on', async () => {
    await upload();
    expect((await storedSite()).heroPhotoMode).toBe(false);
  });

  it.each([
    ['a GIF', { format: 'image/gif', width: 2000 }],
    ['an SVG', { format: 'image/svg+xml', width: 2000 }],
  ])('refuses %s with 415, writing nothing', async (_, info) => {
    await seedOldPhoto();
    images.info = info;
    const res = await upload();
    expect(res.status).toBe(415);
    expect(await res.text()).toMatch(/JPEG, PNG, WebP or HEIC/);
    expect((await storedSite()).heroPhoto).toEqual(OLD);
    expect(images.outputs).toEqual([]);
  });

  it('refuses a file that is not an image with 415', async () => {
    images.info = new Error('IMAGES_INFO_ERROR 9412: not an image');
    const res = await upload();
    expect(res.status).toBe(415);
    expect(await keys()).toEqual([]);
  });

  it.each(['image/heic', 'image/heif'])(
    'accepts a HEIC photo the binding names %s',
    async (format) => {
      images.info = { format, width: 4032 };
      expect((await upload()).status).toBe(201);
    },
  );

  // HEIC is a HEIF container, as AVIF is; the local Images binding names a
  // HEIC upload `image/avif`. The upload's own name or type tells them apart.
  it.each([
    [
      'its type',
      new File([new Uint8Array(64)], 'IMG_0001', { type: 'image/heic' }),
    ],
    ['its name', new File([new Uint8Array(64)], 'IMG_0001.HEIC', { type: '' })],
  ])(
    'accepts a HEIC photo the binding names image/avif, known by %s',
    async (_, photo) => {
      images.info = { format: 'image/avif', width: 4032 };
      expect((await upload({ photo })).status).toBe(201);
    },
  );

  it('refuses an AVIF upload with 415', async () => {
    images.info = { format: 'image/avif', width: 4032 };
    const photo = new File([new Uint8Array(64)], 'sign.avif', {
      type: 'image/avif',
    });
    expect((await upload({ photo })).status).toBe(415);
    expect(images.outputs).toEqual([]);
  });

  it('refuses a file over 20 MB with 413, before reading it', async () => {
    const big = new File([new Uint8Array(20 * 1024 * 1024 + 1)], 'big.jpg', {
      type: 'image/jpeg',
    });
    const res = await upload({ photo: big });
    expect(res.status).toBe(413);
    expect(await res.text()).toMatch(/20 MB/);
    expect(images.outputs).toEqual([]);
  });

  it('accepts a file of exactly 20 MB', async () => {
    const atLimit = new File([new Uint8Array(20 * 1024 * 1024)], 'big.jpg', {
      type: 'image/jpeg',
    });
    expect((await upload({ photo: atLimit })).status).toBe(201);
  });

  it('accepts alt text of 250 characters and a credit of 100', async () => {
    const res = await upload({ alt: 'a'.repeat(250), credit: 'c'.repeat(100) });
    expect(res.status).toBe(201);
  });

  it('refuses a photo narrower than 1,200 px with 400', async () => {
    images.info = { format: 'image/png', width: 1199 };
    const res = await upload();
    expect(res.status).toBe(400);
    expect(await res.text()).toMatch(/1,200/);
    expect(images.outputs).toEqual([]);
    expect(await keys()).toEqual([]);
  });

  it('accepts a photo exactly 1,200 px wide', async () => {
    images.info = { format: 'image/webp', width: 1200 };
    expect((await upload()).status).toBe(201);
  });

  it.each([
    ['blank alt text', { alt: '   ' }, /alt text/i],
    ['no permission box', { permission: null }, /permission/i],
    ['no photo', { photo: null }, /Choose a photo/],
    ['an over-long credit', { credit: 'x'.repeat(101) }, /credit/i],
    [
      'over-long alt text',
      { alt: 'a'.repeat(251) },
      /Alt text can be at most 250 characters/,
    ],
  ])('refuses %s with 400, writing nothing', async (_, fields, message) => {
    await seedOldPhoto();
    const res = await upload(fields as UploadFields);
    expect(res.status).toBe(400);
    expect(await res.text()).toMatch(message);
    expect((await storedSite()).heroPhoto).toEqual(OLD);
    expect(images.outputs).toEqual([]);
  });

  it('refuses a body that is not a form with 400', async () => {
    const res = await POST({
      request: new Request('http://localhost/api/admin/site/hero-photo', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      }),
      locals: { authContext: board },
    } as never);
    expect(res.status).toBe(400);
  });

  it('leaves the stored photo, its copies and the switch as they were when a conversion fails', async () => {
    await seedOldPhoto();
    images.failOnOutput = 4;
    const res = await upload();
    expect(res.status).toBe(422);
    expect(await res.text()).toMatch(/could not be converted/i);
    const stored = await storedSite();
    expect(stored.heroPhoto).toEqual(OLD);
    expect(stored.heroPhotoMode).toBe(true);
    expect(await keys()).toEqual(
      COPIES.map((file) => `site/hero/${OLD.id}/${file}`),
    );
  });

  it('deletes its own copies and answers 409 when another upload landed first', async () => {
    await seedOldPhoto();
    // Another tab's upload lands while this one is being read.
    const binding = fakeBinding(images);
    mutableEnv.IMAGES = {
      ...binding,
      async info(stream: ReadableStream) {
        const info = await binding.info(stream);
        await env.DATABASE.prepare(
          `UPDATE settings SET value = json_set(value, '$.heroPhoto.id', '9c3e1d7f-2a5b-4c8e-9f60-1b2d3e4f5a6b')`,
        ).run();
        return info;
      },
    };
    const res = await upload();
    expect(res.status).toBe(409);
    expect((await storedSite()).heroPhoto?.id).toBe(
      '9c3e1d7f-2a5b-4c8e-9f60-1b2d3e4f5a6b',
    );
    // Only the old copies: the losing upload removed its own.
    expect(await keys()).toEqual(
      COPIES.map((file) => `site/hero/${OLD.id}/${file}`),
    );
  });
});

describe('editing the alt text and credit', () => {
  it('changes them without a new upload', async () => {
    await seedOldPhoto();
    const res = await json(PATCH, 'PATCH', {
      id: OLD.id,
      alt: ' The sign at dusk ',
      credit: '',
    });
    expect(res.status).toBe(204);
    expect((await storedSite()).heroPhoto).toEqual({
      id: OLD.id,
      alt: 'The sign at dusk',
      credit: '',
    });
    expect(await keys()).toHaveLength(6);
  });

  it('refuses blank alt text with 400', async () => {
    await seedOldPhoto();
    const res = await json(PATCH, 'PATCH', { id: OLD.id, alt: ' ' });
    expect(res.status).toBe(400);
    expect((await storedSite()).heroPhoto).toEqual(OLD);
  });

  it('answers 409 for a photo that is no longer the stored one', async () => {
    await seedOldPhoto();
    const res = await json(PATCH, 'PATCH', {
      id: '9c3e1d7f-2a5b-4c8e-9f60-1b2d3e4f5a6b',
      alt: 'Another sign',
    });
    expect(res.status).toBe(409);
    expect((await storedSite()).heroPhoto).toEqual(OLD);
  });
});

describe('removing the hero photo', () => {
  it('deletes the copies and clears the alt text and credit, keeping the switch', async () => {
    await seedOldPhoto();
    const res = await json(DELETE, 'DELETE', { id: OLD.id });
    expect(res.status).toBe(204);
    const stored = await storedSite();
    expect(stored.heroPhoto).toBeNull();
    expect(stored.heroPhotoMode).toBe(true);
    expect(await keys()).toEqual([]);
  });

  it('answers 409, deleting nothing, for a photo that is no longer the stored one', async () => {
    await seedOldPhoto();
    const res = await json(DELETE, 'DELETE', {
      id: '9c3e1d7f-2a5b-4c8e-9f60-1b2d3e4f5a6b',
    });
    expect(res.status).toBe(409);
    expect((await storedSite()).heroPhoto).toEqual(OLD);
    expect(await keys()).toHaveLength(6);
  });
});

describe('the write freeze', () => {
  afterEach(async () => {
    await env.DATABASE.exec(
      "DELETE FROM cutover_settings WHERE key = 'write_freeze'",
    );
  });

  it('holds back an upload, an edit and a removal with 503', async () => {
    await seedOldPhoto();
    await env.DATABASE.exec(
      "INSERT INTO cutover_settings (key, value, updated_at) VALUES ('write_freeze', 'on', 1)",
    );
    expect((await upload()).status).toBe(503);
    expect(
      (await json(PATCH, 'PATCH', { id: OLD.id, alt: 'Changed' })).status,
    ).toBe(503);
    expect((await json(DELETE, 'DELETE', { id: OLD.id })).status).toBe(503);
    expect((await storedSite()).heroPhoto).toEqual(OLD);
    expect(await keys()).toHaveLength(6);
    expect(images.outputs).toEqual([]);
  });
});

describe('the Site Settings PUT and the hero photo', () => {
  function put(body: unknown) {
    return PUT({
      request: new Request('http://localhost/api/admin/site', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
      locals: { authContext: board },
    } as never) as Promise<Response>;
  }

  it('saves the photo mode switch', async () => {
    await seedOldPhoto();
    expect((await put({ heroPhotoMode: false })).status).toBe(204);
    expect((await storedSite()).heroPhotoMode).toBe(false);
  });

  it('keeps the stored photo whatever a stale form sends for it', async () => {
    await seedOldPhoto();
    await put({ heroPhotoMode: true, heroPhoto: null });
    expect((await storedSite()).heroPhoto).toEqual(OLD);
    await put({
      heroPhotoMode: true,
      heroPhoto: { ...OLD, id: '9c3e1d7f-2a5b-4c8e-9f60-1b2d3e4f5a6b' },
    });
    expect((await storedSite()).heroPhoto).toEqual(OLD);
  });

  it('cannot store a photo on a first-ever save', async () => {
    await put({ heroPhotoMode: true, heroPhoto: OLD });
    const stored = await storedSite();
    expect(stored.heroPhotoMode).toBe(true);
    expect(stored.heroPhoto).toBeNull();
  });
});
