import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { requireApiCapability } from '../../../server/authz/api-guards';
import { readAuditIntegrity } from '../../../server/admin/compliance';

export const prerender = false;

// Audit integrity views (#205, #217): the System-Administrator-only surface
// over the two operator-run integrity checks. The read is
// `readAuditIntegrity`, which the `/admin/compliance` page shares (#747); its
// note says why a non-empty result is never an input to a permission decision.
export const GET: APIRoute = async ({ request, locals }) => {
  const denied = await requireApiCapability(
    locals,
    request,
    env,
    'auditIntegrityViews',
  );
  if (denied) return denied;
  return Response.json(await readAuditIntegrity(env));
};
