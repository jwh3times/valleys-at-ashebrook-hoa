import type { SiteSettings } from '../../lib/types';
import { lotRecordsVisible } from '../lot-records/gate';

/**
 * What signing in and verifying open, in words (#676 §9–10, #715). The home
 * sign-in and verify lines are built from the same items, and each item shows only under the test its own page
 * uses, so no line promises a page that would answer 404:
 *
 * | Item                | Shown when                                  |
 * | ------------------- | ------------------------------------------- |
 * | homeowner documents | always                                      |
 * | your lot's records  | `lotRecordsVisible` (the Lot Records pages) |
 * | proxies             | official mode (`/proxies`)                  |
 * | online ballots      | official mode and live voting (`/vote`)     |
 */
type Flags = Pick<
  SiteSettings,
  'officialMode' | 'lotRecordsEnabled' | 'liveVotingEnabled'
>;

function homeownerItems(site: Flags): string[] {
  const items = ['homeowner documents'];
  if (lotRecordsVisible(site)) items.push('your lot’s records');
  if (site.officialMode) items.push('proxies');
  if (site.officialMode && site.liveVotingEnabled) items.push('online ballots');
  return items;
}

/** "a", "a and b", "a, b and c". */
function joinItems(items: string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/** The sign-in page's line under "Welcome back". */
export function welcomeLine(site: Flags): string {
  return `Sign in to see ${joinItems(homeownerItems(site))}.`;
}

/** The verify page's line under "You're all set". */
export function allSetLine(site: Flags): string {
  const items = joinItems(homeownerItems(site));
  return `${items.charAt(0).toUpperCase()}${items.slice(1)} are now open to you.`;
}

/** Where the verify page's success button goes, and what it says. */
export function verifiedDestination(site: Flags): {
  href: string;
  label: string;
} {
  return lotRecordsVisible(site)
    ? { href: '/lot-records', label: 'Go to my lot records' }
    : { href: '/documents', label: 'Go to the document library' };
}
