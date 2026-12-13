// What the attention module shows (#745, spec #715): the Overview's tiles and
// Coming up, and the sidebar's badges on every admin page. Rendered through
// the Astro Container API inside the Workers runtime, which never runs
// middleware, so each page's own board check is what keeps the counts from a
// caller without board access.
import { env, applyD1Migrations } from 'cloudflare:test';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import AdminOverviewPage from '../../src/pages/admin/index.astro';
import AdminSectionPage from '../../src/pages/admin/[section].astro';
import NotFoundPage from '../../src/pages/404.astro';
import { DEFAULT_SITE_SETTINGS } from '../../src/lib/types';
import type { AuthContext } from '../../src/server/authz/guards';
import { callerContext } from './caller-context';
import { associationDay, seedElection, seedMeeting } from './fixtures';
import { resetTenancyWorld } from './tenancy-fixtures';
import { configurePayments, unconfigurePayments } from './payments-fixtures';
import {
  seedDocument,
  seedPaymentException,
  seedReviewFlag,
  seedTenancyRequest,
} from './attention-fixtures';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

beforeEach(async () => {
  unconfigurePayments();
  await resetTenancyWorld();
});

afterEach(() => unconfigurePayments());

async function render(
  /** `overview` for `/admin`, else a panel's slug. */
  page: string,
  authContext: AuthContext | null,
) {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  container.insertPageRoute('/404', NotFoundPage);
  const locals = { authContext, site: DEFAULT_SITE_SETTINGS } as App.Locals;
  return page === 'overview'
    ? container.renderToResponse(AdminOverviewPage, {
        request: new Request('http://localhost/admin'),
        locals,
      })
    : container.renderToResponse(AdminSectionPage, {
        request: new Request(`http://localhost/admin/${page}`),
        params: { section: page },
        locals,
      });
}

/** The fixture world's board account, holding board access. */
const board = () => callerContext('board', 'board', []);

/** Three open Tenancy Requests, one open Review Flag and nothing else open. */
async function seedQueues() {
  for (const id of ['req-1', 'req-2', 'req-3']) await seedTenancyRequest(id);
  await seedTenancyRequest('req-refused', 'refused');
  await seedReviewFlag('flag-1', 'open');
  await seedReviewFlag('flag-2', 'resolved');
}

interface Tile {
  href: string;
  count: string;
  label: string;
  where: string;
  warm: boolean;
}

/** The Overview's attention tiles, in order. */
function tiles(html: string): Tile[] {
  const section = html.match(
    /<section[^>]*aria-labelledby="admin-attention"[\s\S]*?<\/section>/,
  )?.[0];
  expect(section, 'the Needs attention section').toBeDefined();
  return [
    ...section!.matchAll(
      /<a class="admin-tile( admin-tile--warm)?" href="([^"]*)">[\s\S]*?<span class="admin-tile__count">([^<]*)<\/span>[\s\S]*?<span class="admin-tile__label">([^<]*)<\/span>\s*<span class="admin-tile__where">([^<]*)<\/span>/g,
    ),
  ].map((m) => ({
    href: m[2],
    count: m[3],
    label: m[4],
    where: m[5],
    warm: Boolean(m[1]),
  }));
}

/** A sidebar link's markup after its icon, which carries its whole name. */
function navLinkText(html: string, slug: string): string {
  const link = html.match(
    new RegExp(
      `<a class="admin-nav__link" href="/admin/${slug}"[^>]*>([\\s\\S]*?)</a>`,
    ),
  )?.[1];
  expect(link, `the ${slug} sidebar link`).toBeDefined();
  return link!.replace(/^[\s\S]*<\/svg>/, '').trim();
}

describe('the Overview for a board admin', () => {
  it('shows every tile with its count, warm only above zero', async () => {
    await seedQueues();
    await seedDocument('copy-1', 'Pool rules', 'a'.repeat(64));
    await seedDocument('copy-2', 'Pool rules (1)', 'a'.repeat(64));

    const res = await render('overview', board());

    expect(res.status).toBe(200);
    expect(tiles(await res.text())).toEqual([
      {
        href: '/admin/tenants',
        count: '3',
        label: 'Tenancy requests waiting',
        where: 'Tenants',
        warm: true,
      },
      {
        href: '/admin/review',
        count: '1',
        label: 'Open review flags',
        where: 'Review',
        warm: true,
      },
      {
        href: '/admin/duplicates',
        count: '2',
        label: 'Identical documents',
        where: 'Duplicates',
        warm: true,
      },
    ]);
  });

  it('shows the tiles at zero, cool, when nothing is waiting', async () => {
    const html = await (await render('overview', board())).text();

    expect(tiles(html).map((t) => [t.label, t.count, t.warm])).toEqual([
      ['Tenancy requests waiting', '0', false],
      ['Open review flags', '0', false],
      ['Identical documents', '0', false],
    ]);
  });

  it('adds the payment exceptions tile once a payment provider is configured', async () => {
    configurePayments();
    await seedPaymentException('x-1');
    await seedPaymentException('x-2', true);

    const html = await (await render('overview', board())).text();

    expect(tiles(html).find((t) => t.href === '/admin/payments')).toEqual({
      href: '/admin/payments',
      count: '1',
      label: 'Payment exceptions to resolve',
      where: 'Payments',
      warm: true,
    });
  });

  it('lists Coming up, each item linking to its panel', async () => {
    const meetingDay = associationDay(3);
    const electionDay = associationDay(10);
    await seedMeeting('m-1', {
      date: meetingDay,
      title: 'Board meeting',
      agenda: 'Call to order',
    });
    await seedElection('e-1', {
      electionDate: electionDay,
      title: 'Board election',
      status: 'draft',
    });

    const html = await (await render('overview', board())).text();
    const comingUp = html.match(
      /<section[^>]*aria-labelledby="admin-coming-up"[\s\S]*?<\/section>/,
    )?.[0];

    expect(comingUp).toBeDefined();
    const items = [
      ...comingUp!.matchAll(
        /<a class="admin-upcoming__item" href="([^"]*)">\s*<time datetime="([^"]*)"[\s\S]*?<span class="admin-upcoming__title">([^<]*)<\/span>\s*<span class="admin-upcoming__meta">([^<]*)<\/span>/g,
      ),
    ].map((m) => [m[1], m[2], m[3], m[4]]);
    expect(items).toEqual([
      ['/admin/meetings', meetingDay, 'Board meeting', 'Agenda posted'],
      ['/admin/elections', electionDay, 'Board election', 'Election'],
    ]);
    expect(comingUp).not.toContain('Nothing scheduled in the next 60 days');
  });

  it('says when nothing is coming up', async () => {
    const html = await (await render('overview', board())).text();

    expect(html).toContain('Nothing scheduled in the next 60 days');
  });
});

describe('the sidebar badges', () => {
  it.each(['overview', 'documents'])(
    'name each open queue in its link on %s, hidden at zero',
    async (page) => {
      configurePayments();
      await seedQueues();
      await seedPaymentException('x-1');
      await seedPaymentException('x-2');

      const html = await (await render(page, board())).text();

      expect(navLinkText(html, 'tenants')).toBe(
        'Tenants<span class="admin-nav__badge" aria-hidden="true">3</span><span class="admin-nav__badge-name">, 3 open</span>',
      );
      expect(navLinkText(html, 'review')).toBe(
        'Review<span class="admin-nav__badge" aria-hidden="true">1</span><span class="admin-nav__badge-name">, 1 open</span>',
      );
      expect(navLinkText(html, 'payments')).toBe(
        'Payments<span class="admin-nav__badge" aria-hidden="true">2</span><span class="admin-nav__badge-name">, 2 open</span>',
      );
      // A tool, not a queue: no badge even with identical documents waiting.
      expect(navLinkText(html, 'duplicates')).toBe('Duplicates');
    },
  );

  it('shows no badge on a queue with nothing open', async () => {
    const html = await (await render('documents', board())).text();

    for (const [slug, label] of [
      ['tenants', 'Tenants'],
      ['review', 'Review'],
      ['payments', 'Payments'],
    ])
      expect(navLinkText(html, slug)).toBe(label);
  });
});

describe('a caller without board access', () => {
  const NON_BOARD: [string, () => AuthContext | null][] = [
    ['anonymous', () => null],
    ['signed-in unverified', () => callerContext('visitor', 'visitor', [])],
    ['verified homeowner', () => callerContext('owner', 'homeowner', ['lot'])],
  ];

  it.each(NON_BOARD)(
    'gets a redirect from every admin page, carrying no count (%s)',
    async (_name, caller) => {
      await seedQueues();

      for (const page of ['overview', 'documents']) {
        const res = await render(page, caller());
        expect(res.status).toBe(302);
        const body = await res.text();
        expect(body).not.toContain('admin-tile');
        expect(body).not.toContain('admin-nav__badge');
        expect(body).not.toContain('Tenancy requests waiting');
      }
    },
  );
});
