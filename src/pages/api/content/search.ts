import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { resolveAuthContext } from '../../../server/authz/api-guards';
import {
  runSiteSearch,
  SEARCH_RETRY_AFTER_SECONDS,
} from '../../../server/content/search';

export const prerender = false;

const NO_STORE = { 'Cache-Control': 'private, no-store' };

// Site Search (#734): public, with no guard, and filtered by the reader's
// own tier inside `runSiteSearch`, the function the `/search` page calls too.
// A missing, blank or too-short `q` is an empty result, never a 400.
export const GET: APIRoute = async ({ request, locals }) => {
  const reader = await resolveAuthContext(locals, request, env);
  const search = await runSiteSearch(
    env,
    request,
    reader,
    new URL(request.url).searchParams.get('q'),
  );
  if (search.limited) {
    return Response.json(
      { results: [], error: 'Too many searches. Try again in a minute.' },
      {
        status: 429,
        headers: {
          ...NO_STORE,
          'Retry-After': String(SEARCH_RETRY_AFTER_SECONDS),
        },
      },
    );
  }
  return Response.json({ results: search.results }, { headers: NO_STORE });
};
