# Verification

How to prove a change works and that a claim is true before reporting either. A clean
`npm run lint` and a green suite catch none of the failures below; each one reached review or
production.

## A new test must fail on the old code

Run every new test against the pre-change implementation and confirm it goes red:
`git stash push <the changed source files>`, run the test, `git stash pop`. A test that passes on
both says nothing. The shapes it has taken here:

1. **The fixture the change destroys.** A test filtered review flags by a seeded ballot id, but the
   old code deleted and reinserted ballots, so the filter matched nothing and passed either way.
   Never identify a row by the attribute the change is about; find it through a stable one (its
   lot).
2. **A string the code never emits.** `not.toContain('…&#39;…')` passed against output where Astro
   renders a literal apostrophe. Check the exact rendered text before asserting its absence.
3. **A cast that hides a wrong constant.** Capability strings that don't exist type-checked behind
   `as unknown as App.Locals`. Check every constant behind such a cast against the real union by
   hand.
4. **A cast that survives a field removal.** After a field left `AuthContext`, test contexts built
   behind casts kept it, and one test's caller was board only through the dead field. After removing
   a context field, grep the cast literals and spreads for it: the compiler can't see there.
5. **An earlier limit that answers first.** A test of a new 320-character cap sent 321 characters,
   but a 200-character cap refused it first, with a message the loose pattern also matched. List
   every earlier check on the same input, test the limit that sits under them, and pin the new
   refusal's exact text.
6. **A guard can't fail on the old code.** A test that something stays absent or unchanged passes on
   the old code by nature. Prove it by mutation instead: break each half of the new condition on
   purpose and confirm the guard goes red. In acceptance criteria, ask only the change-proving tests
   to fail on the old code.
7. **An absence check on text the change stops rendering.** `not.toContain('<reference>')` proved a
   row was hidden, until the page stopped showing references at all. Before changing what a row
   renders, re-anchor such assertions on something that renders either way.

Related:

- **Anchor every absence assertion with a positive control.** A "does not leak X" assertion
  downstream of the code that removes X can't fail. Render the same fixture as a caller who should
  see X and assert it appears.
- **Don't build expected values with the function under test.** `paymentReference('pay-1')` as the
  expected value is a tautology; pin a literal.
- **A test's name can claim more than its body.** "Never loses a cent to floating point" also passed
  with a naive `parseFloat(x) * 100`, because it measured the third-decimal guard, not the
  arithmetic. A BigInt property test with no float in the reference is the real check.
- **When the tests came second, budget a mutation run.** On #545 a 22-rule mutation run found a rule
  no test held.
- **A scan that reports clean** must be checked against a case it should catch. A regex built in a
  template literal turned `\b` into a backspace character and matched nothing for four slices, with
  no lint rule objecting. Build such patterns by concatenation with doubled backslashes.

## Writing tests here

- **Pages that read `locals.site`** are tested under `test/server`, never `test/unit`:
  `tsconfig.node.json` doesn't load `src/env.d.ts`, so `npm run check` fails there even though the
  test passes.
- **A passing test prints nothing.** Vitest 5's default reporter shows console output only from
  failing tests (`silent: 'passed-only'`), so a missing log line from a green test is not evidence
  its code path didn't run. Add `--silent=false` to see it:
  `npx vitest run --config vitest.workers.config.ts <file> --silent=false`.
- **Seed every feature flag in `permission-matrix.test.ts`.** A route behind an unseeded flag
  answers 404 before its capability gate, and 404 satisfies both "not 401" and "not 403".
- **A test that pins a CHECK constraint** should resolve the migration that most recently defines
  it, not hard-code a filename that a later rebuild supersedes.
- **A migration test stops at the next migration's number prefix.** Apply the migrations with
  `m.name < '<NNNN>_'`, seed the rows as they stood before, then apply those with
  `m.name < '<NNNN+1>_'`. Never apply "every migration but this one" first: it runs later migrations
  before the one under test. The #796 test for `0048` did that, so once `0049` existed it ran first,
  and SQLite failed with `error in index announcements_visibility_date_idx after drop column`.
  Names carry `.sql`, so compare by prefix, as `test/server/announcement-drafts-migration.test.ts`
  does.
- **drizzle-orm wraps SQLite errors**, so `.rejects.toThrow(/CHECK/i)` must inspect `.cause` too,
  as the local `expectRejectsWithReason` helper in `test/server/proxy-schema.test.ts` does.
- **Assert spacing on collapsed whitespace** (`html.replace(/\s+/g, ' ')`). Astro's JSX glues a
  line-ending `{expr}` onto the next line's text ("HOAboard"), and drops a line break between text
  and an element, so render the page and read it.
- **An island's props are not in Container API page HTML.** A React island rendered through the
  Astro Container API in the Workers pool carries no `props` attribute, so assert what the island
  renders, never what it was passed. Astro hands a React component its default children as static
  HTML in an `astro-slot` that React never re-renders, which is how the Turnstile widget survives
  hydration inside `VerifyPropertyForm`. A named slot the component does not render on the server
  is emitted as `<template data-astro-template="<name>">`; `test/server/form-pages.test.ts` reads
  `/verify-property`'s server-built success step (`slot="done"`) from there.
- **The header's menus are popovers too.** In a Container API page render, the first
  `<div … popover>` is the header's Governance menu (#719), not the page's own sheet. Select the
  page's element by its own class or id (`class="list-page__filters"`), and when finding the button
  that opens it, skip `popovertargetaction="hide"`: the sheet's close button targets it as well.
- **Never build a `RegExp` from a value in a test.** CodeQL's `js/incomplete-sanitization` (high)
  fires on test code too, and the `CodeQL` check fails the PR: on #780 a helper escaped only `?` in
  an href before `new RegExp(…)`. Find the tags with a fixed pattern (`/<a\b[^>]*>/g`) and compare
  attributes with `includes`, as `test/server/resolution-pages.test.ts` does. Never strip tags with
  `.replace(/<[^>]*>/g, '')` either: on #801 that tripped `js/incomplete-multi-character-sanitization`
  (high), so join the text nodes instead (``[...`>${s}<`.matchAll(/>([^<]*)</g)]``), as
  `test/server/meeting-notice-pages.test.ts` does.
- **Timeouts only in a full local run.** A jsdom test that passes alone can exceed Vitest's 5 s
  default in a full `npm test` on a loaded machine. `user.type` costs about 21 ms per keystroke in a
  big panel. Measure the file alone with `--testTimeout=1500`; where typing isn't what's tested,
  set the field with one `fireEvent.change`, then break the component and confirm the faster test
  still fails. A per-test timeout is a trailing number (`}, 15_000);`); the options-object form
  makes Prettier re-indent the whole body.
- **Reproducing a failure that depends on local secrets.** Back up `.dev.vars` to a scratch
  directory, install one with fake values for every key `vitest.workers.config.ts`'s `bindings`
  don't set, then restore the original byte for byte (`cmp`); never print it. The fake
  `DRIVE_TOKEN_KEY` must be base64 of exactly 32 bytes, or Drive counts as unconfigured and the run
  hides the failures it should show.
- **`npm test | tail` hides the exit code.** Read the `Tests` line, or capture `$?` without a pipe.

## The `pages` check

A required CI job, `pages`, beside `build` (#716, decided on #700). It holds every page to the
redesign's quality bar and tests no behaviour but eight; behaviour stays in the Container API page
suites. Each needs a real browser to show it working. The header menus (#719): on `/`, the phone
and Governance menus, native popovers, open from their buttons with JavaScript off and close on Esc
and on a click outside. The List template's filters (#723): on `/resolutions` at 390 px with
JavaScript off the Filters button opens the `#list-filters` popover sheet, Esc closes it, and its
links still go to their view; at 1280 px the same element stands in place as a column and the
button is hidden. With JavaScript enabled at 390 px (#783), Tab and Shift+Tab move between
controls inside the phone menu and Filters sheet. Tab past the last control closes the panel
and leaves focus on the next visible target in the page's normal tab order. Shift+Tab from
the first control, Escape, Close and the sheet's Show button return focus to the opener.
Clicking the panel heading keeps the panel open. At 1280 px the keyboard still opens and
closes Governance and follows a filter link.
The Detail template's record (#724): on the seeded `/meetings/<id>`, with
JavaScript off the Summary, Documents and Motions sections all render and the nav's Motions link
jumps to its section below the fold; with it the nav is a tablist whose arrow keys move between
tabs, wrapping, and only the chosen tab's panel shows. The Elections statements (#726): on
`/elections` at 390 px with JavaScript off, a candidate's "Read statement" disclosure, a native
`<details>`, opens and closes on a click and opens again from the keyboard. Home's announcement
category tabs (#728): on `/` at 390 px with JavaScript off, a tab is a link to
`/?category=<key>#news`, which the server renders with that tab marked `aria-current` and "See all"
pointing at `/announcements?category=<key>`; at 1280 px with it, once the island has hydrated, the
same tab swaps the list in place with no navigation, and the URL and "See all" follow it. The
document library (#733), as a homeowner, who can read both seeded documents: on `/documents` at
390 px with JavaScript off, a category in the Filters sheet, the chip that lifts it, the A–Z sort
and the band's search form each go to the URL the server renders (the form keeping the sort), and
a row's link opens its preview under the row; at 1280 px with it, once the island has hydrated, a
category and typing in the search box narrow the list in place and a row previews in the side pane,
with the URL following and no navigation; at 390 px with it, a row's preview opens as a full-screen
dialog that Back to the list closes. Home's search (#735), as a visitor: on `/` at 390 px with
JavaScript off, the hero's search field submits as a GET form to `/search?q=<words>`, which lists
the match, and a Popular chip is a link to `/search?q=<word>`; at 1280 px with it, once the island
has hydrated, typing in the field (a combobox) shows a suggestion and a status line counting the
results, the down arrow selects the suggestion, and Enter opens it. Home's month calendar (#737),
as a visitor: on `/` at 390 px with JavaScript off, "Next month" is a link to `/?month=YYYY-MM#cal`
and a day a link to `/?month=…&day=…#cal`, which the server renders with that month and that day
chosen; at 1280 px with it, once the `client:visible` island has hydrated, the same links page and
pick a day in place with no navigation, and the URL follows. Beyond the route scans it scans
states no route scan opens, quality checks rather than more behaviours, as a board admin, each
with axe in day and dusk at 1280 px and for reflow at 320 px, its findings joining the
known-violations list's like a route's. The Announcements panel's editor (#748):
`/admin/announcements?new` opens it, in the default pass only, scanned with its Schedule… picker
open and, at 320 px, the table stacking its rows.
The four card-queue panels (#749), `/admin/tenants`, `/admin/review`, `/admin/compliance` and
`/admin/reports`, which no route scan opens, are scanned the same way in both passes, the
default pass with their empty states and the
flags pass with a seeded open tenancy request, open review flag and saved report, and with the
board admin granted System Administration Access so that Compliance shows its form and sections
rather than its capability card (no flags-pass route is scanned as the board admin). In the flags
pass each panel's decision dialogs are scanned open too (#880): Tenants' Approve and Refuse,
Review's Resolve, Compliance's redaction and Reports' Delete, in day and dusk and at 320 px; in
day and dusk Escape closing one must hand focus back to the button that opened it, and at 320 px
it must close it. Each panel's entry in the scan lists its own dialogs. The redaction dialog
opens from a form filled with an id no record holds, and Escape closes it, so nothing is written.
The content panels' editors (#750) are scanned like the Announcements editor, in the default pass
only, each with what opens below its table: `/admin/documents?new`,
`/admin/meetings?edit=<the seeded meeting>` with its attendance and motions open,
`/admin/resolutions?new`, and `/admin/elections?view=history&new` with the recorded election's
details open.
The Roster panel (#751), whose island the route scans only see as its needs-JavaScript notice, is
scanned in the default pass only, in three states: its By lot view on the seeded
organization-owned Lot (`SEED.rosterOrgLot`, with a representative, two contact methods and an
earlier owner, beside an ownerless Lot for the advisory) with an ownership transfer reviewed
through the real preview, which writes nothing, and its Parties and Representations views
(`?view=`). When the admin page is shot, each state is shot at 1280 and 390 px too.
The governance and access panels (#752), Proxies, Board service, Access and Board access, are
scanned like the Announcements editor, in the default pass only: each at `?new`, its create form
open beside its seeded rows (the default pass seeds a proxy and an office assignment for them),
and shot at 1280 and 390 px when the admin page is shot.
The `flags` pass scans the four Lots and money panels the same way (#753), since the route scan of
`[section].astro` is Announcements': `/admin/lot-records?new` and `/admin/dues-ledger?new` with
their editor beside the seeded violation and charge, `/admin/dues` with a way to pay added, and
`/admin/payments` with the seeded payment and its open exception, each shot at 1280 and 390 px
when the admin page is shot.
The Tools and Settings panels (#754) are scanned like the Announcements editor, in the default
pass: `/admin/assistant` holding a two-turn conversation (its `/api/admin/assistant` answered in
the browser with a canned stream, so nothing reaches the AI provider, and showing both answer-part
labels, so each one's colour is checked), `/admin/duplicates` with the seed's identical pair of
board-tier documents, and `/admin/site-settings`, which the `flags` pass scans again with its
seeded hero photo stored. Drive's card and Drive Import's preview are not scanned: they show only
with a Drive connection configured, and the harness has none. Google Picker is accepted as
day-only (spec #715).
Beside the scans the job also reads one painted colour, which is quality rather than behaviour
(#768): the shared page band (`page-band`) on the Long text pages (`/privacy`, `/about`, the
404), the List pages (`/announcements`, `/resolutions`, `/meetings`) and the meeting record match the canvas's
`ground` by day and at dusk, which the stylesheet tests cannot show through the cascade. It also
confirms that the `flags` pass's `/` is photo mode (#742), so that pass's home scans are photo
mode's: at 390 and 1280 px the seeded hero photo shows with its alt text and credit and loads from
`/media/hero/`.
Run it locally with `npm run test:pages`, the same command CI runs (after
`npx playwright install --only-shell chromium` once):

- **What it runs.** `scripts/test-pages.ts` builds the Worker with the build-time `PUBLIC_*` values
  blanked, migrates a fresh local D1 per settings pass under `.wrangler/pages/`, writes the harness
  seed (`test/pages/seed.ts`), and runs Playwright (`playwright.config.ts`), which serves the built
  Worker with `scripts/serve-build.ts` once per pass. No remote binding is touched, and requests to
  any other host are aborted. The fonts are served from the site (#717), so every machine measures
  the same layout; while the harness let pages fall back to a system font, a page fit 320 px on
  Windows and overflowed on the Linux runner. `--no-build` reuses `.cloudflare/output/`; extra arguments go to
  Playwright unchanged, with no shell between (`test/pages/run-playwright.ts`), so
  `-g "header menus without JavaScript"` finds its test. Joined through a shell, as they once were,
  a filter with a space in it split and matched nothing (#762). Each pass runs only the specs whose name ends
  `<pass>.spec.ts` (`default.spec.ts`, `flags.spec.ts`), per `playwright.config.ts`'s `testMatch`,
  so a probe spec under `test/pages/` named anything else, such as `zz-probe.spec.ts`, is silently
  skipped.
- **Callers** sign in through the real `/api/auth/sign-in/email` with seeded credentials, and their
  access is derived from the seeded roster. The seed writes users and credentials, not sessions:
  sessions live in KV here.
- **Coverage.** `test/pages/routes.ts` names a sample URL for every page file, the callers it is
  scanned as, its passes, and what must show with JavaScript off. `test/unit/pages-routes.test.ts`
  fails when a page file has no entry. A sample URL carries the query a page needs to show its form,
  such as `/reset-password`'s and `/tenant-invite`'s tokens (#722). The `flags` pass turns on
  `officialMode`, `liveVotingEnabled`, `lotRecordsEnabled` and `tenantAccessEnabled` with an open
  seeded election and an open member motion on the homeowner's Lot (so `/vote` is scanned with both
  ballots, #726), a paper ballot recorded for the rented Lot below and none for the homeowner's (so the
  `/elections` receipt says so), and seeds a renter's Tenancy on a second Lot with a live tenancy
  invitation,
  plus, on the homeowner's own Lot, an unclaimed Tenancy and an open tenancy request, so
  `/tenants` is scanned with its row actions (#725). It also turns on photo mode with a synthetic
  hero photo (`SEED.heroPhoto`, a drawn scene, not a photograph), whose six copies
  `scripts/test-pages.ts` writes to that pass's local R2 from `test/pages/fixtures/hero-photo.*`, so
  home is scanned and shot in photo mode there and with the seasonal hero in the default pass
  (#742). For the card-queue panels it seeds an open review flag and a saved report, and grants
  the board admin System Administration Access (#749); no flags-pass route is scanned as the board admin, so no route scan sees the grant.
  `scripts/test-pages.ts` stores that invitation's token as the app does, HMAC-SHA256 under the
  run's own `BETTER_AUTH_SECRET` in hex (`hashInvitationToken`); should the two drift,
  `/tenant-invite` renders its broken-link notice and fails its main-content check.
- **Checks.** axe on the WCAG 2.2 A/AA tags in day and in dusk, both on an emulated light device:
  dusk is the `__Host-color-scheme=dark` cookie alone, and each page must answer it with
  `data-color-scheme="dark"` on `<html>` (and carry no attribute in day), or the dusk scan would
  re-scan day (#720). Home is also scanned following an emulated dark device with no cookie;
  `target-size` at 44 px with the spacing
  exception off; no running animation after load under reduced motion; no horizontal scroll at
  320 px; and with JavaScript off a 200 and the page's main content. `/admin`'s named exception is
  `ADMIN_NO_JS` in the route list, filled in as each admin surface arrives: with JavaScript off the
  Overview, jump search's results page (`/admin/jump`, #746) and the first view of the panels
  `src/lib/admin-sections.ts` marks `serverRead` (Review, Reports and Compliance, #747) render
  (`serverRendered`), and every other panel slug shows "This panel needs JavaScript" with its
  island hidden (`needsJs`, #743). That block is shown by `@media (scripting: none)`, not
  a `<noscript>`: Playwright's JavaScript-off mode parses `<noscript>` as text, as a parser with
  scripting on does, so its content never shows there.
- **The known-violations list**, `test/pages/known-violations.json`, holds page × rule rows: axe
  rule ids plus `no-js-main-content`, `reflow-320` and `reduced-motion`. A finding it doesn't name
  fails its test. A full run fails when a listed finding no longer occurs, so remove the row in the
  change that fixes it, and the run fails when the list gained a row over the base commit
  (`PAGES_BASE`, else the merge base with `origin/main`): it may only shrink. A slice that rebuilds a
  page leaves that page with no rows, and the list is empty when the redesign ends. It was seeded on
  2026-12-02 with 83 rows, and #743 removed the last two, `/admin`'s.
- **Screenshots** of the pages a change touches (every page when shared UI changes) at 1280 and
  390 px in day and dusk land in `.wrangler/pages/screenshots/`, uploaded as the 90-day
  `pages-screenshots` artifact for the PR's Redesign check. `PAGES_SCREENSHOTS=all` takes every
  page. Whenever home is shot, the header menus check also saves each menu open, as
  `header-menu--<id>--day.png`, and the home search check its open suggestions, as
  `home-search--suggestions--day.png` (#735); whenever `/resolutions` is, the List filters check saves the
  open sheet as `list-filters--sheet--390--day.png`. Every run, filtered or not, deletes and rebuilds `.wrangler/pages/`
  first, so copy out any screenshot you still need before the next run.
- **The Redesign checklist by hand** ([`open-pr.md`](./open-pr.md#redesign-check)) runs on the
  harness, not the live site: Workers Builds only uploads a version for a branch other than
  `main`, with no preview URL. After `npm run test:pages`, serve the build with the harness's own
  command from `playwright.config.ts`: `node --experimental-strip-types scripts/serve-build.ts
--state .wrangler/pages/<pass> --dev-vars .wrangler/pages/<pass>/.dev.vars --port <8791|8792>
--inspector-port <9291|9292>`. Open `http://localhost:<port>`
  and sign in by loading `.wrangler/pages/auth/<pass>-<board|homeowner>.json` as Playwright's
  `storageState`; admin Site Settings is `/admin/site-settings`. Stop the whole server before the
  next run, not only the shell or background task that started it: on 2026-12-14 a checklist walk's
  server on 8791 (`wrangler dev` then) was stopped that way, but its node process survived and kept respawning
  `workerd`, which held `.wrangler/pages`, so the next `npm run test:pages` failed at once with
  `EPERM, Permission denied: '...\.wrangler\pages'`. On Windows, find the processes whose command
  line names the port or `.wrangler/pages` (PowerShell's `Get-CimInstance Win32_Process`), stop
  the node parent and its `workerd` children, then run again. A keyboard walk must read `:focus-within` rings too: home's search draws its ring on the
  form, not the input.
- **No retries.** Read a red with `/ci-triage`; never re-run it to green.
- **The time limit.** One job while it stays under 10 minutes. Past that, split it into parallel
  shards with Playwright's `--shard` rather than dropping scans; a sharded run needs its observed
  findings merged before the stale-row check. First measured on 2026-12-02, locally on Windows: 2m 33s
  for the whole command, build included, with every page screenshotted (152 images, 11 MB); the
  43 Playwright tests took 1.7 minutes on 2 workers. Without screenshots the tests took 57 s.

## The Worker config contract

A change that can move what deploys (`cloudflare.config.ts`, `wrangler.toml`, `src/worker.ts`, the
adapter, `cf`, the Vite plugin) is proved with `npm run build` then `npm run check:worker-config`, not
by reading the source file: the adapter adds and rewrites fields, and the Build Output is what `cf`
uploads. The
check, what it compares and what it ignores are in
[CI and release](./ci-and-release.md#the-worker-config-contract-holds-the-deployed-worker-at-productions-871).

- **Prove a change to the check by mutating a copy of the build.** Each of these must turn it red: a
  binding removed, a binding's resource id changed, a cron removed, a var changed, `workersDev`
  or `previewUrls` on, observability off, the compatibility date changed, and the entrypoint dropped
  from `cloudflare.config.ts`. In a copy of `wrangler.toml`, so must a
  shared field changed or removed, and any other field added. The script takes an output folder, a
  `wrangler.toml` and a
  `cloudflare.config.ts` as its arguments, so a copy of `.cloudflare/output/v1/` with
  `workers/default/worker.config.json` edited needs no rebuild.
- **A red that names a field you did not touch** is the toolchain moving under the build. Read
  whether the new value deploys anything before teaching `builtWorker` to drop it or adding it to
  the expectation.

## UI that tests can't see

- **Check every `className` resolves** in a stylesheet under `src/styles/`. A panel once used
  class names from no stylesheet and would have rendered unstyled. The shared vocabulary is in
  `components.css` (#718): `btn` and its modifiers, `chip`, `field`, `input`, `check`, `switch`,
  `file-picker`, `data-table` (with `data-table--stack`, whose rows stack on a phone, #725) and
  `stat-card`, plus the classes the `src/components/ui/` wrappers emit (use the
  wrapper, not its classes), and the voting-is-open callout's `vote-callout` (#741, drawn by
  `src/components/VotingCallout.astro`). The site header and footer (`site-header`, `site-menu`,
  `site-footer`) are in `templates.css` (#719), and so are the page templates' blocks: the band
  the Long text, List, Detail, Elections and Vote pages share, `page-band__*`
  (`src/components/PageBand.astro`, #724, with its `page-band--elections` and `page-band--vote`
  modifiers, #726), the Long text template's `long-text__*` (#721), the Form template's
  `form-page__*` and `form-aside__*` (#722), the List template's `list-page__*` (#723, with the
  filters' counts, Clear, chip and "Show" button from #733), the document library's `library__*`
  and `library-search` (#733), the result rows on `/search`, `search-results__*` (#734),
  Site Search's field and suggestions, `site-search__*` (#735), the Detail
  template's `detail-page__*` (#724), the Member dashboard template's `dashboard-page__*`,
  `dashboard-card__*` and `dashboard-item__*` (#725), and the Elections and Vote pages' own blocks
  (#726): `record-note`, `elections-page`, `election-card`, `candidate-row`, `turnout` and
  `election-receipt`, and `vote-page`, `vote-occasion`, `vote-card`, `vote-candidate`,
  `vote-option`, `vote-mark`, `vote-choice`, `vote-provenance`, `vote-receipt` and `vote-dialog`.
  The `/calendar` rows use `calendar-item*` in `templates.css`. When a linked meeting has a Meet
  link, `calendar-item--linked` wraps the meeting and its separate “Join with Google Meet” row,
  `calendar-item__record-links` (#739).
  A meeting's previous and next links are `meeting-steps` (#730), in `templates.css` too, and so
  is the admin shell (#743): `admin-page__*`, `admin-nav__*` (the sidebar on the `--color-band`
  tokens, with its count badges, #745), `admin-top__*`, the Overview's `admin-switch*`,
  `admin-card`, `admin-quick` and `admin-overview__pair`, its Needs attention tiles and Coming up
  list (`admin-attention__*`, `admin-tile*` and `admin-upcoming__*`, #745), jump search's results
  page, `admin-jump*` (#746; the field itself is the top bar's `admin-top__jump`), and
  `admin-check`, a checkbox drawn as a whole-row 44 px target, and `admin-manager__*` (#748), a
  manager's title and primary action, toolbar, data table and the editor beside it, first worn by
  Announcements and followed by every later manager. Its red-worded buttons (Unpublish, Delete)
  are `components.css`'s `btn--danger-text`. The content managers (#750) add
  `admin-manager__table--wrap` (row actions that wrap), a sortable header's
  `admin-manager__sort`, Elections' procedures (`admin-manager__procedure`), a meeting's
  `admin-attachments__*` in its editor, and `admin-record__*`, the record that opens below the
  table: a meeting's attendance and motions, an election's candidates, registers and ballots.
  The card-queue panels (#749: Tenants, Review, Compliance and Reports) wear `admin-queue__*`
  instead: a title and intro, then sections of queue cards with an edge and their actions, or a
  bordered list of rows, and the decision dialog's body and whole-row radio choices inside the
  shared `.dialog`. The Roster panel (#751) wears `admin-manager__*` and adds its own `roster*`
  blocks beside it: `roster__*` (the intro and its tabs, which are buttons
  wearing `components.css`'s `tabs__list` and `tabs__tab`), `roster-lots`/`roster-lot` (the
  finder and the lot list), `roster-card`, `roster-owner`, `roster-contacts` and `roster-contact`
  (the chosen lot, its owners, and a Party's Contact Methods and each method), `roster-transfer`
  and `roster-review` (the ownership transfer form and its review), `roster-editor` (its forms, in
  the manager's editor box), `roster-confirm` (the consolidation summary before Confirm), and
  `roster-add`, `roster-buttons`, `roster-eyebrow`, `roster-fieldset`, `roster-line` and
  `roster-empty`. A manager with more than one table (Proxies, Board service and Access, #752)
  stands them in `admin-registers__*`, a column of titled tables in the table's place beside the
  editor. The Lots and money panels (#753) add `admin-money__*` (a lead, a labelled filter, rows
  whose actions wrap, a row's disclosure in a row of its own, and Payments' sections and export
  card) and `admin-dues__*`, Dues' ways to pay inside the Form template's `form-page__card`.
  The Tools and Settings panels (#754) add `assistant-panel__*` (the Assistant's notice,
  conversation log, bubbles, an answer's labelled parts, cited sources and question box),
  `duplicates__*` (a group of matching files around its table), `site-settings__*` (Site
  Settings' cards in the Form card's look, and its gate switches drawn as whole-row 44 px
  targets, as `admin-check` draws a checkbox) and `drive-import__*` (Drive Import's start line
  and preview table).
  Home's blocks are in its own `home.css`, the first stylesheet in the `surfaces` layer (#727):
  `home-hero` (whose `[data-season]` rules hold the season palettes), `home-search` (the hero's
  search field, #735), `home-section`,
  `home-actions`/`home-action`, `home-news`, `home-announcements`/`home-announcement`,
  `home-tabs` (the announcement category tabs, #728), `home-calendar` (the month calendar, #737,
  whose card reuses `/calendar`'s `calendar-month` grid from `templates.css`), `home-hero__chip`
  (the next item on the calendar, #737), `home-next` (the phone-only Next up card for the soonest
  meeting, #739), `home-owners`, `home-resources`/`home-resource`, `home-faq` (Common questions,
  #744), `home-arrow`, and `vote-callout-band` (the voting-is-open callout's phone and wide copies, #741).
  On phones, `home-hero__chip--beside-card` hides the chip while the Next up card shows.
  A page gets its template's classes by importing that template's layout from `src/layouts/` and
  no other; `test/unit/page-templates.test.ts` holds that rule for the pages it lists, so a page
  moved onto its template joins the list (Home, Elections and Vote have their own designs, and it
  holds them on `BaseLayout`). The FAQ panel (#755) wears `admin-manager__*` with its intro,
  `admin-manager__intro`, and lists its entries in their order as `faq-manager__*` rows in the
  table's box, `admin-manager__table--list`. Below them all, `base.css` (the `base` layer)
  holds the elements' own defaults and two helpers, `muted` and `sr-only`; components.css
  holds `report-md`, what `ReportMarkdown` renders. The `legacy` layer and its old token names are gone (#755);
  `test/unit/stylesheet-contract.test.ts` keeps the layer and the token names out. It does not
  check class names, so a class that lived only in that layer (`panel-card`, `row-link`,
  `form-message` and the rest) now resolves nowhere and renders unstyled.
- **"The list is empty" and "there is no list" are different states.** A dues ledger whose entries
  sum to zero still exists, so branching on `null` rendered an empty bordered list. Decide an empty
  state from the lines that will render.
- **Guard a reload that can race another.** Number every read and let only the newest write, and
  disable the filter while a write is in flight.

## Production is stricter, or different

- **The local runtime can be more permissive than production.** Miniflare accepts
  `PRAGMA foreign_keys` and remote D1 rejects it ([migrations](./migrations.md#sqlite-and-d1-traps)).
- **Verify any change to response headers or content policy against production right after the
  deploy, with a revert ready.** Cloudflare's JavaScript Detections injects an inline script carrying
  a per-request token into every HTML response at the edge. Nothing local sees it, so a hash-based
  CSP passed every local check and broke on the first production request (v0.18.24, reverted in
  v0.18.25). Two related facts:
  - CSP Level 3 ignores `'unsafe-inline'` when the policy holds any hash or nonce, so adding it back
    beside hashes is not a partial rollback.
  - With `output: 'server'` every page is on demand, so Astro's `security.csp` arrives as a header,
    competing with middleware's, not as a `<meta>`.
- **Astro's CSRF check answers 403 to a POST without an `Origin` header** unless its content type is
  `application/json`; a bodyless `-X POST` is refused. The comparison is exact, so a trailing slash
  on the origin fails it. For an authenticated one-off POST to the live site, use a same-origin
  `fetch` in the browser console, which carries the session cookie and origin. In PowerShell, write
  `curl.exe`: `curl` is `Invoke-WebRequest`.
- **A fake provider can't catch a provider's API change.** Stripe API `2026-10-28.endive` rejected
  `payment_method_types` on Checkout Sessions, and only the sandbox rehearsal showed it. The
  rehearsal's steps are in [`SETUP.md`](../../SETUP.md#online-payments-stripe-sandbox).
- **Read the library, not its docs**, for Better Auth behavior: verify against
  `node_modules/better-auth/dist`. Sessions live in Workers KV, not the D1 `sessions` table, so
  editing D1 rows changes nothing.

## Claims and decisions

- **Advisories and issue bodies are proposals.** Three findings of the 2026-09-04 security review
  needed more than their advisory prescribed. Astro decodes paths repeatedly, so one `decodeURI`
  still let `/api/%2561dmin/…` through. Check a prescribed fix against how the code actually behaves.
- **Verify an issue body's factual claims against the current ADRs and code** before recording a
  decision it frames. #298 told the board an election couldn't be recounted, from a superseded ADR,
  and the board decided with that wording in front of it. When a decision lands, update the issue
  body that framed it.
- **A minutes date must be checkable.** Confirm a decision could have been taken at the meeting a
  date names.
- **When an entry criterion defines its own term, read the definition** before judging whether it
  is met.
- **Look at the page image before calling a scan unreadable.** OCR lost the collection policy's
  figures, but rendering the PDF showed them.
- **Date a corpus document before treating it as current practice.** The association is
  self-managed ([domain](./domain.md#the-association-is-self-managed)).
- **Don't take "no human follow-up needed" from a review agent** when a change adds a migration or a
  feature flag: `docs-updater` said so on three of four Lot Records slices, wrongly each time.
- **A checklist step that cannot fail is not running.** The board update in end-session did nothing
  for weeks because `gh` lacked the `project` scope, and nothing errored.
