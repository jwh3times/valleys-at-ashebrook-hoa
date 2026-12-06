import { describe, it, expect } from 'vitest';
import {
  siteNav,
  brandTag,
  displayName,
  siteTitle,
  accountNav,
  disclaimer,
  aboutParagraphs,
  SITE_NAME,
  OFFICIAL_ORG_NAME,
  DISCLAIMER_SHORT,
  DISCLAIMER_LONG,
  accountMenuLinks,
  dashboardNav,
} from '../../src/lib/site';
import {
  normalizeSiteSettings,
  DEFAULT_SITE_SETTINGS,
} from '../../src/lib/types';

describe('site branding helpers', () => {
  it('hides the Dues nav link when official mode is off, shows it when on', () => {
    expect(siteNav(false).neighborhood.some((l) => l.href === '/dues')).toBe(
      false,
    );
    expect(siteNav(true).neighborhood.some((l) => l.href === '/dues')).toBe(
      true,
    );
  });

  it('lists Meetings, Resolutions and Elections, in that order, under Governance', () => {
    expect(siteNav(false).governance.map((l) => l.href)).toEqual([
      '/meetings',
      '/resolutions',
      '/elections',
    ]);
  });

  it('brandTag reflects the mode', () => {
    expect(brandTag(false)).toBe('Residents');
    expect(brandTag(true)).toBe('Homeowners Association');
  });

  it('displayName uses the resident name when off and the org name when on', () => {
    const base = { ...DEFAULT_SITE_SETTINGS };
    expect(displayName({ ...base, officialMode: false })).toBe(SITE_NAME);
    expect(displayName({ ...base, officialMode: true })).toBe(
      OFFICIAL_ORG_NAME,
    );
  });

  it('siteTitle drops the suffix for Home and adds it otherwise', () => {
    const s = { ...DEFAULT_SITE_SETTINGS, officialMode: false };
    expect(siteTitle('Home', s)).toBe(SITE_NAME);
    expect(siteTitle('Dues', s)).toBe(`Dues | ${SITE_NAME}`);
  });
});

describe('accountNav', () => {
  const hrefs = (auth: Parameters<typeof accountNav>[0]) =>
    accountNav(auth).links.map((l) => l.href);

  it('offers Sign in and Create account to anonymous visitors', () => {
    const nav = accountNav(null);
    expect(nav.signedIn).toBe(false);
    expect(nav.links).toEqual([
      { href: '/login', label: 'Sign in' },
      { href: '/register', label: 'Create account' },
    ]);
  });

  it('sends a signed-in user with no verified home to verify-property', () => {
    const nav = accountNav({ contentTier: 'visitor', lotIds: [] });
    expect(nav.signedIn).toBe(true);
    expect(hrefs({ contentTier: 'visitor', lotIds: [] })).toEqual([
      '/verify-property',
    ]);
  });

  it('gives a verified homeowner just the signed-in state (sign out only)', () => {
    const nav = accountNav({ contentTier: 'homeowner', lotIds: ['p1'] });
    expect(nav.signedIn).toBe(true);
    expect(nav.links).toEqual([]);
  });

  it('links a board member to the admin panel', () => {
    const nav = accountNav({ contentTier: 'board', lotIds: [] });
    expect(nav.signedIn).toBe(true);
    expect(hrefs({ contentTier: 'board', lotIds: [] })).toEqual(['/admin']);
  });
});

describe('accountNav proxies link', () => {
  const homeowner = {
    contentTier: 'homeowner' as const,
    lotIds: ['p1'],
  };

  it('offers /proxies to a verified homeowner in official mode', () => {
    const nav = accountNav(homeowner, {
      officialMode: true,
      liveVotingEnabled: false,
      lotRecordsEnabled: false,
    });
    expect(nav.links).toContainEqual({ href: '/proxies', label: 'Proxies' });
  });

  it('hides /proxies when official mode is off (and when the arg is omitted)', () => {
    expect(
      accountNav(homeowner, {
        officialMode: false,
        liveVotingEnabled: false,
        lotRecordsEnabled: false,
      }).links,
    ).toEqual([]);
    expect(accountNav(homeowner).links).toEqual([]);
  });

  it('does not offer /proxies to unverified users, anonymous, or board (board keeps Admin)', () => {
    expect(
      accountNav(
        { contentTier: 'homeowner', lotIds: [] },
        {
          officialMode: true,
          liveVotingEnabled: false,
          lotRecordsEnabled: false,
        },
      ).links,
    ).toEqual([{ href: '/verify-property', label: 'Verify your property' }]);
    expect(
      accountNav(null, {
        officialMode: true,
        liveVotingEnabled: false,
        lotRecordsEnabled: false,
      }).links,
    ).toEqual([
      { href: '/login', label: 'Sign in' },
      { href: '/register', label: 'Create account' },
    ]);
    expect(
      accountNav(
        { contentTier: 'board', lotIds: [] },
        {
          officialMode: true,
          liveVotingEnabled: false,
          lotRecordsEnabled: false,
        },
      ).links,
    ).toEqual([{ href: '/admin', label: 'Admin' }]);
  });
});

describe('accountNav lot records link', () => {
  const homeowner = {
    contentTier: 'homeowner' as const,
    lotIds: ['p1'],
  };

  it('offers /lot-records when both gates are on', () => {
    const nav = accountNav(homeowner, {
      officialMode: true,
      liveVotingEnabled: false,
      lotRecordsEnabled: true,
    });
    expect(nav.links).toContainEqual({
      href: '/lot-records',
      label: 'Lot records',
    });
  });

  it('hides it whenever either gate is off', () => {
    // The page itself answers 404 with either flag off, so a link shown then
    // would lead nowhere.
    for (const mode of [
      {
        officialMode: true,
        liveVotingEnabled: false,
        lotRecordsEnabled: false,
      },
      {
        officialMode: false,
        liveVotingEnabled: false,
        lotRecordsEnabled: true,
      },
    ])
      expect(accountNav(homeowner, mode).links).not.toContainEqual(
        expect.objectContaining({ href: '/lot-records' }),
      );
  });

  it('offers it to a board admin who holds a lot', () => {
    // ADR 0024: a board admin with Lot Authority reads their own lot on the
    // homeowner surface under the same conditions as anyone else. The case
    // below (no lot) is decided by an earlier branch and proves nothing about
    // this one.
    expect(
      accountNav(
        { contentTier: 'board', lotIds: ['p1'] },
        {
          officialMode: true,
          liveVotingEnabled: false,
          lotRecordsEnabled: true,
        },
      ).links,
    ).toContainEqual({ href: '/lot-records', label: 'Lot records' });
  });

  it('hides it from a board admin who holds a lot when the gate is off', () => {
    expect(
      accountNav(
        { contentTier: 'board', lotIds: ['p1'] },
        {
          officialMode: true,
          liveVotingEnabled: false,
          lotRecordsEnabled: false,
        },
      ).links,
    ).not.toContainEqual(expect.objectContaining({ href: '/lot-records' }));
  });

  it('does not offer it to a board member who holds no lot', () => {
    // Board access is not Lot Authority: they read every lot through /admin,
    // and this surface is for a lot's own holders.
    expect(
      accountNav(
        { contentTier: 'board', lotIds: [] },
        {
          officialMode: true,
          liveVotingEnabled: false,
          lotRecordsEnabled: true,
        },
      ).links,
    ).toEqual([{ href: '/admin', label: 'Admin' }]);
  });

  it('does not offer it to an unverified account', () => {
    expect(
      accountNav(
        { contentTier: 'homeowner', lotIds: [] },
        {
          officialMode: true,
          liveVotingEnabled: false,
          lotRecordsEnabled: true,
        },
      ).links,
    ).toEqual([{ href: '/verify-property', label: 'Verify your property' }]);
  });
});

describe('accountNav live voting link', () => {
  const homeowner = { contentTier: 'homeowner' as const, lotIds: ['p1'] };
  const bothOn = {
    officialMode: true,
    liveVotingEnabled: true,
    lotRecordsEnabled: false,
  };

  it('shows Proxies in official mode and Vote only when both flags are on', () => {
    expect(
      accountNav(homeowner, {
        officialMode: true,
        liveVotingEnabled: false,
        lotRecordsEnabled: false,
      }).links,
    ).toEqual([{ href: '/proxies', label: 'Proxies' }]);
    expect(accountNav(homeowner, bothOn).links).toEqual([
      { href: '/proxies', label: 'Proxies' },
      { href: '/vote', label: 'Vote' },
    ]);
  });

  it('adds Vote alongside Admin only for board members with verified properties', () => {
    expect(
      accountNav({ contentTier: 'board', lotIds: [] }, bothOn).links,
    ).toEqual([{ href: '/admin', label: 'Admin' }]);
    expect(
      accountNav({ contentTier: 'board', lotIds: ['p1'] }, bothOn).links,
    ).toEqual([
      { href: '/admin', label: 'Admin' },
      { href: '/vote', label: 'Vote' },
    ]);
  });

  it('fails closed for a visitor context that still carries property IDs', () => {
    expect(
      accountNav({ contentTier: 'visitor', lotIds: ['p1'] }, bothOn).links,
    ).toEqual([{ href: '/verify-property', label: 'Verify your property' }]);
  });
});

describe('editable disclaimer + about copy', () => {
  it('disclaimer uses the built-in text when blank and the override when set', () => {
    expect(disclaimer({ disclaimerText: '' })).toBe(DISCLAIMER_SHORT);
    expect(disclaimer({ disclaimerText: '   ' })).toBe(DISCLAIMER_SHORT);
    expect(disclaimer({ disclaimerText: 'Custom disclaimer.' })).toBe(
      'Custom disclaimer.',
    );
  });

  it('aboutParagraphs uses the built-in paragraphs when blank', () => {
    expect(aboutParagraphs({ aboutBody: '' })).toEqual(DISCLAIMER_LONG);
    expect(aboutParagraphs({ aboutBody: '  \n  ' })).toEqual(DISCLAIMER_LONG);
  });

  it('aboutParagraphs splits the override on blank lines, trimming each', () => {
    const body = 'First para.\n\nSecond para.\n\n  Third.  ';
    expect(aboutParagraphs({ aboutBody: body })).toEqual([
      'First para.',
      'Second para.',
      'Third.',
    ]);
  });
});

describe('normalizeSiteSettings', () => {
  it('defaults officialMode to false and siteName to the resident name', () => {
    const s = normalizeSiteSettings({});
    expect(s.officialMode).toBe(false);
    expect(s.siteName).toBe(DEFAULT_SITE_SETTINGS.siteName);
  });

  it('maps a legacy hoaName onto siteName and drops hoaName', () => {
    const s = normalizeSiteSettings({ hoaName: 'Old Name' });
    expect(s.siteName).toBe('Old Name');
    expect('hoaName' in s).toBe(false);
  });

  it('prefers an explicit siteName over a legacy hoaName', () => {
    expect(
      normalizeSiteSettings({ siteName: 'New', hoaName: 'Old' }).siteName,
    ).toBe('New');
  });

  it('coerces officialMode to a strict boolean', () => {
    expect(normalizeSiteSettings({ officialMode: 'yes' }).officialMode).toBe(
      false,
    );
    expect(normalizeSiteSettings({ officialMode: true }).officialMode).toBe(
      true,
    );
  });

  it('defaults the editable copy fields to empty and passes them through when set', () => {
    const blank = normalizeSiteSettings({});
    expect(blank.disclaimerText).toBe('');
    expect(blank.aboutBody).toBe('');
    const set = normalizeSiteSettings({
      disclaimerText: 'D',
      aboutBody: 'A\n\nB',
    });
    expect(set.disclaimerText).toBe('D');
    expect(set.aboutBody).toBe('A\n\nB');
  });
});

// #294 slice 4 (spec decision 4): a tenant who owns nothing reads documents
// and manages their account; an owner, with tenant access on, manages their
// tenants.
describe('accountNav for Tenant Access', () => {
  const allOn = {
    officialMode: true,
    liveVotingEnabled: false,
    lotRecordsEnabled: false,
    tenantAccessEnabled: true,
  };
  const hrefs = (
    auth: Parameters<typeof accountNav>[0],
    mode: Parameters<typeof accountNav>[1] = allOn,
  ) => accountNav(auth, mode).links.map((l) => l.href);

  it('offers a tenant who owns nothing Documents and Account, not property verification', () => {
    const tenant = {
      contentTier: 'visitor' as const,
      lotIds: [],
      capabilities: new Set(['tenant'] as const),
    };
    expect(hrefs(tenant)).toEqual(['/documents', '/account']);
    expect(accountNav(tenant, allOn).links.map((l) => l.label)).toEqual([
      'Documents',
      'Account',
    ]);
  });

  it('offers an owner the Tenants link only while both gates are on', () => {
    const owner = {
      contentTier: 'homeowner' as const,
      lotIds: ['p1'],
      capabilities: new Set(['member'] as const),
    };
    expect(hrefs(owner)).toContain('/tenants');
    expect(
      hrefs(owner, { ...allOn, tenantAccessEnabled: false }),
    ).not.toContain('/tenants');
    expect(hrefs(owner, { ...allOn, officialMode: false })).not.toContain(
      '/tenants',
    );
  });

  it('offers a board admin the Tenants link only when they hold a Lot', () => {
    expect(
      hrefs({ contentTier: 'board', lotIds: ['p1'], capabilities: new Set() }),
    ).toContain('/tenants');
    expect(
      hrefs({ contentTier: 'board', lotIds: [], capabilities: new Set() }),
    ).not.toContain('/tenants');
  });

  it('keeps an owner who is also a tenant on the owner links', () => {
    const both = {
      contentTier: 'homeowner' as const,
      lotIds: ['p1'],
      capabilities: new Set(['member', 'tenant'] as const),
    };
    expect(hrefs(both)).toEqual(['/proxies', '/tenants']);
  });
});

// #719: the header's account menu and the phone menu list a signed-in
// caller's links and then Account, once.
describe('accountMenuLinks', () => {
  const hrefs = (auth: Parameters<typeof accountMenuLinks>[0]) =>
    accountMenuLinks(auth, {
      officialMode: true,
      liveVotingEnabled: false,
      lotRecordsEnabled: false,
    }).map((l) => l.href);

  it('ends a verified homeowner’s links with Account', () => {
    expect(hrefs({ contentTier: 'homeowner', lotIds: ['p1'] })).toEqual([
      '/proxies',
      '/account',
    ]);
  });

  it('gives a board admin who holds no lot Admin, then Account', () => {
    expect(hrefs({ contentTier: 'board', lotIds: [] })).toEqual([
      '/admin',
      '/account',
    ]);
  });

  it('lists Account once for a tenant, whose links already end with it', () => {
    expect(
      hrefs({
        contentTier: 'visitor',
        lotIds: [],
        capabilities: new Set(['tenant'] as const),
      }),
    ).toEqual(['/documents', '/account']);
  });

  it('has no links for a visitor, who gets Sign in and Create account instead', () => {
    expect(hrefs(null)).toEqual([]);
  });
});

// #725: the Member dashboard's "Your account" sidebar. Each page shows only
// under its own page's test, so the sidebar never links to a 404.
describe('dashboardNav', () => {
  const allOn = {
    officialMode: true,
    liveVotingEnabled: false,
    lotRecordsEnabled: true,
    tenantAccessEnabled: true,
  };
  const homeowner = { contentTier: 'homeowner' as const, lotIds: ['p1'] };
  const hrefs = (...args: Parameters<typeof dashboardNav>) =>
    dashboardNav(...args).map((l) => l.href);

  it('lists every member page, in the drawn order, for a homeowner with every gate on', () => {
    expect(hrefs(homeowner, allOn, '/account')).toEqual([
      '/account',
      '/lot-records',
      '/proxies',
      '/tenants',
      '/dues',
    ]);
  });

  it('marks only the page being read as current', () => {
    expect(
      dashboardNav(homeowner, allOn, '/proxies')
        .filter((l) => l.current)
        .map((l) => l.href),
    ).toEqual(['/proxies']);
  });

  it('gives a signed-out reader no sidebar', () => {
    expect(hrefs(null, allOn, '/dues')).toEqual([]);
  });

  it('leaves out the official-mode pages in resident mode', () => {
    expect(
      hrefs(homeowner, { ...allOn, officialMode: false }, '/account'),
    ).toEqual(['/account']);
  });

  it('leaves out lot records and tenants while their own flags are off', () => {
    expect(
      hrefs(
        homeowner,
        { ...allOn, lotRecordsEnabled: false, tenantAccessEnabled: false },
        '/account',
      ),
    ).toEqual(['/account', '/proxies', '/dues']);
  });

  it('gives an account that holds no lot only Account and Dues', () => {
    expect(
      hrefs({ contentTier: 'visitor', lotIds: [] }, allOn, '/account'),
    ).toEqual(['/account', '/dues']);
  });

  it('still lists the page being read when its link would be hidden', () => {
    // `/tenants` stays open with tenant access off while a Tenancy is on file,
    // and `/dues` renders in resident mode: the reader is on the page, so it
    // exists.
    expect(
      hrefs(homeowner, { ...allOn, tenantAccessEnabled: false }, '/tenants'),
    ).toEqual(['/account', '/lot-records', '/proxies', '/tenants', '/dues']);
    expect(
      hrefs(homeowner, { ...allOn, officialMode: false }, '/dues'),
    ).toEqual(['/account', '/dues']);
  });
});
