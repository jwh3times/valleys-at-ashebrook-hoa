import type { APIRoute } from 'astro';
import { and, asc, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { env } from 'cloudflare:workers';
import {
  requireBoard,
  resolveAuthContext,
} from '../../../server/authz/api-guards';
import { readJson, stringField } from '../../../server/http';
import { getDb } from '../../../server/db/client';
import type { Db } from '../../../server/db/client';
import {
  meetings,
  meetingDocuments,
  documents,
  boardAttendance,
  motions,
  motionEligibility,
  resolutions,
  elections,
  proxies,
  ballots,
  lots,
} from '../../../server/db/schema';
import { people, parties } from '../../../server/db/roster-schema';
import { associationDateIso, personDisplayLabel } from '../../../lib/format';
import { fetchLotAuthorityHistory } from '../../../server/roster/authority';
import {
  normalizeMeetingInput,
  type MeetingAttachmentInput,
} from '../../../lib/types';
import {
  proxyUseError,
  proxyUsesValidAtMutation,
  parseProvenance,
  personExistenceError,
} from '../../../server/content/proxy-guards';
import { chunkedIn, D1_MAX_BOUND_PARAMS } from '../../../server/db/chunked';
import {
  fetchAdminMeetings,
  fetchAdminMeeting,
} from '../../../server/content/reads';

export const prerender = false;

interface AttendanceEntry {
  personId: string;
  present: boolean;
}

/** Validate the raw `entries` payload for `setAttendance`. */
function parseAttendanceEntries(
  body: unknown,
): { ok: true; value: AttendanceEntry[] } | { ok: false; error: string } {
  const raw = (body as Record<string, unknown> | null | undefined)?.entries;
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'entries must be an array' };
  }
  const entries: AttendanceEntry[] = [];
  for (const item of raw) {
    const record = item as Record<string, unknown> | null;
    const personId = record?.personId;
    const present = record?.present;
    if (
      typeof personId !== 'string' ||
      personId.trim() === '' ||
      typeof present !== 'boolean'
    ) {
      return {
        ok: false,
        error: 'Each attendance entry needs a personId and a present boolean',
      };
    }
    entries.push({ personId, present });
  }
  return { ok: true, value: entries };
}

async function setAttendance(db: Db, body: unknown): Promise<Response> {
  const meetingId = stringField(body, 'meetingId');
  if (!meetingId) return new Response('meetingId is required', { status: 400 });
  const parsedEntries = parseAttendanceEntries(body);
  if (!parsedEntries.ok)
    return new Response(parsedEntries.error, { status: 400 });
  const existing = await db
    .select({ id: meetings.id, body: meetings.body })
    .from(meetings)
    .where(eq(meetings.id, meetingId))
    .limit(1);
  if (existing.length === 0)
    return new Response('Meeting not found', { status: 404 });
  // Board attendance against a member meeting (or vice versa) would silently
  // produce a meeting with both kinds of attendance and an incoherent quorum.
  if (existing[0].body !== 'board')
    return new Response('Meeting is not a board meeting', { status: 409 });
  // person_id is a NOT NULL FK to people(party_id), so an unknown id would
  // otherwise throw a raw D1 FOREIGN KEY error out of the batch below — a 500
  // the panel cannot tell from a genuine server fault (#234). Checked for the
  // whole entry set, matching the member and ballot actions.
  const personFailure = await personExistenceError(
    db,
    parsedEntries.value.map((e) => e.personId),
    'personId',
  );
  if (personFailure)
    return new Response(personFailure.message, {
      status: personFailure.status,
    });
  const rows = parsedEntries.value.map((e) => ({
    id: crypto.randomUUID(),
    meetingId,
    personId: e.personId,
    present: e.present,
  }));
  // Full replace, atomically: a person omitted from `entries` is removed, not
  // left at their previous value. db.batch() requires a non-empty array, and
  // clearing attendance entirely (rows.length === 0) is legitimate, so the
  // insert statement is only included when there is something to insert.
  await db.batch([
    db.delete(boardAttendance).where(eq(boardAttendance.meetingId, meetingId)),
    ...(rows.length > 0 ? [db.insert(boardAttendance).values(rows)] : []),
  ] as never);
  return new Response(null, { status: 204 });
}

interface MemberAttendanceEntry {
  propertyId: string;
  present: boolean;
  representedByPersonId: string | null;
  proxyId: string | null;
}

/**
 * The lots in `propertyIds` that do not exist.
 *
 * `member_attendance.property_id` is a NOT NULL FK to `lots`, so an
 * unknown id reaches D1 as a raw FOREIGN KEY error rather than a 400 (#234).
 * The sibling actions get this for free — `setMemberVotes` and `setBallots`
 * each resolve a weight per lot and already fail the entry on a miss — but
 * this action stamps no weight, so nothing else asks the question.
 *
 * Chunked: this is a full replace and the Meetings panel submits EVERY lot, so
 * a large member meeting legitimately exceeds D1's bound-parameter limit. One
 * bound parameter per id and no other predicate, so the default size applies.
 */
async function unknownLots(db: Db, propertyIds: string[]): Promise<string[]> {
  const ids = [...new Set(propertyIds)];
  if (ids.length === 0) return [];
  const found = await chunkedIn(ids, (batch) =>
    db.select({ id: lots.id }).from(lots).where(inArray(lots.id, batch)),
  );
  const known = new Set(found.map((r) => r.id));
  return ids.filter((id) => !known.has(id));
}

/** Validate the raw `entries` payload for `setMemberAttendance`. */
function parseMemberAttendanceEntries(
  body: unknown,
): { ok: true; value: MemberAttendanceEntry[] } | { ok: false; error: string } {
  const raw = (body as Record<string, unknown> | null | undefined)?.entries;
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'entries must be an array' };
  }
  const entries: MemberAttendanceEntry[] = [];
  for (const item of raw) {
    const record = item as Record<string, unknown> | null;
    const propertyId = record?.propertyId;
    const present = record?.present;
    if (
      typeof propertyId !== 'string' ||
      propertyId.trim() === '' ||
      typeof present !== 'boolean'
    ) {
      return {
        ok: false,
        error: 'Each attendance entry needs a propertyId and a present boolean',
      };
    }
    const provenance = parseProvenance(record, 'representedByPersonId');
    if (!provenance.ok) return { ok: false, error: provenance.error };
    entries.push({
      propertyId,
      present,
      representedByPersonId: provenance.value.personId,
      proxyId: provenance.value.proxyId,
    });
  }
  return { ok: true, value: entries };
}

async function setMemberAttendance(
  db: Db,
  database: D1Database,
  body: unknown,
): Promise<Response> {
  const meetingId = stringField(body, 'meetingId');
  if (!meetingId) return new Response('meetingId is required', { status: 400 });
  const parsedEntries = parseMemberAttendanceEntries(body);
  if (!parsedEntries.ok)
    return new Response(parsedEntries.error, { status: 400 });
  const existing = await db
    .select({ id: meetings.id, body: meetings.body, date: meetings.date })
    .from(meetings)
    .where(eq(meetings.id, meetingId))
    .limit(1);
  if (existing.length === 0)
    return new Response('Meeting not found', { status: 404 });
  // Recording member attendance against a board meeting would silently
  // produce a meeting with both kinds of attendance and an incoherent quorum.
  if (existing[0].body !== 'member')
    return new Response('Meeting is not a member meeting', { status: 409 });
  const proxyUses = parsedEntries.value
    .filter((e) => e.proxyId !== null)
    .map((e) => ({ propertyId: e.propertyId, proxyId: e.proxyId! }));
  const proxyOccasion = {
    meetingId,
    associationDay: existing[0].date,
  };
  const proxyFailure = await proxyUseError(db, proxyUses, proxyOccasion);
  if (proxyFailure)
    return new Response(proxyFailure.message, {
      status: proxyFailure.status,
    });
  const personFailure = await personExistenceError(
    db,
    parsedEntries.value.map((e) => e.representedByPersonId),
    'representedByPersonId',
  );
  if (personFailure)
    return new Response(personFailure.message, {
      status: personFailure.status,
    });

  // Before the inactive check below, which asks a narrower question: it is
  // scoped to lots marked present and reports nothing for an id that matches
  // no row at all, so an unknown lot would fall through it to the FK.
  const unknown = await unknownLots(
    db,
    parsedEntries.value.map((e) => e.propertyId),
  );
  if (unknown.length > 0)
    return new Response(`Unknown lots in entries: ${unknown.join(', ')}`, {
      status: 400,
    });

  // ADR 0015 makes `status = 'inactive'` the sanctioned way to pull a lot out
  // of member voting, and totalActiveWeight — the quorum denominator — sums
  // active lots only, so counting an inactive lot present inflates the
  // numerator against a denominator that already excludes it.
  //
  // Scoped to lots marked PRESENT, not to every entry. This is a full replace:
  // the Meetings panel renders only active lots but submits every property, so
  // a lot that has since been deactivated legitimately arrives as absent, and
  // rejecting those would make a historical roll impossible to re-save.
  const presentIds = parsedEntries.value
    .filter((e) => e.present)
    .map((e) => e.propertyId);
  if (presentIds.length > 0) {
    // Chunked: one bound parameter per present lot, and a large member
    // meeting legitimately exceeds D1's limit.
    const inactive = await chunkedIn(
      presentIds,
      (batch) =>
        db
          .select({ id: lots.id })
          .from(lots)
          .where(and(inArray(lots.id, batch), ne(lots.status, 'active'))),
      // One less than the limit: the status predicate binds a parameter too,
      // which is the caveat chunkedIn documents.
      D1_MAX_BOUND_PARAMS - 1,
    );
    if (inactive.length > 0)
      return new Response(
        `Inactive lots cannot be recorded present: ${inactive
          .map((r) => r.id)
          .join(', ')}`,
        { status: 409 },
      );
  }
  const rows = parsedEntries.value.map((e) => ({
    id: crypto.randomUUID(),
    meetingId,
    propertyId: e.propertyId,
    present: e.present,
    representedByPersonId: e.representedByPersonId,
    proxyId: e.proxyId,
  }));
  // Full replace, atomically: a property omitted from `entries` is removed,
  // not left at its previous value. Weight is intentionally not stamped here
  // — member_attendance has no weight column, and attendance weight is
  // resolved live from lots.vote_weight at read time, because quorum
  // is a question about the roster as it stands today. The no-op UPDATE is the
  // replacement's mutation-boundary guard: it repeats the meeting context and
  // every proxy condition after preflight. The delete runs only when that
  // marker matched, and the set-based insert repeats the guard inside the same
  // transaction. One JSON bind also keeps a full neighborhood roll below D1's
  // parameter ceiling.
  const proxyGuard = proxyUsesValidAtMutation(proxyUses, proxyOccasion);
  const [guard, , inserted] = await database.batch([
    database
      .prepare(
        `UPDATE meetings
         SET updated_at = updated_at
         WHERE id = ?
           AND body = 'member'
           AND date = ?
           AND ${proxyGuard.sql}
         RETURNING id`,
      )
      .bind(meetingId, existing[0].date, ...proxyGuard.binds),
    database
      .prepare(
        `DELETE FROM member_attendance
         WHERE meeting_id = ? AND changes() = 1`,
      )
      .bind(meetingId),
    database
      .prepare(
        `WITH replacement
           (id, meeting_id, property_id, present, represented_by_person_id, proxy_id) AS (
           SELECT
             json_extract(value, '$.id'),
             json_extract(value, '$.meetingId'),
             json_extract(value, '$.propertyId'),
             json_extract(value, '$.present'),
             json_extract(value, '$.representedByPersonId'),
             json_extract(value, '$.proxyId')
           FROM json_each(?)
         )
         INSERT INTO member_attendance
           (id, meeting_id, property_id, present, represented_by_person_id, proxy_id)
         SELECT id, meeting_id, property_id, present, represented_by_person_id, proxy_id
         FROM replacement
         WHERE EXISTS (
           SELECT 1 FROM meetings
           WHERE meetings.id = ?
             AND meetings.body = 'member'
             AND meetings.date = ?
             AND ${proxyGuard.sql}
         )`,
      )
      .bind(
        JSON.stringify(rows),
        meetingId,
        existing[0].date,
        ...proxyGuard.binds,
      ),
  ]);
  if (guard.meta.changes !== 1)
    return new Response(
      'Member attendance changed or a proxy became invalid before correction',
      { status: 409 },
    );
  if (inserted.meta.changes !== rows.length)
    return new Response('Member attendance was not fully recorded', {
      status: 500,
    });
  return new Response(null, { status: 204 });
}

async function approveMeeting(
  db: Db,
  body: unknown,
  locals: App.Locals | undefined,
  request: Request,
): Promise<Response> {
  const meetingId = stringField(body, 'meetingId');
  if (!meetingId) return new Response('meetingId is required', { status: 400 });
  const approvedByMotionId = stringField(body, 'approvedByMotionId') || null;
  const existing = await db
    .select({ status: meetings.status })
    .from(meetings)
    .where(eq(meetings.id, meetingId))
    .limit(1);
  if (existing.length === 0)
    return new Response('Meeting not found', { status: 404 });
  if (existing[0].status === 'approved')
    return new Response('Meeting is already approved', { status: 409 });
  if (approvedByMotionId) {
    const approvingMotion = await db
      .select({ id: motions.id })
      .from(motions)
      .where(eq(motions.id, approvedByMotionId))
      .limit(1);
    if (approvingMotion.length === 0)
      return new Response('Motion not found', { status: 400 });
  }
  const ctx = await resolveAuthContext(locals, request, env);
  const now = Math.floor(Date.now() / 1000);
  const approved = await env.DATABASE.prepare(
    `UPDATE meetings
     SET status = 'approved', approved_at = ?, approved_by = ?,
         approved_by_motion_id = ?, updated_at = ?
     WHERE id = ?
       AND status = 'draft'
       AND NOT EXISTS (
         SELECT 1 FROM motions
         WHERE motions.meeting_id = meetings.id
           AND motions.voting_state = 'open'
       )
     RETURNING id`,
  )
    .bind(now, ctx?.userId ?? 'unknown', approvedByMotionId, now, meetingId)
    .run();
  if (approved.results.length !== 1)
    return new Response(
      'Meeting cannot be approved while a motion vote is open',
      { status: 409 },
    );
  return new Response(null, { status: 204 });
}

async function unapproveMeeting(db: Db, body: unknown): Promise<Response> {
  const meetingId = stringField(body, 'meetingId');
  if (!meetingId) return new Response('meetingId is required', { status: 400 });
  const existing = await db
    .select({ id: meetings.id })
    .from(meetings)
    .where(eq(meetings.id, meetingId))
    .limit(1);
  if (existing.length === 0)
    return new Response('Meeting not found', { status: 404 });
  // Stale approval provenance sitting on a draft would be a lie about the
  // record, so every approval column is cleared, not just `status`.
  await db
    .update(meetings)
    .set({
      status: 'draft',
      approvedAt: null,
      approvedBy: null,
      approvedByMotionId: null,
      updatedAt: new Date(),
    })
    .where(eq(meetings.id, meetingId));
  return new Response(null, { status: 204 });
}

/**
 * A 400 naming the first problem when an attachment set names a document that
 * does not exist. Checked before the write so the board gets a readable
 * answer rather than the batch's raw FOREIGN KEY error (#234's reasoning).
 */
async function attachmentDocumentError(
  db: Db,
  attachments: MeetingAttachmentInput[],
): Promise<Response | null> {
  if (attachments.length === 0) return null;
  const ids = attachments.map((a) => a.documentId);
  const rows = await db
    .select({ id: documents.id })
    .from(documents)
    .where(
      sql`${documents.id} IN (SELECT value FROM json_each(${JSON.stringify(ids)}))`,
    );
  if (rows.length === ids.length) return null;
  return new Response('Unknown documentId in attachments', { status: 400 });
}

// Four binds a row, so one insert stays within D1's bound-parameter ceiling.
const ATTACHMENT_ROWS_PER_INSERT = Math.floor(D1_MAX_BOUND_PARAMS / 4);

/**
 * The statements that replace a meeting's whole attachment set (#731): the
 * old rows go, and the new ones take their positions from the list's order.
 * The normalizer already refused a repeated document or a second Minutes.
 */
function replaceAttachments(
  db: Db,
  meetingId: string,
  attachments: MeetingAttachmentInput[],
) {
  const rows = attachments.map((a, position) => ({
    meetingId,
    documentId: a.documentId,
    role: a.role,
    position,
  }));
  const inserts = [];
  for (let i = 0; i < rows.length; i += ATTACHMENT_ROWS_PER_INSERT)
    inserts.push(
      db
        .insert(meetingDocuments)
        .values(rows.slice(i, i + ATTACHMENT_ROWS_PER_INSERT)),
    );
  return [
    db
      .delete(meetingDocuments)
      .where(eq(meetingDocuments.meetingId, meetingId)),
    ...inserts,
  ];
}

/**
 * Runs a meeting write and its attachment statements as one batch. A document
 * deleted (or a meeting deleted) after the preflight fails the batch on its
 * foreign key, which rolls the whole write back: that race is a 409, not a
 * partial write and not a 500.
 */
async function runMeetingWrite(
  db: Db,
  statements: unknown[],
): Promise<Response | null> {
  try {
    await db.batch(statements as never);
    return null;
  } catch (err) {
    if (!/FOREIGN KEY constraint failed/.test(String(err))) throw err;
    return new Response(
      'A document or the meeting was removed while saving; reload and try again',
      { status: 409 },
    );
  }
}

export const GET: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const url = new URL(request.url);
  // The record-keeping pickers (attendance rolls, mover/second, roll-call, the
  // candidate link) read a flat identity list from the surface that owns the
  // record. #248 repointed it at the party roster: the meeting record now
  // names a Person, not the retired `board_people` identity, closing the
  // repointing #203 deferred and unblocking #212's drop of that table.
  //
  // A consolidated Party is a duplicate that already points at its survivor,
  // so offering it would invite recording a fact against an identity the
  // roster has superseded. Redacted names render their durable-ID fallback.
  if (url.searchParams.get('roster') === 'people') {
    const rows = await getDb(env)
      .select({ id: people.partyId, fullName: people.fullName })
      .from(people)
      .innerJoin(parties, eq(parties.id, people.partyId))
      .where(isNull(parties.consolidatedIntoPartyId));
    return Response.json(
      rows
        .map((r) => ({
          id: r.id,
          fullName: personDisplayLabel(r.fullName, r.id),
        }))
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    );
  }
  // The member-side record pickers (member attendance, member votes, ballots)
  // ask a narrower question than the flat list above: not "who is on the
  // roster" but "who may act for THIS lot". #248 part 2 repointed those
  // columns at `people`, so the answer is the roster's Lot Authority —
  // Ownership, or Representation of an owning Organization — rather than the
  // lot's legacy `owners` rows. Former holders are included and flagged
  // `current: false`, because a past meeting was attended by whoever held the
  // lot THEN; the same reason the legacy picker listed inactive owners.
  // Board-gated like every branch here: this is the association's whole
  // authority map.
  if (url.searchParams.get('roster') === 'lot-people') {
    const holders = await fetchLotAuthorityHistory(
      getDb(env),
      associationDateIso(),
    );
    const byLot = new Map<
      string,
      { id: string; fullName: string; current: boolean }[]
    >();
    for (const holder of holders) {
      const list = byLot.get(holder.lotId) ?? [];
      list.push({
        id: holder.personId,
        fullName: holder.fullName,
        current: holder.current,
      });
      byLot.set(holder.lotId, list);
    }
    return Response.json(
      [...byLot].map(([lotId, persons]) => ({ lotId, persons })),
    );
  }
  // Every motion in the archive as one flat list, for the pickers that need to
  // offer or resolve a motion without caring which meeting owns it (the
  // Resolutions panel's adopting/superseding motion picker). It mirrors the
  // `?roster=people` flat-list precedent above: the alternative the panel used
  // to run was a client-side fan-out — the meeting list, then one detail fetch
  // per meeting with motions — which is 1+N requests on every mount purely to
  // populate a `<select>` (#237).
  //
  // `date` is carried on each row even though it belongs to the parent
  // meeting: the picker labels every option "date — text", so returning the
  // bare motion columns would only force the caller to fetch the meeting list
  // as well and re-join it client-side.
  //
  // Ordered to match what the fan-out produced, so the picker's option order
  // is unchanged: newest meeting first (the `fetchAdminMeetings` order), then
  // each meeting's motions in their recorded sequence.
  if (url.searchParams.get('motions') === 'all') {
    const rows = await getDb(env)
      .select({
        id: motions.id,
        meetingId: motions.meetingId,
        date: meetings.date,
        sequence: motions.sequence,
        text: motions.text,
      })
      .from(motions)
      .innerJoin(meetings, eq(meetings.id, motions.meetingId))
      .orderBy(
        desc(meetings.date),
        desc(meetings.createdAt),
        asc(motions.sequence),
      );
    return Response.json(rows);
  }
  const id = url.searchParams.get('id');
  if (id) {
    const meeting = await fetchAdminMeeting(env, id);
    if (!meeting) return new Response('Meeting not found', { status: 404 });
    return Response.json(meeting);
  }
  return Response.json(await fetchAdminMeetings(env));
};

export const POST: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const parsed = await readJson(request);
  if (!parsed.ok) return new Response('Malformed JSON body', { status: 400 });
  const db = getDb(env);
  const action = stringField(parsed.value, 'action');

  switch (action) {
    case 'setAttendance':
      return setAttendance(db, parsed.value);
    case 'setMemberAttendance':
      return setMemberAttendance(db, env.DATABASE, parsed.value);
    case 'approve':
      return approveMeeting(db, parsed.value, locals, request);
    case 'unapprove':
      return unapproveMeeting(db, parsed.value);
    case '':
      break;
    default:
      return new Response('Unknown action', { status: 400 });
  }

  const result = normalizeMeetingInput(parsed.value, 'create');
  if (!result.ok) return new Response(result.error, { status: 400 });
  const { attachments = [], ...fields } = result.value;
  const unknown = await attachmentDocumentError(db, attachments);
  if (unknown) return unknown;
  const ctx = await resolveAuthContext(locals, request, env);
  const now = new Date();
  const id = crypto.randomUUID();
  const insertMeeting = db.insert(meetings).values({
    id,
    // create mode guarantees body, kind, date, and title are present
    body: fields.body!,
    kind: fields.kind!,
    date: fields.date!,
    title: fields.title!,
    startTime: fields.startTime ?? null,
    location: fields.location ?? null,
    summaryMd: fields.summaryMd ?? null,
    agenda: fields.agenda ?? null,
    quorumRequired: fields.quorumRequired ?? null,
    visibility: fields.visibility ?? 'board',
    calendarEntryId: fields.calendarEntryId ?? null,
    createdBy: ctx?.userId ?? 'unknown',
    createdAt: now,
    updatedAt: now,
  });
  // The meeting and its attachments land together or not at all.
  const written = await runMeetingWrite(db, [
    insertMeeting,
    ...replaceAttachments(db, id, attachments),
  ]);
  if (written) return written;
  return Response.json({ id }, { status: 201 });
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const parsed = await readJson(request);
  if (!parsed.ok) return new Response('Malformed JSON body', { status: 400 });
  const id = stringField(parsed.value, 'id');
  if (!id) return new Response('id is required', { status: 400 });
  // The normalizer rejects any payload carrying `status` — approval can only
  // change through the approve/unapprove actions.
  const result = normalizeMeetingInput(parsed.value, 'patch');
  if (!result.ok) return new Response(result.error, { status: 400 });
  if (Object.keys(result.value).length === 0)
    return new Response('No fields to update', { status: 400 });
  const db = getDb(env);
  const existing = await db
    .select({ id: meetings.id })
    .from(meetings)
    .where(eq(meetings.id, id))
    .limit(1);
  if (existing.length === 0)
    return new Response('Meeting not found', { status: 404 });
  const { attachments, ...fields } = result.value;
  if (attachments) {
    const unknown = await attachmentDocumentError(db, attachments);
    if (unknown) return unknown;
  }
  // An edit without `attachments` leaves the set as it is; with them, the
  // fields and the whole replacement set land together or not at all.
  const written = await runMeetingWrite(db, [
    db
      .update(meetings)
      .set({ ...fields, updatedAt: new Date() })
      .where(eq(meetings.id, id)),
    ...(attachments ? replaceAttachments(db, id, attachments) : []),
  ]);
  if (written) return written;
  return new Response(null, { status: 204 });
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const parsed = await readJson(request);
  if (!parsed.ok) return new Response('Malformed JSON body', { status: 400 });
  const id = stringField(parsed.value, 'id');
  if (!id) return new Response('id is required', { status: 400 });
  const db = getDb(env);
  const existing = await db
    .select({ status: meetings.status })
    .from(meetings)
    .where(eq(meetings.id, id))
    .limit(1);
  if (existing.length === 0)
    return new Response('Meeting not found', { status: 404 });
  if (existing[0].status === 'approved')
    return new Response(
      'Approved meetings cannot be deleted — unapprove first.',
      { status: 409 },
    );
  // motions.meeting_id is ON DELETE CASCADE, which routes straight around a
  // motions-only precondition: deleting this meeting deletes its motions,
  // and resolutions.adopted_by_motion_id (ON DELETE SET NULL) would then
  // silently blank any resolution's adoption provenance that cited one of
  // them. Pre-check every motion this meeting owns, not just the meeting
  // row. See ADR 0016 and the matching guard in motions.ts's DELETE.
  const meetingMotions = await db
    .select({ id: motions.id, votingState: motions.votingState })
    .from(motions)
    .where(eq(motions.meetingId, id));
  if (meetingMotions.length > 0) {
    if (meetingMotions.some((motion) => motion.votingState !== 'none'))
      return new Response(
        'A motion in this meeting has live-voting history — the meeting cannot be deleted.',
        { status: 409 },
      );
    const frozen = await db
      .select({ motionId: motionEligibility.motionId })
      .from(motionEligibility)
      .where(
        inArray(
          motionEligibility.motionId,
          meetingMotions.map((motion) => motion.id),
        ),
      )
      .limit(1);
    if (frozen.length > 0)
      return new Response(
        'A motion in this meeting has live-voting history — the meeting cannot be deleted.',
        { status: 409 },
      );
    const cited = await db
      .select({ id: resolutions.id })
      .from(resolutions)
      .where(
        inArray(
          resolutions.adoptedByMotionId,
          meetingMotions.map((m) => m.id),
        ),
      )
      .limit(1);
    if (cited.length > 0)
      return new Response(
        "A motion in this meeting is cited as a resolution's adopting motion — it cannot be deleted while that citation stands.",
        { status: 409 },
      );
  }
  // elections.meeting_id is ON DELETE SET NULL, the identical pattern to
  // resolutions.adopted_by_motion_id above — deleting this meeting would
  // otherwise silently blank an election's record of where it was held, with
  // nothing left to recover which meeting that was.
  const linkedElections = await db
    .select({ id: elections.id })
    .from(elections)
    .where(eq(elections.meetingId, id))
    .limit(1);
  if (linkedElections.length > 0)
    return new Response(
      'An election records this meeting as where it was held — unlink it from the Elections tab first.',
      { status: 409 },
    );
  // proxies.meeting_id is ON DELETE CASCADE — deleting this meeting deletes
  // its proxies. A ballot can cite one of those proxies even after its
  // election's meetingId has been detached from this meeting (the
  // linkedElections check above only catches an election that STILL points
  // here), because "an election held at this meeting" is a one-time lookup
  // rule at write time, not a standing link. ballots.proxy_id carries no ON
  // DELETE action (deliberate, see schema.ts), so without this pre-check the
  // cascade would leave a dangling reference and D1 would throw a raw FK
  // constraint error instead of a readable 409.
  const meetingProxies = await db
    .select({ id: proxies.id })
    .from(proxies)
    .where(eq(proxies.meetingId, id));
  if (meetingProxies.length > 0) {
    const citingBallots = await db
      .select({ id: ballots.id })
      .from(ballots)
      .where(
        inArray(
          ballots.proxyId,
          meetingProxies.map((p) => p.id),
        ),
      )
      .limit(1);
    if (citingBallots.length > 0)
      return new Response(
        'An election ballot cites a proxy for this meeting — remove those ballots first',
        { status: 409 },
      );
  }
  // Repeat the live-history predicate in the final mutation so a child
  // motion's first open cannot commit between the pre-checks and this cascade.
  const deleted = await env.DATABASE.prepare(
    `DELETE FROM meetings
     WHERE id = ?
       AND NOT EXISTS (
         SELECT 1 FROM motions
         WHERE motions.meeting_id = meetings.id
           AND (
             motions.voting_state <> 'none'
             OR EXISTS (
               SELECT 1 FROM motion_eligibility
               WHERE motion_eligibility.motion_id = motions.id
             )
           )
       )
     RETURNING id`,
  )
    .bind(id)
    .run();
  // `meta.changes` can include cascaded attendance/motions/votes; RETURNING
  // identifies the one parent meeting this guarded statement deleted.
  if (deleted.results.length !== 1)
    return new Response(
      'A motion in this meeting has live-voting history — the meeting cannot be deleted.',
      { status: 409 },
    );
  return new Response(null, { status: 204 });
};
