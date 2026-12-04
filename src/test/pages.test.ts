// @vitest-environment node
// The Astro Container API compiles .astro files with esbuild, which conflicts
// with jsdom's TextEncoder. This page test renders to a string, so run it in a
// plain Node environment instead of jsdom.
import { describe, it, expect } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import CalendarPage from '../pages/calendar.astro';
import PrivacyPage from '../pages/privacy.astro';
import { DEFAULT_SITE_SETTINGS } from '../lib/types';

// A page-level (integration) test: render a real Astro page through the
// container API and assert on the full HTML, including the shared layout.
// The Container API does not run middleware, so Astro.locals.site is
// whatever `locals` we pass in (or undefined, which the chrome falls back
// to DEFAULT_SITE_SETTINGS for).
// Pages render the src/components/ui wrappers, React components rendered on
// the server, so the container needs React's server renderer.
async function createContainer() {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  return container;
}

describe('calendar page', () => {
  it('renders the page heading and shared navigation in default mode', async () => {
    const container = await createContainer();
    const html = await container.renderToString(CalendarPage);

    expect(html).toContain('Community Calendar');
    // Shared header navigation from BaseLayout/Header.
    expect(html).toContain('href="/announcements"');
    expect(html).toContain('href="/contact"');
    // Dues is hidden in default (non-official) mode.
    expect(html).not.toContain('href="/dues"');
  });

  it('shows the dues nav link in official mode', async () => {
    const container = await createContainer();
    const html = await container.renderToString(CalendarPage, {
      // Only `site` matters for this render; the rest of App.Locals isn't
      // touched by the calendar page or shared chrome.
      locals: {
        site: { ...DEFAULT_SITE_SETTINGS, officialMode: true },
      } as App.Locals,
    });

    expect(html).toContain('href="/dues"');
  });

  // #721: a page not yet on a page template keeps legacy's centred sheet.
  it('still sits on the legacy sheet until its template ships', async () => {
    const container = await createContainer();
    const html = await container.renderToString(CalendarPage);
    expect(html).toMatch(/class="site-canvas"[^>]*>\s*<main class="site-main"/);
  });

  it('shows a setup notice when no calendar id is configured', async () => {
    const container = await createContainer();
    const html = await container.renderToString(CalendarPage);
    expect(html).toContain('Setup needed');
    // The text wraps around <code> across source lines; the spaces survive.
    const text = html.replace(/\s+/g, ' ');
    expect(text).toContain('Calendar ID as <code>PUBLIC_GOOGLE_CALENDAR_ID');
    expect(text).toContain('(see <code>SETUP.md</code>)');
  });
});

describe('privacy page', () => {
  it('names the resident operator and states the Google Limited Use terms', async () => {
    const container = await createContainer();
    const html = await container.renderToString(PrivacyPage);

    expect(html).toContain('Privacy policy');
    expect(html).toContain('not operated by the HOA');
    expect(html).toContain('Limited Use requirements');
    expect(html).toContain(
      'https://developers.google.com/terms/api-services-user-data-policy',
    );
    // Association-business features exist only in official mode.
    expect(html).not.toContain('Voting, proxies, and lot records');
    // Every page's footer links the policy.
    expect(html).toContain('href="/privacy"');
  });

  it('names the board and describes the voting features in official mode', async () => {
    const container = await createContainer();
    const html = await container.renderToString(PrivacyPage, {
      locals: {
        site: { ...DEFAULT_SITE_SETTINGS, officialMode: true },
      } as App.Locals,
    });

    expect(html).toContain('is operated by the Valleys at Ashebrook HOA board');
    expect(html).toContain('Voting, proxies, and lot records');
    expect(html).not.toContain('not operated by the HOA');
  });

  // #721: the Long text template, as the Privacy artboard draws it.
  it('lists every section under "On this page", each link landing on its section', async () => {
    const container = await createContainer();
    const html = await container.renderToString(PrivacyPage);

    const toc = html.match(
      /<nav[^>]*aria-label="On this page"[^>]*>([\s\S]*?)<\/nav>/,
    );
    expect(toc).not.toBeNull();
    const links = [
      ...toc![1].matchAll(/href="#([^"]+)"[^>]*>\s*([^<]*?)\s*<\/a>/g),
    ].map((m) => ({ id: m[1], label: m[2] }));
    const targets = links.map((link) => link.id);
    expect(targets).toEqual([
      'who',
      'collect',
      'cookies',
      'share',
      'google',
      'keep',
      'choices',
      'security',
      'children',
      'changes',
      'contact',
    ]);
    // Each link lands on its section and reads as that section's heading.
    for (const { id, label } of links) {
      const heading = html.match(
        new RegExp(`<section[^>]*id="${id}"[^>]*>\\s*<h2[^>]*>([^<]*)</h2>`),
      );
      expect(heading?.[1]).toBe(label);
    }
  });

  it('spans the window, without the legacy sheet', async () => {
    const container = await createContainer();
    const html = await container.renderToString(PrivacyPage);
    expect(html).not.toContain('site-canvas');
    expect(html).toMatch(/<main class="site-main site-main--template"/);
  });

  it('states its effective date in the lead under the title', async () => {
    const container = await createContainer();
    const html = await container.renderToString(PrivacyPage);

    // The page's own band, inside <main>, not the site header.
    const main = html.slice(html.indexOf('<main'));
    const band = main.match(/<header[^>]*>([\s\S]*?)<\/header>/)?.[1] ?? '';
    expect(band).toMatch(
      /<p[^>]*>What this site collects[^<]*Effective \d{1,2} [A-Z][a-z]+ \d{4}\.<\/p>/,
    );
  });

  it('opens with a breadcrumb home and the policy title', async () => {
    const container = await createContainer();
    const html = await container.renderToString(PrivacyPage);

    const crumbs = html.match(
      /<nav[^>]*aria-label="Breadcrumb"[^>]*>([\s\S]*?)<\/nav>/,
    );
    expect(crumbs).not.toBeNull();
    expect(crumbs![1]).toContain('href="/"');
    expect(crumbs![1]).toContain('Privacy');
    expect(html).toMatch(/<h1[^>]*>Privacy policy<\/h1>/);
  });
});
