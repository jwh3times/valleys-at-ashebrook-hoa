// defineMiddleware is an identity function at runtime; avoid the astro:middleware
// virtual module so this file can be imported in both the Astro build and the
// Cloudflare Workers-pool Vitest tests (which do not have astro:middleware available).
import type { MiddlewareHandler } from 'astro';
import { env } from 'cloudflare:workers';
import { getAuthContext } from './server/authz/context';
import { associationDateIso } from './lib/format';
import {
  jsonContentError,
  sameOriginError,
} from './server/authz/voting-guards';
import { writeFreezeError } from './server/authz/write-freeze';
import { routedPathname } from './server/authz/request-path';
import { getSiteSettings } from './server/content/settings';
import { DEFAULT_SITE_SETTINGS } from './lib/types';
import { lotRecordsVisible } from './server/lot-records/gate';
import { adminSignInLocation } from './server/authz/admin-page';

// Enumerated from the code's external dependencies plus what Cloudflare's edge
// injects: Turnstile (script+frame), Web3Forms (connect), and the Cloudflare Web Analytics beacon
// (static.cloudflareinsights.com script; it reports same-origin to /cdn-cgi/rum
// on the proxied domain, so 'self' covers the beacon, and cloudflareinsights.com
// is allowed for the non-proxied/edge case). Enforced (not Report-Only) after
// auditing every resource against these directives. Inline scripts receive a
// fresh nonce below; inline styles retain 'unsafe-inline' because React emits
// style attributes that a nonce cannot authorize. To temporarily revert if a
// new third-party resource is added, swap the header name back to
// `Content-Security-Policy-Report-Only` while updating the list.
const SCRIPT_SRC =
  "script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com";
// The calendar page reads the Association Calendar on the server (#736), so
// no page frames Google Calendar any more.
const FRAME_SRC = 'frame-src https://challenges.cloudflare.com';

const cspWith = (scriptSrc: string, frameSrc: string) =>
  [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self' https://api.web3forms.com https://cloudflareinsights.com",
    frameSrc,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

const CSP = cspWith(SCRIPT_SRC, FRAME_SRC);

// #290 slice 3: the admin panel opens Google Picker, which loads its script
// from apis.google.com and renders in a docs.google.com frame that may navigate
// to Google sign-in. Only /admin responses carry these origins; public pages
// keep the audited policy above. The set is Google's documented one, not yet
// measured in production: the operator checks the browser console for CSP
// errors when first opening the Picker (spec decision 9).
const ADMIN_CSP = cspWith(
  `${SCRIPT_SRC} https://apis.google.com`,
  `${FRAME_SRC} https://docs.google.com https://accounts.google.com`,
);

/** The admin panel's pages, matched by whole segment (not /administrators). */
function isAdminPage(path: string): boolean {
  return path === '/admin' || path.startsWith('/admin/');
}

/**
 * True for the board-only API surface. Matched exactly rather than by bare
 * prefix so a future sibling like /api/administrators is not silently gated
 * (and, more importantly, so nobody assumes a prefix match is enough and names
 * a public route into the trap).
 */
function isAdminApi(path: string): boolean {
  return path === '/api/admin' || path.startsWith('/api/admin/');
}

/**
 * The homeowner-write API surface. Same exact-prefix caution as isAdminApi.
 */
function isMemberApi(path: string): boolean {
  return path === '/api/member' || path.startsWith('/api/member/');
}

/**
 * Whether the member payments surface (ADR 0025) is hidden for this request:
 * every path under it needs `officialMode` and `lotRecordsEnabled`, since a
 * payment lands on the Lot's dues ledger, and STARTING one (a `POST` to the
 * collection) needs `onlinePaymentsEnabled` too. Reading and chasing a payment
 * already in flight stays live with that flag off. Each route also checks its
 * own gate; this is the backstop.
 */
function memberPaymentsHidden(
  path: string,
  method: string,
  site: App.Locals['site'],
): boolean {
  const collection = '/api/member/payments';
  if (path !== collection && !path.startsWith(collection + '/')) return false;
  if (!lotRecordsVisible(site)) return true;
  return (
    path === collection && method === 'POST' && !site.onlinePaymentsEnabled
  );
}

/**
 * The live homeowner-voting API surface. Kept separate from isMemberApi so
 * proxy routes remain available whenever official mode is on, independent of
 * the live-voting feature flag.
 */
function isVotingApi(path: string): boolean {
  return path === '/api/vote' || path.startsWith('/api/vote/');
}

function applySecurityHeaders(headers: Headers, path: string): void {
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', 'DENY');
  headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=()',
  );
  // One audited policy owns every route. A route-local header must not be able
  // to omit a baseline directive or reintroduce script 'unsafe-inline'.
  headers.set('Content-Security-Policy', isAdminPage(path) ? ADMIN_CSP : CSP);
}

function generateCspNonce(): string {
  // CSP Level 3 recommends at least 128 unpredictable bits and a fresh value
  // for every transmitted policy. Sixteen random bytes satisfy both here.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

function addScriptNonce(policy: string, nonce: string): string {
  const directives = policy
    .split(';')
    .map((directive) => directive.trim())
    .filter(Boolean);
  const scriptDirective = directives.findIndex(
    (directive) => directive.split(/\s+/, 1)[0] === 'script-src',
  );
  const nonceSource = `'nonce-${nonce}'`;

  if (scriptDirective === -1) {
    directives.push(`script-src ${nonceSource}`);
  } else {
    directives[scriptDirective] += ` ${nonceSource}`;
  }

  return directives.join('; ');
}

function authorizePageScripts(response: Response): Response {
  if (!response.headers.get('content-type')?.includes('text/html')) {
    return response;
  }

  const policy = response.headers.get('Content-Security-Policy');
  if (!policy) return response;

  // Always replace the policy's nonce on this pass. Astro can route a response
  // through middleware more than once (notably for its internal 404 rewrite),
  // so the outermost pass must leave one fresh, unambiguous nonce source.
  const nonce = generateCspNonce();
  response.headers.set(
    'Content-Security-Policy',
    addScriptNonce(policy, nonce),
  );

  // Cloudflare JavaScript Detections runs after this Worker. It parses the
  // nonce from the response header and adds it to the scripts it injects at the
  // edge; this rewriter covers the scripts already present in Astro's HTML.
  return new HTMLRewriter()
    .on('script', {
      element(element) {
        element.setAttribute('nonce', nonce);
      },
    })
    .transform(response);
}

function finalizeResponse(response: Response, path: string): Response {
  applySecurityHeaders(response.headers, path);
  return authorizePageScripts(response);
}

export const onRequest: MiddlewareHandler = async (context, next) => {
  // The path Astro will ROUTE to, not the one on the wire: `/api/%61dmin/roles`
  // reaches the admin handler, and a backstop that classified the raw string
  // would wave it through as an unnamed path.
  const path = routedPathname(context.url.pathname);
  // One authority for "today" per request, shared by both branches below.
  const associationDay = associationDateIso();

  if (isVotingApi(path)) {
    // Voting's request-order contract runs before session resolution: feature
    // flags, the write freeze, exact Origin, JSON media type, authentication,
    // then role. The route repeats the same checks through requireVotingApi
    // because direct handler tests and other callers do not pass through
    // middleware.
    context.locals.site = await getSiteSettings(env);
    let response: Response;
    if (
      !context.locals.site.officialMode ||
      !context.locals.site.liveVotingEnabled
    ) {
      response = new Response('Not found', { status: 404 });
    } else {
      const requestError =
        (await writeFreezeError(env, context.request)) ??
        sameOriginError(context.request) ??
        jsonContentError(context.request);
      if (requestError) {
        response = requestError;
      } else {
        const ctx = await getAuthContext(context.request, env, associationDay);
        context.locals.authContext = ctx;
        if (!ctx) {
          response = new Response('Unauthorized', { status: 401 });
        } else if (!ctx.capabilities.has('member')) {
          response = new Response('Forbidden', { status: 403 });
        } else {
          response = await next();
        }
      }
    }
    return finalizeResponse(response, path);
  }

  const ctx = await getAuthContext(context.request, env, associationDay);
  context.locals.authContext = ctx;

  // Surface site settings (incl. officialMode) to page renders. Skip the DB read
  // for most API/file routes, which do not render chrome — they get inert
  // defaults. The homeowner-write surface is the exception: the backstop below
  // gates on the real feature flags, so it needs the real settings here too.
  // The per-route guards still re-read settings themselves rather than trusting
  // this value — a deliberate double read, since a guard must not be spoofable
  // by whatever a caller managed to put on locals.
  context.locals.site =
    path.startsWith('/api') && !isMemberApi(path)
      ? { ...DEFAULT_SITE_SETTINGS }
      : await getSiteSettings(env);

  let response: Response;
  if (isAdminApi(path)) {
    // Production backstop for the whole board-only API surface. Every handler
    // under src/pages/api/admin/ also calls requireBoard itself, and that stays
    // the tested layer — the Workers pool invokes handlers directly and never
    // runs middleware. This exists so a route shipped without its guard is not
    // exposed in the meantime. Mirrors requireBoard's codes exactly: the write
    // freeze is 503 on mutating verbs only (reads stay live), anonymous is 401,
    // an authenticated non-board caller is 403.
    const frozen = await writeFreezeError(env, context.request);
    if (frozen) {
      response = frozen;
    } else if (!ctx) {
      response = new Response('Unauthorized', { status: 401 });
    } else if (!ctx.capabilities.has('board')) {
      response = new Response('Forbidden', { status: 403 });
    } else {
      response = await next();
    }
  } else if (isMemberApi(path)) {
    // Production backstop for the homeowner-write surface, mirroring the
    // admin-API backstop above and the per-route guard codes: disabled
    // surfaces are 404 (never advertise them), a frozen site is 503 on every
    // verb here, anonymous is 401, and a visitor-role caller is 403. Every
    // handler under src/pages/api/member/ also calls requireMemberApi; this
    // exists so a route shipped without its guard is not exposed in the
    // meantime.
    if (
      !context.locals.site.officialMode ||
      memberPaymentsHidden(path, context.request.method, context.locals.site)
    ) {
      response = new Response('Not found', { status: 404 });
    } else {
      // Nested rather than another `else if` so the freeze read happens only
      // once the surface is known to exist — a mode-off site must not pay a D1
      // read to answer 404.
      const frozen = await writeFreezeError(env, context.request);
      if (frozen) {
        response = frozen;
      } else if (!ctx) {
        response = new Response('Unauthorized', { status: 401 });
      } else if (!ctx.capabilities.has('member')) {
        response = new Response('Forbidden', { status: 403 });
      } else {
        response = await next();
      }
    }
  } else if (isAdminPage(path) && !ctx?.capabilities.has('board')) {
    // The admin shell repeats this check itself (#743). Both send the page,
    // query included, as `next`, which sign-in honours only for an admin
    // page (`adminReturnPath`).
    response = context.redirect(
      adminSignInLocation(path, context.url.search),
      302,
    );
  } else if (
    path.startsWith('/homeowner') &&
    (!ctx || !ctx.capabilities.has('member'))
  ) {
    response = context.redirect('/login', 302);
  } else {
    // Everything the branches above did not claim: public pages, /api/content/*,
    // /api/files/*, /api/verify/*, /api/auth/*, /api/bootstrap/board,
    // /api/preferences/color-scheme (the anonymous day/dusk choice, #720), and
    // /api/webhooks/*, whose caller is a provider proving itself by signature,
    // not a session (ADR 0025). The freeze
    // is deny-by-default, so this branch is what catches a mutating surface
    // nobody thought to name — /api/verify/* today, whatever ships next
    // otherwise. freezePolicyFor decides; the three genuine exemptions live there.
    response = (await writeFreezeError(env, context.request)) ?? (await next());
  }
  return finalizeResponse(response, path);
};
