import ReportMarkdown from './ReportMarkdown';
import Tabs from '../ui/Tabs';
import StatusBadge, { type StatusTone } from '../ui/StatusBadge';
import type { MeetingDetail, MotionOutcome, VoteChoice } from '../../lib/types';

// A meeting's record on `/meetings/[id]` (#724): Summary, Documents and
// Motions, through the `Tabs` wrapper's server markup, so without JavaScript
// they are stacked sections under an in-page nav, and the page's script
// upgrades them to a tablist. Rendered on the server only, with no client
// directive.

const OUTCOME_LABELS: Record<MotionOutcome, string> = {
  passed: 'Passed',
  failed: 'Failed',
  withdrawn: 'Withdrawn',
  tabled: 'Tabled',
};
const OUTCOME_TONES: Record<MotionOutcome, StatusTone> = {
  passed: 'success',
  failed: 'danger',
  withdrawn: 'ended',
  tabled: 'neutral',
};
const VOTE_LABELS: Record<VoteChoice, string> = {
  yes: 'Yes',
  no: 'No',
  abstain: 'Abstain',
  recused: 'Recused',
  absent: 'Absent',
};

function Summary({ meeting }: { meeting: MeetingDetail }) {
  return (
    <>
      <h2 className="detail-page__section-title">Summary</h2>
      {meeting.summaryMd ? (
        <div className="detail-page__card">
          <ReportMarkdown text={meeting.summaryMd} />
        </div>
      ) : (
        <p className="muted">No summary was written for this meeting.</p>
      )}
    </>
  );
}

function Documents({ meeting }: { meeting: MeetingDetail }) {
  return (
    <>
      <h2 className="detail-page__section-title">Documents</h2>
      {meeting.documentId ? (
        <ul className="detail-page__docs">
          <li>
            <a
              className="detail-page__doc"
              href={`/api/files/${meeting.documentId}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="detail-page__doc-title">Minutes</span>
              <span className="detail-page__doc-action">Open</span>
            </a>
          </li>
        </ul>
      ) : (
        <p className="muted">No documents are attached to this meeting.</p>
      )}
    </>
  );
}

function Motions({ meeting }: { meeting: MeetingDetail }) {
  return (
    <>
      <h2 className="detail-page__section-title">Motions</h2>
      {meeting.motions.length === 0 ? (
        <p className="muted">No motions were recorded at this meeting.</p>
      ) : (
        <ol className="detail-page__motions">
          {meeting.motions.map((mo) => {
            // Per motion, the tally and roll call for THIS meeting's body
            // only: a board meeting's per-person tally or votes for a member
            // meeting (or the other way round) is never the right one to
            // show. A tally whose `recorded` is false reads "Vote not
            // recorded", never a fabricated 0–0, whichever body this is.
            const tally = meeting.body === 'board' ? mo.tally : mo.memberTally;
            return (
              <li key={mo.id} className="detail-page__motion">
                <div className="detail-page__motion-head">
                  <h3 className="detail-page__motion-text">{mo.text}</h3>
                  <StatusBadge tone={OUTCOME_TONES[mo.outcome]}>
                    {OUTCOME_LABELS[mo.outcome]}
                  </StatusBadge>
                </div>
                {(mo.moverName || mo.secondName) && (
                  <p className="detail-page__motion-meta">
                    {mo.moverName && <>Moved by {mo.moverName}</>}
                    {mo.moverName && mo.secondName && ' · '}
                    {mo.secondName && <>Seconded by {mo.secondName}</>}
                  </p>
                )}
                {/* Strings, so the server writes each count beside its
                    word with no markup between them. */}
                <p className="detail-page__motion-tally">
                  {!tally.recorded
                    ? 'Vote not recorded'
                    : meeting.body === 'board'
                      ? `${tally.yes} yes · ${tally.no} no · ${tally.abstain} abstain · ${tally.recused} recused · ${tally.absent} absent`
                      : `weighted ${tally.yes} yes · ${tally.no} no · ${tally.abstain} abstain`}
                </p>
                {meeting.body === 'board'
                  ? mo.votes.length > 0 && (
                      <ul className="detail-page__rollcall">
                        {mo.votes.map((v) => (
                          <li key={v.personId}>
                            {`${v.fullName}: ${VOTE_LABELS[v.choice]}`}
                          </li>
                        ))}
                      </ul>
                    )
                  : mo.memberVotes.length > 0 && (
                      <ul className="detail-page__rollcall">
                        {mo.memberVotes.map((v) => (
                          <li key={v.propertyId}>
                            {`${v.address}: ${VOTE_LABELS[v.choice]} (${v.weight} ${v.weight === 1 ? 'vote' : 'votes'})${v.viaProxy ? ' — via proxy' : ''}`}
                          </li>
                        ))}
                      </ul>
                    )}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

export default function MeetingRecord({ meeting }: { meeting: MeetingDetail }) {
  return (
    <Tabs
      label="Meeting record"
      tabs={[
        {
          id: 'summary',
          label: 'Summary',
          content: <Summary meeting={meeting} />,
        },
        {
          id: 'documents',
          label: 'Documents',
          content: <Documents meeting={meeting} />,
        },
        {
          id: 'motions',
          label: 'Motions',
          content: <Motions meeting={meeting} />,
        },
      ]}
    />
  );
}
