// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildApplySql,
  filenameDate,
  parseReviewCsv,
  proposeDate,
  toReviewCsv,
  twinDate,
  type ReviewRow,
} from '../../scripts/document-date-backfill.ts';

// #732 (#702): a one-off, reviewed Document Date backfill. The script proposes
// a date from the private twin's frontmatter and the file name; the owner
// reviews the list; the script then writes the reviewed dates, only where a
// document has none, so it can never overwrite a date the board entered.

describe('proposing a date', () => {
  it.each([
    ['a year', 'date: 2006', '2006'],
    ['a month', 'date: 2019-04', '2019-04'],
    ['a day', 'date: 2021-11-03', '2021-11-03'],
    ['a quoted day', 'date: "2021-11-03"', '2021-11-03'],
  ])('reads %s from the twin frontmatter', (_label, line, expected) => {
    expect(twinDate(`---\ntitle: "X"\n${line}\n---\n\n# X\n`)).toBe(expected);
  });

  it.each([
    ['no frontmatter', '# Just a heading\ndate: 2006\n'],
    ['no date key', '---\ntitle: "X"\n---\n'],
    ['a padded month', '---\ndate: 2006-00\n---\n'],
    ['a date the calendar lacks', '---\ndate: 2023-02-30\n---\n'],
    ['words', '---\ndate: spring 2006\n---\n'],
  ])('reads no twin date from %s', (_label, markdown) => {
    expect(twinDate(markdown)).toBeNull();
  });

  it.each([
    ['a year', 'Budget 2024.pdf', '2024'],
    ['an ISO day', 'Minutes 2023-03-14.pdf', '2023-03-14'],
    ['a compact day', 'statement_20230314.pdf', '2023-03-14'],
    ['a US day', 'Minutes 3-14-2023.docx', '2023-03-14'],
    ['a dotted US day', 'Notice 03.14.2023.pdf', '2023-03-14'],
    ['a US day with a short year', 'Minutes 3-14-23.pdf', '2023-03-14'],
    ['a month and year', 'Statement 03-2023.pdf', '2023-03'],
    ['an ISO year and month', '2023-03 Statement.pdf', '2023-03'],
    ['an underscored year and month', 'Statement_2023_03.pdf', '2023-03'],
    ['a month name and year', 'March 2023 Newsletter.pdf', '2023-03'],
    ['an abbreviated month name', 'Bank Statement Mar 2023.pdf', '2023-03'],
    ['a month name, day and year', 'Notice March 14, 2023.pdf', '2023-03-14'],
  ])('reads %s from the file name', (_label, filename, expected) => {
    expect(filenameDate(filename)).toBe(expected);
  });

  it.each([
    ['no digits', 'Bylaws.pdf'],
    ['a range of years', 'Budget 2023-2024.pdf'],
    ['two different years', 'Audit 2022 and 2023.pdf'],
    ['a version number', 'Form v2.pdf'],
    ['a lot number', 'Lot 142 survey.pdf'],
    ['a day the calendar lacks', 'Minutes 2-30-2023.pdf'],
    ['an implausible year', 'Ref 1234.pdf'],
  ])('reads no date from a file name with %s', (_label, filename) => {
    expect(filenameDate(filename)).toBeNull();
  });

  it('proposes the date both sources agree on', () => {
    expect(proposeDate('2023-03-14', '2023-03-14')).toEqual({
      proposedDate: '2023-03-14',
      source: 'twin+filename',
      disagreement: false,
    });
  });

  it('proposes the more precise date when one refines the other', () => {
    expect(proposeDate('2023', '2023-03-14')).toEqual({
      proposedDate: '2023-03-14',
      source: 'twin+filename',
      disagreement: false,
    });
    expect(proposeDate('2023-03', '2023')).toEqual({
      proposedDate: '2023-03',
      source: 'twin+filename',
      disagreement: false,
    });
  });

  it('proposes the one date there is, naming its source', () => {
    expect(proposeDate('2006', null)).toEqual({
      proposedDate: '2006',
      source: 'twin',
      disagreement: false,
    });
    expect(proposeDate(null, '2019-04')).toEqual({
      proposedDate: '2019-04',
      source: 'filename',
      disagreement: false,
    });
  });

  it('starts a disagreement blank and flags it', () => {
    expect(proposeDate('2022', '2023-03-14')).toEqual({
      proposedDate: '',
      source: 'twin+filename',
      disagreement: true,
    });
  });

  it('starts an undated row blank', () => {
    expect(proposeDate(null, null)).toEqual({
      proposedDate: '',
      source: '',
      disagreement: false,
    });
  });
});

const ROW: ReviewRow = {
  id: 'doc-1',
  title: 'Minutes, "annual", 2023',
  category: 'Meetings',
  tier: 'homeowner',
  filename: 'Minutes 3-14-2023.pdf',
  twinDate: '2023',
  filenameDate: '2023-03-14',
  source: 'twin+filename',
  disagreement: false,
  proposedDate: '2023-03-14',
};

describe('the review list', () => {
  it('round-trips through CSV, commas, quotes and line breaks included', () => {
    const rows: ReviewRow[] = [
      ROW,
      {
        ...ROW,
        id: 'doc-2',
        title: 'Two\nlines',
        twinDate: '',
        disagreement: true,
        proposedDate: '',
      },
    ];
    expect(parseReviewCsv(toReviewCsv(rows))).toEqual(rows);
  });

  it('reads an edited list whose lines end in CRLF', () => {
    const csv = toReviewCsv([ROW]).replace(/\n/g, '\r\n');
    expect(parseReviewCsv(csv)).toEqual([ROW]);
  });

  it('refuses a list whose header is not the one it wrote', () => {
    expect(() => parseReviewCsv('id,title\ndoc-1,X\n')).toThrow(/header/);
  });
});

/** A documents table built by the real migrations, in memory. */
function migratedDatabase(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  const dir = path.resolve('src/server/db/migrations');
  for (const file of fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    for (const statement of text.split('--> statement-breakpoint')) {
      // D1 accepts PRAGMA defer_foreign_keys; node's SQLite accepts it too.
      if (statement.trim()) db.exec(statement);
    }
  }
  return db;
}

function seed(db: DatabaseSync, id: string, documentDate: string | null) {
  db.prepare(
    `INSERT INTO documents (id, title, category, visibility, r2_key, filename,
       size_bytes, content_type, document_date, uploaded_at, updated_at)
     VALUES (?, 'T', 'Other', 'public', ?, 'f.pdf', 1, 'application/pdf', ?, 7, 7)`,
  ).run(id, `documents/${id}/f.pdf`, documentDate);
}

function dates(db: DatabaseSync) {
  return Object.fromEntries(
    (
      db
        .prepare(
          'SELECT id, document_date, updated_at FROM documents ORDER BY id',
        )
        .all() as { id: string; document_date: string | null }[]
    ).map((r) => [r.id, r.document_date]),
  );
}

describe('applying the reviewed list', () => {
  it('fills only documents with no date, and never overwrites one', () => {
    const db = migratedDatabase();
    seed(db, 'blank', null);
    seed(db, 'board-dated', '2020-01');
    seed(db, 'left-blank', null);
    const { sql, count } = buildApplySql([
      { ...ROW, id: 'blank', proposedDate: '2023-03-14' },
      { ...ROW, id: 'board-dated', proposedDate: '1999' },
      { ...ROW, id: 'left-blank', proposedDate: '' },
    ]);
    expect(count).toBe(2);
    db.exec(sql);
    expect(dates(db)).toEqual({
      blank: '2023-03-14',
      'board-dated': '2020-01',
      'left-blank': null,
    });
  });

  it('does nothing on a second run', () => {
    const db = migratedDatabase();
    seed(db, 'blank', null);
    const first = buildApplySql([
      { ...ROW, id: 'blank', proposedDate: '2023' },
    ]);
    db.exec(first.sql);
    const second = buildApplySql([
      { ...ROW, id: 'blank', proposedDate: '2024-05' },
    ]);
    db.exec(second.sql);
    expect(dates(db)).toEqual({ blank: '2023' });
  });

  it('leaves updated_at alone, so the backfill is not a board edit', () => {
    const db = migratedDatabase();
    seed(db, 'blank', null);
    db.exec(buildApplySql([{ ...ROW, id: 'blank', proposedDate: '2023' }]).sql);
    expect(
      db.prepare("SELECT updated_at FROM documents WHERE id = 'blank'").get(),
    ).toEqual({ updated_at: 7 });
  });

  it('keeps an id with a quote in it a value, never SQL', () => {
    const db = migratedDatabase();
    seed(db, "it's", null);
    seed(db, 'other', null);
    db.exec(buildApplySql([{ ...ROW, id: "it's", proposedDate: '2023' }]).sql);
    expect(dates(db)).toEqual({ "it's": '2023', other: null });
  });

  it.each(['2023-00', '2023-3', '14 March 2023', '2023-02-30'])(
    'refuses the whole list when a reviewed date is %j',
    (proposedDate) => {
      expect(() =>
        buildApplySql([
          { ...ROW, id: 'fine', proposedDate: '2023' },
          { ...ROW, id: 'bad', proposedDate },
        ]),
      ).toThrow(/bad/);
    },
  );

  it('writes nothing for a list with no dates', () => {
    expect(buildApplySql([{ ...ROW, proposedDate: '' }])).toEqual({
      sql: '',
      count: 0,
    });
  });
});
