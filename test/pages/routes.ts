// The `pages` check's route list (#716, the decision on #700): one entry per
// page file under src/pages, each naming a sample URL, the callers it is
// scanned as, and what must still show with JavaScript off.
//
// `test/unit/pages-routes.test.ts` fails when a page file has no entry here,
// so a new page cannot ship unscanned. Dynamic routes point at records the
// harness seed (`seed.ts`) writes.

import { SEED } from './seed-ids.ts';
import { ADMIN_SECTIONS } from '../../src/lib/admin-sections.ts';

/** Who a scan signs in as. Access is derived from the seeded roster. */
export type Caller = 'visitor' | 'homeowner' | 'board';

/**
 * The two settings passes. `default` is resident mode with every flag off;
 * `flags` turns on `officialMode` and `liveVotingEnabled` (with an open
 * seeded election), plus the Lot Records and tenant flags their member
 * pages need to render at all.
 */
export type Pass = 'default' | 'flags';

/** What a page must show with JavaScript off: visible text or a selector. */
export type MainContent = { text: string } | { selector: string };

export interface PageRoute {
  /** The page file this entry covers, relative to the repository root. */
  file: string;
  /** The sample URL scanned, with seeded ids behind dynamic routes. */
  url: string;
  /**
   * Who the page is scanned as: the caller who sees the most of it, plus
   * `visitor` where the page's markup differs by tier.
   */
  callers: Caller[];
  /**
   * The passes the page is scanned in. A page whose markup depends on the
   * flags is in both. A page that is the generic 404 with the flags off is in
   * `flags` only (404.astro has its own entry), and a page that is the 404
   * with them on (`/about` in official mode) is in `default` only.
   */
  passes: Pass[];
  /** The status the page answers; 200 unless the page is an error page. */
  status?: number;
  /** What must be visible inside `<main>` with JavaScript off. */
  main: MainContent;
}

const BOTH: Pass[] = ['default', 'flags'];

export const ROUTES: PageRoute[] = [
  // #700 also scans home in photo mode with a seeded synthetic photo: the
  // flags pass carries photo mode and the photo (#742), so home is scanned
  // there in photo mode and in the default pass with the seasonal hero.
  {
    file: 'src/pages/index.astro',
    url: '/',
    callers: ['visitor', 'homeowner'],
    passes: BOTH,
    main: { text: SEED.announcementPublicTitle },
  },
  {
    file: 'src/pages/404.astro',
    url: '/pages-check-no-such-page',
    callers: ['visitor'],
    passes: ['default'],
    status: 404,
    main: { selector: 'main p:not(.eyebrow)' },
  },
  {
    file: 'src/pages/about.astro',
    url: '/about',
    callers: ['visitor'],
    passes: ['default'],
    main: { selector: 'main p:not(.eyebrow)' },
  },
  {
    file: 'src/pages/account.astro',
    url: '/account',
    callers: ['homeowner'],
    passes: ['default'],
    // The sign-in methods table, rendered on the server (#725).
    main: { selector: 'main table' },
  },
  {
    file: 'src/pages/admin/index.astro',
    url: '/admin',
    callers: ['board'],
    passes: ['default'],
    // The Overview, rendered on the server (#743); see ADMIN_NO_JS for the
    // named exception on the panels.
    main: { text: 'Quick actions' },
  },
  {
    file: 'src/pages/admin/jump.astro',
    url: '/admin/jump?q=annual',
    callers: ['board'],
    passes: ['default'],
    // Jump search's results, rendered on the server (#746).
    main: { text: SEED.meetingTitle },
  },
  {
    file: 'src/pages/admin/[section].astro',
    url: '/admin/announcements',
    callers: ['board'],
    passes: ['default'],
    // A panel is a JavaScript island; with it off, the notice (#743).
    main: { text: 'This panel needs JavaScript' },
  },
  {
    file: 'src/pages/announcements.astro',
    url: '/announcements',
    callers: ['visitor', 'homeowner'],
    passes: ['default'],
    main: { text: SEED.announcementPublicTitle },
  },
  {
    file: 'src/pages/calendar.astro',
    url: '/calendar',
    // Its meetings follow the caller's tier.
    callers: ['visitor', 'homeowner'],
    passes: ['default'],
    // The harness builds with no Association Calendar configured, so the
    // page holds the site's own records in its month grid.
    main: { selector: 'main #cal table' },
  },
  {
    file: 'src/pages/contact.astro',
    url: '/contact',
    callers: ['visitor'],
    passes: BOTH,
    main: { selector: 'main form' },
  },
  {
    file: 'src/pages/documents.astro',
    url: '/documents',
    callers: ['visitor', 'homeowner'],
    passes: ['default'],
    main: { text: SEED.documentPublicTitle },
  },
  {
    file: 'src/pages/dues.astro',
    url: '/dues',
    callers: ['visitor'],
    passes: BOTH,
    // The resident-mode notice, or the annual assessment in official mode.
    main: { selector: 'main .dashboard-page__lead, main .stat-card' },
  },
  {
    file: 'src/pages/elections.astro',
    url: '/elections',
    callers: ['visitor', 'homeowner'],
    passes: BOTH,
    main: { text: SEED.electionRecordedTitle },
  },
  {
    file: 'src/pages/login.astro',
    url: '/login',
    callers: ['visitor'],
    passes: ['default'],
    main: { selector: 'main form' },
  },
  {
    file: 'src/pages/lot-records.astro',
    url: '/lot-records',
    callers: ['homeowner'],
    passes: ['flags'],
    main: { text: SEED.ledgerChargeDescription },
  },
  {
    file: 'src/pages/lot-records/payments/[id].astro',
    url: `/lot-records/payments/${SEED.paymentId}`,
    callers: ['homeowner'],
    passes: ['flags'],
    main: { selector: 'main p:not(.eyebrow)' },
  },
  {
    file: 'src/pages/meetings.astro',
    url: '/meetings',
    callers: ['visitor', 'homeowner'],
    passes: ['default'],
    main: { text: SEED.meetingTitle },
  },
  {
    file: 'src/pages/meetings/[id].astro',
    url: `/meetings/${SEED.meetingId}`,
    callers: ['visitor'],
    passes: ['default'],
    main: { text: SEED.meetingTitle },
  },
  {
    file: 'src/pages/privacy.astro',
    url: '/privacy',
    callers: ['visitor'],
    passes: BOTH,
    main: { selector: 'main p:not(.eyebrow)' },
  },
  {
    file: 'src/pages/proxies.astro',
    url: '/proxies',
    callers: ['homeowner'],
    passes: ['flags'],
    main: { selector: 'main form' },
  },
  {
    file: 'src/pages/register.astro',
    url: '/register',
    callers: ['visitor'],
    passes: ['default'],
    main: { selector: 'main form' },
  },
  {
    file: 'src/pages/reset-password.astro',
    // With a token, as the reset email's link opens it: without one the page
    // is its broken-link notice, and the form is what needs scanning (#722).
    url: '/reset-password?token=pages-reset-token',
    callers: ['visitor'],
    passes: ['default'],
    main: { selector: 'main form' },
  },
  {
    file: 'src/pages/resolutions.astro',
    url: '/resolutions',
    callers: ['visitor', 'homeowner'],
    passes: ['default'],
    main: { text: SEED.resolutionTitle },
  },
  {
    file: 'src/pages/search.astro',
    // Site Search (#734): a query matching the seeded public document, whose
    // results render on the server.
    url: '/search?q=guidelines',
    callers: ['visitor', 'homeowner'],
    passes: ['default'],
    main: { text: SEED.documentPublicTitle },
  },
  {
    file: 'src/pages/tenant-invite.astro',
    // A live seeded invitation (#722): a visitor gets the Sign in and Create
    // an account buttons, a homeowner the Claim button. Only a live one says
    // the board approved access, so a token the app no longer recognises
    // fails the main-content check instead of scanning the broken link.
    url: `/tenant-invite?token=${SEED.invitationToken}`,
    callers: ['visitor', 'homeowner'],
    passes: ['flags'],
    main: { text: 'The board has approved tenant access for you' },
  },
  {
    file: 'src/pages/tenants.astro',
    url: '/tenants',
    callers: ['homeowner'],
    passes: ['flags'],
    // The seeded Tenancy on the homeowner's own Lot (#725).
    main: { text: SEED.ownTenancy.name },
  },
  {
    file: 'src/pages/verify-property.astro',
    url: '/verify-property',
    callers: ['visitor'],
    passes: ['default'],
    main: { selector: 'main form' },
  },
  {
    file: 'src/pages/vote.astro',
    url: '/vote',
    callers: ['homeowner'],
    passes: ['flags'],
    main: { text: SEED.electionOpenTitle },
  },
];

/**
 * The named `/admin` exception of the redesign (#715): with JavaScript off,
 * the shell, navigation, Overview, jump search and the first view of Review,
 * Reports and Compliance render server content, and every other panel shows
 * NEEDS_JS_NOTICE with the panel's island hidden. Each list gains its
 * entries in the slice that delivers the surface: the shell and Overview
 * arrived with #743, jump search arrives with #746 and the three server-read
 * panels with #747, which move from `needsJs` to `serverRendered`.
 */
export const ADMIN_NO_JS: {
  /** Admin URLs that must render this text with JavaScript off. */
  serverRendered: { url: string; text: string }[];
  /** Admin URLs that must show the needs-JavaScript notice instead. */
  needsJs: string[];
} = {
  serverRendered: [
    { url: '/admin', text: 'Quick actions' },
    // A legacy `?section=` link lands on the Overview: there is no shim.
    { url: '/admin?section=site', text: 'Quick actions' },
    // Jump search's no-JavaScript page (#746).
    { url: '/admin/jump?q=annual', text: SEED.meetingTitle },
    // The three server-read panels (#747). Each text shows only once the
    // panel holds its read, never while it loads: the default pass's seed
    // has no review flag and no saved report, and its board caller is no
    // System Administrator, so Compliance renders its capability card. (The
    // flags pass seeds all three, #749, but never scans these routes.)
    { url: '/admin/review', text: 'No review flags.' },
    { url: '/admin/reports', text: 'No reports yet.' },
    { url: '/admin/compliance', text: 'Requires System Administrator access' },
  ],
  needsJs: ADMIN_SECTIONS.filter(({ serverRead }) => !serverRead).map(
    ({ slug }) => `/admin/${slug}`,
  ),
};

export const NEEDS_JS_NOTICE = 'This panel needs JavaScript';

/**
 * The header's menus (#719), checked on `/` with JavaScript off: each opens
 * from its button, at the width that shows the button, and closes on Esc and
 * on a click at `outside`, a point clear of the open menu.
 */
export const HEADER_MENUS: {
  id: string;
  button: string;
  viewport: { width: number; height: number };
  outside: { x: number; y: number };
}[] = [
  {
    id: 'governance-menu',
    button: 'Governance',
    viewport: { width: 1280, height: 800 },
    // The hero's illustration, right of its text: home's quick links begin
    // near the fold (#727), so the old point at y 700 followed one.
    outside: { x: 1200, y: 300 },
  },
  {
    id: 'site-menu',
    button: 'Open menu',
    viewport: { width: 390, height: 844 },
    outside: { x: 20, y: 400 },
  },
];

/** A route's scans in one pass, one per caller. */
export function scansFor(pass: Pass): { route: PageRoute; caller: Caller }[] {
  return ROUTES.filter((route) => route.passes.includes(pass)).flatMap(
    (route) => route.callers.map((caller) => ({ route, caller })),
  );
}
