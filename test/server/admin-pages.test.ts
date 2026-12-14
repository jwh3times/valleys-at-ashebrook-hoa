// The admin shell (#743, spec #715): `/admin` is the Overview and
// `/admin/[section]` one panel per slug, each page making its own board check
// on top of the middleware's. Rendered through the Astro Container API inside
// the Workers runtime, which never runs middleware, so this suite is the
// enforced layer for the page guard, as the all-gated suites are for the API.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import AdminOverviewPage from '../../src/pages/admin/index.astro';
import AdminSectionPage from '../../src/pages/admin/[section].astro';
import AdminJumpPage from '../../src/pages/admin/jump.astro';
import NotFoundPage from '../../src/pages/404.astro';
import { ADMIN_SECTIONS } from '../../src/lib/admin-sections';
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from '../../src/lib/types';
import type { AuthContext, Capability } from '../../src/server/authz/guards';
import { callerContext } from './caller-context';
import {
  clearSearchTables,
  seedAnnouncement,
  seedDocument,
} from './search-fixtures';

const BOARD_ID = 'admin-pages-board';
const BOARD_EMAIL = 'admin-pages-board@example.test';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
  await env.DATABASE.prepare(
    'INSERT OR IGNORE INTO users (id, name, email, email_verified) VALUES (?, ?, ?, 1)',
  )
    .bind(BOARD_ID, 'Admin Pages Board', BOARD_EMAIL)
    .run();
});

async function makeContainer() {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  container.insertPageRoute('/404', NotFoundPage);
  return container;
}

/** A board admin with no Lot, the permission matrix's board caller. */
const board = () => callerContext(BOARD_ID, 'board', []);

/** Every caller without `board`: anonymous, a signed-in account with no
 * verified property, and a verified homeowner. */
const NON_BOARD: [string, () => AuthContext | null][] = [
  ['anonymous', () => null],
  [
    'signed-in unverified',
    () => callerContext('admin-pages-visitor', 'visitor', []),
  ],
  [
    'verified homeowner',
    () => callerContext('admin-pages-owner', 'homeowner', ['admin-pages-lot']),
  ],
];

function locals(
  authContext: AuthContext | null,
  site: SiteSettings = DEFAULT_SITE_SETTINGS,
): App.Locals {
  return { authContext, site } as App.Locals;
}

async function renderOverview(
  path: string,
  authContext: AuthContext | null,
  site?: SiteSettings,
) {
  const container = await makeContainer();
  return container.renderToResponse(AdminOverviewPage, {
    request: new Request(`http://localhost${path}`),
    locals: locals(authContext, site),
  });
}

async function renderSection(
  section: string,
  authContext: AuthContext | null,
  query = '',
) {
  const container = await makeContainer();
  return container.renderToResponse(AdminSectionPage, {
    request: new Request(`http://localhost/admin/${section}${query}`),
    params: { section },
    locals: locals(authContext),
  });
}

/** The admin sidebar, by its accessible name. */
function sidebar(html: string): string {
  const nav = html.match(
    /<nav[^>]*aria-label="Admin sections"[\s\S]*?<\/nav>/,
  )?.[0];
  expect(nav, 'the admin sidebar').toBeDefined();
  return nav!;
}

/** The hrefs of the sidebar links marked as the current page. */
function currentLinks(html: string): string[] {
  return [...sidebar(html).matchAll(/<a\b[^>]*>/g)]
    .map((m) => m[0])
    .filter((tag) => tag.includes('aria-current="page"'))
    .map((tag) => tag.match(/href="([^"]*)"/)![1]);
}

describe('the admin section list', () => {
  it('names each panel once, by the slugs the spec gives', () => {
    const slugs = ADMIN_SECTIONS.map((s) => s.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
    // The old section keys are gone, and `jump` is reserved for jump search.
    for (const gone of ['party-roster', 'board', 'site', 'jump', 'overview']) {
      expect(slugs).not.toContain(gone);
    }
    expect(ADMIN_SECTIONS.find((s) => s.slug === 'board-service')?.label).toBe(
      'Board service',
    );
  });
});

describe('admin panel pages', () => {
  describe.each(
    ADMIN_SECTIONS.filter((s) => !s.serverRead).map(
      (s) => [s.slug, s.label] as const,
    ),
  )('/admin/%s', (slug, label) => {
    it('renders the panel for a board admin, its link marked current', async () => {
      const res = await renderSection(slug, board());
      expect(res.status).toBe(200);
      const html = await res.text();
      expect(currentLinks(html)).toEqual([`/admin/${slug}`]);
      // Every manager is a JavaScript island with its own heading. Without
      // JavaScript the page names the panel and says it needs JavaScript,
      // rather than sitting on "Loading…" or a form that cannot submit.
      // (That the block shows only then is the `pages` check's to prove.)
      const noJs = html.match(
        /<div class="admin-page__no-js">([\s\S]*?)<\/div>\s*<div class="admin-page__island">/,
      )?.[1];
      expect(
        [...(noJs ?? '').matchAll(/<h1[^>]*>([^<]*)<\/h1>/g)].map((m) => m[1]),
      ).toEqual([label]);
      expect(noJs).toContain('This panel needs JavaScript');
      expect(html).toMatch(
        /<div class="admin-page__island">\s*(<script>[\s\S]*?<\/script>)?\s*<astro-island[^>]*client="load"/,
      );
    });
  });

  // Named outright rather than filtered on `serverRead`, so a page that lost
  // its server read fails here instead of the group running no tests; the
  // "only those" test below keeps this list and `serverRead` in step.
  describe.each(['review', 'compliance', 'reports'])(
    '/admin/%s, read on the server',
    (slug) => {
      it('renders its first view for a board admin, with no needs-JavaScript notice', async () => {
        const res = await renderSection(slug, board());
        expect(res.status).toBe(200);
        const html = await res.text();
        expect(currentLinks(html)).toEqual([`/admin/${slug}`]);
        // The island still hydrates, but its server HTML is the first view,
        // shown with JavaScript off too (#747).
        expect(html).not.toContain('admin-page__no-js');
        expect(html).not.toContain('This panel needs JavaScript');
        // Every panel's loading text: "Loading…", "Loading compliance record…".
        expect(html).not.toMatch(/Loading[^<]*…/);
        expect(html).toMatch(
          /<div class="admin-page__server-read">\s*(<script>[\s\S]*?<\/script>)?\s*<astro-island[^>]*client="load"/,
        );
      });
    },
  );

  describe.each(ADMIN_SECTIONS.map((s) => s.slug))('/admin/%s', (slug) => {
    it.each(NON_BOARD)(
      'sends a %s caller to sign in, with the panel as next',
      async (_name, caller) => {
        const res = await renderSection(slug, caller(), '?new');
        expect(res.status).toBe(302);
        expect(res.headers.get('location')).toBe(
          `/login?next=${encodeURIComponent(`/admin/${slug}?new`)}`,
        );
      },
    );
  });

  it.each([
    'no-such-panel',
    'party-roster',
    'board',
    'site',
    'overview',
    'jump',
  ])('answers 404 to a board admin for the unknown slug %s', async (slug) => {
    const res = await renderSection(slug, board());
    expect(res.status).toBe(404);
  });

  it.each(NON_BOARD)(
    'sends a %s caller to sign in from an unknown slug, never confirming it is unknown',
    async (_name, caller) => {
      const res = await renderSection('no-such-panel', caller());
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe(
        '/login?next=%2Fadmin%2Fno-such-panel',
      );
    },
  );

  it('links Site Settings from the sidebar under its new slug', async () => {
    const html = await (await renderSection('documents', board())).text();
    expect(sidebar(html)).toContain('href="/admin/site-settings"');
  });
});

describe('server-read panels (#747)', () => {
  const REPORT_TOPIC = 'Admin pages seeded report topic';
  const DENIAL_ACTOR = 'admin-pages-denied-actor';

  /** Every technical capability a System Administrator holds. */
  const COMPLIANCE_PARTS = [
    'redactionAuthorize',
    'accessDenialDetail',
    'auditIntegrityViews',
  ] as const;

  function systemAdmin(without?: Capability): AuthContext {
    const ctx = board();
    for (const c of [
      'systemAdmin',
      'redactionCleanup',
      ...COMPLIANCE_PARTS,
    ] as Capability[]) {
      if (c !== without) ctx.capabilities.add(c);
    }
    return ctx;
  }

  beforeEach(async () => {
    await env.DATABASE.batch([
      env.DATABASE.prepare('DELETE FROM reports'),
      env.DATABASE.prepare('DELETE FROM access_events'),
      env.DATABASE.prepare(
        'DELETE FROM audit_events WHERE causing_event_id IS NOT NULL',
      ),
      env.DATABASE.prepare('DELETE FROM audit_events'),
    ]);
    await env.DATABASE.batch([
      env.DATABASE.prepare(
        `INSERT INTO reports (id, topic, template_key, content_md, sources_json, created_at, created_by)
         VALUES ('admin-pages-report', ?, NULL, 'Body', '[]', ?, ?)`,
      ).bind(REPORT_TOPIC, Math.floor(Date.now() / 1000), BOARD_ID),
      env.DATABASE.prepare(
        'INSERT OR IGNORE INTO users (id, name, email, email_verified) VALUES (?, ?, ?, 0)',
      ).bind(DENIAL_ACTOR, DENIAL_ACTOR, `${DENIAL_ACTOR}@example.test`),
      env.DATABASE.prepare(
        `INSERT INTO audit_events (id, family, event_kind, correlation_id, correlation_sequence, actor_kind, actor_account_id, operation_key, recorded_at)
         VALUES ('admin-pages-denial', 'access', 'grant_precondition_revalidation', 'admin-pages-corr', 0, 'account', ?, 'admin-pages-op', ?)`,
      ).bind(DENIAL_ACTOR, Date.now()),
      env.DATABASE.prepare(
        `INSERT INTO access_events (event_id, access_grant_id, target_account_id, grant_type, requested_action, outcome, reason_code)
         VALUES ('admin-pages-denial', NULL, ?, 'board', 'grant_precondition_revalidation', 'denied', 'qualifying_term_invalid')`,
      ).bind(DENIAL_ACTOR),
    ]);
  });

  it('are Review, Compliance and Reports, and only those', () => {
    expect(
      ADMIN_SECTIONS.filter((s) => s.serverRead).map((s) => s.slug),
    ).toEqual(['review', 'compliance', 'reports']);
  });

  it('renders the Review queue on the server', async () => {
    const html = await (await renderSection('review', board())).text();
    // Only a loaded queue says it is empty; a mount fetch says "Loading…".
    expect(html).toContain('No review flags.');
  });

  it('renders the Reports history on the server', async () => {
    const html = await (await renderSection('reports', board())).text();
    expect(html).toContain(`Open report: ${REPORT_TOPIC}`);
  });

  it('renders the Compliance record for a System Administrator', async () => {
    const html = await (
      await renderSection('compliance', systemAdmin())
    ).text();
    // React separates text runs with an empty comment.
    expect(html).toContain(`Attempted by <!-- -->${DENIAL_ACTOR}`);
    expect(html).not.toContain('Requires System Administrator access');
  });

  it.each(COMPLIANCE_PARTS)(
    'withholds the Compliance record from a board admin without %s',
    async (missing) => {
      const html = await (
        await renderSection('compliance', systemAdmin(missing))
      ).text();
      expect(html).toContain('Requires System Administrator access');
      // The seeded denial renders nowhere: the page handed the panel no record
      // (readComplianceRecord's null), so it shows the card instead. Props
      // are not in Container API HTML, so this reads what the island renders.
      expect(html).not.toContain(DENIAL_ACTOR);
    },
  );

  it('withholds the Compliance record from a board admin with no technical capability', async () => {
    const html = await (await renderSection('compliance', board())).text();
    expect(html).toContain('Requires System Administrator access');
    expect(html).not.toContain(DENIAL_ACTOR);
  });

  // A caller without `board` never reaches these reads: the page redirects
  // before its frontmatter reads anything, which "sends a … caller to sign
  // in" above asserts for every slug, these three included. (A redirect's
  // body is empty, so checking it for the seeded rows could never fail.)
});

describe('the admin Overview', () => {
  it('renders for a board admin, with Overview marked current', async () => {
    const res = await renderOverview('/admin', board());
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(currentLinks(html)).toEqual(['/admin']);
    expect(html).toMatch(/<h1[^>]*>Overview<\/h1>/);
  });

  it('shows who is signed in and offers sign-out, rendered on the server', async () => {
    const html = await (await renderOverview('/admin', board())).text();
    expect(html).toContain('Signed in as');
    expect(html).toContain(BOARD_EMAIL);
    expect(html).toContain('Sign out');
  });

  it('groups the sidebar into the six sections of the spec', async () => {
    const html = sidebar(
      await (await renderOverview('/admin', board())).text(),
    );
    const titles = [...html.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map(
      (m) => m[1],
    );
    expect(titles).toEqual([
      'Content',
      'Governance',
      'People and access',
      'Lots and money',
      'Tools',
      'Settings',
    ]);
    // Every panel is a real link, so Back, refresh and bookmarks work.
    for (const { slug } of ADMIN_SECTIONS) {
      expect(html).toContain(`href="/admin/${slug}"`);
    }
  });

  it('shows Official mode and Live voting read-only, each linking to Site Settings', async () => {
    const html = await (
      await renderOverview('/admin', board(), {
        ...DEFAULT_SITE_SETTINGS,
        officialMode: true,
        liveVotingEnabled: false,
      })
    ).text();
    const switches = html.match(
      /<section[^>]*aria-label="Site switches"[\s\S]*?<\/section>/,
    )?.[0];
    expect(switches).toBeDefined();
    expect(switches).toContain('Official mode');
    expect(switches).toContain('HOA branding, dues and proxies');
    expect(switches).toContain('Live voting');
    expect(switches).toContain(
      'Opening and casting ballots online (needs official mode)',
    );
    expect(switchStates(switches!)).toEqual({
      'Official mode': 'On',
      'Live voting': 'Off',
    });
    // Read-only: links to the switches, never a control that flips one.
    expect(switches).not.toMatch(/<(input|button|form)\b/);
    const hrefs = [...switches!.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
    expect(hrefs).toHaveLength(2);
    for (const href of hrefs) expect(href).toMatch(/^\/admin\/site-settings#/);
  });

  it('shows a switch as off unless its setting is literally true', async () => {
    const html = await (
      await renderOverview('/admin', board(), {
        ...DEFAULT_SITE_SETTINGS,
        officialMode: 'true' as unknown as boolean,
        liveVotingEnabled: 1 as unknown as boolean,
      })
    ).text();
    const switches = html.match(
      /<section[^>]*aria-label="Site switches"[\s\S]*?<\/section>/,
    )![0];
    expect(switchStates(switches)).toEqual({
      'Official mode': 'Off',
      'Live voting': 'Off',
    });
  });

  it('links the four quick actions to their panels with ?new', async () => {
    const html = await (await renderOverview('/admin', board())).text();
    const quick = html.match(/<ul class="admin-quick">([\s\S]*?)<\/ul>/)?.[1];
    const links = [...(quick ?? '').matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map(
      ([link]) => [link.match(/href="([^"]*)"/)?.[1], texts(link).join(' ')],
    );
    expect(links).toEqual([
      ['/admin/announcements?new', 'New announcement'],
      ['/admin/documents?new', 'Upload a document'],
      ['/admin/meetings?new', 'Schedule a meeting'],
      ['/admin/resolutions?new', 'Record a resolution'],
    ]);
  });

  it('renders the Overview for a bare legacy ?section= link', async () => {
    const res = await renderOverview('/admin?section=site', board());
    expect(res.status).toBe(200);
    expect(currentLinks(await res.text())).toEqual(['/admin']);
  });

  it.each(NON_BOARD)(
    'sends a %s caller to sign in, with /admin and its query as next',
    async (_name, caller) => {
      const res = await renderOverview('/admin?drive=connected', caller());
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe(
        '/login?next=%2Fadmin%3Fdrive%3Dconnected',
      );
    },
  );

  it('never renders the Overview for a non-board caller', async () => {
    for (const [, caller] of NON_BOARD) {
      const html = await (await renderOverview('/admin', caller())).text();
      expect(html).not.toContain('Site switches');
      expect(html).not.toContain('Quick actions');
    }
  });
});

/** Each switch's visible label and the state shown beside it, by link. */
function switchStates(section: string): Record<string, string> {
  const states: Record<string, string> = {};
  for (const [link] of section.matchAll(/<a\b[\s\S]*?<\/a>/g)) {
    // Label, hint, state, then the visually hidden "where it goes" text,
    // which is not on screen.
    const [label, , state, more] = texts(link);
    expect(more).toBe(', change it in Site Settings');
    states[label] = state;
  }
  return states;
}

/** The text nodes of an HTML fragment, trimmed, in order. */
function texts(html: string): string[] {
  return [...html.matchAll(/>([^<]*)</g)]
    .map((m) => m[1].trim())
    .filter(Boolean);
}

describe('/admin/jump', () => {
  beforeEach(async () => {
    await clearSearchTables();
  });

  async function renderJump(query: string, authContext: AuthContext | null) {
    const container = await makeContainer();
    return container.renderToResponse(AdminJumpPage, {
      request: new Request(`http://localhost/admin/jump${query}`),
      locals: locals(authContext),
    });
  }

  /** Each group's heading and its rows' links, in order. */
  function groups(html: string): Record<string, string[]> {
    const found: Record<string, string[]> = {};
    for (const [, heading, body] of html.matchAll(
      /<h2 class="admin-jump__heading"[^>]*>([^<]*)<\/h2>([\s\S]*?)<\/ul>/g,
    )) {
      found[heading.trim()] = [
        ...body.matchAll(/<a class="admin-jump__row" href="([^"]*)"/g),
      ].map((m) => m[1].replaceAll('&amp;', '&'));
    }
    return found;
  }

  it('lists sections, records and Lots for a board admin, drafts included', async () => {
    await seedDocument({ id: 'jump-doc', title: 'Pool rules' });
    await seedAnnouncement({
      id: 'jump-ann',
      title: 'Pool opening',
      publishOn: null,
    });
    const res = await renderJump('?q=pool', board());
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<h1 class="admin-page__title">Jump search</h1>');
    expect(groups(html)).toEqual({
      // Ranked alike, so the dated upload comes first.
      Records: [
        '/admin/documents?edit=jump-doc',
        '/admin/announcements?edit=jump-ann',
      ],
    });
    expect(html).toContain('2 results for “pool”');
    expect(html).toContain('<span class="badge">Draft</span>');
  });

  it('asks for two characters before it searches', async () => {
    for (const query of ['', '?q=', '?q=p']) {
      const html = await (await renderJump(query, board())).text();
      expect(html).toContain('Type at least two characters');
      expect(groups(html)).toEqual({});
    }
  });

  it('says when nothing matches', async () => {
    const html = await (await renderJump('?q=zzyzx', board())).text();
    expect(html).toContain('Nothing matches “zzyzx”');
    expect(groups(html)).toEqual({});
  });

  it.each(NON_BOARD)(
    'sends a %s caller to sign in with the search as next, and shows nothing',
    async (_name, caller) => {
      await seedDocument({
        id: 'jump-doc',
        title: 'Pool rules',
        visibility: 'board',
      });
      const res = await renderJump('?q=pool', caller());
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe(
        '/login?next=%2Fadmin%2Fjump%3Fq%3Dpool',
      );
      expect(await res.text()).not.toContain('Pool rules');
    },
  );
});

describe('the jump search field', () => {
  /** The first control after the skip link, as an opening tag. */
  function firstControl(html: string): string {
    const after = html.slice(html.indexOf('class="admin-page__skip"'));
    const tag = after
      .slice(after.indexOf('</a>'))
      .match(/<(a|input|button|select|textarea)\b[^>]*>/)?.[0];
    expect(tag, 'a control after the skip link').toBeDefined();
    return tag!;
  }

  it('is the first control after the skip link on every admin page', async () => {
    const pages = [
      await renderOverview('/admin', board()),
      await renderSection('documents', board()),
    ];
    for (const res of pages) {
      const html = await res.text();
      expect(firstControl(html)).toMatch(/name="q"/);
      expect(html).toMatch(
        /<form[^>]*role="search"[^>]*action="\/admin\/jump"[^>]*method="get"/,
      );
      expect(html).toContain('Jump to a section or record');
    }
  });

  it('keeps the query in the field on /admin/jump', async () => {
    const container = await makeContainer();
    const html = await (
      await container.renderToResponse(AdminJumpPage, {
        request: new Request('http://localhost/admin/jump?q=pool'),
        locals: locals(board()),
      })
    ).text();
    expect(firstControl(html)).toMatch(/value="pool"/);
  });
});
