import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { requireBoard } from '../../../../server/authz/api-guards';
import { readJson, stringField } from '../../../../server/http';
import {
  HERO_PHOTO_MAX_BYTES,
  HERO_PHOTO_MAX_SIZE_TEXT,
  HERO_PHOTO_MIN_WIDTH,
  HERO_PHOTO_MIN_WIDTH_TEXT,
  parseHeroPhotoText,
} from '../../../../lib/hero-photo';
import type { HeroPhoto } from '../../../../lib/types';
import {
  convertHeroPhoto,
  deleteHeroCopies,
  editHeroPhotoText,
  inspectHeroPhoto,
  storeHeroCopies,
  storedHeroPhotoId,
  swapHeroPhoto,
  type HeroCopy,
} from '../../../../server/site/hero-photo';

export const prerender = false;

/**
 * The home hero's photo (#742), board-only. The Site Settings island sends
 * all three; photo mode itself is the `heroPhotoMode` field of the Site
 * Settings `PUT`, and none of these touches it.
 *
 * `POST` is a multipart upload: `photo` (JPEG, PNG, WebP or HEIC, at most
 * 20 MB, at least 1,200 px wide), `alt` (required), `credit` (optional) and
 * `permission` (required, never stored). The Images binding converts it to
 * six copies, which are stored before the settings name them, so the page
 * never points at a missing copy; the original is never stored. The swap is a
 * compare-and-swap on the photo stored when the upload began, and only once
 * it lands are the previous photo's copies deleted. A failure at any step
 * leaves the stored photo, its copies and the switch as they were.
 */
export const POST: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return new Response('Send the photo as a form upload.', { status: 400 });
  }
  const photo = form.get('photo');
  if (!(photo instanceof File) || photo.size === 0)
    return new Response('Choose a photo to upload.', { status: 400 });
  if (form.get('permission') !== 'on')
    return new Response(
      'Confirm you have the photographer’s permission to use this photo.',
      { status: 400 },
    );
  const text = parseHeroPhotoText(form.get('alt'), form.get('credit'));
  if (!text.ok) return new Response(text.error, { status: 400 });
  // Refused before the binding reads a byte of it.
  if (photo.size > HERO_PHOTO_MAX_BYTES)
    return new Response(
      `The photo can be at most ${HERO_PHOTO_MAX_SIZE_TEXT}.`,
      { status: 413 },
    );

  const expectedId = await storedHeroPhotoId(env.DATABASE);
  const info = await inspectHeroPhoto(env.IMAGES, photo);
  if (!info)
    return new Response('Upload a JPEG, PNG, WebP or HEIC photo.', {
      status: 415,
    });
  if (info.width < HERO_PHOTO_MIN_WIDTH)
    return new Response(
      `The photo must be at least ${HERO_PHOTO_MIN_WIDTH_TEXT} pixels wide; this one is ${info.width}.`,
      { status: 400 },
    );

  let copies: HeroCopy[];
  try {
    copies = await convertHeroPhoto(env.IMAGES, photo);
  } catch (error) {
    console.error('hero photo conversion failed', error);
    return new Response(
      'The photo could not be converted. Try another copy of it, such as a JPEG; the current photo is unchanged.',
      { status: 422 },
    );
  }

  const heroPhoto: HeroPhoto = {
    id: crypto.randomUUID(),
    alt: text.alt,
    credit: text.credit,
  };
  try {
    await storeHeroCopies(env.DOCS, heroPhoto.id, copies);
  } catch (error) {
    console.error('hero photo store failed', error);
    return new Response(
      'The photo could not be saved; the current photo is unchanged.',
      { status: 500 },
    );
  }
  if (!(await swapHeroPhoto(env.DATABASE, expectedId, heroPhoto))) {
    await deleteHeroCopies(env.DOCS, heroPhoto.id);
    return new Response(
      'The hero photo was changed by someone else — reload and try again.',
      { status: 409 },
    );
  }
  // Best effort: a leftover copy under site/hero/ is never served by name
  // again, and costs only its bytes.
  if (expectedId) {
    await deleteHeroCopies(env.DOCS, expectedId).catch((error: unknown) =>
      console.error('hero photo cleanup failed', expectedId, error),
    );
  }
  return Response.json({ heroPhoto }, { status: 201 });
};

/** `PATCH { id, alt, credit }`: edits the stored photo's text, no upload. */
export const PATCH: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const parsed = await readJson(request);
  if (!parsed.ok) return new Response('Malformed JSON body', { status: 400 });
  const id = stringField(parsed.value, 'id');
  if (!id) return new Response('id is required', { status: 400 });
  const body = (parsed.value ?? {}) as Record<string, unknown>;
  const text = parseHeroPhotoText(body.alt, body.credit);
  if (!text.ok) return new Response(text.error, { status: 400 });
  if (!(await editHeroPhotoText(env.DATABASE, id, text.alt, text.credit)))
    return new Response(
      'That is no longer the hero photo — reload and try again.',
      { status: 409 },
    );
  return new Response(null, { status: 204 });
};

/**
 * `DELETE { id }`: removes the stored photo. The settings stop naming it
 * first, then its copies are deleted, so the page never points at a missing
 * copy. The switch is left alone, so the seasonal hero comes back at once.
 */
export const DELETE: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const parsed = await readJson(request);
  if (!parsed.ok) return new Response('Malformed JSON body', { status: 400 });
  const id = stringField(parsed.value, 'id');
  if (!id) return new Response('id is required', { status: 400 });
  if (!(await swapHeroPhoto(env.DATABASE, id, null)))
    return new Response(
      'That is no longer the hero photo — reload and try again.',
      { status: 409 },
    );
  await deleteHeroCopies(env.DOCS, id).catch((error: unknown) =>
    console.error('hero photo cleanup failed', id, error),
  );
  return new Response(null, { status: 204 });
};
