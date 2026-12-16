import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import Alert from '../ui/Alert';
import StatusBadge from '../ui/StatusBadge';
import ReportMarkdown from '../react/ReportMarkdown';
import { voteAnchor } from '../../lib/anchors';
import { formatDate, formatLotName } from '../../lib/format';
import { handleModalKeyDown } from '../react/modalKeyDown';
import { castBallot, castMotionVote } from '../../lib/voting';
import type {
  OpenElectionVotingItem,
  OpenMotionVotingItem,
  OpenVotingItem,
  VotingLot,
} from '../../lib/types';

export default function VoteManager({ items }: { items: OpenVotingItem[] }) {
  const [activeReview, setActiveReview] = useState<string | null>(null);
  return (
    <div className="vote-manager">
      {items.map((item) => (
        <section
          className="vote-occasion"
          key={`${item.kind}:${item.id}`}
          aria-labelledby={voteAnchor(item.kind, item.id)}
        >
          <div className="vote-occasion__head">
            <StatusBadge tone="accent">Voting open</StatusBadge>
            <h2
              className="vote-occasion__title"
              id={voteAnchor(item.kind, item.id)}
            >
              {item.kind === 'election' ? item.title : 'Member motion'}
            </h2>
            <p className="vote-occasion__meta">
              {item.kind === 'election'
                ? `Choose up to ${item.seats} candidate${item.seats === 1 ? '' : 's'}`
                : `From ${item.meetingTitle}, ${formatDate(item.meetingDate)}`}
            </p>
          </div>
          <div className="vote-occasion__body">
            {item.kind === 'motion' && (
              <blockquote className="vote-occasion__motion">
                {item.text}
              </blockquote>
            )}
            {item.lots.map((lot) => {
              const reviewKey = `${item.kind}:${item.id}:${lot.propertyId}`;
              const reviewBlocked =
                activeReview !== null && activeReview !== reviewKey;
              const onReviewingChange = (reviewing: boolean) =>
                setActiveReview(reviewing ? reviewKey : null);
              return lot.hasCast ? (
                <Receipt key={lot.propertyId} item={item} lot={lot} recorded />
              ) : item.kind === 'election' ? (
                <ElectionBallot
                  key={lot.propertyId}
                  item={item}
                  lot={lot}
                  reviewBlocked={reviewBlocked}
                  onReviewingChange={onReviewingChange}
                />
              ) : (
                <MotionBallot
                  key={lot.propertyId}
                  item={item}
                  lot={lot}
                  reviewBlocked={reviewBlocked}
                  onReviewingChange={onReviewingChange}
                />
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

/** A lot's ballot heading: "Lot 12 · 101 Oak Lane", and where it stands. */
function LotHeading({ lot }: { lot: VotingLot }) {
  return (
    <div className="vote-card__head">
      <h3 className="vote-card__lot">{formatLotName(lot)}</h3>
      <span className="vote-card__state">Not yet cast</span>
    </div>
  );
}

type Provenance = { castByPersonId: string | null; proxyId: string | null };

function defaultProvenance(lot: VotingLot): Provenance {
  if (lot.personOptions[0])
    return { castByPersonId: lot.personOptions[0].id, proxyId: null };
  return { castByPersonId: null, proxyId: lot.proxyOptions[0]?.id ?? null };
}

function provenanceSummary(lot: VotingLot, provenance: Provenance): string {
  if (provenance.castByPersonId !== null) {
    const person = lot.personOptions.find(
      (option) => option.id === provenance.castByPersonId,
    );
    return person
      ? `Voting as ${person.fullName}`
      : 'Voting authority unavailable';
  }
  const proxy = lot.proxyOptions.find(
    (option) => option.id === provenance.proxyId,
  );
  return proxy
    ? `Voting by proxy for ${proxy.grantingAddress} (${proxy.holderName})`
    : 'Voting authority unavailable';
}

function ProvenancePicker({
  lot,
  value,
  onChange,
  disabled,
}: {
  lot: VotingLot;
  value: Provenance;
  onChange: (next: Provenance) => void;
  disabled: boolean;
}) {
  const id = useId();
  const selectingPerson = value.castByPersonId !== null;
  return (
    <fieldset className="vote-provenance" disabled={disabled}>
      <legend className="vote-card__legend">Voting authority</legend>
      {lot.personOptions.length > 0 && (
        <label className="vote-option">
          <input
            type="radio"
            name={`${id}-authority`}
            checked={selectingPerson}
            onChange={() =>
              onChange({
                castByPersonId: lot.personOptions[0].id,
                proxyId: null,
              })
            }
          />
          <span className="vote-mark" aria-hidden="true" />
          Vote as an owner or representative
        </label>
      )}
      {lot.personOptions.length > 1 && selectingPerson && (
        <label className="sr-only" htmlFor={`${id}-person`}>
          Person casting this ballot
        </label>
      )}
      {lot.personOptions.length > 1 && selectingPerson && (
        <select
          id={`${id}-person`}
          className="input vote-provenance__person"
          value={value.castByPersonId ?? ''}
          onChange={(event) =>
            onChange({ castByPersonId: event.target.value, proxyId: null })
          }
        >
          {lot.personOptions.map((person) => (
            <option key={person.id} value={person.id}>
              {person.fullName}
            </option>
          ))}
        </select>
      )}
      {lot.proxyOptions.map((proxy) => (
        <label className="vote-option" key={proxy.id}>
          <input
            type="radio"
            name={`${id}-authority`}
            checked={value.proxyId === proxy.id}
            onChange={() =>
              onChange({ castByPersonId: null, proxyId: proxy.id })
            }
          />
          <span className="vote-mark" aria-hidden="true" />
          Vote by proxy for {proxy.grantingAddress}
        </label>
      ))}
    </fieldset>
  );
}

function ElectionBallot({
  item,
  lot,
  reviewBlocked,
  onReviewingChange,
}: {
  item: OpenElectionVotingItem;
  lot: VotingLot;
  reviewBlocked: boolean;
  onReviewingChange: (reviewing: boolean) => void;
}) {
  const [candidateIds, setCandidateIds] = useState<string[]>([]);
  const [provenance, setProvenance] = useState(() => defaultProvenance(lot));
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [received, setReceived] = useState(false);
  const candidateGroupId = useId();
  const reviewButtonRef = useRef<HTMLButtonElement>(null);
  const backgroundBlocked = reviewing || reviewBlocked;
  const openReview = () => {
    setReviewing(true);
    onReviewingChange(true);
  };
  const closeReview = () => {
    setReviewing(false);
    onReviewingChange(false);
  };
  const toggleCandidate = (candidateId: string) => {
    setCandidateIds((selected) => {
      if (selected.includes(candidateId))
        return selected.filter((id) => id !== candidateId);
      return selected.length < item.seats
        ? [...selected, candidateId]
        : selected;
    });
  };
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await castBallot({
        electionId: item.id,
        propertyId: lot.propertyId,
        candidateIds,
        ...provenance,
      });
      closeReview();
      setReceived(true);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Unable to cast your ballot',
      );
      closeReview();
    } finally {
      setBusy(false);
    }
  };
  if (received) return <Receipt item={item} lot={lot} />;
  return (
    <article className="vote-card">
      <div
        className="vote-card__body"
        inert={backgroundBlocked}
        aria-hidden={backgroundBlocked ? 'true' : undefined}
      >
        <LotHeading lot={lot} />
        {error && <Alert tone="danger">{error}</Alert>}
        <fieldset
          className="vote-candidates"
          disabled={busy || backgroundBlocked}
        >
          <legend className="vote-card__legend">
            Candidates{' '}
            <span className="vote-card__count">
              · {candidateIds.length} of {item.seats} chosen
            </span>
          </legend>
          {item.candidates.map((candidate) => {
            const inputId = `${candidateGroupId}-${candidate.id}`;
            const statementId = `${inputId}-statement`;
            return (
              <div className="vote-candidate" key={candidate.id}>
                <input
                  id={inputId}
                  type="checkbox"
                  aria-label={candidate.fullName}
                  aria-describedby={
                    candidate.statementMd ? statementId : undefined
                  }
                  checked={candidateIds.includes(candidate.id)}
                  disabled={
                    !candidateIds.includes(candidate.id) &&
                    candidateIds.length >= item.seats
                  }
                  onChange={() => toggleCandidate(candidate.id)}
                />
                <span
                  className="vote-mark vote-mark--check"
                  aria-hidden="true"
                />
                <div className="vote-candidate__content">
                  <label htmlFor={inputId}>
                    <strong>{candidate.fullName}</strong>
                  </label>
                  {candidate.statementMd && (
                    <div id={statementId} className="vote-candidate__statement">
                      <ReportMarkdown text={candidate.statementMd} />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </fieldset>
        <ProvenancePicker
          lot={lot}
          value={provenance}
          onChange={setProvenance}
          disabled={busy || backgroundBlocked}
        />
        <div className="vote-card__actions">
          <button
            ref={reviewButtonRef}
            className="btn"
            type="button"
            disabled={
              busy ||
              backgroundBlocked ||
              candidateIds.length === 0 ||
              (provenance.proxyId === null &&
                provenance.castByPersonId === null)
            }
            onClick={openReview}
          >
            Review ballot
            <span className="sr-only">: {formatLotName(lot)}</span>
          </button>
        </div>
      </div>
      {reviewing && (
        <FinalityDialog
          title="Review ballot"
          onCancel={closeReview}
          onConfirm={submit}
          busy={busy}
          confirmLabel="Cast final ballot"
          returnFocusRef={reviewButtonRef}
        >
          <p>
            This is final. Your ballot cannot be changed or recovered after it
            is cast, and the site will not show your choices again.
          </p>
          <p>
            {candidateIds
              .map(
                (candidateId) =>
                  item.candidates.find(
                    (candidate) => candidate.id === candidateId,
                  )?.fullName,
              )
              .join(', ')}
          </p>
          <p>{provenanceSummary(lot, provenance)}</p>
        </FinalityDialog>
      )}
    </article>
  );
}

function MotionBallot({
  item,
  lot,
  reviewBlocked,
  onReviewingChange,
}: {
  item: OpenMotionVotingItem;
  lot: VotingLot;
  reviewBlocked: boolean;
  onReviewingChange: (reviewing: boolean) => void;
}) {
  const [choice, setChoice] = useState<'yes' | 'no' | 'abstain' | null>(null);
  const [provenance, setProvenance] = useState(() => defaultProvenance(lot));
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [received, setReceived] = useState(false);
  const id = useId();
  const reviewButtonRef = useRef<HTMLButtonElement>(null);
  const backgroundBlocked = reviewing || reviewBlocked;
  const openReview = () => {
    setReviewing(true);
    onReviewingChange(true);
  };
  const closeReview = () => {
    setReviewing(false);
    onReviewingChange(false);
  };
  const submit = async () => {
    if (!choice) return;
    setBusy(true);
    setError(null);
    try {
      await castMotionVote({
        motionId: item.id,
        propertyId: lot.propertyId,
        choice,
        ...provenance,
      });
      closeReview();
      setReceived(true);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Unable to cast your vote',
      );
      closeReview();
    } finally {
      setBusy(false);
    }
  };
  if (received) return <Receipt item={item} lot={lot} />;
  return (
    <article className="vote-card">
      <div
        className="vote-card__body"
        inert={backgroundBlocked}
        aria-hidden={backgroundBlocked ? 'true' : undefined}
      >
        <LotHeading lot={lot} />
        {error && <Alert tone="danger">{error}</Alert>}
        <fieldset className="vote-choices" disabled={busy || backgroundBlocked}>
          <legend className="vote-card__legend">Your vote</legend>
          <div className="vote-choices__options">
            {(['yes', 'no', 'abstain'] as const).map((value) => (
              <label className="vote-choice" key={value}>
                <input
                  type="radio"
                  name={`${id}-choice`}
                  checked={choice === value}
                  onChange={() => setChoice(value)}
                />
                <span className="vote-mark" aria-hidden="true" />
                {value[0].toUpperCase() + value.slice(1)}
              </label>
            ))}
          </div>
        </fieldset>
        <ProvenancePicker
          lot={lot}
          value={provenance}
          onChange={setProvenance}
          disabled={busy || backgroundBlocked}
        />
        <div className="vote-card__actions">
          <button
            ref={reviewButtonRef}
            className="btn"
            type="button"
            disabled={
              busy ||
              backgroundBlocked ||
              choice === null ||
              (provenance.proxyId === null &&
                provenance.castByPersonId === null)
            }
            onClick={openReview}
          >
            Review vote
            <span className="sr-only">: {formatLotName(lot)}</span>
          </button>
        </div>
      </div>
      {reviewing && (
        <FinalityDialog
          title="Review vote"
          onCancel={closeReview}
          onConfirm={submit}
          busy={busy}
          confirmLabel="Cast final vote"
          returnFocusRef={reviewButtonRef}
        >
          <p>You cannot change or recast this vote here after it is cast.</p>
          <p>
            The motion vote remains attributable, so the board can correct the
            recorded vote after voting closes.
          </p>
          <p>Choice: {choice && choice[0].toUpperCase() + choice.slice(1)}</p>
          <p>{provenanceSummary(lot, provenance)}</p>
        </FinalityDialog>
      )}
    </article>
  );
}

function FinalityDialog({
  title,
  children,
  onCancel,
  onConfirm,
  busy,
  confirmLabel,
  returnFocusRef,
}: {
  title: string;
  children: React.ReactNode;
  onCancel: () => void;
  onConfirm: () => void;
  busy: boolean;
  confirmLabel: string;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const returnFocusButton = returnFocusRef.current;
    firstButtonRef.current?.focus();
    return () => returnFocusButton?.focus();
  }, [returnFocusRef]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) =>
    handleModalKeyDown(event, dialogRef.current, busy, onCancel);

  return (
    <div className="vote-dialog-backdrop" role="presentation">
      <div
        ref={dialogRef}
        className="vote-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={handleKeyDown}
      >
        <h3>{title}</h3>
        {children}
        <div className="vote-dialog__actions">
          <button
            ref={firstButtonRef}
            type="button"
            className="btn btn--outline"
            onClick={onCancel}
            disabled={busy}
          >
            Change choices
          </button>
          <button
            type="button"
            className="btn"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Casting…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function Receipt({
  item,
  lot,
  recorded = false,
}: {
  item: OpenVotingItem;
  lot: VotingLot;
  recorded?: boolean;
}) {
  const title = item.kind === 'election' ? item.title : item.meetingTitle;
  const receiptKind = item.kind === 'election' ? 'Ballot' : 'Vote';
  const name = formatLotName(lot);
  return (
    <article className="vote-receipt" aria-live="polite">
      <svg
        className="vote-receipt__icon"
        width="36"
        height="36"
        viewBox="0 0 56 56"
        aria-hidden="true"
      >
        <circle cx="28" cy="28" r="28" />
        <path d="M18 29l7 7 14-15" />
      </svg>
      <div className="vote-receipt__text">
        <h3 className="vote-receipt__title">
          {recorded
            ? `${receiptKind} recorded`
            : `${receiptKind} received for ${name}`}
        </h3>
        <p>{title}</p>
        {recorded && <p>{name}</p>}
        {item.kind === 'election' && (
          <p>Results appear on the Elections page after voting closes.</p>
        )}
      </div>
    </article>
  );
}
