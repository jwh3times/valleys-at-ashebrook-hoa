// #727: the home page as Main and Mobile draw it, with the seasonal hero.
// Rendered through the Astro Container API in the Workers runtime.
import { env, applyD1Migrations } from 'cloudflare:test';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import HomePage from '../../src/pages/index.astro';
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from '../../src/lib/types';
import { getDb } from '../../src/server/db/client';
import { announcements } from '../../src/server/db/schema';
import { callerContext } from './caller-context';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

afterEach(() => {
  vi.useRealTimers();
});

async function renderHome(
  site: Partial<SiteSettings> = {},
  authContext: unknown = null,
) {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  return container.renderToString(HomePage, {
    locals: {
      site: { ...DEFAULT_SITE_SETTINGS, ...site },
      authContext,
    } as unknown as App.Locals,
    request: new Request('http://localhost/'),
  });
}

describe('the seasonal hero', () => {
  it.each([
    ['2026-04-10T16:00:00Z', 'spring'],
    ['2026-07-04T16:00:00Z', 'summer'],
    ['2026-10-31T16:00:00Z', 'fall'],
    ['2026-01-20T16:00:00Z', 'winter'],
    // 03:00 UTC on March 1 is still February 28 in Raleigh.
    ['2026-03-01T03:00:00Z', 'winter'],
    // 05:00 UTC on March 1 is March 1 in Raleigh.
    ['2026-03-01T05:00:00Z', 'spring'],
  ])('at %s is %s, read from the Association Day', async (at, season) => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(at) });
    const html = await renderHome();
    expect(heroTag(html)).toContain(`data-season="${season}"`);
  });
});

describe('the hero copy', () => {
  const HEADING =
    '<h1 class="home-hero__title">Home, in the City of Oaks.</h1>';

  it('falls back to the resident heading and lede while the welcome copy is blank', async () => {
    const html = await renderHome({ welcomeHeading: '', welcomeBody: '' });
    expect(html).toContain(HEADING);
    expect(html).toContain(
      'Announcements, the community calendar and neighborhood documents for The Valleys at Ashebrook, gathered in one place by a neighbor.',
    );
  });

  it('falls back to the official lede in official mode', async () => {
    const html = await renderHome({
      officialMode: true,
      welcomeHeading: '  ',
      welcomeBody: '',
    });
    expect(html).toContain(HEADING);
    expect(html).toContain(
      'News from the board, the community calendar, governing documents and dues for every homeowner in The Valleys at Ashebrook.',
    );
    expect(html).not.toContain('gathered in one place by a neighbor');
  });

  it('reads the welcome copy the board entered', async () => {
    const html = await renderHome({
      welcomeHeading: 'Welcome home, neighbor.',
      welcomeBody: 'The pool opens Saturday.',
    });
    expect(html).toContain(
      '<h1 class="home-hero__title">Welcome home, neighbor.</h1>',
    );
    expect(html).toContain('The pool opens Saturday.');
    expect(html).not.toContain('Home, in the City of Oaks.');
  });

  it('ships blank welcome copy in the default settings, so the fallback shows', async () => {
    expect(DEFAULT_SITE_SETTINGS.welcomeHeading).toBe('');
    expect(DEFAULT_SITE_SETTINGS.welcomeBody).toBe('');
    expect(await renderHome()).toContain(HEADING);
  });
});

describe('the quick links', () => {
  it('opens announcements, documents, the calendar and the site’s contact on the resident site', async () => {
    const links = quickLinks(await renderHome({ officialMode: false }));
    expect(links).toEqual([
      ['/announcements', 'Announcements'],
      ['/documents', 'Find a document'],
      ['/calendar', 'Community calendar'],
      ['/contact', 'Contact'],
    ]);
  });

  it('puts paying dues first and contacts the board in official mode', async () => {
    const links = quickLinks(await renderHome({ officialMode: true }));
    expect(links).toEqual([
      ['/dues', 'Pay dues'],
      ['/documents', 'Find a document'],
      ['/calendar', 'Community calendar'],
      ['/contact', 'Contact the board'],
    ]);
  });
});

describe('the announcements preview', () => {
  beforeEach(async () => {
    const db = getDb(env);
    await db.delete(announcements);
    await db.insert(announcements).values([
      {
        id: 'ann-pool',
        title: 'Pool opens for the season',
        body: 'Bring your fob.',
        date: '2026-05-20',
        visibility: 'public',
      },
      {
        id: 'ann-trees',
        title: 'Tree crews on Oak Hollow Lane',
        body: 'Expect noise on Tuesday.',
        date: '2026-05-18',
        visibility: 'public',
      },
      {
        id: 'ann-budget',
        title: 'Draft budget for owners',
        body: 'Comments by June 1.',
        date: '2026-05-22',
        visibility: 'homeowner',
      },
      {
        id: 'ann-old',
        title: 'Spring yard sale',
        body: 'Thanks to everyone who came.',
        date: '2026-04-02',
        visibility: 'public',
      },
    ]);
  });

  it('shows a visitor the three newest public announcements, each opening its entry', async () => {
    const section = region(await renderHome(), 'Announcements');
    expect(section).toContain('href="/announcements#a-ann-pool"');
    expect(section).toContain('href="/announcements#a-ann-trees"');
    expect(section).toContain('href="/announcements#a-ann-old"');
    expect(section).not.toContain('Draft budget for owners');
    expect(section).toContain('>See all</a>');
  });

  it('shows a homeowner the owners’ announcement with its tier, in place of the oldest', async () => {
    const section = region(
      await renderHome({}, callerContext('u-owner', 'homeowner', ['lot-1'])),
      'Announcements',
    );
    expect(section).toContain('href="/announcements#a-ann-budget"');
    expect(section).toContain('Homeowners</span>');
    expect(section).not.toContain('Spring yard sale');
  });

  it('says so when there is nothing to show', async () => {
    await getDb(env).delete(announcements);
    const section = region(await renderHome(), 'Announcements');
    expect(section).toContain('No announcements yet.');
    expect(section).not.toContain('href="/announcements#');
  });
});

describe('the resource cards', () => {
  it('opens one library category per card, with no budgets card', async () => {
    const section = region(await renderHome(), 'Find what you need');
    const cards = [
      ...section.matchAll(
        /<a [^>]*href="([^"]*)"[^>]*>(?:(?!<\/a>)[\s\S])*?class="home-resource__title">([^<]*)</g,
      ),
    ].map(([, href, title]) => [href, title]);
    expect(cards).toEqual([
      ['/documents#c-governing-documents', 'Governing Documents'],
      ['/documents#c-policies', 'Policies'],
      ['/documents#c-forms', 'Forms'],
      ['/documents#c-faqs-how-to', 'FAQs &amp; How-To'],
      ['/documents#c-maps-deeds', 'Maps &amp; Deeds'],
    ]);
    expect(section).not.toContain('Budgets');
    expect(section).toContain('href="/documents"');
  });
});

describe('the For homeowners panel', () => {
  const TITLE = 'Own a home here? There’s more once you sign in.';

  /** The panel's items, in order. */
  function items(html: string): string[] {
    return [
      ...region(html, TITLE).matchAll(
        /<li class="home-owners__item">[\s\S]*?<\/svg>\s*([^<]*?)\s*<\/li>/g,
      ),
    ].map(([, label]) => label);
  }

  it('offers a signed-out visitor an account, and names only homeowner documents on the resident site', async () => {
    const html = await renderHome({ officialMode: false });
    const panel = region(html, TITLE);
    expect(items(html)).toEqual(['Homeowner documents']);
    expect(panel).toContain('href="/register"');
    expect(panel).toContain('href="/login"');
  });

  it('adds proxies in official mode, without lot records or ballots while their gates are off', async () => {
    const html = await renderHome({
      officialMode: true,
      lotRecordsEnabled: false,
      liveVotingEnabled: false,
    });
    expect(items(html)).toEqual(['Homeowner documents', 'Proxies']);
    // A phone joins the same items into one sentence, as Mobile draws it.
    expect(region(html, TITLE)).toContain(
      'Sign in for homeowner documents and proxies.',
    );
  });

  it('names lot records and online ballots once their gates are on', async () => {
    const html = await renderHome({
      officialMode: true,
      lotRecordsEnabled: true,
      liveVotingEnabled: true,
    });
    expect(items(html)).toEqual([
      'Homeowner documents',
      'Your lot’s records',
      'Proxies',
      'Online ballots',
    ]);
  });

  it('names no ballots on the resident site, even with live voting on', async () => {
    const html = await renderHome({
      officialMode: false,
      lotRecordsEnabled: true,
      liveVotingEnabled: true,
    });
    expect(items(html)).toEqual(['Homeowner documents']);
  });

  it('is not shown to someone signed in', async () => {
    const html = await renderHome(
      {},
      callerContext('u-owner', 'homeowner', ['lot-1']),
    );
    expect(html).not.toContain(TITLE);
  });
});

/** The section named by this label or heading, from its tag to its end. */
function region(html: string, label: string): string {
  let start = html.indexOf(`aria-label="${label}"`);
  if (start < 0) start = html.indexOf(`>${label}</h2>`);
  if (start < 0) return '';
  const from = html.lastIndexOf('<section', start);
  return html.slice(from, html.indexOf('</section>', start));
}

/** Each quick link's destination and title, in order. */
function quickLinks(html: string): Array<[string, string]> {
  const section = region(html, 'Quick links');
  return [
    ...section.matchAll(
      /<a [^>]*href="([^"]*)"[^>]*>(?:(?!<\/a>)[\s\S])*?class="home-action__title">([^<]*)</g,
    ),
  ].map(([, href, title]) => [href, title]);
}

/** The hero's opening tag, where its season is set. */
function heroTag(html: string): string {
  return html.match(/<section[^>]*class="home-hero[ "][^>]*>/)?.[0] ?? '';
}
