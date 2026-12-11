import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import {
  HERO_PHOTO_FORMATS,
  HERO_PHOTO_WIDTHS,
  heroPhotoPrefix,
  isHeroPhotoId,
  type HeroPhotoExtension,
} from '../../../../lib/hero-photo';
import {
  HERO_PHOTO_CACHE_CONTROL,
  storedHeroPhotoId,
} from '../../../../server/site/hero-photo';

export const prerender = false;

/** `800.avif`: one of the widths, in one of the formats. */
const FILE = new RegExp(
  `^(${HERO_PHOTO_WIDTHS.join('|')})\\.(${Object.keys(HERO_PHOTO_FORMATS).join('|')})$`,
);

/**
 * The home hero photo's copies (#742), public like the home page that shows
 * them. Only the six names an upload writes are served, and only for the
 * photo stored now, so nothing else in the bucket is reachable from here and
 * a removed photo stops being served even if deleting its copies failed. Each
 * upload gets a new id, so a copy never changes and is cached for a year.
 */
export const GET: APIRoute = async ({ params }) => {
  const id = params.id ?? '';
  const match = FILE.exec(params.file ?? '');
  if (!isHeroPhotoId(id) || !match)
    return new Response('Not Found', { status: 404 });
  if ((await storedHeroPhotoId(env.DATABASE)) !== id)
    return new Response('Not Found', { status: 404 });
  const object = await env.DOCS.get(heroPhotoPrefix(id) + match[0]);
  if (!object) return new Response('Not Found', { status: 404 });
  return new Response(object.body, {
    headers: {
      'content-type': HERO_PHOTO_FORMATS[match[2] as HeroPhotoExtension],
      'cache-control': HERO_PHOTO_CACHE_CONTROL,
      'x-content-type-options': 'nosniff',
      etag: object.httpEtag,
    },
  });
};
