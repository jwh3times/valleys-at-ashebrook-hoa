import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import DocumentLibrary from './DocumentLibrary';
import {
  LIBRARY_DEFAULT,
  LIBRARY_SEARCH_ID,
  type LibraryDocument,
  type LibraryState,
} from '../../lib/library';

// The library's island with JavaScript on (#733): the same links the server
// renders act in place, and the URL stays what the server would render.

function doc(
  id: string,
  title: string,
  category: string,
  documentDate: string,
): LibraryDocument {
  return {
    id,
    title,
    category,
    visibility: 'public',
    tenantVisible: false,
    description: null,
    documentDate,
    addedOn: '2026-07-11',
    contentType: 'application/pdf',
  };
}

const DOCS = [
  doc('fence', 'Fence request form', 'Forms', '2026-12-01'),
  doc('minutes', 'Board meeting minutes', 'Meetings', '2026-11-11'),
  doc('ccr', 'Declaration of covenants', 'Governing Documents', '2004-03-12'),
];

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
  window.history.replaceState(null, '', '/');
});

function renderLibrary(initial: Partial<LibraryState> = {}) {
  window.history.replaceState(null, '', '/documents');
  return render(
    <DocumentLibrary
      docs={DOCS}
      initial={{ ...LIBRARY_DEFAULT, ...initial }}
      notice={null}
    />,
  );
}

const titles = () =>
  [...document.querySelectorAll('.library__row-title')].map(
    (el) => el.textContent,
  );
const url = () => `${location.pathname}${location.search}${location.hash}`;

/**
 * A filter link in the category column, by its label. The column is a
 * popover that jsdom never shows (a wide screen shows it in place), so the
 * query takes hidden elements too.
 */
function filter(label: string) {
  const nav = screen.getByRole('navigation', { name: 'Filters', hidden: true });
  return within(nav)
    .getAllByRole('link', { hidden: true })
    .find(
      (a) => a.querySelector('.list-page__filter-label')?.textContent === label,
    )!;
}

describe('the library with JavaScript', () => {
  it('filters by category in place, and keeps the URL in step', () => {
    renderLibrary();
    fireEvent.click(filter('Forms'));
    expect(titles()).toEqual(['Fence request form']);
    expect(url()).toBe('/documents?category=Forms');
    expect(filter('Forms').getAttribute('aria-current')).toBe('page');
    expect(
      screen.getByRole('link', { name: 'Remove filter: Forms' }),
    ).toBeTruthy();
  });

  it('lifts the filter from its chip', () => {
    renderLibrary({ category: 'Forms' });
    fireEvent.click(screen.getByRole('link', { name: 'Remove filter: Forms' }));
    expect(titles()).toHaveLength(3);
    expect(url()).toBe('/documents');
  });

  it('sorts A–Z in place', () => {
    renderLibrary();
    const sort = screen.getByRole('navigation', { name: 'Sort' });
    fireEvent.click(within(sort).getByRole('link', { name: 'A–Z' }));
    expect(titles()).toEqual([
      'Board meeting minutes',
      'Declaration of covenants',
      'Fence request form',
    ]);
    expect(url()).toBe('/documents?sort=az');
  });

  it('filters as the band’s search box is typed in, and the form no longer reloads', () => {
    const form = document.createElement('form');
    const input = document.createElement('input');
    input.id = LIBRARY_SEARCH_ID;
    form.appendChild(input);
    document.body.appendChild(form);
    renderLibrary();

    fireEvent.input(input, { target: { value: 'minutes' } });
    expect(titles()).toEqual(['Board meeting minutes']);
    expect(url()).toBe('/documents?q=minutes');

    const submit = new Event('submit', { cancelable: true });
    form.dispatchEvent(submit);
    expect(submit.defaultPrevented).toBe(true);
  });

  it('empties the search box when Clear filters lifts the word box', () => {
    const input = document.createElement('input');
    input.id = LIBRARY_SEARCH_ID;
    input.value = 'zzz';
    document.body.appendChild(input);
    renderLibrary({ q: 'zzz' });
    expect(titles()).toEqual([]);
    fireEvent.click(screen.getByRole('link', { name: 'Clear filters' }));
    expect(titles()).toHaveLength(3);
    expect(input.value).toBe('');
    expect(url()).toBe('/documents');
  });

  it('previews a row in place, and the URL lands on it', () => {
    renderLibrary();
    const row = screen.getByRole('link', { name: /Board meeting minutes/ });
    fireEvent.click(row);
    expect(row.getAttribute('aria-current')).toBe('true');
    expect(url()).toBe('/documents?doc=minutes#row-minutes');
    const pane = screen.getByRole('complementary', {
      name: 'Document preview',
    });
    expect(
      within(pane).getByRole('heading', { name: 'Board meeting minutes' }),
    ).toBeTruthy();
  });

  it('opens the preview full screen on a phone, and Back to the list closes it', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    renderLibrary();
    fireEvent.click(screen.getByRole('link', { name: /Fence request form/ }));
    const dialog = document.querySelector('dialog.library__dialog')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(
      within(dialog as HTMLElement).getByRole('heading', {
        name: 'Fence request form',
      }),
    ).toBeTruthy();

    fireEvent.click(
      within(dialog as HTMLElement).getByRole('link', {
        name: 'Back to the list',
      }),
    );
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(url()).toBe('/documents');
    expect(dialog.querySelector('h2')).toBeNull();
  });

  it('opens a linked preview full screen on a phone', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    renderLibrary({ doc: 'fence' });
    const dialog = document.querySelector('dialog.library__dialog')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(document.querySelector('.library__inline')).toBeNull();
  });

  it('leaves a linked preview under its row on a wide screen', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    renderLibrary({ doc: 'fence' });
    const dialog = document.querySelector('dialog.library__dialog')!;
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(document.querySelector('.library__inline')?.textContent).toContain(
      'Fence request form',
    );
  });

  it('leaves a modified click to the browser', () => {
    renderLibrary();
    fireEvent.click(filter('Forms'), { ctrlKey: true });
    expect(titles()).toHaveLength(3);
    expect(url()).toBe('/documents');
  });
});
