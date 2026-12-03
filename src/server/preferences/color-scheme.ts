import {
  COLOR_SCHEME_COOKIE,
  COLOR_SCHEME_MAX_AGE,
  parseColorSchemeChoice,
  type ColorSchemeChoice,
} from '../../lib/color-scheme';
import { sameOriginError } from '../authz/voting-guards';
import { writeFreezeError } from '../authz/write-freeze';

/**
 * `POST /api/preferences/color-scheme` (#720, decided on #664): save or clear
 * the visitor's day/dusk choice.
 *
 * Open to anonymous callers and outside every gated namespace, so these checks
 * are the only layer, in this order:
 *
 *  1. the write freeze (`503`): the default policy, with no exemption. During
 *     a freeze the choice is not saved, though the script still repaints;
 *  2. an exact Origin (`403`), the same check as live voting;
 *  3. the `application/x-www-form-urlencoded` media type (`415`), as every
 *     route here answers a wrong media type;
 *  4. a small body whose `scheme` is `light`, `dark` or `system` (`400`).
 *
 * Without JavaScript it answers `303` to the `return` field, accepted only as
 * a same-origin path; with `Accept: application/json` it answers `204`.
 */

/** Far longer than any form the control sends (about 60 characters). */
const MAX_BODY_LENGTH = 2048;

const badRequest = () =>
  new Response('Bad request', {
    status: 400,
    headers: { 'cache-control': 'no-store' },
  });

export async function handleColorSchemePost(
  env: Env,
  request: Request,
): Promise<Response> {
  const frozen = await writeFreezeError(env, request);
  if (frozen) return frozen;

  const originError = sameOriginError(request);
  if (originError) return originError;

  if (mediaType(request) !== 'application/x-www-form-urlencoded')
    return new Response('Unsupported media type', { status: 415 });

  const fields = await readForm(request);
  if (!fields) return badRequest();
  const scheme = parseColorSchemeChoice(fields.get('scheme'));
  if (!scheme) return badRequest();

  const headers = new Headers({
    'cache-control': 'no-store',
    'set-cookie': schemeCookie(scheme),
  });
  if (wantsJson(request)) return new Response(null, { status: 204, headers });
  headers.set('location', returnPath(fields.get('return'), request.url));
  return new Response(null, { status: 303, headers });
}

function mediaType(request: Request): string | undefined {
  return request.headers
    .get('content-type')
    ?.split(';', 1)[0]
    ?.trim()
    .toLowerCase();
}

/** The form fields, or null for a body too long to be the control's. A
 * declared length over the limit is refused before the body is read. */
async function readForm(request: Request): Promise<URLSearchParams | null> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > MAX_BODY_LENGTH) return null;
  const text = await request.text();
  if (text.length > MAX_BODY_LENGTH) return null;
  return new URLSearchParams(text);
}

function schemeCookie(scheme: ColorSchemeChoice): string {
  // `__Host-` requires Secure and Path=/ and forbids Domain.
  const attributes = 'Path=/; Secure; HttpOnly; SameSite=Lax';
  return scheme === 'system'
    ? `${COLOR_SCHEME_COOKIE}=; Max-Age=0; ${attributes}`
    : `${COLOR_SCHEME_COOKIE}=${scheme}; Max-Age=${COLOR_SCHEME_MAX_AGE}; ${attributes}`;
}

function wantsJson(request: Request): boolean {
  return (request.headers.get('accept') ?? '')
    .split(',')
    .some(
      (type) =>
        type.split(';', 1)[0]!.trim().toLowerCase() === 'application/json',
    );
}

/**
 * Where the no-JavaScript form returns to: a same-origin path (a leading `/`,
 * never `//` or `/\`), else `/`. The candidate is also resolved against the
 * request's origin, since the URL parser drops tabs and newlines (`/\t/x`
 * becomes `//x`), and only the resolved path and query are sent back. That
 * resolved path is checked again: removing dot segments can turn `/.//x` or
 * `/a/..//x` into `//x`, which a browser reads as another host.
 */
function returnPath(value: string | null, requestUrl: string): string {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.startsWith('/\\')
  )
    return '/';
  const origin = new URL(requestUrl).origin;
  let resolved: URL;
  try {
    resolved = new URL(value, origin);
  } catch {
    return '/';
  }
  if (resolved.origin !== origin || resolved.pathname.startsWith('//'))
    return '/';
  return `${resolved.pathname}${resolved.search}`;
}
