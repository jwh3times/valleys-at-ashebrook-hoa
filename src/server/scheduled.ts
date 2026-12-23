import { cleanupVerificationState } from './cleanup/verification';
import { cleanupSavedReportContent } from './cleanup/reports';
import { formatInvariantRun, runInvariants } from './db/invariants';
import { driveKeepalive } from './drive/keepalive';
import { sweepR2Orphans } from './documents/sweep';
import { reconcilePayments } from './payments/reconcile';
import { fallbackFailure, refreshAssociationCalendar } from './calendar/cache';

/** The daily cron in `cloudflare.config.ts`: the retention, drift and sweep jobs. */
export const DAILY_CRON = '0 7 * * *';
/** The quarter-hourly cron in `cloudflare.config.ts`: the Association Calendar only. */
export const CALENDAR_CRON = '*/15 * * * *';

/**
 * The body of both cron triggers, dispatched on the trigger's expression
 * (`controller.cron`): the `*\/15` trigger refreshes the Association Calendar
 * and nothing else, and every other expression runs the daily jobs.
 */
export async function runScheduledJobs(
  env: Env,
  cron: string = DAILY_CRON,
): Promise<void> {
  if (cron === CALENDAR_CRON) return runCalendarJob(env);
  return runDailyJobs(env);
}

/**
 * #736: refresh the Association Calendar's cached copy. Silent when no
 * calendar is configured. When the Calendar API fails, the public feed
 * refreshes the copy instead (#738), but the run is still red, so a broken
 * key is noticed while residents see a current calendar; an ID with no key
 * is such a failure on every run until the secret is set. When both fail
 * the last good copy stays, and the pages go on showing it with its age.
 * Counts only: the key is in no message, and nothing about an entry is
 * logged.
 */
async function runCalendarJob(env: Env): Promise<void> {
  try {
    const run = await refreshAssociationCalendar(env);
    if (run.outcome === 'refreshed') {
      const n = run.cache.entries.length;
      console.log(
        `[calendar] ${n} entr${n === 1 ? 'y' : 'ies'}, ${run.changed ? 'changed' : 'unchanged'}${run.apiFailure ? ', from the public feed' : ''}`,
      );
      if (run.apiFailure) throw fallbackFailure(run.apiFailure);
    }
  } catch (err) {
    console.error(
      '[calendar] failed:',
      err instanceof Error ? err.message : 'unknown error',
    );
    throw new Error('scheduled job failed: calendar');
  }
}

/**
 * The body of the daily `0 7 * * *` cron trigger.
 *
 * It lives here rather than in `src/worker.ts` because that file imports
 * Astro's Cloudflare handler, which resolves a build-time virtual module and
 * therefore cannot be imported by the Workers test pool. Keeping the worker
 * entry a thin adapter is what makes this testable at all.
 *
 * The jobs are independent on purpose: one broken cleanup must not hide a
 * roster invariant violation, stop the other retention sweep, or skip the
 * Drive keepalive, the R2 orphan sweep or payment reconciliation. Every job
 * always runs, and this throws afterwards if any failed — a partial-success
 * invocation still shows red in the dashboard.
 */
async function runDailyJobs(env: Env): Promise<void> {
  const failures: string[] = [];

  try {
    const result = await cleanupVerificationState(env);
    console.log(
      `[cleanup] verification_codes=${result.verificationCodeRows} review_requests=${result.reviewRequestRows} tenancy_invitations=${result.tenancyInvitationRows}`,
    );
  } catch (err) {
    console.error('[cleanup] failed', err);
    failures.push('cleanup');
  }

  try {
    const result = await cleanupSavedReportContent(env);
    console.log(`[report-retention] reports=${result.reportRows}`);
  } catch (err) {
    console.error('[report-retention] failed', err);
    failures.push('report-retention');
  }

  // ADR 0022 drift check (#240, per #206: the checks that gate a migration are
  // exactly the checks that catch drift afterwards). Operator-facing and
  // IDs-and-codes only. A violation is reported in the logs and in the
  // invocation's failure, never stored — a real violation re-fires every day
  // until it is fixed, so detection needs no durable record of its own.
  try {
    const run = await runInvariants(env);
    for (const line of formatInvariantRun(run)) {
      if (run.healthy) console.log(line);
      else console.error(line);
    }
    if (!run.healthy) failures.push('invariants');
  } catch (err) {
    console.error('[invariants] failed', err);
    failures.push('invariants');
  }

  // #290 (ADR 0027): keep the association's Drive connection alive, so neither
  // its refresh token nor its OAuth client reaches Google's six-month
  // inactivity limit. A broken connection is logged, not a failure: Google has
  // decided it, and a System Administrator fixes it by reconnecting. Only a
  // transient failure — nothing changed — turns the run red.
  try {
    const outcome = await driveKeepalive(env);
    if (outcome === 'broken')
      console.error(
        '[drive-keepalive] the Drive connection is broken; a System Administrator must reconnect it',
      );
    else console.log(`[drive-keepalive] ${outcome}`);
  } catch (err) {
    console.error('[drive-keepalive] failed', err);
    failures.push('drive-keepalive');
  }

  // #442: remove document files and search twins no row points at. Report-only
  // unless R2_SWEEP_DELETE is "true", and it never deletes during the write
  // freeze. Logged by document id, never by key: a key ends in the filename,
  // and a board filename can name a resident.
  try {
    const sweep = await sweepR2Orphans(env);
    console.log(
      `[r2-orphan-sweep] ${sweep.mode}: ${sweep.documents.length} orphaned file(s), ${sweep.twins.length} orphaned twin(s), ${sweep.deleted} deleted`,
    );
    if (sweep.documents.length > 0)
      console.log(
        `[r2-orphan-sweep] orphaned files: ${sweep.documents.join(', ')}`,
      );
    if (sweep.twins.length > 0)
      console.log(
        `[r2-orphan-sweep] orphaned twins: ${sweep.twins.join(', ')}`,
      );
    if (sweep.mode === 'over-threshold') {
      console.error(
        '[r2-orphan-sweep] more orphans than the sanity threshold; deleted nothing',
      );
      failures.push('r2-orphan-sweep');
    }
  } catch (err) {
    console.error('[r2-orphan-sweep] failed', err);
    failures.push('r2-orphan-sweep');
  }

  // #543 (ADR 0025): recover any payment whose webhook was missed, from the
  // provider's events and each in-flight payment's own state. Silent with no
  // provider configured, which is production until a merchant account exists.
  // Payment ids and counts only, never a payer detail.
  try {
    const run = await reconcilePayments(env);
    if (run.skipped === 'frozen')
      console.log('[payments-reconcile] skipped: the write freeze is on');
    else if (run.skipped === null) {
      console.log(
        `[payments-reconcile] ${run.listed} listed fact(s), ${run.pulled} payment(s) pulled, ${run.failedPulls.length} failed pull(s), ${run.stalePending.length} newly stale pending`,
      );
      if (run.stalePending.length > 0)
        console.log(
          `[payments-reconcile] stale pending: ${run.stalePending.join(', ')}`,
        );
      if (run.eventListFailed)
        console.error(
          '[payments-reconcile] the provider event list was not recorded; the cursor did not move',
        );
      if (run.failedPulls.length > 0)
        console.error(
          `[payments-reconcile] failed pulls: ${run.failedPulls.join(', ')}`,
        );
      if (run.eventListFailed || run.failedPulls.length > 0)
        failures.push('payments-reconcile');
    }
  } catch (err) {
    console.error('[payments-reconcile] failed', err);
    failures.push('payments-reconcile');
  }

  if (failures.length > 0)
    throw new Error(`scheduled job failed: ${failures.join(', ')}`);
}
