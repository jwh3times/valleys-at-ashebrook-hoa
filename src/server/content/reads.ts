import {
  inArray,
  desc,
  and,
  eq,
  ne,
  asc,
  count,
  sql,
  gte,
  notInArray,
  or,
  lt,
  gt,
  lte,
} from 'drizzle-orm';
import { getDb } from '../db/client';
import type { Db } from '../db/client';
import { chunkedIn } from '../db/chunked';
import {
  announcements,
  documents,
  meetings,
  meetingDocuments,
  boardAttendance,
  motions,
  motionEligibility,
  boardVotes,
  lots,
  memberAttendance,
  memberVotes,
  resolutions,
  elections,
  electionEligibility,
  candidates,
  ballots,
  proxies,
} from '../db/schema';
import { people } from '../db/roster-schema';
import { users } from '../db/auth-schema';
import { fetchLotAuthority } from '../roster/authority';
import { associationDateIso, personDisplayLabel } from '../../lib/format';
import {
  documentVisibleTo,
  PUBLIC_RESOLUTION_STATUSES,
  publishedBy,
  RECORDED_ELECTION_STATUSES,
  visibleTiers,
  type DocumentReader,
} from './visibility';
import type { Role } from '../authz/guards';
import { tallyVotes } from '../../lib/types';
import { announcementState } from '../../lib/announcements';
import { meetingState } from '../../lib/meetings';
import type {
  AdminAnnouncement,
  Announcement,
  MeetingSummary,
  MeetingDetail,
  MeetingListItem,
  MeetingNotice,
  ResolutionDetail,
  ResolutionChainLink,
  ResolutionStatus,
  Visibility,
  ElectionDetail,
  CandidateSummary,
  BallotRow,
  EligibilityTotals,
  ElectionEligibleProperty,
  ProxyDetail,
  UpcomingOccasion,
  CalendarRecord,
  MemberLot,
  MemberProxyDetail,
  MemberProxyLists,
} from '../../lib/types';

export async function fetchDocumentsFor(
  env: Env,
  reader: DocumentReader | null,
) {
  // Project only the DocumentItem contract columns. A bare .select() would ship
  // internal storage metadata (r2Key, filename, sizeBytes) to every caller; the
  // download path re-reads the row server-side, so the public list never needs
  // them. The content type is in the contract: the library labels each file's
  // type from it (#733).
  return getDb(env)
    .select({
      id: documents.id,
      title: documents.title,
      category: documents.category,
      visibility: documents.visibility,
      updatedAt: documents.updatedAt,
      uploadedAt: documents.uploadedAt,
      contentType: documents.contentType,
      // The board-written fields (#732), shown and sorted by the library.
      description: documents.description,
      documentDate: documents.documentDate,
      // The preview says "Homeowners and tenants" for a Tenant-Visible one.
      tenantVisible: documents.tenantVisible,
    })
    .from(documents)
    .where(documentVisibleTo(reader));
}

export async function fetchAdminDocuments(env: Env) {
  // Board-only: includes rag_status (searchability), which the public
  // DocumentItem projection deliberately omits. All tiers, newest first.
  return getDb(env)
    .select({
      id: documents.id,
      title: documents.title,
      category: documents.category,
      visibility: documents.visibility,
      updatedAt: documents.updatedAt,
      ragStatus: documents.ragStatus,
      tenantVisible: documents.tenantVisible,
      filename: documents.filename,
      // The board-written fields (#732); the list sorts by the date.
      description: documents.description,
      documentDate: documents.documentDate,
      // Who uploaded or imported it (#290): board-only, like rag_status. The
      // name is null when the Account no longer exists or was never recorded.
      uploadedBy: documents.uploadedBy,
      uploadedByName: users.name,
    })
    .from(documents)
    .leftJoin(users, eq(users.id, documents.uploadedBy))
    .orderBy(desc(documents.updatedAt));
}

type AnnouncementRow = typeof announcements.$inferSelect;

/** A published row has every field (migration 0048's CHECK). */
function isComplete(
  row: AnnouncementRow,
): row is AnnouncementRow & Omit<Announcement, 'pinned'> {
  return (
    row.publishOn !== null &&
    row.body !== null &&
    row.visibility !== null &&
    row.category !== null
  );
}

/**
 * Published announcements at `role`'s tier, pinned first, then newest Publish
 * Day first. A scheduled post appears on its day with no write.
 */
export async function fetchAnnouncementsFor(
  env: Env,
  role: Role,
  limit?: number,
): Promise<Announcement[]> {
  const query = getDb(env)
    .select()
    .from(announcements)
    .where(
      and(
        inArray(announcements.visibility, visibleTiers(role)),
        publishedBy(associationDateIso()),
      ),
    )
    .orderBy(desc(announcements.pinned), desc(announcements.publishOn));
  const rows = await (typeof limit === 'number' ? query.limit(limit) : query);
  return rows.filter(isComplete);
}

/**
 * Every announcement with its derived state, for the board's admin list:
 * drafts first, then newest Publish Day first, so Scheduled posts sit above
 * Published ones.
 */
export async function fetchAdminAnnouncements(
  env: Env,
): Promise<AdminAnnouncement[]> {
  const today = associationDateIso();
  const rows = await getDb(env)
    .select()
    .from(announcements)
    .orderBy(
      sql`${announcements.publishOn} IS NOT NULL`,
      desc(announcements.publishOn),
      asc(announcements.title),
    );
  return rows.map((row) => ({
    ...row,
    state: announcementState(row.publishOn, today),
  }));
}

/**
 * Every meeting visible to `role`, whatever its status, newest first, each
 * with its state by Association Day (ADR 0031, amending ADR 0014).
 *
 * The tier filter is the whole gate on this list: an Upcoming or Held meeting
 * is listed at its tier, because its Meeting Notice is public at that tier. The
 * motion count is Meeting Record, so it is counted only for meetings whose
 * minutes are approved, and is null for the rest, a board caller's included.
 */
export async function fetchMeetingsFor(
  env: Env,
  role: Role,
): Promise<MeetingListItem[]> {
  const today = associationDateIso();
  const rows = await getDb(env)
    .select({
      id: meetings.id,
      body: meetings.body,
      kind: meetings.kind,
      date: meetings.date,
      title: meetings.title,
      status: meetings.status,
    })
    .from(meetings)
    .where(inArray(meetings.visibility, visibleTiers(role)))
    .orderBy(desc(meetings.date), desc(meetings.createdAt));
  const counts = await motionCountsFor(
    env,
    rows.filter((r) => r.status === 'approved').map((r) => r.id),
  );
  return rows.map(({ status, ...row }) => {
    const state = meetingState({ date: row.date, status }, today);
    return {
      ...row,
      state,
      motionCount: state === 'approved' ? (counts.get(row.id) ?? 0) : null,
    };
  });
}

/** Board-only: every meeting including drafts, newest first. */
export async function fetchAdminMeetings(env: Env): Promise<MeetingSummary[]> {
  const rows = await getDb(env)
    .select({
      id: meetings.id,
      body: meetings.body,
      kind: meetings.kind,
      date: meetings.date,
      title: meetings.title,
      status: meetings.status,
      visibility: meetings.visibility,
    })
    .from(meetings)
    .orderBy(desc(meetings.date), desc(meetings.createdAt));
  return withMotionCounts(env, rows);
}

async function withMotionCounts(
  env: Env,
  rows: Omit<MeetingSummary, 'motionCount'>[],
): Promise<MeetingSummary[]> {
  const byMeeting = await motionCountsFor(
    env,
    rows.map((r) => r.id),
  );
  return rows.map((r) => ({ ...r, motionCount: byMeeting.get(r.id) ?? 0 }));
}

async function motionCountsFor(
  env: Env,
  ids: string[],
): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  // Scoped to the meetings the caller already selected — an unscoped read
  // would pull every motion in the archive, including ones that belong to
  // draft or out-of-tier meetings. Counted in
  // SQL with GROUP BY rather than selecting every motion row and tallying in
  // JS, so a meeting with many motions doesn't ship one row per motion over
  // the wire just to be counted client-side. Also the shape PR 3 needs when
  // this COUNT(*) becomes a SUM(weight) over property-weighted member votes.
  //
  // Chunked: this binds one parameter per meeting counted, so an
  // archive past D1's limit would otherwise fail the public /meetings page
  // outright. Batch order doesn't matter — the rows become a Map below.
  const db = getDb(env);
  const counts = await chunkedIn(ids, (meetingIds) =>
    db
      .select({ meetingId: motions.meetingId, motionCount: count() })
      .from(motions)
      .where(inArray(motions.meetingId, meetingIds))
      .groupBy(motions.meetingId),
  );
  return new Map(counts.map((c) => [c.meetingId, c.motionCount]));
}

/**
 * Every roster Person's display label, by party id.
 *
 * #248 made the meeting record (part 1) and then the member, elections, and
 * proxies records (part 2) name a party-roster Person wherever they record who
 * acted. `people.full_name` is nullable under Roster Redaction, so every label
 * goes through personDisplayLabel — a surface with its own fallback is a bug
 * (see src/lib/format.ts). One unscoped lookup, then a map: the same shape the
 * property-address maps in this file use.
 */
async function personNameMap(db: Db): Promise<Map<string, string>> {
  const rows = await db
    .select({ partyId: people.partyId, fullName: people.fullName })
    .from(people);
  return new Map(
    rows.map((p) => [p.partyId, personDisplayLabel(p.fullName, p.partyId)]),
  );
}

/**
 * Who reads a meeting's page: a tier alone, or a caller whose capabilities
 * also decide which attached documents they may open (a tenant's
 * Tenant-Visible documents, ADR 0028). `null` is an anonymous visitor.
 */
export type MeetingReader = Role | DocumentReader | null;

function documentReaderOf(reader: MeetingReader): DocumentReader | null {
  return typeof reader === 'string'
    ? { contentTier: reader, capabilities: new Set() }
    : reader;
}

/**
 * Which of a meeting's attachments a read returns (#731):
 * - `all`: every one, whatever its document's tier — the board editor only;
 * - `notice`: the non-Minutes attachments, part of the Meeting Notice;
 * - `minutes`: the Minutes attachment, part of the Meeting Record.
 * Both public scopes filter each document with `documentVisibleTo` in the same
 * query, so one the reader can't open is left out, never shown locked.
 */
type AttachmentScope =
  | { kind: 'all' }
  | { kind: 'notice' | 'minutes'; reader: DocumentReader | null };

function meetingAttachmentsQuery(
  db: Db,
  meetingId: string,
  scope: AttachmentScope,
) {
  const conditions = [eq(meetingDocuments.meetingId, meetingId)];
  if (scope.kind !== 'all') {
    conditions.push(
      scope.kind === 'minutes'
        ? eq(meetingDocuments.role, 'minutes')
        : ne(meetingDocuments.role, 'minutes'),
      documentVisibleTo(scope.reader),
    );
  }
  return db
    .select({
      documentId: meetingDocuments.documentId,
      title: documents.title,
      contentType: documents.contentType,
      role: meetingDocuments.role,
      position: meetingDocuments.position,
    })
    .from(meetingDocuments)
    .innerJoin(documents, eq(documents.id, meetingDocuments.documentId))
    .where(and(...conditions))
    .orderBy(asc(meetingDocuments.position));
}

/**
 * Assembles the MeetingDetail body (attendance, motions, roll calls, derived
 * tallies) for one already-selected meeting row. Shared by fetchMeetingRecordFor
 * (public, status/tier-gated) and fetchAdminMeeting (board-only, no gate) so
 * the two cannot drift apart. Deliberately carries NO access control of its
 * own — the status filter and visibleTiers(role) check happen in the two
 * callers, before this function ever runs, and must stay there.
 *
 * `includeProxyIds` is the same admin-caller flag assembleElectionDetail
 * already takes for `ballots` (second instance of the ADR 0017 pattern,
 * recorded in ADR 0018): `viaProxy` is always derived and returned, but the
 * real `proxyId` — which would let a caller work backward to who holds a
 * given proxy — is attached only for the admin caller.
 */
async function assembleMeetingDetail(
  db: Db,
  m: typeof meetings.$inferSelect,
  includeProxyIds: boolean,
  attachmentScope: AttachmentScope,
): Promise<MeetingDetail> {
  const id = m.id;

  // Subqueries keep the batch independent of motion count (and D1's bind
  // limit), including meetings with no motions. The caller already selected
  // this meeting through its status/tier gate before any detail is read.
  const meetingMotionIds = db
    .select({ id: motions.id })
    .from(motions)
    .where(eq(motions.meetingId, id));
  const [
    personRows,
    attendanceRows,
    motionRows,
    eligibilityRows,
    voteRows,
    propertyRows,
    memberAttendanceRows,
    memberVoteRows,
    [currentTotals],
    attachmentRows,
  ] = await db.batch([
    // Historical participants need not hold current authority. Select every
    // Person referenced by this record, without loading the entire roster or
    // canonicalizing away the identity on the historical row.
    db
      .select({ partyId: people.partyId, fullName: people.fullName })
      .from(people).where(sql`${people.partyId} IN (
        SELECT ${boardAttendance.personId} FROM ${boardAttendance}
          WHERE ${boardAttendance.meetingId} = ${id}
        ) OR ${people.partyId} IN (SELECT ${motions.moverPersonId} FROM ${motions}
          WHERE ${motions.meetingId} = ${id}
        ) OR ${people.partyId} IN (SELECT ${motions.secondPersonId} FROM ${motions}
          WHERE ${motions.meetingId} = ${id}
        ) OR ${people.partyId} IN (SELECT ${boardVotes.personId} FROM ${boardVotes}
          WHERE ${boardVotes.motionId} IN (${meetingMotionIds})
        ) OR ${people.partyId} IN (SELECT ${memberAttendance.representedByPersonId} FROM ${memberAttendance}
          WHERE ${memberAttendance.meetingId} = ${id}
        ) OR ${people.partyId} IN (SELECT ${memberVotes.castByPersonId} FROM ${memberVotes}
          WHERE ${memberVotes.motionId} IN (${meetingMotionIds})
      )`),
    db
      .select({
        personId: boardAttendance.personId,
        present: boardAttendance.present,
      })
      .from(boardAttendance)
      .where(eq(boardAttendance.meetingId, id)),
    db
      .select()
      .from(motions)
      .where(eq(motions.meetingId, id))
      .orderBy(asc(motions.sequence)),
    db
      .select({
        motionId: motionEligibility.motionId,
        eligibleCount: count(),
        eligibleWeight: sql<number>`sum(${motionEligibility.weight})`,
      })
      .from(motionEligibility)
      .where(inArray(motionEligibility.motionId, meetingMotionIds))
      .groupBy(motionEligibility.motionId),
    db
      .select({
        motionId: boardVotes.motionId,
        personId: boardVotes.personId,
        choice: boardVotes.choice,
      })
      .from(boardVotes)
      .where(inArray(boardVotes.motionId, meetingMotionIds)),
    // Include inactive/retired Lots when referenced by historical records.
    db
      .select({
        id: lots.id,
        address: lots.address,
        voteWeight: lots.voteWeight,
      })
      .from(lots).where(sql`${lots.id} IN (
        SELECT ${memberAttendance.propertyId} FROM ${memberAttendance}
          WHERE ${memberAttendance.meetingId} = ${id}
        UNION SELECT ${memberVotes.propertyId} FROM ${memberVotes}
          WHERE ${memberVotes.motionId} IN (${meetingMotionIds})
      )`),
    db
      .select({
        propertyId: memberAttendance.propertyId,
        present: memberAttendance.present,
        representedByPersonId: memberAttendance.representedByPersonId,
        proxyId: memberAttendance.proxyId,
      })
      .from(memberAttendance)
      .where(eq(memberAttendance.meetingId, id)),
    db
      .select({
        motionId: memberVotes.motionId,
        propertyId: memberVotes.propertyId,
        castByPersonId: memberVotes.castByPersonId,
        proxyId: memberVotes.proxyId,
        weight: memberVotes.weight,
        choice: memberVotes.choice,
      })
      .from(memberVotes)
      .where(inArray(memberVotes.motionId, meetingMotionIds)),
    // One aggregate supplies both the quorum denominator and the current
    // roster fallback for motions without a snapshot. SUM over no rows is 0.
    db
      .select({
        eligibleCount: count(),
        eligibleWeight: sql<number>`coalesce(sum(${lots.voteWeight}), 0)`,
      })
      .from(lots)
      .where(eq(lots.status, 'active')),
    meetingAttachmentsQuery(db, id, attachmentScope),
  ]);

  const nameOf = new Map(
    personRows.map((p) => [
      p.partyId,
      personDisplayLabel(p.fullName, p.partyId),
    ]),
  );
  const addressOf = new Map(propertyRows.map((p) => [p.id, p.address]));
  const weightOf = new Map(propertyRows.map((p) => [p.id, p.voteWeight]));
  const eligibilityByMotion = new Map<string, EligibilityTotals>(
    eligibilityRows.map(({ motionId, ...totals }) => [
      motionId,
      { ...totals, eligibilityFrozen: true },
    ]),
  );
  const fallback: EligibilityTotals = {
    ...currentTotals,
    eligibilityFrozen: false,
  };
  const totalActiveWeight = currentTotals.eligibleWeight;

  // Keep each roll call grouped by its motion as well as scoped in SQL.
  const votesByMotion = new Map<string, typeof voteRows>();
  for (const vote of voteRows) {
    const list = votesByMotion.get(vote.motionId) ?? [];
    list.push(vote);
    votesByMotion.set(vote.motionId, list);
  }
  const memberVotesByMotion = new Map<string, typeof memberVoteRows>();
  for (const vote of memberVoteRows) {
    const list = memberVotesByMotion.get(vote.motionId) ?? [];
    list.push(vote);
    memberVotesByMotion.set(vote.motionId, list);
  }

  return {
    id: m.id,
    body: m.body,
    kind: m.kind,
    date: m.date,
    title: m.title,
    status: m.status,
    visibility: m.visibility,
    startTime: m.startTime,
    location: m.location,
    summaryMd: m.summaryMd,
    agenda: m.agenda,
    calendarEntryId: includeProxyIds ? m.calendarEntryId : null,
    attachments: attachmentRows,
    quorumRequired: m.quorumRequired,
    motionCount: motionRows.length,
    attendance: attendanceRows.map((a) => ({
      personId: a.personId,
      fullName: nameOf.get(a.personId) ?? 'Unknown',
      present: a.present,
    })),
    memberAttendance: memberAttendanceRows.map((a) => ({
      propertyId: a.propertyId,
      address: addressOf.get(a.propertyId) ?? 'Unknown',
      present: a.present,
      weight: weightOf.get(a.propertyId) ?? 0,
      representedByName: a.representedByPersonId
        ? (nameOf.get(a.representedByPersonId) ?? null)
        : null,
      viaProxy: a.proxyId !== null,
      proxyId: includeProxyIds ? a.proxyId : null,
    })),
    totalActiveWeight,
    motions: motionRows.map((mo) => {
      const votes = votesByMotion.get(mo.id) ?? [];
      const mVotes = memberVotesByMotion.get(mo.id) ?? [];
      const eligibility = eligibilityByMotion.get(mo.id) ?? fallback;
      return {
        id: mo.id,
        sequence: mo.sequence,
        text: mo.text,
        votingState: mo.votingState,
        moverName: mo.moverPersonId
          ? (nameOf.get(mo.moverPersonId) ?? null)
          : null,
        secondName: mo.secondPersonId
          ? (nameOf.get(mo.secondPersonId) ?? null)
          : null,
        outcome: mo.outcome,
        ...eligibility,
        tally: tallyVotes(votes),
        votes: votes.map((v) => ({
          personId: v.personId,
          fullName: nameOf.get(v.personId) ?? 'Unknown',
          choice: v.choice,
        })),
        memberVotes: mVotes.map((v) => ({
          propertyId: v.propertyId,
          address: addressOf.get(v.propertyId) ?? 'Unknown',
          choice: v.choice,
          weight: v.weight,
          castByName: v.castByPersonId
            ? (nameOf.get(v.castByPersonId) ?? null)
            : null,
          viaProxy: v.proxyId !== null,
          proxyId: includeProxyIds ? v.proxyId : null,
        })),
        // Weight comes from each vote's own stored `weight` snapshot, never
        // recomputed from the property's current voteWeight — that would
        // defeat the snapshot when a weight is corrected after the fact.
        memberTally: tallyVotes(mVotes),
      };
    }),
  };
}

/**
 * One in-tier meeting's Meeting Notice (ADR 0031): what `/meetings/[id]`
 * shows in every state. Null when the meeting is missing or above the
 * caller's tier, so the page renders 404.
 *
 * The tier filter is the only gate, because the notice is public at the
 * meeting's tier whatever its status. Nothing from the Meeting Record is
 * selected into the result: that is fetchMeetingRecordFor's, behind its own
 * status gate. Previous and next, and the approving meeting, are chosen only
 * among meetings that would themselves render for the caller, so no link here
 * leads to a 404.
 */
export async function fetchMeetingNoticeFor(
  env: Env,
  reader: MeetingReader,
  id: string,
): Promise<MeetingNotice | null> {
  const db = getDb(env);
  const documentReader = documentReaderOf(reader);
  const tiers = visibleTiers(documentReader?.contentTier ?? 'visitor');
  const found = await db
    .select({
      id: meetings.id,
      body: meetings.body,
      kind: meetings.kind,
      date: meetings.date,
      title: meetings.title,
      startTime: meetings.startTime,
      location: meetings.location,
      agenda: meetings.agenda,
      status: meetings.status,
      approvedAt: meetings.approvedAt,
      approvedByMotionId: meetings.approvedByMotionId,
      createdAt: meetings.createdAt,
    })
    .from(meetings)
    .where(and(eq(meetings.id, id), inArray(meetings.visibility, tiers)))
    .limit(1);
  if (found.length === 0) return null;
  const m = found[0];
  const state = meetingState(m, associationDateIso());

  // The nearest meeting of the same body in each direction, by date, then
  // creation time, then id so two rows created in the same instant still
  // order. Among the meetings that render for this caller only.
  const sameBody = and(
    eq(meetings.body, m.body),
    inArray(meetings.visibility, tiers),
  );
  const neighbor = { id: meetings.id, date: meetings.date };
  const [previous, next, approving, attachments] = await db.batch([
    db
      .select(neighbor)
      .from(meetings)
      .where(
        and(
          sameBody,
          or(
            lt(meetings.date, m.date),
            and(eq(meetings.date, m.date), lt(meetings.createdAt, m.createdAt)),
            and(
              eq(meetings.date, m.date),
              eq(meetings.createdAt, m.createdAt),
              lt(meetings.id, m.id),
            ),
          ),
        ),
      )
      .orderBy(desc(meetings.date), desc(meetings.createdAt), desc(meetings.id))
      .limit(1),
    db
      .select(neighbor)
      .from(meetings)
      .where(
        and(
          sameBody,
          or(
            gt(meetings.date, m.date),
            and(eq(meetings.date, m.date), gt(meetings.createdAt, m.createdAt)),
            and(
              eq(meetings.date, m.date),
              eq(meetings.createdAt, m.createdAt),
              gt(meetings.id, m.id),
            ),
          ),
        ),
      )
      .orderBy(asc(meetings.date), asc(meetings.createdAt), asc(meetings.id))
      .limit(1),
    // The meeting whose motion approved these minutes, linked only when it
    // renders for the caller. An unset motion id matches no row.
    db
      .select(neighbor)
      .from(motions)
      .innerJoin(meetings, eq(motions.meetingId, meetings.id))
      .where(
        and(
          eq(motions.id, m.approvedByMotionId ?? ''),
          inArray(meetings.visibility, tiers),
        ),
      )
      .limit(1),
    meetingAttachmentsQuery(db, m.id, {
      kind: 'notice',
      reader: documentReader,
    }),
  ]);

  const approved = state === 'approved';
  return {
    id: m.id,
    body: m.body,
    kind: m.kind,
    date: m.date,
    title: m.title,
    startTime: m.startTime,
    location: m.location,
    agenda: m.agenda,
    attachments,
    state,
    minutesApprovedOn:
      approved && m.approvedAt ? associationDateIso(m.approvedAt) : null,
    approvingMeeting: approved ? (approving[0] ?? null) : null,
    previous: previous[0] ?? null,
    next: next[0] ?? null,
  };
}

/**
 * One approved, in-tier meeting's Meeting Record: attendance, motions, roll
 * calls, the summary and the minutes. The status AND tier gate here is the
 * record's whole invariant (ADR 0014, kept by ADR 0031) — it stays in this
 * function, not in the shared assembler, and is NOT relaxed for a board
 * caller: a board member sees a meeting's record on its page only once the
 * minutes are approved, exactly as a homeowner does. Drafts' records are
 * reachable only through fetchAdminMeeting.
 */
export async function fetchMeetingRecordFor(
  env: Env,
  reader: MeetingReader,
  id: string,
): Promise<MeetingDetail | null> {
  const db = getDb(env);
  const documentReader = documentReaderOf(reader);
  const found = await db
    .select()
    .from(meetings)
    .where(
      and(
        eq(meetings.id, id),
        eq(meetings.status, 'approved'),
        inArray(
          meetings.visibility,
          visibleTiers(documentReader?.contentTier ?? 'visitor'),
        ),
      ),
    )
    .limit(1);
  if (found.length === 0) return null;
  return assembleMeetingDetail(db, found[0], false, {
    kind: 'minutes',
    reader: documentReader,
  });
}

/**
 * Board-only: one meeting including drafts, with attendance, motions, and
 * roll calls. Carries NO status or tier gate of its own — same contract as
 * fetchAdminMeetings — so every call site MUST be requireBoard-gated.
 */
export async function fetchAdminMeeting(
  env: Env,
  id: string,
): Promise<MeetingDetail | null> {
  const db = getDb(env);
  const found = await db
    .select()
    .from(meetings)
    .where(eq(meetings.id, id))
    .limit(1);
  if (found.length === 0) return null;
  return assembleMeetingDetail(db, found[0], true, { kind: 'all' });
}

// Every visibility tier — used by fetchAdminResolutions to share the masking
// helpers below without actually masking anything, since the admin read has
// no tier gate of its own.
const ALL_VISIBILITIES: Visibility[] = ['public', 'homeowner', 'board'];

type ResolutionRow = typeof resolutions.$inferSelect;

/**
 * The columns the chain walk and supersededByNumber actually need to resolve
 * a predecessor/successor's identity or continue the walk — never the full
 * row. Projected out as its own type (rather than reusing ResolutionRow) so
 * the public read path can select just these columns in SQL instead of
 * pulling every candidate row's full body_md into memory (see Important 3 in
 * the Task 3 review).
 */
interface ResolutionChainRow {
  id: string;
  number: string;
  title: string;
  visibility: Visibility;
  supersedesId: string | null;
}

function toChainRow(r: ResolutionRow): ResolutionChainRow {
  return {
    id: r.id,
    number: r.number,
    title: r.title,
    visibility: r.visibility,
    supersedesId: r.supersedesId,
  };
}

/** Indexes `rows` by the id of the resolution each one supersedes. */
function indexBySuccessor(
  rows: ResolutionChainRow[],
): Map<string, ResolutionChainRow> {
  const map = new Map<string, ResolutionChainRow>();
  for (const r of rows) {
    if (r.supersedesId) map.set(r.supersedesId, r);
  }
  return map;
}

/**
 * Walks `row`'s supersession chain backwards through `supersedesId`,
 * newest-predecessor-first / oldest-last, re-applying the tier filter at
 * every step: a predecessor outside `tiers` is emitted as
 * `{ id: null, number: null, title: null, visible: false }` so the chain's
 * true length is still visible without leaking the hidden record's identity.
 * The walk still follows a masked link's OWN supersedesId — the point of the
 * masked entry is that the chain doesn't read as shorter than it actually
 * is, not that it gets truncated at the first hidden link.
 *
 * Carries a visited-set, freshly created on every call and stopping on a
 * repeat: `resolutions.supersedes_id` is unique and RESTRICT-guarded, so
 * cycles cannot arise through the admin API (Task 4), but this function
 * must not trust that from the read side — bad data reachable only by
 * direct DB access must still render, not hang. This set MUST stay a local
 * declared fresh per call, never hoisted to module/function-call scope
 * shared across rows or requests: a Worker isolate can serve many requests
 * from one module instance, and multiple resolutions are walked within a
 * single fetchResolutionsFor/fetchAdminResolutions call — a shared set would
 * treat an earlier row's already-visited ids as "seen" for a later,
 * unrelated row's walk and truncate it. See "does not truncate a later
 * chain..." in resolution-reads.test.ts, which pins this down.
 */
function buildChain(
  row: { id: string; supersedesId: string | null },
  tiers: Visibility[],
  byId: Map<string, ResolutionChainRow>,
): ResolutionChainLink[] {
  const chain: ResolutionChainLink[] = [];
  const visited = new Set<string>([row.id]);
  let nextId = row.supersedesId;
  while (nextId) {
    if (visited.has(nextId)) break;
    visited.add(nextId);
    const pred = byId.get(nextId);
    if (!pred) break;
    chain.push(
      tiers.includes(pred.visibility)
        ? {
            id: pred.id,
            number: pred.number,
            title: pred.title,
            visible: true,
          }
        : { id: null, number: null, title: null, visible: false },
    );
    nextId = pred.supersedesId;
  }
  return chain;
}

/**
 * Assembles one ResolutionDetail from an already-selected row, given the
 * caller's tiers, a lookup of every (non-draft) resolution by id (for the
 * chain walk), and a reverse supersedesId index (for supersededByNumber).
 */
function toResolutionDetail(
  row: ResolutionRow,
  tiers: Visibility[],
  byId: Map<string, ResolutionChainRow>,
  supersededBy: Map<string, ResolutionChainRow>,
): ResolutionDetail {
  const chain = buildChain(row, tiers, byId);

  const successor = supersededBy.get(row.id);
  // Subject to the same tier filter as everything else: an out-of-tier
  // successor must not leak its number here either, or the chain-walk
  // masking above would be pointless from the other direction.
  const supersededByNumber =
    successor && tiers.includes(successor.visibility) ? successor.number : null;

  // supersedesId names the SAME record that chain[0] represents — chain[0],
  // when present, IS the immediate predecessor, computed by the same tier
  // check above. Reuse its `visible` flag rather than re-deriving it, so
  // this can never drift out of sync with the chain's own masking: leaking
  // the real id here after chain[0] already masked it would hand a visitor
  // the hidden resolution's identity from the other direction.
  const supersedesId =
    row.supersedesId !== null && chain[0]?.visible ? row.supersedesId : null;

  return {
    id: row.id,
    number: row.number,
    title: row.title,
    status: row.status,
    visibility: row.visibility,
    effectiveDate: row.effectiveDate,
    bodyMd: row.bodyMd,
    adoptedByMotionId: row.adoptedByMotionId,
    supersedesId,
    supersededByNumber,
    chain,
  };
}

/**
 * Non-draft resolutions visible to `role`, each with its full body and
 * supersession chain. `status != 'draft'` is UNCONDITIONAL and is
 * deliberately NOT relaxed for a board caller — mirrors ADR 0014 for
 * meetings: a draft resolution is not a record of anything adopted yet, so
 * the public read path must never surface one regardless of who asks.
 * Drafts are reachable only through fetchAdminResolutions. By default only
 * `in_force` resolutions are returned; `includeHistoric: true` adds
 * `superseded` and `repealed` for the "?status=all" view — `draft` is never
 * included by either mode.
 *
 * Returns full ResolutionDetail rather than a summary: the resolutions book
 * renders each entry's body and chain inline on one page, and resolutions
 * are few enough in number and short enough in body that this costs
 * nothing. There is deliberately no single-resolution fetch — see the
 * task brief for why a fetchResolutionFor would have no consumer.
 */
export async function fetchResolutionsFor(
  env: Env,
  role: Role,
  opts?: { includeHistoric?: boolean },
): Promise<ResolutionDetail[]> {
  const db = getDb(env);
  const tiers = visibleTiers(role);
  const statuses: ResolutionStatus[] = opts?.includeHistoric
    ? PUBLIC_RESOLUTION_STATUSES
    : ['in_force'];

  // A projected, non-draft lookup for the chain walk and supersededBy index.
  // Never the full row (no body_md — the walk only needs identity columns)
  // and never a draft: a draft predecessor/successor isn't producible
  // through the admin API (Task 4), so treating one as unresolvable bad
  // data and letting it hit the existing dangling-FK fallback in buildChain
  // is simpler than adding a second masking rule alongside the tier check.
  const lookupRows = await db
    .select({
      id: resolutions.id,
      number: resolutions.number,
      title: resolutions.title,
      visibility: resolutions.visibility,
      supersedesId: resolutions.supersedesId,
    })
    .from(resolutions)
    .where(ne(resolutions.status, 'draft'));
  const byId = new Map(lookupRows.map((r) => [r.id, r]));
  const supersededBy = indexBySuccessor(lookupRows);

  // The returned list's own status/tier predicates run in SQL, not a JS
  // filter over an unbounded SELECT * — this is the same shape as
  // fetchMeetingsFor's where(and(eq(status, 'approved'), inArray(...))).
  const rows = await db
    .select()
    .from(resolutions)
    .where(
      and(
        inArray(resolutions.status, statuses),
        inArray(resolutions.visibility, tiers),
      ),
    )
    .orderBy(desc(resolutions.createdAt));

  return rows.map((r) => toResolutionDetail(r, tiers, byId, supersededBy));
}

/**
 * Board-only: every resolution including drafts, with no tier filter — same
 * contract as fetchAdminMeetings — so every call site MUST be
 * requireBoard-gated. Chain links, supersedesId, and supersededByNumber are
 * never masked here since ALL_VISIBILITIES includes every tier.
 */
export async function fetchAdminResolutions(
  env: Env,
): Promise<ResolutionDetail[]> {
  const db = getDb(env);
  // Admin returns every row's full detail regardless of status or tier, so
  // there is no narrower SQL predicate to push down here — this SELECT * is
  // already exactly the rows the caller gets back, unlike the public read.
  const all = await db
    .select()
    .from(resolutions)
    .orderBy(desc(resolutions.createdAt));
  const chainRows = all.map(toChainRow);
  const byId = new Map(chainRows.map((r) => [r.id, r]));
  const supersededBy = indexBySuccessor(chainRows);

  return all.map((r) =>
    toResolutionDetail(r, ALL_VISIBILITIES, byId, supersededBy),
  );
}

type ElectionRow = typeof elections.$inferSelect;

interface ElectionEligibilityResult {
  totals: EligibilityTotals;
  rows: ElectionEligibleProperty[];
}

/**
 * Loads selected election snapshots in bounded IN-query batches, then reads
 * the current active roster at most once when one or more elections need the
 * legacy/no-snapshot fallback. Keeping this outside the per-election assembler
 * prevents eligibility reads from growing linearly with the list length.
 *
 * Batching is `chunkedIn`'s job (see `../db/chunked`). Ordering survives it:
 * batches partition by election id, and the rows are grouped per election
 * below, so within-batch ordering is all this needs.
 */
async function electionEligibilityById(
  db: Db,
  electionIds: string[],
): Promise<Map<string, ElectionEligibilityResult>> {
  if (electionIds.length === 0) return new Map();

  const snapshotRows = await chunkedIn(electionIds, (ids) =>
    db
      .select({
        electionId: electionEligibility.electionId,
        propertyId: electionEligibility.propertyId,
        address: lots.address,
        weight: electionEligibility.weight,
      })
      .from(electionEligibility)
      .innerJoin(lots, eq(electionEligibility.propertyId, lots.id))
      .where(inArray(electionEligibility.electionId, ids))
      .orderBy(
        asc(electionEligibility.electionId),
        asc(electionEligibility.propertyId),
      ),
  );
  const snapshots = new Map<string, ElectionEligibleProperty[]>();
  for (const { electionId, ...row } of snapshotRows) {
    const rows = snapshots.get(electionId) ?? [];
    rows.push(row);
    snapshots.set(electionId, rows);
  }

  const needsFallback = electionIds.some(
    (electionId) => !snapshots.has(electionId),
  );
  const currentRows = needsFallback
    ? await db
        .select({
          propertyId: lots.id,
          address: lots.address,
          weight: lots.voteWeight,
        })
        .from(lots)
        .where(eq(lots.status, 'active'))
        .orderBy(asc(lots.id))
    : null;
  const fallback: ElectionEligibilityResult | null = currentRows
    ? {
        totals: {
          eligibleCount: currentRows.length,
          eligibleWeight: currentRows.reduce((sum, row) => sum + row.weight, 0),
          eligibilityFrozen: false,
        },
        rows: currentRows,
      }
    : null;

  const result = new Map<string, ElectionEligibilityResult>();
  for (const electionId of electionIds) {
    const rows = snapshots.get(electionId);
    if (rows) {
      result.set(electionId, {
        totals: {
          eligibleCount: rows.length,
          eligibleWeight: rows.reduce((sum, row) => sum + row.weight, 0),
          eligibilityFrozen: true,
        },
        rows,
      });
    } else {
      if (!fallback) throw new Error('Missing election eligibility fallback');
      result.set(electionId, fallback);
    }
  }
  return result;
}

/** One election's candidates, ordered by sequence. */
async function fetchCandidatesFor(
  db: Db,
  electionId: string,
): Promise<CandidateSummary[]> {
  const rows = await db
    .select()
    .from(candidates)
    .where(eq(candidates.electionId, electionId))
    .orderBy(asc(candidates.sequence));
  return rows.map((c) => ({
    id: c.id,
    fullName: c.fullName,
    personId: c.personId,
    statementMd: c.statementMd,
    sequence: c.sequence,
    votes: c.votes,
    won: c.won,
    withdrawn: c.withdrawn,
  }));
}

/** ballotsCast and weightCast for one election, from a single aggregate query. */
async function fetchTurnoutCounts(
  db: Db,
  electionId: string,
): Promise<{ ballotsCast: number; weightCast: number }> {
  const [row] = await db
    .select({
      ballotsCast: count(),
      weightCast: sql<number>`coalesce(sum(${ballots.weight}), 0)`,
    })
    .from(ballots)
    .where(eq(ballots.electionId, electionId));
  return row;
}

/**
 * The per-lot ballot list for one election, with each property's address
 * resolved the same way Person and property names are resolved elsewhere
 * in this file: an unscoped lookup, then a map. Board-only — never called
 * from the public read path. See fetchElectionsFor's ballots: null contract.
 */
async function fetchBallotRowsFor(
  db: Db,
  electionId: string,
): Promise<BallotRow[]> {
  const rows = await db
    .select({
      propertyId: ballots.propertyId,
      weight: ballots.weight,
      proxyId: ballots.proxyId,
      castByPersonId: ballots.castByPersonId,
    })
    .from(ballots)
    .where(eq(ballots.electionId, electionId))
    .orderBy(asc(ballots.propertyId));
  if (rows.length === 0) return [];
  // Chunked: one bound parameter per lot that cast, so an election with more
  // voting lots than D1's limit would otherwise fail the board Elections
  // panel. Batch order doesn't matter — the rows become a Map below.
  const propertyRows = await chunkedIn(
    rows.map((r) => r.propertyId),
    (propertyIds) =>
      db
        .select({ id: lots.id, address: lots.address })
        .from(lots)
        .where(inArray(lots.id, propertyIds)),
  );
  const addressOf = new Map(propertyRows.map((p) => [p.id, p.address]));
  return rows.map((r) => ({
    propertyId: r.propertyId,
    address: addressOf.get(r.propertyId) ?? 'Unknown',
    weight: r.weight,
    viaProxy: r.proxyId !== null,
    proxyId: r.proxyId,
    castByPersonId: r.castByPersonId,
  }));
}

/**
 * Assembles one ElectionDetail from an already-selected election row.
 * `includeBallots` is the ONLY thing that distinguishes the public and admin
 * assembly — turnout (a count and a sum) is always computed, but the per-lot
 * ballots list is fetched and attached only for the admin caller. This is a
 * privacy decision, not an optimization: publishing which lots returned a
 * ballot beside per-candidate tallies is exactly what lets someone deduce an
 * individual vote in a small race. Carries NO status or tier gate of its own
 * — those live in the two callers below, before this function ever runs.
 */
async function assembleElectionDetail(
  db: Db,
  row: ElectionRow,
  includeBallots: boolean,
  eligibility: ElectionEligibilityResult,
): Promise<ElectionDetail> {
  const [candidateRows, turnout] = await Promise.all([
    fetchCandidatesFor(db, row.id),
    fetchTurnoutCounts(db, row.id),
  ]);
  const ballotRows = includeBallots
    ? await fetchBallotRowsFor(db, row.id)
    : null;

  return {
    id: row.id,
    meetingId: row.meetingId,
    title: row.title,
    seats: row.seats,
    electionDate: row.electionDate,
    source: row.source,
    status: row.status,
    visibility: row.visibility,
    candidates: candidateRows,
    turnout: {
      ballotsCast: turnout.ballotsCast,
      weightCast: turnout.weightCast,
      ...eligibility.totals,
    },
    eligibleProperties: includeBallots ? eligibility.rows : null,
    ballots: ballotRows,
    calendarEntryId: includeBallots ? row.calendarEntryId : null,
  };
}

/**
 * Closed or certified elections visible to `role`, each with full candidate
 * and turnout detail. The status filter is UNCONDITIONAL and is deliberately
 * NOT relaxed for a board caller — mirrors ADR 0014 for meetings and
 * fetchResolutionsFor's `status != 'draft'` gate: a draft election is not yet
 * a record of anything, and a void election is an abandoned one, so neither
 * belongs on a public surface regardless of who asks. Drafts and void
 * elections are reachable only through fetchAdminElections.
 *
 * `ballots` is always null here — see ElectionDetail's own doc comment and
 * assembleElectionDetail above for why the per-lot list is board-only.
 *
 * There is deliberately no single-election fetch — elections are roughly
 * annual, so a list page renders every one inline, same reasoning as
 * fetchResolutionsFor.
 */
export async function fetchElectionsFor(
  env: Env,
  role: Role,
): Promise<ElectionDetail[]> {
  const db = getDb(env);
  const rows = await db
    .select()
    .from(elections)
    .where(
      and(
        inArray(elections.status, RECORDED_ELECTION_STATUSES),
        inArray(elections.visibility, visibleTiers(role)),
      ),
    )
    .orderBy(desc(elections.electionDate));
  if (rows.length === 0) return [];
  const eligibilityByElection = await electionEligibilityById(
    db,
    rows.map((row) => row.id),
  );
  return Promise.all(
    rows.map((row) => {
      const eligibility = eligibilityByElection.get(row.id);
      if (!eligibility) throw new Error('Missing election eligibility totals');
      return assembleElectionDetail(db, row, false, eligibility);
    }),
  );
}

/**
 * Board-only: every election including drafts and void ones, newest first,
 * with the per-lot ballots list attached — same contract shape as
 * fetchAdminMeetings/fetchAdminResolutions, so every call site MUST be
 * requireBoard-gated. Carries no status or tier gate of its own.
 */
export async function fetchAdminElections(env: Env): Promise<ElectionDetail[]> {
  const db = getDb(env);
  const rows = await db
    .select()
    .from(elections)
    .orderBy(desc(elections.electionDate));
  if (rows.length === 0) return [];
  const eligibilityByElection = await electionEligibilityById(
    db,
    rows.map((row) => row.id),
  );
  return Promise.all(
    rows.map((row) => {
      const eligibility = eligibilityByElection.get(row.id);
      if (!eligibility) throw new Error('Missing election eligibility totals');
      return assembleElectionDetail(db, row, true, eligibility);
    }),
  );
}

/**
 * Board-only: every proxy, newest first, with property address and Person
 * names resolved so the panel needs no second lookup — the same
 * full-detail-on-list shape as fetchAdminElections. There is deliberately no
 * public or tier-gated sibling: who delegated to whom is more sensitive than
 * the fact of it, which the derived viaProxy already surfaces at the
 * meeting's own tier. Every call site MUST be requireBoard-gated.
 */
export async function fetchAdminProxies(env: Env): Promise<ProxyDetail[]> {
  const db = getDb(env);
  const rows = await db.select().from(proxies).orderBy(desc(proxies.createdAt));
  if (rows.length === 0) return [];
  const propertyRows = await db
    .select({ id: lots.id, address: lots.address })
    .from(lots);
  const addressOf = new Map(propertyRows.map((p) => [p.id, p.address]));
  const nameOf = await personNameMap(db);
  return rows.map((r) => ({
    id: r.id,
    propertyId: r.propertyId,
    address: addressOf.get(r.propertyId) ?? 'Unknown',
    grantorPersonId: r.grantorPersonId,
    grantorName: nameOf.get(r.grantorPersonId) ?? 'Unknown',
    holderName: r.holderName,
    holderPersonId: r.holderPersonId,
    holderPersonName: r.holderPersonId
      ? (nameOf.get(r.holderPersonId) ?? null)
      : null,
    meetingId: r.meetingId,
    electionId: r.electionId,
  }));
}

/**
 * Minimal metadata for occasions a homeowner can still grant a proxy for
 * (and, in PR 7c, vote at): member-body meetings and non-terminal elections
 * dated today or later, filtered by the caller's visibility tier but NOT by
 * status — a scheduled meeting whose minutes are still draft is exactly the
 * thing a proxy is granted for. This is the deliberate ADR 0019 narrowing of
 * ADR 0014: scheduled existence (title/date) at the occasion's own tier,
 * never content. `today` is an ISO date so callers and tests agree on the
 * boundary; dates are ISO strings, so lexical >= is date >=.
 */
export async function fetchUpcomingOccasionsFor(
  env: Env,
  role: Role,
  today: string,
): Promise<UpcomingOccasion[]> {
  const db = getDb(env);
  const tiers = visibleTiers(role);
  const meetingRows = await db
    .select({ id: meetings.id, title: meetings.title, date: meetings.date })
    .from(meetings)
    .where(
      and(
        eq(meetings.body, 'member'),
        gte(meetings.date, today),
        inArray(meetings.visibility, tiers),
      ),
    );
  const electionRows = await db
    .select({
      id: elections.id,
      title: elections.title,
      date: elections.electionDate,
      seats: elections.seats,
    })
    .from(elections)
    .where(
      and(
        gte(elections.electionDate, today),
        notInArray(elections.status, ['closed', 'certified', 'void']),
        inArray(elections.visibility, tiers),
      ),
    );
  const out: UpcomingOccasion[] = [
    ...meetingRows.map((m) => ({
      kind: 'meeting' as const,
      id: m.id,
      title: m.title,
      date: m.date,
      seats: null,
    })),
    ...electionRows.map((e) => ({
      kind: 'election' as const,
      id: e.id,
      title: e.title,
      date: e.date,
      seats: e.seats,
    })),
  ];
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * The site's own meetings and elections dated `from` through `to`
 * (`YYYY-MM-DD`, inclusive), as the Community Calendar shows them (#736).
 *
 * Every meeting at the caller's tier counts, board-body and Upcoming ones
 * included: a meeting's `draft` status is its minutes, not its existence
 * (ADR 0031). An election counts only while it is `open`. A draft election
 * isn't published yet, and a closed, certified or void one has nothing left
 * to schedule, so the status filter is unconditional, a board caller's
 * included. Like `fetchUpcomingOccasionsFor`, this is the ADR 0019 narrowing:
 * scheduled existence only (title, day, time, place) at the record's own
 * tier, never its content.
 */
export async function fetchCalendarRecordsFor(
  env: Env,
  role: Role,
  from: string,
  to: string,
): Promise<CalendarRecord[]> {
  const db = getDb(env);
  const tiers = visibleTiers(role);
  const [meetingRows, electionRows] = await Promise.all([
    db
      .select({
        id: meetings.id,
        title: meetings.title,
        date: meetings.date,
        startTime: meetings.startTime,
        location: meetings.location,
        calendarEntryId: meetings.calendarEntryId,
        // Whether there is an agenda, never the agenda itself: the calendar
        // shows only scheduled existence.
        hasAgenda: sql<number>`${meetings.agenda} IS NOT NULL`,
      })
      .from(meetings)
      .where(
        and(
          gte(meetings.date, from),
          lte(meetings.date, to),
          inArray(meetings.visibility, tiers),
        ),
      ),
    db
      .select({
        id: elections.id,
        title: elections.title,
        date: elections.electionDate,
        calendarEntryId: elections.calendarEntryId,
      })
      .from(elections)
      .where(
        and(
          gte(elections.electionDate, from),
          lte(elections.electionDate, to),
          eq(elections.status, 'open'),
          inArray(elections.visibility, tiers),
        ),
      ),
  ]);
  return [
    ...meetingRows.map((m) => ({
      kind: 'meeting' as const,
      id: m.id,
      title: m.title,
      date: m.date,
      startTime: m.startTime,
      location: m.location,
      calendarEntryId: m.calendarEntryId,
      hasAgenda: Boolean(m.hasAgenda),
    })),
    ...electionRows.map((e) => ({
      kind: 'election' as const,
      id: e.id,
      title: e.title,
      date: e.date,
      startTime: null,
      location: null,
      calendarEntryId: e.calendarEntryId,
      hasAgenda: false,
    })),
  ];
}

/**
 * The caller's own active lots with the Persons who may act for them, for the
 * grant form's pickers. Since #248 part 2 that list is the roster's Lot
 * Authority — Ownership, or Representation of an owning Organization — rather
 * than the lot's active `owners` rows.
 */
export async function fetchMemberLots(
  env: Env,
  propertyIds: string[],
): Promise<MemberLot[]> {
  if (propertyIds.length === 0) return [];
  const db = getDb(env);
  const lotRows = await db
    .select({
      id: lots.id,
      address: lots.address,
      unit: lots.unit,
    })
    .from(lots)
    .where(and(inArray(lots.id, propertyIds), eq(lots.status, 'active')));
  const holders = await fetchLotAuthority(
    db,
    propertyIds,
    associationDateIso(),
  );
  return lotRows.map((l) => ({
    ...l,
    persons: holders
      .filter((h) => h.lotId === l.id)
      .map((h) => ({ id: h.personId, fullName: h.fullName })),
  }));
}

/**
 * The caller's proxy lists: granted = proxies FOR the caller's lots; held =
 * proxies naming a Person with authority over one of the caller's lots as
 * holder. Scoped
 * reads only — this is the homeowner sibling of the board-only
 * fetchAdminProxies and must never widen to other lots' proxies. Every call
 * site is requireMemberApi-gated.
 *
 * Occasion title/date retain ADR 0019's own-lot exception for granted rows:
 * a lot's own people may always see which occasion it is committed to, even
 * above their tier. A held row for another lot keeps the proxy itself visible
 * but redacts title/date unless the occasion is within the caller's tier.
 */
export async function fetchMemberProxies(
  env: Env,
  role: Role,
  propertyIds: string[],
): Promise<MemberProxyLists> {
  if (propertyIds.length === 0) return { granted: [], held: [] };
  const db = getDb(env);
  const myPersonIds = [
    ...new Set(
      (await fetchLotAuthority(db, propertyIds, associationDateIso())).map(
        (h) => h.personId,
      ),
    ),
  ];
  const rows = await db
    .select()
    .from(proxies)
    .where(
      myPersonIds.length > 0
        ? or(
            inArray(proxies.propertyId, propertyIds),
            inArray(proxies.holderPersonId, myPersonIds),
          )
        : inArray(proxies.propertyId, propertyIds),
    )
    .orderBy(desc(proxies.createdAt));
  if (rows.length === 0) return { granted: [], held: [] };
  const propRows = await db
    .select({ id: lots.id, address: lots.address })
    .from(lots);
  const addressOf = new Map(propRows.map((p) => [p.id, p.address]));
  const nameOf = await personNameMap(db);
  const meetingRows = await db
    .select({
      id: meetings.id,
      title: meetings.title,
      date: meetings.date,
      visibility: meetings.visibility,
    })
    .from(meetings);
  const meetingOf = new Map(meetingRows.map((m) => [m.id, m]));
  const electionRows = await db
    .select({
      id: elections.id,
      title: elections.title,
      date: elections.electionDate,
      visibility: elections.visibility,
    })
    .from(elections);
  const electionOf = new Map(electionRows.map((e) => [e.id, e]));
  const propertyIdSet = new Set(propertyIds);
  const tiers = visibleTiers(role);
  const toDetail = (r: (typeof rows)[number]): MemberProxyDetail => {
    const occ = r.meetingId
      ? meetingOf.get(r.meetingId)
      : r.electionId
        ? electionOf.get(r.electionId)
        : undefined;
    const showOccasion =
      propertyIdSet.has(r.propertyId) ||
      (occ !== undefined && tiers.includes(occ.visibility));
    return {
      id: r.id,
      propertyId: r.propertyId,
      address: addressOf.get(r.propertyId) ?? 'Unknown',
      grantorPersonId: r.grantorPersonId,
      grantorName: nameOf.get(r.grantorPersonId) ?? 'Unknown',
      holderName: r.holderName,
      holderPersonId: r.holderPersonId,
      holderPersonName: r.holderPersonId
        ? (nameOf.get(r.holderPersonId) ?? null)
        : null,
      meetingId: r.meetingId,
      electionId: r.electionId,
      occasionTitle: showOccasion ? (occ?.title ?? null) : null,
      occasionDate: showOccasion ? (occ?.date ?? null) : null,
    };
  };
  const myPersonIdSet = new Set(myPersonIds);
  return {
    granted: rows.filter((r) => propertyIdSet.has(r.propertyId)).map(toDetail),
    held: rows
      .filter(
        (r) => r.holderPersonId !== null && myPersonIdSet.has(r.holderPersonId),
      )
      .map(toDetail),
  };
}
