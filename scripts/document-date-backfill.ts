// The pure half of the one-off Document Date backfill (#732, #702). Nothing
// here touches the file system, Wrangler or the network, so every rule that
// decides what lands in production is unit-tested
// (test/unit/document-date-backfill.test.ts). The runner is
// scripts/backfill-document-dates.ts.
//
// The rules, from #702's resolution:
// - A date is proposed from the private twin's frontmatter `date` and the file
//   name. Neither is a fact (nobody recorded who wrote the twins' dates), so
//   every proposal goes through the owner's review before it is written.
// - Where the two disagree, or neither gives a date, the row starts blank.
// - The reviewed list is applied only where `document_date` is still NULL, so
//   a date the board has entered is never overwritten, and a second run
//   changes nothing. No descriptions are backfilled.
import { isDocumentDate } from '../src/lib/document-dates.ts';

/** One row of the review list the owner edits. Empty strings mean "none". */
export interface ReviewRow {
  id: string;
  title: string;
  category: string;
  tier: string;
  filename: string;
  twinDate: string;
  filenameDate: string;
  /** `twin`, `filename`, `twin+filename`, or empty when neither gave a date. */
  source: string;
  /** The twin and the file name gave dates that cannot both be right. */
  disagreement: boolean;
  /** What the apply step writes; the owner edits it. Blank writes nothing. */
  proposedDate: string;
}

/** The Document Date in a twin's YAML frontmatter, if it holds a valid one. */
export function twinDate(markdown: string): string | null {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(markdown);
  if (!frontmatter) return null;
  const line = /^date:[ \t]*(.*?)[ \t]*$/m.exec(frontmatter[1]);
  if (!line) return null;
  const value = line[1].replace(/^(["'])(.*)\1$/, '$2').trim();
  return isDocumentDate(value) ? value : null;
}

const MONTHS: Record<string, number> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sept: 9,
  sep: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

/** Years a file name may plausibly mean; `Ref 1234` is not a date. */
const PLAUSIBLE_YEAR = '(?:19[89]\\d|20\\d\\d)';

const pad = (n: number | string) => String(n).padStart(2, '0');

function isoDay(
  year: number | string,
  month: number | string,
  d: number | string,
) {
  return `${year}-${pad(month)}-${pad(d)}`;
}

function fullYear(twoOrFour: string): string {
  if (twoOrFour.length === 4) return twoOrFour;
  const n = Number(twoOrFour);
  return String(n <= 50 ? 2000 + n : 1900 + n);
}

/**
 * Date patterns from most to least precise. Each match is masked out of the
 * name before the next pattern runs, so `2023-03-14` is read as one day, not
 * also as the year 2023.
 */
const PATTERNS: { re: RegExp; read: (m: RegExpExecArray) => string }[] = [
  {
    // 2023-03-14, 2023_03_14, 2023.03.14
    re: new RegExp(
      `(?<!\\d)(${PLAUSIBLE_YEAR})[-_.](\\d{2})[-_.](\\d{2})(?!\\d)`,
      'g',
    ),
    read: (m) => isoDay(m[1], m[2], m[3]),
  },
  {
    // 20230314
    re: new RegExp(`(?<!\\d)(${PLAUSIBLE_YEAR})(\\d{2})(\\d{2})(?!\\d)`, 'g'),
    read: (m) => isoDay(m[1], m[2], m[3]),
  },
  {
    // March 14, 2023 / Mar 14th 2023 / March 2023
    re: new RegExp(
      `\\b(${Object.keys(MONTHS).join('|')})\\.?\\s+(?:(\\d{1,2})(?:st|nd|rd|th)?,?\\s+)?(${PLAUSIBLE_YEAR})(?!\\d)`,
      'gi',
    ),
    read: (m) => {
      const month = MONTHS[m[1].toLowerCase()];
      return m[2] ? isoDay(m[3], month, m[2]) : `${m[3]}-${pad(month)}`;
    },
  },
  {
    // US order: 3-14-2023, 03.14.2023, 3-14-23
    re: /(?<!\d)(\d{1,2})[-_.](\d{1,2})[-_.](\d{4}|\d{2})(?!\d)/g,
    read: (m) => isoDay(fullYear(m[3]), m[1], m[2]),
  },
  {
    // 2023-03, 2023_03 (a short fiscal range such as 2023-24 is no month,
    // so it reads as no date rather than a guess)
    re: new RegExp(`(?<!\\d)(${PLAUSIBLE_YEAR})[-_.](\\d{2})(?!\\d)`, 'g'),
    read: (m) => `${m[1]}-${m[2]}`,
  },
  {
    // 03-2023
    re: new RegExp(`(?<!\\d)(\\d{1,2})[-_.](${PLAUSIBLE_YEAR})(?!\\d)`, 'g'),
    read: (m) => `${m[2]}-${pad(m[1])}`,
  },
  {
    // 2023
    re: new RegExp(`(?<!\\d)(${PLAUSIBLE_YEAR})(?!\\d)`, 'g'),
    read: (m) => m[1],
  },
];

/** Whether two dates can both be right: one is the other, or refines it. */
function compatible(a: string, b: string): boolean {
  return a.startsWith(b) || b.startsWith(a);
}

const morePrecise = (a: string, b: string) => (a.length >= b.length ? a : b);

/**
 * The Document Date a file name gives, or null when it gives none, gives an
 * impossible one, or gives two that cannot both be right (a range of years,
 * two different days).
 */
export function filenameDate(filename: string): string | null {
  let name = filename.replace(/\.[A-Za-z0-9]{1,5}$/, '');
  const found: string[] = [];
  for (const { re, read } of PATTERNS) {
    re.lastIndex = 0;
    let masked = name;
    for (let m = re.exec(name); m; m = re.exec(name)) {
      const value = read(m);
      // An impossible date (2-30-2023) is not a date at all: give up on the
      // name rather than fall back to a part of it.
      if (!isDocumentDate(value)) return null;
      found.push(value);
      masked =
        masked.slice(0, m.index) +
        ' '.repeat(m[0].length) +
        masked.slice(m.index + m[0].length);
    }
    name = masked;
  }
  if (found.length === 0) return null;
  let best = found[0];
  for (const value of found.slice(1)) {
    if (!compatible(best, value)) return null;
    best = morePrecise(best, value);
  }
  return best;
}

/** The date to propose for review, from what the twin and file name give. */
export function proposeDate(
  twin: string | null,
  file: string | null,
): Pick<ReviewRow, 'proposedDate' | 'source' | 'disagreement'> {
  if (twin && file) {
    return compatible(twin, file)
      ? {
          proposedDate: morePrecise(twin, file),
          source: 'twin+filename',
          disagreement: false,
        }
      : { proposedDate: '', source: 'twin+filename', disagreement: true };
  }
  if (twin) return { proposedDate: twin, source: 'twin', disagreement: false };
  if (file)
    return { proposedDate: file, source: 'filename', disagreement: false };
  return { proposedDate: '', source: '', disagreement: false };
}

const HEADER = [
  'id',
  'title',
  'category',
  'tier',
  'filename',
  'twin_date',
  'filename_date',
  'source',
  'disagreement',
  'proposed_date',
] as const;

function csvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** The review list, as CSV with a header row. */
export function toReviewCsv(rows: ReviewRow[]): string {
  const lines = [HEADER.join(',')];
  for (const r of rows)
    lines.push(
      [
        r.id,
        r.title,
        r.category,
        r.tier,
        r.filename,
        r.twinDate,
        r.filenameDate,
        r.source,
        r.disagreement ? 'yes' : '',
        r.proposedDate,
      ]
        .map(csvField)
        .join(','),
    );
  return `${lines.join('\n')}\n`;
}

/** RFC 4180 records: quoted fields may hold commas, quotes and line breaks. */
function parseCsvRecords(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      record.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      record.push(field);
      records.push(record);
      record = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || record.length > 0) {
    record.push(field);
    records.push(record);
  }
  return records;
}

/** Read an edited review list back. Refuses a list it did not write. */
export function parseReviewCsv(text: string): ReviewRow[] {
  const [header, ...records] = parseCsvRecords(text.replace(/^﻿/, ''));
  if (!header || header.join(',') !== HEADER.join(','))
    throw new Error(
      `The review list's header is not the one this script writes (${HEADER.join(',')}).`,
    );
  return records
    .filter((r) => r.some((field) => field !== ''))
    .map((r, index) => {
      if (r.length !== HEADER.length)
        throw new Error(
          `Review list row ${index + 2} has ${r.length} fields, not ${HEADER.length}.`,
        );
      return {
        id: r[0],
        title: r[1],
        category: r[2],
        tier: r[3],
        filename: r[4],
        twinDate: r[5],
        filenameDate: r[6],
        source: r[7],
        disagreement: r[8] === 'yes',
        proposedDate: r[9],
      };
    });
}

const sqlText = (value: string) => `'${value.replace(/'/g, "''")}'`;

/**
 * The SQL that writes the reviewed dates: one UPDATE per non-blank row, each
 * only where the document still has no date. Refuses the whole list if any
 * reviewed date is not a Document Date, so a typo never half-applies. It
 * leaves `updated_at` alone: filling a date is not an edit to the document.
 */
export function buildApplySql(rows: ReviewRow[]): {
  sql: string;
  count: number;
} {
  const statements: string[] = [];
  for (const row of rows) {
    const date = row.proposedDate.trim();
    if (date === '') continue;
    if (!isDocumentDate(date))
      throw new Error(
        `Row ${row.id}: "${row.proposedDate}" is not a Document Date (a year 2023, a month 2023-03 or a day 2023-03-14). Nothing was written.`,
      );
    statements.push(
      `UPDATE documents SET document_date = ${sqlText(date)} WHERE id = ${sqlText(row.id)} AND document_date IS NULL;`,
    );
  }
  return {
    sql: statements.length ? `${statements.join('\n')}\n` : '',
    count: statements.length,
  };
}
