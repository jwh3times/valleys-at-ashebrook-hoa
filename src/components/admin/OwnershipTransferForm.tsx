import { useEffect, useRef, useState } from 'react';
import type { AdminRoster } from '../../lib/roster-admin';
import {
  associationDateIso,
  formatDate,
  formatLotLabel,
} from '../../lib/format';
import {
  previewOwnershipTransfer,
  commitOwnershipTransfer,
  type OwnershipTransferInput,
  type OwnershipTransferPreview,
} from '../../lib/ownership-transfer';
import Alert from '../ui/Alert';
import { useFocusReturn } from './RosterEditor';
import {
  EvidenceFields,
  NO_EVIDENCE,
  ROSTER_KINDS,
  buildEvidence,
  type EvidenceState,
} from './RosterEvidenceFields';

// The reviewed ownership transfer (#411), drawn as the Roster artboard's
// transfer form (#751): the departing and incoming owners side by side, the
// effective date and evidence, then the review the board confirms. Any edit
// to the inputs drops the review, so a confirm always commits what was shown.

/** Names in a sentence, or the word for none. */
function names(parties: { displayName: string }[], none: string): string {
  return parties.map((party) => party.displayName).join(', ') || none;
}

export default function OwnershipTransferForm({
  roster,
  lotId,
  onCancel,
  onComplete,
}: {
  roster: AdminRoster;
  lotId: string;
  onCancel: () => void;
  onComplete: () => Promise<void>;
}) {
  const lot = roster.lots.find((row) => row.id === lotId)!;
  const lotLabels = new Map(
    roster.lots.map((row) => [row.id, formatLotLabel(row)]),
  );
  const owners = roster.ownerships.filter(
    (row) => row.lotId === lotId && row.current,
  );
  const parties = [
    ...roster.people.map((row) => ({
      id: row.partyId,
      label: row.displayName,
      consolidated: row.consolidatedIntoPartyId,
    })),
    ...roster.organizations.map((row) => ({
      id: row.partyId,
      label: row.displayName ?? row.legalName,
      consolidated: row.consolidatedIntoPartyId,
    })),
  ];
  const label = (id: string) =>
    parties.find((party) => party.id === id)?.label ?? id;
  const [departing, setDeparting] = useState<string[]>([]);
  const [incoming, setIncoming] = useState<string[]>([]);
  const [effectiveDay, setEffectiveDay] = useState(associationDateIso());
  const [evidence, setEvidence] = useState<EvidenceState>(NO_EVIDENCE);
  const [substitutions, setSubstitutions] = useState<Record<string, string>>(
    {},
  );
  const [termOptions, setTermOptions] = useState<
    OwnershipTransferPreview['boardTerms']
  >([]);
  const [preview, setPreview] = useState<OwnershipTransferPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mounted = useRef(true);
  const pending = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // The form opens under the lot's card; its heading takes focus so a
  // keyboard or screen-reader user lands on it, and closing it hands focus
  // back to Transfer ownership.
  const root = useRef<HTMLElement>(null);
  useFocusReturn(root, heading);
  const invalidate = () => {
    setPreview(null);
    setTermOptions([]);
    setSubstitutions({});
    setError('');
  };
  const input: OwnershipTransferInput = {
    lotId,
    departingOwnershipIds: departing,
    incomingPartyIds: incoming,
    effectiveDay,
    evidence: buildEvidence(evidence),
    substitutions: Object.entries(substitutions)
      .filter(([, id]) => id !== '')
      .map(([termId, qualifyingLotId]) => ({ termId, qualifyingLotId })),
  };
  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((value) => value !== id) : [...list, id];
  async function review(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setPreview(null);
    try {
      const result = await previewOwnershipTransfer(input);
      if (mounted.current) {
        setPreview(result);
        setTermOptions(result.boardTerms);
      }
    } catch (failure) {
      if (mounted.current)
        setError(failure instanceof Error ? failure.message : 'Preview failed');
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function confirm() {
    if (!preview || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await commitOwnershipTransfer(input, preview.token);
      if (mounted.current) await onComplete();
    } catch (failure) {
      if (mounted.current) {
        setPreview(null);
        setError(
          failure instanceof Error ? failure.message : 'Transfer failed',
        );
      }
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  const lotName = formatLotLabel(lot);
  return (
    <section
      ref={root}
      className="roster-transfer"
      aria-labelledby="transfer-heading"
    >
      <h3
        id="transfer-heading"
        ref={heading}
        tabIndex={-1}
        className="roster-transfer__title"
      >
        Transfer ownership: {lotName}
      </h3>
      <p className="roster-transfer__lede">
        Select the owners leaving and arriving. Other co-owners keep their
        existing Ownerships.
      </p>
      <form className="roster-transfer__form" onSubmit={review}>
        <div className="roster-transfer__grid">
          <fieldset className="roster-fieldset" disabled={busy}>
            <legend className="roster-fieldset__legend">
              Departing owners
            </legend>
            {owners.map((owner) => (
              <label key={owner.id} className="admin-check">
                <input
                  type="checkbox"
                  checked={departing.includes(owner.id)}
                  onChange={() => {
                    invalidate();
                    setDeparting(toggle(departing, owner.id));
                  }}
                />
                <span className="admin-check__mark" aria-hidden="true" />
                {label(owner.ownerPartyId)}
              </label>
            ))}
          </fieldset>
          <fieldset
            className="roster-fieldset"
            disabled={busy}
            aria-describedby="transfer-incoming-hint"
          >
            <legend className="roster-fieldset__legend">Incoming owners</legend>
            {parties
              .filter(
                (party) =>
                  !party.consolidated &&
                  !owners.some((owner) => owner.ownerPartyId === party.id),
              )
              .map((party) => (
                <label key={party.id} className="admin-check">
                  <input
                    type="checkbox"
                    checked={incoming.includes(party.id)}
                    onChange={() => {
                      invalidate();
                      setIncoming(toggle(incoming, party.id));
                    }}
                  />
                  <span className="admin-check__mark" aria-hidden="true" />
                  {party.label}
                </label>
              ))}
            <span id="transfer-incoming-hint" className="admin-manager__note">
              Create a new Person or Organization in the roster first if needed.
            </span>
          </fieldset>
        </div>
        <div className="admin-manager__pair">
          <div className="field">
            <label htmlFor="transfer-effective-day">Effective date</label>
            <input
              id="transfer-effective-day"
              type="date"
              value={effectiveDay}
              max={associationDateIso()}
              required
              disabled={busy}
              aria-describedby="transfer-effective-day-hint"
              onChange={(event) => {
                invalidate();
                setEffectiveDay(event.target.value);
              }}
            />
            <span id="transfer-effective-day-hint" className="field__hint">
              Departing owners end on this date; incoming owners start on this
              date.
            </span>
          </div>
        </div>
        <EvidenceFields
          idPrefix="transfer"
          kinds={ROSTER_KINDS}
          value={evidence}
          disabled={busy}
          onChange={(value) => {
            invalidate();
            setEvidence(value);
          }}
        />
        {termOptions.map((term) => (
          <div className="field" key={term.termId}>
            <label htmlFor={`transfer-term-${term.termId}`}>
              Board-qualifying Lot for {term.displayName}
            </label>
            <select
              id={`transfer-term-${term.termId}`}
              value={substitutions[term.termId] ?? ''}
              disabled={busy}
              aria-describedby={`transfer-term-${term.termId}-hint`}
              onChange={(event) => {
                setSubstitutions({
                  ...substitutions,
                  [term.termId]: event.target.value,
                });
                setPreview(null);
                setError('');
              }}
            >
              <option value="">End or cancel this Board Term</option>
              {term.availableLots.map((option) => (
                <option value={option.id} key={option.id}>
                  {lotLabels.get(option.id) ?? option.address}
                </option>
              ))}
            </select>
            <span
              id={`transfer-term-${term.termId}-hint`}
              className="field__hint"
            >
              After changing a substitution, review the transfer again.
            </span>
          </div>
        ))}
        <div className="admin-manager__actions">
          <button
            className="btn btn--secondary"
            disabled={busy}
            type="button"
            onClick={onCancel}
          >
            Cancel transfer
          </button>
          <button
            className="btn"
            disabled={busy || departing.length === 0 || incoming.length === 0}
            type="submit"
          >
            {busy ? 'Working…' : 'Review transfer'}
          </button>
        </div>
      </form>
      {error && <Alert tone="danger">{error}</Alert>}
      {preview && (
        <section
          className="roster-review"
          aria-labelledby="transfer-review-heading"
        >
          <h4 id="transfer-review-heading" className="roster-review__title">
            Review transfer
          </h4>
          <p className="roster-review__line">
            <strong>{preview.address}</strong> — effective{' '}
            {formatDate(preview.effectiveDay)}
          </p>
          <dl className="roster-review__list">
            <dt>Departing</dt>
            <dd>{names(preview.departing, 'Nobody')}</dd>
            <dt>Incoming</dt>
            <dd>{names(preview.incoming, 'Nobody')}</dd>
            <dt>Unchanged co-owners</dt>
            <dd>{names(preview.retained, 'None')}</dd>
            <dt>Lot Authority ends for</dt>
            <dd>{names(preview.authorityLost, 'Nobody')}</dd>
            <dt>Lot Authority starts for</dt>
            <dd>{names(preview.authorityGained, 'Nobody')}</dd>
          </dl>
          {(preview.access.length > 0 || preview.boardTerms.length > 0) && (
            <ul className="roster-review__changes">
              {preview.access.map((change) => (
                <li key={change.personId}>
                  {change.displayName}: Lot Authority {change.lotAuthority};
                  Member Access {change.memberAccess}.
                </li>
              ))}
              {preview.boardTerms.map((term) => (
                <li key={term.termId}>
                  {term.displayName}:{' '}
                  {term.action === 'substitute'
                    ? `continue Board service using ${term.availableLots.find((option) => option.id === term.substituteLotId)?.address}`
                    : `${term.action} Board Term; ${term.offices.length} office assignment(s) and ${term.boardGrantsEnding} Board Access grant(s) end`}
                  .
                </li>
              ))}
            </ul>
          )}
          <div className="roster-review__effects">
            {preview.tenanciesEnding.map((tenancy) => (
              <span key={tenancy.tenancyId}>
                {tenancy.displayName}: Tenancy ends on{' '}
                {formatDate(tenancy.endDay)} (was scheduled to end{' '}
                {formatDate(tenancy.scheduledEndDay)}).
              </span>
            ))}
            <span>
              {preview.resetMotionIds.length} open member-motion vote(s) will be
              reset. Up to {preview.reviewFlagCount} Review Flag(s) may be
              opened for affected records.
            </span>
          </div>
          <p className="admin-manager__note">
            Closed voting outcomes, conducted ballots, and frozen voting weights
            stay unchanged. Person Links and System Administration Access stay
            unchanged. Incoming owners receive no automatic Board Access.
          </p>
          <div className="admin-manager__actions">
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={confirm}
            >
              Confirm ownership transfer
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
