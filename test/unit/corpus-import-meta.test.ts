import { describe, it, expect, vi } from 'vitest';
import {
  toDocumentEntry,
  ragKeyFor,
  requireWipeOverRows,
  DOCUMENT_COUNT_QUERY,
} from '../../scripts/corpus-import-meta.ts';

const m = {
  relativePath: 'Documents/Governing Documents/By-Laws.pdf',
  title: 'Bylaws',
  category: 'Governing Documents',
  visibility: 'public',
  ragRelPath: '01-governing-documents/by-laws.md',
};

describe('corpus-import-meta', () => {
  it('builds a DocumentEntry with a documents/<id>/ key and safe name', () => {
    const e = toDocumentEntry(m, 'id-1');
    expect(e.id).toBe('id-1');
    expect(e.r2Key).toBe('documents/id-1/By-Laws.pdf');
    expect(e.filename).toBe('By-Laws.pdf');
    expect(e.title).toBe('Bylaws');
    expect(e.category).toBe('Governing Documents');
    expect(e.visibility).toBe('public');
    expect(e.contentType).toBe('application/pdf');
  });
  it('derives the rag twin key from the uuid', () => {
    expect(ragKeyFor('id-1')).toBe('rag/id-1.md');
  });
});

// #732 (#702): the import writes `INSERT OR REPLACE` under stable ids, so a
// plain `--commit` over a loaded library would silently overwrite every
// board edit (titles, tiers, Document Dates, descriptions). It is a first load
// or a deliberate clean replace, never a merge.
describe('requireWipeOverRows', () => {
  const answer = (rows: object[]) =>
    JSON.stringify([{ results: rows, success: true, meta: {} }]);

  it('counts the documents in remote D1 through the query API', () => {
    const run = vi.fn(() => answer([{ n: 0 }]));
    requireWipeOverRows(run, false);
    expect(run).toHaveBeenCalledWith([
      'd1',
      'execute',
      'ashebrook-hoa',
      '--remote',
      '--json',
      '--command',
      DOCUMENT_COUNT_QUERY,
    ]);
  });

  it('allows a first load into an empty library', () => {
    expect(requireWipeOverRows(() => answer([{ n: 0 }]), false)).toBeNull();
  });

  it('refuses a commit without --wipe when documents has rows', () => {
    expect(requireWipeOverRows(() => answer([{ n: 444 }]), false)).toMatch(
      /444 documents.*--wipe/s,
    );
  });

  it('allows --wipe without reading the count', () => {
    const run = vi.fn(() => answer([{ n: 444 }]));
    expect(requireWipeOverRows(run, true)).toBeNull();
    expect(run).not.toHaveBeenCalled();
  });

  it.each([
    ['no row', answer([])],
    ['a count that is not a number', answer([{ n: 'many' }])],
    ['an import summary', '[{"results":[{"Total queries executed":1}]}]'],
    ['an error object', '{"error":{"text":"no such table"}}'],
    ['no JSON', 'Authentication error'],
  ])('refuses when the count comes back as %s', (_, output) => {
    expect(requireWipeOverRows(() => output, false)).toMatch(/could not count/);
  });

  it('refuses when the count cannot be read', () => {
    expect(
      requireWipeOverRows(() => {
        throw new Error('spawn failed\nmore');
      }, false),
    ).toMatch(/could not count.*spawn failed/);
  });
});
