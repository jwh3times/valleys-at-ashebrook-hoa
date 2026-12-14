// The Review panel's read (#747, spec #715): the board's Review Flag queue
// (ADR 0022 phase 3d, #220). Server-only: `GET /api/admin/review-flags` and the
// `/admin/review` page both call it after their own board check, the page to
// render the panel's first view, the route for the island's reload after a
// write.
import { desc, eq, sql } from 'drizzle-orm';
import { getDb } from '../db/client';
import { auditEvents, reviewFlags } from '../db/audit-schema';
import type { ImpactedKind, ReviewFlagRow } from '../../lib/roster-admin';

export type { ImpactedKind, ReviewFlagRow };

/**
 * The full-detail register: every flag, not only the open ones, so a resolved
 * flag stays visible as history rather than vanishing from the queue that
 * recorded it. Open first, then most recently opened first — the same shape
 * `/api/admin/proxies` and the other phase-3b registers use, and the reason
 * none of them needs a separate single-record read.
 *
 * A read is a read: this writes no ledger row. (The bulk roster export is the
 * one deliberate exception in this program, and it is a POST for that reason.)
 */
export async function listReviewFlags(env: Env): Promise<ReviewFlagRow[]> {
  const db = getDb(env);
  const rows = await db
    .select({
      id: reviewFlags.id,
      category: reviewFlags.category,
      status: reviewFlags.status,
      openedAt: reviewFlags.openedAt,
      resolvedAt: reviewFlags.resolvedAt,
      resolutionCode: reviewFlags.resolutionCode,
      sourceEventId: reviewFlags.sourceEventId,
      impactedProxyId: reviewFlags.impactedProxyId,
      impactedMemberAttendanceId: reviewFlags.impactedMemberAttendanceId,
      impactedMemberVoteId: reviewFlags.impactedMemberVoteId,
      impactedMotionId: reviewFlags.impactedMotionId,
      impactedBallotId: reviewFlags.impactedBallotId,
      impactedBoardTermId: reviewFlags.impactedBoardTermId,
      impactedAccessGrantId: reviewFlags.impactedAccessGrantId,
      impactedEventId: reviewFlags.impactedEventId,
      eventKind: auditEvents.eventKind,
      family: auditEvents.family,
      recordedAt: auditEvents.recordedAt,
      actorKind: auditEvents.actorKind,
      actorAccountId: auditEvents.actorAccountId,
      automaticCause: auditEvents.automaticCause,
    })
    .from(reviewFlags)
    .innerJoin(auditEvents, eq(auditEvents.id, reviewFlags.sourceEventId))
    .orderBy(
      sql`CASE WHEN ${reviewFlags.status} = 'open' THEN 0 ELSE 1 END`,
      desc(reviewFlags.openedAt),
    );

  return rows.map((r) => {
    // Same order as the view's CASE; the at-most-one CHECK makes the first
    // non-null the only non-null.
    const impacted: [ImpactedKind, string | null][] = [
      ['proxy', r.impactedProxyId],
      ['member_attendance', r.impactedMemberAttendanceId],
      ['member_vote', r.impactedMemberVoteId],
      ['motion', r.impactedMotionId],
      ['ballot', r.impactedBallotId],
      ['board_term', r.impactedBoardTermId],
      ['access_grant', r.impactedAccessGrantId],
      ['audit_event', r.impactedEventId],
    ];
    const hit = impacted.find(([, id]) => id !== null);
    return {
      id: r.id,
      category: r.category,
      status: r.status,
      openedAt: r.openedAt.getTime(),
      resolvedAt: r.resolvedAt ? r.resolvedAt.getTime() : null,
      resolutionCode: r.resolutionCode,
      sourceEventId: r.sourceEventId,
      sourceEvent: {
        eventKind: r.eventKind,
        family: r.family,
        recordedAt: r.recordedAt.getTime(),
        actorKind: r.actorKind,
        actorAccountId: r.actorAccountId,
        automaticCause: r.automaticCause,
      },
      impacted: hit ? { kind: hit[0], id: hit[1]! } : null,
    };
  });
}
