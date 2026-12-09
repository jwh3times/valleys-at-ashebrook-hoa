import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import AnnouncementPreview, {
  type PreviewAnnouncement,
} from './AnnouncementPreview';

function post(
  id: string,
  category: PreviewAnnouncement['category'],
  title: string,
): PreviewAnnouncement {
  return {
    id,
    title,
    body: `${title}, in full.`,
    publishOn: '2026-11-20',
    pinned: false,
    visibility: 'public',
    category,
  };
}

const minutes = post('minutes', 'meetings', 'November board minutes');
const fence = post('fence', 'forms', 'New fence form');
const cleanup = post('cleanup', 'community', 'Fall cleanup');

const LISTS = {
  all: [fence, minutes, cleanup],
  meetings: [minutes],
  forms: [fence],
  community: [cleanup],
};

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

function tabs() {
  const group = screen.getByRole('navigation', {
    name: 'Announcement categories',
  });
  return within(group).getAllByRole('link');
}

const current = () =>
  tabs()
    .filter((a) => a.getAttribute('aria-current') === 'page')
    .map((a) => a.textContent);

const titles = () =>
  within(screen.getByRole('list', { name: 'Latest announcements' }))
    .getAllByRole('link')
    .map((a) => a.querySelector('.home-announcement__title')?.textContent);

describe('the home announcements preview', () => {
  it('offers a link per category it holds, in tab order, the current one marked', () => {
    render(<AnnouncementPreview lists={LISTS} initial="forms" />);
    expect(tabs().map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['All', '/#news'],
      ['Meetings', '/?category=meetings#news'],
      ['Forms', '/?category=forms#news'],
      ['Community', '/?category=community#news'],
    ]);
    expect(current()).toEqual(['Forms']);
    expect(titles()).toEqual(['New fence form']);
    expect(screen.getByRole('link', { name: 'See all' })).toHaveAttribute(
      'href',
      '/announcements?category=forms',
    );
  });

  it('swaps to a category from its props, without a fetch, and keeps the URL in step', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<AnnouncementPreview lists={LISTS} initial="all" />);
    expect(titles()).toEqual([
      'New fence form',
      'November board minutes',
      'Fall cleanup',
    ]);

    fireEvent.click(screen.getByRole('link', { name: 'Meetings' }));

    expect(titles()).toEqual(['November board minutes']);
    expect(current()).toEqual(['Meetings']);
    expect(window.location.pathname + window.location.search).toBe(
      '/?category=meetings',
    );
    expect(screen.getByRole('link', { name: 'See all' })).toHaveAttribute(
      'href',
      '/announcements?category=meetings',
    );
    expect(fetchSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('link', { name: 'All' }));
    expect(titles()).toHaveLength(3);
    expect(window.location.search).toBe('');
    expect(screen.getByRole('link', { name: 'See all' })).toHaveAttribute(
      'href',
      '/announcements',
    );
  });

  it.each([
    ['Ctrl', { ctrlKey: true }],
    ['Cmd', { metaKey: true }],
    ['Shift', { shiftKey: true }],
    ['Alt', { altKey: true }],
    ['a middle button', { button: 1 }],
  ])(
    'leaves a click with %s, which opens a new tab or window, to the browser',
    (_name, init) => {
      render(<AnnouncementPreview lists={LISTS} initial="all" />);
      const link = screen.getByRole('link', { name: 'Forms' });
      const event = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        ...init,
      });
      link.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
      expect(current()).toEqual(['All']);
    },
  );

  it('keeps the month and day the calendar shows, in its links and in the URL (#737)', () => {
    window.history.replaceState(null, '', '/?month=2027-01&day=2027-01-09#cal');
    render(
      <AnnouncementPreview
        lists={LISTS}
        initial="all"
        calendar={{ month: '2027-01', day: '2027-01-09' }}
      />,
    );
    expect(tabs().map((a) => a.getAttribute('href'))).toEqual([
      '/?month=2027-01&day=2027-01-09#news',
      '/?category=meetings&month=2027-01&day=2027-01-09#news',
      '/?category=forms&month=2027-01&day=2027-01-09#news',
      '/?category=community&month=2027-01&day=2027-01-09#news',
    ]);

    // The calendar island has since paged to February.
    window.history.replaceState(null, '', '/?month=2027-02#cal');
    fireEvent.click(screen.getByRole('link', { name: 'Forms' }));
    expect(window.location.search).toBe('?category=forms&month=2027-02');
    expect(window.location.hash).toBe('#news');
  });

  it('says so, with no tabs, when the caller can read nothing', () => {
    render(<AnnouncementPreview lists={{}} initial="all" />);
    expect(
      screen.queryByRole('navigation', { name: 'Announcement categories' }),
    ).toBeNull();
    expect(screen.getByText(/No announcements yet/)).toBeInTheDocument();
  });
});
