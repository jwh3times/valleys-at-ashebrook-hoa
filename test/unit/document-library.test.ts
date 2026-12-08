import { describe, expect, it } from 'vitest';
import {
  documentDateLabel,
  libraryHref,
  libraryStateFrom,
  libraryView,
  type LibraryDocument,
  type LibraryState,
  LIBRARY_DEFAULT,
} from '../../src/lib/library';
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_CATEGORY_GROUPS,
} from '../../src/lib/types';

function doc(
  id: string,
  overrides: Partial<LibraryDocument> = {},
): LibraryDocument {
  return {
    id,
    title: `Document ${id}`,
    category: 'Policies',
    visibility: 'public',
    tenantVisible: false,
    description: null,
    documentDate: null,
    addedOn: '2026-07-11',
    contentType: 'application/pdf',
    ...overrides,
  };
}

const NEWEST: LibraryState = LIBRARY_DEFAULT;

describe('documentDateLabel', () => {
  it('shows a Document Date at the precision it was written', () => {
    expect(documentDateLabel(doc('y', { documentDate: '2023' }))).toBe('2023');
    expect(documentDateLabel(doc('m', { documentDate: '2023-03' }))).toBe(
      'March 2023',
    );
    expect(documentDateLabel(doc('d', { documentDate: '2023-03-14' }))).toBe(
      '14 March 2023',
    );
  });

  it('shows the day it was added when it has no Document Date', () => {
    expect(documentDateLabel(doc('u', { addedOn: '2026-11-20' }))).toBe(
      'Added 20 November 2026',
    );
  });
});

describe('the Library Filter', () => {
  const docs = [
    doc('fence-policy', {
      title: 'Architectural guidelines',
      category: 'Policies',
      description: 'Standards for fences, colors and sheds.',
      documentDate: '2026-06-01',
    }),
    doc('fence-form', {
      title: 'Fence request form',
      category: 'Forms',
      documentDate: '2020',
    }),
    doc('minutes', {
      title: 'Board meeting minutes',
      category: 'Meetings',
      documentDate: '2026-11-11',
    }),
  ];
  const ids = (state: Partial<LibraryState>) =>
    libraryView(docs, { ...NEWEST, ...state }).rows.map((d) => d.id);

  it('matches the word box against title, category and description, ignoring case', () => {
    expect(ids({ q: 'FENCE' })).toEqual(['fence-policy', 'fence-form']);
    expect(ids({ q: 'meetings' })).toEqual(['minutes']);
  });

  it('keeps the chosen sort while the word box narrows the list', () => {
    // Only the policy's description says "fence", but it is the newer, and
    // the library does not rank title matches first (Site Search does).
    expect(ids({ q: 'fence' })).toEqual(['fence-policy', 'fence-form']);
  });

  it('needs every word typed, in any field', () => {
    expect(ids({ q: 'sheds policies' })).toEqual(['fence-policy']);
    expect(ids({ q: 'sheds minutes' })).toEqual([]);
  });

  it('narrows to the chosen category', () => {
    expect(ids({ category: 'Forms' })).toEqual(['fence-form']);
  });

  it('counts each category over what the word box matches', () => {
    const view = libraryView(docs, { ...NEWEST, q: 'fence' });
    expect(view.total).toBe(2);
    expect(view.counts.get('Policies')).toBe(1);
    expect(view.counts.get('Forms')).toBe(1);
    expect(view.counts.get('Meetings')).toBe(0);
  });

  it('groups only the categories the reader has something in', () => {
    const groups = libraryView(docs, NEWEST).groups;
    expect(groups.map((g) => [g.title, g.categories])).toEqual([
      ['Rules & governance', ['Policies', 'Forms']],
      ['Records', ['Meetings']],
    ]);
  });
});

describe('the library URL', () => {
  const docs = [
    doc('abc', { category: 'Legal & Collections' }),
    doc('def', { category: 'Forms' }),
  ];
  const read = (search: string) =>
    libraryStateFrom(new URLSearchParams(search), docs);

  it('is the bare path for the whole library, newest first', () => {
    expect(libraryHref(NEWEST)).toBe('/documents');
    expect(read('')).toEqual(NEWEST);
  });

  it('names the word box, category, sort and preview, and lands on the previewed row', () => {
    const state = {
      q: 'fence plan',
      category: 'Legal & Collections',
      sort: 'az',
      doc: 'abc',
    } as const;
    const href = libraryHref(state);
    expect(href).toBe(
      '/documents?q=fence+plan&category=Legal+%26+Collections&sort=az&doc=abc#row-abc',
    );
    expect(read(href.slice('/documents'.length).split('#')[0])).toEqual(state);
  });

  it('shows the whole library for a category the reader has nothing in', () => {
    expect(read('category=Budgets').category).toBeNull();
    expect(read('category=Forms').category).toBe('Forms');
  });

  it('previews nothing for a document the reader cannot see', () => {
    expect(read('doc=hidden').doc).toBeNull();
  });

  it('sorts newest first for any sort it does not know', () => {
    expect(read('sort=oldest').sort).toBe('newest');
  });

  it('trims the word box', () => {
    expect(read('q=%20%20fence%20').q).toBe('fence');
  });
});

describe('the category groups', () => {
  it('hold every document category exactly once', () => {
    const grouped = DOCUMENT_CATEGORY_GROUPS.flatMap((g) => g.categories);
    expect([...grouped].sort()).toEqual([...DOCUMENT_CATEGORIES].sort());
  });
});

describe('the Newest order', () => {
  it('puts dated documents newest first and undated ones after them', () => {
    const rows = libraryView(
      [
        doc('undated', { addedOn: '2026-12-01' }),
        doc('old', { documentDate: '2004-03-12' }),
        doc('new', { documentDate: '2026-11-11' }),
      ],
      NEWEST,
    ).rows;
    expect(rows.map((d) => d.id)).toEqual(['new', 'old', 'undated']);
  });

  it('sorts a year-only date just below its own year’s dated mates', () => {
    const rows = libraryView(
      [
        doc('year', { documentDate: '2026' }),
        doc('earlier-year', { documentDate: '2025-12-31' }),
        doc('january', { documentDate: '2026-01-02' }),
        doc('month', { documentDate: '2026-03' }),
      ],
      NEWEST,
    ).rows;
    expect(rows.map((d) => d.id)).toEqual([
      'month',
      'january',
      'year',
      'earlier-year',
    ]);
  });

  it('orders undated documents among themselves by the day they were added', () => {
    const rows = libraryView(
      [
        doc('first-added', { addedOn: '2026-07-11' }),
        doc('last-added', { addedOn: '2026-11-20' }),
      ],
      NEWEST,
    ).rows;
    expect(rows.map((d) => d.id)).toEqual(['last-added', 'first-added']);
  });

  it('sorts A–Z by title when asked', () => {
    const rows = libraryView(
      [
        doc('b', { title: 'bylaws', documentDate: '2004' }),
        doc('a', { title: 'Architectural guidelines' }),
        doc('c', { title: 'Covenants', documentDate: '2026' }),
      ],
      { ...NEWEST, sort: 'az' },
    ).rows;
    expect(rows.map((d) => d.id)).toEqual(['a', 'b', 'c']);
  });
});
