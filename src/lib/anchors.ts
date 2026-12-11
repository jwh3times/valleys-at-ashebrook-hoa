// The in-page anchors list entries carry (#723), so a search result or a
// shared link can land on one. The List pages build them here, and so should
// anything that links to an entry, such as Site Search (#734), so the two
// cannot drift. A link puts the anchor through `encodeURIComponent`.
import type { OpenVotingItem } from './types';

/** `/announcements#a-<id>`. */
export function announcementAnchor(id: string): string {
  return `a-${id}`;
}

/** `/elections#e-<id>`. */
export function electionAnchor(id: string): string {
  return `e-${id}`;
}

/**
 * `/vote#vote-<kind>-<id>`: an occasion's heading on the Vote page, which the
 * voting-is-open callout links to (#741).
 */
export function voteAnchor(kind: OpenVotingItem['kind'], id: string): string {
  return `vote-${kind}-${id}`;
}

/**
 * `/resolutions#r-<number>`. A resolution's number is free text, and an `id`
 * holds no whitespace, so each run of whitespace becomes one dash: two
 * numbers that differ only there ("R 2026 B" and "R-2026-B") share an anchor.
 *
 * `/resolutions` shows only the resolutions in force, so a link to a
 * superseded or repealed one goes to `/resolutions?status=all#r-<number>`.
 */
export function resolutionAnchor(number: string): string {
  return `r-${number.trim().replace(/\s+/g, '-')}`;
}
