// #733: the document library at /documents, as the Documents and
// PhoneDocuments artboards draw it. Rendered through the Astro Container API
// in the Workers runtime, as each caller class sees it.
import { env, applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import DocumentsPage from '../../src/pages/documents.astro';
import { DEFAULT_SITE_SETTINGS } from '../../src/lib/types';
import { DOCUMENT_TYPES } from '../../src/lib/document-types';
import type { AuthContext } from '../../src/server/authz/guards';
import { getDb } from '../../src/server/db/client';
import { callerContext } from './caller-context';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

interface Seed {
  id: string;
  title: string;
  category?: string;
  visibility?: 'public' | 'homeowner' | 'board';
  tenantVisible?: boolean;
  description?: string | null;
  documentDate?: string | null;
  contentType?: string;
  /** Uploaded at noon UTC on this day, which is the same day in Raleigh. */
  added?: string;
}

async function seed(d: Seed) {
  // Stored in seconds (`mode: 'timestamp'`).
  const uploaded = Date.parse(`${d.added ?? '2026-07-11'}T12:00:00Z`) / 1000;
  await getDb(env).run(sql`
    INSERT INTO documents (id, title, category, visibility, tenant_visible,
      description, document_date, r2_key, filename, size_bytes, content_type,
      uploaded_at, updated_at)
    VALUES (${d.id}, ${d.title}, ${d.category ?? 'Policies'},
      ${d.visibility ?? 'public'}, ${d.tenantVisible ? 1 : 0},
      ${d.description ?? null}, ${d.documentDate ?? null},
      ${`documents/${d.id}`}, ${`${d.id}.pdf`}, 10,
      ${d.contentType ?? DOCUMENT_TYPES.pdf}, ${uploaded}, ${uploaded})`);
}

/** Turn on both gates a tenant's documents need (#294). */
async function enableTenantAccess() {
  await getDb(env).run(sql`
    INSERT INTO settings (key, value, updated_at)
    VALUES ('site', ${JSON.stringify({ officialMode: true, tenantAccessEnabled: true })}, ${Date.now()})
    ON CONFLICT (key) DO UPDATE SET value = excluded.value`);
}

beforeEach(async () => {
  const db = getDb(env);
  await db.run(sql.raw('DELETE FROM settings'));
  await db.run(sql.raw('DELETE FROM documents'));
});

const CALLERS = {
  visitor: null,
  unverified: callerContext('unverified-1', 'visitor', []),
  tenant: {
    ...callerContext('tenant-1', 'visitor', []),
    capabilities: new Set(['tenant']),
  } as AuthContext,
  homeowner: callerContext('owner-1', 'homeowner', ['lot-1']),
  board: callerContext('board-1', 'board', []),
} satisfies Record<string, AuthContext | null>;
type Caller = keyof typeof CALLERS;

async function render(caller: Caller, search = '') {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  return container.renderToString(DocumentsPage, {
    locals: {
      site: DEFAULT_SITE_SETTINGS,
      authContext: CALLERS[caller],
    } as unknown as App.Locals,
    request: new Request(`http://localhost/documents${search}`),
  });
}

/** The listed titles, in order. */
function titles(html: string): string[] {
  return [...html.matchAll(/class="library__row-title">([^<]*)</g)].map(
    (m) => m[1],
  );
}

/** The row link naming `title`: its whole `<a>…</a>`. */
function row(html: string, title: string): string {
  const found = [
    ...html.matchAll(/<a class="library__row"[^>]*>[^]*?<\/a>/g),
  ].find((m) => m[0].includes(`>${title}<`));
  if (!found) throw new Error(`no row for ${title}`);
  return found[0];
}

interface FilterLink {
  href: string;
  current: boolean;
  label: string;
  count: string | null;
}

/** Every filter link in the column or sheet, in order. */
function filterLinks(html: string): FilterLink[] {
  return [
    ...html.matchAll(
      /<a class="list-page__filter" href="([^"]*)"( aria-current="page")?>([^]*?)<\/a>/g,
    ),
  ].map(([, href, current, inner]) => ({
    href: href.replaceAll('&amp;', '&'),
    current: Boolean(current),
    label: /list-page__filter-label">([^<]*)</.exec(inner)?.[1] ?? '',
    count: /list-page__filter-count">([^<]*)</.exec(inner)?.[1] ?? null,
  }));
}

function filterLink(html: string, label: string): FilterLink | undefined {
  return filterLinks(html).find((l) => l.label === label);
}

const SIGN_IN_NOTICE =
  'Homeowners can sign in to see more, including budgets, financial reports and contracts.';
const VERIFY_NOTICE = 'Verify your account to see homeowner documents.';

describe('/documents per caller class', () => {
  beforeEach(async () => {
    await seed({ id: 'pub', title: 'Public bylaws' });
    await seed({
      id: 'hoa',
      title: 'Homeowner budget',
      visibility: 'homeowner',
      category: 'Budgets',
    });
    await seed({
      id: 'marked',
      title: 'Tenant pool rules',
      visibility: 'homeowner',
      tenantVisible: true,
    });
    await seed({
      id: 'brd',
      title: 'Board collections report',
      visibility: 'board',
      category: 'Legal & Collections',
    });
    await enableTenantAccess();
  });

  it.each([
    ['visitor', ['Public bylaws']],
    ['unverified', ['Public bylaws']],
    ['tenant', ['Public bylaws', 'Tenant pool rules']],
    ['homeowner', ['Homeowner budget', 'Public bylaws', 'Tenant pool rules']],
    [
      'board',
      [
        'Board collections report',
        'Homeowner budget',
        'Public bylaws',
        'Tenant pool rules',
      ],
    ],
  ] as const)(
    'shows a %s only what they may read, and never a title above it anywhere in the page',
    async (caller, expected) => {
      const html = await render(caller);
      expect([...titles(html)].sort()).toEqual([...expected].sort());
      const hidden = [
        'Public bylaws',
        'Homeowner budget',
        'Tenant pool rules',
        'Board collections report',
      ].filter((t) => !(expected as readonly string[]).includes(t));
      for (const title of hidden) expect(html).not.toContain(title);
    },
  );

  it.each([
    ['visitor', SIGN_IN_NOTICE, '/login'],
    ['unverified', VERIFY_NOTICE, '/verify-property'],
  ] as const)(
    'tells a %s what would show more, and links there',
    async (caller, notice, href) => {
      const html = await render(caller);
      const start = html.indexOf('class="library__notice">');
      expect(start).toBeGreaterThan(-1);
      const line = html.slice(start, html.indexOf('</p>', start));
      expect(line).toContain(`>${notice}<`);
      expect(line).toContain(`<a href="${href}"`);
    },
  );

  it.each(['tenant', 'homeowner', 'board'] as const)(
    'shows a %s no notice',
    async (caller) => {
      const html = await render(caller);
      expect(html).not.toContain('class="library__notice"');
      expect(html).not.toContain(SIGN_IN_NOTICE);
      expect(html).not.toContain(VERIFY_NOTICE);
    },
  );

  it('marks rows above public with who may read them, and has no tier filter', async () => {
    const html = await render('board');
    expect(row(html, 'Board collections report')).toContain(
      'tier-badge--board">Board<',
    );
    expect(row(html, 'Homeowner budget')).toContain(
      'tier-badge--homeowner">Homeowners<',
    );
    expect(row(html, 'Public bylaws')).not.toContain('tier-badge');
    // The filters offer sort and category, never who may read a document.
    const headings = [
      ...html.matchAll(/class="list-page__filter-heading">([^<]*)</g),
    ].map(([, heading]) => heading);
    expect(headings.length).toBeGreaterThan(1);
    expect(headings).not.toContain('Visible to');
    expect(filterLinks(html).length).toBeGreaterThan(1);
    expect(
      filterLinks(html).filter((l) =>
        ['Everyone', 'Homeowners', 'Board'].includes(l.label),
      ),
    ).toEqual([]);
  });

  it.each([
    ['pub', 'Everyone'],
    ['hoa', 'Homeowners'],
    ['marked', 'Homeowners and tenants'],
    ['brd', 'Board'],
  ])('says who may read %s in its preview: %s', async (id, audience) => {
    const html = await render('board', `?doc=${id}`);
    expect(html).toContain(`<dt>Visible to</dt><dd>${audience}</dd>`);
  });

  it('previews nothing for a document above the caller, as for an unknown one', async () => {
    const hidden = await render('visitor', '?doc=brd');
    const unknown = await render('visitor', '?doc=nope');
    expect(hidden).not.toContain('Board collections report');
    expect(hidden).not.toContain('<dt>Visible to</dt>');
    expect(titles(hidden)).toEqual(titles(unknown));
  });

  it('shows the whole library for a category the caller has nothing in', async () => {
    const html = await render('visitor', '?category=Legal+%26+Collections');
    expect(titles(html)).toEqual(['Public bylaws']);
    expect(html).not.toContain('Legal &amp; Collections');
  });
});

describe('/documents file types and dates', () => {
  it('labels each row by its stored type, and offers Open only for PDF and text', async () => {
    await seed({ id: 'p', title: 'A pdf', contentType: DOCUMENT_TYPES.pdf });
    await seed({
      id: 'w',
      title: 'A letter',
      contentType: DOCUMENT_TYPES.docx,
    });
    await seed({ id: 's', title: 'A ledger', contentType: DOCUMENT_TYPES.csv });
    await seed({ id: 't', title: 'A guide', contentType: DOCUMENT_TYPES.md });
    const html = await render('visitor');
    expect(row(html, 'A pdf')).toContain('library__type--pdf">PDF<');
    expect(row(html, 'A letter')).toContain('library__type--text">DOC<');
    expect(row(html, 'A ledger')).toContain('library__type--data">CSV<');
    expect(row(html, 'A guide')).toContain('library__type--text">MD<');
    expect(html).not.toContain('>MAP<');

    for (const [id, format, open] of [
      ['p', 'PDF', true],
      ['w', 'Word document', false],
      ['s', 'Spreadsheet', false],
      ['t', 'Text', true],
    ] as const) {
      const preview = await render('visitor', `?doc=${id}`);
      expect(preview).toContain(`<dt>Format</dt><dd>${format}</dd>`);
      expect(preview).toContain(`href="/api/files/${id}" download=""`);
      expect([id, preview.includes('>Open</a>')]).toEqual([id, open]);
    }
  });

  it('dates each row by its Document Date, else the day it was added', async () => {
    await seed({ id: 'y', title: 'Year only', documentDate: '2023' });
    await seed({ id: 'm', title: 'Month only', documentDate: '2023-03' });
    await seed({ id: 'd', title: 'A day', documentDate: '2023-03-14' });
    await seed({ id: 'u', title: 'Undated', added: '2026-11-20' });
    const html = await render('visitor');
    for (const [title, date] of [
      ['Year only', '2023'],
      ['Month only', 'March 2023'],
      ['A day', '14 March 2023'],
      ['Undated', 'Added 20 November 2026'],
    ])
      expect(row(html, title)).toContain(`library__row-date">${date}<`);
  });

  it('lists Newest first by Document Date, undated last, a year-only date below its year’s dated mates', async () => {
    await seed({ id: 'u', title: 'Undated', added: '2026-12-01' });
    await seed({ id: 'y', title: 'Year 2026', documentDate: '2026' });
    await seed({ id: 'n', title: 'November 2026', documentDate: '2026-11-11' });
    await seed({ id: 'o', title: 'Old', documentDate: '2004-03-12' });
    expect(titles(await render('visitor'))).toEqual([
      'November 2026',
      'Year 2026',
      'Old',
      'Undated',
    ]);
  });
});

describe('/documents without JavaScript', () => {
  beforeEach(async () => {
    await seed({
      id: 'fence',
      title: 'Fence request form',
      category: 'Forms',
      documentDate: '2026-12-01',
    });
    await seed({
      id: 'cov',
      title: 'Declaration of covenants',
      category: 'Governing Documents',
      description: 'The recorded rules, including fences.',
      documentDate: '2004-03-12',
    });
    await seed({
      id: 'min',
      title: 'Board meeting minutes',
      category: 'Meetings',
      documentDate: '2026-11-11',
    });
  });

  it('searches with a GET form whose box keeps what was typed', async () => {
    const html = await render('visitor', '?q=fence');
    expect(html).toMatch(
      /<form[^>]*role="search"[^>]*action="\/documents"[^>]*method="get"/,
    );
    expect(html).toMatch(/<input[^>]*name="q"[^>]*value="fence"/);
    // The title and the description both match, Newest first.
    expect(titles(html)).toEqual([
      'Fence request form',
      'Declaration of covenants',
    ]);
  });

  it('keeps the category and sort when the form is sent', async () => {
    const html = await render('visitor', '?category=Forms&sort=az');
    expect(html).toMatch(/<input type="hidden" name="category" value="Forms"/);
    expect(html).toMatch(/<input type="hidden" name="sort" value="az"/);
  });

  it('filters by category through links that carry their counts', async () => {
    const html = await render('visitor', '?category=Forms');
    expect(titles(html)).toEqual(['Fence request form']);
    expect(filterLink(html, 'Forms')).toEqual({
      href: '/documents?category=Forms',
      current: true,
      label: 'Forms',
      count: '1',
    });
    expect(filterLink(html, 'All documents')).toEqual({
      href: '/documents',
      current: false,
      label: 'All documents',
      count: '3',
    });
    // Counts follow the word box, and each category keeps it.
    const searched = await render('visitor', '?q=fence');
    expect(filterLink(searched, 'All documents')?.count).toBe('2');
    expect(filterLink(searched, 'Meetings')).toMatchObject({
      href: '/documents?q=fence&category=Meetings',
      count: '0',
    });
    // The chip and the sheet's Clear both lift the filter.
    expect(html).toMatch(
      /class="list-page__chip" href="\/documents" aria-label="Remove filter: Forms"/,
    );
    expect(html).toMatch(/class="list-page__sheet-clear" href="\/documents"/);
    expect(html).toContain('Show 1 document');
  });

  it('sorts A–Z through a link', async () => {
    const html = await render('visitor', '?sort=az');
    expect(titles(html)).toEqual([
      'Board meeting minutes',
      'Declaration of covenants',
      'Fence request form',
    ]);
    expect(filterLink(html, 'A–Z')).toMatchObject({
      href: '/documents?sort=az',
      current: true,
    });
    // On a wide screen the same two links sit in the toolbar.
    expect(html).toMatch(
      /class="library__sort-link" href="\/documents\?sort=az" aria-current="page"/,
    );
  });

  it('opens a preview through the row link, which lands on the row', async () => {
    const list = await render('visitor', '?category=Forms');
    expect(list).toContain(
      'href="/documents?category=Forms&amp;doc=fence#row-fence"',
    );
    expect(list).toContain('Pick a document to preview it here.');

    const html = await render('visitor', '?category=Forms&doc=fence');
    expect(html).toContain('id="row-fence"');
    expect(html).toMatch(/<h2[^>]*>Fence request form<\/h2>/);
    expect(html).toContain('<dt>Date</dt><dd>1 December 2026</dd>');
    expect(html).toContain('href="/api/files/fence"');
  });

  it('says so when nothing matches, with a way back to the whole library', async () => {
    const html = await render('visitor', '?q=zzzz');
    expect(titles(html)).toEqual([]);
    expect(html).toContain('No documents match');
    expect(html).toMatch(/href="\/documents"[^>]*>Clear filters</);
  });
});
