import { env } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/server/authz/context', async (importActual) => ({
  ...(await importActual<typeof import('../../src/server/authz/context')>()),
  getAuthContext: async () => callerContext('b', 'board', []),
}));

import { GET } from '../../src/pages/api/admin/calendar-entries';
import type { CalendarEntry } from '../../src/lib/calendar';
import { callerContext } from './caller-context';

// #739 (spec #715): the admin meeting and election forms' "Calendar entry"
// picker lists the cached Association Calendar entries on the record's date.
// It reads the cached copy only, never Google, through this board-gated GET;
// the gate itself is covered with every other admin route by
// admin-routes-all-gated and the permission matrix.

const mutableEnv = env as unknown as Record<string, unknown>;

beforeEach(async () => {
  await env.KV.delete('calendar:entries');
  await env.KV.delete('calendar:checked-at');
  mutableEnv.PUBLIC_GOOGLE_CALENDAR_ID = 'association-calendar@example.test';
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function seedCache(entries: CalendarEntry[]) {
  await env.KV.put('calendar:entries', JSON.stringify({ entries }));
  await env.KV.put('calendar:checked-at', new Date().toISOString());
}

function entry(overrides: Partial<CalendarEntry>): CalendarEntry {
  return {
    id: 'e',
    title: 'Entry',
    start: '2026-12-15T23:00:00Z',
    end: '2026-12-16T00:30:00Z',
    allDay: false,
    location: null,
    description: null,
    meetLink: null,
    ...overrides,
  };
}

async function picker(date: string | null) {
  const url = new URL('http://localhost/api/admin/calendar-entries');
  if (date !== null) url.searchParams.set('date', date);
  return GET({ request: new Request(url) } as never);
}

describe('GET /api/admin/calendar-entries', () => {
  it('lists the cached entries on the day asked for, all-day first, with their times and places', async () => {
    await seedCache([
      // 6:00 PM to 7:30 PM Eastern on December 15.
      entry({
        id: 'board_20261215T230000Z',
        title: 'Board meeting',
        location: 'Clubhouse',
      }),
      entry({
        id: 'fair',
        title: 'Craft fair',
        start: '2026-12-14',
        end: '2026-12-16',
        allDay: true,
      }),
      // December 16 in Raleigh, though still December 15 in some zones.
      entry({
        id: 'late',
        title: 'Next day',
        start: '2026-12-16T15:00:00Z',
        end: '2026-12-16T16:00:00Z',
      }),
    ]);

    const res = await picker('2026-12-15');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      configured: true,
      entries: [
        {
          id: 'fair',
          title: 'Craft fair',
          time: 'All day, through December 15',
          place: null,
        },
        {
          id: 'board_20261215T230000Z',
          title: 'Board meeting',
          time: '6:00 PM – 7:30 PM',
          place: 'Clubhouse',
        },
      ],
    });
  });

  it('lists nothing, and never asks Google, when there is no copy', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const res = await picker('2026-12-15');

    expect(await res.json()).toEqual({ configured: true, entries: [] });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('says no Association Calendar is configured when there is none', async () => {
    mutableEnv.PUBLIC_GOOGLE_CALENDAR_ID = '';
    await seedCache([entry({ id: 'stale' })]);

    const res = await picker('2026-12-15');

    expect(await res.json()).toEqual({ configured: false, entries: [] });
  });

  it.each([null, '', '2026-12', '2026-13-40', 'December 15'])(
    'refuses a date of %j',
    async (date) => {
      const res = await picker(date);
      expect(res.status).toBe(400);
    },
  );
});
