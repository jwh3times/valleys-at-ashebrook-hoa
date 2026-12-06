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
      date: '2026-11-20',
      pinned: false,
      visibility: 'public',
      ...overrides,
    });
}

async function renderAs(role: 'visitor' | 'homeowner' | 'board') {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  return container.renderToString(AnnouncementsPage, {
    request: new Request('http://localhost/announcements'),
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
    await seed('newer', { date: '2026-11-30', title: 'Newer post' });
    await seed('pinned', {
      date: '2026-01-02',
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
  });
});
