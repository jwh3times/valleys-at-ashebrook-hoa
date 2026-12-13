import type { APIRoute } from 'astro';
import { eq, sql } from 'drizzle-orm';
import { env } from 'cloudflare:workers';
import { requireBoard } from '../../../server/authz/api-guards';
import { readJson, stringField } from '../../../server/http';
import { getDb } from '../../../server/db/client';
import { faqEntries } from '../../../server/db/schema';
import { fetchAdminFaqEntries, linkColumns } from '../../../server/content/faq';
import { normalizeFaqInput } from '../../../lib/faq';

export const prerender = false;

// #744 (spec #715): the board's FAQ Entries. Live on save, with no draft and
// no audit: every entry is public, and the home page reads the table on each
// render. The write freeze covers these verbs by default.

/**
 * A row migration 0054's CHECKs refused. The route checks the same limits
 * first, so this is the backstop for a limit the two ever disagree on: still
 * a 400, never a 500. Matched by the constraints' own `faq_entries_` names, so
 * a CHECK on some other table is never mistaken for one. Drizzle wraps D1's
 * error, so look down the `cause` chain.
 */
function isCheckFailure(err: unknown): boolean {
  for (let e: unknown = err; e instanceof Error; e = e.cause)
    if (/CHECK constraint failed: faq_entries_/.test(e.message)) return true;
  return false;
}

const REFUSED = 'The FAQ entry breaks one of its limits';

export const GET: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  return Response.json(await fetchAdminFaqEntries(env));
};

/** A new entry, placed after every other. */
export const POST: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const parsed = await readJson(request);
  if (!parsed.ok) return new Response('Malformed JSON body', { status: 400 });
  const input = normalizeFaqInput(parsed.value);
  if (!input.ok) return new Response(input.error, { status: 400 });
  const id = crypto.randomUUID();
  const now = new Date();
  try {
    await getDb(env)
      .insert(faqEntries)
      .values({
        id,
        question: input.value.question,
        answer: input.value.answer,
        ...linkColumns(input.value.links),
        shownWhen: input.value.shownWhen,
        position: sql`(SELECT coalesce(max(position) + 1, 0) FROM faq_entries)`,
        createdAt: now,
        updatedAt: now,
      });
  } catch (err) {
    if (isCheckFailure(err)) return new Response(REFUSED, { status: 400 });
    throw err;
  }
  return Response.json({ id }, { status: 201 });
};

/** Every field of one entry replaced; its place in the order is kept. */
export const PATCH: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const parsed = await readJson(request);
  if (!parsed.ok) return new Response('Malformed JSON body', { status: 400 });
  const id = stringField(parsed.value, 'id');
  if (!id) return new Response('id is required', { status: 400 });
  const input = normalizeFaqInput(parsed.value);
  if (!input.ok) return new Response(input.error, { status: 400 });
  let changed: { id: string }[];
  try {
    changed = await getDb(env)
      .update(faqEntries)
      .set({
        question: input.value.question,
        answer: input.value.answer,
        ...linkColumns(input.value.links),
        shownWhen: input.value.shownWhen,
        updatedAt: new Date(),
      })
      .where(eq(faqEntries.id, id))
      .returning({ id: faqEntries.id });
  } catch (err) {
    if (isCheckFailure(err)) return new Response(REFUSED, { status: 400 });
    throw err;
  }
  return changed.length > 0
    ? new Response(null, { status: 204 })
    : new Response('FAQ entry not found', { status: 404 });
};

/**
 * The ids of every entry in their order. An empty list orders nothing, and
 * would otherwise pass the staleness check by changing zero of zero rows.
 */
function parseOrder(body: unknown): string[] | null {
  const order = (body as Record<string, unknown> | null | undefined)?.order;
  if (!Array.isArray(order) || order.length === 0) return null;
  if (!order.every((id) => typeof id === 'string' && id !== '')) return null;
  if (new Set(order).size !== order.length) return null;
  return order as string[];
}

/**
 * The whole order, top first. It must name exactly the entries there are now,
 * which the UPDATE itself checks, so a list that an add or a delete has made
 * stale changes nothing and answers 409 rather than half-applying.
 */
export const PUT: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const parsed = await readJson(request);
  if (!parsed.ok) return new Response('Malformed JSON body', { status: 400 });
  const order = parseOrder(parsed.value);
  if (!order)
    return new Response('order must list each entry id once, top first', {
      status: 400,
    });
  // One bound JSON array, however many entries there are: D1 caps a
  // statement's bound parameters at 100.
  const result = await env.DATABASE.prepare(
    `UPDATE faq_entries
        SET position = (SELECT j.key FROM json_each(?1) AS j WHERE j.value = faq_entries.id),
            updated_at = ?2
      WHERE id IN (SELECT value FROM json_each(?1))
        AND (SELECT count(*) FROM faq_entries) = json_array_length(?1)
        AND (SELECT count(*) FROM faq_entries
              WHERE id IN (SELECT value FROM json_each(?1))) = json_array_length(?1)`,
  )
    .bind(JSON.stringify(order), Date.now())
    .run();
  if (result.meta.changes !== order.length)
    return new Response(
      'The FAQ changed since it was loaded; reload and try again',
      { status: 409 },
    );
  return new Response(null, { status: 204 });
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const parsed = await readJson(request);
  if (!parsed.ok) return new Response('Malformed JSON body', { status: 400 });
  const id = stringField(parsed.value, 'id');
  if (!id) return new Response('id is required', { status: 400 });
  const deleted = await getDb(env)
    .delete(faqEntries)
    .where(eq(faqEntries.id, id))
    .returning({ id: faqEntries.id });
  return deleted.length > 0
    ? new Response(null, { status: 204 })
    : new Response('FAQ entry not found', { status: 404 });
};
