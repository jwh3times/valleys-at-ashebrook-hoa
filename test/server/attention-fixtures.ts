import { env } from 'cloudflare:test';
import { getDb } from '../../src/server/db/client';
import { documents } from '../../src/server/db/schema';
import { seedPayment } from './payments-fixtures';

// Seeds for the attention module's queues (#745): open and decided rows of
// each thing the Overview counts. They assume `resetTenancyWorld()`'s Lot
// `lot`, owner `owner` (Ownership `owner-lot-own`) and board account `board`.

/** A Tenancy Request on the fixture Lot, open or already decided. */
export async function seedTenancyRequest(
  id: string,
  status: 'open' | 'approved' | 'refused' | 'withdrawn' = 'open',
) {
  const open = status === 'open';
  await env.DATABASE.prepare(
    `INSERT INTO tenancy_requests (id, lot_id, requested_by_account_id,
       requested_by_person_id, basis_ownership_id, kind, tenant_name, channel,
       contact_value, contact_normalized, scheduled_end_day, status,
       created_at, decided_at, decided_by_account_id, refusal_reason)
     VALUES (?, 'lot', 'acct-owner', 'owner', 'owner-lot-own', 'new', ?, ?, ?,
       ?, '2099-01-01', ?, 1, ?, ?, ?)`,
  )
    .bind(
      id,
      open ? 'Tess Tenant' : null,
      open ? 'email' : null,
      open ? `${id}@example.test` : null,
      open ? `${id}@example.test` : null,
      status,
      open ? null : 2,
      open ? null : 'board',
      status === 'refused' ? 'Lease not on file' : null,
    )
    .run();
}

/**
 * A Review Flag as the transfer-effects writer leaves it: a root roster
 * change, the automatic `review_flag_opened` event it caused, and the flag.
 */
export async function seedReviewFlag(id: string, status: 'open' | 'resolved') {
  const root = `root-${id}`;
  const opened = `open-${id}`;
  await env.DATABASE.batch([
    env.DATABASE.prepare(
      `INSERT INTO audit_events (id, family, event_kind, correlation_id,
         correlation_sequence, actor_kind, actor_account_id, operation_key,
         recorded_at)
       VALUES (?, 'roster_change', 'ownership_ended', ?, 0, 'account', 'board',
         ?, 1)`,
    ).bind(root, `corr-${id}`, `op-${id}`),
    env.DATABASE.prepare(
      `INSERT INTO roster_changes (event_id, effective_day, effective_day_basis,
         reason_code, evidence_kind)
       VALUES (?, NULL, 'not_applicable', 'ownership_transfer',
         'operator_observation')`,
    ).bind(root),
    env.DATABASE.prepare(
      `INSERT INTO audit_events (id, family, event_kind, correlation_id,
         correlation_sequence, causing_event_id, actor_kind, automatic_cause,
         recorded_at)
       VALUES (?, 'review', 'review_flag_opened', ?, 1, ?, 'automatic',
         'ownership_ended', 1)`,
    ).bind(opened, `corr-${id}`, root),
    env.DATABASE.prepare(
      `INSERT INTO review_events (event_id, review_flag_id, resolution_code)
       VALUES (?, ?, NULL)`,
    ).bind(opened, id),
    env.DATABASE.prepare(
      `INSERT INTO review_flags (id, category, source_event_id, status,
         opened_at, resolved_at, resolution_code)
       VALUES (?, 'vote_reset_on_transfer', ?, ?, 1, ?, ?)`,
    ).bind(
      id,
      opened,
      status,
      status === 'resolved' ? 2 : null,
      status === 'resolved' ? 'no_effect' : null,
    ),
  ]);
}

/** A payment exception on its own board-applied payment, open or resolved. */
export async function seedPaymentException(id: string, resolved = false) {
  await seedPayment({ id: `pay-${id}`, lotId: 'lot', personId: null });
  await env.DATABASE.prepare(
    `INSERT INTO payment_exceptions (id, payment_id, reason, opened_at)
     VALUES (?, ?, 'amount_mismatch', 1)`,
  )
    .bind(id, `pay-${id}`)
    .run();
  if (resolved)
    await env.DATABASE.prepare(
      `INSERT INTO payment_exception_resolutions (id, exception_id, resolution,
         acting_account_id, resolved_at)
       VALUES (?, ?, 'reviewed_no_action', 'board', 2)`,
    )
      .bind(`res-${id}`, id)
      .run();
}

/** A document with its content hash and, when kept on purpose, the check. */
export async function seedDocument(
  id: string,
  title: string,
  contentHash: string | null,
  keptOnPurpose = false,
) {
  await getDb(env)
    .insert(documents)
    .values({
      id,
      title,
      category: 'Forms',
      visibility: 'public',
      r2Key: `docs/${id}.pdf`,
      filename: `${id}.pdf`,
      sizeBytes: 1000,
      contentType: 'application/pdf',
      contentHash,
      keepVerifiedAt: keptOnPurpose ? new Date('2026-01-01') : null,
      keepVerifiedBy: keptOnPurpose ? 'board' : null,
      uploadedAt: new Date('2025-01-01'),
      updatedAt: new Date('2025-01-01'),
    });
}

/** Saves Dues settings whose free-text due date is `dueDate`. */
export async function setDueDate(dueDate: string) {
  await env.DATABASE.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES ('dues', ?, 1)`,
  )
    .bind(
      JSON.stringify({
        amount: '$250 / year',
        dueDate,
        notes: '',
        paymentOptions: [],
      }),
    )
    .run();
}
