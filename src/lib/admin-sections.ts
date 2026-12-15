// The admin panels and the sidebar's groups (#743, spec #715). One URL per
// panel: `/admin/<slug>`, slugs kebab-case labels. `/admin` itself is the
// Overview, so `overview` is no slug, and `jump` is reserved for jump search
// (#746). The FAQ panel joined Content with the FAQ feature (#744).

export interface AdminSection {
  slug: string;
  label: string;
  /** A 24-unit SVG path from the Admin artboard's icon set. */
  icon: string;
  /** Its first view is read and rendered on the server, so it works with
   * JavaScript off; every other panel says it needs JavaScript (#747). */
  serverRead?: true;
}

export interface AdminSectionGroup {
  title: string;
  sections: AdminSection[];
}

const ICONS = {
  overview: 'M3 12 12 4l9 8M5 10v10h14V10',
  doc: 'M14 3H6v18h12V7zM14 3v4h4',
  mega: 'M4 10v4h3l6 4V6L7 10z',
  cal: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  check: 'M6 3h9l3 3v15H6zM9 13l2 2 4-4',
  vote: 'M5 11h14v10H5zM9 11V7l3-3 3 3v4',
  key: 'M15 7a4 4 0 1 1-3 6.7L5 21H3v-2l7.3-7.3A4 4 0 0 1 15 7z',
  people:
    'M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  flag: 'M5 21V4h11l-2 4 2 4H5',
  shield: 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z',
  home: 'M3 11 12 4l9 7v9H3z',
  money: 'M3 6h18v13H3zM3 10h18',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  card: 'M3 6h18v13H3zM3 10h18M7 15h4',
  chat: 'M4 5h16v11H8l-4 4z',
  // The home page's FAQs & How-To card draws the same mark.
  question:
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01',
  chart: 'M4 20V10M10 20V4M16 20v-7',
  copy: 'M8 8h12v12H8zM4 16V4h12',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2 .5-1.5-1.5.5-2-3-1-1 2h-2l-1-2-3 1 .5 2L6 7.5 4 7 3 10l2 1v2l-2 1 1 3 2-.5 1.5 1.5-.5 2 3 1 1-2h2l1 2 3-1-.5-2 1.5-1.5 2 .5 1-3-2-1z',
} as const;

/** The Overview's own sidebar link, above the groups. */
export const ADMIN_OVERVIEW = {
  href: '/admin',
  label: 'Overview',
  icon: ICONS.overview,
} as const;

export const ADMIN_SECTION_GROUPS: AdminSectionGroup[] = [
  {
    title: 'Content',
    sections: [
      { slug: 'announcements', label: 'Announcements', icon: ICONS.mega },
      { slug: 'documents', label: 'Documents', icon: ICONS.doc },
      { slug: 'meetings', label: 'Meetings', icon: ICONS.cal },
      { slug: 'resolutions', label: 'Resolutions', icon: ICONS.check },
      { slug: 'faq', label: 'FAQ', icon: ICONS.question },
    ],
  },
  {
    title: 'Governance',
    sections: [
      { slug: 'elections', label: 'Elections', icon: ICONS.vote },
      { slug: 'proxies', label: 'Proxies', icon: ICONS.key },
      // "Board" before #743, renamed so it isn't confused with Board access.
      { slug: 'board-service', label: 'Board service', icon: ICONS.people },
      { slug: 'review', label: 'Review', icon: ICONS.flag, serverRead: true },
    ],
  },
  {
    title: 'People and access',
    sections: [
      { slug: 'roster', label: 'Roster', icon: ICONS.list },
      { slug: 'tenants', label: 'Tenants', icon: ICONS.people },
      { slug: 'access', label: 'Access', icon: ICONS.shield },
      { slug: 'board-access', label: 'Board access', icon: ICONS.shield },
    ],
  },
  {
    title: 'Lots and money',
    sections: [
      { slug: 'lot-records', label: 'Lot records', icon: ICONS.home },
      {
        slug: 'compliance',
        label: 'Compliance',
        icon: ICONS.flag,
        serverRead: true,
      },
      { slug: 'dues', label: 'Dues', icon: ICONS.money },
      { slug: 'dues-ledger', label: 'Dues ledger', icon: ICONS.list },
      { slug: 'payments', label: 'Payments', icon: ICONS.card },
    ],
  },
  {
    title: 'Tools',
    sections: [
      { slug: 'assistant', label: 'Assistant', icon: ICONS.chat },
      {
        slug: 'reports',
        label: 'Reports',
        icon: ICONS.chart,
        serverRead: true,
      },
      { slug: 'duplicates', label: 'Duplicates', icon: ICONS.copy },
    ],
  },
  {
    title: 'Settings',
    sections: [
      { slug: 'site-settings', label: 'Site Settings', icon: ICONS.gear },
    ],
  },
];

/** Every panel, in sidebar order. */
export const ADMIN_SECTIONS: AdminSection[] = ADMIN_SECTION_GROUPS.flatMap(
  (group) => group.sections,
);

/** The panel at `slug` with its sidebar group's title, or null for an unknown
 * or reserved one. */
export function adminSection(
  slug: string | undefined,
): (AdminSection & { group: string }) | null {
  for (const group of ADMIN_SECTION_GROUPS) {
    const section = group.sections.find((s) => s.slug === slug);
    if (section) return { ...section, group: group.title };
  }
  return null;
}
