import { describe, expect, it } from 'vitest';
import {
  chosenDay,
  daysAwayLabel,
  itemHref,
  nextCalendarItem,
  type CommunityCalendarItem,
} from '../../src/lib/calendar';

// #737: the Community Calendar helpers home shares with `/calendar`: the hero
// chip's next item, how far away a day is, and where an item leads.

function meeting(
  id: string,
  day: string,
  extra: Partial<
    Extract<CommunityCalendarItem, { kind: 'meeting' | 'election' }>
  > = {},
): CommunityCalendarItem {
  return {
    kind: 'meeting',
    id,
    title: `Meeting ${id}`,
    day,
    lastDay: day,
    time: '7:00 PM',
    place: null,
    entry: null,
    hasAgenda: false,
    href: `/meetings/${id}`,
    ...extra,
  };
}

function election(id: string, day: string): CommunityCalendarItem {
  return {
    kind: 'election',
    id,
    title: `Election ${id}`,
    day,
    lastDay: day,
    time: null,
    place: null,
    entry: null,
    hasAgenda: false,
    href: null,
  };
}

/** A timed Association Calendar entry from `start` to `end` (UTC instants). */
function timed(id: string, start: string, end: string): CommunityCalendarItem {
  // Eastern day of a 2026-12 instant: UTC-5.
  const day = new Date(Date.parse(start) - 5 * 3600_000)
    .toISOString()
    .slice(0, 10);
  return {
    kind: 'association',
    id,
    title: `Entry ${id}`,
    day,
    lastDay: day,
    entry: {
      id,
      title: `Entry ${id}`,
      start,
      end,
      allDay: false,
      location: null,
      description: null,
      meetLink: null,
    },
  };
}

/**
 * An all-day Association Calendar entry covering `day` through `lastDay`.
 * Its `end` is exclusive, the day after, as Google sends it.
 */
function allDay(id: string, day: string, lastDay = day): CommunityCalendarItem {
  const end = new Date(`${lastDay}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  return {
    kind: 'association',
    id,
    title: `Entry ${id}`,
    day,
    lastDay,
    entry: {
      id,
      title: `Entry ${id}`,
      start: day,
      end: end.toISOString().slice(0, 10),
      allDay: true,
      location: null,
      description: null,
      meetLink: null,
    },
  };
}

// 10:00 AM Eastern on Tuesday, December 8, 2026.
const NOW = new Date('2026-12-08T15:00:00Z');

describe('nextCalendarItem', () => {
  it('names the first item from today on', () => {
    const items = [meeting('a', '2026-12-08'), meeting('b', '2026-12-09')];
    expect(nextCalendarItem(items, NOW)?.id).toBe('a');
  });

  it('keeps today’s all-day entry through the evening, past midnight UTC', () => {
    // 8:00 PM Eastern on December 8: the exclusive end, December 9, read as
    // a UTC instant, has already passed.
    const evening = new Date('2026-12-09T01:00:00Z');
    expect(nextCalendarItem([allDay('fair', '2026-12-08')], evening)?.id).toBe(
      'fair',
    );
  });

  it('skips an entry that already ended today', () => {
    const items = [
      timed('over', '2026-12-08T13:00:00Z', '2026-12-08T14:00:00Z'),
      timed('later', '2026-12-08T22:00:00Z', '2026-12-08T23:00:00Z'),
    ];
    expect(nextCalendarItem(items, NOW)?.id).toBe('later');
  });

  it('keeps an entry under way', () => {
    const items = [
      timed('now', '2026-12-08T14:30:00Z', '2026-12-08T16:00:00Z'),
    ];
    expect(nextCalendarItem(items, NOW)?.id).toBe('now');
  });

  it('skips something that began before today, even while it runs on', () => {
    const items = [
      allDay('season', '2026-12-01', '2026-12-20'),
      meeting('next', '2026-12-15'),
    ];
    expect(nextCalendarItem(items, NOW)?.id).toBe('next');
  });

  it('looks thirty days ahead and no further', () => {
    expect(nextCalendarItem([meeting('in', '2027-01-07')], NOW)?.id).toBe('in');
    expect(nextCalendarItem([meeting('out', '2027-01-08')], NOW)).toBeNull();
  });

  it('is null with nothing ahead', () => {
    expect(nextCalendarItem([meeting('past', '2026-12-07')], NOW)).toBeNull();
    expect(nextCalendarItem([], NOW)).toBeNull();
  });
});

describe('daysAwayLabel', () => {
  it.each([
    ['2026-12-08', 'today'],
    ['2026-12-09', 'tomorrow'],
    ['2026-12-18', 'in 10 days'],
    // Across a month and a year.
    ['2027-01-07', 'in 30 days'],
  ])('reads %s as %s from December 8', (day, label) => {
    expect(daysAwayLabel(day, '2026-12-08')).toBe(label);
  });
});

describe('itemHref', () => {
  const today = '2026-12-08';

  it('sends a meeting to its own page', () => {
    expect(itemHref(meeting('m-1', '2026-12-15'), today)).toBe('/meetings/m-1');
  });

  it('sends an unlinked election to its day on the calendar', () => {
    expect(itemHref(election('e-1', '2027-01-12'), today)).toBe(
      '/calendar?month=2027-01&day=2027-01-12#cal',
    );
  });

  it('sends an Association Calendar entry to its anchor on the calendar', () => {
    expect(itemHref(allDay('pool', '2027-01-12'), today)).toBe(
      '/calendar?month=2027-01&day=2027-01-12#entry-pool',
    );
  });

  it('lands an entry already running on today, where it is still upcoming', () => {
    expect(itemHref(allDay('season', '2026-11-20', '2026-12-20'), today)).toBe(
      '/calendar?month=2026-12&day=2026-12-08#entry-season',
    );
  });

  it('lands an entry ending today on today, in the Upcoming list', () => {
    expect(itemHref(allDay('x', '2026-12-05', '2026-12-08'), today)).toBe(
      '/calendar?month=2026-12&day=2026-12-08#entry-x',
    );
  });

  it('lands an entry over earlier this month on its own day', () => {
    expect(itemHref(allDay('fair', '2026-12-02', '2026-12-03'), today)).toBe(
      '/calendar?month=2026-12&day=2026-12-02#entry-fair',
    );
  });

  it('lands an entry over that began last month on the month’s first day', () => {
    expect(itemHref(allDay('drive', '2026-11-28', '2026-12-02'), today)).toBe(
      '/calendar?month=2026-12&day=2026-12-01#entry-drive',
    );
  });
});

describe('chosenDay', () => {
  const today = '2026-12-08';
  const busy = [
    { title: 'Pool opening', day: '2027-01-09', lastDay: '2027-01-09' },
  ];

  it('takes the day asked for in the month shown', () => {
    expect(chosenDay('2026-12', '2026-12-20', today, [])).toBe('2026-12-20');
  });

  it('takes today, not a day asked for in another month', () => {
    expect(chosenDay('2026-12', '2027-01-05', today, [])).toBe(today);
    expect(chosenDay('2026-12', '2026-11-30', today, [])).toBe(today);
  });

  it('takes the month’s first busy day away from today’s month, or none', () => {
    expect(chosenDay('2027-01', null, today, busy)).toBe('2027-01-09');
    expect(chosenDay('2027-02', null, today, busy)).toBeNull();
  });
});
