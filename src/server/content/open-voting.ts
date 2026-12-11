// Server-only. Who may see open voting, decided once for `/vote` and for the
// voting-is-open callout on home and /elections (#741), so the callout can
// never show a ballot the Vote page would not.
//
// The read underneath is `fetchOpenVotingFor`: frozen eligibility, Lot
// Authority and per-lot `hasCast`, never a ballot's selections.
import type { OpenVotingItem, SiteSettings } from '../../lib/types';
import { votingCallout, type VotingCallout } from '../../lib/voting-callout';
import type { AuthContext } from '../authz/guards';
import { fetchOpenVotingFor } from './voting-reads';

export type OpenVoting =
  /** A flag is off: the Vote page answers 404 and nothing links to it. */
  | { state: 'off' }
  | { state: 'signed-out' }
  /** Signed in without Lot authority: a visitor, or a board admin with no Lot. */
  | { state: 'unverified' }
  | { state: 'eligible'; items: OpenVotingItem[] };

/**
 * Both flags must be literal `true` (they are normalized fail-closed), and
 * acting needs Lot authority (`member` and a Lot), not rank: a board admin
 * who owns no Lot is not verified for voting, matching the API gates.
 */
export async function openVotingFor(
  env: Env,
  site: Pick<SiteSettings, 'officialMode' | 'liveVotingEnabled'>,
  ctx: AuthContext | null,
): Promise<OpenVoting> {
  if (site.officialMode !== true || site.liveVotingEnabled !== true)
    return { state: 'off' };
  if (ctx === null) return { state: 'signed-out' };
  if (!ctx.capabilities.has('member') || ctx.lotIds.length === 0)
    return { state: 'unverified' };
  return { state: 'eligible', items: await fetchOpenVotingFor(env, ctx) };
}

export interface VotingCalloutResult {
  callout: VotingCallout | null;
  /**
   * The caller-specific read ran (whether or not it found a ballot, or
   * threw), so the page must be sent `private, no-store`.
   */
  callerSpecific: boolean;
}

/**
 * The callout for a page that is not about voting. A failed read hides the
 * callout and is logged, rather than taking the page down with it.
 */
export async function votingCalloutFor(
  env: Env,
  site: Pick<SiteSettings, 'officialMode' | 'liveVotingEnabled'>,
  ctx: AuthContext | null,
): Promise<VotingCalloutResult> {
  try {
    const voting = await openVotingFor(env, site, ctx);
    if (voting.state !== 'eligible')
      return { callout: null, callerSpecific: false };
    return { callout: votingCallout(voting.items), callerSpecific: true };
  } catch (err) {
    console.error(
      '[voting] open-voting read failed:',
      err instanceof Error ? err.message : 'unknown error',
    );
    return { callout: null, callerSpecific: true };
  }
}
