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

/** One flag as a queue card: open, with its outcome to choose and record,
 * or resolved, with the outcome it carries. */
function FlagCard({
  flag,
  busy,
  onResolve,
}: {
  flag: ReviewFlagRow;
  busy: boolean;
  onResolve: (id: string, code: ReviewResolutionCode) => void;
}) {
  const [code, setCode] = useState<ReviewResolutionCode | ''>('');
  const category = CATEGORY[flag.category];
  const selectId = `resolution-${flag.id}`;
  const open = flag.status === 'open';

  return (
    <li
      className={
        open ? 'admin-queue__card' : 'admin-queue__card admin-queue__card--done'
      }
    >
      <div className="admin-queue__main">
        <h3 className="admin-queue__title">
          {category?.label ?? flag.category}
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
          <div className="field">
            <label htmlFor={selectId}>How was this reviewed?</label>
            <select
              id={selectId}
              value={code}
              onChange={(e) =>
                setCode(e.target.value as ReviewResolutionCode | '')
              }
            >
              <option value="">— choose an outcome —</option>
              {REVIEW_RESOLUTION_CODES.map((c) => (
                <option key={c} value={c}>
                  {RESOLUTION_LABEL[c]}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-queue__actions">
            <button
              type="button"
              className="btn"
              disabled={busy || code === ''}
              aria-label={`Resolve ${category?.label ?? flag.category} flag: ${flag.id}`}
              onClick={() => code !== '' && onResolve(flag.id, code)}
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

  async function handleResolve(id: string, code: ReviewResolutionCode) {
    await run(async () => {
      await resolveReviewFlag(id, code);
      await reload();
    }, 'Flag resolved.');
  }

  const openFlags = data.filter((f) => f.status === 'open');
  const resolvedFlags = data.filter((f) => f.status !== 'open');
  const card = (flag: ReviewFlagRow) => (
    <FlagCard key={flag.id} flag={flag} busy={busy} onResolve={handleResolve} />
  );

  return (
    <div className="admin-queue">
      <div className="admin-queue__head">
        <p className="admin-page__eyebrow">Governance</p>
        <h1 className="admin-page__title">Review</h1>
        <p className="admin-queue__intro">
          Transfers change who may act for a lot; they never rewrite what was
          already recorded. Anything a transfer disturbed is surfaced here
          instead. Resolving a flag records that a board member looked at it —
          it does not alter, invalidate, or hide the action the flag references.
        </p>
      </div>

      {msg && (
        <Alert tone={msg.startsWith('Error:') ? 'danger' : 'success'}>
          {msg}
        </Alert>
      )}

      {loading ? (
        <p className="admin-queue__empty">Loading…</p>
      ) : data.length === 0 ? (
        <p className="admin-queue__empty">No review flags.</p>
      ) : (
        <>
          <section
            aria-labelledby="review-open"
            className="admin-queue__section"
          >
            <div className="admin-queue__section-head">
              <h2 id="review-open" className="admin-queue__heading">
                Open flags
              </h2>
              <span className="admin-queue__count">
                {openFlags.length} open · {resolvedFlags.length} resolved
              </span>
            </div>
            {openFlags.length === 0 ? (
              <p className="admin-queue__empty">No open review flags.</p>
            ) : (
              <ul className="admin-queue__cards">{openFlags.map(card)}</ul>
            )}
          </section>
          {resolvedFlags.length > 0 && (
            <section
              aria-labelledby="review-resolved"
              className="admin-queue__section"
            >
              <h2 id="review-resolved" className="admin-queue__heading">
                Resolved flags
              </h2>
              <ul className="admin-queue__cards">{resolvedFlags.map(card)}</ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
