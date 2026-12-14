import type { APIRoute } from 'astro';
import { eq } from 'drizzle-orm';
import { env } from 'cloudflare:workers';
import {
  requireBoard,
  resolveAuthContext,
} from '../../../server/authz/api-guards';
import { readJson, stringField } from '../../../server/http';
import { getDb } from '../../../server/db/client';
import { reviewFlags } from '../../../server/db/audit-schema';
import { listReviewFlags } from '../../../server/admin/review-flags';
import {
  AuditCorrelation,
  operationKey,
  type ReviewResolutionCode,
} from '../../../server/roster/audit';

// ADR 0022 phase 3d (#220): the board's Review Flag queue — the read surface
// for every flag phase 3d's transfer-effects machinery opens, and the ONLY
// place a human resolves one.
//
// Plain Board Access, not System Administration: flag review is governance
// work (#204), not a technical compliance capability.
//
// A flag never rewrites, invalidates, or hides the action it references.
// Resolving one records that a human looked; the remedy — a re-vote, a
// corrected tally, a motion accepting the outcome — is an ordinary governance
// act taken elsewhere. `superseded` is therefore NOT offered here: it belongs
// to the automatic void/correction path, which resolves a flag whose source
// fact was itself undone, under that command's own correlation.

export const prerender = false;

export type {
  ImpactedKind,
  ReviewFlagRow,
} from '../../../server/admin/review-flags';

/** The resolution codes a HUMAN may choose. `superseded` is reserved for the
 * automatic path — see the module note above. */
const MANUAL_RESOLUTION_CODES = new Set<ReviewResolutionCode>([
  'remediated',
  'confirmed_valid',
  'no_effect',
]);

/**
 * Resolves one open flag in ONE batch: the status flip is the PRIMARY (its
 * `meta.changes` decides the 409 against a concurrent resolve), and the
 * account-attributed `review_flag_resolved` root is gated on the post-state
 * the flip stamped, so a lost race leaves ZERO rows anywhere — no half-closed
 * flag, no phantom review event.
 *
 * The category is deliberately NOT encoded in the event kind: it is read from
 * the flag row, which is why the review family's kinds stay uniform across all
 * four categories.
 */
async function resolveFlag(
  body: unknown,
  actorAccountId: string,
): Promise<Response> {
  const id = stringField(body, 'id');
  if (!id) return new Response('id is required', { status: 400 });
  const resolutionCode = stringField(body, 'resolutionCode');
  if (resolutionCode === 'superseded')
    return new Response(
      "'superseded' is reserved for the automatic void/correction path and cannot be chosen here",
      { status: 400 },
    );
  if (!MANUAL_RESOLUTION_CODES.has(resolutionCode as ReviewResolutionCode))
    return new Response(
      "resolutionCode must be 'remediated', 'confirmed_valid', or 'no_effect'",
      { status: 400 },
    );

  const db = getDb(env);
  const [flag] = await db
    .select({ id: reviewFlags.id, status: reviewFlags.status })
    .from(reviewFlags)
    .where(eq(reviewFlags.id, id))
    .limit(1);
  if (!flag) return new Response('Review flag not found', { status: 404 });
  if (flag.status !== 'open')
    return new Response('Review flag is already resolved', { status: 409 });

  const nowMs = Date.now();
  const primary = env.DATABASE.prepare(
    `UPDATE review_flags SET status = 'resolved', resolution_code = ?, resolved_at = ?
     WHERE id = ? AND status = 'open'`,
  ).bind(resolutionCode, nowMs, id);

  const correlation = new AuditCorrelation(env.DATABASE, {
    operationKey: operationKey('review-flags', 'resolve'),
    actorAccountId,
    nowMs,
  });
  correlation.event({
    kind: 'review_flag_resolved',
    guard: {
      sql: `EXISTS (SELECT 1 FROM review_flags WHERE id = ? AND resolved_at = ? AND resolution_code = ?)`,
      binds: [id, nowMs, resolutionCode],
    },
    detail: {
      family: 'review',
      reviewFlagId: id,
      resolutionCode: resolutionCode as ReviewResolutionCode,
    },
  });

  const results = await env.DATABASE.batch([
    primary,
    ...correlation.statements,
  ]);
  if (results[0].meta.changes !== 1)
    return new Response('Review flag is already resolved', { status: 409 });
  return new Response(null, { status: 204 });
}

export const GET: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  return Response.json(await listReviewFlags(env));
};

export const POST: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const parsed = await readJson(request);
  if (!parsed.ok) return new Response('Malformed JSON body', { status: 400 });
  const ctx = await resolveAuthContext(locals, request, env);
  if (!ctx) return new Response('Unauthorized', { status: 401 });
  const action = stringField(parsed.value, 'action');

  switch (action) {
    case 'resolve':
      return resolveFlag(parsed.value, ctx.userId);
    default:
      return new Response('Unknown action', { status: 400 });
  }
};
