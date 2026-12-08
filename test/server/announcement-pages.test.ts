// Page-level tests for /announcements on the List template (#723), rendered
// through the Astro Container API inside the Workers runtime, as
// meeting-pages.test.ts explains.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import { getDb } from '../../src/server/db/client';
import { announcements } from '../../src/server/db/schema';
import AnnouncementsPage from '../../src/pages/announcements.astro';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

beforeEach(async () => {
  await getDb(env).delete(announcements);
});

async function seed(id: string, overrides: Record<string, unknown> = {}) {
  await getDb(env)
    .insert(announcements)
    .values({
      id,
      title: `Announcement ${id}`,
      body: `Body text for ${id}.`,
      publishOn: '2026-11-20',
      pinned: false,
      visibility: 'public',
      category: 'general',
      ...overrides,
    });
}

async function renderAs(role: 'visitor' | 'homeowner' | 'board', search = '') {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  return container.renderToString(AnnouncementsPage, {
    request: new Request(`http://localhost/announcements${search}`),
    locals:
      role === 'visitor'
        ? undefined
        : ({
            authContext: { userId: 'u', contentTier: role, lotIds: [] },
          } as unknown as App.Locals),
  });
}

describe('/announcements', () => {
  it('opens with the List band: a breadcrumb home and the page title', async () => {
    const html = await renderAs('visitor');
    expect(html).toMatch(
      /<nav[^>]*aria-label="Breadcrumb"[^>]*>[\s\S]*?href="\/"[\s\S]*?Announcements[\s\S]*?<\/nav>/,
    );
    expect(html).toMatch(/<h1 class="page-band__title">Announcements<\/h1>/);
  });

  it('anchors each announcement as a-<id>, so a search result or a shared link lands on it', async () => {
    await seed('pool', { title: 'Pool closes for the season' });
    await seed('trash', { title: 'Trash pickup moves to Tuesday' });
    const html = await renderAs('visitor');
    expect(html).toMatch(/id="a-pool"[\s\S]*?Pool closes for the season/);
    expect(html).toMatch(/id="a-trash"[\s\S]*?Trash pickup moves to Tuesday/);
  });

  it('counts the announcements the caller can read', async () => {
    await seed('one');
    await seed('two');
    await seed('members', { visibility: 'homeowner' });
    expect(await renderAs('visitor')).toMatch(
      /class="list-page__count"[^>]*>[\s\S]*?2 announcements/,
    );
    expect(await renderAs('homeowner')).toMatch(
      /class="list-page__count"[^>]*>[\s\S]*?3 announcements/,
    );
  });

  it('shows a homeowner post to a homeowner with a Homeowners badge, and never to a visitor', async () => {
    await seed('members', {
      visibility: 'homeowner',
      title: 'Homeowner budget meeting',
    });
    const homeowner = await renderAs('homeowner');
    expect(homeowner).toMatch(
      /id="a-members"[\s\S]*?tier-badge--homeowner[^>]*>Homeowners</,
    );
    const visitor = await renderAs('visitor');
    expect(visitor).not.toContain('Homeowner budget meeting');
    expect(visitor).not.toContain('id="a-members"');
  });

  it('marks a pinned post, and puts it first', async () => {
    await seed('newer', { publishOn: '2026-11-30', title: 'Newer post' });
    await seed('pinned', {
      publishOn: '2026-01-02',
      pinned: true,
      title: 'Pinned post',
    });
    const html = await renderAs('visitor');
    expect(html).toMatch(/id="a-pinned"[\s\S]*?Pinned<[\s\S]*?id="a-newer"/);
  });

  it('says so when there is nothing to read', async () => {
    const html = await renderAs('visitor');
    expect(html).toContain('No announcements yet');
    expect(html).not.toContain('class="list-page__count"');
    // No filter to offer: a Category group would hold only All.
    expect(html).not.toContain('>Category</p>');
  });

  it('names each announcement’s category', async () => {
    await seed('form', { category: 'forms', title: 'New fence form' });
    expect(await renderAs('visitor')).toMatch(
      /id="a-form"[\s\S]*?class="badge category-badge">Forms</,
    );
  });
});

describe('/announcements?category=', () => {
  beforeEach(async () => {
    await seed('minutes-old', {
      category: 'meetings',
      publishOn: '2026-01-05',
      pinned: true,
      title: 'Annual meeting minutes',
    });
    await seed('minutes-new', {
      category: 'meetings',
      publishOn: '2026-11-25',
      title: 'November board minutes',
    });
    await seed('form', {
      category: 'forms',
      publishOn: '2026-11-28',
      title: 'New fence form',
    });
    await seed('owners', {
      category: 'community',
      visibility: 'homeowner',
      title: 'Owners’ picnic sign-up',
    });
    await seed('board', {
      category: 'general',
      visibility: 'board',
      title: 'Board-only notice',
    });
  });

  /** The Category filter's links, in order, with the current one starred. */
  function categoryLinks(html: string): string[] {
    const start = html.indexOf('>Category</p>');
    const group = html.slice(start, html.indexOf('</ul>', start));
    // Each link holds its label and, since #733, its count.
    return [
      ...group.matchAll(/<a [^>]*href="([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g),
    ].map(([, href, attrs, inner]) => {
      const label = /list-page__filter-label">([^<]*)</.exec(inner)?.[1] ?? '';
      return `${label.trim()} ${href}${attrs.includes('aria-current="page"') ? ' *' : ''}`;
    });
  }

  it('shows only that category, pinned first, with the filter marked', async () => {
    const html = await renderAs('visitor', '?category=meetings');
    expect(html).toMatch(/id="a-minutes-old"[\s\S]*?id="a-minutes-new"/);
    expect(html).not.toContain('New fence form');
    expect(html).toMatch(
      /class="list-page__count"[^>]*>[\s\S]*?2 announcements/,
    );
    expect(categoryLinks(html)).toEqual([
      'All /announcements',
      'Meetings /announcements?category=meetings *',
      'Forms /announcements?category=forms',
    ]);
  });

  it('shows All for a category it does not know', async () => {
    const html = await renderAs('visitor', '?category=events');
    expect(html).toContain('New fence form');
    expect(html).toContain('November board minutes');
    expect(categoryLinks(html)[0]).toBe('All /announcements *');
  });

  it('points every filtered view’s canonical link at the bare page', async () => {
    for (const search of ['', '?category=forms', '?category=events']) {
      expect(await renderAs('visitor', search)).toMatch(
        /<link rel="canonical" href="[^"]*\/announcements">/,
      );
    }
  });

  it('offers each caller only the categories they can read', async () => {
    expect(categoryLinks(await renderAs('visitor'))).toEqual([
      'All /announcements *',
      'Meetings /announcements?category=meetings',
      'Forms /announcements?category=forms',
    ]);
    expect(categoryLinks(await renderAs('homeowner'))).toEqual([
      'All /announcements *',
      'Meetings /announcements?category=meetings',
      'Forms /announcements?category=forms',
      'Community /announcements?category=community',
    ]);
    expect(categoryLinks(await renderAs('board'))).toEqual([
      'All /announcements *',
      'Meetings /announcements?category=meetings',
      'Forms /announcements?category=forms',
      'Community /announcements?category=community',
      'General /announcements?category=general',
    ]);
  });

  it('shows All to a caller who opens a category they can read nothing in', async () => {
    const html = await renderAs('visitor', '?category=community');
    expect(html).not.toContain('Owners’ picnic sign-up');
    expect(html).toContain('New fence form');
    expect(categoryLinks(html)[0]).toBe('All /announcements *');
  });
});
