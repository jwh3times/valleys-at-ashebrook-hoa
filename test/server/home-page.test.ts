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
import { associationDay, seedElection, seedMeeting } from './fixtures';
import { CALLERS, clearSearchTables } from './search-fixtures';
import { dayLabel, monthLabel } from '../../src/lib/calendar';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

afterEach(() => {
  vi.useRealTimers();
});

async function renderHome(
  site: Partial<SiteSettings> = {},
  authContext: unknown = null,
  search = '',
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
    request: new Request(`http://localhost/${search}`),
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

describe('photo mode (#742)', () => {
  const PHOTO = {
    id: '3f2c8a1e-5b7d-4c9a-8e21-6d4b0f9a7c13',
    alt: 'The entrance sign in spring',
    credit: 'A. Neighbor',
  };

  it('shows the stored photo in place of the seasonal art, with its alt text and credit', async () => {
    const html = await renderHome({ heroPhotoMode: true, heroPhoto: PHOTO });
    expect(heroTag(html)).toContain('data-season="photo"');
    expect(html).not.toContain('home-hero__art');
    const base = `/media/hero/${PHOTO.id}`;
    expect(html).toContain(
      `<source type="image/avif" srcset="${base}/400.avif 400w, ${base}/800.avif 800w, ${base}/1200.avif 1200w"`,
    );
    expect(html).toContain(
      `<source type="image/webp" srcset="${base}/400.webp 400w, ${base}/800.webp 800w, ${base}/1200.webp 1200w"`,
    );
    const img = html.match(/<picture>.*?<img[^>]*>/s)?.[0] ?? '';
    expect(img).toContain(`src="${base}/800.webp"`);
    expect(img).toContain(`alt="${PHOTO.alt}"`);
    expect(html).toContain('Photo by A. Neighbor');
  });

  it('names the place in the eyebrow, in day and dusk', async () => {
    const html = await renderHome({ heroPhotoMode: true, heroPhoto: PHOTO });
    expect(html).toContain(
      '<span class="home-hero__eyebrow-day">Raleigh, North Carolina</span>',
    );
    expect(html).toContain(
      '<span class="home-hero__eyebrow-dusk">Raleigh, North Carolina</span>',
    );
  });

  it('shows no credit line when the credit is blank', async () => {
    const html = await renderHome({
      heroPhotoMode: true,
      heroPhoto: { ...PHOTO, credit: '' },
    });
    expect(html).toContain('<picture');
    expect(html).not.toContain('Photo by');
  });

  it('renders the seasonal hero while no photo is stored', async () => {
    vi.useFakeTimers({
      toFake: ['Date'],
      now: Date.parse('2026-07-04T16:00:00Z'),
    });
    const html = await renderHome({ heroPhotoMode: true, heroPhoto: null });
    expect(heroTag(html)).toContain('data-season="summer"');
    expect(html).toContain('home-hero__art');
    expect(html).not.toContain('<picture');
    expect(html).toContain(
      '<span class="home-hero__eyebrow-day">Summer in the City of Oaks</span>',
    );
  });

  it('keeps the seasonal hero, and the stored photo unshown, while the switch is off', async () => {
    const html = await renderHome({ heroPhotoMode: false, heroPhoto: PHOTO });
    expect(heroTag(html)).not.toContain('data-season="photo"');
    expect(html).not.toContain('<picture');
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

describe('the hero search (#735)', () => {
  /** The hero's text column, where Main draws the search. */
  const hero = (html: string) =>
    html.match(/<div class="home-hero__text">[^]*?<\/astro-island>/)?.[0] ?? '';

  it('is a GET form to /search, so it submits without JavaScript', async () => {
    const html = hero(await renderHome());
    const form = html.match(/<form role="search"[^>]*>/)?.[0] ?? '';
    expect(form).toContain('action="/search"');
    expect(form).toContain('method="get"');
    expect(html).toMatch(/<label[^>]*for="hero-search"[^>]*>Search the site/);
    expect(html).toMatch(/<input[^>]*id="hero-search"[^>]*name="q"/);
    expect(html).toContain(
      'placeholder="Try “fence”, “covenants” or “minutes”"',
    );
    expect(html).toMatch(/<button type="submit"[^>]*>Search<\/button>/);
  });

  it('offers the default Popular chips, each a link to its search', async () => {
    expect(popularChips(await renderHome())).toEqual([
      ['/search?q=Fence', 'Fence'],
      ['/search?q=Budget', 'Budget'],
      ['/search?q=Minutes', 'Minutes'],
    ]);
  });

  it('offers the chips the board set', async () => {
    const html = await renderHome({ popularSearches: ['Pool hours'] });
    expect(popularChips(html)).toEqual([
      ['/search?q=Pool+hours', 'Pool hours'],
    ]);
  });

  it('hides the Popular line when the board cleared it', async () => {
    const html = await renderHome({ popularSearches: [] });
    expect(popularChips(html)).toEqual([]);
    expect(html).not.toContain('Popular:');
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
        publishOn: '2026-05-20',
        visibility: 'public',
        category: 'community',
      },
      {
        id: 'ann-trees',
        title: 'Tree crews on Oak Hollow Lane',
        body: 'Expect noise on Tuesday.',
        publishOn: '2026-05-18',
        visibility: 'public',
        category: 'general',
      },
      {
        id: 'ann-budget',
        title: 'Draft budget for owners',
        body: 'Comments by June 1.',
        publishOn: '2026-05-22',
        visibility: 'homeowner',
        category: 'meetings',
      },
      {
        id: 'ann-old',
        title: 'Spring yard sale',
        body: 'Thanks to everyone who came.',
        publishOn: '2026-04-02',
        visibility: 'public',
        category: 'community',
      },
      {
        id: 'ann-board',
        title: 'Retreat expense form',
        body: 'For board members only.',
        publishOn: '2026-05-25',
        visibility: 'board',
        category: 'forms',
      },
    ]);
  });

  /** The category tabs, in order, with the current one starred. */
  function tabs(html: string): string[] {
    const start = html.indexOf('aria-label="Announcement categories"');
    if (start < 0) return [];
    const nav = html.slice(start, html.indexOf('</nav>', start));
    return [...nav.matchAll(/<a [^>]*href="([^"]*)"([^>]*)>([^<]*)<\/a>/g)].map(
      ([, href, attrs, label]) =>
        `${label} ${href}${attrs.includes('aria-current="page"') ? ' *' : ''}`,
    );
  }

  it('offers each caller a tab only for each category with something they can read', async () => {
    expect(tabs(await renderHome())).toEqual([
      'All /#news *',
      'Community /?category=community#news',
      'General /?category=general#news',
    ]);
    expect(
      tabs(
        await renderHome({}, callerContext('u-owner', 'homeowner', ['lot-1'])),
      ),
    ).toEqual([
      'All /#news *',
      'Meetings /?category=meetings#news',
      'Community /?category=community#news',
      'General /?category=general#news',
    ]);
    const board = await renderHome(
      {},
      callerContext('u-board', 'board', []),
      '?category=forms',
    );
    expect(tabs(board)).toEqual([
      'All /#news',
      'Meetings /?category=meetings#news',
      'Forms /?category=forms#news *',
      'Community /?category=community#news',
      'General /?category=general#news',
    ]);
    expect(region(board, 'Announcements')).toContain(
      'href="/announcements#a-ann-board"',
    );
  });

  it('renders the category the URL names, with See all following it', async () => {
    const section = region(
      await renderHome({}, null, '?category=community'),
      'Announcements',
    );
    expect(tabs(section)).toContain('Community /?category=community#news *');
    expect(section).toContain('href="/announcements#a-ann-pool"');
    expect(section).toContain('href="/announcements#a-ann-old"');
    expect(section).not.toContain('Tree crews on Oak Hollow Lane');
    expect(section).toContain(
      'href="/announcements?category=community">See all</a>',
    );
    expect(section).toContain('class="badge category-badge">Community<');
  });

  it('filters a category before taking its three newest', async () => {
    // A homeowner reads four, and the spring yard sale is the oldest: it
    // falls outside All's three, but is one of Community's two.
    const section = region(
      await renderHome(
        {},
        callerContext('u-owner', 'homeowner', ['lot-1']),
        '?category=community',
      ),
      'Announcements',
    );
    expect(section).toContain('href="/announcements#a-ann-pool"');
    expect(section).toContain('href="/announcements#a-ann-old"');
  });

  it('shows All for an unknown category, or one the caller can read nothing in', async () => {
    for (const search of ['?category=events', '?category=meetings']) {
      const section = region(
        await renderHome({}, null, search),
        'Announcements',
      );
      expect(tabs(section)[0]).toBe('All /#news *');
      expect(section).not.toContain('Draft budget for owners');
      expect(section).toContain('href="/announcements">See all</a>');
    }
  });

  it('names the bare home page as canonical for a filtered view', async () => {
    expect(await renderHome({}, null, '?category=community')).toMatch(
      /<link rel="canonical" href="[^"]*\/">/,
    );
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
      ['/documents?category=Governing+Documents', 'Governing Documents'],
      ['/documents?category=Policies', 'Policies'],
      ['/documents?category=Forms', 'Forms'],
      ['/documents?category=FAQs+%26+How-To', 'FAQs &amp; How-To'],
      ['/documents?category=Maps+%26+Deeds', 'Maps &amp; Deeds'],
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

// #737: the month calendar and the hero chip, from the Community Calendar.
describe('the month calendar and the hero chip', () => {
  const mutableEnv = env as unknown as Record<string, unknown>;

  beforeEach(async () => {
    await clearSearchTables();
    await env.KV.delete('calendar:entries');
    await env.KV.delete('calendar:checked-at');
    // Unconfigured, whatever the machine's .env: no request leaves for Google.
    mutableEnv.PUBLIC_GOOGLE_CALENDAR_ID = '';
    delete mutableEnv.GOOGLE_CALENDAR_API_KEY;
  });

  /** The hero chip's markup, or '' when there is none. */
  function chip(html: string): string {
    const at = html.search(/class="home-hero__chip[ "]/);
    if (at < 0) return '';
    const from = html.lastIndexOf('<a', at);
    return html.slice(from, html.indexOf('</a>', at) + 4);
  }

  /** The home calendar's server HTML. */
  function grid(html: string): string {
    const from = html.indexOf('<section id="cal"');
    return from < 0 ? '' : html.slice(from, html.indexOf('</section>', from));
  }

  it('renders the month and day the URL names, each day a link, and that day’s items', async () => {
    const day = associationDay(40);
    const month = day.slice(0, 7);
    await seedMeeting('m-later', {
      title: 'Spring board meeting',
      date: day,
      visibility: 'public',
      status: 'approved',
      startTime: '7:00 PM',
      location: 'Clubhouse',
    });

    const html = await renderHome({}, null, `?month=${month}&day=${day}`);
    const cal = grid(html);

    expect(cal).toContain(
      `href="/?month=${month}&amp;day=${day}#cal" aria-label="${dayLabel(day)}, Spring board meeting" aria-current="true"`,
    );
    expect(cal).toContain(`>${monthLabel(month)}</h3>`);
    expect(cal).toContain('7:00 PM · Clubhouse');
    expect(cal).toContain(
      'href="/meetings/m-later" aria-label="Details: Spring board meeting"',
    );
    // An island hydrated once scrolled to, with its server HTML in place.
    expect(html).toMatch(
      /<astro-island[^>]*client="visible"[^>]*>\s*<section id="cal"/,
    );
  });

  it('shows this month and today for no query, or a month out of range', async () => {
    const today = associationDay(0);
    for (const search of ['', '?month=1999-01&day=1999-01-05']) {
      const cal = grid(await renderHome({}, null, search));
      expect(cal).toContain(`>${monthLabel(today.slice(0, 7))}</h3>`);
      expect(cal).toContain(
        `aria-label="${dayLabel(today)}, today" aria-current="true"`,
      );
    }
  });

  it('names the next item within thirty days in the hero, linked where it leads', async () => {
    const day = associationDay(3);
    await seedMeeting('m-soon', {
      title: 'Annual meeting',
      date: day,
      visibility: 'public',
      status: 'approved',
      startTime: '7:00 PM',
    });
    await seedMeeting('m-after', {
      title: 'Later meeting',
      date: associationDay(10),
      visibility: 'public',
      status: 'approved',
    });

    const hero = chip(await renderHome());

    expect(hero).toContain('href="/meetings/m-soon"');
    expect(hero).toContain(`${shortDay(day)} · in 3 days`);
    expect(hero).toContain('Annual meeting · 7:00 PM');
    expect(hero).not.toContain('Later meeting');
  });

  it('is hidden when nothing is on the calendar within thirty days', async () => {
    await seedMeeting('m-far', {
      title: 'Far meeting',
      date: associationDay(31),
      visibility: 'public',
      status: 'approved',
    });

    expect(chip(await renderHome())).toBe('');
  });

  it('never shows a board meeting to a visitor, in the chip or the grid', async () => {
    await seedMeeting('m-board', {
      title: 'Board work session',
      body: 'board',
      date: associationDay(1),
      visibility: 'board',
    });
    await seedMeeting('m-pub', {
      title: 'Public meeting',
      date: associationDay(5),
      visibility: 'public',
      status: 'approved',
    });

    const visitor = await renderHome();
    expect(chip(visitor)).toContain('Public meeting');
    expect(visitor).not.toContain('Board work session');

    const board = await renderHome({}, CALLERS.board);
    expect(chip(board)).toContain('Board work session');
    expect(chip(board)).toContain('href="/meetings/m-board"');
  });

  it('keeps the announcement tab in the calendar’s links, and the calendar’s month and day in the tabs', async () => {
    await getDb(env).insert(announcements).values({
      id: 'ann-pool',
      title: 'Pool opens for the season',
      body: 'Bring your fob.',
      publishOn: '2026-05-20',
      visibility: 'public',
      category: 'community',
    });
    const day = associationDay(40);
    const month = day.slice(0, 7);

    const html = await renderHome(
      {},
      null,
      `?category=community&month=${month}&day=${day}`,
    );

    expect(html).toContain(
      `href="/?category=community&amp;month=${month}&amp;day=${day}#news" aria-current="page"`,
    );
    expect(grid(html)).toContain(
      `href="/?category=community&amp;month=${month}&amp;day=${day}#cal"`,
    );
    // A month or day the calendar did not render is not carried.
    const unasked = await renderHome(
      {},
      null,
      '?category=community&month=1999-01',
    );
    expect(unasked).toContain('href="/?category=community#news"');
    // A day outside the month asked for: the calendar falls back to today,
    // which the URL never named, so the tabs carry the month alone.
    const thisMonth = associationDay(0).slice(0, 7);
    const strayDay = await renderHome(
      {},
      null,
      `?category=community&month=${thisMonth}&day=1999-01-05`,
    );
    expect(strayDay).toContain(
      `href="/?category=community&amp;month=${thisMonth}#news"`,
    );
  });
});

// #739: the phone "Next up" card, the soonest Upcoming meeting the caller can
// see, as Mobile draws it under the hero.
describe('the phone Next up card', () => {
  const mutableEnv = env as unknown as Record<string, unknown>;
  const CALENDAR_ID = 'association-calendar@example.test';

  beforeEach(async () => {
    await clearSearchTables();
    await env.KV.delete('calendar:entries');
    await env.KV.delete('calendar:checked-at');
    mutableEnv.PUBLIC_GOOGLE_CALENDAR_ID = '';
    delete mutableEnv.GOOGLE_CALENDAR_API_KEY;
  });

  /** The card's markup, or '' when there is none. */
  const card = (html: string) => region(html, 'Next meeting');

  /** The hero chip's opening tag, or '' when there is none. */
  const chipTag = (html: string) =>
    html.match(/<a class="home-hero__chip[ "][^>]*>/)?.[0] ?? '';

  it('shows the soonest Upcoming meeting, how far off it is, and its agenda', async () => {
    const day = associationDay(10);
    await seedMeeting('m-next', {
      title: 'Annual meeting',
      date: day,
      visibility: 'public',
      startTime: '7:00 PM',
      location: 'Clubhouse',
      agenda: 'Call to order\nBudget',
    });
    await seedMeeting('m-later', {
      title: 'Later meeting',
      date: associationDay(20),
      visibility: 'public',
    });
    await seedMeeting('m-past', {
      title: 'Past meeting',
      date: associationDay(-1),
      visibility: 'public',
    });

    const next = card(await renderHome());

    expect(next).toContain('In 10 days');
    expect(next).toContain('Annual meeting');
    expect(next).toContain('7:00 PM · Clubhouse');
    expect(next).toContain(
      `>${monthLabel(day.slice(0, 7)).slice(0, 3).toUpperCase()}<`,
    );
    expect(next).toContain(`>${Number(day.slice(8, 10))}<`);
    expect(next).toContain('href="/meetings/m-next#agenda"');
    expect(next).not.toContain('Add to calendar');
    expect(next).not.toContain('Later meeting');
    expect(next).not.toContain('Past meeting');
  });

  it.each([
    [0, 'Today'],
    [1, 'Tomorrow'],
  ])('labels a meeting %i days off as %s', async (offset, label) => {
    await seedMeeting('m-soon', {
      date: associationDay(offset),
      visibility: 'public',
    });

    expect(card(await renderHome())).toContain(`>${label}<`);
  });

  it('offers Add to calendar, and no Agenda, for a meeting linked to its Association Calendar entry with no agenda', async () => {
    mutableEnv.PUBLIC_GOOGLE_CALENDAR_ID = CALENDAR_ID;
    mutableEnv.GOOGLE_CALENDAR_API_KEY = 'test-calendar-key';
    const day = associationDay(4);
    await env.KV.put(
      'calendar:entries',
      JSON.stringify({
        entries: [
          {
            id: 'meet1',
            title: 'Google’s copy',
            start: `${day}T23:00:00Z`,
            end: `${day}T23:59:00Z`,
            allDay: false,
            location: null,
            description: null,
            meetLink: 'https://meet.google.com/abc-defg-hij',
          },
        ],
      }),
    );
    await env.KV.put('calendar:checked-at', new Date().toISOString());
    await seedMeeting('m-linked', {
      title: 'Budget meeting',
      date: day,
      visibility: 'public',
      startTime: '9 AM',
      calendarEntryId: 'meet1',
    });

    const next = card(await renderHome());

    expect(next).toContain('Budget meeting');
    // Google's time, and its Meet link standing in for a place.
    expect(next).not.toContain('9 AM');
    expect(next).toContain('Google Meet');
    expect(next).toMatch(
      /<a[^>]*href="https:\/\/www\.google\.com\/calendar\/event\?eid=[^"]+"[^>]*>\s*Add to calendar/,
    );
    expect(next).not.toContain('Agenda');
  });

  it('is hidden, and the hero chip shown on every screen, when no meeting is Upcoming', async () => {
    await seedMeeting('m-past', {
      title: 'Past meeting',
      date: associationDay(-1),
      visibility: 'public',
    });
    await seedElection('e-open', {
      title: 'Board election',
      electionDate: associationDay(3),
      status: 'open',
      visibility: 'public',
    });

    const html = await renderHome();

    expect(card(html)).toBe('');
    expect(chipTag(html)).not.toBe('');
    expect(chipTag(html)).not.toContain('home-hero__chip--beside-card');
  });

  it('hides the hero chip on a phone while the card is shown', async () => {
    await seedMeeting('m-next', {
      date: associationDay(2),
      visibility: 'public',
    });

    const html = await renderHome();

    expect(card(html)).not.toBe('');
    expect(chipTag(html)).toContain('home-hero__chip--beside-card');
  });

  it('never shows a visitor a board meeting', async () => {
    await seedMeeting('m-board', {
      title: 'Board work session',
      body: 'board',
      date: associationDay(1),
      visibility: 'board',
    });

    expect(card(await renderHome())).toBe('');
    expect(card(await renderHome({}, CALLERS.board))).toContain(
      'Board work session',
    );
  });
});

/** "Dec 9", as the chip shows a day. */
function shortDay(day: string): string {
  return `${monthLabel(day.slice(0, 7)).slice(0, 3)} ${Number(day.slice(8, 10))}`;
}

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

/** Each Popular chip's link and word, in order. */
function popularChips(html: string): Array<[string, string]> {
  return [
    ...html.matchAll(
      /<a class="site-search__chip" href="([^"]*)"[^>]*>([^<]*)<\/a>/g,
    ),
  ].map(([, href, word]) => [href.replaceAll('&amp;', '&'), word]);
}

/** The hero's opening tag, where its season is set. */
function heroTag(html: string): string {
  return html.match(/<section[^>]*class="home-hero[ "][^>]*>/)?.[0] ?? '';
}
