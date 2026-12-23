// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import react from '@astrojs/react';
import cloudflare from '@astrojs/cloudflare';

// Fonts are served from the site (#717, decided on #663), from the Latin files
// inside lockfile-pinned Fontsource packages. The build reads them from
// node_modules and never fetches a font. It uses the `local` provider pointed
// at those files: the npm provider reads local packages only as `file://` URLs,
// which Astro 7.4's font fetcher cannot read, and the Fontsource provider
// downloads from a CDN at build time. The CSS variables here feed
// `--font-display/body/mono` in src/styles/tokens.css.

/** Fontsource's Latin subset, as each package's `latin` face declares it. */
const LATIN = [
  'U+0000-00FF',
  'U+0131',
  'U+0152-0153',
  'U+02BB-02BC',
  'U+02C6',
  'U+02DA',
  'U+02DC',
  'U+0304',
  'U+0308',
  'U+0329',
  'U+2000-206F',
  'U+20AC',
  'U+2122',
  'U+2191',
  'U+2193',
  'U+2212',
  'U+2215',
  'U+FEFF',
  'U+FFFD',
];

/** One Latin font file from a Fontsource package, served as one face. */
function latinFace(
  /** @type {string} */ name,
  /** @type {string} */ cssVariable,
  /** @type {string} */ file,
  /** @type {string} */ weight,
  /** @type {string} */ generic,
) {
  return {
    provider: fontProviders.local(),
    name,
    cssVariable,
    display: /** @type {const} */ ('swap'),
    fallbacks: [generic],
    unicodeRange: /** @type {[string, ...string[]]} */ (LATIN),
    options: {
      variants:
        /** @type {[{ src: [string], weight: string, style: 'normal' }]} */ ([
          { src: [file], weight, style: 'normal' },
        ]),
    },
  };
}

export default defineConfig({
  site: 'https://ashebrookresidents.com',
  output: 'server',
  // `astro dev` and `astro preview` (docs/agents/workstation.md, "Ports"). 4321 is
  // also the only localhost origin auth trusts (src/server/auth/index.ts). Astro has
  // no fail-if-busy option: on a taken port it moves to the next one, where
  // sign-in is refused, so free 4321 rather than use the moved server.
  server: { port: 4321 },
  // Local D1, KV and R2 stay where Wrangler keeps them, so `npm run dev` reads the
  // database `npm run db:migrate:local` migrates. The adapter's default is
  // `.cloudflare/state`.
  adapter: cloudflare({ persistState: { path: '.wrangler/state' } }),
  integrations: [react()],
  fonts: [
    // Variable: weight 200-800 and the optical-size axis.
    latinFace(
      'Bricolage Grotesque',
      '--font-bricolage',
      '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-opsz-normal.woff2',
      '200 800',
      'sans-serif',
    ),
    latinFace(
      'Instrument Sans',
      '--font-instrument',
      '@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2',
      '400 700',
      'sans-serif',
    ),
    latinFace(
      'JetBrains Mono',
      '--font-jetbrains',
      '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2',
      '500',
      'monospace',
    ),
  ],
});
