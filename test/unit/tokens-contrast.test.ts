// The token stylesheet's promises (#717, decided on #663): every colour token
// is one `light-dark(day, dusk)` pair, and every pairing the canvas sheet
// promises meets WCAG 2.2 AA on both sides — 4.5:1 for text, 3:1 for non-text.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { THEME_COLOR } from '../../src/lib/color-scheme';

const TOKENS = readFileSync('src/styles/tokens.css', 'utf8');
const TEMPLATES = readFileSync('src/styles/templates.css', 'utf8');
const HOME = readFileSync('src/styles/home.css', 'utf8');

type Pair = { day: string; dusk: string };

/** Each `--color-*: light-dark(#day, #dusk)` declaration, by name. */
function colourTokens(css: string): Map<string, Pair> {
  const tokens = new Map<string, Pair>();
  const pattern =
    /(--color-[a-z-]+)\s*:\s*light-dark\(\s*(#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?)\s*,\s*(#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?)\s*\)/g;
  for (const [, name, day, dusk] of css.matchAll(pattern)) {
    tokens.set(name, { day, dusk });
  }
  return tokens;
}

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel(n >> 16) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255)
  );
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const SURFACES = ['bg', 'surface', 'surface-raised'];
/** The page's own text: headings, body copy, captions and links. */
const PAGE_TEXT = ['text-strong', 'text', 'text-muted', 'primary'];

/** Foreground on background, and the minimum ratio it promises. */
const TEXT: Array<[string, string]> = [
  ...PAGE_TEXT.flatMap((fg) =>
    SURFACES.map((bg): [string, string] => [fg, bg]),
  ),
  ['primary', 'primary-soft'],
  ['on-primary', 'primary'],
  ['accent-text', 'accent-soft'],
  // The hero chip's day on its amber (#737).
  ['on-accent', 'accent'],
  ...SURFACES.map((bg): [string, string] => ['accent-text', bg]),
  ['info', 'info-soft'],
  ...SURFACES.map((bg): [string, string] => ['info', bg]),
  ['danger-text', 'danger-soft'],
  ...SURFACES.map((bg): [string, string] => ['danger-text', bg]),
  ['on-danger', 'danger'],
  // The library's spreadsheet badge (#733).
  ['data-text', 'data-soft'],
  // components.css (#718): a button's label on its hover fill.
  ['on-primary', 'text-strong'],
  // components.css (#718): a chosen file's name and size on its tint, and a
  // selected filter chip.
  ['text-strong', 'primary-soft'],
  ['text', 'primary-soft'],
  ['bg', 'text-strong'],
  // The page band a template opens with (#768): its title, lead, breadcrumb
  // and links.
  ...PAGE_TEXT.map((fg): [string, string] => [fg, 'ground']),
  // The Form template's panel (#722): its heading and its text.
  ['on-art-strong', 'art'],
  ['on-art', 'art'],
  // The admin sidebar's band (#743): its links and group titles, and the
  // current page's link on its fill.
  ['on-band', 'band'],
  ['on-band-muted', 'band'],
  ['on-band-active', 'band-active'],
  // The sidebar's brand name on the band, and a panel page's "needs
  // JavaScript" notice on its tint.
  ['on-band-active', 'band'],
  ['text-strong', 'info-soft'],
];

// Input borders, button fills and the focus ring against what they sit on.
const NON_TEXT: Array<[string, string]> = [
  ...['border-strong', 'primary', 'danger', 'focus'].flatMap((fg) =>
    SURFACES.map((bg): [string, string] => [fg, bg]),
  ),
  // A mark drawn on a primary fill: the chosen candidate's tick and the
  // ballot receipt's icon (#726), and the admin checkbox's tick (#743). The
  // darker text-strong fill holds a mark at 3:1 too, though no rule draws one
  // there since the legacy layer's dark bands went (#755); its label pairing
  // above, a button's hover, holds 4.5:1.
  ['on-primary', 'primary'],
  ['on-primary', 'text-strong'],
  // components.css (#718): the switch's knob on its track, off and on; the
  // chosen file picker's border against its own tint; the error picker's icon.
  ['surface', 'border-strong'],
  ['surface', 'primary'],
  ['primary', 'primary-soft'],
  ['danger-text', 'danger-soft'],
  // The page band (#768): the focus ring and an input border on it.
  ['focus', 'ground'],
  ['border-strong', 'ground'],
  // The admin sidebar (#743): the focus ring on its band. A link's ring is
  // offset clear of its fill (`.admin-nav__link:focus-visible`), so it never
  // sits on band-active, against which day's ring is only 2.2:1.
  ['focus', 'band'],
];

const ALL = [
  'bg',
  'surface',
  'surface-raised',
  'ground',
  'text-strong',
  'text',
  'text-muted',
  'border',
  'border-strong',
  'primary',
  'primary-soft',
  'on-primary',
  'accent',
  'accent-soft',
  'accent-text',
  'on-accent',
  'accent-ring',
  'info',
  'info-soft',
  'danger',
  'danger-soft',
  'danger-text',
  'on-danger',
  'data-soft',
  'data-text',
  'focus',
  'scrim',
  'art',
  'on-art-strong',
  'on-art',
  'canopy-far',
  'canopy-back',
  'canopy-middle',
  'canopy-front',
  'canopy-glint',
  'band',
  'on-band',
  'on-band-muted',
  'band-active',
  'on-band-active',
];

const tokens = colourTokens(TOKENS);

function check(pairs: Array<[string, string]>, minimum: number) {
  const failures: string[] = [];
  for (const [fg, bg] of pairs) {
    const f = tokens.get(`--color-${fg}`);
    const b = tokens.get(`--color-${bg}`);
    if (!f || !b) {
      failures.push(`${fg} on ${bg}: token missing`);
      continue;
    }
    for (const side of ['day', 'dusk'] as const) {
      const ratio = contrast(f[side], b[side]);
      if (ratio < minimum) {
        failures.push(`${fg} on ${bg} (${side}): ${ratio.toFixed(2)}:1`);
      }
    }
  }
  return failures;
}

describe('colour tokens', () => {
  it('declares the full colour set, each as one light-dark pair', () => {
    expect([...tokens.keys()].sort()).toEqual(
      ALL.map((name) => `--color-${name}`).sort(),
    );
  });

  it('keeps every text pairing at 4.5:1 in day and dusk', () => {
    expect(check(TEXT, 4.5)).toEqual([]);
  });

  it('keeps every non-text pairing at 3:1 in day and dusk', () => {
    expect(check(NON_TEXT, 3)).toEqual([]);
  });

  it('computes contrast the way WCAG defines it', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
  });
});

describe('the home hero (#727)', () => {
  /** Each season's `--season-*` light-dark pairs, from its `[data-season]` rule. */
  function seasonPalettes(css: string): Map<string, Map<string, Pair>> {
    const palettes = new Map<string, Map<string, Pair>>();
    const rule = /\.home-hero\[data-season='([a-z]+)'\]\s*\{([^}]*)\}/g;
    const pair =
      /--season-([a-z0-9-]+)\s*:\s*light-dark\(\s*(#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?)\s*,\s*(#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?)\s*\)/g;
    for (const [, season, body] of css.matchAll(rule)) {
      const colours = new Map<string, Pair>();
      for (const [, name, day, dusk] of body.matchAll(pair)) {
        colours.set(name, { day, dusk });
      }
      palettes.set(season, colours);
    }
    return palettes;
  }

  const palettes = seasonPalettes(HOME);
  /** What the hero's text can sit on: the ground, and on a phone the street. */
  const STOPS = ['ground', 'street'];

  it('paints every season and photo mode, each with an opaque eyebrow and stops', () => {
    expect([...palettes.keys()].sort()).toEqual([
      'fall',
      // Photo mode (#742) has no art, but its eyebrow and text sit on its ground.
      'photo',
      'spring',
      'summer',
      'winter',
    ]);
    for (const colours of palettes.values()) {
      for (const name of ['eyebrow', ...STOPS]) {
        const { day, dusk } = colours.get(name) ?? { day: '', dusk: '' };
        expect(day).toMatch(/^#[0-9a-fA-F]{6}$/);
        expect(dusk).toMatch(/^#[0-9a-fA-F]{6}$/);
      }
    }
  });

  it('keeps each season’s eyebrow, heading and lede at 4.5:1 on its stops in day and dusk', () => {
    const failures: string[] = [];
    for (const [season, colours] of palettes) {
      const text: Array<[string, Pair | undefined]> = [
        ['eyebrow', colours.get('eyebrow')],
        ['heading', tokens.get('--color-text-strong')],
        ['lede', tokens.get('--color-text')],
      ];
      for (const stop of STOPS) {
        const bg = colours.get(stop);
        for (const [name, fg] of text) {
          if (!fg || !bg) {
            failures.push(`${season} ${name} on ${stop}: colour missing`);
            continue;
          }
          for (const side of ['day', 'dusk'] as const) {
            const ratio = contrast(fg[side], bg[side]);
            if (ratio < 4.5) {
              failures.push(
                `${season} ${name} on ${stop} (${side}): ${ratio.toFixed(2)}:1`,
              );
            }
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('declares the palettes only on the hero, and falls back to a neutral token at every use (#715)', () => {
    const declared = [...HOME.matchAll(/(--season-[a-z0-9-]+)\s*:/g)].length;
    const inRules = [...palettes.values()].reduce(
      (sum, colours) => sum + colours.size,
      0,
    );
    expect(declared).toBeGreaterThan(0);
    expect(declared).toBe(inRules);
    for (const css of [TOKENS, TEMPLATES]) {
      expect(css).not.toContain('--season-');
    }
    const uses = [...HOME.matchAll(/var\(--season-[a-z0-9-]+([,)])/g)];
    expect(uses.length).toBeGreaterThan(0);
    expect(uses.filter(([, next]) => next !== ',')).toEqual([]);
  });
});

describe('schemes and motion', () => {
  it('follows the device by default and lets the attribute force a side', () => {
    expect(TOKENS).toMatch(/:root\s*\{[^}]*color-scheme:\s*light dark/);
    expect(TOKENS).toMatch(
      /:root\[data-color-scheme='light'\]\s*\{\s*color-scheme:\s*light;/,
    );
    expect(TOKENS).toMatch(
      /:root\[data-color-scheme='dark'\]\s*\{\s*color-scheme:\s*dark;/,
    );
  });

  it('paints the browser toolbar in the header surface on both sides (#720)', () => {
    // The header's background is the surface the toolbar continues.
    const header = TEMPLATES.match(/\.site-header\s*\{([^}]*)\}/)?.[1];
    expect(header).toMatch(/background:\s*var\(--color-bg\);/);
    const bg = tokens.get('--color-bg');
    expect(THEME_COLOR).toEqual({ light: bg?.day, dark: bg?.dusk });
  });

  // The artboards paint a page's band in their own `ground`, which by day is
  // the sheet's surface2 and at dusk a step above the page (#768).
  it('paints the page band in the canvas ground on both sides (#768)', () => {
    expect(tokens.get('--color-ground')).toEqual({
      day: '#eef1eb',
      dusk: '#0f1b18',
    });
    const band = TEMPLATES.match(/\.page-band\s*\{([^}]*)\}/)?.[1];
    expect(band).toMatch(/background:\s*var\(--color-ground\);/);
  });

  it('prints in day whatever the scheme on screen (#720)', () => {
    const print = TOKENS.match(/@media print\s*\{([\s\S]*?)\n\}/)?.[1];
    expect(print).toBeDefined();
    // Both selectors, so a forced dusk is overridden as well as the device.
    expect(print).toMatch(
      /:root,\s*:root\[data-color-scheme\]\s*\{\s*color-scheme:\s*light;/,
    );
  });

  it('zeroes every motion token under reduced motion', () => {
    const motion = [...TOKENS.matchAll(/(--motion-[a-z-]+)\s*:/g)].map(
      (m) => m[1],
    );
    expect(motion.length).toBeGreaterThan(0);
    const reduced = TOKENS.match(
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*:root\s*\{([^}]*)\}/,
    );
    expect(reduced).not.toBeNull();
    for (const name of new Set(motion)) {
      expect(reduced?.[1]).toMatch(new RegExp(`${name}:\\s*0s;`));
    }
  });
});
