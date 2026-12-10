// #734: the `/search` page, rendered through the Astro Container API in the
// Workers runtime as each caller class. The endpoint's suite is
// `site-search.test.ts`, which shares these seeds.
import { env, applyD1Migrations } from 'cloudflare:test';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import SearchPage from '../../src/pages/search.astro';
import NotFoundPage from '../../src/pages/404.astro';
import { GET } from '../../src/pages/api/content/search';
import { DEFAULT_SITE_SETTINGS } from '../../src/lib/types';
import { associationDay } from './fixtures';
import {
  calendarEntry,
  CALLERS,
  clearSearchTables,
  enableTenantAccess,
  resetAssociationCalendar,
  seedAnnouncement,
  seedCalendarEntries,
  seedDocument,
  type Caller,
} from './search-fixtures';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

beforeEach(async () => {
  await clearSearchTables();
  await resetAssociationCalendar();
});

async function container() {
  const c = await AstroContainer.create();
  c.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  return c;
}

function locals(caller: Caller) {
  return {
    site: DEFAULT_SITE_SETTINGS,
    authContext: CALLERS[caller],
  } as unknown as App.Locals;
}

async function render(q: string | null, caller: Caller = 'visitor') {
  const url = new URL('http://localhost/search');
  if (q !== null) url.searchParams.set('q', q);
  return (await container()).renderToResponse(SearchPage, {
    locals: locals(caller),
    request: new Request(url),
  });
}

async function html(q: string | null, caller: Caller = 'visitor') {
  return (await render(q, caller)).text();
}

interface Row {
  href: string;
  title: string;
}

/** Each result row's link and title, in order. */
function rows(page: string): Row[] {
  return [
    ...page.matchAll(
      /<a class="search-results__row" href="([^"]*)"[^>]*>[^]*?class="search-results__title">([^<]*)</g,
    ),
  ].map(([, href, title]) => ({
    href: href.replaceAll('&amp;', '&'),
    title: title.replaceAll('&amp;', '&'),
  }));
}

describe('/search', () => {
  it('lists what a visitor may read, linked to where it is shown', async () => {
    await seedDocument({ id: 'd-pub', title: 'Fence guidelines' });
    await seedDocument({
      id: 'd-own',
      title: 'Fence survey results',
      visibility: 'homeowner',
    });
    await seedAnnouncement({
      id: 'a-draft',
      title: 'Fence draft',
      publishOn: null,
    });

    expect(rows(await html('fence'))).toEqual([
      { href: '/documents?doc=d-pub#row-d-pub', title: 'Fence guidelines' },
    ]);
  });

  it('lists the homeowner tier for a homeowner, and the board tier for a board admin', async () => {
    await seedDocument({ id: 'd-pub', title: 'Fence guidelines' });
    await seedDocument({
      id: 'd-own',
      title: 'Fence survey results',
      visibility: 'homeowner',
    });
    await seedDocument({
      id: 'd-brd',
      title: 'Fence dispute notes',
      visibility: 'board',
    });

    const titlesFor = async (caller: Caller) =>
      rows(await html('fence', caller))
        .map((r) => r.title)
        .sort();
    expect(await titlesFor('unverified')).toEqual(['Fence guidelines']);
    expect(await titlesFor('homeowner')).toEqual([
      'Fence guidelines',
      'Fence survey results',
    ]);
    expect(await titlesFor('board')).toEqual([
      'Fence dispute notes',
      'Fence guidelines',
      'Fence survey results',
    ]);
  });

  it('lists a Tenant-Visible document for a tenant while both gates are on', async () => {
    await seedDocument({
      id: 'd-ten',
      title: 'Fence rules for renters',
      visibility: 'homeowner',
      tenantVisible: true,
    });
    expect(rows(await html('fence', 'tenant'))).toEqual([]);
    await enableTenantAccess();
    expect(rows(await html('fence', 'tenant')).map((r) => r.title)).toEqual([
      'Fence rules for renters',
    ]);
  });

  it('agrees with the endpoint for the same caller and query', async () => {
    await seedDocument({ id: 'd1', title: 'Pool rules', documentDate: '2024' });
    await seedDocument({
      id: 'd2',
      title: 'Pool hours',
      documentDate: '2025-06',
    });
    await seedAnnouncement({
      id: 'a1',
      title: 'Pool opens',
      publishOn: '2026-05-01',
    });
    await seedDocument({
      id: 'd3',
      title: 'Pool budget',
      visibility: 'homeowner',
    });

    const res = await GET({
      request: new Request('http://localhost/api/content/search?q=pool'),
      locals: { authContext: CALLERS.homeowner },
    } as unknown as Parameters<typeof GET>[0]);
    const fromEndpoint = ((await res.json()) as { results: Row[] }).results.map(
      ({ href, title }) => ({ href, title }),
    );

    expect(fromEndpoint).toHaveLength(4);
    expect(rows(await html('pool', 'homeowner'))).toEqual(fromEndpoint);
  });

  it('shows the field filled with the query, labelled for search', async () => {
    const page = await html('fence');
    const form = page.match(/<form role="search"[^>]*>/)?.[0] ?? '';
    expect(form).toContain('action="/search"');
    expect(form).toContain('method="get"');
    expect(page).toMatch(/<label[^>]*for="search-q"[^>]*>\s*Search the site/);
    expect(page).toMatch(/<input[^>]*id="search-q"[^>]*value="fence"/);
  });

  it('shows the field and no results list for an empty query', async () => {
    await seedDocument({ id: 'd1', title: 'Fence guidelines' });
    const page = await html(null);
    expect(page).toContain('id="search-q"');
    expect(rows(page)).toEqual([]);
    expect(page).not.toContain('Nothing matches');
  });

  it('offers the Popular chips on an empty search only (#735)', async () => {
    const empty = await html(null);
    expect(empty).toContain('Popular:');
    expect(empty).toContain(
      '<a class="site-search__chip" href="/search?q=Fence">Fence</a>',
    );
    expect(await html('fence')).not.toContain('Popular:');
  });

  it('says nothing matches, and suggests signing in to a visitor', async () => {
    const visitor = await html('zebra');
    expect(visitor).toContain(
      'Nothing matches “zebra”. Try a broader word, or',
    );
    expect(visitor).toContain('href="/documents"');
    expect(visitor).toContain('Homeowners can sign in to find more.');

    const homeowner = await html('zebra', 'homeowner');
    expect(homeowner).toContain('Nothing matches “zebra”.');
    expect(homeowner).not.toContain('Homeowners can sign in to find more.');
  });

  it('is kept out of search engines and caches', async () => {
    const res = await render('fence');
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await res.text()).toContain(
      '<meta name="robots" content="noindex">',
    );
  });

  it('lists at most 50 results', async () => {
    for (let i = 0; i < 55; i++) {
      await seedDocument({ id: `d${i}`, title: `Lantern notice ${i}` });
    }
    expect(rows(await html('lantern'))).toHaveLength(50);
  });
});

describe('/search and the Association Calendar (#740)', () => {
  it('lists an entry as an Event, linked to its month and anchor', async () => {
    const day = associationDay(3);
    await seedCalendarEntries([calendarEntry('pool1', 'Pool opening', day)]);

    const page = await html('pool');
    expect(rows(page)).toEqual([
      {
        href: `/calendar?month=${day.slice(0, 7)}&day=${day}#entry-pool1`,
        title: 'Pool opening',
      },
    ]);
    expect(page).toContain(
      '<span class="badge search-results__chip">Event</span>',
    );
  });

  it('shows no Event, and no error, with no calendar configured', async () => {
    // A copy left in KV is not read while no calendar ID is set.
    await env.KV.put(
      'calendar:entries',
      JSON.stringify({
        entries: [calendarEntry('pool1', 'Pool opening', associationDay(3))],
      }),
    );
    await seedDocument({ id: 'd1', title: 'Pool rules' });

    const res = await render('pool');
    expect(res.status).toBe(200);
    const page = await res.text();
    expect(rows(page).map((r) => r.title)).toEqual(['Pool rules']);
    expect(page).not.toContain('search-results__chip">Event<');
  });

  it('counts entries inside the 50-result cap', async () => {
    await seedCalendarEntries([
      calendarEntry('walk', 'Lantern walk', associationDay(3)),
    ]);
    for (let i = 0; i < 55; i++) {
      await seedDocument({ id: `d${i}`, title: `Lantern notice ${i}` });
    }

    const listed = rows(await html('lantern'));
    expect(listed).toHaveLength(50);
    expect(listed[0].title).toBe('Lantern walk');
  });
});

describe('/search over the rate limit', () => {
  const mutableEnv = env as unknown as Record<string, unknown>;
  const real = mutableEnv.SEARCH_RATE_LIMITER;
  afterEach(() => {
    mutableEnv.SEARCH_RATE_LIMITER = real;
  });

  it('answers 429 and says to try again in a minute', async () => {
    mutableEnv.SEARCH_RATE_LIMITER = {
      limit: async () => ({ success: false }),
    };
    await seedDocument({ id: 'd1', title: 'Fence guidelines' });

    const res = await render('fence');
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('60');
    const page = await res.text();
    expect(page).toContain('Try again in a minute.');
    expect(rows(page)).toEqual([]);
  });
});

describe('the 404 page', () => {
  it('links to Site Search', async () => {
    const page = await (
      await container()
    ).renderToString(NotFoundPage, {
      locals: locals('visitor'),
      request: new Request('http://localhost/no-such-page'),
    });
    expect(page).toMatch(/<a href="\/search"[^>]*>\s*Search the site\s*<\/a>/);
  });
});
