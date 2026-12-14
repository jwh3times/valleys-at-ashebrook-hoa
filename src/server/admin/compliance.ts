// The Compliance panel's reads (#747, spec #715): three System-Administrator
// views (#205, #217), each gated on its own technical capability. Server-only:
// each `GET /api/admin/*` route calls its read after its own capability
// guard, and the `/admin/compliance` page calls `readComplianceRecord`, which
// checks each part's capability before that part's read.
import type { AuthContext, Capability } from '../authz/guards';
import type {
  AccessDenialRow,
  AuditIntegrityView,
  AuditIntegrityViolationRow,
  BoardEligibilityViolationRow,
  ComplianceView,
  RedactionComplianceRow,
  RedactionTaskRow,
  RedactionsView,
} from '../../lib/roster-admin';

/** Redaction evidence and its downstream cleanup tasks (`redactionAuthorize`). */
export async function readRedactions(env: Env): Promise<RedactionsView> {
  const [compliance, tasks] = await Promise.all([
    env.DATABASE.prepare(
      'SELECT * FROM audit_redaction_compliance_v ORDER BY recorded_at DESC',
    ).all<RedactionComplianceRow>(),
    env.DATABASE.prepare(
      'SELECT * FROM redaction_tasks',
    ).all<RedactionTaskRow>(),
  ]);
  return { compliance: compliance.results, tasks: tasks.results };
}

/**
 * Every DENIED privileged access attempt the ledger recorded
 * (`accessDenialDetail`) — grants, revocations, bootstrap, roster export, and
 * the write path's own grant-precondition re-validation refusals
 * (src/server/authz/revalidation-event.ts). Ordinary 401/403 traffic never
 * reaches this table; see access_events' schema comment for what does and
 * does not belong here.
 */
export async function readAccessDenials(env: Env): Promise<AccessDenialRow[]> {
  const { results } = await env.DATABASE.prepare(
    `SELECT e.id, e.recorded_at, e.actor_account_id, e.event_kind,
            a.access_grant_id, a.target_account_id, a.grant_type,
            a.requested_action, a.reason_code
       FROM access_events a
       JOIN audit_events e ON e.id = a.event_id
      WHERE a.outcome = 'denied'
      ORDER BY e.recorded_at DESC`,
  ).all<AccessDenialRow>();
  return results;
}

/**
 * The two operator-run integrity checks migration 0023/0025 define
 * (`auditIntegrityViews`): structural violations of the ledger's own rules
 * (audit_integrity_violations_v) and Board Terms whose qualifying basis has
 * disappeared (board_eligibility_violations_v). Both are query shapes, never
 * authorization boundaries: live access reads current domain rows and must
 * never grant because a reconstruction succeeded or deny because one failed.
 * A non-empty result here is an anomaly to investigate, not an input to any
 * permission decision.
 */
export async function readAuditIntegrity(
  env: Env,
): Promise<AuditIntegrityView> {
  const [auditViolations, boardEligibilityViolations] = await Promise.all([
    env.DATABASE.prepare(
      'SELECT * FROM audit_integrity_violations_v',
    ).all<AuditIntegrityViolationRow>(),
    env.DATABASE.prepare(
      'SELECT * FROM board_eligibility_violations_v',
    ).all<BoardEligibilityViolationRow>(),
  ]);
  return {
    auditViolations: auditViolations.results,
    boardEligibilityViolations: boardEligibilityViolations.results,
  };
}

/** Each part of the Compliance record, or null where the caller lacks its
 * capability. A null part was never read. */
export interface ComplianceRead {
  redactions: RedactionsView | null;
  denials: AccessDenialRow[] | null;
  integrity: AuditIntegrityView | null;
}

/** The Compliance record as `ctx` may see it. Fails closed: no context reads
 * nothing. */
export async function readCompliance(
  env: Env,
  ctx: AuthContext | null | undefined,
): Promise<ComplianceRead> {
  const holds = (capability: Capability) =>
    ctx?.capabilities.has(capability) === true;
  const [redactions, denials, integrity] = await Promise.all([
    holds('redactionAuthorize') ? readRedactions(env) : null,
    holds('accessDenialDetail') ? readAccessDenials(env) : null,
    holds('auditIntegrityViews') ? readAuditIntegrity(env) : null,
  ]);
  return { redactions, denials, integrity };
}

/**
 * The Compliance panel's first view for `ctx`: the whole record, or null
 * when any one part was withheld. The panel shows the whole record or its
 * capability card, as its own reload does when any one of the three GETs is
 * refused, so a part the caller may read is never handed on alone.
 */
export async function readComplianceRecord(
  env: Env,
  ctx: AuthContext | null | undefined,
): Promise<ComplianceView | null> {
  const { redactions, denials, integrity } = await readCompliance(env, ctx);
  return redactions && denials && integrity
    ? { redactions, denials, integrity }
    : null;
}
