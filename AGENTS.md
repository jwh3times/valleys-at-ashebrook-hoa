# Repository Guidelines

## What This Is

The public and homeowner website for the Valleys at Ashebrook neighborhood, branded **"The
Valleys at Ashebrook Residents"**. It is resident-run and **not** an official HOA site by default.

Two site settings gate everything that would make it one:

- **`officialMode`** switches the site to official-HOA presentation — branding, footer disclaimer,
  and HOA-business surfaces like `/dues` and homeowner proxy grants at `/proxies`. Driven through
  `src/lib/site.ts`. See [ADR 0005](./docs/adr/0005-resident-mode-and-official-mode.md) and
  [ADR 0019](./docs/adr/0019-homeowner-writes-official-mode-gate.md).
- **`liveVotingEnabled`** is the separate, default-off, fail-closed gate for conducted elections
  and member-motion voting. Both flags must be literal JSON `true` for any open or cast.

The app is an Astro SSR app (`output: 'server'`) on **Cloudflare Workers** via the
`@astrojs/cloudflare` adapter, backed by **D1** (SQLite via Drizzle), **R2** (document files), and
**KV** (Astro sessions). Auth is **Better Auth** with email/password and the admin plugin.
Homeowner sign-up is verified against the roster by a one-time code to the phone or email already
on file (Resend for email, Twilio for SMS, gated by Cloudflare Turnstile). Board members manage
all content at `/admin`: a server-rendered shell (`src/layouts/AdminLayout.astro`) whose Overview
is `/admin` and whose panels are one URL each, `/admin/<slug>`, every manager a `client:load`
island that says it needs JavaScript when it is off, except Review, Reports and Compliance, whose
first view is read on the server (#747). `SETUP.md` is the human deployment guide.

## Project Structure & Module Organization

Source lives in `src/`: pages and API routes in `src/pages/`, shared UI in `src/components/`,
layouts in `src/layouts/`, client helpers in `src/lib/`, and **server-only logic in
`src/server/`** — never import it into a client-side module. Tests live in `test/`, public assets
in `public/`, automation in `scripts/`, documentation in `docs/`.

`design/` holds the redesign canvas exported from Claude Design (one `.dc.html` per artboard plus
`canvas.json`), kept as visual reference only: it is not built or imported, and it is replaced by a
re-export rather than edited by hand ([`design/README.md`](./design/README.md)).

**Backlog items are GitHub issues, not file entries** — `ROADMAP.md` explains the trackers and the
Gate vocabulary but holds no status lines, and
[`docs/agents/issue-tracker.md`](./docs/agents/issue-tracker.md) carries the public/private routing
rule ([ADR 0023](./docs/adr/0023-two-trackers-routed-by-body.md) records why it routes on the body
rather than the topic). Durable architecture decisions live in `docs/adr/`; the association's
domain vocabulary in `CONTEXT.md`.

## Development flow

<!-- shared:development-flow -->

The flow skills are this repository's binding process for changing code. Read
`.agents/skills/open-pr/settings/dev-flow.md` (the routing, exemptions and issue linking) and
`docs/agents/dev-flow.md` (what this repository adds) before the first edit of a change, and
whenever no ready issue exists. `/ask-matt` maps the flow itself.

- **The gate.** Every code edit starts from a ready issue: an open `ready-for-agent` issue whose
  body is a `/to-spec` spec, a `/to-tickets` ticket or a Filing drift record (labelled
  `documentation`, with `## What's wrong`, `## What's needed` and `## Done when`), or that carries a
  `/triage` brief, or a `bug` issue worked through `/diagnosing-bugs`, which needs the number and
  no spec. With none, stop before the first edit and route the user. Reading code, running tests
  and answering questions need no issue.
- **Private work.** A ready issue in the private tracker counts. Its number stays out of the branch,
  the PR, commits and public issues, and it is closed by hand after the merge.
- **The human starts every phase.** `/wayfinder`, `/grill-with-docs`, `/to-spec`, `/to-tickets`,
  `/implement` and `/triage` stay user-invoked. At a phase boundary, name the next command, say in
  one line why, and wait. Inside a phase, use `/tdd`, `/code-review`, `/diagnosing-bugs`,
  `/domain-modeling`, `/codebase-design`, `/prototype` and `/research` whenever they fit. One
  exception, where `/deliver` is installed: a user who types it starts a delivery run, which takes
  the tickets on its list, and only those, from `/implement` to `/land` without stopping. No agent
  starts one.
- **Exempt from the gate:** dependency bumps, changes touching only docs and agent config, release
  prep, and an explicit user waiver recorded in the PR body as `Flow waived by the user: <reason>`.
- **Linking.** Branches are `<type>/<issue#>-<slug>`; the PR body opens with `Closes #N` or
  `Part of #N`.
- **The flow ends at `/open-pr`.** `/implement` stops at a commit; `/open-pr` refreshes the docs,
  writes the changelog and the PR body, and opens the PR (Claude Code's built-in `/ship` is a
  different command, outside this flow). When the user says to merge it, `/land` merges it
  and confirms its release. `/dependabot` reviews the open Dependabot PRs and hands the ones the
  user names to `/land`; nothing merges a Dependabot PR on its own. `/ask-matt` also routes to
  `/pr`, `/retro` and `/implement-spec`, which are not installed here.
- **Tests are proven, reds are read.** Before `/implement` commits a change that adds or changes
  tests, and in `/code-review`, run `/test-prover`: in a scratch worktree it reverts the fix and
  breaks its guards, and every new test must go red. `/open-pr` runs it too. `/land` and
  `/dependabot` read a red check with `/ci-triage`, which never re-runs anything.
  `/records-audit` checks the board, the trackers, the follow-up wiki and the changelog against
  each other; run it weekly, and `/what-next` says when it is due.
- **`/handoff` is the shared skill.** It parks the session for the next one, on either machine or
  harness, closes it out with `/end-session`, and `/lets-go` resumes it. It does not write the
  portable file `/ask-matt` describes, so a `/prototype` detour stays in the session or uses a
  branch.
- **A wizard is not the record.** A step only a human can take follows the `## Procedure` in
  `.agents/skills/open-pr/settings/human-follow-up.md`, whose instructions stand without the script.
- **Research goes where it is safe to keep.** `/research` findings that would expose private
  material go to the private companion, where there is one, never to an ignored folder with no
  repository behind it. Details of an unpublished vulnerability are a draft advisory, never a
  research file.

<!-- /shared:development-flow -->

## Where to look next

This file carries what binds every change. Detail lives in `docs/agents/`, one file per surface —
load the one your task touches.

| Load this                                                      | When you are                                                                     |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [`dev-flow.md`](./docs/agents/dev-flow.md)                     | Starting any change — what this repository adds to the shared flow.              |
| [`http-endpoints.md`](./docs/agents/http-endpoints.md)         | Adding or changing an API route — guard order, status codes, race re-checks.     |
| [`data-model.md`](./docs/agents/data-model.md)                 | Changing a table, column, FK, or CHECK constraint.                               |
| [`migrations.md`](./docs/agents/migrations.md)                 | Writing a migration, or applying one to local or production D1.                  |
| [`roster-and-access.md`](./docs/agents/roster-and-access.md)   | Touching authorization, the party roster, Access Grants, or the write freeze.    |
| [`voting-and-ballots.md`](./docs/agents/voting-and-ballots.md) | Touching elections, motions, ballots — or anything naming `ballot_choices`.      |
| [`module-map.md`](./docs/agents/module-map.md)                 | Looking for where a helper or server module lives and what it owes.              |
| [`ci-and-release.md`](./docs/agents/ci-and-release.md)         | Debugging CI, bumping a dependency, or cutting a version.                        |
| [`merging.md`](./docs/agents/merging.md)                       | Merging a PR — checks on the current head, the stamp commit, the release tag.    |
| [`delivery.md`](./docs/agents/delivery.md)                     | Checking pilot prerequisites, held paths and when to stop a delivery run.        |
| [`verification.md`](./docs/agents/verification.md)             | Proving a new test can fail, or checking a claim before reporting it.            |
| [`workstation.md`](./docs/agents/workstation.md)               | Running Wrangler, `cf`, `gh`, servers or the confirmation hook on a dev machine. |
| [`issue-tracker.md`](./docs/agents/issue-tracker.md)           | Reading or writing GitHub issues (`gh` CLI conventions).                         |
| [`human-follow-up.md`](./docs/agents/human-follow-up.md)       | Filing a step only a human can take — the private issue and the wiki page.       |
| [`agent-skills.md`](./docs/agents/agent-skills.md)             | Editing a skill, an agent, or a shared `scripts/*.mjs` file.                     |
| [`triage-labels.md`](./docs/agents/triage-labels.md)           | Applying a triage label.                                                         |
| [`domain.md`](./docs/agents/domain.md)                         | Exploring the codebase — which domain docs to read first.                        |

`docs/adr/` records the decisions behind all of it; [`docs/adr/README.md`](./docs/adr/README.md)
indexes every ADR with a one-line title.

## Build, Test, and Development Commands

On Windows, coordinators and workers should select the shell before the first command.
Use Git Bash for Bash snippets. In PowerShell use `npm.cmd` and `npx.cmd` from the outset
to avoid unsigned PowerShell wrappers. During delivery, report a denial and never retry
through another command, shell or permission mode. See [workstation setup](./docs/agents/workstation.md#shells).

Use the Node version pinned in `.nvmrc` (`nvm use`) before installing dependencies.

```bash
npm run dev               # dev server at http://localhost:4321
npm start                 # same local Astro dev server
npm run build             # SSR build to .cloudflare/output/v1/ (Cloudflare's Build Output)
npm run check             # TypeScript 7 + Astro type checks
npm test                  # jsdom component/unit tests (Vitest)
npm run test:watch        # Vitest in watch mode
npm run test:server       # Worker/D1 integration tests (vitest-plugin)
npm run test:pages        # the `pages` check: Playwright + axe on the built Worker, seeded local D1
npm run format            # Prettier write
npm run format:check      # Prettier check, enforced by CI
npm run lint              # type-aware Oxlint
npm run lint:fix          # apply Oxlint's safe fixes
npm run sync:agents       # regenerate the Claude skills and Codex agents
npm run sync:agents:check # fail if generated agent trees drifted, enforced by CI
npm run lint:agents       # agent and skill sources stay tool-neutral, enforced by CI
node --test scripts/sync-agents.test.mjs # the synchronizer's own node:test suite, enforced by CI
npm run lint:coercions    # fail on `Number(x) || <default>`, enforced by CI
npm run lint:migrations   # migrations directory is well-formed and contiguous, enforced by CI
npm run lint:fixtures     # every phone number and email address is a reserved synthetic value, enforced by CI
npm run db:migrate:local  # apply migrations to local D1 with Wrangler
npm run db:migrate:remote # apply migrations to production D1 — the ONLY path
npm run auth:generate     # regenerate Better Auth schema from config
npm run sync:main         # fast-forward this checkout AND private/ to the latest default branch
npm run bootstrap:private # clone the private ops companion into gitignored private/ via 1Password
npm run bootstrap:env     # materialize .env/.dev.vars for this worktree
npm run secrets:put -- <NAME> # deploy one Worker secret from 1Password; never prints the value
npm run docs:import       # generate documents-manifest.json; see SETUP.md
npm run docs:dedupe       # dry-run document duplicate report; see SETUP.md
npm run corpus:import     # clean-replace R2/D1 doc + rag-twin corpus import; see SETUP.md §7
npm run docs:backfill-dates # one-off reviewed Document Date backfill; see SETUP.md §7
npm run ocr:scanned       # OCR scanned/"unsupported" PDF uploads into search twins
npm run verify:invariants # ADR 0022 migration invariant gate; pass --local or --remote
npm run deploy            # build and deploy with cf
npm run deploy:check      # dry-run cf's deploy of the built Worker
npm run check:worker-config # built Worker equals production's, wrangler.toml agrees on what both carry (after build), enforced by CI
npm run workers-builds:deploy # Workers Builds' main deploy command: deploy the already-built Worker
npm run workers-builds:upload # Workers Builds' branch deploy command: upload a version, deploy nothing
```

**`npm run db:generate` is NOT part of the workflow** — the Drizzle snapshot chain is abandoned
(#257) and its output replays the #248 rebuilds. Hand-author migrations; see
[`migrations.md`](./docs/agents/migrations.md).

Run a single test file or test name with:

```bash
npx vitest run test/unit/example.test.ts
npx vitest run -t "shows an empty message"
npx vitest run --config vitest.workers.config.ts test/server/api.test.ts
```

### Two TypeScript programs

There are two on purpose. `tsconfig.json` covers the Astro/Workers app — `src/` and the
Workers-pool tests in `test/server/` — while `tsconfig.node.json` covers code that never runs on
Workers (`scripts/`, the jsdom/node tests in `test/unit/`, the Playwright harness in
`test/pages/`, and root config files). **Each config
excludes what the other includes, so adding a new Node-side path means adding it to both.**

Both programs read their Cloudflare runtime and binding types from `.cloudflare/types/`, which
`cf workers types` generates from `cloudflare.config.ts`. It is gitignored: `npm run check`,
`npm run lint` and `npm run lint:fix` generate it first, so a binding or var added to that file is
typed with no other step. `src/ambient.d.ts` augments the generated `Env` with secrets, which no
configuration file names, and test-only bindings. In a new checkout, `tsc`, `oxlint` and an editor
run directly report a missing type definition file until one of those scripts has run.

`npm install` also runs the root `postinstall`, which installs the locked TypeScript 6 Astro
checker under `vendor/astro-check-ts6/`. The root compiler remains TypeScript 7; `npm run check`
generates Astro's project types, runs the root compiler over **both** programs, then uses that
isolated checker only for `.astro` diagnostics until Astro supports the TypeScript 7 programmatic
API.

## Coding Style & Naming Conventions

Follow the TypeScript and Astro conventions already in the repo and the existing Prettier
settings, keep indentation consistent with the file's current style, and prefer descriptive names
over abbreviations. Use `*.test.ts` / `*.test.tsx` for tests.

Every repeated row-action control needs an accessible name that combines the action with the row's
visible identity, such as `Delete announcement: Pool closure`; the visible bare verb may remain as
the button text.

A code review reads this file's coding style, testing and security sections, the `docs/agents/` file
for the surface the diff touches, `CONTRIBUTING.md`, and any `docs/adr/` entry touching the area. Its
spec is under `docs/specs/`, `docs/plans/` or the gitignored `docs/superpowers/specs/`. The lints are
narrower than their rules: `npm run lint:coercions` catches only the literal `Number(x) ||` shape, so
review blank-versus-zero conflations in other forms; `npm run lint:fixtures` catches only the shape
of a phone number or an email address, so ask where a fixture's names and street addresses came
from.

### Never default a coerced numeric form value with `||`

`Number('')` and `Number('0')` are both `0`, so `Number(x) || 1` cannot tell a blank field from a
typed zero and silently substitutes the default — and because the substitution happens before the
request is sent, **the server never sees the `0` to reject it**. Check for blank first:

```ts
const raw = form.field.trim();
const value = raw === '' ? undefined : Number(raw);
```

This has bitten twice: a lot's `vote_weight` set to 1 when the board typed 0, and a candidate's
tally recorded as a real 0 when the field was left blank, destroying the `NULL` ("not recorded")
vs `0` ("recorded as zero") distinction. `npm run lint:coercions` fails CI on the pattern; a
deliberate case needs a trailing `coercion-ok` comment with a reason. It catches the shape, not
every way blank can be conflated with zero.

Money has the same blank-first requirement plus a second, money-shaped trap: `parseFloat(x) * 100`
loses cents to floating point (`1.005 * 100` is not `100.5`) on inputs that look fine in testing.
Parse dollars-and-cents input by splitting the typed digits into a whole-dollar integer and a
cents integer and combining those, never by parsing a fraction and multiplying it — see
`src/lib/money.ts`'s `parseDollarsToCents`, the one parser every dollar-amount form should reuse
rather than re-deriving.

### Fixtures and examples use reserved synthetic contact values

Every phone number and email address in the tracked tree must be one that cannot belong to
anyone: NANP fictional numbers (area code 555, exchange 555 — `555-01XX` preferred — or an
exchange starting with 0 or 1) and RFC 2606 reserved names (`example.com`/`.net`/`.org`, or
anything under `.test`, `.example`, `.invalid`, `.localhost`). `npm run lint:fixtures`
(`scripts/check-fixture-values.ts`) fails CI on anything else, apart from a short allowlist of
published contact addresses and infrastructure hosts; a deliberate case needs a trailing
`fixture-ok` comment with a reason. It skips `package-lock.json` and `design/`, whose SVG path
coordinates read as phone numbers, so a design re-export is checked by hand
([`design/README.md`](./design/README.md)).
It catches the shape of a phone number or an email address, not a name or a street address —
invent those too, and never copy a fixture from real data.

### Linting

**`.oxlintrc.jsonc` enables the `correctness` category wholesale and nothing else.** Every other
category was measured against this tree and found dominated by rules that are wrong for it — the
measurements are recorded in the config file itself, and **re-measuring is the bar for enabling a
category**. A few high-signal rules are opted in by name (`react/exhaustive-effect-dependencies`,
`eslint/no-shadow`, `promise/always-return`), and a `correctness` rule can be turned off by name
with a documented reason, either globally or scoped to files via `overrides`.

`correctness` carries `react/set-state-in-effect`, which is a **shape check, not a timing
analysis**: it flags any effect calling a component-scope function that transitively sets state,
even when every `setState` happens after an `await`, but it never inspects a function declared
_inside_ the effect callback. So a clean `npm run lint` is not proof no effect sets state
synchronously.

The documented **mount-fetch shape** is what both that rule and
`react/exhaustive-effect-dependencies` expect, and what the shared admin hook `useAdminResource`
and eight components already use (admin `ReportsManager`, `MeetingsManager`, `BoardServicePanel`,
`ResolutionsManager`, `LotViolationsManager`, `DuesLedgerManager`, `PaymentsManager`, and member
`ProxyManager`): a `useCallback`-memoized loader declared as the effect's dependency, started from
a function declared inside the effect callback, with an unmount/cleanup flag guarding the eventual
write.
`LotViolationsManager`, `DuesLedgerManager` and `PaymentsManager` each need a second loader (one
for the filtered/gated list, one read once for the lot list, and in the first two the feature gate)
plus a read-sequence guard, because a row action's reload has no
effect to hang an unmount flag on and can race the filter's own reload.

## Architecture

Detail lives in `docs/agents/` — see [Where to look next](#where-to-look-next). What follows binds
every change regardless of surface.

**Rendering model.** Pages are `.astro` files in `src/pages/`; the site is full SSR. Public content
is read server-side in each page's frontmatter (`fetchAnnouncementsFor`, `fetchDocumentsFor`,
`getDuesSettings`, `fetchMeetingsFor`, `fetchResolutionsFor`, `fetchElectionsFor`, …) using the
role from `Astro.locals.authContext`, then passed as props to display components that render
**without client directives**, so HTML ships with real content for SEO, first paint, and no-JS
behavior. A list that acts in place (home's announcement tabs, #728; the document library, #733;
home's month calendar, #737) is an island instead, but the server renders it from the same props
and its controls are links (or a GET form) to URLs the server renders, so it still works with
JavaScript off. Same-origin API endpoints under `src/pages/api/` back the admin panel and client
refresh. Runtime bindings and secrets come from `import { env } from 'cloudflare:workers'`;
build-time `PUBLIC_*` vars are inlined by Astro from `.env`.

**A hidden record renders 404, never 403.** When a read helper returns `null` for a draft or
out-of-tier record, the page renders the generic 404 — e.g. `/meetings/[id]` for a meeting above
the caller's tier — so the response never confirms such a record exists.

**Cloudflare bindings.** `cloudflare.config.ts` is what the site is built and deployed from;
`wrangler.toml` holds only what D1 migrations and the operator commands, which stay on Wrangler,
read: the Worker's name, the D1 database with its migrations directory, the KV namespaces and the R2
bucket. A change to one of those is made in both files, and `npm run check:worker-config` fails when
they disagree or `wrangler.toml` gains another field
([ADR 0032](./docs/adr/0032-build-and-deploy-with-cf.md)). `cloudflare.config.ts` defines `DATABASE` (D1), `KV` (app KV), `SESSION` (KV for
Astro sessions, required by the adapter — the adapter enables Astro sessions against it by default
even though app auth uses Better Auth's D1 sessions rather than `Astro.session`), `DOCS` (R2
document storage), `SEARCH_RATE_LIMITER` (a Workers Rate Limiting binding, Site Search's per-IP
limit), `IMAGES` (the Images binding, which converts the home hero photo at upload into copies in
`DOCS` under `site/hero/`, #742), and `AI` (Workers AI / AI Search, pointed at the `AI_SEARCH_INSTANCE` var;
answer generation additionally requires the `ANTHROPIC_API_KEY` secret). The AI Search data source
is scoped to the `rag/` folder only, so it indexes the Markdown twins and never the human-readable
originals.

**Roles and access.** Roles are `visitor`, `homeowner`, `board`; content visibility tiers are
`public`, `homeowner`, `board`. Access is enforced **server-side and fail-closed**: anonymous
resolves to visitor, and unknown states resolve to the most restrictive behavior.

Production runs ADR 0022 **derived access**: a caller's capabilities and content tier are derived
per request from the party roster — Person Link, Ownerships and Representations, Board Terms, and
Access Grants. `users.role` is a neutral Better Auth compatibility field, never site authority.
There is no legacy authorization branch or cutover-mode switch. See
[`roster-and-access.md`](./docs/agents/roster-and-access.md).

**Every gated API namespace is gated in two places, deliberately.** `src/middleware.ts` rejects
`/api/admin/*`, `/api/member/*`, and `/api/vote` before the route runs, and **every handler
additionally opens with its own guard** (`requireBoard`, `requireMemberApi`, `requireVotingApi`).
The per-route call is the enforced and tested layer — the Workers test pool invokes handlers
directly and never runs middleware — while middleware is the production backstop for a route
shipped without its guard. **Do not remove the per-route guards in favor of the middleware**; that
would leave the behavior untested. See
[ADR 0013](./docs/adr/0013-admin-api-gated-in-middleware.md).

Three suites hold that line: `test/server/admin-routes-all-gated.test.ts` and
`test/server/member-routes-all-gated.test.ts` enumerate every route module and assert each
exported verb rejects an anonymous caller, so a new endpoint cannot ship ungated;
`test/server/permission-matrix.test.ts` asserts every route's **declared capability against every
caller class**, including a board caller who owns no Lot. Per #206 the matrix outlives the ADR
0022 migration rather than retiring at the flip.

The admin pages are gated the same way (#743): middleware redirects a caller without `board` away
from `/admin*`, and **each admin page repeats the check in its own frontmatter** with
`adminPageRedirect` (`src/server/authz/admin-page.ts`), both sending the caller to
`/login?next=<path and query>`. `test/server/admin-pages.test.ts` is the enforced layer: it renders
`/admin`, `/admin/jump` and every slug in `src/lib/admin-sections.ts` through the Container API
for a board admin and for each non-board caller class, and an unknown slug answers `404`. A new
admin page calls the guard before it reads anything.

`/api/webhooks/*` has no session and no middleware gate: its caller is a payment provider proving
itself by signature (ADR 0025). `test/server/webhook-routes-all-gated.test.ts` is therefore its only
layer, enumerating every module there and asserting each exported verb answers `400` unsigned and
`404` with no provider configured.

`/api/preferences/*` is open to anonymous callers too: it holds only the day/dusk cookie write and
stores nothing in D1 (#720). Its only layer is the handler's own checks, so
`test/server/color-scheme-route.test.ts` enumerates every module there and asserts each exported
verb answers `403` to another origin and sets no cookie.

`/api/bootstrap/board` sits outside the gated prefix on purpose — it is the fail-closed
first-System-Administrator bootstrap and must stay reachable.

**A passed preflight grants nothing.** Visibility, authority, frozen eligibility, open state,
feature flags, and duplicate exclusion are all re-checked inside the mutation SQL, so a race
returns `409` rather than a partial write. A successful member call is scoped again through the
caller's own lots (and active roster rows where identity matters), so the homeowner role alone
never grants access to an arbitrary lot.

**Access changes are Access Grant writes, never Better
Auth admin API calls.** The Better Auth admin plugin's impersonation, ban, and set-role endpoints
are **not** granted to board sessions; see `src/server/auth/permissions.ts`. A board admin cannot
escalate their own access beyond `board`.

**The write freeze is deny-by-default.** `freezePolicyFor(path)` freezes every mutation unless the
path is one of three named exemptions, so a route added tomorrow is covered before anyone thinks
about it. When adding a route you must remember its auth guard; you do not have to remember the
freeze.

**Schema changes go through hand-authored Drizzle migrations, and deploys do not apply them.**
See [`migrations.md`](./docs/agents/migrations.md) before writing or applying one.

### Glossary — "board" names three separate things

They are deliberately distinct; conflating them in code or copy is the mistake this table exists
to prevent. Use these words in that sense.

| Term              | Is                                                                     | Lives in                                                                                               | Has history?                                                                                        |
| ----------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| **board admin**   | An access level. Grants admin writes _and_ the top content tier.       | `access_grants` (a live `board` or `system_admin` grant); `user.role` is a neutral compatibility field | The grant has an interval, so ending one is recorded; the compatibility column grants no authority. |
| **board member**  | A person who serves on the board.                                      | `board_terms`                                                                                          | Yes — the record is the point.                                                                      |
| **office / term** | One period of service, optionally with a title (President, Treasurer). | `board_terms` + `board_office_assignments`                                                             | Yes — a person may hold several, with gaps.                                                         |

A board member need not be a board admin, and a board admin need not be a board member. Promoting
or demoting a site account has no effect on the service roster, and a person can be recorded there
with no site login at all. The content visibility tier `board` is a fourth use of the word and
follows the **access** sense. See
[ADR 0012](./docs/adr/0012-board-record-as-structured-rows.md) for why the record is independent of
`user` rows, and [`roster-and-access.md`](./docs/agents/roster-and-access.md) for how access is
granted today.

## Testing Guidelines

Add or update tests alongside behavior changes. Test names should describe visible behavior, for
example `shows an empty state`. Prefer small focused tests over broad snapshots unless the UI is
intentionally static.

- **`npm test`** uses `vitest.config.ts` and covers `test/unit/**` plus component `*.test.tsx`.
- **`npm run test:server`** uses `@cloudflare/vitest-plugin` with `vitest.workers.config.ts`
  for `test/server/**`; these import `{ env, applyD1Migrations }` from `cloudflare:test` and
  mostly invoke handlers directly.

- **`npm run test:pages`** is the required `pages` CI job: Playwright and axe against the built
  Worker, served locally (`scripts/serve-build.ts`), for the redesign's quality bar, never behaviour, but for eight
  checks: the header menus (#719) and the List template's filters sheet (#723) open and close
  without JavaScript and their phone panels close when keyboard focus leaves with JavaScript
  enabled (#783), the Detail template's record (#724) jumps between sections without JavaScript
  and works as keyboard tabs with it, a candidate's statement on `/elections` (#726) opens
  without it and from the keyboard, home's announcement category tabs (#728) are links
  without it and swap the list in place with it, the document library's search, filters,
  sort and preview (#733) are URLs without it and act in place with it, home's search (#735)
  is a GET form with Popular chips as links without it and suggests as typed with it, and home's
  month calendar (#737) is links without it and pages in place with it. Its route
  list must name every page file, and its known-violations list may only shrink; see
  [`verification.md`](./docs/agents/verification.md#the-pages-check).

One suite alone is not the full test suite here: `/implement`'s last run is both Vitest suites, and
its typecheck is `npm run check`. A change to a page or to shared UI (`src/components/`,
`src/layouts/`, `src/styles/`, `src/lib/`, `public/`, `astro.config.mjs`) also runs
`npm run test:pages`.

This split matches the type-checking split above: `test/unit/**` is checked by
`tsconfig.node.json`, while `test/server/**` — which imports `cloudflare:test` — stays in
`tsconfig.json`.

The plugin takes Miniflare's config-based `WorkerOptions` through `cloudflareTest({ miniflare: … })`;
supported overrides there merge over `wrangler.test.toml`.

The pool also loads the worktree's gitignored `.dev.vars` (or `.env` when it is absent) into `env`,
and `npm run bootstrap:env` fills secrets there that `vitest.workers.config.ts`'s `bindings` do not
set, such as the Google and Drive keys. A test that needs such a secret unset must pass an explicit
env or clear the keys first (Drive's `unconfigureDrive()` in `test/server/drive-fixtures.ts`),
never trust the bare pool `env`: otherwise it passes in CI, which has neither file, and fails on a
bootstrapped machine (#524).

`readD1Migrations` keeps each statement's leading comments in `queries`, so a test that matches a
statement's first keyword must strip comment lines first; otherwise an anchored filter skips nearly
every statement and still passes (see `test/server/adr0022-phase1-schema.test.ts`).

Keep `vitest.workers.config.ts`'s `es-module-lexer` alias and its Astro Vite plugin graph: it
merges Astro's plugins into the Workers test pool, so `.astro` pages can be rendered directly
through the Astro Container API inside the real Workers runtime (see
`test/server/meeting-pages.test.ts`). A page that renders a React component, including any page
that uses a `src/components/ui/` wrapper, needs React's server renderer registered on the container
with `addServerRenderer`, as that suite and `src/test/pages.test.ts` do. A shared
`isCloudflarePlugin` predicate in `vitest.shared.ts` identifies Astro's Cloudflare adapter plugin for both configs — `vitest.config.ts` strips it as
incompatible with jsdom/node, `vitest.workers.config.ts` strips it in favor of `cloudflareTest`'s
own — so the two configs cannot drift on what counts as "a Cloudflare plugin".

`src/worker.ts` cannot be imported by the Workers test pool: it imports Astro's Cloudflare handler,
which resolves a build-time virtual module. That is why the cron body lives in
`src/server/scheduled.ts` — `test/unit/scheduled.test.ts` exercises `runScheduledJobs` directly,
and `test/unit/worker.test.ts` only asserts that `src/worker.ts` delegates to it.

## Deploy

Agents are authorized production operators, but **high-impact production mutations require the
user's explicit confirmation of the operation and target**. In attended work Claude Code presents its
`PreToolUse` permission prompt as that final confirmation, even when the current request names the
action. In other attended clients, a current request naming the operation and target is
confirmation. Otherwise stop and ask before deploying, applying remote D1 migrations or writes,
querying or exporting the production database directly, changing Worker secrets, clean-replacing the
document corpus, writing the remote roster/audit state, or making a destructive Cloudflare setting
change. Other read-only remote checks, local dry runs, PR operations, and the merge itself do not
need a second confirmation. A delivery grant never confirms a production operation. During
delivery, deny anything requiring confirmation, including through non-shell tools. Park blocked
work. Verify both hooks before pilot use ([delivery](./docs/agents/delivery.md)).
The hook in `.claude/settings.json` and `.codex/hooks.json` checks recognized wrappers and
treats direct Wrangler and `cf` (Cloudflare CLI) commands as production-impacting unless they are
classified read-only or local (`--local` without `--remote`); every other agent client must enforce
the same boundary from this rule. The hook ignores mentions of Cloudflare tools and operator
scripts in arguments to programs it recognizes as only listing, reading or searching files
(`ls`, `cat`, `grep`, `rg` and others). Other reads, such as `git diff`, can still prompt
([hook rules](./docs/agents/workstation.md#the-production-confirmation-hook), #910).
Letting dependency install scripts run is confirmation-gated too, because they would execute while
production credentials are available. That covers approving them (`npm install-scripts approve`,
`npm approve-scripts`, `npm pkg set allowScripts…`) and npm's `allow-scripts` and
`dangerously-allow-all-scripts` settings, whether passed to `npm` or `npx` as a flag, saved with
`npm config set`, or set as an `npm_config_*` variable. Installing, updating or removing
dependencies is not gated, because npm 12 blocks every dependency's install scripts until they are
approved (#586). The hook sees only shell commands, from any tool, PowerShell included, so an
`allowScripts` or `.npmrc` change made with an editor is left to review of the diff.

```bash
npm run build
npm run check:worker-config
npm run deploy:check
npx cf deploy --prebuilt --mode production
```

`cloudflare.config.ts` sets `entrypoint: 'src/worker.ts'` so the Worker exposes both Astro SSR
handling and two scheduled triggers. `src/worker.ts` is a thin adapter: `fetch` delegates to
Astro's `handle`, `scheduled` delegates to `runScheduledJobs(env, controller.cron)`, which
dispatches on the trigger. The `*/15 * * * *` trigger refreshes the Association Calendar's cached
copy in KV and nothing else (#736; silent with no calendar configured, red when the Calendar API
read fails, even when the public feed refreshed the copy instead, #738).
The daily `0 7 * * *` trigger runs the
verification-state retention sweep, the 90-day saved-report-content sweep, the ADR 0022
invariant drift check, the Google Drive connection keepalive, the R2 orphan sweep (#442,
deleting only because the `R2_SWEEP_DELETE` var is exactly `"true"`), and
payment reconciliation (#543, silent while no payment provider is configured) **independently**, so one failure cannot hide or stop the other jobs, and
throws if any failed so a partial-success invocation still shows red in the dashboard.

Deploys from `main` are handled by Cloudflare Workers Builds. After `npm run build`, its triggers
run `npm run workers-builds:deploy` on `main` and `npm run workers-builds:upload` on every other
branch
([`ci-and-release.md`](./docs/agents/ci-and-release.md#workers-builds-deploys-through-npm-scripts)).
Both, and a manual deploy, send the Build Output already in `.cloudflare/output/v1/`; never deploy
with `wrangler deploy`, which has no built Worker to send. **Deploys never apply D1 migrations.**

## Commit & Pull Request Guidelines

Recent commits use short, imperative summaries, often lowercase, such as
`fix forgot password reset flow`. Keep commit subjects concise and action-oriented. PRs should
include a clear description, link related issues when applicable, and mention the commands run
locally. If a change affects UI or admin workflows, include screenshots or a short note describing
the user-visible result.

## Security & Configuration Tips

Do not commit real roster data, secrets, or production credentials. Test fixtures and documentation
examples use reserved synthetic contact values only; `npm run lint:fixtures` enforces the phone and
email half of that rule (see
[Fixtures and examples use reserved synthetic contact values](#fixtures-and-examples-use-reserved-synthetic-contact-values)).
When a change alters what the site collects, how long it keeps it, or which third-party provider
receives it, update the public `/privacy` page (`src/pages/privacy.astro`) in the same change.
Keep environment examples in `.env.example` and `.dev.vars.example`. Schema changes go through
Drizzle migrations, and access control must stay server-side and fail closed.

Do not commit implementation scratchpads, security reviews, import artifacts,
resident-data-derived files, or detailed operational runbooks. Durable private text (runbooks,
design history, handoffs, incident notes, 1Password secret-reference templates) lives in the
separate private companion repository that `npm run bootstrap:private` clones into the gitignored
`private/`; its locator is read from 1Password at run time and is never committed here.
Resident-derived records and generated import artifacts also live under `private/` (the default
`ASHEBROOK_PRIVATE_ROOT`, see [`docs/workstation-bootstrap.md`](./docs/workstation-bootstrap.md))
but are excluded from the companion by its own `.gitignore` and must never be committed there.

Agent skills keep to the same line. `/research` saves to the tracked `docs/` tree (`docs/specs/`,
`docs/plans/`, or `docs/adr/` for decisions), never the gitignored `docs/superpowers/` or
`.superpowers/` or the repository root; private or resident-data-derived findings go under
`private/`. `/teach` works in `private/teach/`, creating it if absent. A `/wizard` script is saved
under `private/`, and moves to `scripts/` only when the user wants a repeatable setup path in the
repository.

Public docs should describe supported architecture and workflows, not exploit analysis, private
execution notes, or resident-data handling details. `SECURITY.md` holds the security model,
including the AI pseudonymization guarantees and their limits.

## Agents & Docs Automation

The project subagent **`code-reviewer`** lives in `.claude/agents/`: it reviews diffs against
tier-enforcement, two-layer API gating, transition-only fields, ballot secrecy, numeric-coercion, D1
write-integrity, and Drizzle FK-trap rules before merging.

<!-- shared:shared-skills -->

`end-session`, `handoff`, `lets-go`, `open-pr`, `land`, `dependabot`, `docs-updater`, `what-next`,
`test-prover`, `ci-triage`, `records-audit`, `deliver` and `tldr` install from `jwh3times/skills`, and are
never edited here: reinstalling overwrites a local edit.
A fix goes upstream, and what they need to know about this repository goes in the settings files
under `docs/agents/`. Most skills propose missing settings on first run. To opt in to `deliver`,
the maintainer must write both held-path lists and allow runs in the merging guide on `main`.
See `.agents/skills/deliver/settings/delivery.md`.

The other shared skills come from one `mattpocock/skills` snapshot, pinned by commit: v1.3.2 plus
the unreleased upstream commits up to `4cf254eb8a`. It is the same in every repository, and its
skills are never edited here either: what they need to know goes in this file or `docs/agents/`.
Moving to a newer snapshot is a change in `jwh3times/skills`. Keep
`.agents/skills/` out of every formatter: `scripts/check-skills.mjs` fails when an installed copy
differs from `skills-lock.json`, or the lock from these commands.

Re-running the install is the update; never run `npx skills update`, which leaves `.claude/skills/`
linked to its source instead of copied:

```bash
npx skills add jwh3times/skills -s end-session -s handoff -s lets-go -s open-pr -s land -s dependabot -s docs-updater -s what-next -s test-prover -s ci-triage -s records-audit -s deliver -s tldr -a codex --copy -y
npx skills add mattpocock/skills#4cf254eb8ad1036500595515332f8b3030c25cce \
  -s ask-matt -s code-review -s codebase-design -s diagnosing-bugs -s domain-modeling -s grill-me \
  -s grill-with-docs -s grilling -s implement -s improve-codebase-architecture -s prototype \
  -s research -s setup-matt-pocock-skills -s tdd -s teach -s to-questionnaire -s to-spec \
  -s to-tickets -s triage -s wait-what -s wayfinder -s wizard -s writing-for-agents \
  -a codex --copy -y
node scripts/sync-agents.mjs
```

`scripts/sync-agents.mjs`, `lint-agent-neutrality.mjs`, `check-docs.mjs`, `check-skills.mjs`,
`guard.mjs`, and `sync-main.mjs`, `next-version.mjs`, `check-changelog.mjs` and
`stamp-changelog.mjs` where this repository carries them, are canonical in `jwh3times/skills` with
their tests: fix them there, then copy them here.
`sync-agents.mjs` also writes the marked blocks in this file: change them in `jwh3times/skills`, not
here. It registers `guard.mjs` in `.claude/settings.json` and `.codex/hooks.json` to stop commands and
edits these rules forbid. In Codex, review and trust the entry in `/hooks` after installation and
whenever the entry changes. Codex skips untrusted hooks and lets `ask` through. This repository's
own additions go in `docs/agents/guard.md`.

<!-- /shared:shared-skills -->

`.agents/skills/` is Prettier-ignored, so a reinstall reproduces it byte for byte.

**Human follow-ups from agent work are filed, not narrated.** When completed agent work leaves a
step only a human can take — a dashboard, DNS, or zone setting, a production migration or secret, a
force-push, a named sign-off, an association decision — the closing report is not where it lives.
File a `ready-for-human` follow-up issue on the **private** tracker and add it to the project
board, write step-by-step instructions on the private wiki linked from its `Human-TODO` page, then
report both links — never in the public PR body. `open-pr`, `end-session`, and `docs-updater` follow
[`docs/agents/human-follow-up.md`](./docs/agents/human-follow-up.md), and `code-reviewer` flags a
diff that introduces an operator step without them.

**One source of truth, two CLIs.** Never edit the generated `.claude/skills/` or `.codex/agents/`
trees, never reintroduce skill symlinks, and never edit the shared `.mjs` scripts here. Before
editing a skill, an agent, or a script under `scripts/*.mjs`, read
[`agent-skills.md`](./docs/agents/agent-skills.md).
