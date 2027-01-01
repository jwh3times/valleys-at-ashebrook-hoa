# The Valleys at Ashebrook Residents

An independent, resident-run website for the Valleys at Ashebrook neighborhood — **not**
the official Valleys at Ashebrook HOA site. It's built and maintained by a resident as a
convenience for neighbors. An admin-toggleable **official mode** (off by default) lets a
board that wants to adopt the site turn on HOA branding and dues/board copy; while it's
off, the site presents as an unofficial resident hub with a "not affiliated with the
HOA" disclaimer (see `/about`) and hides dues and homeowner-business surfaces.

It provides:

- 📣 **Announcements** — community news
- 📅 **Community calendar** — the Association Calendar (a public Google Calendar) together
  with the site's own meetings and elections, rendered by the site, with Google Meet links for
  virtual meetings
- 📄 **Governing documents** — bylaws, CC&Rs, minutes, and forms, with board-side
  duplicate detection and cleanup tools
- 🗳️ **Meetings** — a page for every meeting at `/meetings`, from its notice and agenda
  before the meeting to its board-approved minutes after: date, attendance, motions, and
  roll-call votes for board meetings, plus weighted per-property
  attendance and votes for member meetings, including paper proxies the board records against a
  lot's attendance, vote, or ballot; a default-off live-voting workflow lets the board open,
  close, and reopen member motions against a frozen eligible-lot and weight snapshot
- 📜 **Resolutions book** — standing rules the board adopts, published at `/resolutions`;
  amending a resolution creates a new one that supersedes the old, forming a walkable chain
- 🏛️ **Elections** — recorded paper elections plus a default-off conducted-election lifecycle and
  identity-unlinked ballot-box schema; `/elections` publishes only closed/certified candidates,
  results, and aggregate turnout, plus (for a verified homeowner) whether a lot they held on a
  recorded election's date is recorded as having returned a paper ballot — never what it said; when
  the board enables live voting, verified homeowners cast final ballots at `/vote` while the board
  opens, monitors, closes, and reviews elections in the admin panel
- 📝 **Homeowner proxies** — in official mode, a verified homeowner can grant or revoke a proxy
  for one of their lots at an upcoming member meeting or election and review proxies they granted
  or hold at `/proxies`; the board can still record and administer paper proxies
- 🏚️ **Lot records** — a default-off, per-lot record family (enforcement records and a per-lot
  dues ledger) that the board records at `/admin`; once the board turns on the separate **Lot
  Records** setting, everyone who currently holds a lot reads that lot's own balance, ledger, and
  enforcement records, and no one else's, at `/lot-records`
- 🤖 **Board-only AI document assistant** — ask natural-language questions about the
  document library and get a streamed, cited answer (Cloudflare AI Search + Claude),
  with known resident PII pseudonymized before anything reaches the model
- 📊 **Board-only AI governing-documents reports** — generate a saved, citable markdown
  report from a curated template (rentals, fences/improvements, assessments, enforcement,
  meetings/voting, maintenance) or a freeform topic, built on the same AI Search + Claude
  pseudonymization pipeline as the document assistant; saved report content is removed after 90
  days and immediately when a roster name or contact method is redacted
- 💳 **Dues & payments** — annual dues amount and payment options (shown in official
  mode)
- ✉️ **Contact form** — reaches the resident who maintains the site (or the board, in
  official mode)
- 🔐 **Admin panel** — a built-in, password-protected admin panel (`/admin`) for site
  administrators (the `board` role) to manage everything without touching code,
  including the official-mode toggle

Homeowners can create accounts (verified against the owner roster via a one-time code) to access
homeowner-only content. When the board enables official mode, verified homeowners can also conduct
supported association business such as granting or revoking a proxy for a lot they control. If the
separate live-voting setting is also enabled, eligible homeowners can cast final election ballots
and member-motion votes for their own lots or proxies they hold. Content visibility has three tiers:
public, homeowner, and board.

## Tech stack

| Concern            | Choice                                                                                                                                                              | Cost        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| Framework          | [Astro](https://astro.build) (SSR) + React                                                                                                                          | Free        |
| Hosting / runtime  | [Cloudflare Workers](https://workers.cloudflare.com) (Workers Paid plan)                                                                                            | $5/month    |
| Database           | [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite, Drizzle ORM)                                                                                        | Included    |
| File storage       | [Cloudflare R2](https://developers.cloudflare.com/r2/)                                                                                                              | Free tier   |
| Sessions           | [Cloudflare KV](https://developers.cloudflare.com/kv/)                                                                                                              | Included    |
| Auth               | [Better Auth](https://www.better-auth.com) (email/password, optional Google)                                                                                        | Free        |
| Verification email | [Resend](https://resend.com)                                                                                                                                        | Free tier   |
| Verification SMS   | [Twilio](https://twilio.com)                                                                                                                                        | ~1¢/text    |
| Bot protection     | [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/)                                                                                                | Free        |
| Calendar / Meet    | Association Calendar (public Google Calendar), read by the Worker through the Calendar API, or its public feed when the API fails                                   | Free        |
| Contact email      | [Web3Forms](https://web3forms.com) → Gmail                                                                                                                          | Free        |
| AI doc assistant   | [Cloudflare AI Search](https://developers.cloudflare.com/ai-search/) (retrieval) + [Anthropic Claude](https://www.anthropic.com) (generation), optional, board-only | Pay-per-use |

The site's one recurring cost is the Cloudflare **Workers Paid plan at $5 a month**, which
also covers D1 and KV at this site's volume; everything else, apart from the optional AI document
assistant below, runs on free tiers (Twilio SMS is ~1¢ per text; a custom domain is optional,
~$10–15/yr).

The AI document assistant is pay-per-use, in two parts:

- **Generation**: the Anthropic API, for each answer and report.
- **Retrieval**: Cloudflare AI Search, which bills from 2026-12-01. The Cloudflare account gets
  1,000 semantic queries a month included, shared by everything on the account that uses AI
  Search, then pays $0.75 per 1,000; indexing and storage have their own included amounts
  ([AI Search pricing](https://developers.cloudflare.com/ai-search/platform/limits-pricing/)).
  Every search also asks AI Search to rewrite the query, which is billed separately, by the
  model service that rewrites it.

A question makes about two searches, one across the library and one within the governing
documents. A report makes two for each of its sub-queries, of which a template report has four
and a freeform one up to six. A failed search is retried once. So a board asking a couple of hundred questions
and running a few dozen reports a month stays inside the included queries.

## Getting started

See **[SETUP.md](./SETUP.md)** for setup and deployment guidance. The architecture overview lives
in [AGENTS.md](./AGENTS.md), with per-surface detail in [docs/agents/](./docs/agents/) and durable
decisions in [docs/adr/](./docs/adr/README.md).

This project targets the Node version in [`.nvmrc`](./.nvmrc) (run `nvm use`).

Quick commands:

```bash
npm install        # install dependencies
npx cf auth login  # once per machine: the dev server reaches Workers AI through it
npm run dev        # local dev server at http://localhost:4321
npm run build      # build the SSR Worker to .cloudflare/output/v1/
npm test           # run the Vitest spec suite
npm run check      # TypeScript 7 + Astro type checks
npm run lint       # type-aware Oxlint: correctness rules plus opted-in a11y/effect/promise checks
npm run format     # format all files with Prettier
npm run docs:dedupe # dry-run document duplicate report
npm run deploy:check # dry-run the deploy after a build
npm run deploy     # build + deploy to Cloudflare Workers
```

## Testing & formatting

- **Tests:** [Vitest](https://vitest.dev) + [Testing Library](https://testing-library.com).
  Component specs live next to each component (`*.test.tsx`); unit tests live under
  `test/unit/`; Worker/D1 integration tests live under `test/server/` and run via
  `npm run test:server`. Run `npm test` (or `npm run test:watch`). Page checks
  ([Playwright](https://playwright.dev) and axe against the built Worker) live under `test/pages/`
  and run via `npm run test:pages`, after `npx playwright install --only-shell chromium` once.
- **Formatting and linting:** [Prettier](https://prettier.io) with `prettier-plugin-astro`, plus
  type-aware Oxlint using the TypeScript 7 `typescript-go` backend. Run `npm run format` and
  `npm run lint`; CI enforces both.
- **Type checking:** the project compiler is TypeScript 7. Until Astro supports its native compiler
  API, `npm run check` generates Astro's project types and the Cloudflare runtime and binding types
  (from `cloudflare.config.ts`, into the gitignored `.cloudflare/types/`), runs TypeScript 7 over
  two programs — `tsconfig.json` for the Astro/Workers app and
  `tsconfig.node.json` for Node-only scripts and unit tests — and scopes TypeScript 6 only to the
  temporary `vendor/astro-check-ts6` adapter used for `.astro` diagnostics. See
  [AGENTS.md](./AGENTS.md) for why the split exists.
- **CI:** On every pull request and push to `main`, `.github/workflows/build.yml` checks formatting,
  runs lint, type checks and tests, then builds the Worker. `npm run check:worker-config` compares
  the built Worker's configuration with the expected production configuration before a dry run of
  the deploy. The `pages` job runs in parallel. CodeQL code scanning runs via GitHub's default setup (configured in repo Settings —
  there is intentionally no CodeQL workflow file in the repo). Deploys from `main` are handled by
  Cloudflare Workers Builds, not a GitHub deploy workflow.

## Project layout

```
src/
  pages/              Astro pages + API routes (SSR)
    api/              Same-origin API endpoints (content, admin, auth, verify, files)
  layouts/            Shared page shell (BaseLayout) and the page-template layouts
  components/         Header/Footer + React islands
    admin/            The admin panels' islands, mounted by src/pages/admin/
    home/             The home page's seasonal hero illustration
    member/           Verified-homeowner islands
    react/            Public-page and sign-in islands
    ui/               Shared React UI wrappers (badges, alert, empty state, dialog, tabs)
  lib/                Client helpers (content.ts, admin.ts, member.ts, site.ts, format.ts,
                      types.ts, reports.ts, auth-client.ts)
  server/             Server-only code
    admin/            Overview, jump search, review flags, reports and compliance
    ai/               Board-only document assistant, report generator and AI Search
    auth/             Better Auth config, Resend + Twilio senders
    authz/            getAuthContext, role/board/member API guards, Turnstile check
    calendar/         Community calendar, Google Calendar cache and ICS fallback
    cleanup/          Retention rules for verification data and saved report content
    content/          Visibility logic (tierAllows / visibleTiers) + read helpers
    db/               Drizzle schema, client (getDb), migrations/
    documents/        R2 document storage and orphan cleanup
    drive/            Google Drive file access and connection history
    lot-records/      Access checks and reads for dues and violations
    payments/         Checkout, payment providers, webhooks and reconciliation
    preferences/      Day/dusk color scheme cookie
    roster/           Ownership, tenancy, identity and access grants
    site/             Home page hero photo processing
    verification/     One-time codes and rate limits
    http.ts           Shared request body helpers
    scheduled.ts      Cron handlers for daily jobs and calendar refreshes
  styles/             Stylesheets: index.css layers the tokens.css design tokens, the base.css
                      element defaults, the components.css shared component classes, the
                      templates.css site header, footer and page templates, and per-surface
                      files such as home.css
cloudflare.config.ts  The Worker the site builds and deploys: bindings, crons, vars
wrangler.toml         Its database, namespaces and bucket, for D1 migrations and operator commands
drizzle.config.ts     Drizzle ORM config
src/server/db/migrations/   D1 migration files
```

## How content is edited

Board members go to `/admin` (signed out, they are sent to `/login` and brought back to the page
they asked for), where an Overview shows what is waiting and coming up and links to one page per
panel, `/admin/<panel>`, and manage announcements, the FAQ, documents, duplicate cleanup, dues,
site text, the board roster, meetings,
resolutions, recorded and conducted elections, proxies, and saved AI reports through on-screen
forms. The "Jump to a section or record" field at the top of every admin page finds a panel, a
record (drafts included) or a Lot by name and opens it in its panel. Board admin sign-in access itself is also managed in the admin area, under **Board access**: a board admin can promote another account to `board` and demote a board admin (the last
remaining board admin can't be demoted), which supports handing the site off to a new
board over time. A board admin can't escalate their own access beyond `board`, and
the Better Auth admin plugin's impersonation/ban/set-role endpoints are not granted to
board sessions. A separate **Board service** panel records who serves on the board and their terms of
service, independent of who can sign in. The _first_ System Administrator account is bootstrapped
through a permanent, fail-closed `POST /api/bootstrap/board` endpoint that links an
already-signed-in account to an existing roster Person and self-disables once its one-time
bootstrap record is written — see SETUP.md §6.

The **Roster** panel also records optional Lot numbers from the recorded plat, shown
beside addresses and included in roster exports. Board admins assign or correct them
with evidence; unverified numbers stay blank. These labels remain with the Lot through
address and ownership changes and supplement its permanent internal ID.

## Live voting workflow

Live voting remains disabled by default and should stay disabled until the association formally
adopts the process and the board is ready to operate it. The board workflow is:

1. In **Site settings**, enable official mode and then **Live voting**. Both settings must be on to
   open an occasion or accept a cast. Turning either one off globally pauses every open occasion
   without closing it or deleting its frozen electorate, turnout, votes, or choices; restoring both
   settings resumes an occasion that is still open.
2. For an election, create a **Conducted** draft in **Elections**, choose public or homeowner
   visibility, and add the candidates. **Open** freezes the active lots and their voting weights.
   The **Active** view shows turnout by lot count and weight plus the turnout/eligibility registers,
   but never live candidate totals or a lot-to-choice link. **Close** is final, derives candidate
   totals, and moves the election to **History**, where the existing certify/uncertify/void record
   workflow continues; a conducted election cannot reopen.
3. For a member motion, create or edit the motion under a draft member meeting, then use **Open
   voting**. First open freezes the same active-lot denominator. The board can monitor the recorded
   motion tally and frozen eligible weight, **Close voting**, and **Reopen voting** while the meeting
   remains draft; reopening retains the original snapshot and votes. The bulk vote editor is not
   available while the motion is open.
4. A verified eligible homeowner follows **Vote** to `/vote`, chooses the lot and owner or valid
   held proxy, selects up to the election's seat count or chooses Yes/No/Abstain for a motion, and
   reviews the selection and provenance in a labeled confirmation dialog. The dialog moves and
   traps keyboard focus, supports Escape or **Change choices** cancellation with focus restoration,
   and disables every background voting control while open. It warns that the homeowner cannot
   change, recover, or recast the submitted selection through `/vote`. A successful cast is replaced
   by a receipt containing only the occasion title and the lot's name (its plat number, when
   recorded, and address), never the selection. For conducted
   elections, choices are then undisplayable and irreplaceable throughout the application; a vote
   on a member motion remains attributable and can be corrected by the board after voting closes.

## Contributing & support

Contributions are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md) for the workflow and local
checks, and [AGENTS.md](./AGENTS.md) for the architecture and conventions. Future work is tracked
as GitHub issues — see [ROADMAP.md](./ROADMAP.md) for where to find them — and durable architecture
decisions live in [docs/adr](./docs/adr/README.md).
By participating you agree to the [Code of Conduct](./CODE_OF_CONDUCT.md). For help and bug
reports, see [SUPPORT.md](./SUPPORT.md); report vulnerabilities privately per
[SECURITY.md](./SECURITY.md). Shipped changes are tracked in the [changelog](./CHANGELOG.md).
