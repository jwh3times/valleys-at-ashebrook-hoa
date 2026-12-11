// The home hero's photo mode (#742): the names, limits and URLs the home
// page, the admin island and the hero-photo routes share. Pure, so it is
// usable on the server, in the island and in unit tests.
import type { HeroPhoto, SiteSettings } from './types';

/** The widths each upload is converted to, smallest first. */
export const HERO_PHOTO_WIDTHS = [400, 800, 1200] as const;
export type HeroPhotoWidth = (typeof HERO_PHOTO_WIDTHS)[number];

/** The formats each width is written in: AVIF, with WebP as the fallback. */
export const HERO_PHOTO_FORMATS = {
  avif: 'image/avif',
  webp: 'image/webp',
} as const;
export type HeroPhotoExtension = keyof typeof HERO_PHOTO_FORMATS;

/** The largest upload accepted: 20 MB. */
export const HERO_PHOTO_MAX_BYTES = 20 * 1024 * 1024;
/** The narrowest upload accepted, so the largest copy is never enlarged. */
export const HERO_PHOTO_MIN_WIDTH = 1200;
/** The two limits as the form and the refusals say them: "20 MB", "1,200". */
export const HERO_PHOTO_MAX_SIZE_TEXT = `${HERO_PHOTO_MAX_BYTES / (1024 * 1024)} MB`;
export const HERO_PHOTO_MIN_WIDTH_TEXT =
  HERO_PHOTO_MIN_WIDTH.toLocaleString('en-US');
/** The upload types accepted, as the Images binding names them. */
export const HERO_PHOTO_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
] as const;

/** The alt text the upload form starts with. */
export const HERO_PHOTO_DEFAULT_ALT = 'The Valleys at Ashebrook entrance sign';
/** The longest alt text kept, in characters. */
export const HERO_PHOTO_ALT_MAX = 250;
/** The longest credit kept, in characters. */
export const HERO_PHOTO_CREDIT_MAX = 100;

/** The hero's eyebrow in photo mode, in day and dusk. */
export const HERO_PHOTO_EYEBROW = 'Raleigh, North Carolina';

/** A hero photo's id: the random UUID its upload was given. */
const HERO_PHOTO_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Whether `id` has the shape of a hero photo's id, so it is safe in a key. */
export function isHeroPhotoId(id: string): boolean {
  return HERO_PHOTO_ID.test(id);
}

/**
 * A stored `heroPhoto` as the pages read it: null unless it carries an id of
 * the right shape and alt text, so a damaged value shows the seasonal hero.
 */
export function normalizeHeroPhoto(raw: unknown): HeroPhoto | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !isHeroPhotoId(r.id)) return null;
  if (typeof r.alt !== 'string' || r.alt.trim() === '') return null;
  return {
    id: r.id,
    alt: r.alt,
    credit: typeof r.credit === 'string' ? r.credit : '',
  };
}

/** The R2 prefix one photo's copies sit under. The orphan sweep never lists `site/`. */
export function heroPhotoPrefix(id: string): string {
  return `site/hero/${id}/`;
}

/** The file name of one copy, as stored and served: `800.avif`. */
export function heroPhotoFile(
  width: HeroPhotoWidth,
  extension: HeroPhotoExtension,
): string {
  return `${width}.${extension}`;
}

/** The same-origin URL one copy is served at. */
export function heroPhotoUrl(
  id: string,
  width: HeroPhotoWidth,
  extension: HeroPhotoExtension,
): string {
  return `/media/hero/${id}/${heroPhotoFile(width, extension)}`;
}

/** A `srcset` naming every width of one format. */
export function heroPhotoSrcset(
  id: string,
  extension: HeroPhotoExtension,
): string {
  return HERO_PHOTO_WIDTHS.map(
    (width) => `${heroPhotoUrl(id, width, extension)} ${width}w`,
  ).join(', ');
}

/** The photo the hero shows: the stored one while photo mode is on, else none. */
export function shownHeroPhoto(
  site: Pick<SiteSettings, 'heroPhotoMode' | 'heroPhoto'>,
): HeroPhoto | null {
  return site.heroPhotoMode ? site.heroPhoto : null;
}

/** Characters as a reader counts them, not UTF-16 code units. */
const charCount = (s: string) => Array.from(s).length;

/**
 * The alt text and credit a hero-photo write sent, trimmed, or what is wrong
 * with them. Alt text is required; the credit may be blank.
 */
export function parseHeroPhotoText(
  alt: unknown,
  credit: unknown,
): { ok: true; alt: string; credit: string } | { ok: false; error: string } {
  const altText = typeof alt === 'string' ? alt.trim() : '';
  if (altText === '')
    return { ok: false, error: 'Describe the photo in the alt text.' };
  if (charCount(altText) > HERO_PHOTO_ALT_MAX)
    return {
      ok: false,
      error: `Alt text can be at most ${HERO_PHOTO_ALT_MAX} characters.`,
    };
  if (credit !== undefined && credit !== null && typeof credit !== 'string')
    return { ok: false, error: 'The credit must be text.' };
  const creditText = typeof credit === 'string' ? credit.trim() : '';
  if (charCount(creditText) > HERO_PHOTO_CREDIT_MAX)
    return {
      ok: false,
      error: `The credit can be at most ${HERO_PHOTO_CREDIT_MAX} characters.`,
    };
  return { ok: true, alt: altText, credit: creditText };
}
