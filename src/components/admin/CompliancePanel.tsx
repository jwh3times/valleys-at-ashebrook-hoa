import { useState, type ReactNode } from 'react';
import {
  fetchAccessDenials,
  fetchAuditIntegrity,
  fetchRedactions,
  isCapabilityRefusal,
  recordRedactionCleanup,
  redactContactMethod,
  redactPersonName,
} from '../../lib/roster-admin';
import type {
  AccessDenialRow,
  AccessGrantAction,
  AuditIntegrityViolation,
  BoardEligibilityViolation,
  ComplianceView,
  RedactionAuthorityKind,
  RedactionComplianceRow,
  RedactionFieldCategory,
  RedactionTaskRow,
  RedactionTaskTargetKind,
} from '../../lib/roster-admin';
import { useAdminResource } from './useAdminResource';
import Alert from '../ui/Alert';
import QueueSection from './QueueSection';
import QueueDialog from './QueueDialog';
// The Association Day's clock, so the server's first view (#747) and the
// browser's hydration render the same text.
import { associationMoment as moment } from '../../lib/format';

// Technical capabilities require System Administration Access. A refusal
// renders the capability-required card rather than a generic error state.

const EMPTY: ComplianceView = {
  redactions: { compliance: [], tasks: [] },
  denials: [],
  integrity: { auditViolations: [], boardEligibilityViolations: [] },
};

// One load for the whole panel: the three reads are gated on three different
// capabilities, but a caller either holds all four (a System Administrator) or
// none, so splitting them into three independent load states would buy three
// ways to render the same answer.
async function loadCompliance(): Promise<ComplianceView> {
  const [redactions, denials, integrity] = await Promise.all([
    fetchRedactions(),
    fetchAccessDenials(),
    fetchAuditIntegrity(),
  ]);
  return { redactions, denials, integrity };
}

const FIELD_CATEGORY: Record<RedactionFieldCategory, string> = {
  person_name: 'Person name',
  email: 'Email address',
  phone: 'Phone number',
};

const TASK_TARGET: Record<RedactionTaskTargetKind, string> = {
  rag_corpus: 'RAG corpus',
  ai_search_index: 'AI Search index',
  pseudonymizer_catalog: 'Pseudonymizer catalog',
  export_cache: 'Export cache',
};

const AUTHORITY_KIND: Record<RedactionAuthorityKind, string> = {
  legal_requirement: 'Legal requirement',
  binding_policy: 'Binding policy',
};

const REQUESTED_ACTION: Record<AccessGrantAction, string> = {
  grant: 'Grant access',
  revoke: 'Revoke access',
  bootstrap: 'Bootstrap first System Administrator',
  roster_export: 'Export the roster',
  last_administrator_change: 'Change the last System Administrator',
  grant_precondition_revalidation: 'Re-validate a live grant',
};

const AUDIT_VIOLATION: Record<AuditIntegrityViolation, string> = {
  detail_cardinality:
    'An event carries no typed detail row, or more than one — a writer bypassed its atomic batch.',
  causal_order:
    'A cause points outside its own correlation, or forward in local order.',
  orphan_correction: 'A correction points at an event that does not exist.',
  redaction_incomplete:
    'A redaction is missing its evidence row or its cleanup task.',
  flag_without_opening_event: 'A review flag that no review event ever opened.',
};

const BOARD_VIOLATION: Record<BoardEligibilityViolation, string> = {
  current_term_without_qualifying_lot:
    'An unconcluded term records no qualifying lot.',
  qualifying_basis_missing:
    'The qualifying lot is no longer owned or represented by this person.',
};

type RedactionTarget = 'person' | 'contact_method';

/** How the redaction dialog names a target: `noun` with its id after it in
 * the title and confirm button, `value` in the warning's sentence. */
const TARGET: Record<RedactionTarget, { noun: string; value: string }> = {
  person: { noun: 'person name', value: "This person's name" },
  contact_method: {
    noun: 'contact method value',
    value: "This contact method's value",
  },
};

const emptyRedaction = {
  target: 'person' as RedactionTarget,
  targetId: '',
  authorityKind: 'legal_requirement' as RedactionAuthorityKind,
  authorityReference: '',
  reason: '',
};

/**
 * The wording a System Administrator has to agree to, in the redaction
 * dialog (#880). Redaction is the one action on this surface that destroys
 * data: the value goes NULL in place and every viewer, the board included,
 * sees the durable-id fallback from then on. There is no undo, so the dialog
 * says so in those words rather than the usual "this cannot be undone"
 * boilerplate.
 */
function RedactionWarning({ target }: { target: RedactionTarget }) {
  return (
    <>
      <p>
        This is IRREVERSIBLE. {TARGET[target].value} is permanently removed for
        every viewer, including the board — nothing restores it, and the record
        shows only a durable id from now on.
      </p>
      <p>
        The redaction itself is permanently recorded, and downstream copies must
        still be purged through this panel&rsquo;s cleanup tasks.
      </p>
    </>
  );
}

function ComplianceRow({ row }: { row: RedactionComplianceRow }) {
  const target = row.target_person_id
    ? `Person ${row.target_person_id}`
    : row.target_contact_method_id
      ? `Contact method ${row.target_contact_method_id}`
      : 'Unknown target';
  return (
    <li className="admin-queue__row">
      <div className="admin-queue__row-main">
        <span className="admin-queue__row-title">
          {FIELD_CATEGORY[row.field_category]} &middot; {target}
        </span>
        <span className="admin-queue__row-sub">
          {AUTHORITY_KIND[row.authority_kind]}: {row.authority_reference}{' '}
          &middot; reason {row.reason_code}
        </span>
        <span className="admin-queue__row-sub">
          Authorized by {row.authorized_by_account_id}
          {row.performed_by_account_id
            ? ` · performed by ${row.performed_by_account_id}`
            : ''}
        </span>
        <span className="admin-queue__row-sub">
          {row.task_count} cleanup task(s) &middot; {row.tasks_pending} pending
          &middot; {row.tasks_failed} failed
        </span>
      </div>
      <span className="admin-queue__row-date">{moment(row.recorded_at)}</span>
    </li>
  );
}

/** A cleanup task as a queue card: waiting on the board until it is
 * recorded purged. */
function TaskCard({
  task,
  busy,
  onCleanup,
}: {
  task: RedactionTaskRow;
  busy: boolean;
  onCleanup: (task: RedactionTaskRow, status: 'succeeded' | 'failed') => void;
}) {
  const done = task.status === 'succeeded';
  return (
    <li
      className={`admin-queue__card${
        done
          ? ' admin-queue__card--done'
          : task.status === 'failed'
            ? ' admin-queue__card--warn'
            : ''
      }`}
    >
      <div className="admin-queue__main">
        <h3 className="admin-queue__title">
          {TASK_TARGET[task.target_kind]} &middot; {task.status}
        </h3>
        <p className="admin-queue__detail">
          Target {task.target_identifier} &middot; {task.attempts} attempt(s)
          {task.last_error_code ? ` · last error ${task.last_error_code}` : ''}
        </p>
        <p className="admin-queue__detail">
          Opened {moment(task.created_at)}
          {task.completed_at ? ` · completed ${moment(task.completed_at)}` : ''}
        </p>
      </div>
      {!done && (
        <div className="admin-queue__actions">
          <button
            type="button"
            className="btn btn--small btn--secondary"
            aria-label={`Record purged: ${TASK_TARGET[task.target_kind]} cleanup for ${task.target_identifier}`}
            disabled={busy}
            onClick={() => onCleanup(task, 'succeeded')}
          >
            Record purged
          </button>
          <button
            type="button"
            className="btn btn--small btn--quiet btn--danger-text"
            aria-label={`Record failed: ${TASK_TARGET[task.target_kind]} cleanup for ${task.target_identifier}`}
            disabled={busy}
            onClick={() => onCleanup(task, 'failed')}
          >
            Record failed
          </button>
        </div>
      )}
    </li>
  );
}

function DenialRow({ row }: { row: AccessDenialRow }) {
  return (
    <li className="admin-queue__row">
      <div className="admin-queue__row-main">
        <span className="admin-queue__row-title">
          {REQUESTED_ACTION[row.requested_action] ?? row.requested_action}
          {row.grant_type
            ? ` · ${row.grant_type === 'board' ? 'board' : 'system administrator'} grant`
            : ''}
        </span>
        <span className="admin-queue__row-sub">
          Refused{row.reason_code ? `: ${row.reason_code}` : ''} &middot; event{' '}
          {row.event_kind}
        </span>
        <span className="admin-queue__row-sub">
          Attempted by {row.actor_account_id ?? 'an unattributed actor'}
          {row.target_account_id ? ` · target ${row.target_account_id}` : ''}
          {row.access_grant_id ? ` · grant ${row.access_grant_id}` : ''}
        </span>
      </div>
      <span className="admin-queue__row-date">{moment(row.recorded_at)}</span>
    </li>
  );
}

/** The panel's title, with Refresh beside it once there is a record. */
function Head({ children }: { children?: ReactNode }) {
  return (
    <div className="admin-queue__head">
      <div>
        <p className="admin-page__eyebrow">Lots and money</p>
        <h1 className="admin-page__title">Compliance</h1>
      </div>
      {children}
    </div>
  );
}

/**
 * `initial` is what the `/admin/compliance` page read on the server (#747):
 * the record, or null when the caller lacks one of its parts' capabilities,
 * which renders the same capability card a refused load does. Without it the
 * panel loads on mount.
 */
export default function CompliancePanel({
  initial,
}: { initial?: ComplianceView | null } = {}) {
  const { data, loading, loadError, reload, busy, msg, setMsg, run } =
    useAdminResource<ComplianceView>(loadCompliance, initial ?? EMPTY, {
      loaded: initial !== undefined,
    });

  const [form, setForm] = useState(emptyRedaction);
  // Whether the form's redaction waits in its dialog for the final word.
  const [confirming, setConfirming] = useState(false);

  const { compliance, tasks } = data.redactions;
  const { auditViolations, boardEligibilityViolations } = data.integrity;

  const targetId = form.targetId.trim();

  // Submitting the form (its required fields filled) opens the dialog; only
  // its confirm button redacts. An id of spaces passes `required` but names
  // nothing, so it is refused here rather than shown as a blank record.
  function openRedactionDialog(e: React.FormEvent) {
    e.preventDefault();
    if (targetId === '') {
      setMsg(
        `Error: Enter the ${form.target === 'person' ? 'person' : 'contact method'} id to redact.`,
      );
      return;
    }
    setConfirming(true);
  }

  // The dialog closes as soon as it is confirmed, as Tenancy Requests'
  // do, and the panel stays busy until the server answers.
  function redact() {
    setConfirming(false);
    const authority = {
      authorityKind: form.authorityKind,
      authorityReference: form.authorityReference.trim(),
      reason: form.reason.trim(),
    };
    void run(async () => {
      if (form.target === 'person')
        await redactPersonName({ personId: targetId, ...authority });
      else
        await redactContactMethod({
          contactMethodId: targetId,
          ...authority,
        });
      setForm(emptyRedaction);
      await reload();
    }, 'Value redacted. Purge the downstream copies, then record each cleanup task below.');
  }

  async function handleCleanup(
    task: RedactionTaskRow,
    status: 'succeeded' | 'failed',
  ) {
    await run(
      async () => {
        await recordRedactionCleanup({ taskId: task.id, status });
        await reload();
      },
      status === 'succeeded' ? 'Cleanup recorded.' : 'Failure recorded.',
    );
  }

  if (loading)
    return (
      <div className="admin-queue">
        <Head />
        <p className="admin-queue__empty">Loading compliance record…</p>
      </div>
    );

  // The expected answer before the cutover, not a failure: nobody holds the
  // four technical capabilities without System Administration Access.
  if (initial === null || isCapabilityRefusal(loadError))
    return (
      <div className="admin-queue">
        <Head />
        <section
          aria-labelledby="compliance-capability"
          className="admin-queue__card admin-queue__card--plain"
        >
          <h2 id="compliance-capability" className="admin-queue__title">
            Requires System Administrator access
          </h2>
          <p>
            This panel shows redaction evidence, denied privileged access
            attempts, and the audit integrity views. Each is restricted to a
            System Administrator.
          </p>
          <p className="admin-queue__detail">
            System Administrator access is granted at the ADR 0022 cutover — no
            account holds it before then, including yours. Nothing is wrong with
            this panel or with your board access; there is simply nothing here
            for anyone to see yet.
          </p>
        </section>
      </div>
    );

  const waiting = tasks.filter((t) => t.status !== 'succeeded').length;

  return (
    <div className="admin-queue">
      <Head>
        <button
          type="button"
          className="btn btn--secondary"
          disabled={busy}
          onClick={() => {
            setMsg('');
            void reload().catch(() => {});
          }}
        >
          Refresh
        </button>
      </Head>
      <p className="admin-queue__intro">
        The System Administrator surface: what has been redacted and whether the
        downstream copies were purged, every privileged act that was refused,
        and the two integrity views over the audit ledger.
      </p>

      {msg && (
        <Alert tone={msg.startsWith('Error:') ? 'danger' : 'success'}>
          {msg}
        </Alert>
      )}

      {confirming && (
        <QueueDialog
          title={`Redact ${TARGET[form.target].noun}: ${targetId}`}
          confirmLabel="Redact permanently"
          confirmName={`Redact permanently: ${TARGET[form.target].noun} ${targetId}`}
          danger
          busy={busy}
          onConfirm={redact}
          onCancel={() => setConfirming(false)}
        >
          <RedactionWarning target={form.target} />
        </QueueDialog>
      )}

      <form
        className="admin-queue__form"
        onSubmit={openRedactionDialog}
        aria-labelledby="redaction-title"
      >
        <h2 id="redaction-title" className="admin-queue__heading">
          Redact a value
        </h2>
        <p className="admin-queue__section-note">
          Redaction is irreversible: the value is permanently removed for every
          viewer, including the board. Record the authority you are acting
          under; the value itself never enters the ledger.
        </p>
        <div className="admin-queue__fields">
          <div className="field">
            <label htmlFor="redaction-target">What to redact</label>
            <select
              id="redaction-target"
              value={form.target}
              onChange={(e) =>
                setForm({
                  ...form,
                  target: e.target.value as RedactionTarget,
                  targetId: '',
                })
              }
            >
              <option value="person">A person&rsquo;s name</option>
              <option value="contact_method">
                A contact method&rsquo;s value
              </option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="redaction-target-id">
              {form.target === 'person' ? 'Person id' : 'Contact method id'}
            </label>
            <input
              id="redaction-target-id"
              type="text"
              value={form.targetId}
              onChange={(e) => setForm({ ...form, targetId: e.target.value })}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="redaction-authority-kind">Authority</label>
            <select
              id="redaction-authority-kind"
              value={form.authorityKind}
              onChange={(e) =>
                setForm({
                  ...form,
                  authorityKind: e.target.value as RedactionAuthorityKind,
                })
              }
            >
              <option value="legal_requirement">Legal requirement</option>
              <option value="binding_policy">Binding policy</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="redaction-authority-reference">
              Statute, policy, or order relied on
            </label>
            <input
              id="redaction-authority-reference"
              type="text"
              value={form.authorityReference}
              onChange={(e) =>
                setForm({ ...form, authorityReference: e.target.value })
              }
              required
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="redaction-reason">Reason code</label>
          <input
            id="redaction-reason"
            type="text"
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="resident_request"
            required
          />
        </div>
        <div className="admin-queue__actions">
          <button className="btn btn--danger" type="submit" disabled={busy}>
            {busy ? 'Working…' : 'Redact permanently'}
          </button>
        </div>
      </form>

      <QueueSection
        id="compliance-tasks"
        title="Cleanup tasks"
        count={tasks.length > 0 ? `${waiting} waiting` : undefined}
      >
        {tasks.length === 0 ? (
          <p className="admin-queue__empty">No cleanup tasks.</p>
        ) : (
          <ul className="admin-queue__cards">
            {tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                busy={busy}
                onCleanup={handleCleanup}
              />
            ))}
          </ul>
        )}
      </QueueSection>

      <QueueSection id="compliance-redactions" title="Redactions">
        {compliance.length === 0 ? (
          <p className="admin-queue__empty">Nothing has been redacted.</p>
        ) : (
          <ul className="admin-queue__list">
            {compliance.map((row) => (
              <ComplianceRow key={row.event_id} row={row} />
            ))}
          </ul>
        )}
      </QueueSection>

      <QueueSection
        id="compliance-denials"
        title="Access denials"
        note="Privileged acts the ledger recorded as refused. Ordinary sign-in and permission failures are not recorded here, so an empty list does not mean nobody was ever turned away."
      >
        {data.denials.length === 0 ? (
          <p className="admin-queue__empty">
            No privileged act has been refused.
          </p>
        ) : (
          <ul className="admin-queue__list">
            {data.denials.map((row) => (
              <DenialRow key={row.id} row={row} />
            ))}
          </ul>
        )}
      </QueueSection>

      <QueueSection
        id="compliance-integrity"
        title="Audit integrity"
        note="Two operator-run checks. They are query shapes, never authorization boundaries: a row here is an anomaly to investigate, and never a reason to grant or deny anyone access."
      >
        {auditViolations.length === 0 &&
        boardEligibilityViolations.length === 0 ? (
          <p className="admin-queue__empty">
            No integrity violations. An empty result is the expected, healthy
            state: the ledger reconstructs cleanly and every current board term
            still has its qualifying basis.
          </p>
        ) : (
          <ul className="admin-queue__list">
            {auditViolations.map((row) => (
              <li
                className="admin-queue__row"
                key={`ledger-${row.event_id}-${row.violation}`}
              >
                <div className="admin-queue__row-main">
                  <span className="admin-queue__row-title">
                    Ledger &middot; {row.violation}
                  </span>
                  <span className="admin-queue__row-sub">
                    {AUDIT_VIOLATION[row.violation] ?? row.violation}
                  </span>
                  <span className="admin-queue__row-sub">
                    Event {row.event_id}
                  </span>
                </div>
              </li>
            ))}
            {boardEligibilityViolations.map((row) => (
              <li
                className="admin-queue__row"
                key={`term-${row.board_term_id}-${row.violation}`}
              >
                <div className="admin-queue__row-main">
                  <span className="admin-queue__row-title">
                    Board eligibility &middot; {row.violation}
                  </span>
                  <span className="admin-queue__row-sub">
                    {BOARD_VIOLATION[row.violation] ?? row.violation}
                  </span>
                  <span className="admin-queue__row-sub">
                    Term {row.board_term_id} &middot; person {row.person_id}
                    {row.qualifying_lot_id
                      ? ` · lot ${row.qualifying_lot_id}`
                      : ''}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </QueueSection>
    </div>
  );
}
