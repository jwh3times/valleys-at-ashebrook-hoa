import { env, applyD1Migrations } from 'cloudflare:test';
import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/server/authz/context', async (importActual) => ({
  ...(await importActual<typeof import('../../src/server/authz/context')>()),
  getAuthContext: async () => callerContext('b', 'board', []),
}));

import * as meetingsRoute from '../../src/pages/api/admin/meetings';
import * as electionsRoute from '../../src/pages/api/admin/elections';
import type { ElectionDetail, MeetingDetail } from '../../src/lib/types';
import {
  fetchElectionsFor,
  fetchMeetingRecordFor,
} from '../../src/server/content/reads';
import { callerContext } from './caller-context';
import { req, seedElection, seedMeeting } from './fixtures';

// #739 (spec #715): the board links a meeting or an election to the
// Association Calendar entry it is, through the forms' "Calendar entry"
// picker, and can clear the link again. The link is Google's entry id, which
// nothing here can check against Google, so the routes check only its shape.

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

const MEETINGS = 'http://localhost/api/admin/meetings';
const ELECTIONS = 'http://localhost/api/admin/elections';
const INSTANCE = 'board123abc_20261215T230000Z';

async function createMeeting(extra: Record<string, unknown>) {
  const res = await meetingsRoute.POST(
    req(MEETINGS, 'POST', {
      body: 'board',
      kind: 'regular',
      date: '2026-12-15',
      title: 'December meeting',
      ...extra,
    }),
  );
  return res;
}

async function meeting(id: string): Promise<MeetingDetail> {
  const res = await meetingsRoute.GET(req(`${MEETINGS}?id=${id}`, 'GET'));
  return res.json();
}

async function createElection(extra: Record<string, unknown>) {
  return electionsRoute.POST(
    req(ELECTIONS, 'POST', {
      title: 'Board election',
      seats: 2,
      electionDate: '2026-12-15',
      ...extra,
    }),
  );
}

async function election(id: string): Promise<ElectionDetail> {
  const res = await electionsRoute.GET(req(ELECTIONS, 'GET'));
  const all = (await res.json()) as ElectionDetail[];
  return all.find((e) => e.id === id)!;
}

describe('a meeting’s Calendar Entry link', () => {
  it('is stored on create, changed and cleared on edit, and read back by the board', async () => {
    const created = await createMeeting({ calendarEntryId: INSTANCE });
    expect(created.status).toBe(201);
    const { id } = (await created.json()) as { id: string };
    expect((await meeting(id)).calendarEntryId).toBe(INSTANCE);

    const changed = await meetingsRoute.PATCH(
      req(MEETINGS, 'PATCH', { id, calendarEntryId: 'other-entry' }),
    );
    expect(changed.status).toBe(204);
    expect((await meeting(id)).calendarEntryId).toBe('other-entry');

    const cleared = await meetingsRoute.PATCH(
      req(MEETINGS, 'PATCH', { id, calendarEntryId: null }),
    );
    expect(cleared.status).toBe(204);
    expect((await meeting(id)).calendarEntryId).toBeNull();
  });

  it('is left alone by an edit that does not name it', async () => {
    const { id } = (await (
      await createMeeting({ calendarEntryId: INSTANCE })
    ).json()) as { id: string };

    await meetingsRoute.PATCH(req(MEETINGS, 'PATCH', { id, title: 'Renamed' }));

    expect((await meeting(id)).calendarEntryId).toBe(INSTANCE);
  });

  it('is none when the meeting is created without one, or with a blank one', async () => {
    const without = (await (await createMeeting({})).json()) as { id: string };
    const blank = (await (
      await createMeeting({ calendarEntryId: '  ' })
    ).json()) as { id: string };

    expect((await meeting(without.id)).calendarEntryId).toBeNull();
    expect((await meeting(blank.id)).calendarEntryId).toBeNull();
  });

  it('refuses an id longer than any Google entry id', async () => {
    const res = await createMeeting({ calendarEntryId: 'a'.repeat(1025) });
    expect(res.status).toBe(400);
  });
});

describe('an election’s Calendar Entry link', () => {
  it('is stored on create, and cleared on edit', async () => {
    const created = await createElection({ calendarEntryId: INSTANCE });
    expect(created.status).toBe(201);
    const { id } = (await created.json()) as { id: string };
    expect((await election(id)).calendarEntryId).toBe(INSTANCE);

    const cleared = await electionsRoute.PATCH(
      req(ELECTIONS, 'PATCH', { id, calendarEntryId: null }),
    );
    expect(cleared.status).toBe(204);
    expect((await election(id)).calendarEntryId).toBeNull();
  });

  it('is set on edit', async () => {
    const { id } = (await (await createElection({})).json()) as { id: string };

    const set = await electionsRoute.PATCH(
      req(ELECTIONS, 'PATCH', { id, calendarEntryId: INSTANCE }),
    );

    expect(set.status).toBe(204);
    expect((await election(id)).calendarEntryId).toBe(INSTANCE);
  });

  it('is left alone by an edit that does not name it', async () => {
    const { id } = (await (
      await createElection({ calendarEntryId: INSTANCE })
    ).json()) as { id: string };

    await electionsRoute.PATCH(req(ELECTIONS, 'PATCH', { id, seats: 3 }));

    expect((await election(id)).calendarEntryId).toBe(INSTANCE);
  });

  it('refuses an id longer than any Google entry id', async () => {
    const res = await createElection({ calendarEntryId: 'a'.repeat(1025) });
    expect(res.status).toBe(400);
  });
});

describe('the link on the public reads', () => {
  it('is never given to a meeting’s or an election’s public reader, the board included', async () => {
    await seedMeeting('m-public-linked', {
      status: 'approved',
      visibility: 'public',
      calendarEntryId: INSTANCE,
    });
    await seedElection('e-public-linked', {
      status: 'closed',
      visibility: 'public',
      calendarEntryId: INSTANCE,
    });

    for (const reader of ['visitor', 'board'] as const) {
      const record = await fetchMeetingRecordFor(
        env,
        reader,
        'm-public-linked',
      );
      expect(record?.calendarEntryId).toBeNull();
      const shown = (await fetchElectionsFor(env, reader)).find(
        (e) => e.id === 'e-public-linked',
      );
      expect(shown?.calendarEntryId).toBeNull();
    }
  });
});
