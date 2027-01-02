// The `pages` checks (#716, decided on #700), one Playwright test per route
// and caller in a settings pass. They hold pages to the redesign's quality
// bar and test no behaviour but the interactions named below:
//
// - axe on the WCAG 2.2 A/AA tags, in day and in dusk (the
//   `__Host-color-scheme=dark` cookie), with `target-size` at 44 px and its
//   spacing exception off, and home once more with no cookie and a dark
//   device preference ("Follow device");
// - no animation still running after load under reduced motion;
// - no horizontal scroll at 320 px wide;
// - with JavaScript off, a 200 and the page's main content (plain
//   Playwright, since axe cannot run without JavaScript), and for `/admin`
//   the named exception in ADMIN_NO_JS;
// - with JavaScript off, on `/`, the header menus in HEADER_MENUS open from
//   their buttons and close on Esc and on a click outside (#719);
// - the Long text and List bands' painted colour, by day and at dusk,
//   against the canvas's `ground` (#768);
// - with JavaScript off, on `/resolutions`, the List template's filters: a
//   sheet a phone opens from its Filters button, and a column on a wide
//   screen (#723);
// - on a meeting, the Detail template's record: sections under an in-page
//   nav without JavaScript, keyboard tabs with it (#724);
// - on `/elections`, a candidate's statement opening without JavaScript and
//   from the keyboard (#726);
// - on `/`, the announcement category tabs as links without JavaScript, and
//   swapping the list in place with it (#728);
// - on `/documents`, the library's search, filters, sort and preview as
//   URLs without JavaScript, and in place with it (#733);
// - on `/`, the hero search as a GET form to `/search` and its Popular
//   chips as links without JavaScript, and its suggestions with it (#735);
// - on `/`, the month calendar as links without JavaScript, and paging in
//   place with it (#737);
// - on `/` in the flags pass, the seeded hero photo shown and loaded, so that
//   pass's home scans are photo mode's (#742);
// - states no route scan opens, scanned like a route: the Announcements
//   panel's editor (#748), the four card-queue panels with, in the flags
//   pass, their decision dialogs open (#749, #880), the content panels'
//   editors with what opens below their tables (#750), the Roster
//   panel's three views with an ownership transfer reviewed (#751), in the
//   default pass, the governance and access panels' create forms beside
//   their seeded rows (#752), in the flags pass, the Lots and money
//   panels with Lot records' and Dues ledger's editors open beside their
//   seeded rows (#753), and, in the default pass, the Tools and Settings
//   panels: the Assistant holding a canned two-turn conversation, Duplicates
//   with the seed's identical pair, and Site Settings, which the flags pass
//   scans again with the seeded hero photo stored (#754);
// - screenshots at 1280 and 390 px in day and dusk of the pages a change
//   touches, for the PR's Redesign check.
//
// A finding on the known-violations list is recorded, not failed; anything
// else fails the test. scripts/test-pages.ts fails the run when a listed
// finding no longer occurs, so the list only shrinks.
import AxeBuilder from '@axe-core/playwright';
import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Locator,
  type Page,
} from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import {
  MOTION_RULE,
  NO_JS_RULE,
  REFLOW_RULE,
  newFindings,
  parseKnownList,
  type Finding,
} from './findings.ts';
import {
  KNOWN_LIST,
  OBSERVED_DIR,
  SCREENSHOT_DIR,
  SCREENSHOT_LIST,
  authFile,
} from './harness.ts';
import {
  ADMIN_NO_JS,
  HEADER_MENUS,
  NEEDS_JS_NOTICE,
  ROUTES,
  scansFor,
  type Caller,
  type Pass,
  type PageRoute,
} from './routes.ts';
import { SEED } from './seed-ids.ts';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * axe's own source, followed by the 44 px configuration: the `target-size`
 * check's minimum raised from 24 to 44, and the rule's `any` list cut to that
 * check alone, which drops the `target-offset` spacing exception (SC 2.5.5
 * has none). The rule is off by default in axe, so it is enabled here too.
 */
const AXE_SOURCE =
  readFileSync(
    createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
    'utf8',
  ) +
  `
axe.configure({
  checks: [{ id: 'target-size', options: { minSize: 44 } }],
  rules: [{ id: 'target-size', enabled: true, any: ['target-size'] }],
});
`;

const KNOWN = parseKnownList(readFileSync(KNOWN_LIST, 'utf8'));
const SCREENSHOT_FILES = new Set<string>(
  existsSync(SCREENSHOT_LIST)
    ? (JSON.parse(readFileSync(SCREENSHOT_LIST, 'utf8')) as string[])
    : [],
);

type Scheme = 'day' | 'dusk';

/**
 * The site's own hosts; everything else is aborted, keeping runs hermetic. The
 * fonts are served from the site (#717), so every machine measures the same
 * layout.
 */
const isLocal = (url: URL) =>
  url.hostname === 'localhost' || url.hostname === '127.0.0.1';

async function openContext(
  browser: Browser,
  baseURL: string,
  pass: Pass,
  caller: Caller,
  scheme: Scheme,
  options: BrowserContextOptions = {},
): Promise<BrowserContext> {
  const context = await browser.newContext({
    baseURL,
    // A day device in both: dusk is the cookie alone, which the server
    // answers with `data-color-scheme` (#720). The device's own dark
    // preference has its scan below.
    colorScheme: 'light',
    viewport: { width: 1280, height: 800 },
    storageState: caller === 'visitor' ? undefined : authFile(pass, caller),
    ...options,
  });
  if (scheme === 'dusk') {
    // Domain plus `secure` is the form Chromium accepts for a `__Host-`
    // cookie on http://localhost (research on #699).
    await context.addCookies([
      {
        name: '__Host-color-scheme',
        value: 'dark',
        domain: 'localhost',
        path: '/',
        secure: true,
        sameSite: 'Lax',
      },
    ]);
  }
  await context.route(
    (url) => !isLocal(url),
    (route) => route.abort(),
  );
  return context;
}

/** Waits for the page's own requests and fonts to finish. */
async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

const slug = (url: string) =>
  url.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-') || 'home';

function screenshotPath(
  pass: Pass,
  route: PageRoute,
  caller: Caller,
  width: number,
  scheme: Scheme,
): string {
  return join(
    SCREENSHOT_DIR,
    pass,
    `${slug(route.url)}--${caller}--${width}--${scheme}.png`,
  );
}

/** Collects one scan's findings, and the detail to print when one is new. */
class Findings {
  readonly found: Finding[] = [];
  readonly detail: string[] = [];
  constructor(private readonly page: string) {}
  add(rule: string, detail: string): void {
    this.found.push({ page: this.page, rule });
    this.detail.push(`${rule}: ${detail}`);
  }
}

async function axeScan(page: Page, findings: Findings, label: string) {
  const results = await new AxeBuilder({ page, axeSource: AXE_SOURCE })
    .withTags(TAGS)
    .analyze();
  for (const violation of results.violations) {
    const targets = violation.nodes
      .slice(0, 5)
      .map((node) => node.target.join(' '))
      .join(', ');
    findings.add(
      violation.id,
      `${label}: ${violation.help} (${violation.nodes.length}× — ${targets})`,
    );
  }
  return results;
}

function mainContent(page: Page, route: PageRoute) {
  return 'text' in route.main
    ? page.locator('main').getByText(route.main.text).first()
    : page.locator(route.main.selector).first();
}

/**
 * Records a scan's findings for scripts/test-pages.ts's stale-row check, then
 * fails on any the known-violations list doesn't name.
 */
function recordAndAssert(file: string, label: string, findings: Findings) {
  mkdirSync(OBSERVED_DIR, { recursive: true });
  writeFileSync(
    join(OBSERVED_DIR, `${file}.json`),
    JSON.stringify(findings.found),
  );
  expect(
    newFindings(findings.found, KNOWN),
    [
      `New findings on ${label}. Fix them; the known-violations list may only shrink.`,
      ...findings.detail,
    ].join('\n'),
  ).toEqual([]);
}

export function defineScans(pass: Pass): void {
  for (const { route, caller } of scansFor(pass)) {
    test(`${route.url} as ${caller}`, async ({ browser, baseURL }) => {
      const findings = new Findings(route.url);
      const status = route.status ?? 200;
      const screenshots = SCREENSHOT_FILES.has(route.file);

      // axe in day and in dusk, at 1280 px.
      for (const scheme of ['day', 'dusk'] as const) {
        const context = await openContext(
          browser,
          baseURL!,
          pass,
          caller,
          scheme,
        );
        const page = await context.newPage();
        const response = await page.goto(route.url);
        expect(response?.status(), `${route.url} in ${scheme}`).toBe(status);
        // Dusk is the cookie, and the page must answer it (#720), or every
        // dusk scan would quietly re-scan day.
        const cookie = (await response!.request().allHeaders()).cookie ?? '';
        expect(cookie.includes('__Host-color-scheme=dark'), 'dusk cookie').toBe(
          scheme === 'dusk',
        );
        expect(
          await page.locator('html').getAttribute('data-color-scheme'),
          `${route.url} paints ${scheme}`,
        ).toBe(scheme === 'dusk' ? 'dark' : null);
        await settle(page);
        if (screenshots) {
          await page.screenshot({
            path: screenshotPath(pass, route, caller, 1280, scheme),
            fullPage: true,
          });
        }
        const results = await axeScan(page, findings, scheme);
        // The 44 px rule is off by default in axe; prove it ran.
        const ranTargetSize = [
          ...results.violations,
          ...results.passes,
          ...results.incomplete,
          ...results.inapplicable,
        ].some((rule) => rule.id === 'target-size');
        expect(ranTargetSize, 'axe ran target-size').toBe(true);
        await context.close();
      }

      // Reduced motion and reflow, at 320 px.
      {
        const context = await openContext(
          browser,
          baseURL!,
          pass,
          caller,
          'day',
          {
            viewport: { width: 320, height: 640 },
            reducedMotion: 'reduce',
          },
        );
        const page = await context.newPage();
        await page.goto(route.url);
        await settle(page);
        const running = await page.evaluate(() =>
          document
            .getAnimations()
            .filter((a) => a.playState === 'running')
            .map((a) =>
              a instanceof CSSAnimation
                ? a.animationName
                : a instanceof CSSTransition
                  ? `transition ${a.transitionProperty}`
                  : a.id || 'script animation',
            ),
        );
        if (running.length > 0) {
          findings.add(MOTION_RULE, `still running: ${running.join(', ')}`);
        }
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        if (overflow > 0) {
          findings.add(REFLOW_RULE, `scrolls ${overflow}px sideways at 320px`);
        }
        await context.close();
      }

      // JavaScript off: the status and the main content, server-rendered.
      {
        const context = await openContext(
          browser,
          baseURL!,
          pass,
          caller,
          'day',
          {
            javaScriptEnabled: false,
          },
        );
        const page = await context.newPage();
        const response = await page.goto(route.url);
        expect(response?.status(), `${route.url} without JavaScript`).toBe(
          status,
        );
        // Wait as the JavaScript scans do, so that were JavaScript somehow on,
        // a client-only island would render here and its known
        // `no-js-main-content` row would go stale and fail the run.
        // (`settle` itself runs a script, which this context cannot.)
        await page.waitForLoadState('networkidle');
        if (!(await mainContent(page, route).isVisible())) {
          findings.add(
            NO_JS_RULE,
            `no ${JSON.stringify(route.main)} without JavaScript`,
          );
        }
        if (route.url === '/admin') {
          for (const surface of ADMIN_NO_JS.serverRendered) {
            await page.goto(surface.url);
            await expect(page.getByText(surface.text).first()).toBeVisible();
          }
          for (const url of ADMIN_NO_JS.needsJs) {
            await page.goto(url);
            await expect(page.getByText(NEEDS_JS_NOTICE).first()).toBeVisible();
            // The notice stands in place of the panel: the server-rendered
            // island, whose form could not submit, stays hidden (#743).
            await expect(page.locator('.admin-page__island')).toBeHidden();
          }
        }
        await context.close();
      }

      // The phone-width screenshots, for pages this change touches.
      if (screenshots) {
        for (const scheme of ['day', 'dusk'] as const) {
          const context = await openContext(
            browser,
            baseURL!,
            pass,
            caller,
            scheme,
            {
              viewport: { width: 390, height: 844 },
            },
          );
          const page = await context.newPage();
          await page.goto(route.url);
          await settle(page);
          await page.screenshot({
            path: screenshotPath(pass, route, caller, 390, scheme),
            fullPage: true,
          });
          await context.close();
        }
      }

      recordAndAssert(
        `${pass}--${slug(route.url)}--${caller}`,
        `${route.url} as ${caller}`,
        findings,
      );
    });
  }
}

async function expectExposedFocus(control: Locator) {
  await expect(control).toBeFocused();
  await expect
    .poll(() =>
      control.evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return el.contains(
          document.elementFromPoint(x + width / 2, y + height / 2),
        );
      }),
    )
    .toBe(true);
}

function definePopoverKeys(pass: Pass, path: string, id: string) {
  test(`${path} ${id} keyboard exit and dismissal`, async ({
    browser,
    baseURL,
  }) => {
    const context = await openContext(
      browser,
      baseURL!,
      pass,
      'visitor',
      'day',
      {
        viewport: { width: 390, height: 844 },
        reducedMotion: 'reduce',
      },
    );
    const page = await context.newPage();
    await page.goto(path);
    const trigger = page.locator(
      `button[popovertarget="${id}"]:not([popovertargetaction])`,
    );
    const panel = page.locator(`#${id}`);
    const controls = panel.locator('button:visible, a[href]:visible');
    const press = (key: string) => page.keyboard.press(key);
    async function open() {
      await expect(trigger).toBeFocused();
      await press('Enter');
      await expect(panel).toBeVisible();
      await press('Tab');
      await expect(controls.first()).toBeFocused();
    }
    async function expectRestored() {
      await expect(panel).toBeHidden();
      await expectExposedFocus(trigger);
    }

    // Learn the browser's next stop with the panel closed.
    await trigger.focus();
    await press('Tab');
    const next = await page.locator(':focus').elementHandle();
    await trigger.focus();
    await open();
    // Clicking a heading can blur a control with no new focus target.
    await panel
      .getByText(id === 'site-menu' ? 'Menu' : 'Filters', { exact: true })
      .click();
    await expect(panel).toBeVisible();
    await controls.first().focus();
    await press('Tab');
    await expect(controls.nth(1)).toBeFocused();
    await press('Shift+Tab');
    await expect(controls.first()).toBeFocused();
    await press('Escape');
    await expectRestored();

    const dismissals =
      id === 'site-menu' ? ['Close menu'] : ['Close filters', /^Show /];
    for (const name of dismissals) {
      await open();
      const button = panel.getByRole('button', { name });
      await button.focus();
      await press('Enter');
      await expectRestored();
    }

    await open();
    await press('Shift+Tab');
    await expectRestored();
    await open();
    for (const control of (await controls.all()).slice(1)) {
      await press('Tab');
      await expect(control).toBeFocused();
      await expect(panel).toBeVisible();
    }
    await press('Tab');
    await expect(panel).toBeHidden();
    expect(await next.evaluate((el) => el === document.activeElement)).toBe(
      true,
    );
    await expectExposedFocus(page.locator(':focus'));

    await page.setViewportSize({ width: 1280, height: 900 });
    if (id === 'site-menu') {
      const governance = page.getByRole('button', { name: 'Governance' });
      await governance.press('Enter');
      await press('Tab');
      await expectExposedFocus(page.locator('#governance-menu a').first());
      await press('Escape');
      await expect(page.locator('#governance-menu')).toBeHidden();
      await expectExposedFocus(governance);
    } else {
      await panel
        .getByRole('link', { name: 'All, with superseded and repealed' })
        .press('Enter');
      await expect(page).toHaveURL(/\/resolutions\?status=all$/);
    }
    await context.close();
  });
}

/**
 * The header's menus with JavaScript off (#719). They are native popovers, so
 * the browser opens them from their buttons and closes them on Esc and on a
 * click outside; this is the one behaviour the job checks, since only a real
 * browser can show a popover working with no script.
 */
export function defineHeaderMenusCheck(pass: Pass): void {
  definePopoverKeys(pass, '/', 'site-menu');
  test('/ header menus without JavaScript', async ({ browser, baseURL }) => {
    for (const menu of HEADER_MENUS) {
      const context = await openContext(
        browser,
        baseURL!,
        pass,
        'visitor',
        'day',
        // Reduced motion, so the phone menu's slide-in is done before the
        // screenshot; opening and closing don't depend on it.
        {
          javaScriptEnabled: false,
          viewport: menu.viewport,
          reducedMotion: 'reduce',
        },
      );
      const page = await context.newPage();
      await page.goto('/');
      const popover = page.locator(`#${menu.id}`);
      const button = page.getByRole('button', { name: menu.button });
      await expect(popover, `${menu.id} starts closed`).toBeHidden();

      await button.click();
      await expect(popover, `${menu.button} opens ${menu.id}`).toBeVisible();
      // The open menu, for the PR's Redesign check, whenever home is shot.
      if (SCREENSHOT_FILES.has('src/pages/index.astro')) {
        await page.screenshot({
          path: join(SCREENSHOT_DIR, pass, `header-menu--${menu.id}--day.png`),
        });
      }
      await page.keyboard.press('Escape');
      await expect(popover, `Esc closes ${menu.id}`).toBeHidden();

      await button.click();
      await expect(popover).toBeVisible();
      await page.mouse.click(menu.outside.x, menu.outside.y);
      await expect(popover, `a click outside closes ${menu.id}`).toBeHidden();
      // A click that followed a link would hide the menu too, by leaving.
      expect(new URL(page.url()).pathname, 'the click stays on /').toBe('/');
      await context.close();
    }
  });
}

/**
 * The page band a template opens with, as the browser paints it (#768). The
 * artboards' `ground` is #EEF1EB by day and #0F1B18 at dusk, one step above
 * the page, and the stylesheet's tests cannot show which rule wins the
 * cascade.
 */
const GROUND = { day: 'rgb(238, 241, 235)', dusk: 'rgb(15, 27, 24)' };
/** The pages on a banded template, by their files. */
const BANDED_FILES = new Set([
  // Long text (#721).
  'src/pages/privacy.astro',
  'src/pages/about.astro',
  'src/pages/404.astro',
  // List (#723).
  'src/pages/announcements.astro',
  'src/pages/resolutions.astro',
  'src/pages/meetings.astro',
  'src/pages/search.astro',
  // Detail (#724). The payment page is left out: this check reads as a
  // visitor, who sees it only as a sign-in prompt.
  'src/pages/meetings/[id].astro',
]);
const BANDED = ROUTES.filter((route) => BANDED_FILES.has(route.file)).map(
  (route) => ({ url: route.url, band: '.page-band' }),
);

export function defineBandColourCheck(pass: Pass): void {
  test('the template bands in the canvas ground', async ({
    browser,
    baseURL,
  }) => {
    for (const scheme of ['day', 'dusk'] as const) {
      const context = await openContext(
        browser,
        baseURL!,
        pass,
        'visitor',
        scheme,
      );
      const page = await context.newPage();
      for (const { url, band } of BANDED) {
        await page.goto(url);
        await expect(page.locator(band), `${url} band in ${scheme}`).toHaveCSS(
          'background-color',
          GROUND[scheme],
        );
      }
      await context.close();
    }
  });
}

/**
 * The List template's filters with JavaScript off (#723), on /resolutions,
 * the List page that has them. On a phone they are a native popover sheet
 * the Filters button opens, whose links still work; on a wide screen the
 * same element stands in place as a column and the button is gone.
 */
export function defineListFiltersCheck(pass: Pass): void {
  definePopoverKeys(pass, '/resolutions', 'list-filters');
  test('/resolutions filters without JavaScript', async ({
    browser,
    baseURL,
  }) => {
    const phone = await openContext(browser, baseURL!, pass, 'visitor', 'day', {
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    const page = await phone.newPage();
    await page.goto('/resolutions');
    const sheet = page.locator('#list-filters');
    const button = page.getByRole('button', { name: 'Filters' });
    await expect(sheet, 'the sheet starts closed').toBeHidden();

    await button.click();
    await expect(sheet, 'Filters opens the sheet').toBeVisible();
    if (SCREENSHOT_FILES.has('src/pages/resolutions.astro')) {
      await page.screenshot({
        path: join(SCREENSHOT_DIR, pass, 'list-filters--sheet--390--day.png'),
      });
    }
    await page.keyboard.press('Escape');
    await expect(sheet, 'Esc closes the sheet').toBeHidden();

    await button.click();
    await sheet
      .getByRole('link', { name: 'All, with superseded and repealed' })
      .click();
    await expect(page, 'a filter link goes to its view').toHaveURL(
      /\/resolutions\?status=all$/,
    );
    await phone.close();

    const wide = await openContext(browser, baseURL!, pass, 'visitor', 'day', {
      javaScriptEnabled: false,
      viewport: { width: 1280, height: 900 },
    });
    const widePage = await wide.newPage();
    await widePage.goto('/resolutions');
    await expect(
      widePage.locator('#list-filters'),
      'a wide screen shows the filters in place',
    ).toBeVisible();
    await expect(
      widePage.getByRole('button', { name: 'Filters' }),
      'and hides the Filters button',
    ).toBeHidden();
    await wide.close();
  });
}

/**
 * The Detail template's record (#724): without JavaScript a meeting's
 * Summary, Documents and Motions are stacked sections under an in-page nav
 * whose links jump to them; with it the nav is a tablist, the arrow keys
 * move between its tabs, and only the chosen tab's panel shows.
 */
export function defineDetailTabsCheck(pass: Pass): void {
  const url = `/meetings/${SEED.meetingId}`;
  const SECTIONS = ['Summary', 'Documents', 'Motions'];

  test(`${url} record without JavaScript`, async ({ browser, baseURL }) => {
    const context = await openContext(
      browser,
      baseURL!,
      pass,
      'visitor',
      'day',
      {
        javaScriptEnabled: false,
        viewport: { width: 390, height: 844 },
        reducedMotion: 'reduce',
      },
    );
    const page = await context.newPage();
    await page.goto(url);
    const nav = page.getByRole('navigation', { name: 'Meeting record' });
    for (const name of SECTIONS) {
      await expect(
        page.getByRole('heading', { level: 2, name }),
        `${name} renders without JavaScript`,
      ).toBeVisible();
    }
    const motionsTop = async () =>
      (await page.locator('#motions').boundingBox())!.y;
    const before = await motionsTop();
    await nav.getByRole('link', { name: 'Motions' }).click();
    await expect(page, 'the link names its section').toHaveURL(/#motions$/);
    // The section lands at the top, clear of the sticky header, so the
    // page scrolled to it rather than it being on screen already.
    await expect
      .poll(motionsTop, { message: 'and the page jumps to it' })
      .toBeLessThan(120);
    expect(before, 'Motions started further down').toBeGreaterThan(200);
    await context.close();
  });

  test(`${url} record as tabs`, async ({ browser, baseURL }) => {
    const context = await openContext(
      browser,
      baseURL!,
      pass,
      'visitor',
      'day',
      {
        viewport: { width: 1280, height: 900 },
      },
    );
    const page = await context.newPage();
    await page.goto(url);
    const tablist = page.getByRole('tablist', { name: 'Meeting record' });
    const tab = (name: string) => tablist.getByRole('tab', { name });
    const panel = (id: string) => page.locator(`#${id}`);

    await expect(tab('Summary'), 'the first tab starts chosen').toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(panel('documents'), 'other panels start hidden').toBeHidden();

    await tab('Summary').focus();
    await page.keyboard.press('ArrowRight');
    await expect(tab('Documents'), 'ArrowRight moves on').toBeFocused();
    await expect(tab('Documents')).toHaveAttribute('aria-selected', 'true');
    await expect(panel('documents')).toBeVisible();
    await expect(panel('summary'), 'and hides the panel it left').toBeHidden();

    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(tab('Motions'), 'ArrowLeft wraps to the end').toBeFocused();
    await expect(panel('motions')).toBeVisible();
    await expect(panel('summary')).toBeHidden();
    await context.close();
  });
}

/**
 * A candidate's statement on /elections (#726) is a native <details>, so
 * "Read statement" opens it with JavaScript off, and opens it again with the
 * keyboard.
 */
export function defineElectionStatementsCheck(pass: Pass): void {
  test('/elections statements without JavaScript', async ({
    browser,
    baseURL,
  }) => {
    const context = await openContext(
      browser,
      baseURL!,
      pass,
      'visitor',
      'day',
      {
        javaScriptEnabled: false,
        viewport: { width: 390, height: 844 },
      },
    );
    const page = await context.newPage();
    await page.goto('/elections');
    const statement = page.getByText('I will keep the reserve fund healthy.');
    const summary = page.getByText('Read statement: Jordan Exampleton');
    await expect(statement, 'the statement starts closed').toBeHidden();

    await summary.click();
    await expect(statement, 'Read statement opens it').toBeVisible();
    await summary.click();
    await expect(statement, 'and closes it again').toBeHidden();

    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(statement, 'Enter opens it from the keyboard').toBeVisible();
    await context.close();
  });
}

/**
 * Home's announcement category tabs (#728). Without JavaScript each tab is a
 * link to `/?category=<key>#news`, which the server renders with that tab
 * marked; with it the island swaps the list in place, with no navigation,
 * and the URL and "See all" follow the tab.
 */
export function defineHomeTabsCheck(pass: Pass): void {
  const tabs = (page: Page) =>
    page.getByRole('navigation', { name: 'Announcement categories' });
  const list = (page: Page) =>
    page.getByRole('list', { name: 'Latest announcements' });

  test('/ announcement tabs without JavaScript', async ({
    browser,
    baseURL,
  }) => {
    const context = await openContext(
      browser,
      baseURL!,
      pass,
      'visitor',
      'day',
      {
        javaScriptEnabled: false,
        viewport: { width: 390, height: 844 },
        reducedMotion: 'reduce',
      },
    );
    const page = await context.newPage();
    await page.goto('/');
    await expect(
      tabs(page).getByRole('link', { name: 'All' }),
      'All starts marked',
    ).toHaveAttribute('aria-current', 'page');
    await tabs(page).getByRole('link', { name: 'Meetings' }).click();
    await expect(page, 'a tab is a link to its view').toHaveURL(
      /\/\?category=meetings#news$/,
    );
    await expect(
      tabs(page).getByRole('link', { name: 'Meetings' }),
      'which the server renders with the tab marked',
    ).toHaveAttribute('aria-current', 'page');
    await expect(list(page)).toContainText(SEED.announcementMeetingsTitle);
    await expect(list(page)).not.toContainText(SEED.announcementPublicTitle);
    await expect(
      page.getByRole('link', { name: 'See all' }),
      'See all follows the tab',
    ).toHaveAttribute('href', '/announcements?category=meetings');
    await context.close();
  });

  test('/ announcement tabs swap in place', async ({ browser, baseURL }) => {
    const context = await openContext(
      browser,
      baseURL!,
      pass,
      'visitor',
      'day',
      { viewport: { width: 1280, height: 900 } },
    );
    const page = await context.newPage();
    await page.goto('/');
    // Wait for the island: Astro drops `ssr` from it once it has hydrated.
    await expect(
      page.locator('astro-island:has(#news)'),
      'the island hydrates',
    ).not.toHaveAttribute('ssr', '');
    // A navigation would lose this.
    await page.evaluate(() => {
      (window as unknown as { tabsMarker: boolean }).tabsMarker = true;
    });
    await tabs(page).getByRole('link', { name: 'Meetings' }).click();
    await expect(list(page)).not.toContainText(SEED.announcementPublicTitle);
    await expect(list(page)).toContainText(SEED.announcementMeetingsTitle);
    await expect(page, 'the URL follows the tab').toHaveURL(
      /\/\?category=meetings#news$/,
    );
    expect(
      await page.evaluate(
        () => (window as unknown as { tabsMarker?: boolean }).tabsMarker,
      ),
      'with no navigation',
    ).toBe(true);
    await expect(page.getByRole('link', { name: 'See all' })).toHaveAttribute(
      'href',
      '/announcements?category=meetings',
    );
    await context.close();
  });
}

/**
 * The document library (#733), as a homeowner, who can read both seeded
 * documents in two categories. Without JavaScript its search, category,
 * sort and preview each go to a URL the server renders; with it they act in
 * place, the URL follows, and on a phone the preview opens full screen.
 */
export function defineLibraryCheck(pass: Pass): void {
  const titles = (page: Page) => page.locator('.library__row-title');
  const search = (page: Page) =>
    page.getByRole('searchbox', { name: 'Search documents' });
  const PUBLIC_ID = 'pages-doc-public';

  test('/documents without JavaScript', async ({ browser, baseURL }) => {
    const context = await openContext(
      browser,
      baseURL!,
      pass,
      'homeowner',
      'day',
      {
        javaScriptEnabled: false,
        viewport: { width: 390, height: 844 },
        reducedMotion: 'reduce',
      },
    );
    const page = await context.newPage();
    await page.goto('/documents');
    const sheet = page.locator('#list-filters');
    await expect(titles(page)).toHaveCount(2);

    await page.getByRole('button', { name: 'Filters' }).click();
    await expect(sheet, 'Filters opens the sheet').toBeVisible();
    await sheet.getByRole('link', { name: 'Forms' }).click();
    await expect(page, 'a category is a link to its view').toHaveURL(
      /\/documents\?category=Forms$/,
    );
    await expect(titles(page)).toHaveText([SEED.documentHomeownerTitle]);
    await page.getByRole('link', { name: 'Remove filter: Forms' }).click();
    await expect(page, 'the chip lifts it').toHaveURL(/\/documents$/);

    await page.getByRole('button', { name: 'Filters' }).click();
    await sheet.getByRole('link', { name: 'A–Z' }).click();
    await expect(page, 'the sort is a link').toHaveURL(/\/documents\?sort=az$/);

    await search(page).fill('guidelines');
    await search(page).press('Enter');
    await expect(
      page,
      'the search is a GET form that keeps the sort',
    ).toHaveURL(/\/documents\?q=guidelines&sort=az$/);
    await expect(titles(page)).toHaveText([SEED.documentPublicTitle]);

    await titles(page).filter({ hasText: SEED.documentPublicTitle }).click();
    await expect(page, 'a row links to its preview').toHaveURL(
      `/documents?q=guidelines&sort=az&doc=${PUBLIC_ID}#row-${PUBLIC_ID}`,
    );
    const preview = page.locator('.library__inline');
    await expect(preview, 'which shows under the row').toBeVisible();
    await expect(
      preview.getByRole('heading', { name: SEED.documentPublicTitle }),
    ).toBeVisible();
    await expect(preview).toContainText('Everyone');
    await context.close();
  });

  test('/documents acts in place', async ({ browser, baseURL }) => {
    const context = await openContext(
      browser,
      baseURL!,
      pass,
      'homeowner',
      'day',
      { viewport: { width: 1280, height: 900 } },
    );
    const page = await context.newPage();
    await page.goto('/documents');
    // Astro drops `ssr` from the island once it has hydrated.
    await expect(
      page.locator('astro-island:has(.library)'),
      'the island hydrates',
    ).not.toHaveAttribute('ssr', '');
    // A navigation would lose this.
    await page.evaluate(() => {
      (window as unknown as { libraryMarker: boolean }).libraryMarker = true;
    });

    await page
      .getByRole('navigation', { name: 'Filters' })
      .getByRole('link', { name: 'Forms' })
      .click();
    await expect(titles(page)).toHaveText([SEED.documentHomeownerTitle]);
    await expect(page, 'the URL follows').toHaveURL(
      /\/documents\?category=Forms$/,
    );

    await page
      .getByRole('navigation', { name: 'Filters' })
      .getByRole('link', { name: 'All documents' })
      .click();
    await search(page).fill('guidelines');
    await expect(titles(page), 'typing filters at once').toHaveText([
      SEED.documentPublicTitle,
    ]);
    await expect(page).toHaveURL(/\/documents\?q=guidelines$/);

    await titles(page).first().click();
    const pane = page.getByRole('complementary', { name: 'Document preview' });
    await expect(
      pane.getByRole('heading', { name: SEED.documentPublicTitle }),
      'a row previews in the pane',
    ).toBeVisible();
    await expect(page).toHaveURL(
      `/documents?q=guidelines&doc=${PUBLIC_ID}#row-${PUBLIC_ID}`,
    );
    expect(
      await page.evaluate(
        () => (window as unknown as { libraryMarker?: boolean }).libraryMarker,
      ),
      'with no navigation',
    ).toBe(true);
    await context.close();
  });

  test('/documents previews full screen on a phone', async ({
    browser,
    baseURL,
  }) => {
    const context = await openContext(
      browser,
      baseURL!,
      pass,
      'homeowner',
      'day',
      { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' },
    );
    const page = await context.newPage();
    await page.goto('/documents');
    await expect(
      page.locator('astro-island:has(.library)'),
    ).not.toHaveAttribute('ssr', '');
    await titles(page).filter({ hasText: SEED.documentPublicTitle }).click();
    const dialog = page.getByRole('dialog', {
      name: SEED.documentPublicTitle,
    });
    await expect(dialog, 'the preview opens full screen').toBeVisible();
    await dialog.getByRole('link', { name: 'Back to the list' }).click();
    await expect(dialog, 'and Back to the list closes it').toBeHidden();
    await expect(page).toHaveURL(/\/documents$/);

    await page.goto(`/documents?doc=${PUBLIC_ID}#row-${PUBLIC_ID}`);
    await expect(
      dialog,
      'a preview link opens full screen once the island hydrates',
    ).toBeVisible();
    await context.close();
  });
}

/**
 * "Follow device": home with an emulated dark preference and no cookie, so
 * the default that follows `prefers-color-scheme` is scanned too.
 */
export function defineFollowDeviceScan(pass: Pass): void {
  test('/ following a dark device preference, no cookie', async ({
    browser,
    baseURL,
  }) => {
    const findings = new Findings('/');
    const context = await openContext(
      browser,
      baseURL!,
      pass,
      'visitor',
      'day',
      {
        colorScheme: 'dark',
      },
    );
    const page = await context.newPage();
    await page.goto('/');
    await settle(page);
    await axeScan(page, findings, 'follow device (dark)');
    await context.close();
    recordAndAssert(
      `${pass}--follow-device`,
      '/ following a dark device',
      findings,
    );
  });
}

/**
 * The home hero's search (#735), as a visitor. Without JavaScript it is a GET
 * form to `/search` and each Popular chip is a link to its search; with it the
 * field suggests as it is typed in, the arrow keys choose a suggestion, and
 * Enter opens it.
 */
export function defineHomeSearchCheck(pass: Pass): void {
  const field = (page: Page) => page.locator('#hero-search');
  const PUBLIC_HREF = '/documents?doc=pages-doc-public#row-pages-doc-public';

  test('/ hero search without JavaScript', async ({ browser, baseURL }) => {
    const context = await openContext(
      browser,
      baseURL!,
      pass,
      'visitor',
      'day',
      {
        javaScriptEnabled: false,
        viewport: { width: 390, height: 844 },
        reducedMotion: 'reduce',
      },
    );
    const page = await context.newPage();
    await page.goto('/');
    await field(page).fill('guidelines');
    await field(page).press('Enter');
    await expect(page, 'the hero form submits to /search').toHaveURL(
      /\/search\?q=guidelines$/,
    );
    await expect(page.locator('.search-results')).toContainText(
      SEED.documentPublicTitle,
    );

    await page.goto('/');
    await page.getByRole('link', { name: 'Fence', exact: true }).click();
    await expect(page, 'a Popular chip is a link to its search').toHaveURL(
      /\/search\?q=Fence$/,
    );
    await context.close();
  });

  test('/ hero search suggests', async ({ browser, baseURL }) => {
    const context = await openContext(
      browser,
      baseURL!,
      pass,
      'visitor',
      'day',
      { viewport: { width: 1280, height: 900 } },
    );
    const page = await context.newPage();
    await page.goto('/');
    await expect(
      page.locator('astro-island:has(#hero-search)'),
      'the island hydrates',
    ).not.toHaveAttribute('ssr', '');
    const combobox = page.getByRole('combobox', { name: 'Search the site' });
    await combobox.pressSequentially('guidelines');
    const option = page.getByRole('option', {
      name: new RegExp(SEED.documentPublicTitle.replace(/[()]/g, '.')),
    });
    await expect(option, 'a suggestion appears').toBeVisible();
    await expect(
      page.getByRole('status').filter({ hasText: 'for “guidelines”' }),
    ).toHaveText(/^\d+ results? for “guidelines”$/);
    await combobox.press('ArrowDown');
    await expect(option).toHaveAttribute('aria-selected', 'true');
    // The open suggestions, for the PR's Redesign check, whenever home is shot.
    if (SCREENSHOT_FILES.has('src/pages/index.astro')) {
      await page.screenshot({
        path: join(SCREENSHOT_DIR, pass, 'home-search--suggestions--day.png'),
      });
    }
    await combobox.press('Enter');
    await expect(page, 'Enter opens the chosen suggestion').toHaveURL(
      PUBLIC_HREF,
    );
    await context.close();
  });
}

/**
 * Home's month calendar (#737). Without JavaScript its arrows and days are
 * links to `/?month=…&day=…#cal`, which the server renders with that month
 * and day; with it the island pages and picks a day in place, with no
 * navigation, and the URL follows.
 */
export function defineHomeCalendarCheck(pass: Pass): void {
  const card = (page: Page) => page.locator('#cal');
  const monthTitle = (page: Page) => card(page).locator('h3');
  /** "January 2027", for the `?month=` in the page's URL. */
  const labelFor = (url: string) => {
    const month = new URL(url).searchParams.get('month') ?? '';
    const [y, m] = month.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, 15)).toLocaleString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  };

  test('/ month calendar without JavaScript', async ({ browser, baseURL }) => {
    const context = await openContext(
      browser,
      baseURL!,
      pass,
      'visitor',
      'day',
      {
        javaScriptEnabled: false,
        viewport: { width: 390, height: 844 },
        reducedMotion: 'reduce',
      },
    );
    const page = await context.newPage();
    await page.goto('/');
    await card(page).getByRole('link', { name: 'Next month' }).click();
    await expect(page, 'an arrow is a link to its month').toHaveURL(
      /\/\?month=\d{4}-\d{2}#cal$/,
    );
    await expect(monthTitle(page), 'which the server renders').toHaveText(
      labelFor(page.url()),
    );
    const day = card(page).locator('table a').nth(9);
    await day.click();
    await expect(page, 'a day is a link to that day').toHaveURL(
      /\/\?month=\d{4}-\d{2}&day=\d{4}-\d{2}-10#cal$/,
    );
    await expect(
      card(page).locator('table a').nth(9),
      'which the server renders chosen',
    ).toHaveAttribute('aria-current', 'true');
    await context.close();
  });

  test('/ month calendar pages in place', async ({ browser, baseURL }) => {
    const context = await openContext(
      browser,
      baseURL!,
      pass,
      'visitor',
      'day',
      { viewport: { width: 1280, height: 900 } },
    );
    const page = await context.newPage();
    await page.goto('/');
    // `client:visible`: the island hydrates once it is scrolled to, and
    // Astro drops `ssr` from it when it has.
    await card(page).scrollIntoViewIfNeeded();
    await expect(
      page.locator('astro-island:has(#cal)'),
      'the island hydrates',
    ).not.toHaveAttribute('ssr', '');
    const first = await monthTitle(page).textContent();
    // A navigation would lose this.
    await page.evaluate(() => {
      (window as unknown as { calendarMarker: boolean }).calendarMarker = true;
    });
    await card(page).getByRole('link', { name: 'Next month' }).click();
    await expect(page, 'the URL follows the month').toHaveURL(
      /\/\?month=\d{4}-\d{2}#cal$/,
    );
    await expect(monthTitle(page)).toHaveText(labelFor(page.url()));
    await expect(monthTitle(page)).not.toHaveText(first ?? '');
    await card(page).locator('table a').nth(9).click();
    await expect(page, 'and the day').toHaveURL(
      /\/\?month=\d{4}-\d{2}&day=\d{4}-\d{2}-10#cal$/,
    );
    await expect(card(page).locator('table a').nth(9)).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { calendarMarker?: boolean }).calendarMarker,
      ),
      'with no navigation',
    ).toBe(true);
    await context.close();
  });
}

/**
 * Photo mode (#742): the pass that seeds the hero photo really shows it, so
 * its scans of `/` are scans of photo mode and not of the seasonal hero. The
 * photo has to load from `/media/hero/`, at a phone and a wide width.
 */
export function defineHeroPhotoCheck(pass: Pass): void {
  for (const width of [390, 1280]) {
    test(`/ shows the seeded hero photo at ${width} px`, async ({
      browser,
      baseURL,
    }) => {
      const context = await openContext(
        browser,
        baseURL!,
        pass,
        'visitor',
        'dusk',
        { viewport: { width, height: 900 } },
      );
      const page = await context.newPage();
      await page.goto('/');
      const photo = page.locator('.home-hero__photo img');
      await expect(photo).toHaveAttribute('alt', SEED.heroPhoto.alt);
      await expect(photo).toBeVisible();
      await expect
        .poll(
          () =>
            photo.evaluate(
              (img: HTMLImageElement) => img.complete && img.naturalWidth,
            ),
          { message: 'the photo loads from /media/hero/' },
        )
        .toBeGreaterThan(0);
      await expect(page.locator('.home-hero__credit')).toHaveText(
        `Photo by ${SEED.heroPhoto.credit}`,
      );
      await context.close();
    });
  }
}

/**
 * The Announcements panel's editor (#748), which opens only from `?new` or a
 * row's Edit, so the route scan of `/admin/announcements` never sees it. With
 * the Schedule… picker open, axe in day and dusk at 1280 px, and the 320 px
 * reflow check; its findings join the known-violations list's like a route's.
 */
export function defineAdminEditorCheck(pass: Pass): void {
  const url = '/admin/announcements?new';
  test(`${url} editor`, async ({ browser, baseURL }) => {
    const findings = new Findings(url);
    const open = async (page: Page) => {
      await page.goto(url);
      const editor = page.getByRole('form', { name: 'New announcement' });
      await expect(editor, '?new opens the editor').toBeVisible();
      await editor.getByRole('button', { name: 'Schedule…' }).click();
      await expect(editor.getByLabel('Publish on')).toBeFocused();
      await settle(page);
      return editor;
    };

    for (const scheme of ['day', 'dusk'] as const) {
      const context = await openContext(
        browser,
        baseURL!,
        pass,
        'board',
        scheme,
      );
      const page = await context.newPage();
      await open(page);
      await axeScan(page, findings, `editor in ${scheme}`);
      await context.close();
    }

    const context = await openContext(browser, baseURL!, pass, 'board', 'day', {
      viewport: { width: 320, height: 640 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    const editor = await open(page);
    // The table stacks its rows on a phone, its title first (#748).
    await expect(
      page.getByRole('rowheader', { name: SEED.announcementDraftTitle }),
    ).toBeVisible();
    await expect(editor).toBeVisible();
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    if (overflow > 0) {
      findings.add(REFLOW_RULE, `scrolls ${overflow}px sideways at 320px`);
    }
    await context.close();

    recordAndAssert(
      `${pass}--${slug(url)}--board`,
      `${url} as board`,
      findings,
    );
  });
}

/**
 * The card-queue panels (#749): Tenants, Review, Compliance and Reports, which
 * the route scan of `/admin/[section]` (Announcements) never opens. Each is
 * scanned with axe in day and dusk at 1280 px and for reflow at 320 px, once
 * its island shows `ready`: the flags pass seeds an open tenancy request, an
 * open review flag and a saved report, and grants the board admin System
 * Administration Access so Compliance shows its form and sections; the
 * default pass has their empty states and Compliance's capability card. In
 * the flags pass each panel's decision dialogs are scanned open as well
 * (Tenants' Approve and Refuse, Review's Resolve, Compliance's redaction
 * and Reports' Delete, #880), at 320 px too, and Escape closing one hands
 * focus back to the button that opened it, so nothing is written: the
 * redaction dialog opens from a form filled with an id no record holds.
 * Findings join the known-violations list's like a route's.
 */
export function defineAdminQueueCheck(pass: Pass): void {
  const flags = pass === 'flags';
  const requestName = `${SEED.ownRequest.tenantName}, ${SEED.lotAddress}`;
  /** A decision dialog: the button that opens it, its name, and what has
   * to be filled in first for that button to open it. */
  interface DecisionDialog {
    button: string;
    name: string;
    prepare?: (page: Page) => Promise<void>;
  }
  const reviewFlag = `Vote reset on transfer flag: ${SEED.reviewFlagId}`;
  const redactionTarget = 'pages-no-such-person';
  // Each panel names its own decision dialogs, opened in the flags pass only,
  // where the seed gives them a record to decide on.
  const panels: { url: string; ready: string; dialogs: DecisionDialog[] }[] = [
    {
      url: '/admin/tenants',
      ready: flags
        ? `${SEED.lotAddress} — ${SEED.ownRequest.tenantName}`
        : 'No requests waiting.',
      dialogs: [
        {
          button: `Approve tenancy request: ${requestName}`,
          name: 'Approve tenancy',
        },
        {
          button: `Refuse tenancy request: ${requestName}`,
          name: 'Refuse request',
        },
      ],
    },
    {
      url: '/admin/review',
      ready: flags ? 'Open flags' : 'No review flags.',
      dialogs: [
        { button: `Resolve ${reviewFlag}`, name: `Resolve ${reviewFlag}` },
      ],
    },
    {
      url: '/admin/compliance',
      // The flags pass grants the board admin System Administration Access;
      // the default pass shows the capability card.
      ready: flags ? 'Redact a value' : 'Requires System Administrator access',
      dialogs: [
        {
          button: 'Redact permanently',
          name: `Redact person name: ${redactionTarget}`,
          // The form's required fields, so its submit opens the dialog.
          // Escape cancels it, so this id never reaches the server.
          prepare: async (page) => {
            await page.getByLabel('Person id').fill(redactionTarget);
            await page
              .getByLabel('Statute, policy, or order relied on')
              .fill('Pages check');
            await page.getByLabel('Reason code').fill('pages_check');
          },
        },
      ],
    },
    {
      url: '/admin/reports',
      ready: flags ? SEED.reportTopic : 'No reports yet.',
      dialogs: [
        {
          button: `Delete report: ${SEED.reportTopic}`,
          name: `Delete report: ${SEED.reportTopic}`,
        },
      ],
    },
  ];
  const screenshots = SCREENSHOT_FILES.has('src/pages/admin/[section].astro');
  const shot = (url: string, width: number, scheme: Scheme) =>
    join(SCREENSHOT_DIR, pass, `${slug(url)}--board--${width}--${scheme}.png`);

  /** Opens a decision dialog and waits for its entrance to finish. */
  async function openDialog(
    page: Page,
    { button, name, prepare }: DecisionDialog,
  ) {
    await prepare?.(page);
    const opener = page.getByRole('button', { name: button });
    await opener.click();
    const dialog = page.getByRole('dialog', { name });
    await expect(dialog, `${button} opens its dialog`).toBeVisible();
    await dialog.evaluate((el) =>
      Promise.all(el.getAnimations().map((a) => a.finished)),
    );
    return { opener, dialog };
  }

  const overflowOf = (page: Page) =>
    page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );

  for (const { url, ready, dialogs: seeded } of panels) {
    test(`${url} card queue`, async ({ browser, baseURL }) => {
      const findings = new Findings(url);
      const dialogs = flags ? seeded : [];
      const open = async (page: Page) => {
        await page.goto(url);
        await expect(
          page.locator('main').getByText(ready).first(),
          `${url} shows its read`,
        ).toBeVisible();
        await settle(page);
      };

      for (const scheme of ['day', 'dusk'] as const) {
        const context = await openContext(
          browser,
          baseURL!,
          pass,
          'board',
          scheme,
        );
        const page = await context.newPage();
        await open(page);
        if (screenshots) {
          await page.screenshot({
            path: shot(url, 1280, scheme),
            fullPage: true,
          });
        }
        await axeScan(page, findings, scheme);
        for (const d of dialogs) {
          const { opener, dialog } = await openDialog(page, d);
          await axeScan(page, findings, `${d.name} dialog in ${scheme}`);
          await page.keyboard.press('Escape');
          await expect(dialog, 'Escape closes it').toBeHidden();
          await expect(opener, 'and hands focus back').toBeFocused();
        }
        await context.close();
      }

      const context = await openContext(
        browser,
        baseURL!,
        pass,
        'board',
        'day',
        {
          viewport: { width: 320, height: 640 },
          reducedMotion: 'reduce',
        },
      );
      const page = await context.newPage();
      await open(page);
      const overflow = await overflowOf(page);
      if (overflow > 0) {
        findings.add(REFLOW_RULE, `scrolls ${overflow}px sideways at 320px`);
      }
      for (const d of dialogs) {
        const { dialog } = await openDialog(page, d);
        const inDialog = await overflowOf(page);
        if (inDialog > 0) {
          findings.add(
            REFLOW_RULE,
            `scrolls ${inDialog}px sideways at 320px with ${d.name} open`,
          );
        }
        await page.keyboard.press('Escape');
        await expect(dialog, 'Escape closes it').toBeHidden();
      }
      await context.close();

      if (screenshots) {
        for (const scheme of ['day', 'dusk'] as const) {
          const phone = await openContext(
            browser,
            baseURL!,
            pass,
            'board',
            scheme,
            { viewport: { width: 390, height: 844 } },
          );
          const phonePage = await phone.newPage();
          await open(phonePage);
          await phonePage.screenshot({
            path: shot(url, 390, scheme),
            fullPage: true,
          });
          await phone.close();
        }
      }

      recordAndAssert(
        `${pass}--${slug(url)}--board`,
        `${url} as board`,
        findings,
      );
    });
  }
}

/**
 * The content panels' editors and records (#750): Documents, Meetings,
 * Resolutions and Elections. Each editor opens only from `?new` or a row's
 * Edit, and a meeting's attendance and motions or an election's details only
 * from the row, so the route scans never see them. Axe in day and dusk at
 * 1280 px and the 320 px reflow check, each with the editor open and, where
 * the panel has one, the record below the table; findings join the
 * known-violations list's like a route's.
 */
const CONTENT_EDITORS: {
  url: string;
  editor: string;
  /** A row the table shows, by text its row header contains. */
  row: string;
  /** The row button that opens the record below the table, if any. */
  record?: { button: string; region: string };
}[] = [
  {
    url: '/admin/documents?new',
    editor: 'Upload a document',
    row: SEED.documentPublicTitle,
  },
  {
    url: `/admin/meetings?edit=${SEED.meetingId}`,
    editor: `Edit meeting: ${SEED.meetingTitle}`,
    row: SEED.meetingTitle,
    record: {
      button: `Show attendance & motions for meeting: ${SEED.meetingTitle}`,
      region: SEED.meetingTitle,
    },
  },
  {
    url: '/admin/resolutions?new',
    editor: 'New resolution',
    row: SEED.resolutionTitle,
  },
  {
    url: '/admin/elections?view=history&new',
    editor: 'New election',
    row: SEED.electionRecordedTitle,
    record: {
      button: `Details for ${SEED.electionRecordedTitle}`,
      region: SEED.electionRecordedTitle,
    },
  },
];

export function defineContentEditorsCheck(pass: Pass): void {
  for (const panel of CONTENT_EDITORS) {
    test(`${panel.url} editor`, async ({ browser, baseURL }) => {
      const findings = new Findings(panel.url);
      const open = async (page: Page) => {
        await page.goto(panel.url);
        const editor = page.getByRole('form', { name: panel.editor });
        await expect(editor, 'the URL opens the editor').toBeVisible();
        if (panel.record) {
          await page.getByRole('button', { name: panel.record.button }).click();
          await expect(
            page.getByRole('region', { name: panel.record.region }),
          ).toBeVisible();
        }
        await settle(page);
        return editor;
      };

      for (const scheme of ['day', 'dusk'] as const) {
        const context = await openContext(
          browser,
          baseURL!,
          pass,
          'board',
          scheme,
        );
        const page = await context.newPage();
        await open(page);
        await axeScan(page, findings, `editor in ${scheme}`);
        await context.close();
      }

      const context = await openContext(
        browser,
        baseURL!,
        pass,
        'board',
        'day',
        { viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' },
      );
      const page = await context.newPage();
      const editor = await open(page);
      // The table stacks its rows on a phone, each titled by its row header.
      await expect(
        page.getByRole('rowheader', { name: panel.row }),
      ).toBeVisible();
      await expect(editor).toBeVisible();
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      if (overflow > 0) {
        findings.add(REFLOW_RULE, `scrolls ${overflow}px sideways at 320px`);
      }
      await context.close();

      recordAndAssert(
        `${pass}--${slug(panel.url)}--board`,
        `${panel.url} as board`,
        findings,
      );
    });
  }
}

/**
 * The Roster panel (#751), a JavaScript island the route scans only ever see
 * as its needs-JavaScript notice. As a board admin, three states: the By lot
 * view on the organization-owned Lot with its ownership transfer reviewed
 * (the real preview, which writes nothing), and the Parties and
 * Representations views. Each is scanned with axe in day and dusk at
 * 1280 px and for reflow at 320 px, where the lot list sits above the lot and
 * the tables stack their rows; their findings join the known-violations
 * list's like a route's. Screenshots at 1280 and 390 px join the route
 * scans' when the admin page is shot.
 */
export function defineRosterCheck(pass: Pass): void {
  const lot = SEED.rosterOrgLot;
  const states: {
    url: string;
    ready: (page: Page) => Promise<void>;
  }[] = [
    {
      url: `/admin/roster?lot=${lot.lotId}`,
      ready: async (page) => {
        const owner = page.getByRole('article', {
          name: `Owner: ${lot.orgName}`,
        });
        await expect(owner).toContainText(`represented by ${lot.repName}`);
        await expect(
          owner.getByRole('list', { name: `Contact methods: ${lot.orgName}` }),
        ).toContainText(lot.email);
        await expect(
          page.getByRole('rowheader', { name: lot.repName }),
        ).toBeVisible();
        await expect(
          page.getByRole('status').filter({ hasText: 'Ownerless lots' }),
        ).toContainText(SEED.rosterOwnerlessLot.address);
        await page
          .getByRole('button', { name: `Transfer ownership: ${lot.label}` })
          .click();
        const transfer = page.getByRole('region', {
          name: `Transfer ownership: ${lot.label}`,
        });
        await transfer.getByRole('checkbox', { name: lot.orgName }).check();
        await transfer
          .getByRole('checkbox', { name: SEED.homeowner.name })
          .check();
        await transfer.getByRole('button', { name: 'Review transfer' }).click();
        await expect(
          transfer.getByRole('button', { name: 'Confirm ownership transfer' }),
        ).toBeVisible();
      },
    },
    {
      url: '/admin/roster?view=parties',
      ready: async (page) => {
        await expect(
          page.getByRole('rowheader', { name: lot.orgName }),
        ).toBeVisible();
      },
    },
    {
      url: '/admin/roster?view=representations',
      ready: async (page) => {
        await expect(
          page.getByRole('rowheader', {
            name: `${lot.repName} for ${lot.orgName}`,
          }),
        ).toBeVisible();
      },
    },
  ];
  const screenshots = SCREENSHOT_FILES.has('src/pages/admin/[section].astro');

  for (const state of states) {
    test(`${state.url} roster`, async ({ browser, baseURL }) => {
      const findings = new Findings(state.url);
      const open = async (page: Page) => {
        await page.goto(state.url);
        await state.ready(page);
        await settle(page);
      };
      const shot = (width: number, scheme: Scheme) =>
        join(
          SCREENSHOT_DIR,
          pass,
          `${slug(state.url)}--board--${width}--${scheme}.png`,
        );

      for (const scheme of ['day', 'dusk'] as const) {
        const context = await openContext(
          browser,
          baseURL!,
          pass,
          'board',
          scheme,
        );
        const page = await context.newPage();
        await open(page);
        if (screenshots) {
          await page.screenshot({ path: shot(1280, scheme), fullPage: true });
        }
        await axeScan(page, findings, `roster in ${scheme}`);
        await context.close();
      }

      {
        const context = await openContext(
          browser,
          baseURL!,
          pass,
          'board',
          'day',
          { viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' },
        );
        const page = await context.newPage();
        await open(page);
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        if (overflow > 0) {
          findings.add(REFLOW_RULE, `scrolls ${overflow}px sideways at 320px`);
        }
        await context.close();
      }

      if (screenshots) {
        for (const scheme of ['day', 'dusk'] as const) {
          const context = await openContext(
            browser,
            baseURL!,
            pass,
            'board',
            scheme,
            { viewport: { width: 390, height: 844 } },
          );
          const page = await context.newPage();
          await open(page);
          await page.screenshot({ path: shot(390, scheme), fullPage: true });
          await context.close();
        }
      }

      recordAndAssert(
        `${pass}--${slug(state.url)}--board`,
        `${state.url} as board`,
        findings,
      );
    });
  }
}

/**
 * The governance and access panels (#752): Proxies, Board service, Access and
 * Board access. The route list names `/admin/[section].astro` once, by
 * Announcements, so these panels are scanned here, each at `?new` with its
 * create form open beside its seeded rows: axe in day and dusk at 1280 px,
 * and the 320 px reflow check, where the tables stack their rows. Their
 * findings join the known-violations list's like a route's. When the change
 * touches the admin page, each is shot at 1280 and 390 px in day and dusk.
 */
const GOVERNANCE_PANELS: {
  url: string;
  /** The create form `?new` opens. */
  editor: string;
  /** A seeded row's header, which must show beside it. */
  row: string;
}[] = [
  { url: '/admin/proxies?new', editor: 'New proxy', row: SEED.lotAddress },
  {
    url: '/admin/board-service?new',
    editor: 'Record a term',
    row: SEED.board.name,
  },
  { url: '/admin/access?new', editor: 'Grant access', row: SEED.board.email },
  {
    url: '/admin/board-access?new',
    editor: 'Promote an account',
    row: SEED.board.name,
  },
];

export function defineGovernancePanelsCheck(pass: Pass): void {
  const screenshots = SCREENSHOT_FILES.has('src/pages/admin/[section].astro');
  for (const panel of GOVERNANCE_PANELS) {
    test(`${panel.url} panel`, async ({ browser, baseURL }) => {
      const findings = new Findings(panel.url);
      const open = async (page: Page) => {
        await page.goto(panel.url);
        await expect(
          page.getByRole('form', { name: panel.editor }),
          '?new opens the create form',
        ).toBeVisible();
        await expect(
          page.getByRole('rowheader', { name: panel.row }).first(),
        ).toBeVisible();
        await settle(page);
      };
      const shot = (width: number, scheme: Scheme) =>
        join(
          SCREENSHOT_DIR,
          pass,
          `${slug(panel.url)}--board--${width}--${scheme}.png`,
        );

      for (const scheme of ['day', 'dusk'] as const) {
        const context = await openContext(
          browser,
          baseURL!,
          pass,
          'board',
          scheme,
        );
        const page = await context.newPage();
        await open(page);
        if (screenshots) {
          await page.screenshot({ path: shot(1280, scheme), fullPage: true });
        }
        await axeScan(page, findings, `panel in ${scheme}`);
        await context.close();
      }

      {
        const context = await openContext(
          browser,
          baseURL!,
          pass,
          'board',
          'day',
          { viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' },
        );
        const page = await context.newPage();
        await open(page);
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        if (overflow > 0) {
          findings.add(REFLOW_RULE, `scrolls ${overflow}px sideways at 320px`);
        }
        await context.close();
      }

      if (screenshots) {
        for (const scheme of ['day', 'dusk'] as const) {
          const context = await openContext(
            browser,
            baseURL!,
            pass,
            'board',
            scheme,
            { viewport: { width: 390, height: 844 } },
          );
          const page = await context.newPage();
          await open(page);
          await page.screenshot({ path: shot(390, scheme), fullPage: true });
          await context.close();
        }
      }

      recordAndAssert(
        `${pass}--${slug(panel.url)}--board`,
        `${panel.url} as board`,
        findings,
      );
    });
  }
}

/**
 * The Lots and money panels (#753), which the route scans never open with
 * JavaScript on: `[section].astro`'s route is `/admin/announcements`. Each is
 * scanned as the board in the flags-on pass, where Lot records are on, a
 * payment provider is configured, and the seed holds a violation, a ledger
 * charge, and a payment with an open exception. Lot records and Dues ledger
 * open with their editor beside the table (`?new`), and Dues with a way to
 * pay added. Each takes axe in day and dusk at 1280 px and the 320 px reflow
 * check, where the tables stack their rows (phone Lot records); its findings
 * join the known-violations list's like a route's. They are shot at 1280 and
 * 390 px whenever the admin pages are.
 */
const LOTS_AND_MONEY_PANELS: {
  url: string;
  /** Shows once the panel holds its read, and is in the state scanned. */
  ready: (page: Page) => Promise<void>;
}[] = [
  {
    url: '/admin/lot-records?new',
    ready: async (page) => {
      await expect(
        page.getByRole('form', { name: 'Record a violation' }),
      ).toBeVisible();
      await expect(
        page.getByRole('rowheader', { name: SEED.lotAddress }),
      ).toBeVisible();
    },
  },
  {
    url: '/admin/dues',
    ready: async (page) => {
      await page.getByRole('button', { name: 'Add option' }).click();
      await expect(page.getByRole('group', { name: 'Option 1' })).toBeVisible();
    },
  },
  {
    url: '/admin/dues-ledger?new',
    ready: async (page) => {
      await expect(
        page.getByRole('form', { name: 'Post an entry' }),
      ).toBeVisible();
      await expect(
        page.getByRole('rowheader', { name: SEED.ledgerChargeDescription }),
      ).toBeVisible();
    },
  },
  {
    url: '/admin/payments',
    ready: async (page) => {
      // The payment's row is titled by its Lot; the exception's row names
      // the Lot too, after its reason.
      await expect(
        page.getByRole('rowheader', {
          name: new RegExp(`^${SEED.lotAddress}`),
        }),
      ).toBeVisible();
      await expect(
        page.getByRole('rowheader', { name: /^Looks like a check/ }),
      ).toBeVisible();
    },
  },
];

export function defineLotsAndMoneyCheck(pass: Pass): void {
  const screenshots = SCREENSHOT_FILES.has('src/pages/admin/[section].astro');
  for (const { url, ready } of LOTS_AND_MONEY_PANELS) {
    test(`${url} panel`, async ({ browser, baseURL }) => {
      const findings = new Findings(url);
      const open = async (page: Page) => {
        await page.goto(url);
        await ready(page);
        await settle(page);
      };
      const shot = (width: number, scheme: Scheme) =>
        join(
          SCREENSHOT_DIR,
          pass,
          `${slug(url)}--board--${width}--${scheme}.png`,
        );

      for (const scheme of ['day', 'dusk'] as const) {
        const context = await openContext(
          browser,
          baseURL!,
          pass,
          'board',
          scheme,
        );
        const page = await context.newPage();
        await open(page);
        if (screenshots)
          await page.screenshot({ path: shot(1280, scheme), fullPage: true });
        await axeScan(page, findings, `panel in ${scheme}`);
        await context.close();
      }

      {
        const context = await openContext(
          browser,
          baseURL!,
          pass,
          'board',
          'day',
          { viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' },
        );
        const page = await context.newPage();
        await open(page);
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        if (overflow > 0) {
          findings.add(REFLOW_RULE, `scrolls ${overflow}px sideways at 320px`);
        }
        await context.close();
      }

      if (screenshots) {
        for (const scheme of ['day', 'dusk'] as const) {
          const context = await openContext(
            browser,
            baseURL!,
            pass,
            'board',
            scheme,
            { viewport: { width: 390, height: 844 } },
          );
          const page = await context.newPage();
          await open(page);
          await page.screenshot({ path: shot(390, scheme), fullPage: true });
          await context.close();
        }
      }

      recordAndAssert(
        `${pass}--${slug(url)}--board`,
        `${url} as board`,
        findings,
      );
    });
  }
}

/**
 * The Tools and Settings panels (#754), which only the board caller sees and
 * the route scan never opens (it scans `[section].astro` as Announcements):
 * Assistant, Duplicates and Site Settings, each with JavaScript on, by axe in
 * day and dusk at 1280 px and for reflow at 320 px, where their tables stack.
 * The Assistant is scanned holding a conversation: its endpoint is answered
 * here with a canned stream, so nothing reaches the AI provider. Drive's card
 * shows only with a Drive connection configured, which the harness has none of.
 */
const TOOLS_PANELS: Array<{
  url: string;
  /** Brings the panel to the state scanned, once it has hydrated. */
  ready: (page: Page, pass: Pass) => Promise<void>;
}> = [
  {
    url: '/admin/assistant',
    ready: async (page) => {
      const answers = [
        [
          `event: sources\ndata: ${JSON.stringify([{ id: 'pages-doc-public', title: SEED.documentPublicTitle, category: 'Policies', href: '/api/files/pages-doc-public' }])}\n\n`,
          `event: token\ndata: ${JSON.stringify({ text: 'From the documents:\nThe pool opens at 10 a.m. [Source 1]\n\nGeneral knowledge:\nBring a towel.' })}\n\n`,
          'event: done\ndata: {}\n\n',
        ],
        [
          'event: sources\ndata: []\n\n',
          `event: token\ndata: ${JSON.stringify({ text: 'General knowledge:\nCommon areas are usually mowed by a contractor.' })}\n\n`,
          'event: done\ndata: {}\n\n',
        ],
      ];
      let turn = 0;
      await page.route('**/api/admin/assistant', (route) =>
        route.fulfill({
          status: 200,
          contentType: 'text/event-stream',
          body: answers[Math.min(turn++, answers.length - 1)].join(''),
        }),
      );
      const field = page.getByRole('textbox', { name: 'Your question' });
      const log = page.getByRole('log', { name: 'Conversation' });
      await field.fill('When does the pool open?');
      await field.press('Enter');
      await expect(
        log.getByRole('link', { name: SEED.documentPublicTitle }),
      ).toBeVisible();
      // Both part labels are on screen, so axe checks each one's colour.
      await expect(
        log.getByText('From the documents', { exact: true }),
      ).toBeVisible();
      await expect(
        log.getByText('General knowledge', { exact: true }),
      ).toBeVisible();
      await field.fill('Who mows the common areas?');
      await field.press('Enter');
      await expect(log.getByText(/general knowledge only/)).toBeVisible();
    },
  },
  {
    url: '/admin/duplicates',
    ready: async (page) => {
      await expect(
        page.getByRole('rowheader', { name: SEED.duplicateCopyTitle }),
      ).toBeVisible();
    },
  },
  {
    url: '/admin/site-settings',
    ready: async (page, pass) => {
      await expect(
        page.getByRole('switch', { name: 'Official mode' }),
      ).toBeVisible();
      // The flags pass stores the seeded hero photo, so its text fields and
      // Remove show there.
      if (pass === 'flags') {
        await expect(
          page.getByLabel('Alt text for the current photo'),
        ).toBeVisible();
      }
    },
  },
];

/** Scans the panels, or only those `urls` names. */
export function defineToolsPanelsCheck(pass: Pass, urls?: string[]): void {
  const screenshots = SCREENSHOT_FILES.has('src/pages/admin/[section].astro');
  for (const panel of TOOLS_PANELS) {
    if (urls && !urls.includes(panel.url)) continue;
    test(`${panel.url} panel`, async ({ browser, baseURL }) => {
      const findings = new Findings(panel.url);
      const shot = (width: number, scheme: Scheme) =>
        join(
          SCREENSHOT_DIR,
          pass,
          `${slug(panel.url)}--board--${width}--${scheme}.png`,
        );
      // Astro drops `ssr` from the island once it has hydrated; only then
      // does the panel answer a key or load its data.
      const open = async (page: Page) => {
        await page.goto(panel.url);
        await expect(
          page.locator('.admin-page__island astro-island[ssr]'),
          'the panel hydrates',
        ).toHaveCount(0);
        await panel.ready(page, pass);
        await settle(page);
      };
      for (const scheme of ['day', 'dusk'] as const) {
        const context = await openContext(
          browser,
          baseURL!,
          pass,
          'board',
          scheme,
        );
        const page = await context.newPage();
        await open(page);
        if (screenshots) {
          await page.screenshot({
            path: shot(1280, scheme),
            fullPage: true,
          });
        }
        await axeScan(page, findings, `panel in ${scheme}`);
        await context.close();
      }

      const context = await openContext(
        browser,
        baseURL!,
        pass,
        'board',
        'day',
        {
          viewport: { width: 320, height: 640 },
          reducedMotion: 'reduce',
        },
      );
      const page = await context.newPage();
      await open(page);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      if (overflow > 0) {
        findings.add(REFLOW_RULE, `scrolls ${overflow}px sideways at 320px`);
      }
      await context.close();

      if (screenshots) {
        for (const scheme of ['day', 'dusk'] as const) {
          const phone = await openContext(
            browser,
            baseURL!,
            pass,
            'board',
            scheme,
            { viewport: { width: 390, height: 844 } },
          );
          const phonePage = await phone.newPage();
          await open(phonePage);
          await phonePage.screenshot({
            path: shot(390, scheme),
            fullPage: true,
          });
          await phone.close();
        }
      }

      recordAndAssert(
        `${pass}--${slug(panel.url)}--board`,
        `${panel.url} as board`,
        findings,
      );
    });
  }
}
