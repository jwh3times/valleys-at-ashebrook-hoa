import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { requireBoard } from '../../../server/authz/api-guards';
import { runJumpSearch } from '../../../server/admin/jump';

export const prerender = false;

const NO_STORE = { 'Cache-Control': 'private, no-store' };

// Admin jump search (#746): board only, with no rate limit, calling the same
// `runJumpSearch` as the `/admin/jump` page. The results come as one list,
// sections first, then records, then Lots, for the field's suggestions. A
// missing, blank or too-short `q` is an empty list, never a 400.
export const GET: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const jump = await runJumpSearch(
    env,
    new URL(request.url).searchParams.get('q'),
  );
  return Response.json(
    { results: [...jump.sections, ...jump.records, ...jump.lots] },
    { headers: NO_STORE },
  );
};
