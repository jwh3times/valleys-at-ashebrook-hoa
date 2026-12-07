import type { APIRoute } from 'astro';
import { and, eq, gt, isNull, lte, or, type SQL } from 'drizzle-orm';
import { env } from 'cloudflare:workers';
import { requireBoard } from '../../../server/authz/api-guards';
import { readJson, stringField } from '../../../server/http';
import { getDb } from '../../../server/db/client';
import { announcements } from '../../../server/db/schema';
import { fetchAdminAnnouncements } from '../../../server/content/reads';
import { associationDateIso } from '../../../lib/format';
import {
  ACTIONS_OFFERED,
  INCOMPLETE_ANNOUNCEMENT,
} from '../../../lib/announcements';
import {
  ANNOUNCEMENT_ACTIONS,
  isoDateOrError,
  normalizeAnnouncementInput,
  type AnnouncementAction,
  type AnnouncementState,
  type InputResult,
} from '../../../lib/types';

export const prerender = false;

// #729: an announcement's state is derived from its Publish Day, and only these
// explicit actions set it; the client never sends a free `publish_on`. Publish
// now takes the server's Association Day.

/** A new post is a draft until its first action. */
const CREATE_ACTIONS = ACTIONS_OFFERED.draft;

const STATES = Object.keys(ACTIONS_OFFERED) as AnnouncementState[];

function parseAction(
  body: unknown,
  allowed: readonly AnnouncementAction[],
): AnnouncementAction | undefined {
  const action = stringField(body, 'action');
  return allowed.find((a) => a === action);
}

/** Schedule's day: a real Association Day after today. */
function scheduledDay(body: unknown, today: string): InputResult<string> {
  const parsed = isoDateOrError(stringField(body, 'publishOn'), 'publishOn');
  if (!parsed.ok) return parsed;
  if (parsed.value <= today)
    return {
      ok: false,
      error: 'A scheduled announcement needs a day after today',
    };
  return parsed;
}

/**
 * The Publish Day an action writes: undefined keeps the stored one (Save),
 * null makes a draft, and a day publishes or schedules.
 */
function publishDayFor(
  action: AnnouncementAction,
  body: unknown,
  today: string,
): InputResult<string | null | undefined> {
  switch (action) {
    case 'save':
      return { ok: true, value: undefined };
    case 'publish':
      return { ok: true, value: today };
    case 'schedule':
      return scheduledDay(body, today);
    case 'draft':
    case 'unpublish':
      return { ok: true, value: null };
  }
}

/** A state as SQL over the stored Publish Day, on `today`. */
function inState(state: AnnouncementState, today: string): SQL {
  const day = announcements.publishOn;
  switch (state) {
    case 'draft':
      return isNull(day);
    case 'scheduled':
      return gt(day, today);
    case 'published':
      return lte(day, today);
  }
}

/**
 * The states that offer `action` (`ACTIONS_OFFERED`), checked in the UPDATE
 * itself so a post that changed state since the editor loaded it answers 409
 * rather than taking the action.
 */
function offeredIn(action: AnnouncementAction, today: string): SQL | undefined {
  return or(
    ...STATES.filter((state) => ACTIONS_OFFERED[state].includes(action)).map(
      (state) => inState(state, today),
    ),
  );
}

/**
 * Migration 0048's CHECK refused a non-draft with a blank field. Drizzle wraps
 * D1's error, so the constraint's name is found down the `cause` chain.
 */
function isIncomplete(err: unknown): boolean {
  for (let e: unknown = err; e instanceof Error; e = e.cause)
    if (e.message.includes('announcements_complete_unless_draft')) return true;
  return false;
}

export const GET: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  return Response.json(await fetchAdminAnnouncements(env));
};

export const POST: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const parsed = await readJson(request);
  if (!parsed.ok) return new Response('Malformed JSON body', { status: 400 });
  const action = parseAction(parsed.value, CREATE_ACTIONS);
  if (!action)
    return new Response(`action must be one of: ${CREATE_ACTIONS.join(', ')}`, {
      status: 400,
    });
  const result = normalizeAnnouncementInput(parsed.value, 'create');
  if (!result.ok) return new Response(result.error, { status: 400 });
  const publish = publishDayFor(action, parsed.value, associationDateIso());
  if (!publish.ok) return new Response(publish.error, { status: 400 });
  const input = result.value;
  try {
    await getDb(env)
      .insert(announcements)
      .values({
        id: crypto.randomUUID(),
        // create mode guarantees a title
        title: input.title!,
        body: input.body ?? null,
        publishOn: publish.value ?? null,
        pinned: input.pinned ?? false,
        visibility: input.visibility ?? null,
        category: input.category ?? null,
      });
  } catch (err) {
    if (isIncomplete(err))
      return new Response(INCOMPLETE_ANNOUNCEMENT, { status: 400 });
    throw err;
  }
  return new Response(null, { status: 201 });
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const parsed = await readJson(request);
  if (!parsed.ok) return new Response('Malformed JSON body', { status: 400 });
  const id = stringField(parsed.value, 'id');
  if (!id) return new Response('id is required', { status: 400 });
  const action = parseAction(parsed.value, ANNOUNCEMENT_ACTIONS);
  if (!action)
    return new Response(
      `action must be one of: ${ANNOUNCEMENT_ACTIONS.join(', ')}`,
      { status: 400 },
    );
  const result = normalizeAnnouncementInput(parsed.value, 'patch');
  if (!result.ok) return new Response(result.error, { status: 400 });
  const today = associationDateIso();
  const publish = publishDayFor(action, parsed.value, today);
  if (!publish.ok) return new Response(publish.error, { status: 400 });
  const set =
    publish.value === undefined
      ? result.value
      : { ...result.value, publishOn: publish.value };
  if (Object.keys(set).length === 0)
    return new Response('No fields to update', { status: 400 });
  const db = getDb(env);
  let changed: { id: string }[];
  try {
    changed = await db
      .update(announcements)
      .set(set)
      .where(and(eq(announcements.id, id), offeredIn(action, today)))
      .returning({ id: announcements.id });
  } catch (err) {
    if (isIncomplete(err))
      return new Response(INCOMPLETE_ANNOUNCEMENT, { status: 400 });
    throw err;
  }
  if (changed.length > 0) return new Response(null, { status: 204 });
  const [exists] = await db
    .select({ id: announcements.id })
    .from(announcements)
    .where(eq(announcements.id, id));
  return exists
    ? new Response('The announcement changed state; reload and try again', {
        status: 409,
      })
    : new Response('Announcement not found', { status: 404 });
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const parsed = await readJson(request);
  if (!parsed.ok) return new Response('Malformed JSON body', { status: 400 });
  const id = stringField(parsed.value, 'id');
  if (!id) return new Response('id is required', { status: 400 });
  await getDb(env).delete(announcements).where(eq(announcements.id, id));
  return new Response(null, { status: 204 });
};
