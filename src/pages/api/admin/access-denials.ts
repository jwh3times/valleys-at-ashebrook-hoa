import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { requireApiCapability } from '../../../server/authz/api-guards';
import { readAccessDenials } from '../../../server/admin/compliance';

export const prerender = false;

// Access-denial detail (#205, #217): the System-Administrator-only view of
// every DENIED privileged access attempt the ledger recorded. The read is
// `readAccessDenials`, which the `/admin/compliance` page shares (#747).
export const GET: APIRoute = async ({ request, locals }) => {
  const denied = await requireApiCapability(
    locals,
    request,
    env,
    'accessDenialDetail',
  );
  if (denied) return denied;
  return Response.json(await readAccessDenials(env));
};
