// FAQ Entry reads (#744, spec #715). Every entry is public, so the only filter
// is the Shown-when condition against the site's switches.
import { asc, inArray } from 'drizzle-orm';
import { getDb } from '../db/client';
import { faqEntries } from '../db/schema';
import {
  faqConditionsFor,
  type FaqEntry,
  type FaqLink,
  type FaqShownWhen,
} from '../../lib/faq';
import type { SiteSettings } from '../../lib/types';

type Row = typeof faqEntries.$inferSelect;

function linksOf(row: Row): FaqLink[] {
  const links: FaqLink[] = [];
  if (row.link1Label !== null && row.link1Target !== null)
    links.push({ label: row.link1Label, target: row.link1Target });
  if (row.link2Label !== null && row.link2Target !== null)
    links.push({ label: row.link2Label, target: row.link2Target });
  return links;
}

function toEntry(row: Row): FaqEntry {
  return {
    id: row.id,
    question: row.question,
    answer: row.answer,
    links: linksOf(row),
    shownWhen: row.shownWhen,
  };
}

/** The entry's links as the table's two pairs, the first filled first. */
export function linkColumns(links: FaqLink[]) {
  return {
    link1Label: links[0]?.label ?? null,
    link1Target: links[0]?.target ?? null,
    link2Label: links[1]?.label ?? null,
    link2Target: links[1]?.target ?? null,
  };
}

/** Entries in the board's order (a tie by id), limited to `shownWhen` if given. */
async function readEntries(
  env: Env,
  shownWhen?: FaqShownWhen[],
): Promise<FaqEntry[]> {
  const rows = await getDb(env)
    .select()
    .from(faqEntries)
    .where(shownWhen ? inArray(faqEntries.shownWhen, shownWhen) : undefined)
    .orderBy(asc(faqEntries.position), asc(faqEntries.id));
  return rows.map(toEntry);
}

/** The entries these settings make true, in the board's order. */
export function fetchFaqEntriesFor(
  env: Env,
  site: Pick<SiteSettings, 'officialMode' | 'liveVotingEnabled'>,
): Promise<FaqEntry[]> {
  return readEntries(env, faqConditionsFor(site));
}

/** Every entry, whatever its condition, in the board's order. */
export function fetchAdminFaqEntries(env: Env): Promise<FaqEntry[]> {
  return readEntries(env);
}
