import { useState } from 'react';
import {
  fetchReviewFlags,
  resolveReviewFlag,
  REVIEW_RESOLUTION_CODES,
} from '../../lib/roster-admin';
import type {
  ImpactedKind,
  ReviewFlagCategory,
  ReviewFlagRow,
  ReviewResolutionCode,
} from '../../lib/roster-admin';
import { useAdminResource } from './useAdminResource';
import Alert from '../ui/Alert';
import StatusBadge from '../ui/StatusBadge';
import QueueSection from './QueueSection';
import QueueDialog from './QueueDialog';
// The Association Day's clock, so the server's first view (#747) and the
// browser's hydration render the same text.
import { associationMoment as moment } from '../../lib/format';

// A flag names something a transfer disturbed that the system deliberately
// did NOT rewrite. The label says what happened; the note says why a human
// has to look at it, because the category code alone reads as jargon.
const CATEGORY: Record<ReviewFlagCategory, { label: string; note: string }> = {
  intervening_action_backdated: {
    label: 'Intervening action (backdated change)',
    note: 'The change was recorded with an earlier effective day, and this record was created in between — it may have been taken by someone who, as now recorded, no longer held authority.',
  },
  authority_lost_pending_occasion: {
    label: 'Authority lost before an upcoming occasion',
    note: 'A proxy still stands for an occasion that has not happened yet, but its authority no longer holds. It will be refused if used.',
  },
  vote_reset_on_transfer: {
    label: 'Vote reset on transfer',
    note: "The lot's vote on an open motion was cleared so the new authority can cast it. Nothing else was changed.",
  },
  ballot_final_after_transfer: {
    label: 'Ballot final after transfer',
    note: 'A ballot in a conducted election was cast before the transfer and cannot be replaced — conducted ballots are final.',
  },
};

const IMPACTED_KIND: Record<ImpactedKind, string> = {
  proxy: 'Proxy',
  member_attendance: 'Member attendance record',
  member_vote: 'Member vote',
  motion: 'Motion',
  ballot: 'Ballot (turnout record)',
  board_term: 'Board term',
  access_grant: 'Access grant',
  audit_event: 'Audit event',
};

// The three codes a human may choose. `superseded` is deliberately absent —
// it belongs to the automatic void/correction path and the route refuses it
// with a 400, so offering it would build a button that cannot work.
const RESOLUTION_LABEL: Record<ReviewResolutionCode, string> = {
  remediated: 'Remediated — the record was corrected or the effect undone',
  confirmed_valid: 'Confirmed valid — the action stands as recorded',
  no_effect: 'No effect — nothing turned on this record',
};

/** Resolved rows show the code they carry, including the automatic one. */
const RESOLVED_LABEL: Record<ReviewResolutionCode | 'superseded', string> = {
  ...RESOLUTION_LABEL,
  superseded: 'Superseded by a correction',
};

/** The flag's category as a person reads it, or its code when unknown. */
function categoryLabel(flag: ReviewFlagRow): string {
  return CATEGORY[flag.category]?.label ?? flag.category;
}

/** Resolve's accessible name on the card, and the dialog's title and confirm
 * name, naming the flag the way its card does. */
function resolveName(flag: ReviewFlagRow): string {
  return `Resolve ${categoryLabel(flag)} flag: ${flag.id}`;
}

function SourceEvent({ flag }: { flag: ReviewFlagRow }) {
  const { family, eventKind, recordedAt, actorKind, actorAccountId } =
    flag.sourceEvent;
  const actor =
    actorKind === 'account' && actorAccountId
      ? `account ${actorAccountId}`
      : actorKind;
  return (
    <p className="admin-queue__detail">
      Source event: {family} / {eventKind} · {moment(recordedAt)} · by {actor}
      {flag.sourceEvent.automaticCause
        ? ` · automatic (${flag.sourceEvent.automaticCause})`
        : ''}
    </p>
  );
}

function Impacted({ flag }: { flag: ReviewFlagRow }) {
  return (
    <p className="admin-queue__detail">
      {flag.impacted
        ? `Impacted ${IMPACTED_KIND[flag.impacted.kind]}: ${flag.impacted.id}`
        : 'Impacted record: referenced record has since been deleted or replaced'}
    </p>
  );
}

/** One flag as a queue card: open, with Resolve to record how it was
 * reviewed in the decision dialog (#880), or resolved, with the outcome it
 * carries. */
function FlagCard({
  flag,
  busy,
  onResolve,
}: {
  flag: ReviewFlagRow;
  busy: boolean;
  onResolve: (flag: ReviewFlagRow) => void;
}) {
  const category = CATEGORY[flag.category];
  const open = flag.status === 'open';

  return (
    <li
      className={
        open ? 'admin-queue__card' : 'admin-queue__card admin-queue__card--done'
      }
    >
      <div className="admin-queue__main">
        <h3 className="admin-queue__title">
          {categoryLabel(flag)}
          <StatusBadge tone={open ? 'accent' : 'ended'}>
            {open ? 'Open' : 'Resolved'}
          </StatusBadge>
        </h3>
        <p className="admin-queue__detail">{category?.note}</p>
        <p className="admin-queue__detail">
          Opened {moment(flag.openedAt)}
          {flag.resolvedAt !== null && ` · resolved ${moment(flag.resolvedAt)}`}
        </p>
        <p className="admin-queue__detail">Review flag: {flag.id}</p>
        <SourceEvent flag={flag} />
        <Impacted flag={flag} />
        {flag.status === 'resolved' && flag.resolutionCode && (
          <p className="admin-queue__detail">
            Resolution: {RESOLVED_LABEL[flag.resolutionCode]}
          </p>
        )}
      </div>

      {open && (
        <div className="admin-queue__decision">
          <div className="admin-queue__actions">
            <button
              type="button"
              className="btn"
              disabled={busy}
              aria-label={resolveName(flag)}
              onClick={() => onResolve(flag)}
            >
              Resolve
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/** `initial` is the queue the `/admin/review` page read on the server (#747);
 * without it the panel loads on mount. */
export default function ReviewPanel({
  initial,
}: { initial?: ReviewFlagRow[] } = {}) {
  const { data, loading, reload, busy, msg, run } = useAdminResource<
    ReviewFlagRow[]
  >(fetchReviewFlags, initial ?? [], { loaded: initial !== undefined });
  // The flag whose Resolve dialog is open, and the outcome chosen in it.
  const [resolving, setResolving] = useState<ReviewFlagRow | null>(null);
  const [code, setCode] = useState<ReviewResolutionCode | null>(null);

  function openResolve(flag: ReviewFlagRow) {
    setCode(null);
    setResolving(flag);
  }

  // The dialog closes as soon as it is confirmed, as Tenancy Requests' do,
  // and the panel stays busy until the server answers.
  function resolve() {
    const flag = resolving;
    if (!flag || code === null) return;
    setResolving(null);
    void run(async () => {
      await resolveReviewFlag(flag.id, code);
      await reload();
    }, 'Flag resolved.');
  }

  const openFlags = data.filter((f) => f.status === 'open');
  const resolvedFlags = data.filter((f) => f.status !== 'open');
  const card = (flag: ReviewFlagRow) => (
    <FlagCard key={flag.id} flag={flag} busy={busy} onResolve={openResolve} />
  );

  return (
    <div className="admin-queue">
      <div className="admin-queue__head">
        <div>
          <p className="admin-page__eyebrow">Governance</p>
          <h1 className="admin-page__title">Review</h1>
          <p className="admin-queue__intro">
            Transfers change who may act for a lot; they never rewrite what was
            already recorded. Anything a transfer disturbed is surfaced here
            instead. Resolving a flag records that a board member looked at it —
            it does not alter, invalidate, or hide the action the flag
            references.
          </p>
        </div>
      </div>

      {msg && (
        <Alert tone={msg.startsWith('Error:') ? 'danger' : 'success'}>
          {msg}
        </Alert>
      )}

      {resolving && (
        <QueueDialog
          title={resolveName(resolving)}
          confirmLabel="Resolve"
          confirmName={resolveName(resolving)}
          canConfirm={code !== null}
          busy={busy}
          onConfirm={resolve}
          onCancel={() => setResolving(null)}
        >
          <p>
            Review flag {resolving.id}. Resolving records that it was looked at;
            the action it references is left as it is.
          </p>
          <fieldset className="admin-queue__choices">
            <legend className="admin-queue__legend">
              How was this reviewed?
            </legend>
            {REVIEW_RESOLUTION_CODES.map((c) => (
              <label key={c} className="admin-queue__choice">
                <input
                  type="radio"
                  name="review-resolution"
                  value={c}
                  checked={code === c}
                  onChange={() => setCode(c)}
                />
                <span className="admin-queue__radio" aria-hidden="true" />
                {RESOLUTION_LABEL[c]}
              </label>
            ))}
          </fieldset>
        </QueueDialog>
      )}

      {loading ? (
        <p className="admin-queue__empty">Loading…</p>
      ) : data.length === 0 ? (
        <p className="admin-queue__empty">No review flags.</p>
      ) : (
        <>
          <QueueSection
            id="review-open"
            title="Open flags"
            count={`${openFlags.length} open · ${resolvedFlags.length} resolved`}
          >
            {openFlags.length === 0 ? (
              <p className="admin-queue__empty">No open review flags.</p>
            ) : (
              <ul className="admin-queue__cards">{openFlags.map(card)}</ul>
            )}
          </QueueSection>
          {resolvedFlags.length > 0 && (
            <QueueSection id="review-resolved" title="Resolved flags">
              <ul className="admin-queue__cards">{resolvedFlags.map(card)}</ul>
            </QueueSection>
          )}
        </>
      )}
    </div>
  );
}
