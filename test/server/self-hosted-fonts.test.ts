// #717: the fonts are served from the site, so no page sends a visitor to
// Google Fonts, and /privacy no longer says it does. Rendered through the real
// Astro Container API, as a visitor would receive the page.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import HomePage from '../../src/pages/index.astro';
import PrivacyPage from '../../src/pages/privacy.astro';
import { DEFAULT_SITE_SETTINGS } from '../../src/lib/types';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

async function render(page: typeof HomePage, path: string): Promise<string> {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  const response = await container.renderToResponse(page, {
    locals: { site: DEFAULT_SITE_SETTINGS } as unknown as App.Locals,
    request: new Request(`http://localhost${path}`),
  });
  return response.text();
}

describe('self-hosted fonts', () => {
  it('loads no font or stylesheet from Google Fonts', async () => {
    const html = await render(HomePage, '/');
    expect(html).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  });

  it('preloads the body and display fonts only, from the site', async () => {
    const html = await render(HomePage, '/');
    const preloads = [
      ...html.matchAll(/<link rel="preload" href="([^"]+)" as="font"/g),
    ].map((m) => m[1]);
    // The Fonts API names each file after the face's CSS variable.
    expect(preloads.map((href) => href.match(/\/font-([a-z]+)-/)?.[1])).toEqual(
      ['instrument', 'bricolage'],
    );
    for (const href of preloads) expect(href).toMatch(/^\/_astro\/fonts\//);
  });

  it('serves each face in the Latin subset with swap and a metric-matched fallback', async () => {
    const html = await render(HomePage, '/');
    const faces = [...html.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(
      (m) => m[1],
    );
    const served = faces.filter((face) => face.includes('src: url('));
    const fallbacks = faces.filter((face) => face.includes('src: local('));
    expect(served).toHaveLength(3);
    for (const face of served) {
      expect(face).toMatch(/src: url\("\/_astro\/fonts\//);
      expect(face).toContain('font-display: swap');
      expect(face).toMatch(/unicode-range: U\+0000-00FF,/);
    }
    expect(fallbacks).toHaveLength(3);
    for (const face of fallbacks) expect(face).toMatch(/size-adjust: [\d.]+%/);
  });

  it('no longer tells visitors that Google receives their address for fonts', async () => {
    const html = await render(PrivacyPage, '/privacy');
    expect(html).not.toContain('Google Fonts');
    // The paragraph the fonts line sat in still renders (its calendar sentence
    // was rewritten when the page stopped embedding Google, #736).
    expect(html).toContain('The calendar page shows the');
  });
});
