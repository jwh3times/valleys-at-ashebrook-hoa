// #511: what the public pages say once the board adopts the site. Rendered
// through the real Astro Container API so the assertions see the page a visitor
// would, including the 404 status `Astro.rewrite('/404')` produces. The tests
// with official mode off pass on the old code by design: they guard what the
// resident site must keep saying.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import AboutPage from '../../src/pages/about.astro';
import HomePage from '../../src/pages/index.astro';
import NotFoundPage from '../../src/pages/404.astro';
import Footer from '../../src/components/Footer.astro';
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from '../../src/lib/types';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

async function makeContainer() {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  container.insertPageRoute('/404', NotFoundPage);
  return container;
}

function localsFor(site: Partial<SiteSettings>) {
  return {
    site: { ...DEFAULT_SITE_SETTINGS, ...site },
  } as unknown as App.Locals;
}

async function renderAbout(site: Partial<SiteSettings>) {
  const container = await makeContainer();
  return container.renderToResponse(AboutPage, {
    locals: localsFor(site),
    request: new Request('http://localhost/about'),
  });
}

describe('/about', () => {
  it('answers the generic 404 in official mode while the board has written nothing', async () => {
    const res = await renderAbout({ officialMode: true, aboutBody: '' });
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain('Page not found');
    expect(html).not.toContain('not affiliated');
    expect(html).not.toContain('does not own or control');
    expect(html).not.toContain('personal accounts');
    expect(html).not.toContain('management company');
    expect(html).not.toMatch(/independent/i);
    expect(html).not.toMatch(/resident-run/i);
  });

  it('treats whitespace-only text as nothing written', async () => {
    const res = await renderAbout({ officialMode: true, aboutBody: ' \n\n ' });
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('Page not found');
  });

  it("shows the board's own text in official mode, described without the resident wording", async () => {
    const res = await renderAbout({
      officialMode: true,
      aboutBody: 'Written by the board.\n\nSecond paragraph.',
    });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('Written by the board.');
    expect(html).toContain('Second paragraph.');
    expect(html).not.toContain('not affiliated');
    expect(html).not.toMatch(/independent/i);
    expect(html).not.toMatch(/resident-run/i);
  });

  it('keeps the built-in resident text when official mode is off', async () => {
    const res = await renderAbout({ officialMode: false, aboutBody: '' });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(
      'not affiliated with, endorsed by, or operated by the Valleys at Ashebrook HOA',
    );
    expect(html).toContain('independent, resident-run site');
  });

  it('shows a saved override when official mode is off', async () => {
    const res = await renderAbout({
      officialMode: false,
      aboutBody: 'Resident override.',
    });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('Resident override.');
    expect(html).not.toContain('not affiliated');
    expect(html).toContain('independent, resident-run site');
  });
});

// #721: /about and the 404 use the Long text template, opening with a
// breadcrumb home. Neither has sections, so neither lists "On this page".
function breadcrumb(html: string) {
  return html.match(
    /<nav[^>]*aria-label="Breadcrumb"[^>]*>([\s\S]*?)<\/nav>/,
  )?.[1];
}

describe('the Long text template on /about and the 404', () => {
  it('opens /about with a breadcrumb home and no section list', async () => {
    const res = await renderAbout({ officialMode: false, aboutBody: '' });
    const html = await res.text();
    const crumbs = breadcrumb(html);
    expect(crumbs).toContain('href="/"');
    expect(crumbs).toContain('About');
    expect(html).toMatch(/<h1[^>]*>About this site<\/h1>/);
    expect(html).not.toContain('aria-label="On this page"');
  });

  it('gives the 404 a breadcrumb and a way home', async () => {
    const res = await renderAbout({ officialMode: true, aboutBody: '' });
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(breadcrumb(html)).toContain('href="/"');
    expect(html).toMatch(/<h1[^>]*>Page not found<\/h1>/);
    expect(html).toMatch(
      /<main[\s\S]*<a[^>]*href="\/"[^>]*>[^<]*Back to the home page[\s\S]*<\/main>/,
    );
    expect(html).not.toContain('aria-label="On this page"');
  });
});

// The site footer as the canvas draws it (#719): Neighborhood, Governance and
// This site columns, a note, and a closing row. Its copy follows the mode
// (#676): the resident note is the disclaimer and the resident tagline
// follows the closing row; official mode names the association instead and
// carries no tagline. The About link appears exactly when /about exists
// (#517), so a board-written About page is reachable after adoption.
describe('site footer', () => {
  async function renderFooter(site: Partial<SiteSettings>) {
    const container = await makeContainer();
    return container.renderToString(Footer, { locals: localsFor(site) });
  }

  /** The [label, href] pairs of the footer column named `label`. */
  function column(html: string, label: string): [string, string][] {
    const nav = html.match(
      new RegExp(`<nav[^>]*aria-label="${label}"[^>]*>([\\s\\S]*?)</nav>`),
    );
    expect(nav, `a "${label}" column`).not.toBeNull();
    return [
      ...nav![1]!.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g),
    ].map((m) => [m[2]!.trim(), m[1]!]);
  }

  const OFFICIAL_NOTE =
    'The official website of Valleys at Ashebrook Homeowners Association, Inc., Raleigh, North Carolina.';
  const TAGLINE = 'Kept by a neighbor, for neighbors.';
  const DISCLAIMER =
    'Not affiliated with, endorsed by, or operated by the Valleys at Ashebrook HOA';

  it('has the Neighborhood, Governance and This site columns in resident mode', async () => {
    const html = await renderFooter({ officialMode: false, aboutBody: '' });
    expect(column(html, 'Neighborhood')).toEqual([
      ['Announcements', '/announcements'],
      ['Calendar', '/calendar'],
      ['Documents', '/documents'],
    ]);
    expect(column(html, 'Governance')).toEqual([
      ['Meetings', '/meetings'],
      ['Resolutions', '/resolutions'],
      ['Elections', '/elections'],
    ]);
    expect(column(html, 'This site')).toEqual([
      ['About', '/about'],
      ['Contact', '/contact'],
      ['Privacy', '/privacy'],
    ]);
  });

  it('carries the disclaimer and the resident tagline in resident mode', async () => {
    const html = await renderFooter({ officialMode: false, aboutBody: '' });
    expect(html).toContain(DISCLAIMER);
    expect(html).toContain(TAGLINE);
    expect(html).not.toContain('Homeowners Association, Inc.');
  });

  it("shows the board's disclaimer text in resident mode when it has written one", async () => {
    const html = await renderFooter({
      officialMode: false,
      disclaimerText: 'A neighbor runs this site.',
    });
    expect(html).toContain('A neighbor runs this site.');
    expect(html).not.toContain(DISCLAIMER);
    expect(html).toContain(TAGLINE);
  });

  it('names the association in official mode, with no tagline and no disclaimer', async () => {
    const html = await renderFooter({
      officialMode: true,
      aboutBody: 'Written by the board.',
    });
    expect(html).toContain(OFFICIAL_NOTE);
    expect(html).not.toContain(TAGLINE);
    expect(html).not.toContain('Not affiliated');
    expect(html).not.toMatch(/independent site/i);
  });

  it("adds Dues to the Neighborhood column and links the board's About page in official mode", async () => {
    const html = await renderFooter({
      officialMode: true,
      aboutBody: 'Written by the board.',
    });
    expect(column(html, 'Neighborhood')).toEqual([
      ['Announcements', '/announcements'],
      ['Calendar', '/calendar'],
      ['Documents', '/documents'],
      ['Dues', '/dues'],
    ]);
    expect(column(html, 'This site')).toEqual([
      ['About', '/about'],
      ['Contact', '/contact'],
      ['Privacy', '/privacy'],
    ]);
  });

  it.each([
    ['blank', ''],
    ['whitespace-only', ' \n\n '],
  ])(
    'has no About link in official mode while the board text is %s, since the page would 404',
    async (_label, aboutBody) => {
      const html = await renderFooter({ officialMode: true, aboutBody });
      expect(column(html, 'This site')).toEqual([
        ['Contact', '/contact'],
        ['Privacy', '/privacy'],
      ]);
      expect(html).not.toContain('href="/about"');
    },
  );

  // The phone footer hides the name's line break, so a space must stand
  // beside it or the name reads "The Valleysat Ashebrook".
  it('keeps a space in the name where the phone layout hides its line break', async () => {
    const html = await renderFooter({ officialMode: false });
    const name = html.match(
      /<span class="site-footer__name"[^>]*>([\s\S]*?)<\/span>/,
    );
    expect(name).not.toBeNull();
    expect(name![1]).toMatch(/<br\s*\/?>/);
    expect(
      name![1]!
        .replace(/<br\s*\/?>/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    ).toBe('The Valleys at Ashebrook');
  });

  // #525: Astro drops a line-break-only gap between text and an element, so
  // the closing row is checked with whitespace collapsed as a browser would.
  it.each([
    ['resident', { officialMode: false }, 'The Valleys at Ashebrook Residents'],
    ['official', { officialMode: true }, 'Valleys at Ashebrook HOA'],
  ] as const)(
    'closes with the year, the name and the place in %s mode',
    async (_mode, site, name) => {
      const html = (await renderFooter(site)).replace(/\s+/g, ' ');
      const year = new Date().getFullYear();
      expect(html).toContain(
        `&copy; ${year} ${name} &middot; Raleigh, North Carolina`,
      );
    },
  );
});

// #727 redrew the tile as home's first quick link, "Pay dues".
describe('home page dues link', () => {
  async function renderHome(site: Partial<SiteSettings>) {
    const container = await makeContainer();
    return container.renderToString(HomePage, {
      locals: localsFor(site),
      request: new Request('http://localhost/'),
    });
  }

  it('names no payment method in official mode, and still links to /dues', async () => {
    const html = await renderHome({ officialMode: true });
    expect(html).not.toMatch(/paypal|venmo|zelle/i);
    expect(html).toContain('Pay dues');
    expect(html).toContain('href="/dues"');
  });

  it("names the association by its legal name in the home page's description in official mode", async () => {
    const html = await renderHome({ officialMode: true });
    const description = html.match(
      /<meta name="description" content="([^"]*)"/,
    );
    expect(description?.[1]).toContain(
      'Valleys at Ashebrook Homeowners Association, Inc.',
    );
  });

  it('has no dues link when official mode is off', async () => {
    const html = await renderHome({ officialMode: false });
    expect(html).not.toContain('Pay dues');
    expect(html).not.toContain('href="/dues"');
  });
});
