import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { eq } from 'drizzle-orm';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import LotRecordsPage from '../../src/pages/lot-records.astro';
import NotFoundPage from '../../src/pages/404.astro';
import { getDb } from '../../src/server/db/client';
import {
  duesLedgerEntries,
  lotViolations,
  settings,
} from '../../src/server/db/schema';
import {
  parties,
  people,
  organizations,
  ownerships,
  representations,
  representationLots,
} from '../../src/server/db/roster-schema';
import { truncateAll, seedProperty, seedLotAuthority } from './fixtures';
import {
  configurePayments,
  fakeEvent,
  fakeProvider,
  resetFakeEvents,
  seedPayment,
  unconfigurePayments,
} from './payments-fixtures';
import { setPaymentProviderForTests } from '../../src/server/payments/registry';
import { applyPaymentEvent } from '../../src/server/payments/apply';
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from '../../src/lib/types';
import type { AuthContext } from '../../src/server/authz/guards';

/**
 * THE CROSS-LOT SUITE ADR 0024 ASKS FOR, at the surface a reader actually
 * meets (#291 slice 4).
 *
 * `permission-matrix.test.ts` proves the GATE with synthetic capability sets.
 * `lot-records-reads-scoped.test.ts` proves the SCOPE at the query. This one
 * proves what a person is shown: the page is rendered through the real Astro
 * Container API inside the Workers runtime, against seeded roster facts, and
 * asked what reaches the HTML.
 *
 * The caller classes are the ones ADR 0024 names: a sole owner, a co-owner, an
 * organization's Representative, a consolidated duplicate Party, a former
 * owner after an end, a buyer with pre-period records on their own Lot, a
 * board caller who holds no Lot, an unlinked account, and `cutover_mode =
 * legacy`. The Lot-scoped Representation is proved at the query instead
 * (`lot-records-reads-scoped.test.ts`), where the scope itself lives.
 */

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
  // Start as a machine whose bootstrapped `.dev.vars` holds a payment sandbox,
  // so a test that trusts the bare pool `env` fails in CI too (#560).
  configurePayments();
});

const DAY_IN_LOT_A = '2026-09-01';

async function makeContainer() {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  container.insertPageRoute('/404', NotFoundPage);
  return container;
}

/** A caller as middleware would put one on `locals`. */
function caller(overrides: Partial<AuthContext> = {}): AuthContext {
  // No cast: if AuthContext gains a field the page reads, this must fail to
  // compile rather than quietly render a page branching on `undefined`.
  return {
    userId: 'u1',
    personId: 'person-1',
    capabilities: new Set(['member']),
    lotIds: ['lot-a'],
    contentTier: 'homeowner',
    hasCurrentBoardTerm: false,
    ...overrides,
  };
}

const flagsOn: SiteSettings = {
  ...DEFAULT_SITE_SETTINGS,
  officialMode: true,
  lotRecordsEnabled: true,
};

async function render(
  authContext: AuthContext | null,
  site: SiteSettings = flagsOn,
) {
  const container = await makeContainer();
  return container.renderToString(LotRecordsPage, {
    request: new Request('http://localhost/lot-records'),
    locals: { site, authContext } as unknown as App.Locals,
  });
}

/**
 * The page with each ledger row's running balance read as one phrase. The
 * balance is a table cell whose "Balance" label is its own element (#725),
 * shown when the row stacks on a phone, so the label is joined back to its
 * figure here: "Balance $450.00". A fixed string, never a pattern built to
 * strip markup.
 */
function withBalanceLabelsJoined(html: string): string {
  return html
    .replaceAll('<span class="data-table__label">Balance</span>', 'Balance')
    .replace(/\s+/g, ' ');
}

/** The response rather than the HTML, so a 404 can be asserted as a STATUS. */
async function renderResponse(
  authContext: AuthContext | null,
  site: SiteSettings,
) {
  const container = await makeContainer();
  return container.renderToResponse(LotRecordsPage, {
    request: new Request('http://localhost/lot-records'),
    locals: { site, authContext } as unknown as App.Locals,
  });
}

async function seedViolation(
  id: string,
  lotId: string,
  overrides: { effectiveDay?: string; status?: string; summary?: string } = {},
) {
  await getDb(env)
    .insert(lotViolations)
    .values({
      id,
      lotId,
      category: 'parking',
      effectiveDay: overrides.effectiveDay ?? DAY_IN_LOT_A,
      summary: overrides.summary ?? `Summary of ${id}`,
      internalNote: `Board note for ${id}`,
      status: (overrides.status ?? 'open') as 'open',
      createdBy: 'board-1',
      createdAt: new Date('2026-09-01T12:00:00Z'),
    });
}

let ledgerSequence = 0;

async function seedEntry(
  lotId: string,
  kind: 'charge' | 'payment' | 'adjustment',
  amountCents: number,
  effectiveDay: string,
  description: string,
) {
  ledgerSequence += 1;
  await getDb(env)
    .insert(duesLedgerEntries)
    .values({
      id: `le${ledgerSequence}`,
      lotId,
      kind,
      amountCents,
      effectiveDay,
      description,
      category: kind === 'charge' ? 'assessment' : null,
      method: kind === 'payment' ? 'check' : null,
      // Board-only, and the point of asserting on it below: the homeowner
      // read never selects this column, so it must not reach the HTML.
      reference: `Board reference ${ledgerSequence}`,
      source: 'board',
      paymentId: null,
      reversesEntryId: null,
      recordedBy: 'board-1',
      recordedAt: new Date('2026-01-01T12:00:00Z'),
      operationKey: `op-${ledgerSequence}`,
    });
}

beforeEach(async () => {
  const db = getDb(env);
  unconfigurePayments();
  resetFakeEvents();
  await db.delete(representationLots);
  await db.delete(representations);
  await db.delete(organizations);
  await truncateAll();
  await seedProperty('lot-a', { address: '1 Ashebrook Lane' });
  await seedProperty('lot-b', { address: '2 Ashebrook Lane' });
  await db.insert(settings).values({
    key: 'site',
    value: JSON.stringify(flagsOn),
    updatedAt: new Date(),
  });
});

describe('the gate', () => {
  it('renders the generic 404 when either flag is off', async () => {
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedViolation('v-a', 'lot-a');

    for (const site of [
      DEFAULT_SITE_SETTINGS,
      { ...DEFAULT_SITE_SETTINGS, officialMode: true },
      { ...DEFAULT_SITE_SETTINGS, lotRecordsEnabled: true },
    ]) {
      // The STATUS, not just the copy: a hand-rolled 200 carrying 404-ish
      // words would satisfy a string check and still advertise the surface.
      const res = await renderResponse(caller(), site);
      expect(res.status).toBe(404);
      const html = await res.text();
      expect(html).toContain('Page not found');
      expect(html).not.toContain('Summary of v-a');
      expect(html).not.toContain('Lot records');
    }
  });
});

describe('caching', () => {
  it('marks the page private and uncacheable', async () => {
    // One Lot's enforcement record, rendered into the HTML rather than fetched
    // by an island. A zone cache rule added later must not be able to serve
    // one reader's page to another.
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedViolation('v-a', 'lot-a');

    const res = await renderResponse(caller(), flagsOn);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
  });
});

describe('what a reader is shown', () => {
  it('shows a sole owner their own lot record', async () => {
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedViolation('v-a', 'lot-a');

    const html = await render(caller());
    expect(html).toContain('Summary of v-a');
    expect(html).toContain('1 Ashebrook Lane');
  });

  it('never ships the board-only note', async () => {
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedViolation('v-a', 'lot-a');

    const html = await render(caller());
    // Anchored: without this the case would also pass on a page that rendered
    // no records at all.
    expect(html).toContain('Summary of v-a');
    expect(html).not.toContain('Board note for v-a');
  });

  it('shows co-owners of one lot the identical records', async () => {
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedLotAuthority('person-2', 'lot-a', { startDay: '2026-01-01' });
    await seedViolation('v-a', 'lot-a');

    const first = await render(caller());
    const second = await render(caller({ personId: 'person-2' }));
    // The ADR's claim is that co-owners see the IDENTICAL record — not merely
    // that each sees something. Compared on the rendered list, since the rest
    // of the page differs by nothing here.
    const list = (html: string) => {
      // The whole per-lot region, not one <ul>: the page now renders a section
      // per Lot carrying a balance, a ledger and the compliance records, and
      // comparing only the first list would let the two readers disagree about
      // a balance and still pass.
      const start = html.indexOf('class="dashboard-page__lot-record"');
      expect(start).toBeGreaterThan(-1);
      const end = html.lastIndexOf('</section>');
      expect(end).toBeGreaterThan(start);
      return html.slice(start, end);
    };
    expect(list(first)).toContain('Summary of v-a');
    expect(list(second)).toEqual(list(first));
  });

  it('shows nothing of another lot, even one the caller claims', async () => {
    // `lotIds` is what the caller's context asserts; the read
    // scopes by the roster instead, so a claim on lot-b buys nothing.
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedViolation('v-b', 'lot-b');

    const html = await render(caller({ lotIds: ['lot-a', 'lot-b'] }));
    expect(html).not.toContain('Summary of v-b');
    // The full sentence, including the period. It is now scoped to the lot the
    // reader actually holds, and the sections come from the roster's
    // addresses, so the second claimed lot buys not even a heading.
    expect(html).toContain('No compliance records for this lot.');
    expect(html).toContain('1 Ashebrook Lane');
    expect(html).not.toContain('2 Ashebrook Lane');
    // The lead must say "lot" and not "lots" for a caller who holds one and
    // claims two.
    expect(html).toContain('What the association records for your lot');
  });

  it('hides records from before a buyer period', async () => {
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-06-01' });
    await seedViolation('v-old', 'lot-a', { effectiveDay: '2026-03-01' });
    await seedViolation('v-mine', 'lot-a', { effectiveDay: '2026-07-01' });

    const html = await render(caller());
    expect(html).not.toContain('Summary of v-old');
    expect(html).toContain('Summary of v-mine');
  });

  it('shows a former owner nothing at all', async () => {
    await seedLotAuthority('person-1', 'lot-a', {
      startDay: '2020-01-01',
      endDay: '2026-06-01',
    });
    await seedViolation('v-theirs', 'lot-a', { effectiveDay: '2021-05-05' });

    // Handed a caller the PAGE considers a member, so what refuses here is the
    // query rather than the capability — which is the regression worth
    // catching: a page that filtered by `ctx.lotIds` would show this.
    const html = await render(caller());
    expect(html).not.toContain('Summary of v-theirs');
    expect(html).toContain('There is nothing recorded for your lot.');
  });

  it('hides a voided record', async () => {
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedViolation('v-live', 'lot-a');
    await seedViolation('v-void', 'lot-a', { status: 'voided' });

    const html = await render(caller());
    expect(html).toContain('Summary of v-live');
    expect(html).not.toContain('Summary of v-void');
  });

  it("shows an organization's representative the organization's lot", async () => {
    const now = new Date('2026-01-01T00:00:00Z');
    const db = getDb(env);
    await db.insert(parties).values({
      id: 'org-1',
      kind: 'organization',
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(organizations).values({
      partyId: 'org-1',
      partyKind: 'organization',
      legalName: 'Ashebrook Holdings LLC',
      nameNormalized: 'ashebrook holdings llc',
      updatedAt: now,
    });
    await db
      .insert(parties)
      .values({ id: 'rep-1', kind: 'person', createdAt: now, updatedAt: now });
    await db.insert(people).values({
      partyId: 'rep-1',
      fullName: 'Person rep-1',
      nameNormalized: 'person rep-1',
      updatedAt: now,
    });
    await db.insert(ownerships).values({
      id: 'org-1-lot-a',
      ownerPartyId: 'org-1',
      lotId: 'lot-a',
      startDay: '2026-01-01',
      endDay: null,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(representations).values({
      id: 'rep-1-org-1',
      organizationPartyId: 'org-1',
      representativePersonId: 'rep-1',
      scopeKind: 'organization',
      startDay: '2026-01-01',
      endDay: null,
      createdAt: now,
      updatedAt: now,
    });
    await seedViolation('v-a', 'lot-a', { effectiveDay: '2026-05-01' });
    await seedViolation('v-b', 'lot-b', { effectiveDay: '2026-05-01' });

    const html = await render(caller({ personId: 'rep-1' }));
    expect(html).toContain('Summary of v-a');
    expect(html).not.toContain('Summary of v-b');
  });
});

describe('the dues balance a homeowner reads', () => {
  it("shows the lot's balance and every entry behind it, in order", async () => {
    // The whole point of a balance-forward ledger is that the reader can
    // follow it. So this asserts the RUNNING figure at each step, not merely
    // the total: a page that printed the right total against the wrong column
    // of running balances is the version a homeowner brings to a meeting.
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedEntry('lot-a', 'charge', 45000, '2026-01-15', 'Winter quarter');
    await seedEntry('lot-a', 'charge', 12500, '2026-02-15', 'Fence repair');
    await seedEntry('lot-a', 'payment', -45000, '2026-03-01', 'Check 1041');

    const html = await render(caller());
    expect(html).toContain('$125.00 owed');
    for (const [description, running] of [
      ['Winter quarter', 'Balance $450.00'],
      ['Fence repair', 'Balance $575.00'],
      ['Check 1041', 'Balance $125.00'],
    ]) {
      expect(html).toContain(description);
      expect(withBalanceLabelsJoined(html)).toContain(running);
    }
    // The payment's own amount keeps its sign, so a credit on the page cannot
    // be read as another charge.
    expect(html).toContain('-$450.00');
  });

  it('shows an online payment that was withdrawn and reinstated as separate entries', async () => {
    // ADR 0025: money that leaves after it was credited stays visible, and
    // money that comes back is a new entry, never an un-reversal.
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedEntry('lot-a', 'charge', 50000, '2026-08-15', 'Autumn quarter');
    await seedPayment({ id: 'pay-1', lotId: 'lot-a', personId: 'person-1' });
    for (const [type, at] of [
      ['payment_succeeded', '2026-09-02T15:00:00Z'],
      ['funds_withdrawn', '2026-09-05T15:00:00Z'],
      ['funds_reinstated', '2026-09-20T15:00:00Z'],
    ] as const)
      await applyPaymentEvent(
        env,
        fakeEvent(type, 'ref_pay-1', { occurredAt: new Date(at) }),
      );

    const html = await render(caller());
    // In the order they happened, each carrying the balance after it.
    const rows = [
      'Autumn quarter',
      'Online payment',
      'Online payment withdrawn',
      'Online payment reinstated',
    ].map((text) => html.indexOf(`>${text}<`));
    expect(rows.every((at) => at >= 0)).toBe(true);
    expect([...rows].sort((a, b) => a - b)).toEqual(rows);
    expect(
      withBalanceLabelsJoined(html).match(/Balance \$500\.00/g),
    ).toHaveLength(2);
    expect(
      withBalanceLabelsJoined(html).match(/Balance \$50\.00/g),
    ).toHaveLength(2);
    expect(html).toContain('$50.00 owed');
  });

  it('calls a negative balance a credit and never says it is owed', async () => {
    // `describeBalance` exists for this sentence. An overpayment shown as
    // "-$50.00 owed" is the one wording a homeowner would act on wrongly.
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedEntry('lot-a', 'charge', 45000, '2026-01-15', 'Winter quarter');
    await seedEntry('lot-a', 'payment', -50000, '2026-02-01', 'Check 1041');

    const html = await render(caller());
    expect(html).toContain('$50.00 in credit');
    expect(html).not.toContain('owed');
  });

  it('collapses what came before the reader period into one undated line', async () => {
    // A buyer does not read the seller's entries, but the balance is the sum
    // of everything the Lot owes — so the earlier entries collapse rather than
    // disappear, and the line carries NO date, because the day it would need
    // (the first day of this reader's authority) is not what either statement
    // returns.
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-06-01' });
    await seedEntry('lot-a', 'charge', 45000, '2026-03-01', 'Seller quarter');
    await seedEntry('lot-a', 'charge', 12500, '2026-07-01', 'Summer quarter');

    const html = await render(caller());
    expect(html).toContain('Balance brought forward');
    expect(html).not.toContain('Seller quarter');
    expect(html).toContain('Summer quarter');
    // Whole, not partial: $125.00 would be the bug this line exists to
    // prevent.
    expect(html).toContain('$575.00 owed');
    // Both running figures: the brought-forward line, then the itemized entry
    // carrying the balance AFTER it. Asserting only the first would pass on a
    // page that restarted the running total at each row.
    expect(withBalanceLabelsJoined(html)).toContain('Balance $450.00');
    expect(withBalanceLabelsJoined(html)).toContain('Balance $575.00');
  });

  it('shows the opening balance alone when every entry predates the reader', async () => {
    // The case the undated line exists FOR: nothing is itemizable, so a page
    // that rendered the opening only alongside detail rows would show this
    // reader a balance with no explanation at all.
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-06-01' });
    await seedEntry('lot-a', 'charge', 45000, '2026-03-01', 'Seller quarter');

    const html = await render(caller());
    expect(html).toContain('$450.00 owed');
    expect(html).toContain('Balance brought forward');
    expect(html).not.toContain('Seller quarter');
  });

  it('shows a lot with no ledger at all rather than omitting it', async () => {
    // `fetchMemberDuesLedger` returns nothing for a Lot with no entries, so a
    // page driven by the ledger would render no section — dropping the home
    // of the reader most likely to be checking: the one who owes nothing.
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });

    const html = await render(caller());
    expect(html).toContain('1 Ashebrook Lane');
    expect(html).toContain('Nothing owed');
    // The full clause: "Nothing has been posted" alone also matches the
    // during-your-period sentence, which is the other empty state.
    expect(html).toContain('Nothing has been posted to this lot');
    expect(html).not.toContain('during the period you have held this lot');
  });

  it('says so in words when the period before the reader nets to zero', async () => {
    // The gap between the two empty states, and the state a fresh buyer
    // usually lands in: the seller's charges were all settled at closing, so
    // `fetchMemberDuesLedger` DOES return a ledger for this Lot (the openings
    // statement groups a row that sums to 0), but there is no opening line to
    // draw and no entry of the reader's own yet. Branching on `ledger === null`
    // alone renders an empty ledger table, a header row with nothing under
    // it where a sentence belongs.
    //
    // "Nothing has been posted to this lot's account" would also be false
    // here: things were posted, they just cancel and predate this reader.
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-06-01' });
    await seedEntry('lot-a', 'charge', 45000, '2026-03-01', 'Seller quarter');
    await seedEntry('lot-a', 'payment', -45000, '2026-04-01', 'Seller check');

    const html = await render(caller());
    expect(html).toContain('Nothing owed');
    expect(html).toContain(
      'Nothing has been posted during the period you have held this lot.',
    );
    expect(html).not.toContain('Seller quarter');
    // The box with nothing in it.
    expect(html).not.toContain('<tbody></tbody>');
  });

  it('does not call the balance current when a charge is dated ahead', async () => {
    // `balanceCents` is the UNBOUNDED sum — the authority predicate bounds
    // `effective_day` from below only — so a board member posting next
    // quarter's assessment early is already inside the figure. The number
    // stays whole (filtering it here would make the homeowner's balance
    // disagree with the board's); what must not happen is the page calling
    // it the balance as of today without saying so.
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedEntry('lot-a', 'charge', 45000, '2099-01-01', 'Next quarter');

    const html = await render(caller());
    expect(html).toContain('$450.00 owed');
    expect(html).toContain('includes entries dated ahead of today');
  });

  it('stays quiet about future entries when there are none', async () => {
    // The other half, so the clause above is not simply always printed.
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedEntry('lot-a', 'charge', 45000, '2026-01-15', 'Winter quarter');

    const html = await render(caller());
    expect(html).toContain('Winter quarter');
    expect(html).not.toContain('dated ahead of today');
  });

  it('never ships the board-only reference', async () => {
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedEntry('lot-a', 'charge', 45000, '2026-01-15', 'Winter quarter');

    const html = await render(caller());
    // Anchored, so the case cannot pass on a page that rendered no ledger.
    expect(html).toContain('Winter quarter');
    expect(html).not.toContain('Board reference');
  });

  it('gives a reader holding two lots two separate balances', async () => {
    // One merged figure would be true of neither home, and the association
    // bills each Lot separately.
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedLotAuthority('person-1', 'lot-b', { startDay: '2026-01-01' });
    await seedEntry('lot-a', 'charge', 45000, '2026-01-15', 'Winter on A');
    await seedEntry('lot-b', 'charge', 12500, '2026-01-15', 'Winter on B');

    const html = await render(caller());
    expect(html).toContain('1 Ashebrook Lane');
    expect(html).toContain('2 Ashebrook Lane');
    expect(html).toContain('$450.00 owed');
    expect(html).toContain('$125.00 owed');
    // Not summed into one: $575.00 is what a merged page would print.
    expect(html).not.toContain('$575.00');
    expect(html).toContain('What the association records for your lots');
  });

  it('links a reader holding two lots to each lot’s section, and shows every lot at once', async () => {
    // #725: the artboard's lot tabs are anchor links here, so no lot is
    // hidden behind a choice and nothing needs JavaScript.
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedLotAuthority('person-1', 'lot-b', { startDay: '2026-01-01' });

    const html = await render(caller());
    const lots = html.match(/<nav aria-label="Your lots"[\s\S]*?<\/nav>/)?.[0];
    expect(lots).toBeDefined();
    for (const [id, address] of [
      ['lot-a', '1 Ashebrook Lane'],
      ['lot-b', '2 Ashebrook Lane'],
    ]) {
      expect(lots).toContain(`href="#lot-${id}"`);
      expect(lots).toContain(address);
      expect(html).toContain(`id="lot-${id}"`);
    }
  });

  it('gives a reader holding one lot no lot links', async () => {
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });

    const html = await render(caller());
    expect(html).toContain('1 Ashebrook Lane');
    expect(html).not.toContain('aria-label="Your lots"');
  });

  it('opens the Member dashboard with Lot records marked as the current page', async () => {
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });

    const html = await render(caller());
    const sidebar = html.match(
      /<nav aria-label="Your account"[\s\S]*?<\/nav>/,
    )?.[0];
    expect(sidebar).toBeDefined();
    expect(sidebar).toMatch(/<a href="\/lot-records"[^>]*aria-current="page"/);
  });

  it('shows a former owner no balance, not a zero one', async () => {
    // "Nothing owed" would be a statement about a Lot this reader no longer
    // holds, and they hold no Lot to state it about.
    await seedLotAuthority('person-1', 'lot-a', {
      startDay: '2020-01-01',
      endDay: '2026-06-01',
    });
    await seedEntry('lot-a', 'charge', 45000, '2021-05-05', 'Their quarter');

    const html = await render(caller());
    expect(html).toContain('There is nothing recorded for your lot.');
    expect(html).not.toContain('Nothing owed');
    expect(html).not.toContain('$450.00');
    expect(html).not.toContain('Their quarter');
  });
});

describe('who is refused, and how', () => {
  it('asks an anonymous reader to sign in, without saying what is here', async () => {
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedViolation('v-a', 'lot-a');

    const html = await render(null);
    expect(html).toContain('Sign in');
    expect(html).not.toContain('Summary of v-a');
  });

  it('sends an account with no lot authority to verify their property', async () => {
    await seedViolation('v-a', 'lot-a');
    const html = await render(
      caller({ capabilities: new Set([]), lotIds: [] }),
    );
    expect(html).toContain('Verify your property');
    expect(html).not.toContain('Summary of v-a');
  });

  it('shows a board member who holds no lot nothing here', async () => {
    // Board access is not Lot Authority. They read every lot through /admin;
    // this surface is for a lot's own holders, and the `member` capability is
    // what it asks for.
    await seedViolation('v-a', 'lot-a');
    const html = await render(
      caller({
        capabilities: new Set(['board']),
        contentTier: 'board',
        hasCurrentBoardTerm: true,
        lotIds: [],
      }),
    );
    expect(html).not.toContain('Summary of v-a');
    expect(html).toContain('Verify your property');
  });

  it('refuses an unlinked account, which is every caller under legacy', async () => {
    // `personId` is null under `cutover_mode = legacy` and for any account
    // with no Person Link: there is no Person to scope by, so nothing is
    // readable — the same refusal /api/member/roster-self gives.
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedViolation('v-a', 'lot-a');

    const html = await render(caller({ personId: null }));
    expect(html).not.toContain('Summary of v-a');
    expect(html).toContain('not available through this account');
  });
});

describe('paying online (ADR 0025, #542)', () => {
  const PAY = 'Continue to payment';
  const allOn: SiteSettings = { ...flagsOn, onlinePaymentsEnabled: true };

  beforeEach(async () => {
    await seedLotAuthority('person-1', 'lot-a', { startDay: '2026-01-01' });
    await seedEntry('lot-a', 'charge', 45075, '2026-01-15', 'Winter quarter');
  });
  afterEach(() => setPaymentProviderForTests(null));

  it('offers a Pay action, defaulting to the balance owed, with all three flags on and a provider', async () => {
    setPaymentProviderForTests(fakeProvider());
    const html = await render(caller(), allOn);
    expect(html).toContain(PAY);
    expect(html).toContain('value="450.75"');
    expect(html).not.toContain('Payments are recorded by the board');
  });

  it.each([
    ['online payments are off', flagsOn, true],
    ['no payment provider is configured', allOn, false],
  ])('offers no Pay action when %s', async (_, site, configured) => {
    if (configured) setPaymentProviderForTests(fakeProvider());
    const html = await render(caller(), site);
    expect(html).not.toContain(PAY);
    expect(html).toContain('Payments are recorded by the board');
  });

  it('never ties a payment to a particular charge in its copy', async () => {
    setPaymentProviderForTests(fakeProvider());
    const html = await render(caller(), allOn);
    expect(html).not.toMatch(
      /pays? (your|the) [a-z]+ (assessment|charge|dues)/i,
    );
  });
});

describe('the payments a homeowner can check (ADR 0025, #544)', () => {
  const PAY = 'Continue to payment';
  const IN_FLIGHT = 'already on its way';
  const allOn: SiteSettings = { ...flagsOn, onlinePaymentsEnabled: true };

  beforeEach(async () => {
    await seedLotAuthority('person-1', 'lot-a', {
      startDay: '2026-01-01',
      fullName: 'Robin Firstpayer',
    });
    setPaymentProviderForTests(fakeProvider());
  });
  afterEach(() => setPaymentProviderForTests(null));

  it('lists each payment on the lot with its status, amount, start day and Payment Reference, newest first', async () => {
    const OLD = '0a1b2c3d-ffff-4fff-8fff-ffffffffffff';
    const NEW = 'de501dc2-7a1b-4c3d-9e8f-0a1b2c3d4e5f';
    await seedPayment({
      id: OLD,
      lotId: 'lot-a',
      personId: 'person-1',
      amountCents: 12500,
      status: 'failed',
      createdAt: '2026-10-02T15:00:00Z',
    });
    await seedPayment({
      id: NEW,
      lotId: 'lot-a',
      personId: 'person-1',
      amountCents: 45075,
      status: 'succeeded',
      createdAt: '2026-11-01T15:00:00Z',
    });

    const html = await render(caller(), allOn);

    expect(html).toContain('Online payments');
    // The Payment Reference (#562), never the provider's own id.
    const newer = html.indexOf('Reference DE50-1DC2');
    const older = html.indexOf('Reference 0A1B-2C3D');
    expect(newer).toBeGreaterThan(-1);
    expect(older).toBeGreaterThan(newer);
    expect(html).toContain('$450.75');
    expect(html).toContain('Received');
    expect(html).toContain('$125.00');
    expect(html).toContain('Did not go through');
    expect(html).toContain('November 1, 2026');
    expect(html).toContain(`href="/lot-records/payments/${NEW}"`);
    expect(html).not.toContain(`ref_${NEW}`);
    expect(html).not.toContain(`ref_${OLD}`);
  });

  it('shows a payment a fellow co-owner made, without naming who made it', async () => {
    await seedLotAuthority('person-2', 'lot-a', {
      startDay: '2026-01-01',
      fullName: 'Casey Coowner',
    });
    await seedPayment({
      id: 'pay-1',
      lotId: 'lot-a',
      personId: 'person-1',
      status: 'succeeded',
    });

    const html = await render(caller({ personId: 'person-2' }), allOn);

    expect(html).toContain('/lot-records/payments/pay-1"');
    expect(html).not.toContain('Robin Firstpayer');
  });

  it('does not show a buyer the seller’s payments', async () => {
    await getDb(env)
      .update(ownerships)
      .set({ endDay: '2026-11-05' })
      .where(eq(ownerships.ownerPartyId, 'person-1'));
    await seedLotAuthority('buyer-1', 'lot-a', { startDay: '2026-11-06' });
    await seedPayment({
      id: 'pay-seller',
      lotId: 'lot-a',
      personId: 'person-1',
      status: 'succeeded',
      createdAt: '2026-11-01T15:00:00Z',
    });

    const html = await render(caller({ personId: 'buyer-1' }), allOn);

    expect(html).not.toContain('/lot-records/payments/pay-seller');
  });

  it('shows a payment still in flight above the Pay action', async () => {
    await seedPayment({
      id: 'pay-1',
      lotId: 'lot-a',
      personId: 'person-1',
      status: 'pending',
    });

    const html = await render(caller(), allOn);

    const notice = html.indexOf(IN_FLIGHT);
    expect(notice).toBeGreaterThan(-1);
    expect(notice).toBeLessThan(html.indexOf(PAY));
    expect(html.slice(notice, html.indexOf(PAY))).toContain(
      'href="/lot-records/payments/pay-1"',
    );
  });

  it.each(['created', 'pending'])(
    'counts a %s payment as in flight, and a settled one as not',
    async (status) => {
      await seedPayment({
        id: 'pay-1',
        lotId: 'lot-a',
        personId: 'person-1',
        status,
      });
      expect(await render(caller(), allOn)).toContain(IN_FLIGHT);

      await env.DATABASE.prepare(
        "UPDATE payments SET status = 'succeeded'",
      ).run();
      expect(await render(caller(), allOn)).not.toContain(IN_FLIGHT);
    },
  );

  it('still shows payments, and one in flight, after online payments are turned off', async () => {
    await seedPayment({
      id: 'pay-1',
      lotId: 'lot-a',
      personId: 'person-1',
      status: 'pending',
    });

    const html = await render(caller(), flagsOn);

    expect(html).not.toContain(PAY);
    expect(html).toContain(IN_FLIGHT);
    expect(html).toContain('/lot-records/payments/pay-1"');
  });

  it('shows no payments at all while no payment provider is configured', async () => {
    setPaymentProviderForTests(null);
    await seedPayment({
      id: 'pay-1',
      lotId: 'lot-a',
      personId: 'person-1',
      status: 'pending',
    });

    const html = await render(caller(), allOn);

    expect(html).not.toContain('Online payments');
    expect(html).not.toContain(IN_FLIGHT);
    expect(html).not.toContain('/lot-records/payments/pay-1');
  });

  it('says there are none yet when Pay is offered, and stays silent when it is not', async () => {
    expect(await render(caller(), allOn)).toContain('No online payments yet');

    const off = await render(caller(), flagsOn);
    expect(off).not.toContain('Online payments');
    expect(off).not.toContain('No online payments yet');
  });

  it('calls a payment the provider took back withdrawn', async () => {
    await seedPayment({
      id: 'pay-1',
      lotId: 'lot-a',
      personId: 'person-1',
      status: 'succeeded',
    });
    await env.DATABASE.prepare(
      "UPDATE payments SET ledger_state = 'withdrawn'",
    ).run();

    const html = await render(caller(), allOn);

    expect(html).toContain('Withdrawn');
    expect(html).not.toContain('Received');
  });
});
