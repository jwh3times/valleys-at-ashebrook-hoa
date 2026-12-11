// The home hero's photo (#742): converting an upload with the Images binding,
// keeping its copies in R2 under `site/hero/<id>/`, and recording which photo
// is current in the `site` settings. The routes in
// `src/pages/api/admin/site/hero-photo.ts` order these steps so that a failure
// at any point leaves the stored photo, its copies and the switch as they were.
import {
  HERO_PHOTO_FORMATS,
  HERO_PHOTO_TYPES,
  HERO_PHOTO_WIDTHS,
  heroPhotoFile,
  heroPhotoPrefix,
  isHeroPhotoId,
  type HeroPhotoExtension,
} from '../../lib/hero-photo';
import { DEFAULT_SITE_SETTINGS, type HeroPhoto } from '../../lib/types';

/** One converted copy, ready to store. */
export interface HeroCopy {
  file: string;
  contentType: string;
  bytes: ArrayBuffer;
}

/** A new id per upload is what lets the copies be cached for a year. */
export const HERO_PHOTO_CACHE_CONTROL = 'public, max-age=31536000, immutable';

/** An upload that says it is HEIC, by its type or its name. */
function declaredHeic(file: File): boolean {
  return /^image\/hei[cf]$/.test(file.type) || /\.hei[cf]$/i.test(file.name);
}

/**
 * Whether the Images binding's reading of an upload is an accepted type.
 * HEIC is a HEIF container, as AVIF is, so the binding may name a HEIC
 * upload `image/heic`, `image/heif` or `image/avif` (the local binding does
 * the last); `image/avif` is accepted only from an upload that says it is
 * HEIC, so an AVIF upload is still refused.
 */
function acceptedFormat(format: string, file: File): boolean {
  if ((HERO_PHOTO_TYPES as readonly string[]).includes(format)) return true;
  if (format === 'image/heif') return true;
  return format === 'image/avif' && declaredHeic(file);
}

/**
 * The upload's width as the Images binding reads it, or null when it is not
 * an image or not one of the accepted types.
 */
export async function inspectHeroPhoto(
  images: ImagesBinding,
  file: File,
): Promise<{ width: number } | null> {
  let info: ImageInfoResponse;
  try {
    info = await images.info(file.stream());
  } catch {
    return null;
  }
  if (!acceptedFormat(info.format, file) || !('width' in info)) return null;
  return { width: info.width };
}

/**
 * Every copy of the upload: each width in AVIF and WebP. The spec's
 * `metadata: 'none'` is not an option the binding takes, and needs none:
 * Cloudflare keeps EXIF only in JPEG output ("for all other output formats,
 * all metadata will always be discarded"), so location and camera data never
 * survive, and it applies the EXIF orientation before discarding it. Throws
 * when any conversion fails; nothing has been stored by then.
 */
export async function convertHeroPhoto(
  images: ImagesBinding,
  file: Blob,
): Promise<HeroCopy[]> {
  const copies: HeroCopy[] = [];
  for (const width of HERO_PHOTO_WIDTHS) {
    for (const [extension, format] of Object.entries(HERO_PHOTO_FORMATS)) {
      const result = await images
        .input(file.stream())
        .transform({ width })
        .output({ format });
      copies.push({
        file: heroPhotoFile(width, extension as HeroPhotoExtension),
        contentType: format,
        bytes: await new Response(result.image()).arrayBuffer(),
      });
    }
  }
  return copies;
}

/**
 * Writes the copies under the photo's prefix. When a write fails, removes
 * what it wrote and throws, so no partial set is left behind.
 */
export async function storeHeroCopies(
  docs: R2Bucket,
  id: string,
  copies: HeroCopy[],
): Promise<void> {
  try {
    for (const copy of copies) {
      await docs.put(heroPhotoPrefix(id) + copy.file, copy.bytes, {
        httpMetadata: {
          contentType: copy.contentType,
          cacheControl: HERO_PHOTO_CACHE_CONTROL,
        },
      });
    }
  } catch (error) {
    await deleteHeroCopies(docs, id).catch(() => undefined);
    throw error;
  }
}

/** Deletes every copy of one photo. An id of the wrong shape deletes nothing. */
export async function deleteHeroCopies(
  docs: R2Bucket,
  id: string,
): Promise<void> {
  if (!isHeroPhotoId(id)) return;
  const listed = await docs.list({ prefix: heroPhotoPrefix(id) });
  const keys = listed.objects.map((o) => o.key);
  if (keys.length > 0) await docs.delete(keys);
}

/**
 * The id of the photo stored now, as stored, or '' when none is. Read raw
 * rather than through `normalizeSiteSettings`, so a damaged value is still
 * what the swap below compares against, and can be replaced.
 */
export async function storedHeroPhotoId(db: D1Database): Promise<string> {
  const row = await db
    .prepare(
      `SELECT CASE WHEN json_valid(value)
         THEN json_extract(value, '$.heroPhoto.id') END AS id
       FROM settings WHERE key = 'site'`,
    )
    .first<{ id: unknown }>();
  return typeof row?.id === 'string' ? row.id : '';
}

/**
 * Makes `next` the stored photo (null removes it) only if the photo stored
 * now is still `expectedId` ('' for none); the switch is never touched. One
 * batch: a defaults seed, so a site that has never saved its settings has a
 * row to swap on, then the compare-and-swap. Returns whether it swapped.
 */
export async function swapHeroPhoto(
  db: D1Database,
  expectedId: string,
  next: HeroPhoto | null,
): Promise<boolean> {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const [, swap] = await db.batch([
    db
      .prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES ('site', ?, ?)
         ON CONFLICT(key) DO NOTHING`,
      )
      .bind(JSON.stringify(DEFAULT_SITE_SETTINGS), nowSeconds),
    db
      .prepare(
        `UPDATE settings
         SET value = json_set(value, '$.heroPhoto', json(?)), updated_at = ?
         WHERE key = 'site'
           AND json_valid(value)
           AND COALESCE(json_extract(value, '$.heroPhoto.id'), '') = ?`,
      )
      .bind(JSON.stringify(next), nowSeconds, expectedId),
  ]);
  return swap.meta.changes === 1;
}

/**
 * Changes the stored photo's alt text and credit, only while `id` is still
 * the stored photo. Returns whether it did.
 */
export async function editHeroPhotoText(
  db: D1Database,
  id: string,
  alt: string,
  credit: string,
): Promise<boolean> {
  const result = await db
    .prepare(
      `UPDATE settings
       SET value = json_set(value, '$.heroPhoto.alt', ?, '$.heroPhoto.credit', ?),
           updated_at = ?
       WHERE key = 'site'
         AND json_valid(value)
         AND json_extract(value, '$.heroPhoto.id') = ?`,
    )
    .bind(alt, credit, Math.floor(Date.now() / 1000), id)
    .run();
  return result.meta.changes === 1;
}
