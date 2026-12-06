// Central branding + site-mode presentation logic.
// Pure module (no server/runtime imports) so it is usable in .astro, React islands, and unit tests.
import type { SiteSettings } from './types';

export const SITE_NAME = 'The Valleys at Ashebrook Residents';
export const NEIGHBORHOOD = 'The Valleys at Ashebrook';
export const OFFICIAL_ORG_NAME = 'Valleys at Ashebrook HOA';

/** One-line disclaimer shown in the footer when official mode is off. */
export const DISCLAIMER_SHORT =
  `Not affiliated with, endorsed by, or operated by the ${OFFICIAL_ORG_NAME} or its board. ` +
  'An independent site built and maintained by a resident of the neighborhood.';

/** Paragraphs for the /about page. */
export const DISCLAIMER_LONG: string[] = [
  `This is an independent, resident-built information hub for neighbors in ${NEIGHBORHOOD}. ` +
    'It gathers announcements, a community calendar, and documents in one place.',
  `It is not affiliated with, endorsed by, or operated by the ${OFFICIAL_ORG_NAME} or its board, ` +
    'and the HOA does not own or control it.',
  'The site runs on a resident’s personal accounts and a personally owned domain, ' +
    'and is built and maintained by that resident on their own initiative.',
  'For official HOA business — dues, governing decisions, or disputes — please contact the ' +
    'HOA or its management company directly.',
  'To reach the resident who maintains this site, use the Contact page.',
];

/** The association's legal name, as its own documents give it (#676). */
export const OFFICIAL_LEGAL_NAME =
  'Valleys at Ashebrook Homeowners Association, Inc.';

/** The footer note in official mode, in place of the disclaimer (#676). */
export const OFFICIAL_FOOTER_NOTE = `The official website of ${OFFICIAL_LEGAL_NAME}, Raleigh, North Carolina.`;

/** The footer tagline in resident mode; official mode has none (#676). */
export const RESIDENT_TAGLINE = 'Kept by a neighbor, for neighbors.';

export interface NavLink {
  href: string;
  label: string;
}

/** A Governance menu item, with the description the menu shows under it. */
export interface GovernanceLink extends NavLink {
  description: string;
}

/** The Governance menu, in order, with the approved descriptions (#676). */
export const GOVERNANCE_LINKS: GovernanceLink[] = [
  {
    href: '/meetings',
    label: 'Meetings',
    description: 'Agendas before, minutes after',
  },
  {
    href: '/resolutions',
    label: 'Resolutions',
    description: 'Decisions the board has adopted',
  },
  {
    href: '/elections',
    label: 'Elections',
    description: 'Candidates, results and your lot’s ballot',
  },
];

const CONTACT_LINK: NavLink = { href: '/contact', label: 'Contact' };

/**
 * The neighborhood pages: Announcements, Calendar, Documents, and Dues in
 * official mode only, since /dues answers 404 otherwise.
 */
function neighborhoodLinks(officialMode: boolean): NavLink[] {
  return [
    { href: '/announcements', label: 'Announcements' },
    { href: '/calendar', label: 'Calendar' },
    { href: '/documents', label: 'Documents' },
    ...(officialMode ? [{ href: '/dues', label: 'Dues' }] : []),
  ];
}

/**
 * The header's main navigation (#719): the neighborhood pages, then the
 * Governance menu, then Contact. The brand links home, so Home is not here.
 */
export function siteNav(officialMode: boolean): {
  neighborhood: NavLink[];
  governance: GovernanceLink[];
  contact: NavLink;
} {
  return {
    neighborhood: neighborhoodLinks(officialMode),
    governance: GOVERNANCE_LINKS,
    contact: CONTACT_LINK,
  };
}

export interface FooterColumn {
  title: string;
  links: NavLink[];
}

/** The footer's Neighborhood, Governance and This site columns (#676, #719). */
export function footerColumns(
  s: Pick<SiteSettings, 'officialMode' | 'aboutBody'>,
): FooterColumn[] {
  return [
    { title: 'Neighborhood', links: neighborhoodLinks(s.officialMode) },
    { title: 'Governance', links: GOVERNANCE_LINKS },
    {
      title: 'This site',
      links: [
        ...(hasAboutPage(s) ? [{ href: '/about', label: 'About' }] : []),
        CONTACT_LINK,
        { href: '/privacy', label: 'Privacy' },
      ],
    },
  ];
}

/** The footer note: the official note, or the resident disclaimer. */
export function footerNote(
  s: Pick<SiteSettings, 'officialMode' | 'disclaimerText'>,
): string {
  return s.officialMode ? OFFICIAL_FOOTER_NOTE : disclaimer(s);
}

type ModeName = Pick<SiteSettings, 'officialMode' | 'siteName'>;
/**
 * The gates the header's account links depend on. Named for voting because
 * that was its first use; it now carries every flag a member link is gated on,
 * and a new flag joins it rather than growing a second parameter.
 */
export type VotingMode = Pick<
  SiteSettings,
  'officialMode' | 'liveVotingEnabled' | 'lotRecordsEnabled'
> &
  Partial<Pick<SiteSettings, 'tenantAccessEnabled'>>;

/** Header sub-brand tag. */
export function brandTag(officialMode: boolean): string {
  return officialMode ? 'Homeowners Association' : 'Residents';
}

/** Footer disclaimer text: the board-editable override, or the built-in copy when blank. */
export function disclaimer(s: Pick<SiteSettings, 'disclaimerText'>): string {
  return s.disclaimerText.trim() || DISCLAIMER_SHORT;
}

/**
 * Whether /about exists. The built-in copy denies any HOA affiliation, so in
 * official mode the page exists only once the board has written its own text.
 * The page, the sitemap and the footer's About link all ask here so they
 * cannot disagree.
 */
export function hasAboutPage(
  s: Pick<SiteSettings, 'officialMode' | 'aboutBody'>,
): boolean {
  return !s.officialMode || s.aboutBody.trim() !== '';
}

/** /about meta description. */
export function aboutDescription(
  s: Pick<SiteSettings, 'officialMode'>,
): string {
  return s.officialMode
    ? `About the ${OFFICIAL_ORG_NAME} website.`
    : `About this independent, resident-run site for ${NEIGHBORHOOD} — and its relationship to the HOA.`;
}

/**
 * /about page paragraphs: the board-editable override split on blank lines
 * (trimmed, empties dropped), or the built-in paragraphs when blank.
 */
export function aboutParagraphs(s: Pick<SiteSettings, 'aboutBody'>): string[] {
  const body = s.aboutBody.trim();
  if (!body) return DISCLAIMER_LONG;
  return body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** The home hero's built-in heading, in both modes (#676 §2). */
export const HERO_HEADING = 'Home, in the City of Oaks.';

/** The home hero's built-in lede, by mode (#676 §2). */
export const HERO_LEDE = {
  resident:
    'Announcements, the community calendar and neighborhood documents for The Valleys at Ashebrook, gathered in one place by a neighbor.',
  official:
    'News from the board, the community calendar, governing documents and dues for every homeowner in The Valleys at Ashebrook.',
} as const;

/** The home hero's heading: the board's welcome heading, or the built-in one when blank. */
export function heroHeading(s: Pick<SiteSettings, 'welcomeHeading'>): string {
  return s.welcomeHeading.trim() || HERO_HEADING;
}

/** The home hero's lede: the board's welcome body, or the mode's built-in lede when blank. */
export function heroLede(
  s: Pick<SiteSettings, 'welcomeBody' | 'officialMode'>,
): string {
  return (
    s.welcomeBody.trim() ||
    (s.officialMode ? HERO_LEDE.official : HERO_LEDE.resident)
  );
}

/** Minimal auth shape the header needs (structurally satisfied by AuthContext). */
export interface AccountNavAuth {
  contentTier: 'visitor' | 'homeowner' | 'board';
  lotIds: string[];
  /** Absent reads as none. Only `tenant` is consulted. */
  capabilities?: ReadonlySet<string>;
}

export interface AccountNav {
  signedIn: boolean;
  links: NavLink[];
}

const TENANTS_LINK: NavLink = { href: '/tenants', label: 'Tenants' };

/**
 * Account affordances for the public header, driven by the resolved caller:
 * anonymous → sign in / register; a tenant who owns nothing → documents and
 * account (#294); a signed-in user without a verified home → verify property; a board member → the admin panel; a verified homeowner →
 * the proxy surface when official mode is on (the only homeowner-write
 * surface today; 404s when the mode is off, so the link must follow the
 * mode), else nothing extra.
 */
export function accountNav(
  auth: AccountNavAuth | null,
  mode: VotingMode = {
    officialMode: false,
    liveVotingEnabled: false,
    lotRecordsEnabled: false,
  },
): AccountNav {
  const tenantsOpen = mode.officialMode && mode.tenantAccessEnabled === true;
  if (!auth)
    return {
      signedIn: false,
      links: [
        { href: '/login', label: 'Sign in' },
        { href: '/register', label: 'Create account' },
      ],
    };
  if (auth.contentTier === 'board')
    return {
      signedIn: true,
      links: [
        { href: '/admin', label: 'Admin' },
        ...(auth.lotIds.length > 0 &&
        mode.officialMode &&
        mode.liveVotingEnabled
          ? [{ href: '/vote', label: 'Vote' }]
          : []),
        // A board admin who holds a Lot reads that Lot's records on the
        // homeowner surface like anyone else (ADR 0024) — the page gates on
        // the `member` capability, which they have. Holding no Lot, they get
        // no link: the admin panel is where they read every Lot.
        ...(auth.lotIds.length > 0 &&
        mode.officialMode &&
        mode.lotRecordsEnabled
          ? [{ href: '/lot-records', label: 'Lot records' }]
          : []),
        // Likewise `/tenants` (#294), which needs both of its gates.
        ...(auth.lotIds.length > 0 && tenantsOpen ? [TENANTS_LINK] : []),
      ],
    };
  // A tenant who owns nothing (#294) reads the documents the board marks for
  // tenants and keeps their account; "Verify your property" is not for them.
  if (
    auth.contentTier !== 'homeowner' &&
    auth.lotIds.length === 0 &&
    auth.capabilities?.has('tenant')
  )
    return {
      signedIn: true,
      links: [
        { href: '/documents', label: 'Documents' },
        { href: '/account', label: 'Account' },
      ],
    };
  if (auth.contentTier !== 'homeowner')
    return {
      signedIn: true,
      links: [{ href: '/verify-property', label: 'Verify your property' }],
    };
  if (auth.lotIds.length === 0)
    return {
      signedIn: true,
      links: [{ href: '/verify-property', label: 'Verify your property' }],
    };
  if (mode.officialMode)
    return {
      signedIn: true,
      links: [
        { href: '/proxies', label: 'Proxies' },
        ...(mode.liveVotingEnabled ? [{ href: '/vote', label: 'Vote' }] : []),
        // ADR 0024: the reader's own lot's records. Both flags, like the page
        // itself, which answers 404 rather than 403 when either is off — so a
        // link shown while the page is dark would be a link to nothing.
        ...(mode.lotRecordsEnabled
          ? [{ href: '/lot-records', label: 'Lot records' }]
          : []),
        // #294: the owner's Tenants page, which needs both gates like the
        // requests it makes.
        ...(tenantsOpen ? [TENANTS_LINK] : []),
      ],
    };
  return { signedIn: true, links: [] };
}

const ACCOUNT_LINK: NavLink = { href: '/account', label: 'Account' };

/**
 * A signed-in caller's links for the header's account menu and the phone
 * menu (#719): their account links, then Account, listed once (a tenant's
 * links already end with it). A visitor has none: they get Sign in and
 * Create account from `accountNav` instead.
 */
export function accountMenuLinks(
  auth: AccountNavAuth | null,
  mode?: VotingMode,
): NavLink[] {
  const nav = accountNav(auth, mode);
  if (!nav.signedIn) return [];
  return nav.links.some((l) => l.href === ACCOUNT_LINK.href)
    ? nav.links
    : [...nav.links, ACCOUNT_LINK];
}

/** The Member dashboard's pages (#725), in the order its sidebar lists them. */
export type DashboardPage =
  '/account' | '/lot-records' | '/proxies' | '/tenants' | '/dues';

export interface DashboardNavLink extends NavLink {
  href: DashboardPage;
  /** The page being read, marked `aria-current="page"`. */
  current: boolean;
}

/**
 * The Member dashboard's "Your account" sidebar (#725, the LotRecords
 * artboard). Each page is listed only when its own page would open, so the
 * sidebar never links to a 404. Lot records and Proxies also wait for a Lot
 * held, as the header's `accountNav` does, though they open without one to
 * ask the reader to verify; unlike `accountNav`, the tier is not checked, so
 * a board caller holding a Lot still sees Proxies and Dues:
 *
 * | Page        | Listed when                                              |
 * | ----------- | -------------------------------------------------------- |
 * | Account     | signed in                                                |
 * | Lot records | a Lot held, official mode and `lotRecordsEnabled`        |
 * | Proxies     | a Lot held and official mode                             |
 * | Tenants     | a Lot held, official mode and `tenantAccessEnabled`      |
 * | Dues        | official mode                                            |
 *
 * The page being read is always listed: it exists, since the reader is on
 * it (`/tenants` while a Tenancy is on file with tenant access off, `/dues`
 * in resident mode). A signed-out reader gets no sidebar.
 */
export function dashboardNav(
  auth: AccountNavAuth | null,
  mode: VotingMode,
  current: DashboardPage,
): DashboardNavLink[] {
  if (!auth) return [];
  const holdsLot = auth.lotIds.length > 0;
  const official = mode.officialMode;
  const pages: [DashboardPage, string, boolean][] = [
    ['/account', 'Account', true],
    [
      '/lot-records',
      'Lot records',
      holdsLot && official && mode.lotRecordsEnabled,
    ],
    ['/proxies', 'Proxies', holdsLot && official],
    [
      '/tenants',
      'Tenants',
      holdsLot && official && mode.tenantAccessEnabled === true,
    ],
    ['/dues', 'Dues', official],
  ];
  return pages
    .filter(([href, , listed]) => listed || href === current)
    .map(([href, label]) => ({ href, label, current: href === current }));
}

/** Name shown in titles + footer copyright: the org name in official mode, else the fixed resident brand. */
export function displayName(s: ModeName): string {
  // Off-mode name is the fixed resident brand, NOT the stored siteName: a legacy
  // settings blob carries the old default hoaName ("Valleys at Ashebrook HOA"), which
  // must never surface in unofficial mode. siteName is not admin-editable, so the
  // constant is the source of truth here.
  return s.officialMode ? OFFICIAL_ORG_NAME : SITE_NAME;
}

/** Full <title> string; "Home" gets no suffix separator. */
export function siteTitle(pageTitle: string, s: ModeName): string {
  const name = displayName(s);
  return pageTitle === 'Home' ? name : `${pageTitle} | ${name}`;
}
