// The site header as the canvas draws it (#719). Its two menus are native
// popovers, so they open without JavaScript and close on Esc and a click
// outside; the pages job checks that in a browser. Here the server markup is
// checked: the links in each mode and for each caller, which menu each button
// opens, and the slot the day/dusk control (#720) fills.
import { describe, it, expect } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import Header from '../../src/components/Header.astro';
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from '../../src/lib/types';
import type { AccountNavAuth } from '../../src/lib/site';

async function renderHeader(
  opts: {
    site?: Partial<SiteSettings>;
    auth?: AccountNavAuth;
    path?: string;
    slots?: Record<string, string>;
  } = {},
) {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  return container.renderToString(Header, {
    locals: {
      site: { ...DEFAULT_SITE_SETTINGS, ...opts.site },
      authContext: opts.auth ?? null,
    } as unknown as App.Locals,
    request: new Request(`http://localhost${opts.path ?? '/'}`),
    slots: opts.slots,
  });
}

/** The inner HTML of the first element carrying `attr` (an id or an aria-label). */
function region(html: string, attr: string): string {
  const open = html.match(new RegExp(`<(\\w+)[^>]*${attr}[^>]*>`));
  expect(open, `an element with ${attr}`).not.toBeNull();
  const tag = open![1]!;
  const from = open!.index! + open![0].length;
  // Balanced scan, so a nested element of the same tag doesn't end it early.
  let depth = 1;
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
  re.lastIndex = from;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return html.slice(from, m.index);
  }
  throw new Error(`unclosed <${tag}> for ${attr}`);
}

/**
 * The [name, href] pairs of the links in `html`, in order: the text a screen
 * reader announces, so `aria-hidden` content is left out.
 */
function links(html: string): [string, string][] {
  return [...html.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map(
    (m) => [
      m[2]!
        .replace(/<(\w+)[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/\1>/g, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
      m[1]!,
    ],
  );
}

/** The id of the popover the button labelled `name` opens. */
function popoverOpenedBy(html: string, name: RegExp): string {
  const button = [...html.matchAll(/<button[^>]*>[\s\S]*?<\/button>/g)]
    .map((m) => m[0])
    .find((b) => name.test(b.replace(/<[^>]+>/g, ' ')) || name.test(b));
  expect(button, `a button matching ${name}`).toBeDefined();
  const target = button!.match(/popovertarget="([^"]+)"/);
  expect(target, `${name} opens a popover`).not.toBeNull();
  const id = target![1]!;
  expect(html).toMatch(new RegExp(`<\\w+[^>]*id="${id}"[^>]*\\bpopover\\b`));
  return id;
}

const BOARD: AccountNavAuth = { contentTier: 'board', lotIds: [] };

describe('site header, main navigation', () => {
  it('links the neighborhood pages, the Governance menu and Contact', async () => {
    const html = await renderHeader();
    const main = region(html, 'aria-label="Main"');
    expect(links(main).map(([label]) => label)).toEqual([
      'Announcements',
      'Calendar',
      'Documents',
      'Meetings Agendas before, minutes after',
      'Resolutions Decisions the board has adopted',
      'Elections Candidates, results and your lot’s ballot',
      'Contact',
    ]);
    expect(main).toMatch(/<button[^>]*popovertarget[^>]*>\s*Governance/);
  });

  it('adds Dues after Documents in official mode only', async () => {
    const official = links(
      region(
        await renderHeader({ site: { officialMode: true } }),
        'aria-label="Main"',
      ),
    ).map(([, href]) => href);
    expect(official.slice(0, 4)).toEqual([
      '/announcements',
      '/calendar',
      '/documents',
      '/dues',
    ]);
    const resident = links(region(await renderHeader(), 'aria-label="Main"'));
    expect(resident.map(([, href]) => href)).toContain('/documents');
    expect(resident.map(([, href]) => href)).not.toContain('/dues');
  });

  it('wires the Governance button to the menu it opens', async () => {
    const html = await renderHeader();
    const id = popoverOpenedBy(html, /Governance/);
    expect(links(region(html, `id="${id}"`))).toEqual([
      ['Meetings Agendas before, minutes after', '/meetings'],
      ['Resolutions Decisions the board has adopted', '/resolutions'],
      ['Elections Candidates, results and your lot’s ballot', '/elections'],
    ]);
  });

  it('marks the current page, and the section and Governance button for a page under them', async () => {
    const calendar = region(
      await renderHeader({ path: '/calendar' }),
      'aria-label="Main"',
    );
    expect(calendar).toMatch(
      /<a[^>]*href="\/calendar"[^>]*aria-current="page"/,
    );
    expect(calendar.match(/aria-current="page"/g)).toHaveLength(1);

    const meeting = await renderHeader({ path: '/meetings/m-1' });
    const meetingNav = region(meeting, 'aria-label="Main"');
    expect(meetingNav).toMatch(
      /<a[^>]*href="\/meetings"[^>]*aria-current="true"/,
    );
    expect(meetingNav).not.toContain('aria-current="page"');
    expect(meeting).toMatch(
      /<button[^>]*site-header__nav-link--current[^>]*aria-current="true"[^>]*>\s*Governance/,
    );
    expect(calendar).not.toContain('site-header__nav-link--current');
    expect(calendar).not.toMatch(/<button[^>]*aria-current/);
  });
});

describe('site header, account', () => {
  it('offers Sign in and Create account to a visitor', async () => {
    const html = await renderHeader();
    const actions = region(html, 'class="site-header__actions"');
    expect(links(actions)).toEqual([
      ['Sign in', '/login'],
      ['Create account', '/register'],
    ]);
    expect(actions).not.toContain('My account');
  });

  it("opens a signed-in caller's links, Account and Sign out from My account", async () => {
    const html = await renderHeader({ auth: BOARD });
    const id = popoverOpenedBy(html, /My account/);
    const menu = region(html, `id="${id}"`);
    expect(links(menu)).toEqual([
      ['Admin', '/admin'],
      ['Account', '/account'],
    ]);
    expect(menu).toMatch(/<button[^>]*>\s*Sign out\s*<\/button>/);
    expect(
      links(region(html, 'class="site-header__actions"')),
    ).not.toContainEqual(['Sign in', '/login']);
  });

  it('puts the day/dusk control in its slot, ahead of the account links', async () => {
    const html = await renderHeader({
      slots: { scheme: '<form class="scheme-control-test"></form>' },
    });
    const actions = region(html, 'class="site-header__actions"');
    expect(actions).toContain('scheme-control-test');
    expect(actions.indexOf('scheme-control-test')).toBeLessThan(
      actions.indexOf('href="/login"'),
    );
  });
});

describe('site header, phone menu', () => {
  it('wires the menu button to a menu of every page', async () => {
    const html = await renderHeader({ site: { officialMode: true } });
    const id = popoverOpenedBy(html, /aria-label="Open menu"/);
    const menu = region(html, `id="${id}"`);
    expect(links(menu)).toEqual([
      ['Home', '/'],
      ['Announcements', '/announcements'],
      ['Calendar', '/calendar'],
      ['Documents', '/documents'],
      ['Dues', '/dues'],
      ['Contact', '/contact'],
      ['Meetings', '/meetings'],
      ['Resolutions', '/resolutions'],
      ['Elections', '/elections'],
      ['Create account', '/register'],
      ['Sign in', '/login'],
    ]);
    expect(menu).toMatch(
      new RegExp(
        `<button[^>]*popovertarget="${id}"[^>]*popovertargetaction="hide"[^>]*aria-label="Close menu"|<button[^>]*aria-label="Close menu"[^>]*popovertarget="${id}"[^>]*popovertargetaction="hide"`,
      ),
    );
  });

  it('marks Home current in the menu on the home page only', async () => {
    const menuOf = (html: string) =>
      region(html, `id="${popoverOpenedBy(html, /aria-label="Open menu"/)}"`);
    expect(menuOf(await renderHeader({ path: '/' }))).toMatch(
      /<a[^>]*href="\/"[^>]*aria-current="page"/,
    );
    const calendar = menuOf(await renderHeader({ path: '/calendar' }));
    expect(calendar).toMatch(
      /<a[^>]*href="\/calendar"[^>]*aria-current="page"/,
    );
    expect(calendar).not.toMatch(/<a[^>]*href="\/"[^>]*aria-current/);
  });

  it("ends a signed-in caller's menu with their links, Account and Sign out", async () => {
    const html = await renderHeader({ auth: BOARD });
    const menu = region(
      html,
      `id="${popoverOpenedBy(html, /aria-label="Open menu"/)}"`,
    );
    expect(links(menu).slice(-2)).toEqual([
      ['Admin', '/admin'],
      ['Account', '/account'],
    ]);
    expect(menu).toMatch(/<button[^>]*>\s*Sign out\s*<\/button>/);
    expect(links(menu)).not.toContainEqual(['Sign in', '/login']);
  });
});
