// The redesign's contract step (#755, spec #715): the `legacy` cascade layer
// is gone and its old token names with it, so the site holds one styling
// system: tokens, base, components, templates and surfaces.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const INDEX = readFileSync('src/styles/index.css', 'utf8');

/** The pre-redesign stylesheet's token names, aliased until #755. */
const OLD_TOKENS = [
  'navy',
  'navy-deep',
  'canvas',
  'page-bg',
  'tint',
  'text',
  'text-body',
  'text-muted',
  'text-faint',
  'text-label',
  'on-navy',
  'on-navy-faint',
  'border',
  'border-soft',
  'border-input',
  'border-dashed',
  'success-bg',
  'success-border',
  'success-strong',
  'success-soft',
  'danger',
  'danger-bg',
  'dot',
  'radius-xs',
  'radius',
  'site-max',
  'gutter',
  'shadow-canvas',
];

/** Every stylesheet, page, component and module under `src/`. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(css|astro|tsx?)$/.test(entry.name) ? [path] : [];
  });
}

describe('one styling system (#755)', () => {
  it('orders the cascade without a legacy layer', () => {
    const order = INDEX.match(/^@layer ([^;]+);/m)?.[1];
    expect(order?.split(/,\s*/)).toEqual([
      'tokens',
      'base',
      'components',
      'templates',
      'surfaces',
    ]);
    expect(INDEX).not.toMatch(/legacy\.css|layer\(\s*legacy\s*\)/);
    expect(existsSync('src/styles/legacy.css')).toBe(false);
  });

  it('puts every imported stylesheet in a layer of that order', () => {
    const imports = [...INDEX.matchAll(/^@import\s+([^;]+);/gm)].map(
      ([, rest]) => rest,
    );
    expect(imports.length).toBeGreaterThan(0);
    for (const rest of imports) {
      expect(rest).toMatch(
        /layer\((tokens|base|components|templates|surfaces)\)$/,
      );
    }
  });

  it('references no old token name anywhere in the source', () => {
    const name = OLD_TOKENS.join('|');
    // A use (`var(--navy)`, `var(--navy, #123)`), a declaration
    // (`--navy: …`) or a quoted name (`setProperty('--navy', …)`), never a
    // longer name that starts the same way (`--color-text`, `--text-muted-x`).
    const pattern = new RegExp(
      `(?<![\\w-])--(${name})(?![\\w-])\\s*[:),'"\`]`,
      'g',
    );
    const found = sourceFiles('src').flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(pattern)].map(
        ([match]) => `${file}: ${match}`,
      ),
    );
    expect(found).toEqual([]);
  });
});
