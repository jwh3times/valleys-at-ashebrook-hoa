// Day and dusk on the rendered page (#720, decided on #664). The server paints
// the first frame from the `__Host-color-scheme` cookie alone, with no blocking
// head script: the attribute on <html>, the toolbar colour, the Turnstile
// theme, the header control and the footer's "Use device setting". Rendered
// through the Astro Container API, as a visitor would receive the page.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import AboutPage from '../../src/pages/about.astro';
import PrivacyPage from '../../src/pages/privacy.astro';
import VerifyPropertyPage from '../../src/pages/verify-property.astro';
import { DEFAULT_SITE_SETTINGS } from '../../src/lib/types';

const mutableEnv = env as unknown as Record<string, unknown>;
const priorSiteKey = mutableEnv.TURNSTILE_SITE_KEY;

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
  // Cloudflare's documented always-pass test site key.
  mutableEnv.TURNSTILE_SITE_KEY = '1x00000000000000000000AA';
});

afterAll(() => {
  mutableEnv.TURNSTILE_SITE_KEY = priorSiteKey;
});

async function render(
  page: typeof PrivacyPage,
  path: string,
  cookie?: string,
): Promise<string> {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  const response = await container.renderToResponse(page, {
    locals: { site: DEFAULT_SITE_SETTINGS } as unknown as App.Locals,
    request: new Request(`http://localhost${path}`, {
      headers: cookie === undefined ? {} : { cookie },
    }),
  });
  return response.text();
}

const htmlTag = (html: string) => html.match(/<html[^>]*>/)![0];

/** The theme-color metas, as [content, media] pairs. */
function themeColors(html: string): [string, string | undefined][] {
  return [...html.matchAll(/<meta[^>]*name="theme-color"[^>]*>/g)].map(
    ([tag]) => [
      tag.match(/content="([^"]+)"/)![1]!,
      tag.match(/media="([^"]+)"/)?.[1],
    ],
  );
}

/** Every form in `html` that posts to the color-scheme route. */
function schemeForms(html: string): string[] {
  return [
    ...html.matchAll(
      /<form[^>]*action="\/api\/preferences\/color-scheme"[^>]*>[\s\S]*?<\/form>/g,
    ),
  ].map((m) => m[0]);
}

/** The visible names of the submit buttons in `form`, with their values. */
function buttons(form: string): [string, string][] {
  return [...form.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map(
    ([, attrs, inner]) => [
      (attrs!.match(/aria-label="([^"]+)"/)?.[1] ??
        inner!
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()) as string,
      attrs!.match(/value="([^"]+)"/)?.[1] ?? '',
    ],
  );
}

const DAY = '#f6f4ee';
const DUSK = '#0b1513';

describe('first paint from the color-scheme cookie', () => {
  it('follows the device with no cookie: no attribute, two theme colours', async () => {
    const html = await render(PrivacyPage, '/privacy');
    expect(htmlTag(html)).not.toContain('data-color-scheme');
    expect(themeColors(html)).toEqual([
      [DAY, '(prefers-color-scheme: light)'],
      [DUSK, '(prefers-color-scheme: dark)'],
    ]);
  });

  it('forces dusk for a saved dusk choice, with one theme colour', async () => {
    const html = await render(
      PrivacyPage,
      '/privacy',
      '__Host-color-scheme=dark',
    );
    expect(htmlTag(html)).toContain('data-color-scheme="dark"');
    expect(themeColors(html)).toEqual([[DUSK, undefined]]);
  });

  it('forces day for a saved day choice, with one theme colour', async () => {
    const html = await render(
      PrivacyPage,
      '/privacy',
      'other=1; __Host-color-scheme=light',
    );
    expect(htmlTag(html)).toContain('data-color-scheme="light"');
    expect(themeColors(html)).toEqual([[DAY, undefined]]);
  });

  it('treats an unrecognised cookie value as no choice', async () => {
    const html = await render(
      PrivacyPage,
      '/privacy',
      '__Host-color-scheme=purple',
    );
    expect(htmlTag(html)).not.toContain('data-color-scheme');
    expect(themeColors(html)).toHaveLength(2);
  });

  it('ignores a cookie without the __Host- prefix', async () => {
    const html = await render(PrivacyPage, '/privacy', 'color-scheme=dark');
    expect(htmlTag(html)).not.toContain('data-color-scheme');
  });

  it('runs no blocking script in the head', async () => {
    const html = await render(
      PrivacyPage,
      '/privacy',
      '__Host-color-scheme=dark',
    );
    const head = html.match(/<head>([\s\S]*?)<\/head>/i)![1]!;
    // Case-insensitive, as HTML tag names are: a `<SCRIPT>` must not slip by.
    for (const [tag] of head.matchAll(/<script\b[^>]*>/gi)) {
      expect(tag).toMatch(/type="module"/i);
    }
  });
});

describe('the Turnstile widget follows the scheme', () => {
  for (const [cookie, theme] of [
    [undefined, 'auto'],
    ['__Host-color-scheme=dark', 'dark'],
    ['__Host-color-scheme=light', 'light'],
    ['__Host-color-scheme=nope', 'auto'],
  ] as const) {
    it(`renders data-theme="${theme}" for ${cookie ?? 'no cookie'}`, async () => {
      const html = await render(VerifyPropertyPage, '/verify-property', cookie);
      const widget = html.match(/<div[^>]*class="cf-turnstile"[^>]*>/)?.[0];
      expect(widget, 'the Turnstile widget').toBeDefined();
      expect(widget).toContain(`data-theme="${theme}"`);
    });
  }
});

describe('the day/dusk control', () => {
  it('is a post form in the header with a day and a dusk button', async () => {
    const html = await render(AboutPage, '/about?from=footer');
    const header = html.match(/<header[\s\S]*?<\/header>/)![0];
    const [form] = schemeForms(header);
    expect(form, 'the header control').toBeDefined();
    expect(form).toMatch(/method="post"/);
    expect(buttons(form!)).toEqual([
      ['Switch to day', 'light'],
      ['Switch to dusk', 'dark'],
    ]);
    for (const [, attrs] of form!.matchAll(/<button([^>]*)>/g)) {
      expect(attrs).toMatch(/type="submit"/);
      expect(attrs).toMatch(/name="scheme"/);
      expect(attrs).not.toMatch(/aria-pressed/);
    }
    // Without JavaScript the route sends the browser back to this page.
    expect(form).toMatch(
      /<input[^>]*type="hidden"[^>]*name="return"[^>]*value="\/about\?from=footer"/,
    );
  });

  it('offers "Use device setting" in the footer only while a choice is saved', async () => {
    const footerOf = (html: string) =>
      html.match(/<footer[\s\S]*?<\/footer>/)![0];
    const reset = (html: string) =>
      schemeForms(footerOf(html)).find((f) => f.includes('value="system"'));

    const following = reset(await render(AboutPage, '/about'));
    expect(
      following,
      'the footer form is rendered for the script',
    ).toBeDefined();
    expect(following).toMatch(/<form[^>]*\shidden[\s>=]/);

    for (const scheme of ['light', 'dark']) {
      const chosen = reset(
        await render(AboutPage, '/about', `__Host-color-scheme=${scheme}`),
      );
      expect(chosen).toBeDefined();
      expect(chosen).not.toMatch(/<form[^>]*\shidden[\s>=]/);
      expect(buttons(chosen!)).toEqual([['Use device setting', 'system']]);
    }
  });
});

describe('/privacy', () => {
  it('names the color-scheme cookie and what it holds', async () => {
    const html = await render(PrivacyPage, '/privacy');
    expect(html.replace(/\s+/g, ' ')).toContain(
      'A third remembers whether you chose day or dusk, for up to a year, and holds nothing else.',
    );
  });
});
