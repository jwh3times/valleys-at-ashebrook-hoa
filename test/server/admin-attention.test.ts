import { env, applyD1Migrations } from 'cloudflare:test';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  readAttention,
  readAttentionBadges,
  readComingUp,
} from '../../src/server/admin/attention';
import { seedElection, seedMeeting } from './fixtures';
import { resetTenancyWorld } from './tenancy-fixtures';
import { configurePayments, unconfigurePayments } from './payments-fixtures';
import {
  seedDocument,
  seedPaymentException,
  seedReviewFlag,
  seedTenancyRequest,
  setDueDate,
} from './attention-fixtures';

// The attention module (#745, spec #715): the counts behind the Overview's
// tiles and the sidebar's badges.

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

beforeEach(async () => {
  await resetTenancyWorld();
});

const HASH_A = 'a'.repeat(64);
const HASH_B = 'b'.repeat(64);
const HASH_C = 'c'.repeat(64);
const HASH_D = 'd'.repeat(64);

// Coming up reads against a fixed Association Day so the window is exact.
const TODAY = '2026-12-13';

describe('readComingUp', () => {
  it('lists meetings at every tier from today to 60 days out, soonest first, with their agenda state', async () => {
    await seedMeeting('yesterday', { date: '2026-12-12', title: 'Too late' });
    await seedMeeting('far', { date: '2027-02-12', title: 'Day 61' });
    await seedMeeting('board', {
      date: '2027-02-11',
      title: 'Board meeting',
      visibility: 'board',
    });
    await seedMeeting('annual', {
      date: '2026-12-13',
      title: 'Annual meeting',
      visibility: 'public',
      agenda: 'Call to order\nElect directors',
    });
    await seedMeeting('homeowners', {
      date: '2027-01-05',
      title: 'Budget hearing',
      visibility: 'homeowner',
      agenda: '   ',
    });

    const items = await readComingUp(env, TODAY);

    expect(items).toEqual([
      {
        date: '2026-12-13',
        title: 'Annual meeting',
        meta: 'Agenda posted',
        href: '/admin/meetings',
      },
      {
        date: '2027-01-05',
        title: 'Budget hearing',
        meta: 'Agenda not posted yet',
        href: '/admin/meetings',
      },
      {
        date: '2027-02-11',
        title: 'Board meeting',
        meta: 'Agenda not posted yet',
        href: '/admin/meetings',
      },
    ]);
  });
});

describe('readComingUp on a busy day', () => {
  it('lists two meetings on one day by their start time', async () => {
    await seedMeeting('evening', {
      date: '2026-12-20',
      startTime: '19:00',
      title: 'Evening meeting',
    });
    await seedMeeting('morning', {
      date: '2026-12-20',
      startTime: '09:00',
      title: 'Morning meeting',
    });

    const items = await readComingUp(env, TODAY);

    expect(items.map((i) => i.title)).toEqual([
      'Morning meeting',
      'Evening meeting',
    ]);
  });
});

describe('readComingUp with elections', () => {
  it('places election dates among the meetings and leaves out a voided election', async () => {
    await seedMeeting('m1', { date: '2026-12-20', title: 'Board meeting' });
    await seedElection('e1', {
      electionDate: '2027-01-10',
      title: 'Board election',
      status: 'draft',
      visibility: 'board',
    });
    await seedElection('e0', {
      electionDate: '2026-12-15',
      title: 'Special election',
      status: 'open',
    });
    await seedElection('void', {
      electionDate: '2026-12-18',
      title: 'Cancelled election',
      status: 'void',
    });
    await seedElection('past', {
      electionDate: '2026-12-12',
      title: 'Last election',
    });
    await seedElection('first', {
      electionDate: '2026-12-13',
      title: 'Election today',
    });
    await seedElection('last', {
      electionDate: '2027-02-11',
      title: 'Election on day 60',
    });
    await seedElection('beyond', {
      electionDate: '2027-02-12',
      title: 'Election on day 61',
    });

    const items = await readComingUp(env, TODAY);

    expect(items.map((i) => [i.date, i.title, i.meta, i.href])).toEqual([
      ['2026-12-13', 'Election today', 'Election', '/admin/elections'],
      ['2026-12-15', 'Special election', 'Election', '/admin/elections'],
      [
        '2026-12-20',
        'Board meeting',
        'Agenda not posted yet',
        '/admin/meetings',
      ],
      ['2027-01-10', 'Board election', 'Election', '/admin/elections'],
      ['2027-02-11', 'Election on day 60', 'Election', '/admin/elections'],
    ]);
  });

  it('lists only the five soonest items, meetings and elections together', async () => {
    for (const day of [14, 16, 18, 20])
      await seedMeeting(`m${day}`, {
        date: `2026-12-${day}`,
        title: `Meeting on the ${day}th`,
      });
    for (const day of [15, 17, 19])
      await seedElection(`e${day}`, {
        electionDate: `2026-12-${day}`,
        title: `Election on the ${day}th`,
      });

    const items = await readComingUp(env, TODAY);

    expect(items.map((i) => i.date)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
    ]);
  });
});

describe('readComingUp with the dues due date', () => {
  it.each([
    ['Due January 31 each year', '2027-01-31'],
    ['Due Jan 31st', '2027-01-31'],
    ['due december 13', '2026-12-13'],
  ])('lists "%s" on its next occurrence, %s', async (dueDate, date) => {
    await setDueDate(dueDate);

    const items = await readComingUp(env, TODAY);

    expect(items).toEqual([
      { date, title: 'Dues due', meta: dueDate, href: '/admin/dues' },
    ]);
  });

  it.each([
    ['names a date more than 60 days out', 'Due March 15'],
    ['names a date already past this year', 'Due December 1'],
    ['names two dates', 'Due January 31; late after February 15'],
    ['names no date', 'Due once a year'],
    ['is empty', ''],
  ])('lists no dues date when the text %s', async (_why, dueDate) => {
    await setDueDate(dueDate);

    expect(await readComingUp(env, TODAY)).toEqual([]);
  });

  it('lists no dues date when the text names a day the month lacks', async () => {
    await setDueDate('Due February 30');

    // From January 15, a February 30 read loosely as March 2 would fall
    // inside the window.
    expect(await readComingUp(env, '2027-01-15')).toEqual([]);
  });

  it('lists nothing when Dues settings were never saved', async () => {
    expect(await readComingUp(env, TODAY)).toEqual([]);
  });
});

/** A queue's count on its Overview tile, or undefined with no tile. */
async function tileCount(slug: string): Promise<number | undefined> {
  const { tiles } = await readAttention(env, TODAY);
  return tiles.find((tile) => tile.slug === slug)?.count;
}

describe('the attention counts', () => {
  it('counts every copy in an identical group that a copy still leaves unchecked', async () => {
    // Three identical copies, one kept on purpose: all three are counted.
    await seedDocument('a1', 'Pool rules', HASH_A, true);
    await seedDocument('a2', 'Pool rules (1)', HASH_A);
    await seedDocument('a3', 'Pool rules copy', HASH_A);
    // Both copies kept on purpose: the board has settled this group.
    await seedDocument('b1', 'Fence form', HASH_B, true);
    await seedDocument('b2', 'Fence form', HASH_B, true);
    // A document with no twin.
    await seedDocument('c1', 'Budget 2026', HASH_C);
    // Near-duplicates: the same title, different content.
    await seedDocument('d1', 'Annual meeting minutes', HASH_D);
    await seedDocument('d2', 'Annual meeting minutes', null);
    // A shared value that is not a content hash, which the Duplicates panel
    // treats as no hash at all.
    await seedDocument('e1', 'Old upload', 'not-a-hash');
    await seedDocument('e2', 'Old upload', 'not-a-hash');
    // Hex, but too short to be a SHA-256.
    await seedDocument('f1', 'Short hash', 'abc123');
    await seedDocument('f2', 'Short hash', 'abc123');
    // The right length, but not lowercase hex.
    await seedDocument('g1', 'Upper hash', 'A'.repeat(64));
    await seedDocument('g2', 'Upper hash', 'A'.repeat(64));

    expect(await tileCount('duplicates')).toBe(3);
  });

  describe('payment exceptions', () => {
    afterEach(() => unconfigurePayments());

    it('counts the exceptions with no resolution while a provider is configured', async () => {
      configurePayments();
      await seedPaymentException('x-open-1');
      await seedPaymentException('x-open-2');
      await seedPaymentException('x-resolved', true);

      expect(await tileCount('payments')).toBe(2);
    });

    it('has no payment count at all with no provider configured', async () => {
      unconfigurePayments();
      await seedPaymentException('x-open');

      expect(await tileCount('payments')).toBeUndefined();
    });
  });

  it('counts only the Review Flags still open', async () => {
    await seedReviewFlag('flag-open-1', 'open');
    await seedReviewFlag('flag-open-2', 'open');
    await seedReviewFlag('flag-open-3', 'open');
    await seedReviewFlag('flag-resolved', 'resolved');

    expect(await tileCount('review')).toBe(3);
  });

  it('counts only the Tenancy Requests still waiting for a decision', async () => {
    await seedTenancyRequest('waiting-1');
    await seedTenancyRequest('waiting-2');
    await seedTenancyRequest('refused', 'refused');
    await seedTenancyRequest('withdrawn', 'withdrawn');

    expect(await tileCount('tenants')).toBe(2);
  });
});

describe('readAttentionBadges', () => {
  afterEach(() => unconfigurePayments());

  it('counts the badged queues, matching the Overview, and never Duplicates', async () => {
    configurePayments();
    await seedTenancyRequest('req-1');
    await seedReviewFlag('flag-1', 'open');
    await seedReviewFlag('flag-2', 'open');
    await seedPaymentException('x-1');
    await seedDocument('a1', 'Pool rules', HASH_A);
    await seedDocument('a2', 'Pool rules (1)', HASH_A);

    const badges = await readAttentionBadges(env);

    expect(badges).toEqual({ tenants: 1, review: 2, payments: 1 });
    expect((await readAttention(env, TODAY)).badges).toEqual(badges);
  });

  it('has no payments badge with no provider configured', async () => {
    expect(await readAttentionBadges(env)).toEqual({ tenants: 0, review: 0 });
  });
});
