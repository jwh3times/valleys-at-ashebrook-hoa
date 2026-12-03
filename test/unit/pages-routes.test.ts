import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  addedFindings,
  newFindings,
  parseKnownList,
  screenshotRoutes,
  staleFindings,
} from '../../test/pages/findings';
import { ROUTES, scansFor } from '../../test/pages/routes';

/** Every page file: `.astro`, `.md` and `.mdx` under `root`, minus its `api/`. */
function pageFiles(root = 'src/pages', dir = root): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return relative(root, path).replace(/\\/g, '/') === 'api'
        ? []
        : pageFiles(root, path);
    }
    return /\.(astro|mdx?)$/.test(entry.name) ? [path.replace(/\\/g, '/')] : [];
  });
}

describe('finding page files', () => {
  it('finds nested pages and skips the API folder and endpoints', () => {
    const root = mkdtempSync(join(tmpdir(), 'pages-routes-'));
    try {
      for (const file of [
        'index.astro',
        'guide.md',
        'sitemap.xml.ts',
        'meetings/[id].astro',
        'api/stray.astro',
        'api/admin/route.ts',
      ]) {
        mkdirSync(dirname(join(root, file)), { recursive: true });
        writeFileSync(join(root, file), '');
      }
      const found = pageFiles(root).map((f) =>
        relative(root, f).replace(/\\/g, '/'),
      );
      expect(found.sort()).toEqual([
        'guide.md',
        'index.astro',
        'meetings/[id].astro',
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('the pages check route list', () => {
  it('names a sample URL for every page file', () => {
    const listed = new Set(ROUTES.map((route) => route.file));
    const missing = pageFiles().filter((file) => !listed.has(file));
    expect(
      missing,
      'Add these page files to test/pages/routes.ts, with a sample URL',
    ).toEqual([]);
  });

  it('lists no page file that does not exist', () => {
    const files = new Set(pageFiles());
    expect(ROUTES.map((r) => r.file).filter((f) => !files.has(f))).toEqual([]);
  });

  it('lists each page file once', () => {
    const files = ROUTES.map((r) => r.file);
    expect(files.filter((f, i) => files.indexOf(f) !== i)).toEqual([]);
  });

  it('gives every dynamic route a concrete URL', () => {
    const unfilled = ROUTES.filter((r) => !/^\/[^[\]]*$/.test(r.url));
    expect(unfilled.map((r) => r.file)).toEqual([]);
  });

  it('scans every route as someone in some pass', () => {
    const idle = ROUTES.filter(
      (r) => r.callers.length === 0 || r.passes.length === 0,
    );
    expect(idle.map((r) => r.file)).toEqual([]);
  });

  it('scans the flag-sensitive pages in the flags-on pass', () => {
    const flagged = scansFor('flags').map(({ route }) => route.url);
    for (const url of ['/', '/dues', '/proxies', '/elections', '/vote']) {
      expect(flagged).toContain(url);
    }
  });

  it('scans /admin as a board admin', () => {
    const admin = ROUTES.find((r) => r.url === '/admin');
    expect(admin?.callers).toEqual(['board']);
  });
});

describe('the known-violations list', () => {
  const known = [{ page: '/login', rule: 'label' }];

  it('parses as page × rule rows', () => {
    expect(() =>
      parseKnownList(readFileSync('test/pages/known-violations.json', 'utf8')),
    ).not.toThrow();
  });

  it('refuses a row that is not exactly page and rule', () => {
    expect(() => parseKnownList('[{"page":"/"}]')).toThrow(/row 0/);
    expect(() =>
      parseKnownList('[{"page":"/","rule":"label","why":"x"}]'),
    ).toThrow(/row 0/);
    expect(() => parseKnownList('{}')).toThrow(/array/);
  });

  it('fails a finding the list does not name', () => {
    const observed = [
      { page: '/login', rule: 'label' },
      { page: '/login', rule: 'color-contrast' },
    ];
    expect(newFindings(observed, known)).toEqual([
      { page: '/login', rule: 'color-contrast' },
    ]);
  });

  it('reports a listed finding that no scan saw as stale', () => {
    expect(staleFindings(known, [])).toEqual(known);
    expect(staleFindings(known, known)).toEqual([]);
  });

  it('may only shrink against the base list', () => {
    const grown = [...known, { page: '/', rule: 'region' }];
    expect(addedFindings(grown, known)).toEqual([
      { page: '/', rule: 'region' },
    ]);
    expect(addedFindings([], known)).toEqual([]);
    expect(addedFindings(grown, null)).toEqual([]);
  });
});

describe('which pages a change screenshots', () => {
  const files = (changed: string[]) =>
    screenshotRoutes(changed, ROUTES).map((r) => r.file);

  it('screenshots every page when shared UI changes', () => {
    expect(files(['src/styles/tokens.css'])).toHaveLength(ROUTES.length);
    expect(files(['src/layouts/BaseLayout.astro'])).toHaveLength(ROUTES.length);
    expect(files(['astro.config.mjs'])).toHaveLength(ROUTES.length);
    expect(files(['public/favicon.svg'])).toHaveLength(ROUTES.length);
  });

  it('screenshots only the page files a change touches', () => {
    expect(
      files(['src/pages/login.astro', 'src/pages/meetings/[id].astro']),
    ).toEqual(['src/pages/login.astro', 'src/pages/meetings/[id].astro']);
  });

  it('screenshots nothing for a docs or server-only change', () => {
    expect(files(['docs/agents/verification.md'])).toEqual([]);
    expect(files(['src/server/content/reads.ts'])).toEqual([]);
  });
});
