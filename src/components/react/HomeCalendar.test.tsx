import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import HomeCalendar from './HomeCalendar';
import type { GridItem } from '../../lib/calendar';

// #737: home's month calendar. The server renders the month and day the URL
// names, every control a `/?month=…&day=…#cal` link; once hydrated, the
// island pages and picks days from its props, with the URL kept in step.

const MONTHS = ['2026-12', '2027-01', '2027-02'];
const TODAY = '2026-12-08';

const ITEMS: GridItem[] = [
  {
    key: 'meeting:m-1',
    title: 'Board meeting',
    day: '2026-12-15',
    lastDay: '2026-12-15',
    time: '7:00 PM',
    place: 'Clubhouse',
    href: '/meetings/m-1',
  },
  {
    key: 'association:pool',
    title: 'Pool opening',
    day: '2027-01-09',
    lastDay: '2027-01-09',
    time: 'All day',
    place: null,
    href: '/calendar?month=2027-01&day=2027-01-09#entry-pool',
  },
];

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

const month = () => screen.getByRole('heading', { level: 3 }).textContent;
const grid = () => screen.getByRole('table');
/** The day link whose visible number is `n`. */
const day = (n: number) =>
  within(grid())
    .getAllByRole('link')
    .find((a) => a.textContent === String(n))!;
const chosen = () =>
  within(grid())
    .getAllByRole('link')
    .filter((a) => a.getAttribute('aria-current') === 'true')
    .map((a) => a.textContent);

function renderAt(initialMonth = '2026-12', initialDay: string | null = TODAY) {
  return render(
    <HomeCalendar
      months={MONTHS}
      today={TODAY}
      items={ITEMS}
      initialMonth={initialMonth}
      initialDay={initialDay}
    />,
  );
}

describe('the home month calendar', () => {
  it('draws the month the server chose, each day a link, the chosen one marked', () => {
    renderAt('2026-12', '2026-12-15');
    expect(month()).toBe('December 2026');
    expect(day(15)).toHaveAttribute(
      'href',
      '/?month=2026-12&day=2026-12-15#cal',
    );
    expect(day(15)).toHaveAccessibleName('December 15, Board meeting');
    expect(day(8)).toHaveAccessibleName('December 8, today');
    expect(chosen()).toEqual(['15']);
    expect(
      screen.getByRole('link', { name: 'Details: Board meeting' }),
    ).toHaveAttribute('href', '/meetings/m-1');
    expect(screen.getByText('7:00 PM · Clubhouse')).toBeInTheDocument();
  });

  it('says so when the chosen day has nothing on it', () => {
    renderAt();
    expect(screen.getByText(/Nothing scheduled that day/)).toBeInTheDocument();
  });

  it('pages from its props without a fetch, choosing the month’s first busy day, and keeps the URL in step', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    renderAt();
    const next = screen.getByRole('link', { name: 'Next month' });
    expect(next).toHaveAttribute('href', '/?month=2027-01#cal');

    fireEvent.click(next);

    expect(month()).toBe('January 2027');
    expect(chosen()).toEqual(['9']);
    expect(
      screen.getByRole('link', { name: 'Details: Pool opening' }),
    ).toHaveAttribute(
      'href',
      '/calendar?month=2027-01&day=2027-01-09#entry-pool',
    );
    expect(window.location.pathname + window.location.search).toBe(
      '/?month=2027-01',
    );
    expect(window.location.hash).toBe('#cal');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('comes back to today in the current month', () => {
    renderAt('2027-01', '2027-01-09');
    fireEvent.click(screen.getByRole('link', { name: 'Previous month' }));
    expect(month()).toBe('December 2026');
    expect(chosen()).toEqual(['8']);
  });

  it('stops at either end of the range', () => {
    renderAt();
    expect(
      screen.queryByRole('link', { name: 'Previous month' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Next month' }));
    fireEvent.click(screen.getByRole('link', { name: 'Next month' }));
    expect(month()).toBe('February 2027');
    expect(
      screen.queryByRole('link', { name: 'Next month' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Previous month' })).toHaveFocus();
  });

  it('picks a day in place, with the URL following', () => {
    renderAt();
    fireEvent.click(day(15));
    expect(chosen()).toEqual(['15']);
    expect(
      screen.getByRole('link', { name: 'Details: Board meeting' }),
    ).toBeInTheDocument();
    expect(window.location.search).toBe('?month=2026-12&day=2026-12-15');
    expect(window.location.hash).toBe('#cal');
  });

  it('leaves a modified click to the browser', () => {
    renderAt();
    fireEvent.click(day(15), { ctrlKey: true });
    expect(chosen()).toEqual(['8']);
    expect(window.location.search).toBe('');
  });

  it('keeps the announcement tab the page shows, in its links and in the URL', () => {
    window.history.replaceState(null, '', '/?category=meetings#news');
    render(
      <HomeCalendar
        months={MONTHS}
        today={TODAY}
        items={ITEMS}
        initialMonth="2026-12"
        initialDay={TODAY}
        category="meetings"
      />,
    );
    expect(screen.getByRole('link', { name: 'Next month' })).toHaveAttribute(
      'href',
      '/?category=meetings&month=2027-01#cal',
    );
    expect(day(15)).toHaveAttribute(
      'href',
      '/?category=meetings&month=2026-12&day=2026-12-15#cal',
    );

    fireEvent.click(screen.getByRole('link', { name: 'Next month' }));
    expect(window.location.search).toBe('?category=meetings&month=2027-01');
  });

  it('follows a tab chosen in place since the page loaded', () => {
    renderAt();
    // The announcement island has since swapped to Forms.
    window.history.replaceState(null, '', '/?category=forms#news');
    fireEvent.click(day(15));
    expect(window.location.search).toBe(
      '?category=forms&month=2026-12&day=2026-12-15',
    );
  });

  it('pages with the tab chosen in place since the page loaded', () => {
    render(
      <HomeCalendar
        months={MONTHS}
        today={TODAY}
        items={ITEMS}
        initialMonth="2026-12"
        initialDay={TODAY}
        category="meetings"
      />,
    );
    window.history.replaceState(null, '', '/?category=forms#news');
    fireEvent.click(screen.getByRole('link', { name: 'Next month' }));
    expect(window.location.search).toBe('?category=forms&month=2027-01');

    window.history.replaceState(null, '', '/#news');
    fireEvent.click(screen.getByRole('link', { name: 'Next month' }));
    expect(window.location.search).toBe('?month=2027-02');
  });

  it('drops the tab the server rendered once All is chosen in place', () => {
    render(
      <HomeCalendar
        months={MONTHS}
        today={TODAY}
        items={ITEMS}
        initialMonth="2026-12"
        initialDay={TODAY}
        category="meetings"
      />,
    );
    window.history.replaceState(null, '', '/#news');
    fireEvent.click(day(15));
    expect(window.location.search).toBe('?month=2026-12&day=2026-12-15');
  });
});
