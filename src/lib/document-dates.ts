/**
 * Document Date and Document Description (#732, spec #715, #702): the two
 * optional, board-written fields on a library document, between what a board
 * admin types and what `documents` stores.
 *
 * Shared by the admin forms and the routes, so both refuse the same input in
 * the same words. Migration 0052's CHECKs hold the same line in the database.
 */
import type { InputResult } from './types';

/** The longest Document Description, in characters (migration 0052's CHECK). */
export const DOCUMENT_DESCRIPTION_MAX = 300;

/** How a Document Date is written, for a form's hint and a refusal. */
export const DOCUMENT_DATE_HINT =
  'a year (2023), a month (2023-03) or a day (2023-03-14)';

const YEAR = /^\d{4}$/;
const MONTH = /^(\d{4})-(\d{2})$/;
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

function validMonth(month: string): boolean {
  const m = Number(month);
  return m >= 1 && m <= 12;
}

function daysIn(year: number, month: number): number {
  // Day 0 of the next month is the last day of this one (UTC, so no DST).
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Whether `value` is a stored Document Date: `YYYY`, `YYYY-MM` or
 * `YYYY-MM-DD`, never padded (no `00` month or day), and a day the calendar
 * has. Any year and any day are allowed, the future included.
 */
export function isDocumentDate(value: string): boolean {
  if (YEAR.test(value)) return true;
  const month = MONTH.exec(value);
  if (month) return validMonth(month[2]);
  const day = DAY.exec(value);
  if (!day || !validMonth(day[2])) return false;
  const d = Number(day[3]);
  return d >= 1 && d <= daysIn(Number(day[1]), Number(day[2]));
}

/**
 * Parse a typed Document Date. Blank is no date (`null`); anything else must
 * be one of the three precisions exactly, so a padded `2023-00` or `2023-3` is
 * refused rather than guessed at.
 */
export function parseDocumentDate(raw: string): InputResult<string | null> {
  const value = raw.trim();
  if (value === '') return { ok: true, value: null };
  if (!isDocumentDate(value))
    return {
      ok: false,
      error: `Enter the Document Date as ${DOCUMENT_DATE_HINT}.`,
    };
  return { ok: true, value };
}

/**
 * The length SQLite's `length()` gives a TEXT value: Unicode code points, not
 * UTF-16 units (`'🏡'.length` is 2) and not graphemes. Counting the same way
 * as migration 0052's CHECK means the route never accepts what it refuses.
 */
function codePointLength(value: string): number {
  let count = 0;
  for (const _codePoint of value) count += 1;
  return count;
}

/**
 * Parse a typed Document Description. Blank is no description (`null`).
 * Length is counted in characters, as SQLite's `length()` counts them, so an
 * emoji is one character here and in the CHECK.
 */
export function parseDocumentDescription(
  raw: string,
): InputResult<string | null> {
  const value = raw.trim();
  if (value === '') return { ok: true, value: null };
  if (codePointLength(value) > DOCUMENT_DESCRIPTION_MAX)
    return {
      ok: false,
      error: `The description must be at most ${DOCUMENT_DESCRIPTION_MAX} characters.`,
    };
  return { ok: true, value };
}

/**
 * Why a typed Description and Document Date pair would be refused, or null.
 * The admin forms ask before sending, so a typo is answered in the form.
 */
export function documentDetailsError(
  description: string,
  documentDate: string,
): string | null {
  const d = parseDocumentDescription(description);
  if (!d.ok) return d.error;
  const date = parseDocumentDate(documentDate);
  return date.ok ? null : date.error;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "2023", "March 2023" or "14 March 2023", as the spec shows them. */
export function formatDocumentDate(value: string): string {
  const [year, month, day] = value.split('-');
  if (!month) return year;
  const name = MONTH_NAMES[Number(month) - 1];
  return day ? `${Number(day)} ${name} ${year}` : `${name} ${year}`;
}

/**
 * Order two Document Dates newest first, undated last: the Newest rule. A
 * year-only date sorts just below that year's dated mates, by its stored text.
 */
export function compareDocumentDatesNewestFirst(
  a: string | null,
  b: string | null,
): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? 1 : -1;
}
