// The voting-is-open callout's words (#741), in the form #676 §12 approved:
// one election by title, one motion by its meeting's date, several counted by
// kind. It is the same on home and /elections. Which caller gets it is the
// server's question (`src/server/content/open-voting.ts`); this file only
// words what that read returned.
import { voteAnchor } from './anchors';
import { dayOfMonth, shortMonth } from './format';
import type { OpenVotingItem } from './types';

export interface VotingCallout {
  headline: string;
  linkText: string;
  /** `/vote#<occasion>` for one occasion, `/vote` for several. */
  href: string;
}

/** "an election", "2 elections". */
function counted(n: number, one: string, many: string): string {
  return n === 1 ? one : `${n} ${many}`;
}

/**
 * The callout for the occasions with a ballot still to cast, or `null` when
 * there are none. An occasion counts while any of the caller's lots on it has
 * not cast.
 */
export function votingCallout(items: OpenVotingItem[]): VotingCallout | null {
  const open = items.filter((item) => item.lots.some((lot) => !lot.hasCast));
  if (open.length === 0) return null;

  if (open.length === 1) {
    const [item] = open;
    // A motion is put to the owners only from a member meeting, so the
    // canvas's "board meeting" is worded "member meeting" here.
    const what =
      item.kind === 'election'
        ? item.title
        : `a motion from the ${shortMonth(item.meetingDate)} ${dayOfMonth(item.meetingDate)} member meeting`;
    return {
      headline: `Voting is open: ${what}`,
      linkText: 'Go to your ballot',
      href: `/vote#${encodeURIComponent(voteAnchor(item.kind, item.id))}`,
    };
  }

  const elections = open.filter((item) => item.kind === 'election').length;
  const motions = open.length - elections;
  const parts = [
    ...(elections > 0 ? [counted(elections, 'an election', 'elections')] : []),
    ...(motions > 0 ? [counted(motions, 'a motion', 'motions')] : []),
  ];
  return {
    headline: `Voting is open: ${parts.join(' and ')}`,
    linkText: 'Go to your ballots',
    href: '/vote',
  };
}
