// #746: admin jump search. `runJumpSearch` matches sections by label, every
// content record through Site Search's board option (drafts, unpublished and
// every tier), and Lots by address, at most 8 of each kind. People are not
// searched. Every value is synthetic.
import { env, applyD1Migrations } from 'cloudflare:test';
import { sql } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { runJumpSearch } from '../../src/server/admin/jump';
import { associationDateIso } from '../../src/lib/format';
import { getDb } from '../../src/server/db/client';
import {
  clearSearchTables,
  NOW,
  resetAssociationCalendar,
  seedAnnouncement,
  seedCalendarEntries,
  calendarEntry,
  seedDocument,
  seedElection,
  seedMeeting,
  seedResolution,
} from './search-fixtures';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

async function clearJumpLots() {
  const db = getDb(env);
  await db.run(sql`DELETE FROM people WHERE party_id LIKE 'jump-%'`);
  await db.run(sql`DELETE FROM parties WHERE id LIKE 'jump-%'`);
  await db.run(sql`DELETE FROM lots WHERE id LIKE 'jump-%'`);
}

beforeEach(async () => {
  await clearSearchTables();
  await resetAssociationCalendar();
  await clearJumpLots();
});

async function seedLot(id: string, address: string, status = 'active') {
  await getDb(env).run(sql`
    INSERT INTO lots (id, address, address_normalized, status, vote_weight,
      created_at, updated_at)
    VALUES (${id}, ${address}, ${address.toLowerCase()}, ${status}, 1, ${NOW},
      ${NOW})`);
}

async function seedPerson(id: string, name: string) {
  const db = getDb(env);
  await db.run(sql`
    INSERT INTO parties (id, kind, created_at, updated_at)
    VALUES (${id}, 'person', ${NOW * 1000}, ${NOW * 1000})`);
  await db.run(sql`
    INSERT INTO people (party_id, party_kind, full_name, name_normalized,
      updated_at)
    VALUES (${id}, 'person', ${name}, ${name.toLowerCase()}, ${NOW * 1000})`);
}

const titles = (rows: { title: string }[]) => rows.map((r) => r.title);

describe('runJumpSearch', () => {
  it('searches nothing for a query under two characters', async () => {
    await seedDocument({ id: 'd1', title: 'Pool rules' });
    for (const q of ['', ' ', 'p', null, 42]) {
      const found = await runJumpSearch(env, q);
      expect(found.searched).toBe(false);
      expect(found.sections).toEqual([]);
      expect(found.records).toEqual([]);
      expect(found.lots).toEqual([]);
    }
  });

  it('matches sections by label, each to its panel', async () => {
    const found = await runJumpSearch(env, 'dues');
    expect(found.searched).toBe(true);
    expect(found.sections).toEqual([
      {
        kind: 'section',
        title: 'Dues',
        href: '/admin/dues',
        chips: ['Section'],
      },
      {
        kind: 'section',
        title: 'Dues ledger',
        href: '/admin/dues-ledger',
        chips: ['Section'],
      },
    ]);
    expect(titles((await runJumpSearch(env, 'overview')).sections)).toEqual([
      'Overview',
    ]);
    expect((await runJumpSearch(env, 'overview')).sections[0].href).toBe(
      '/admin',
    );
    expect(titles((await runJumpSearch(env, 'board acc')).sections)).toEqual([
      'Board access',
    ]);
  });

  it('ranks a label that starts with the query ahead of one that only holds it', async () => {
    // Sidebar order alone would put Lot records ahead of Reports.
    expect(titles((await runJumpSearch(env, 're')).sections)).toEqual([
      'Resolutions',
      'Review',
      'Reports',
      'Lot records',
    ]);
  });

  it('finds drafts, unpublished records and every tier, linked to their panels', async () => {
    await seedDocument({
      id: 'doc-b',
      title: 'Lantern budget',
      visibility: 'board',
    });
    await seedAnnouncement({
      id: 'ann-draft',
      title: 'Lantern repair',
      publishOn: null,
    });
    await seedAnnouncement({
      id: 'ann-later',
      title: 'Lantern walk',
      publishOn: '2099-01-01',
      visibility: 'homeowner',
    });
    await seedMeeting({
      id: 'meet-b',
      title: 'Lantern committee',
      visibility: 'board',
    });
    await seedResolution({
      id: 'res-d',
      number: '2026-09',
      title: 'Lantern standards',
      status: 'draft',
      visibility: 'board',
    });
    await seedElection({
      id: 'elec-d',
      title: 'Lantern seat',
      status: 'draft',
    });
    await seedElection({
      id: 'elec-o',
      title: 'Lantern ballot',
      status: 'open',
    });

    const found = await runJumpSearch(env, 'lantern');
    const byHref = Object.fromEntries(found.records.map((r) => [r.href, r]));
    expect(Object.keys(byHref).sort()).toEqual(
      [
        '/admin/announcements?edit=ann-draft',
        '/admin/announcements?edit=ann-later',
        '/admin/documents?edit=doc-b',
        '/admin/elections?edit=elec-d',
        '/admin/elections?edit=elec-o',
        '/admin/meetings?edit=meet-b',
        '/admin/resolutions?edit=res-d',
      ].sort(),
    );
    expect(byHref['/admin/announcements?edit=ann-draft'].chips).toEqual([
      'Announcement',
      'Not published',
    ]);
    expect(byHref['/admin/announcements?edit=ann-later'].chips).toEqual([
      'Announcement',
      'Scheduled',
    ]);
    expect(byHref['/admin/resolutions?edit=res-d']).toMatchObject({
      title: '2026-09 — Lantern standards',
      chips: ['Resolution', 'Draft'],
    });
    expect(byHref['/admin/elections?edit=elec-d'].chips).toEqual([
      'Election',
      'Draft',
    ]);
    expect(byHref['/admin/elections?edit=elec-o'].chips).toEqual([
      'Election',
      'Open',
    ]);
    expect(byHref['/admin/documents?edit=doc-b'].chips).toEqual(['Policy']);
    expect(byHref['/admin/meetings?edit=meet-b'].chips).toEqual(['Meeting']);
  });

  it('calls an announcement published today published, not scheduled', async () => {
    await seedAnnouncement({
      id: 'ann-today',
      title: 'Lantern lighting',
      publishOn: associationDateIso(),
    });
    expect((await runJumpSearch(env, 'lantern')).records).toEqual([
      {
        kind: 'announcement',
        title: 'Lantern lighting',
        href: '/admin/announcements?edit=ann-today',
        chips: ['Announcement'],
      },
    ]);
  });

  it('searches a meeting summary before its minutes are approved', async () => {
    await seedMeeting({
      id: 'meet-s',
      title: 'Spring meeting',
      status: 'draft',
      summary: 'Discussed the gazebo roof.',
    });
    expect(titles((await runJumpSearch(env, 'gazebo')).records)).toEqual([
      'Spring meeting',
    ]);
  });

  it('returns at most 8 of each kind, best match first', async () => {
    for (let i = 0; i < 10; i++) {
      await seedDocument({ id: `doc-${i}`, title: `Mulch notice ${i}` });
      await seedMeeting({ id: `meet-${i}`, title: `Mulch meeting ${i}` });
      await seedLot(`jump-lot-${i}`, `${100 + i} Mulch Way`);
    }
    await seedDocument({
      id: 'doc-exact',
      title: 'Mulch',
      added: '2020-01-01',
    });
    const found = await runJumpSearch(env, 'mulch');
    const kinds = found.records.map((r) => r.kind);
    expect(kinds.filter((k) => k === 'document')).toHaveLength(8);
    expect(kinds.filter((k) => k === 'meeting')).toHaveLength(8);
    expect(found.records[0].title).toBe('Mulch');
    expect(found.lots).toHaveLength(8);
  });

  it('finds Lots by address, never by a person', async () => {
    await seedLot('jump-lot-a', '12 Synthetic Birch Court');
    await seedLot('jump-lot-b', '14 Synthetic Birch Court', 'inactive');
    await seedPerson('jump-person', 'Quillon Testmore');

    const found = await runJumpSearch(env, 'birch');
    expect(found.lots).toEqual([
      {
        kind: 'lot',
        title: '12 Synthetic Birch Court',
        href: '/admin/lot-records?lot=jump-lot-a',
        chips: ['Lot'],
      },
      {
        kind: 'lot',
        title: '14 Synthetic Birch Court',
        href: '/admin/lot-records?lot=jump-lot-b',
        chips: ['Lot', 'Inactive'],
      },
    ]);

    // Every word must be in the address, not any one of them.
    expect(titles((await runJumpSearch(env, '12 birch')).lots)).toEqual([
      '12 Synthetic Birch Court',
    ]);

    const person = await runJumpSearch(env, 'Quillon');
    expect(person.searched).toBe(true);
    expect([...person.sections, ...person.records, ...person.lots]).toEqual([]);
  });

  it('leaves Association Calendar entries out', async () => {
    await seedCalendarEntries([
      calendarEntry('entry-1', 'Lantern festival', '2026-12-20'),
    ]);
    expect((await runJumpSearch(env, 'lantern')).records).toEqual([]);
  });
});
