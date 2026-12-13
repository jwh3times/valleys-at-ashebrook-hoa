// FAQ Entries (#744, spec #715): the board's questions and plain-text answers
// on the home page. Shared by the route, the home page and the admin editor,
// so the editor's limits and the server's are the same numbers. Migration
// 0054's CHECKs hold the same limits in the database.
import type { InputResult, SiteSettings } from './types';

export const FAQ_QUESTION_MAX = 160;
export const FAQ_ANSWER_MAX = 1500;
export const FAQ_LINK_LABEL_MAX = 60;
export const FAQ_LINK_TARGET_MAX = 500;
export const FAQ_LINKS_MAX = 2;
/** Above this many entries the editor suggests trimming the list. */
export const FAQ_GENTLE_LIMIT = 8;

export const FAQ_SHOWN_WHEN = [
  'always',
  'resident_mode',
  'official_mode',
  'live_voting_off',
  'live_voting_on',
] as const;
export type FaqShownWhen = (typeof FAQ_SHOWN_WHEN)[number];

/** Each condition as the editor names it. */
export const FAQ_SHOWN_WHEN_LABELS: Record<FaqShownWhen, string> = {
  always: 'Always',
  resident_mode: 'Resident mode',
  official_mode: 'Official mode',
  live_voting_off: 'Live voting off',
  live_voting_on: 'Live voting on',
};

export interface FaqLink {
  label: string;
  target: string;
}

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
  links: FaqLink[];
  shownWhen: FaqShownWhen;
}

/** What the editor sends for a new or edited entry. */
export type FaqInput = Omit<FaqEntry, 'id'>;

/**
 * The conditions true for these settings. `live_voting_on` is the voting
 * code's own test: both flags literally `true`. `live_voting_off` is its
 * negation, so a non-literal flag reads as off.
 */
export function faqConditionsFor(
  site: Pick<SiteSettings, 'officialMode' | 'liveVotingEnabled'>,
): FaqShownWhen[] {
  const official = site.officialMode === true;
  const liveVoting = official && site.liveVotingEnabled === true;
  return [
    'always',
    official ? 'official_mode' : 'resident_mode',
    liveVoting ? 'live_voting_on' : 'live_voting_off',
  ];
}

/** The answer's paragraphs: split on blank lines, never parsed as markup. */
export function answerParagraphs(answer: string): string[] {
  return answer
    .split(/\n[ \t]*\n/)
    .map((p) => p.trim())
    .filter((p) => p !== '');
}

/**
 * A site-relative path (one leading slash, not `//`) or an `https://` URL,
 * with no backslash or whitespace. Anything else could name another origin or
 * a script, so it is refused rather than cleaned up.
 */
export function isFaqLinkTarget(target: string): boolean {
  if (target.length === 0 || target.length > FAQ_LINK_TARGET_MAX) return false;
  if (/[\s\\]/.test(target)) return false;
  if (target.startsWith('/')) return !target.startsWith('//');
  return /^https:\/\/./.test(target);
}

const fail = (error: string): InputResult<never> => ({ ok: false, error });

function text(body: unknown, key: string): string {
  const v = (body as Record<string, unknown> | null | undefined)?.[key];
  return typeof v === 'string' ? v.trim() : '';
}

function parseLinks(raw: unknown): InputResult<FaqLink[]> {
  if (raw === undefined || raw === null) return { ok: true, value: [] };
  if (!Array.isArray(raw)) return fail('links must be a list');
  if (raw.length > FAQ_LINKS_MAX)
    return fail(`An entry has at most ${FAQ_LINKS_MAX} links`);
  const links: FaqLink[] = [];
  for (const item of raw) {
    const label = text(item, 'label');
    const target = text(item, 'target');
    if (!label) return fail('Each link needs a label');
    if (label.length > FAQ_LINK_LABEL_MAX)
      return fail(`A link label is at most ${FAQ_LINK_LABEL_MAX} characters`);
    if (!target) return fail(`The link “${label}” needs a target`);
    if (!isFaqLinkTarget(target))
      return fail(
        `The link “${label}” must go to a page on this site (starting with /) or an https:// address, at most ${FAQ_LINK_TARGET_MAX} characters`,
      );
    links.push({ label, target });
  }
  return { ok: true, value: links };
}

/** A new or edited entry from a request body, or the reason it is refused. */
export function normalizeFaqInput(body: unknown): InputResult<FaqInput> {
  const question = text(body, 'question');
  if (!question) return fail('An entry needs a question');
  if (question.length > FAQ_QUESTION_MAX)
    return fail(`A question is at most ${FAQ_QUESTION_MAX} characters`);
  const answer = text(body, 'answer').replace(/\r\n?/g, '\n');
  if (!answer) return fail('An entry needs an answer');
  if (answer.length > FAQ_ANSWER_MAX)
    return fail(`An answer is at most ${FAQ_ANSWER_MAX} characters`);
  const shownWhen = FAQ_SHOWN_WHEN.find((c) => c === text(body, 'shownWhen'));
  if (!shownWhen)
    return fail(`shownWhen must be one of: ${FAQ_SHOWN_WHEN.join(', ')}`);
  const links = parseLinks(
    (body as Record<string, unknown> | null | undefined)?.links,
  );
  if (!links.ok) return links;
  return {
    ok: true,
    value: { question, answer, links: links.value, shownWhen },
  };
}
