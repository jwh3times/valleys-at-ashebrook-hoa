# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project aims to adhere to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Every merge to `main` is released (the Version workflow tags `v<major>.<minor>.<build>`), and each
release gets its own section below. Branches never edit this file: each writes its entries to
`changelog.d/`, and the workflow stamps them into the section for the version its merge mints.
`Unreleased` stays empty. Tags `v0.1.1` to `v0.1.6` predate a section per build and have none.

## [Unreleased]

No unreleased changes.

## [2.37.63] - 2027-01-01

### Fixed

- The glossary now explains that a meeting or election paired with an Association Calendar entry appears once on the Community Calendar, even without a link to a separate page.

## [2.37.62] - 2027-01-01

### Fixed

- The contributor and CI guides now explain which changelog edits pass CI, including corrections
  to released prose, clearing Unreleased and backfilling a missing section for an existing tag.

## [2.37.61] - 2027-01-01

### Fixed

- The agent guide now explains how to find the first open, unassigned and unblocked child
  issue in map order and how to keep superseded architecture decisions in the ADR index.

## [2.37.60] - 2027-01-01

### Fixed

- The glossary now explains that Site Search matches elections and Calendar Entries by title alone. A word found only in a candidate statement cannot match an election.

## [2.37.59] - 2027-01-01

### Fixed

- The manual deploy and workstation setup instructions now include the same Worker configuration
  check CI runs between the build and the deploy dry run.

## [2.37.58] - 2027-01-01

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#959)

## [2.37.57] - 2027-01-01

### Fixed

- Server tests for board service, access grants and roster changes now use dates relative to
  today so their active board terms no longer expire when the calendar year changes.

## [2.37.56] - 2026-12-31

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#958)

## [2.37.55] - 2026-12-31

### Fixed

- The agent and security guides now explain which file reads skip the production confirmation
  prompt. The workspace guide now passes `--remote` through npm to the invariant check (#913).

## [2.37.54] - 2026-12-31

### Fixed

- The site settings guide now lists the public contact email among the fields a save replaces.
  The verification guide covers search results, calendar meeting links and when the Next up
  card hides the calendar chip on phones (#819).

## [2.37.53] - 2026-12-31

### Fixed

- The README now describes every folder and top-level file in `src/server/`.

## [2.37.52] - 2026-12-31

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#953)

## [2.37.51] - 2026-12-31

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#952)

## [2.37.50] - 2026-12-30

### Fixed

- The data model guide now explains how a current Tenancy lets a tenant read homeowner documents
  marked Tenant-Visible when both access settings are on.

## [2.37.49] - 2026-12-30

### Fixed

- Changelog audits now skip the six v0.1 tags that predate per-build sections and accept
  the direct release link for v0.2.0.

## [2.37.48] - 2026-12-30

### Fixed

- The setup guide now tells deployers to confirm every database invariant passes, including the
  foreign key check. It previously listed an outdated total of 17 checks (#927).

## [2.37.47] - 2026-12-30

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#948)

## [2.37.46] - 2026-12-30

### Changed

- The Windows delivery guide explains how to select the npm executable before running checks,
  report refusals without retrying and keep documentation pilots free of hold exceptions.

### Fixed

- The production confirmation test now checks both attended prompts and unattended denials
  in isolation, so an active delivery run no longer causes a false failure.

## [2.37.45] - 2026-12-30

### Fixed

- The Site Search endpoint guide now explains that record visibility follows each list page's
  rules and Association Calendar entries appear as they do on the caller's Community Calendar.

## [2.37.44] - 2026-12-30

### Fixed

- The setup guide now gives the URLs for the Assistant and Dues ledger panels in the admin area.

## [2.37.43] - 2026-12-30

### Fixed

- The roster guide now names the Board service panel as it appears in the admin menu.

## [2.37.42] - 2026-12-30

### Changed

- Maintainers can opt into a human-started delivery pilot for ready tickets after verifying
  both clients. UI changes wait for review unless explicitly lifted for that run. Migrations,
  Worker configuration and the production hook always wait for review. Claude Code and Codex
  deny commands that need production confirmation during delivery or when the hook cannot
  establish that the session is outside a run (#940).

## [2.37.41] - 2026-12-29

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#939)

## [2.37.40] - 2026-12-29

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#938)

## [2.37.39] - 2026-12-29

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#937)

## [2.37.38] - 2026-12-29

### Changed

- chore(deps): bump `@fontsource/jetbrains-mono` from `5.3.1` to `6.0.0` (#934)

## [2.37.37] - 2026-12-29

### Changed

- chore(deps): bump `@fontsource-variable/instrument-sans` from `5.3.1` to `6.0.0` (#933)

## [2.37.36] - 2026-12-29

### Changed

- chore(deps): bump `@fontsource-variable/bricolage-grotesque` from `5.3.2` to `6.0.0` (#932)

## [2.37.35] - 2026-12-29

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#931)

## [2.37.34] - 2026-12-29

### Fixed

- The tenancy renewal test now checks the 13-month limit from the renewal start date, even when a short month shifts that date.

## [2.37.33] - 2026-12-28

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#930)

## [2.37.32] - 2026-12-28

### Changed

- chore(deps): bump the `npm-minor-and-patch` group with 6 updates (#929)

## [2.37.31] - 2026-12-27

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#928)

## [2.37.30] - 2026-12-27

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#923)

## [2.37.29] - 2026-12-27

### Changed

- `docs/agents/migrations.md` records that migration `0055` was applied to production on 2026-12-27.
- `docs/agents/workstation.md` says to run remote Wrangler commands one at a time. Started together,
  they can fail with errors that look like a login or database problem.

## [2.37.28] - 2026-12-27

### Changed

- `docs/agents/migrations.md` says how to rebuild a table that others reference. The usual copy, drop
  and rename deletes or unlinks the rows that reference it, and the foreign key check afterwards
  looks clean. It also warns against ending a rebuild with `PRAGMA defer_foreign_keys = false`,
  which discards broken references instead of refusing them. `SETUP.md` now says to compare row
  counts before and after such a migration.

### Removed

- The unused `meetings.document_id` column, which Meeting Attachments replaced in v2.16.0 (#804).
  Migration `0055` rebuilds the `meetings` table without it and keeps every meeting and every row
  that references one. It can be applied before or after the deploy, but the site can't be rolled
  back past v2.16.0 afterwards without adding the column back.

## [2.37.27] - 2026-12-27

### Changed

- The test for migration `0018` (meeting approval links) stops at `0018` instead of running every
  later migration first, so a later change to the `meetings` table cannot break it (#922).

## [2.37.26] - 2026-12-26

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#919)

## [2.37.25] - 2026-12-26

### Changed

- `SETUP.md` points at `docs/agents/migrations.md` for which migrations are not safe in either order
  with the deploy, instead of a list of its own that stopped at `0029` (#800).
- `docs/agents/verification.md` records where a migration test stops: at its own number prefix before
  the old rows are seeded, then at the next migration's. Applying every migration but its own first
  runs later ones too early.
- `docs/agents/ci-and-release.md` says what `gh pr update-branch` costs on a Dependabot PR: Dependabot
  stops maintaining the branch, so later conflicts are the owner's to resolve. It also records that
  CodeQL does not scan the head `@dependabot rebase` makes, as seen on #556.

### Fixed

- `docs/agents/migrations.md` counts the columns migration `0029` renames as five, not four, and no
  longer calls `0037`'s table rename still to come.

## [2.37.24] - 2026-12-25

### Changed

- chore(deps): bump the `npm-minor-and-patch` group across 1 directory with 3 updates (#918)

## [2.37.23] - 2026-12-25

### Changed

- chore(deps-dev): bump `oxlint` from `1.98.0` to `1.99.0` in the oxlint group (#916)

## [2.37.22] - 2026-12-24

### Changed

- The Worker's types come from `cloudflare.config.ts` (#874). `npm run check`, `npm run lint` and
  `npm run lint:fix` generate them first into the gitignored `.cloudflare/types/`, so a binding or
  var added to that file is typed with no other step. In a new checkout, an editor reports a missing
  type definition file until one of those scripts has run.
- `wrangler.toml` holds only what the operator commands that stay on Wrangler read: the Worker's
  name, the D1 database with its migrations directory, the KV namespaces and the R2 bucket.
  Everything else about the Worker is set in `cloudflare.config.ts` alone. The deployed Worker does
  not change.
- `npm run check:worker-config` compares the two files on those fields only, and fails when
  `wrangler.toml` gains any other. It also holds the Worker's entrypoint against the record of
  production, so a build that would drop the scheduled jobs still fails.
- The contact form's "Setup needed" message names `cloudflare.config.ts` as the one place to set the
  Web3Forms key.

### Removed

- The committed `worker-configuration.d.ts`, the `types:worker` and `types:worker:check` scripts, and
  the CI steps that regenerated the file and failed when it had drifted. A `wrangler` update no
  longer needs a regenerated types file.

## [2.37.21] - 2026-12-23

### Changed

- The production-confirmation hook asks about what a command runs, not what it mentions (#910).
  Listing, reading or searching files, reading GitHub issues and pull requests, and npm package
  queries no longer ask when they name a Cloudflare tool or an operator script. Installing a package
  named after one answers only to the install-script rule.
- Beside such a read, a program handed a variable, a substitution or piped input still asks, because
  that may be the tool the read named. The hook lists the programs known to take only data, such as
  `echo` and most `git` commands.
- A loop over npm scripts, in Bash or PowerShell, is judged by the names in its list. It asks when
  one of them would ask on its own, when the list is computed, or when the loop's variable may
  change.

### Security

- `wrangler d1 export` asks unless it is given `--local`. The hook used to pass a remote export of
  the production database as read-only (#910).
- In PowerShell, `npm run` with a computed script name asks when the name is a quoted `$(...)` or
  only partly a variable.

## [2.37.20] - 2026-12-23

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#911)

## [2.37.19] - 2026-12-23

### Added

- `scripts/serve-build.ts` serves the built Worker locally with the values in `.dev.vars`. The
  `pages` check and the webhook rehearsal in `SETUP.md` use it in place of `wrangler dev`.

### Changed

- The site builds and deploys with Cloudflare's `cf` CLI on `@astrojs/cloudflare` 15 (#873, ADR
  0032). `cloudflare.config.ts` now describes the Worker that ships, `npm run build` writes
  `.cloudflare/output/v1/`, and the deploy scripts send that output, refusing one built in any mode
  but production. The deployed Worker keeps every binding, cron, var and secret, and Cloudflare
  Workers Builds still deploys `main`. Wrangler and `wrangler.toml` stay for D1 migrations, type
  generation and the operator commands.
- A deploy from CI stops when it would undo a change made to the Worker in the Cloudflare dashboard,
  where Wrangler only warned.
- `npm run dev` needs `npx cf auth login` once per machine, because Workers AI is always remote and
  `cf` does not share Wrangler's sign-in.
- `npm run check:worker-config` reads the new build output against the same record of production. It
  also fails when `cloudflare.config.ts` and `wrangler.toml` disagree, the entrypoint included, and
  names a binding with no resource id, an account setting, a second Worker or a container.
- Dependency updates: `@astrojs/cloudflare` 14.4 → 15.0, with `astro`, `@astrojs/react` and
  `@cloudflare/vitest-plugin` raised to match. `cf`, `@cloudflare/vite-plugin`, `vite` and
  `smol-toml` are new development dependencies.

## [2.37.18] - 2026-12-22

### Fixed

- Two dependency facts in `docs/agents/dependabot.md` match `package-lock.json` again (#789):
  `@cloudflare/vite-plugin`'s `wrangler` peer range is `^4.171.0`, and the root `wrangler` no longer
  lists `@cloudflare/workers-types` as an optional peer. No site behavior changes.

## [2.37.17] - 2026-12-22

### Fixed

- Admin panels now update the page address at the same moment as the screen when a linked record isn't
  found, a record is opened or closed, or a create form closes. The address used to change a moment
  later, which made a Resolutions panel test fail now and then (#901).

## [2.37.16] - 2026-12-22

### Changed

- chore(deps): bump the `npm-minor-and-patch` group with 5 updates (#906)

## [2.37.15] - 2026-12-22

### Changed

- chore: bump `actions/create-github-app-token` from `3.4.0` to `3.5.0` in the actions-minor-and-patch group (#905)

## [2.37.14] - 2026-12-21

### Fixed

- Speed up email masking in the Board Assistant when a message contains a long unbroken word (#603).

## [2.37.13] - 2026-12-21

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#902)

## [2.37.12] - 2026-12-21

### Changed

- chore(deps): bump the `npm-minor-and-patch` group across 1 directory with 7 updates (#900)

## [2.37.11] - 2026-12-21

### Changed

- chore(deps-dev): bump `oxlint-tsgolint` from `7.0.2009` to `7.1.2000` in the oxlint group (#899)

## [2.37.10] - 2026-12-21

### Fixed

- Board admins can no longer save two resolutions whose numbers produce the same link,
  such as `R 2026 B` and `R-2026-B`. This also applies when two admins save at once (#782).

## [2.37.9] - 2026-12-21

### Changed

- chore(deps-dev): bump `oxlint` from `1.97.0` to `1.98.0` in the oxlint group across 1 directory (#895)

## [2.37.8] - 2026-12-21

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#897)

## [2.37.7] - 2026-12-20

### Changed

- chore(deps): bump the `npm-minor-and-patch` group with 3 updates (#896)

## [2.37.6] - 2026-12-18

### Changed

- chore(deps-dev): bump the `npm-minor-and-patch` group with 2 updates (#894)

## [2.37.5] - 2026-12-16

### Changed

- chore(deps): bump the `npm-minor-and-patch` group with 2 updates (#890)

## [2.37.4] - 2026-12-16

### Changed

- chore(deps): bump `semver` from `7.8.5` to `7.8.6` (#883)

## [2.37.3] - 2026-12-16

### Changed

- The admin **Review**, **Compliance** and **Reports** panels take their decisions in the same
  dialog as Tenancy Requests (#880). Each dialog names the record it acts on, takes focus when it
  opens, keeps Tab inside, closes on Escape and hands focus back to the button that opened it:
  - Review's Resolve opens a dialog naming the flag, where the outcome is chosen. The choice is no
    longer on the flag's card, and Resolve in the dialog waits until one is picked.
  - Compliance's Redact permanently opens a dialog naming the person or contact method, with the
    warning that the redaction cannot be undone, in place of the browser's confirm box. An id of
    only spaces is refused with a message before the dialog opens, where before the server
    answered that it found no such record.
  - Reports' Delete, from the list or from an open report, opens a dialog naming the report, in
    place of the browser's confirm box. Delete stays unavailable while a delete is on its way.

## [2.37.2] - 2026-12-16

### Changed

- The **Elections** and **Vote** pages span the window like every other page (#755), instead of
  sitting on a centred sheet. Each keeps its own width for its content.
- The admin **FAQ** panel takes the layout Announcements introduced (#755):
  - Its entries are listed in their home-page order beside the editor, or above it on a phone,
    each with its condition and its Up, Down, Edit and Delete.
  - Edit takes focus to the entry's question in the editor, rather than scrolling to the top.
  - Its public-content reminder, the note to keep the FAQ short and its messages are the site's
    standard message boxes.
- A `?edit=` link to a record a panel cannot open shows its notice as a warning rather than an
  error.

### Removed

- The pre-redesign stylesheet and its old colour names (#755). The site now has one styling
  system: the design tokens, the elements' own defaults, the shared components, the page
  templates and home's own styles.

## [2.37.1] - 2026-12-16

### Changed

- The Document **Assistant** shows each answer in labelled parts (#754): **From the documents**,
  with its cited sources, and **General knowledge** for anything the documents do not say. The
  Assistant is now asked to write those two headings instead of marking general knowledge inline.
  - When no document matched the question, the whole answer is labelled General knowledge.
  - A part claiming the documents but citing none shows with no label rather than a wrong one.
- The admin **Assistant**, **Duplicates**, **Site Settings** and **Drive** panels take the Admin
  design (#754):
  - The Assistant shows the AI notice, the conversation as a log of bubbles with each answer's
    sources under it, and a question box. Enter sends, Shift+Enter starts a new line, and focus
    returns to the box when the answer is in.
  - Each group of duplicate documents is a table, with a Delete check named by the file's title and
    filename, and a View link.
  - Drive Import's preview is a table whose audience column reads **Visible to**.
  - Site Settings and the Drive connection card are form cards. Their switches are whole-row
    targets that show on only for a setting stored as exactly true, and Live voting says it needs
    official mode.
- The Drive connection card shows a failed Google outcome, such as a cancelled or wrong-account
  sign-in, as an error rather than as information.

## [2.37.0] - 2026-12-16

### Added

- A link ending in `?new` opens the admin **Lot records** and **Dues ledger** panels' entry form
  directly (#753), as it already did for Announcements. It opens nothing while Lot records is off
  or the panel's first read failed.

### Changed

- The admin **Lot records**, **Dues ledger** and **Payments** panels take the layout Announcements
  introduced (#753):
  - Each has a title with its primary action and a labelled filter in the toolbar.
  - Their records are tables that stack into cards on a phone. A row's void, reverse, history or
    payment detail opens in a row of its own below it.
  - Recording a violation and posting an entry happen in the editor beside the table.
- The **Dues** settings panel is a single form card, with its ways to pay under **Payment
  options**, and each remove button shows the words its name starts with.
- While a violation or ledger entry is saving, its button and the editor's close button are
  locked, so a save cannot close a form opened meanwhile. A draft survives a failed reload, and a
  correction names the row it came from even after the filter hides that row.
- Panel titles are written in sentence case: Lot records, Dues ledger, and Dues (was "Dues &
  Payment Info").

## [2.36.0] - 2026-12-16

### Added

- A link ending in `?new` opens the create form of the admin **Proxies**, **Board service**,
  **Access** and **Board access** panels directly (#752), as it already did for Announcements.

### Changed

- The admin **Proxies**, **Board service**, **Access** and **Board access** panels take the layout
  Announcements introduced (#752):
  - Each has a title with one primary action: New proxy, New term, New access grant, or Promote an
    account.
  - Their records are tables that stack into cards on a phone. A panel with more than one table
    (an occasion's proxies, terms and offices, grants and person links) stands them in a column.
  - The editor opens beside the tables from the primary action or a row's action, and hands focus
    back when it closes.
- A form opened while an earlier save was still going keeps what was typed: a save closes the
  editor only while it still holds what was saved.
- Wording: Proxies' Property field and column are **Lot**, beside a **Grantor** column; Board
  access's button is **Promote to board admin**; Board service names a term's status and its badge
  the same way everywhere, and its Offices table says while it is loading.

## [2.35.0] - 2026-12-16

### Added

- **Find a Lot on the admin Roster by its address or plat number** (#751), and open one Lot's
  record by itself.
- The Roster keeps its place in the address: the view (`?view=`), the chosen Lot (`?lot=`), the
  finder's words (`?q=`) and Add a lot (`?new`), so a copied or refreshed link opens the same
  record.

### Changed

- The admin **Roster** panel takes the Roster design (#751). Its five sections become three tabs:
  - **By lot:** a Lot's card with its Owners, each owner's Contact Methods and the Lot's earlier
    ownerships, and the ownership transfer form with its review.
  - **Parties** and **Representations:** the same lists as before, in the table and editor the
    other admin panels use.
- Each Contact Method form, and the button that closes it, names the owner and the method it acts
  on, so two open forms can be told apart.
- End is no longer offered on a Contact Method that has already ended, and Correct scope is not
  offered once a representation's end day has come: the server refused both.

## [2.34.0] - 2026-12-16

### Added

- **Search the admin Meetings, Resolutions and Elections lists** (#750), as Documents and
  Announcements already could, and filter Resolutions by status.
- The four panels keep their search and filters in the address (`?q=`, Documents' `?visible=`,
  Resolutions' `?status=` and Elections' `?view=` for Active or History), so a copied or refreshed
  link keeps the list as it was.
- A link ending in `?new` opens each of these panels' create form directly, as it already did for
  Announcements, and `?edit=` opens one record.

### Changed

- The admin **Documents**, **Meetings**, **Resolutions** and **Elections** panels take the layout
  Announcements introduced (#750):
  - A table of the records, each row's actions named with its title. On a phone each row becomes a
    card.
  - The editor stays closed until the panel's New or Upload button, or a row's Edit, opens it
    beside the table. Focus moves into it and back to what opened it, and deleting or repealing the
    record it holds closes it.
  - Documents' editor carries the Description and Document Date fields, and Drive import sits
    below the panel's head. The table sorts by Document Date from its column header, in place of
    the Sort by menu, and the visibility filter is a row of Visible to chips.
  - Meetings' editor carries the agenda, the attachment picker and the Calendar Entry picker, and a
    meeting's attendance and motions open below the table.
  - Resolutions show their status in a column rather than under status headings, and Adopt and
    Supersede open in the editor.
  - Elections' procedures are folded sections, and an election's details open below the table.
  - The audience field and column are **Visible to**, with Everyone, Homeowners and Board, and dates
    are written out.
- A Documents form that is missing something now says so as an error, not in the success colour.

## [2.33.8] - 2026-12-16

### Changed

- The admin **Tenancy Requests** panel takes the redesign's card queue (#749):
  - Waiting requests sit under "Requests waiting", each a card with Approve and Refuse. A request
    whose owner's ownership has ended is marked with an amber edge.
  - Tenancies are listed as rows, each with a status dot and its actions.
  - Approve and Refuse open the decision dialog. It takes focus, keeps Tab inside it, and gives
    focus back to the button that opened it when it closes. Escape cancels it, except while its
    decision is being saved, when it stays open.
  - "Who is the tenant?" is a set of whole-row choices, and the refusal reason counts its
    characters against the 500 allowed.
- The admin **Review**, **Compliance** and **Reports** panels follow the same layout (#749):
  - Review shows open flags as cards, with resolved flags in a section of their own below.
  - Compliance's Refresh is beside its title, and the redaction form is a card. Cleanup tasks are
    queue cards above Redactions, and denials and integrity checks are lists.
  - Reports lists saved reports as rows with Open and Delete, offers the topic templates as cards,
    and gives the own-topic box a visible label. Delete on an open report is named with its topic.
  - Each panel keeps its own decision controls for now. Moving them onto the decision dialog is
    #880.

## [2.33.7] - 2026-12-15

### Changed

- The Dependabot playbook (`docs/agents/dependabot.md`) records how to hold back a major on a
  grouped Dependabot PR: name the dependency (`@dependabot ignore @astrojs/cloudflare major version`),
  since the short `@dependabot ignore this major version` gets no answer there.

## [2.33.6] - 2026-12-15

### Added

- CI's `build` job now checks the built Worker's deploy config against production's (#871), as
  `npm run check:worker-config`, right after `npm run build`. It compares the Worker name,
  entrypoint, compatibility date and flags, both cron triggers, the vars, every binding and the
  resource it points at, `workers.dev` and preview URLs off, observability on and source-map upload
  on, and fails naming each field that differs. A dropped binding, a lost cron or preview URLs
  turned on now fail the PR instead of reaching the deploy. It lands ahead of the move to
  `@astrojs/cloudflare` 15 (#868), whose new build output must pass the same check. A deliberate
  config change updates the check's expectation in the same PR.

## [2.33.5] - 2026-12-15

### Added

- Two npm scripts carry the Workers Builds deploy commands (#872): `npm run workers-builds:deploy`
  for `main` and `npm run workers-builds:upload` for every other branch, which uploads a version
  and deploys nothing. They run the same `wrangler` commands the build triggers run today, against
  the same built config. Once the triggers call them, the deploy tool changes in a reviewed PR
  rather than only in the dashboard, which the move to `@astrojs/cloudflare` 15 and the `cf` CLI
  (#868) relies on. The agent confirmation hook asks before either script runs on a dev machine.

## [2.33.4] - 2026-12-15

### Added

- The agent confirmation hook now gates Cloudflare's `cf` CLI the way it gates Wrangler (#870),
  ahead of the move to `@astrojs/cloudflare` 15 (#868). Every `cf` command asks unless it only
  reads or works locally: `--help`, `--version` and any `--dry-run`, `build`, `dev` without remote
  bindings, `workers types` and `workers check`, `whoami`, `cli search`, `schema`, `docs`,
  `d1 migrations list`, list and get commands for D1, KV, R2 and Workers, and `d1 raw`,
  `d1 migrations apply`, KV writes and R2 object writes with `--local`. `deploy`,
  `workers versions create`, `workers triggers deploy`, `workers secrets …` and remote D1, KV and
  R2 writes ask with their own reasons. The program is found under either of its names (`cf`,
  `cloudflare`), in any case, with a folder, an extension or a version (`npx cf@latest`), and
  through `npx`, `npm exec`, compound commands and the PowerShell tool.

### Changed

- `.nvmrc` pins Node 26.15.0, the newest stable release (LTS), in place of 26.4.0. CI and local
  installs use it; the supported floor in `engines` stays `>=26.4.0`.

### Fixed

- The agent confirmation hook now gates a Wrangler command named with a version or in another
  case. `npx wrangler@latest deploy`, `npx wrangler@4 deploy`,
  `npm exec wrangler@latest -- deploy`, a versioned `d1 migrations apply --remote` and
  `WRANGLER.CMD deploy` reached production with no prompt, because the hook found Wrangler only by
  its exact name or `wrangler.cmd`. Wrangler now uses the same program finder as `cf`.

## [2.33.3] - 2026-12-15

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#869)

## [2.33.2] - 2026-12-15

### Changed

- chore(deps): bump the `npm-minor-and-patch` group with 2 updates (#867)

## [2.33.1] - 2026-12-15

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#863)

## [2.33.0] - 2026-12-15

### Added

- **Search and filter the admin Announcements list** (#748): a "Search titles" box and a
  Visible to filter (All, Everyone, Homeowners, Board) narrow the table as you type, with a count
  of what it shows. Both stay in the address (`?q=`, `?visible=`), so a copied or refreshed link
  keeps the list as it was.
- A link to `/admin/announcements?new` opens the New announcement form directly, and the address
  keeps `?new` while that form is open, as it already kept `?edit=` for a saved one.

### Changed

- The admin **Announcements** panel takes the redesign's layout, which the other admin panels will
  follow (#748):
  - A table with Status (Draft, "Scheduled · Dec 5" or Published), Category, Visible to and
    Publish Day columns, a Pinned mark, and Edit and Delete on each row. On a phone each row
    becomes a card, its title first.
  - The editor stays closed until **New announcement** or a row's **Edit** opens it beside the
    table, says what state the post is in, and closes from its close button. Focus moves into the
    editor and back to whatever opened it.
  - Each state's buttons are Save draft · Schedule… · Publish now for a draft, Save · Back to
    draft · Publish now for a scheduled post, and Unpublish · Save for a published one.
    **Schedule…** asks for a "Publish on" day after today instead of an always-visible date field.
  - The audience field is now **Visible to**, with Everyone, Homeowners and Board.
  - Pressing New announcement while a new one is open keeps what was typed.
- Deleting an announcement now says it was deleted, and a delete that fails says so instead of
  failing silently.

## [2.32.0] - 2026-12-14

### Added

- **Review, Reports and Compliance work without JavaScript** (#747): each admin panel's first view
  is read and rendered on the server, so with JavaScript off the panel shows the review flag queue,
  the saved-report history or the Compliance record instead of a "needs JavaScript" notice. With
  JavaScript on, the panel opens already loaded rather than showing "Loading…" first. Writing still
  needs JavaScript, and every other admin panel still says so.
  - Compliance shows its record only to a caller holding all three of its capabilities, and
    otherwise the same "Requires System Administrator access" card as before. A part the caller may
    not read is never read.

### Changed

- Dates and times in the Review, Reports and Compliance panels are shown on the association's
  clock (Eastern time) wherever the board member is, so a report's date in the list and in the
  report itself always agree.

## [2.31.2] - 2026-12-14

### Changed

- chore(deps): bump the `npm-minor-and-patch` group across 1 directory with 11 updates (#859)

## [2.31.1] - 2026-12-14

### Changed

- docs: Workers Builds rate-limit red, checklist server cleanup, small gaps (#862)

## [2.31.0] - 2026-12-14

### Added

- **Jump search** in the admin top bar (#746): a "Jump to a section or record" field, the first
  control after the skip link on every admin page. It finds admin panels by name, records of every
  kind and Lots by address, and suggests up to eight as you type. Without JavaScript it opens
  `/admin/jump`, which lists the same results.
  - Records cover documents, announcements, meetings, resolutions and elections, up to eight of each,
    including drafts, announcements not yet out and every visibility level. A chip marks each one
    still a Draft, Scheduled, Open or Void.
  - A Lot no longer active is marked Inactive.
  - People are never searched, so a resident's name never comes back.
- Links straight into a record's editor: a record found by jump search opens its panel with that
  record ready to edit, and the address follows the editor, so copying or refreshing it reopens the
  same record. A record that no longer exists leaves the list showing with "That record wasn’t
  found". An election that can no longer be edited says so instead.
- A Lot found by jump search opens **Lot records** filtered to that Lot, and the address keeps the
  filter as it changes.

### Changed

- The admin top bar now comes before the sidebar for the keyboard and screen readers. The sidebar
  still sits on the left.

## [2.30.0] - 2026-12-13

### Added

- A **Needs attention** row at the top of the admin Overview (#745): one tile each for tenancy
  requests waiting, open review flags, payment exceptions to resolve and identical documents, with
  its count and a link to the panel that clears it. A tile stands out while something waits and
  goes quiet at zero.
  - The payment tile appears only once a payment provider is set up.
  - Identical documents counts copies whose files match exactly and that the board hasn't yet
    marked as kept on purpose. Near-duplicates aren't counted.
- Count badges in the admin sidebar on **Tenants**, **Review** and **Payments**, on every admin
  page, so the board sees what waits without opening the Overview. A badge is hidden at zero, and
  a screen reader hears the link as, for example, "Review, 3 open".
- A **Coming up** list on the admin Overview, beside Quick actions: up to five dates in the next 60
  days, each linking to its panel.
  - Meetings at every visibility level, each marked "Agenda posted" or "Agenda not posted yet".
  - Election dates. A voided election is left out.
  - The dues due date, when the Dues settings text names one month and day, such as "Due January
    31 each year".
  - With nothing scheduled, it says "Nothing scheduled in the next 60 days".

### Changed

- The admin Overview now runs Needs attention, then Quick actions and Coming up side by side.

## [2.29.2] - 2026-12-13

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#855)

## [2.29.1] - 2026-12-13

### Security

- The release App's private key, `RELEASE_APP_PRIVATE_KEY`, is now an environment secret of the
  `release` environment, whose deployment-branch policy admits only `main`, instead of a
  repository secret that a workflow on any branch could read. The Version job declares
  `environment: release` to read it; the workflow header and `docs/agents/ci-and-release.md` say
  where the key lives and why.

## [2.29.0] - 2026-12-13

### Added

- A **Common questions** section at the foot of the home page (#744): short answers to what
  neighbors ask most, each opening in place like an accordion, with the first one open. It works
  with JavaScript off. Beside it, links to send a question and to the library's how-to guides.
  - It starts with six answers: setting up a homeowner account, where the covenants and rules are,
    asking before a fence or paint change, how board meetings work, and whether you can vote online.
  - An answer can link to up to two pages, such as the Governing Documents or Forms in the library.
  - Each answer can be shown always, only in Resident or Official mode, or only while live voting
    is off or on. So "Can I vote online?" gives the right answer whichever way the site is set.
- A **FAQ** panel in admin, under Content (`/admin/faq`). Board admins add, edit, reorder and delete
  the questions, and changes show on the home page at once.
  - The panel reminds the board that everything in the FAQ is public.
  - Above eight entries, it suggests combining or removing a few.
  - If two board admins reorder the list at the same time, the second is told the order changed
    and nothing is half-saved.

## [2.28.4] - 2026-12-12

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#853)

## [2.28.3] - 2026-12-12

### Changed

- The agent test-proof notes name the `pages` check's server ports (8791, 8792, 9291, 9292), so
  `test-prover` refuses a proving run while one is taken and names the port.

## [2.28.2] - 2026-12-11

### Changed

- The agent workspace notes now say `.scratch/` is not git-ignored, so a file left there is
  committed with the rest of a change.

## [2.28.1] - 2026-12-11

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#846)

## [2.28.0] - 2026-12-11

### Added

- A new admin home and one address per panel (#743). `/admin` now opens on an Overview: the day's
  date, whether Official mode and Live voting are on (each a link to its setting in Site Settings,
  where it is changed), and quick links to New announcement, Upload a document, Schedule a meeting
  and Record a resolution.
  - Every panel has its own address, `/admin/<panel>` (`/admin/announcements`,
    `/admin/site-settings`, …), so a panel can be bookmarked, shared or opened in a new tab, and the
    browser's Back button steps between panels.
  - The sidebar keeps its six groups as links, with the current panel marked. On a phone it opens
    from a Menu button. "Board" is now **Board service**, so it isn't mistaken for Board access.
  - The top of every admin page shows who is signed in, a link back to the site and Sign out.
  - A board admin who follows a link to an admin page while signed out is asked to sign in and
    then lands on that page, with email or Google alike.

### Changed

- With JavaScript off, an admin panel now says it needs JavaScript instead of showing nothing.
- After connecting or disconnecting Google Drive, the board admin is returned to Site Settings,
  and the Documents panel's Drive status links there.
- An old `/admin?section=…` link opens the Overview, and an old panel name in the address (such as
  `/admin/party-roster`) shows the not-found page.
- The admin area no longer has its own sign-in form: anyone without board access who opens an
  admin page is sent to the site's sign-in page.

### Fixed

- Announcements' "Pin to top" checkbox is a full-size target, easy to tap on a phone.

## [2.27.5] - 2026-12-11

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#840)

## [2.27.4] - 2026-12-11

### Fixed

- The `/calendar` linked-meeting test no longer fails when it runs in a minute ending in 9 (such as 10:59 AM Eastern). It read the page's "Association Calendar as of" time as the meeting's own "9 AM"; it now checks only the calendar below that line, with the check time fixed so the old mistake fails every run (#836).

## [2.27.3] - 2026-12-11

### Changed

- chore(deps): bump the `npm-minor-and-patch` group with 2 updates (#844)

## [2.27.2] - 2026-12-11

### Changed

- chore(deps-dev): bump `oxlint` from `1.96.0` to `1.97.0` in the oxlint group (#843)

## [2.27.1] - 2026-12-11

### Changed

- docs: say how to run the Redesign checklist before merge (#842)

## [2.27.0] - 2026-12-11

### Added

- A hero photo for the home page (#742). In Site Settings, a board admin can upload a photo of the
  entrance sign and turn on "Show the hero photo on the home page". With it on, home shows the
  photo in place of the seasonal drawing, with "Photo by …" when a credit is given and the eyebrow
  "Raleigh, North Carolina", by day and at dusk alike. With it on and no photo stored, home keeps
  the seasonal hero.
  - The upload takes a JPEG, PNG, WebP or HEIC photo of at most 20 MB and at least 1,200 pixels
    wide, shows a preview, and needs alt text (prefilled with "The Valleys at Ashebrook entrance
    sign") and a tick confirming the photographer's permission, which is not stored.
  - The site keeps only resized copies, 400, 800 and 1,200 pixels wide in AVIF and WebP, with
    location and camera data removed. The original is never kept. A photo that cannot be converted
    leaves the current one in place.
  - The alt text and credit can be changed without a new upload. "Remove hero photo" deletes the
    copies at once and leaves the switch as it was, so home goes back to the seasonal hero.
  - The copies are served from `/media/hero/`, only while that photo is the stored one.

## [2.26.0] - 2026-12-10

### Added

- A "Voting is open" callout on the home page and at the top of `/elections` (#741). It shows to a
  verified owner while an open election or member motion still has one of their Lots uncast, and
  links to their ballot on `/vote`: "Voting is open: 2027 board election" for one election, "a
  motion from the Nov 11 member meeting" for one motion, and a count ("an election and a motion")
  with "Go to your ballots" for several. It goes once every Lot has voted. On a phone, home shows
  it under the hero, above "Next up"; on a wider screen, under the quick links. It shows only while
  the site is in official mode with live voting on, and if the voting read fails the page loads
  without it. A page that showed it, or checked for it, is never cached.

## [2.25.3] - 2026-12-10

### Changed

- `docs/agents/merging.md` records that when `gh pr merge` answers "GraphQL: Something went wrong
  while executing your query", nothing merged and the branch is not the cause: stop after the one
  retry `land` allows and run `land` again later, as cleared it on #835. No change to the site
  itself.

## [2.25.2] - 2026-12-10

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#835)

## [2.25.1] - 2026-12-10

### Changed

- chore(deps): bump the `npm-minor-and-patch` group across 1 directory with 8 updates (#834)

## [2.25.0] - 2026-12-10

### Added

- Site Search now finds entries on the Association Calendar (#740). An entry whose title holds
  every word of the search shows under the "Event" chip, dated the day it starts, and links to
  that day on `/calendar` with the entry in view. Only entries the Community Calendar shows are
  found, from the first of this month to six months ahead. A meeting or election linked to its
  entry is listed once, as the meeting or election; an entry linked to an election still open for
  voting is not found yet (#830). Search reads only the site's saved copy of the calendar, never
  Google, so it is as current as `/calendar`. With no calendar set up, search works as before.

## [2.24.0] - 2026-12-09

### Added

- The board can link a meeting or an election to its entry on the Association Calendar (#739).
  The meeting and election forms in `/admin` have a new "Association Calendar entry" field that
  lists the calendar's entries on the record's date. For a new record, a day with only one entry
  has it chosen already, ready to confirm by saving. A link made while Google's Calendar API is
  unavailable, to an event imported from another calendar, may need choosing again later.
- A linked meeting or election now shows once on the Community Calendar, with its own title and
  page and Google's day, time, place and Meet link. On `/calendar` a linked meeting with a Google
  Meet link has a Join with Google Meet button. If the entry is later deleted in Google, the
  record shows from its own date and time again. A board-only meeting linked to a public entry
  still shows to everyone else only as the public entry.
- On a phone, the home page has a "Next up" card under the hero: the soonest upcoming meeting the
  visitor can see, how many days away it is, and buttons for its agenda (when it has one) and for
  adding it to your own calendar (when it is linked to its calendar entry). While the card shows,
  the hero's "next on the calendar" chip is hidden on a phone.

## [2.23.1] - 2026-12-09

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#826)

## [2.23.0] - 2026-12-09

### Added

- The Community Calendar keeps working when Google's Calendar API can't be read (#738). The
  Worker then reads the Association Calendar's public calendar feed instead, so `/calendar` and the
  home calendar stay current, and the "as of" line still shows when the copy was last refreshed.
  Each refresh that had to use the feed still fails in the Cloudflare dashboard, so a broken or
  missing API key is noticed. If the feed can't be read either, the last good copy stays.

### Changed

- A calendar ID set without its API key now shows the Association Calendar from the public feed,
  where before the page said the calendar couldn't be loaded. Every refresh still reports the
  missing key as a failure until the secret is set.

## [2.22.0] - 2026-12-09

### Added

- A month calendar on the home page (#737). The "Upcoming" card shows the Community Calendar, a
  month at a time from this month through six ahead, at the visitor's access level. Choosing a day
  lists what's on it, each with a "Details" link: a meeting to its page, an Association Calendar
  entry to its place on `/calendar`. Paging and choosing a day happen in place, and the address
  keeps up, so a shared link opens the same month and day. Without JavaScript, every month and day
  is a link. Under the card, "Subscribe in Google, Apple or Outlook" leads to the calendar's
  subscribe links once an Association Calendar is set up.
- The home page's hero names the next thing on the calendar within 30 days, with its day and how
  far off it is ("Dec 11 · in 3 days"), and links to it. It shows only what the visitor may see,
  so a board meeting never appears to a visitor, and it is hidden when nothing is coming up.

### Changed

- On the home page, the announcement tab and the calendar's month and day now travel together in
  the address, so choosing one no longer resets the other.

## [2.21.1] - 2026-12-08

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#821)

## [2.21.0] - 2026-12-08

### Added

- The Community Calendar (#736). `/calendar` now shows the Association Calendar together with the
  site's own meetings and open elections, each at the visitor's access level. It has a month
  grid, the chosen day's items and an "Upcoming" list for the month, and it reaches six months
  ahead. A meeting shows only its title, day, time and place, and links to its page. An
  Association Calendar entry opens in place, with its details, its Google Meet link and a link to
  it in Google Calendar. "Add to Google Calendar" and "Subscribe in Apple or Outlook" add the
  calendar to your own app, and an "as of" line says how fresh the copy is. Without JavaScript, every month
  and day is a link.
- The site reads the Association Calendar from Google itself, every 15 minutes, and keeps a copy.
  When Google can't be read, the page says so and still shows the site's own meetings and
  elections. With no Association Calendar set up, the page shows the site's own records, or
  "Nothing scheduled yet", and no setup notice.

### Changed

- Visitors' browsers no longer contact Google for the calendar page, so Google doesn't learn who
  views it. `/privacy` says so.

### Removed

- The embedded Google Calendar on `/calendar`, and the `PUBLIC_GOOGLE_CALENDAR_TIMEZONE` setting
  only the embed used.

## [2.20.1] - 2026-12-08

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#818)

## [2.20.0] - 2026-12-08

### Added

- Search from the home page (#735). The hero, on a wide screen and a phone, now has a "Search the
  site" box that opens the results at `/search`. From two letters, it suggests up to six matches as
  you type, each with its kind. The arrow keys choose one, Enter opens it, and Escape closes the
  list. A screen reader hears how many suggestions there are. `/search` suggests the same way.
  Without JavaScript, both boxes are plain search forms.
- Popular searches. Under the home page's search box, and on an empty `/search`, a "Popular:" line
  offers a few words to start from, each a link to its search. The board sets up to five words of
  at most 24 characters each in Site Settings, and Site Settings refuses a blank or repeated word.
  Until the board changes them they are Fence, Budget and Minutes, and clearing them all hides
  the line. With JavaScript, a click fills the box and shows suggestions instead of leaving the
  page.

## [2.19.1] - 2026-12-08

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#813)

## [2.19.0] - 2026-12-08

### Added

- Site Search at `/search` (#734). One box finds documents, announcements, meetings, resolutions
  and elections: by title, and by a document's category and Document Description, an
  announcement's text, a meeting's kind, date and approved Meeting Record, and a resolution's
  number and text. Every word of the query must match. An exact title comes first, then titles
  that start with or contain the query, newest first on a tie, up to 50 results, each with its
  kind, date and a link to the record on its own page. A reader finds only what that record's list
  page already shows them, and a signed-out visitor is told that signing in finds more.
- The search page works without JavaScript, is kept out of search engines and the sitemap, and
  is never cached. The same results come as JSON from `/api/content/search?q=`.
- About 60 searches a minute are allowed from one address; past that, the page and the endpoint
  answer `429` and ask to try again in a minute. Queries are not stored.
- The 404 page links to Site Search.

## [2.18.1] - 2026-12-08

### Fixed

- `npm run test:pages -- -g "<name>"` now runs the test named, even when the name contains spaces or a character such as `|` or `^`. The script used to rejoin its arguments through a shell, which split the name and ran no tests.

## [2.18.0] - 2026-12-08

### Added

- The document library at `/documents` is redesigned (#733). A search box in the page band narrows
  the list by title, category and Document Description as you type; a category column, grouped as
  Rules & governance, Money and Records, shows how many documents each category holds; and the
  list sorts Newest (by Document Date, undated last) or A–Z. Choosing a document opens a preview
  with its description, date, format and who it is visible to, beside the list on a wide screen,
  under its row on a narrower one, and full screen on a phone. Every search, category, sort and
  preview is a link that works without JavaScript; with it they act in place and the address bar
  keeps up.
- Each document shows its real file type (PDF, Word document, Spreadsheet, Text) and its Document
  Date ("2023", "March 2023", "14 March 2023"), or "Added <day>" when it has none. Open shows for
  PDF and text files, which now open in the browser; Download shows for every type. A meeting's
  attachments use the same file types and offer Open or Download the same way.
- The List pages' filters (`/announcements`, `/resolutions` and the library) show a count beside
  each option, a Clear link and a "Show N" button in the phone's Filters sheet, and a chip naming
  the active filter that removes it in one tap.

### Changed

- The library no longer has a tier filter or locked rows: it lists only what the reader may open,
  marks homeowner and board documents with a badge, and tells a signed-out visitor, or an account
  not yet verified, in one line what signing in or verifying would show.
- Home's resource cards open their library category as a filtered view (`/documents?category=…`)
  rather than a heading on one long page.
- Plain text and Markdown files are served to open in the browser, as UTF-8 plain text; Word and
  spreadsheet files still download.

## [2.17.1] - 2026-12-07

### Changed

- docs: record migration 0052 as applied, check migrations before merging (#808)

## [2.17.0] - 2026-12-07

### Added

- A library document can carry a Document Date and a Document Description (#732). The Document
  Date is the date the document itself carries, as exact as it allows: a year (`2023`), a month
  (`2023-03`) or a day (`2023-03-14`). The description is optional plain text of up to 300
  characters. Board admins write both on upload, on edit and per file in Drive Import; both start
  blank, and a Drive file's own dates are never used.
- The admin Documents list shows each document's Document Date, or "No Document Date", and sorts
  by Document Date newest first (undated last) or oldest first (undated first), so the blanks are
  easy to find and fill.
- A one-off, reviewed backfill for the imported library's Document Dates
  (`npm run docs:backfill-dates`). It proposes a date per undated document from its private search
  twin and its file name into a private review list, leaving disagreements and undated rows blank,
  and writes only the dates the owner has reviewed, only where a document still has none. No
  descriptions are backfilled. See SETUP.md §7.

### Changed

- `npm run corpus:import -- --commit` refuses while the library already holds documents, unless
  `--wipe` is given: re-importing over a loaded library would silently overwrite every board edit.
  SETUP.md §7 now warns that a wipe discards everything the board has written, Document Dates and
  descriptions included.

## [2.16.1] - 2026-12-07

### Changed

- docs: record migration 0051 as applied to production (#806)

## [2.16.0] - 2026-12-07

### Added

- A meeting can carry several library documents, each with a role: Agenda, Minutes, Treasurer’s
  report or Supporting document (#731). The board picks them from the library in the meeting
  editor, gives each a role, and orders, reorders or removes them; a meeting has at most one
  Minutes attachment.
- A meeting's page lists its documents by role, each under its own title. The agenda, treasurer's
  report and supporting documents show in every state, so they can be read before the meeting; the
  Minutes appear only once the minutes are approved.

### Changed

- Each attached document keeps its own visibility. A document the reader cannot open is left off
  the meeting's page, never shown locked. A meeting's existing minutes link becomes its Minutes
  attachment.

### Fixed

- A public meeting no longer links a visitor to board-only or homeowner-only minutes, which used to
  lead to a "page not found".

## [2.15.2] - 2026-12-07

### Changed

- docs: warn against tag-stripping regexes in test helpers (#803)

## [2.15.1] - 2026-12-07

### Changed

- docs: record migration 0050 as applied to production (#802)

## [2.15.0] - 2026-12-07

### Added

- Every meeting has a page, whatever its status (#730). A meeting reads Upcoming through its own
  date, Held from the next day, and Minutes approved once the board approves its minutes. Its
  notice — title, date, time, place and agenda — shows to everyone who can see the meeting, in
  every state.
- Meetings can carry an agenda. The board types one item per line in the meeting editor, and the
  meeting's page shows it as a numbered list as soon as it is saved.
- A meeting's page links the previous and next meeting of the same body ("← Previous: Oct 14",
  "Next: Dec 9 →"), skipping meetings the reader cannot open.
- A meeting whose minutes are approved says when ("Minutes: Approved December 9, 2026") and links
  the meeting that approved them, when the reader can open it. A Held meeting reads "Not yet
  approved".

### Changed

- `/meetings` lists upcoming meetings first, soonest first, then past meetings newest first, each
  marked Held or Minutes approved. Before, it listed only meetings whose minutes were approved.
- A meeting's summary, motions and votes, attendance and minutes still appear only once its
  minutes are approved, for a board member too; until then its page says the record appears
  there once they are. The motion count on `/meetings` waits for approval the same way.
- Meetings already set to Public or Homeowners while their minutes were still a draft become
  visible at that level, showing only their notice. New meetings still start as Board only.

## [2.14.4] - 2026-12-07

### Changed

- chore(deps): bump the `npm-minor-and-patch` group with 6 updates (#799)

## [2.14.3] - 2026-12-07

### Changed

- chore: bump `actions/setup-node` from `7.1.0` to `7.2.0` in the actions-minor-and-patch group (#798)

## [2.14.2] - 2026-12-07

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#794)

## [2.14.1] - 2026-12-07

### Removed

- The announcements table's old `date` column (#795). Since 2.14.0 an announcement's date is its
  Publish Day, and the old column was kept, unread, only so that release's migration could be
  applied before its code deployed. Migration `0049` drops it; nothing on the site changes.

## [2.14.0] - 2026-12-06

### Added

- Announcements can be drafts (#729). The board can save one with only a title and finish it later;
  a draft may leave its message, visibility and category blank, and a blank visibility never
  becomes Public on its own.
- Announcements can be scheduled. The board picks a later day, and the post goes up at midnight on
  that day, Raleigh time, with nothing more to do. Picking today publishes it at once.
- The admin editor offers each post's next steps: Save draft, Publish now or Schedule for a draft;
  Save, Publish now or Back to draft for a scheduled post; Save or Unpublish for a published one.
  The admin list shows each post as Draft, "Scheduled · Dec 5" or Published.

### Changed

- An announcement's date is now its Publish Day, set when it is published or scheduled, instead of
  a date the board types. Announcements posted before keep their date as their Publish Day.
- Drafts and scheduled posts appear nowhere outside the admin panel, not on home, Announcements or
  the content feed, not even for a board member. Saving a published post keeps its day;
  unpublishing it and publishing it again gives it a new one.
- Publishing or scheduling needs a message, a visibility and a category; a post missing one is
  refused. The editor's Visibility list now starts blank, like Category.
- `GET /api/content/announcements` names each post's day `publishOn` instead of `date`.

## [2.13.0] - 2026-12-06

### Added

- Announcements now have categories (#728): Meetings, Forms, Community or General. Every
  announcement is in exactly one, and those posted before categories existed are filed under
  General. Each announcement shows its category as a badge on home and on Announcements.
- Announcements can be filtered by category, at `/announcements?category=<category>`, from a
  Category list beside the announcements (in the filters sheet on a phone). It offers only the
  categories the visitor can read something in, keeps pinned announcements first, and shows All for
  a category it does not know.
- Home's announcements have category tabs: All and each category the visitor can read something
  in, each showing its three newest. Without JavaScript the tabs are links; with it they switch in
  place and keep the address in step, and "See all" opens that category on Announcements. On a
  phone they are a row of chips that scrolls sideways.

### Changed

- The board chooses a category for every announcement: the editor's Category list starts on
  "Choose a category" and must be set before posting, and the admin list shows each
  announcement's category. A post with a missing or unknown category is refused.
- Filtered views of home and Announcements name their unfiltered address as the canonical page for
  search engines.

## [2.12.19] - 2026-12-06

### Changed

- The home page now follows the redesign (#727). A drawn street scene opens it, painted for the
  season in Raleigh on the day of the visit (spring, summer, fall or winter), with a line such as
  "Fall in the City of Oaks" above the heading. At dusk its lamps light, and on summer evenings
  fireflies appear. The scene fades in, the heading rises and the fireflies twinkle only when the
  visitor's settings allow motion. On a phone the scene is redrawn for the narrow screen.
- While the board leaves the welcome heading and text blank, home reads "Home, in the City of
  Oaks." with an introduction written for the site's mode: a neighbor's site in resident mode, the
  association's in official mode. Welcome copy the board entered still wins, and the Site Settings
  form says what blank shows. New sites start with both fields blank.
- Below the hero, four quick links open announcements (paying dues in official mode), the document
  library, the calendar and the contact page. The three newest announcements the visitor may read
  follow, each opening its entry, then a calendar card and resource cards that open their category
  in the document library. Signed-out visitors also see a For homeowners panel naming only what
  signing in opens on this site.
- Each category heading in the document library can now be linked to directly, at
  `/documents#c-<category>`.
- Home passes the `pages` check with no known accessibility findings.

## [2.12.18] - 2026-12-06

### Changed

- Elections now follows the redesign (#726). A band opens the page with a note on what the record
  shows, and each election is a card, linkable at `#e-<id>`, with a Certified or Closed badge and
  its date, seats and kind of ballot on one line. Each candidate shows their votes as a bar beside
  an Elected or Withdrawn badge, and their statement opens from "Read statement", with or without
  JavaScript. Turnout shows lots that voted and vote weight cast as bars.
- A homeowner's paper-ballot line on Elections now names the lot by its plat number and address
  ("Lot 12 · …"), and a missing ballot points to the Contact page.
- Vote now follows the redesign: a "Member voting" band, one card for each open election or member
  motion, and one ballot for each lot, headed by its plat number and address and whether it is cast
  yet. The whole row of each choice is the button, the review step reads "This is final" with a
  "Change choices" button, and each Review button names its lot to a screen reader. A cast
  election ballot says results appear on Elections after voting closes. Who can vote, what a ballot
  records and what the page reveals are unchanged.
- Vote's empty states each offer one next step: sign in, verify your property, or see past
  elections when nothing is open. Vote passes the `pages` check with no known accessibility
  findings.

## [2.12.17] - 2026-12-06

### Changed

- The member pages, Lot records, Account, Dues, Proxies and Tenants, now share the redesign's member
  dashboard layout (#725). A signed-in homeowner gets a "Your account" sidebar beside the page,
  listing each of those pages they can open and marking the one they are on. On a phone, the
  sidebar becomes a row of buttons above the page.
- Tables on these pages become stacked rows on a phone, each row headed by what it is about (the
  description, the tenant or the Lot), with its values labelled beneath and its buttons last.
- Lot records shows each Lot's dues balance as a large figure, amber while something is owed, with
  the Pay online form, the account history, online payments and compliance records in cards below.
  An owner of several Lots gets links at the top to each Lot's section. What the page shows, and to
  whom, is unchanged.
- Dues shows the annual assessment as a large figure, with the ways to pay listed in a card below.
- Account lists the sign-in methods in a table, and now shows them without JavaScript; an error
  from connecting Google is still shown above them.
- Each Revoke button on Proxies now names the proxy's occasion as well as its Lot, so two proxies
  on one Lot can be told apart by a screen reader. The renew button on Tenants is named for the
  tenancy it renews.
- Lot records, Account and Tenants pass the `pages` check with no known accessibility findings: the
  buttons on Tenants are full size, and the links in their text are underlined.

## [2.12.16] - 2026-12-05

### Changed

- A meeting's page and a payment's page now share the redesign's detail layout (#724): a band with
  links back to the list, the title and a lead, the record in the main column, and a Details card
  beside it on a wide screen, below it on a phone.
- A meeting's record is in three sections, Summary, Documents and Motions. Without JavaScript they
  stack under links that jump to each; with it they are tabs, moved between with the arrow keys.
  Documents links the minutes, each motion carries an outcome badge, and a section with nothing in
  it says so. The band says the minutes are approved, and the Details card lists the date, time,
  place, type of meeting, minutes and attendance. Tallies, roll calls and the attendance line read
  as before.
- A payment's page is titled "Your payment", with the Lot's address as its lead. Its Details card
  lists the amount, the date it started and its reference, and the receipt opens with a status
  badge coloured by the payment's state. Who can open the page, what it reads and its caching are
  unchanged.
- The header band on the long-text, list and detail pages is now one shared component, styled as
  before.
- The payment page passes the `pages` check with no known accessibility findings: "Back to your lot
  records" is now a full-size button.

## [2.12.15] - 2026-12-05

### Security

- **Closed the open Dependabot alert** (high) in `ws`, which could be made to exhaust memory by a
  flood of automatic pong responses before 8.23.0. `ws` is not in the deployed Worker: Cloudflare's
  local tooling pinned it, through `miniflare` and `@cloudflare/vite-plugin`, for the dev server
  and the Workers test pool. `wrangler` 4.171.0, `@cloudflare/vitest-plugin` 1.10.3 and
  `@cloudflare/vite-plugin` 1.72.1 bring `ws` 8.23.1, and with them `miniflare` 5.20261201.0-beta
  and `workerd` 1.20261201.1; the regenerated Worker types differ only in that `workerd` version.
  `npm audit` now finds no vulnerabilities. No change to the site itself.

## [2.12.14] - 2026-12-05

### Changed

- The README's cost note now says the optional AI document assistant costs money in two parts:
  Anthropic generation, and Cloudflare AI Search retrieval, which bills from 2026-12-01 past the
  account's 1,000 included semantic queries a month. It estimates how many searches a question and
  a report make, and the AI Document Assistant section of `SETUP.md` links to it. No change to the
  site itself.

## [2.12.13] - 2026-12-05

### Changed

- `SECURITY.md` no longer says `npm run lint:fixtures` checks the whole tracked tree. It now names
  the two paths the lint skips, `package-lock.json` and the exported design canvas in `design/`,
  which is checked by hand on each re-export, and says the lint catches emails and phone numbers,
  not names. The Doc map now updates `SECURITY.md` when the lint's scope changes. No change to the
  site itself.

## [2.12.12] - 2026-12-05

### Changed

- `docs/agents/verification.md` records two traps in writing page tests. In a page rendered through
  the Astro Container API, the header's menus are popovers too, so a test finds the page's own
  popover by its class. And a test never builds a regular expression from a value: CodeQL flags it
  as incomplete escaping and fails the PR, as it did on #780. No change to the site itself.

## [2.12.11] - 2026-12-05

### Changed

- Announcements, resolutions and meetings now share the redesign's list layout (#723): a band with
  a link home, the title and a lead, then a line counting what the list holds and the list in one
  card. A meeting row opens its page; announcements and resolutions read in full.
- Each announcement and each resolution has its own link: `/announcements#a-<id>` and
  `/resolutions#r-<number>` land on it and mark it. A resolution that is superseded or repealed is
  found at `/resolutions?status=all#r-<number>`.
- On resolutions, "In force" and "All, with superseded and repealed" are filters beside the list,
  the current one marked. On a phone they move into a Filters sheet that opens from a button and
  works without JavaScript.
- Announcements and resolutions that only homeowners or the board can read are marked
  "Homeowners" or "Board".
- The meetings and resolutions pages are titled "Meetings" and "Resolutions", without "Residents
  Association", with new leads: "Meetings the board has recorded, newest first." and "Decisions
  the board has adopted, in force by default."
- All three pages pass the `pages` check with no known accessibility findings; the resolutions
  filters, which were too small to tap, are now full-size targets.

## [2.12.10] - 2026-12-04

### Changed

- `docs/agents/verification.md` records how a React island looks in a page rendered through the
  Astro Container API: its props are not in the HTML, its default children are static HTML React
  never re-renders, and a named slot it does not render on the server appears as a
  `<template data-astro-template>`, which is where the verify page's tests read its success step.
  No change to the site itself.

## [2.12.9] - 2026-12-04

### Changed

- Sign in, create account, reset password, verify property, the tenant invitation and contact now
  share the redesign's form layout (#722): one card holding the form, with a warm panel beside it
  on a wide screen and one column on a phone, the card first. Sign in and create account have a
  switch between the two at the top of the card, and create account and verify property show
  where you are in four steps: Account, Your lot, Code and Done.
- "Welcome back" says what signing in opens, and "You're all set" what verifying opened: homeowner
  documents always, and your lot's records, proxies and online ballots only where those pages
  exist. After verifying, the button goes to your lot records where they are shown, otherwise to
  the document library. The panel's renter line, pointing a renter at the owner, shows only where
  the tenants page exists.
- The code step adds that codes expire after 10 minutes, and still never says where a code went.
  The verify form's address field is now "Street address", and the Google button reads "Continue
  with Google" on both sign in and create account.
- The forms are now in the page as it first loads, so they show before the page's scripts run.
  Sending one still needs JavaScript: without it, a notice above the form says so, and a submit
  stays on the page, keeping a reset link's token or an invitation and putting nothing typed into
  the address bar.
- All six pages now pass the `pages` check with no known accessibility findings. The check scans
  the reset page with a reset link's token and the tenant invitation with a live invitation, as a
  visitor and signed in, rather than their broken-link notices.

## [2.12.8] - 2026-12-04

### Changed

- `docs/agents/merging.md` records the Workers Builds upload failure "The Worker name could not be
  validated against what is expected by the build system" and what cleared it: a new Workers
  Builds API token, then a retried build. No change to the site itself.

## [2.12.7] - 2026-12-04

### Changed

- chore(deps): bump the `npm-minor-and-patch` group across 1 directory with 3 updates (#773)

## [2.12.6] - 2026-12-04

### Changed

- chore(deps-dev): bump `oxlint` from `1.95.0` to `1.96.0` in the oxlint group (#769)

## [2.12.5] - 2026-12-04

### Changed

- At dusk, the band at the top of the privacy policy, the About page and the "Page not found" page
  is the deep green the design draws, a step above the page, instead of the lighter raised surface
  (#768). By day it is unchanged. The colour is a new design token, `--color-ground`, for the band
  every page template opens with; its text, links, focus ring and borders keep AA contrast on it
  by day and at dusk.

## [2.12.4] - 2026-12-04

### Changed

- The privacy policy, the About page and the "Page not found" page take the redesign's long-text
  layout (#721): a band at the top with a breadcrumb back home, the page title and a short
  summary, then the text set for reading. The privacy policy lists its sections under "On this
  page" beside the text on a wide screen, each linking to its section; on a phone the page is one
  column, the list first. The policy's wording is unchanged; its heading now reads "Privacy
  policy", and a one-line summary sits above the effective date. Its links are underlined, and
  the "Page not found" page's way home is a full-size button. All three pages now pass the `pages`
  check with no known accessibility findings.

## [2.12.3] - 2026-12-03

### Changed

- `astro.config.mjs` now pins `astro dev` and `astro preview` to port 4321, the only localhost
  origin sign-in trusts. Astro still moves to the next port when 4321 is taken, and sign-in is
  refused there, so free 4321 instead. The hand-run `wrangler dev --test-scheduled` rehearsal in
  `SETUP.md` moves from port 8788 to 42000, because 8788 collides with another local project.
  `docs/agents/workstation.md` gains a Ports section listing this repository's local ports. No
  change to the site itself.

## [2.12.2] - 2026-12-03

### Changed

- `docs/agents/verification.md` now records three traps in the local `pages` run: a `-g` filter
  with a space in it splits and matches no tests (#762), so filter on one word; a probe spec under
  `test/pages/` is skipped unless its name ends `<pass>.spec.ts`; and every run, filtered or not,
  deletes and rebuilds `.wrangler/pages/`, screenshots included, so copy out any you still need
  first. It also names the open-menu screenshots the header menus check saves. No change to the
  site itself.

## [2.12.1] - 2026-12-03

### Changed

- `docs/agents/merging.md` now records that `gh pr checks --watch`, run straight after a push,
  finds no checks on the new head, exits at once and watches nothing; wait for the new head's runs
  and watch those instead. `docs/agents/module-map.md` and `docs/agents/roster-and-access.md` name
  the day and dusk route among the write freeze's callers, and the module map counts the freeze's
  three exempt paths correctly. No change to the site itself.

## [2.12.0] - 2026-12-03

### Added

- Visitors can choose day or dusk with the sun and moon button in the header, beside the account
  links at every width, phone included. It works without JavaScript; with it the page switches at
  once, with no reload, and keyboard focus moves to the button that switches back. The choice is
  remembered on this device for a year. While a choice is saved, the footer offers "Use device
  setting", which goes back to following the device. With no choice saved, the site follows the
  device's light or dark setting, as before.
- `POST /api/preferences/color-scheme` saves or clears the choice for anonymous callers. It answers
  `503` while the site is frozen, `403` to another origin, `415` to anything but a form body, and
  `400` to a value other than `light`, `dark` or `system`. Without JavaScript it sends the browser
  back to the page it came from, never to another site. The choice is one cookie and nothing else;
  no account or database row holds it.

### Changed

- Pages open in the chosen scheme from their first paint, with no flash of the other one. The
  browser toolbar colour on phones matches the header in day and in dusk.
- The verification challenge on Verify Your Property matches the scheme on screen.
- Pages always print in day.
- The privacy page names the new cookie: "A third remembers whether you chose day or dusk, for up
  to a year, and holds nothing else."

## [2.11.106] - 2026-12-03

### Changed

- Every page has the redesign's header and footer, spanning the window. The header's Governance
  menu lists Meetings, Resolutions and Elections, each with a line on what it holds. A signed-in
  caller's links (Admin, Proxies, Vote and the rest, then Account and Sign out) sit in a "My
  account" menu. Below 1120 px the header collapses to the logo and a menu button that opens a
  panel with every page and the account links. All three menus open and close without JavaScript:
  Esc or a click outside closes them.
- Official mode adds Dues to the header, the phone menu and the footer.
- The footer has Neighborhood, Governance and This site columns. Resident mode keeps the short
  disclaimer and adds "Kept by a neighbor, for neighbors."; official mode shows "The official
  website of Valleys at Ashebrook Homeowners Association, Inc., Raleigh, North Carolina." in its
  place, and the home page's official description uses the same name. The © line reads the site's
  name and "Raleigh, North Carolina".
- The visitor's sign-up link reads "Create account" instead of "Register", in the header and the
  phone menu.
- The header's links, the logo and the footer's links are at least 44 px tall. The footer's links
  stand in columns rather than in running text, so they are underlined on hover only.

### Removed

- The footer's link to the site's own domain.

## [2.11.105] - 2026-12-03

### Changed

- Buttons and form controls take the redesign's shape on every page, admin included: buttons are
  48 px pills, with 44 px row actions; text inputs and selects are 52 px with rounded corners, and
  text areas open at 120 px. Admin forms are taller until the admin slice (#743) reshapes them.
- Error, success and setup messages on public and member pages are one alert style with an icon of
  its own for each kind, so colour is never the only cue. Only a failure interrupts a screen
  reader; the rest are announced politely.
- The Pinned, Winner, Withdrawn, Repealed and Superseded labels are status badges: the word beside
  a coloured dot.
- The redesign's shared parts live in one place for the slices that follow: the component classes
  in `src/styles/components.css` (buttons, filter chips, fields, check and switch, the file
  picker, the data table) and the React wrappers in `src/components/ui/` (tier and status badges,
  alert, empty state, dialog, and tabs that work as an in-page list of sections without
  JavaScript).

## [2.11.104] - 2026-12-03

### Changed

- Every page takes the redesign's colours and type: Bricolage Grotesque for headings, Instrument
  Sans for text and JetBrains Mono for figures, on the green, amber and warm-paper palette. No page
  was rebuilt; the slices that follow reshape them one at a time.
- The site follows the device's light or dark setting. A dark device now gets the dusk colours,
  and every page passes the AA contrast scan in both. Reduced motion turns the site's transitions
  off. The control to choose a side comes with #720.
- The keyboard focus ring is a darker amber by day, and input borders are darker in both schemes,
  so both reach 3:1 against what they sit on. Footer links are underlined.
- The colours live in one token file, `src/styles/tokens.css`, each written once as a day and dusk
  pair; the old stylesheet is now `src/styles/legacy.css`, the lowest cascade layer, until the
  redesign retires it.

### Removed

- Pages no longer load fonts from Google Fonts: the fonts are served from the site, so Google no
  longer receives a visitor's IP address, and `/privacy` (effective 3 December 2026) says so. The
  Content-Security-Policy no longer allows Google's font hosts.

## [2.11.103] - 2026-12-02

### Changed

- The `pages` check is now required on every pull request to `main`, beside `build` and the
  changelog check, and `docs/agents/merging.md` lists it. A branch opened before the check existed
  waits on it until `main` is merged in. No change to the site itself.

## [2.11.102] - 2026-12-02

### Added

- A `pages` CI job, also run locally as `npm run test:pages`, holds every page to the redesign's
  quality bar before any page changes. It runs the built Worker under local `wrangler dev` on a
  freshly seeded local database, with no remote bindings, and scans each page, in default settings
  and again with the official-mode and live-voting flags on, for:
  - WCAG 2.2 AA problems that axe finds, in day and in dusk;
  - touch targets under 44 px;
  - animation still running under reduced motion;
  - sideways scrolling at 320 px wide;
  - main content missing with JavaScript turned off.

  Today's 83 findings are recorded in a known-violations list that may only shrink, and any new
  finding fails the job. Screenshots of the pages a change touches, at desktop and phone widths in
  day and dusk, are kept for 90 days for review. Nothing on the site itself changes.

## [2.11.101] - 2026-12-02

### Changed

- The design reference in `design/` is re-exported from the redesign canvas with the decisions made
  since the last export: the documents library without locked rows, the admin overview's tiles,
  announcement drafts and scheduling, and the approved wording. It adds six artboards: Tenancy
  Requests, Roster and Document Assistant in board admin, and phone views of the documents library,
  lot records and the admin shell. Nothing in `design/` is built or served, so the site itself does
  not change.

## [2.11.100] - 2026-12-02

### Changed

- `docs/agents/merging.md` now records a `CodeQL` rollup check that stays `queued` after every
  `Analyze (…)` job passed and the analyses registered with no alerts: `land` waits on it as
  pending and the PR shows `UNSTABLE`. On #712 it sat queued for over an hour, and one empty commit
  cleared it. No change to the site itself.

## [2.11.99] - 2026-12-02

### Changed

- `docs/agents/merging.md` now sets the shared `land` skill's `Deploys` setting to the
  `Workers Builds: valleys-at-ashebrook-hoa` check, so landing a PR waits for the Cloudflare Workers
  Builds deploy of the merge commit and reports its outcome, read-only. Before, `land` took the
  default `none` and did not watch the deploy. No change to the site itself.

## [2.11.98] - 2026-12-02

### Changed

- chore(deps): bump the `npm-minor-and-patch` group with 6 updates (#710)

## [2.11.97] - 2026-12-02

### Changed

- `docs/agents/verification.md` now says that a passing test prints no console output: Vitest 5's
  default reporter shows logs only from failing tests (`silent: 'passed-only'`), so a missing log
  line from a green test is not evidence its code path didn't run, and `--silent=false` shows it.
  This replaces the claim that `console.log` never shows in the Workers pool. Found while
  diagnosing #659. No change to the site itself.

## [2.11.96] - 2026-12-02

### Fixed

- **The Workers test suite passes again on a machine whose `.dev.vars` holds a Stripe sandbox
  (#659).** Two tests that run the daily scheduled jobs failed there with
  `scheduled job failed: payments-reconcile`, because payment reconciliation read the keys
  `.dev.vars` supplies and tried to reach the provider. Both files now clear those keys before each
  test, as the #560 fix did, and start with sandbox keys set so CI, which has no `.dev.vars`,
  catches a test that forgets. The contract-migration test, which also runs the scheduled jobs, now
  clears them too instead of relying on its seeded write freeze to skip reconciliation. No change to
  the site itself.

## [2.11.95] - 2026-12-01

### Changed

- chore(deps-dev): bump `oxlint-tsgolint` from `7.0.2008` to `7.0.2009` in the oxlint group (#690)

## [2.11.94] - 2026-12-01

### Changed

- chore(deps-dev): bump the `npm-minor-and-patch` group with 3 updates (#697)

## [2.11.93] - 2026-12-01

### Changed

- The glossary in `CONTEXT.md` records three decisions from the redesign. Public-facing copy says
  "homeowner" for the audience and its content tier and "lot" for one property, while the domain
  terms stay in admin screens and docs. The **Association Google Account** is the residents'
  account while the site is resident-run and the association's own account once the Board adopts
  the site, and it holds the Association Calendar. The **Association Calendar** is posted to by the
  people the Board names, from their own Google accounts, and holds nothing a visitor may not know.
  The site itself does not change.

## [2.11.92] - 2026-12-01

### Changed

- The glossary's **Document Date** in `CONTEXT.md` now says a date is as exact as the document
  allows: a day, a month (a bank statement) or only a year (a tax return). It is still planned, not
  built, and the site itself does not change.

## [2.11.91] - 2026-12-01

### Changed

- The README's tech-stack table and cost note now say the site runs on Cloudflare's Workers Paid
  plan at $5 a month, which also covers D1 and KV, instead of claiming free tiers with no recurring
  cost.

## [2.11.90] - 2026-12-01

### Changed

- The glossary in `CONTEXT.md` gains announcement drafts for the redesign:
  - An **Announcement** is a Draft until it has a Publish Day, Scheduled while that day is still to
    come, and Published from that day on. Only a Published Announcement is read outside the admin
    panel, even by a board admin.
  - **Publish Day:** the day an Announcement goes up for its tier to read, either the day a board
    admin publishes it or a later day they schedule it for. It is the date the Announcement shows
    and is ordered by.
- Drafts and scheduling are planned, not built, and the site itself does not change.

## [2.11.89] - 2026-12-01

### Changed

- chore(deps): bump the `npm-minor-and-patch` group with 11 updates (#691)

## [2.11.88] - 2026-11-30

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#687)

## [2.11.87] - 2026-11-30

### Changed

- The glossary in `CONTEXT.md` gains two Documents terms for the redesign:
  - **Document Description:** an optional plain-text note a board admin writes about a document.
  - **Document Date:** the optional date a document itself carries, such as the meeting day on
    minutes, as distinct from the day it was added to the library.
- The glossary's **Library Filter** now narrows by words or category only, never by tier, since
  the library lists only what the reader may open. Both new fields are planned, not built, and the
  site itself does not change.

## [2.11.86] - 2026-11-30

### Changed

- The glossary in `CONTEXT.md` gains a Meetings section for the redesign:
  - **Meeting:** Upcoming through its date, then Held until its minutes are approved.
  - **Meeting Notice:** when and where, the kind of meeting, the agenda and attachments other than
    the minutes.
  - **Meeting Record:** the summary, motions, attendance and minutes file, visible only after
    approval.
  - **Meeting Attachment:** a library document in a fixed role that keeps its own tier.
- New ADR 0031 amends ADR 0014: a meeting's notice is to show at its tier before its minutes are
  approved, while its record still waits for approval. The behaviour is planned, not built, and
  the site itself does not change.

## [2.11.85] - 2026-11-30

### Changed

- The glossary in `CONTEXT.md` gains an FAQ Entry term for the redesign: a question and short
  public answer a board admin publishes on the home page, shown only while the site's settings make
  its answer true. Every visitor sees the same entries, a version of an answer for each setting is
  its own entry, and it is neither a document nor covered by Site Search. FAQ Entries are planned,
  not built, and the site itself does not change.

## [2.11.84] - 2026-11-30

### Changed

- The glossary in `CONTEXT.md` gains an Announcements section with two terms for the redesign: an
  Announcement (a dated notice a board admin posts for one tier to read, optionally pinned) and an
  Announcement Category (the one subject it is filed under: Meetings, Forms, Community or General).
  A category names what an announcement is about, never who may read it, which stays its tier.
  Announcement Categories are planned, not built, and the site itself does not change.

## [2.11.83] - 2026-11-29

### Changed

- The glossary in `CONTEXT.md` gains three calendar terms for the redesign: the Association
  Calendar (the association's public Google Calendar), the Community Calendar (what the site will
  show: that calendar merged with the site's own scheduled meetings and elections, each limited to
  the tiers that may see it) and a Calendar Entry (one item on it, named so it is not confused with
  the glossary's existing change-record "Events"). Site Search's definition now includes Calendar
  Entry titles. The Community Calendar is planned, not built, and the site itself does not change.

## [2.11.82] - 2026-11-29

### Changed

- The glossary in `CONTEXT.md` gains a "Finding things" section that keeps three kinds of
  "search" apart: Site Search (the redesign's planned keyword search across the site's records,
  limited to what the searcher's tier may read), the Library Filter (the redesign's planned
  narrowing of the public document list) and the Assistant (the board's AI helper in admin). Both
  planned features are marked as not built yet, and the site itself does not change.

## [2.11.81] - 2026-11-29

### Changed

- The design reference in `design/` is now the planned redesign ("City of Oaks through the
  seasons"), exported from its Claude Design canvas: one `.dc.html` per artboard, the canvas index
  `canvas.json`, and a `design/README.md` on reading and re-exporting it. It replaces the original
  mockup, which remains in git history. Nothing in `design/` is built or served, so the site itself
  does not change. Prettier now skips `design/` so a re-export stays byte-identical to the canvas.

## [2.11.80] - 2026-11-28

### Added

- Saving the site to an iPhone or Android home screen shows the diamond mark instead of a
  screenshot or a blank tile, through a 180px `apple-touch-icon.png` and a web manifest with 192px
  and 512px icons. The manifest names the site "The Valleys at Ashebrook", which holds in both
  resident and official mode. Browsers that ask for `/favicon.ico` get a 16, 32 and 48px icon.

### Changed

- The browser tab icon is the site's navy diamond mark, the one beside the name in the header,
  instead of the green house left from the first scaffold. In a dark browser theme it gains a light
  outline so it stays visible on a dark tab bar.

## [2.11.79] - 2026-11-28

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#657)

## [2.11.78] - 2026-11-28

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#652)

## [2.11.77] - 2026-11-28

### Changed

- The agent docs say what `.oxlintrc.jsonc`'s override for byte-for-byte copies covers (#642). The
  shared scripts and the scripts inside installed skills keep their exemption from `eslint/no-shadow`
  and four other rules, since a fix belongs in `jwh3times/skills`, and `agent-skills.md` now says so
  and lists `scripts/guard.mjs` among the shared scripts. `AGENTS.md` says a rule can be turned off
  for several files through `overrides`, not just one. No site behavior changes.

## [2.11.76] - 2026-11-28

### Fixed

- Three statements in `docs/agents/` match their sources again (#639). `dependabot.md` gives
  `@cloudflare/vite-plugin`'s current `wrangler` peer range, `^4.164.0`. `merging.md` names a Worker
  types regenerate commit for the workerd version read from the regenerated file's header, as the
  Playbook does, instead of the wrangler version in the local `node_modules`. `ci-and-release.md`'s
  pipeline diagram includes the `check-skills` and `check-docs` steps. No site behavior changes.

## [2.11.75] - 2026-11-28

### Added

- `docs/agents/merging.md` now warns never to write the skip marker in a commit message or a PR
  title, since GitHub and Workers Builds skip every check for a head commit whose message contains
  it, and a PR title carrying it would leave the merge untagged (#615). Its "When a check
  misbehaves" list gains the case where `build` and the Changelog check never start on a PR, with
  the remedy #612 used: an empty commit with a clean message, never a force-push.
  `docs/agents/ci-and-release.md` points there. No site behavior changes.

## [2.11.74] - 2026-11-28

### Fixed

- `docs/agents/merging.md` now gives `gh pr merge <n> --merge`, the same command `land` runs,
  without `--delete-branch` (#637). GitHub already deletes the remote branch on merge, and `gh`'s
  local deletion also removed the directory of a linked worktree that had the PR branch checked out,
  ignored files included. `end-session` still cleans up merged local branches and worktrees after
  asking. No site behavior changes.

## [2.11.73] - 2026-11-28

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#648)

## [2.11.72] - 2026-11-27

### Changed

- `docs/agents/merging.md` and `docs/agents/dependabot.md` now say an oxlint minor can stop honoring
  the suppression comments code relied on, as 1.95.0 did for two admin effects (#649). The fix is the
  same as for a new `correctness` rule: rewrite the code on the Dependabot branch, never re-suppress
  it or disable the rule. `AGENTS.md` now names the shared admin hook `useAdminResource` among the
  users of the documented mount-fetch shape. No site behavior changes.

## [2.11.71] - 2026-11-27

### Changed

- chore(deps-dev): bump `oxlint` from `1.94.0` to `1.95.0` in the oxlint group across 1 directory (#649)

## [2.11.70] - 2026-11-27

### Changed

- chore(deps): bump the `npm-minor-and-patch` group across 1 directory with 4 updates (#650)

## [2.11.69] - 2026-11-26

### Changed

- chore(deps-dev): bump `oxlint-tsgolint` from `7.0.2007` to `7.0.2008` in the oxlint group (#644)

## [2.11.68] - 2026-11-26

### Changed

- chore(deps-dev): bump `@testing-library/jest-dom` from `7.0.1` to `8.0.0` in the testing-library group (#643)

## [2.11.67] - 2026-11-25

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#646)

## [2.11.66] - 2026-11-25

### Fixed

- **Three docs now match the repository (#606).**
  - The code reviewer agent reads `docs/agents/verification.md` whenever a diff adds or changes a
    test, so it checks that a new test can fail on the old code.
  - The setup guide's online payments section no longer says payments are still being built. The
    Stripe rail shipped in v2.11.7–v2.11.9, and none of it is live in production yet.
  - The agent-skills guide no longer says a worktree has no `node_modules` at all: a new worktree
    has none until `npm ci` installs it, as the workstation bootstrap guide runs.

## [2.11.65] - 2026-11-25

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#641)

## [2.11.64] - 2026-11-24

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#640)

## [2.11.63] - 2026-11-24

### Changed

- chore(deps): bump the `npm-minor-and-patch` group across 1 directory with 13 updates (#638)

## [2.11.62] - 2026-11-24

### Changed

- chore: bump `actions/create-github-app-token` from `3.3.0` to `3.4.0` in the actions-minor-and-patch group across 1 directory (#626)

## [2.11.61] - 2026-11-24

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#636)

## [2.11.60] - 2026-11-23

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#635)

## [2.11.59] - 2026-11-23

### Changed

- docs: add the test-proof settings and the Due board field (#634)

## [2.11.58] - 2026-11-23

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#633)

## [2.11.57] - 2026-11-23

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#632)

## [2.11.56] - 2026-11-23

### Changed

- The `code-reviewer` agent definition now sets `model: inherit`, so it runs on the model of the
  session that launched it. The Codex mirror is unchanged, because the generator drops `model:`.
  No site behavior changes.

## [2.11.55] - 2026-11-23

### Changed

- `docs/agents/guard.md` holds this repository's own rules for the shared PreToolUse guard,
  `scripts/guard.mjs`, on top of the ones it applies everywhere: it denies the abandoned Drizzle
  snapshot generator (`npm run db:generate`, `drizzle-kit generate`) and `npx skills update`, and
  protects `private/`, the local secret and binding files, `.wrangler/` and `node_modules/`.
  Production commands stay with the confirmation hook. The Doc map in `docs/agents/docs.md` names
  the file and when it changes. No site behavior changes.
- `.oxlintrc.jsonc` no longer turns `promise/always-return` off for the shared scripts: the
  canonical copies from `jwh3times/skills` pass it now.

## [2.11.54] - 2026-11-23

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#629)

## [2.11.53] - 2026-11-23

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#628)

## [2.11.52] - 2026-11-22

### Changed

- Take the latest shared skills and scripts from `jwh3times/skills` (#625)

## [2.11.51] - 2026-11-22

### Changed

- `THIRD_PARTY_NOTICES.md` no longer lists the `jwh3times/skills` skills by hand. The list had gone
  stale, missing `land` and `dependabot`, so it now points to the `shared-skills` block in
  `AGENTS.md`. The attribution and license notices are unchanged. No site behavior changes.

## [2.11.50] - 2026-11-22

### Changed

- The Doc map in `docs/agents/docs.md` no longer lists the `jwh3times/skills` skills by hand. The
  list had gone stale, missing `land` and `dependabot`, so the entry now points to the
  `shared-skills` block in `AGENTS.md`, which the install keeps current. No site behavior changes.

## [2.11.49] - 2026-11-22

### Added

- `docs/agents/dependabot.md` holds what the shared `dependabot` skill reads to review this
  repository's Dependabot PRs, in the session and in the scheduled review: the label its verdicts
  carry, the minor bumps reviewed in full (`oxlint` and `vitest`), the install CI runs, where the
  dependencies are used, the hard peers a major has to satisfy (`@astrojs/cloudflare`,
  `better-auth-cloudflare`, `@cloudflare/vitest-plugin`), and the gates and known fixes for each
  kind of bump, among them `npm run types:worker` for Worker types drift. The Doc map lists it. No
  site behavior changes.

## [2.11.48] - 2026-11-22

### Changed

- Take the latest shared skills and scripts from jwh3times/skills (#621)

## [2.11.47] - 2026-11-21

### Changed

- Take the latest shared skills and scripts from jwh3times/skills (#620)

## [2.11.46] - 2026-11-21

### Changed

- Take the latest shared skills and scripts from jwh3times/skills (#619)

## [2.11.45] - 2026-11-21

### Changed

- Take the latest shared skills and scripts from jwh3times/skills (#618)

## [2.11.44] - 2026-11-21

### Changed

- Take the latest shared skills and scripts from jwh3times/skills (#617)

## [2.11.43] - 2026-11-21

### Changed

- Take the latest shared skills and scripts from jwh3times/skills (#616)

## [2.11.42] - 2026-11-21

### Changed

- chore(deps-dev): bump oxlint from 1.93.0 to 1.94.0 in the oxlint group (#613)

## [2.11.41] - 2026-11-20

### Changed

- Release docs: Cloudflare Workers Builds skips the Version workflow's `[skip ci]` stamp commit,
  as the first stamped release (v2.11.40) showed, so a stamp commit deploys nothing. ADR 0030,
  `docs/agents/ci-and-release.md`, `docs/agents/merging.md` and the `version.yml` header had said
  Workers Builds might rebuild it. The release docs and `SECURITY.md` now say that CodeQL's
  default setup still analyzes the stamp commit, and no longer say `build` runs on every push to
  `main`. No site behavior changes.

## [2.11.40] - 2026-11-20

### Changed

- **The changelog moves from `per-merge` to `stamp-on-tag`** (ADR 0030). A branch no longer
  predicts the version its merge will mint: `/ship` writes its entries to its own
  `changelog.d/<branch-slug>.md` fragment and never edits `CHANGELOG.md`. After each merge to
  `main`, the Version workflow runs the new `scripts/stamp-changelog.mjs`, which turns every
  untagged merge's fragments (or, with none, its PR title) into a dated section with its footer
  link, pushes one `chore(release): v<x.y.z> [skip ci]` commit through the release GitHub App the
  `main` ruleset lets bypass it, tags each merge commit, and creates its GitHub Release from that
  section. Open PRs now merge in any order without renumbering, and Dependabot merges get a
  section without a backfill. No site behavior changes.
- **The required `Verify changelog names the target version` check keeps its name** but now
  verifies the branch's fragments, and fails a branch that edits a released section, adds a
  `## [Unreleased]` entry or changes a fragment already on `main`. Dependabot PRs pass it without
  the old author exemption.
- The shared skills are reinstalled from `jwh3times/skills` with `stamp-on-tag` support, and the
  canonical scripts the repository carries are refreshed.

## [2.11.39] - 2026-11-18

### Changed

- Claude Code asks permission less often in this repository. The project `.claude/settings.json`
  now allows, without a prompt, the read-only commands agents run most here: reading the project
  board (`gh project item-list`, `field-list`, `view`), `gh label list` and `gh run watch`, the
  exact `git fetch -q` forms the shared skills use, status and fetch in the private companion, the
  repository's read-only check scripts (`check-changelog`, `next-version`, `check-skills`,
  `check-docs`), the `npm run -s` forms of checks already allowed, and the read-only
  Context7, Cloudflare docs and browser-tab MCP tools. No added rule allows an interpreter, a
  package runner or a `git fetch` wildcard, any of which would let an agent run arbitrary code;
  the production-confirmation hook still runs on every call.

## [2.11.38] - 2026-11-18

### Changed

- Lessons that lived only in one workstation's agent memory now live in the repository, where Codex
  and the other machine read them too. Three new guides join `AGENTS.md`'s "Where to look next"
  table: `docs/agents/merging.md` (waiting on a PR's current head, merge order with changelog and
  Dependabot PRs, finding the Version run by commit, the changelog footer, and CodeQL runs that
  fail or never start), `docs/agents/verification.md` (proving a new test fails on the old code,
  and the ways production differs from local runs) and `docs/agents/workstation.md` (Git Bash,
  Wrangler, stray processes, the production-confirmation hook and long paths on Windows). The
  existing guides gain D1 and SQLite migration traps (`migrations.md`), board mechanics
  (`issue-tracker.md`), diagnosing a Dependabot alert that opened no PR (`ci-and-release.md`),
  syncing agents in a worktree (`agent-skills.md`), and a note that the association is
  self-managed (`domain.md`).

## [2.11.37] - 2026-11-16

### Changed

- Recording that someone proved a contact on file is now written once (#600). Confirming a one-time
  code at `/verify-property` and claiming a Tenancy Invitation each wrote their own copy of the same
  three records: the contact-proof Person Verification, the Person Link it creates, and the
  `person_verified` Identity Event. The invitation claim's copy was taken line for line from the
  code confirmation. Both now share one writer. Every record, reason and response is unchanged, and
  each still decides for itself how a refused or colliding attempt is answered. Manual verification
  by the board and the first-administrator bootstrap keep their own, because they differ.

## [2.11.36] - 2026-11-16

### Changed

- Dependency updates (Dependabot, #598): `@astrojs/react` 7.1.7 → 7.1.8, `astro` 7.4.10 → 7.4.11,
  `better-auth`, `@better-auth/core` and `@better-auth/drizzle-adapter` 1.7.20 → 1.7.22,
  `@cloudflare/vitest-plugin` 1.7.0 → 1.8.1, `@cloudflare/workers-types` 5.20261110.1 →
  5.20261113.1, `@napi-rs/canvas` 1.1.0 → 1.1.1, `@testing-library/user-event` 14.6.9 → 14.6.10,
  `jsdom` 31.0.0 → 31.0.1, `prettier` 3.9.10 → 3.10.1 and `wrangler` 4.160.0 → 4.161.0.

## [2.11.35] - 2026-11-16

### Changed

- Dependency update (Dependabot, #597): `oxlint-tsgolint` 7.0.2006 → 7.0.2007.

## [2.11.34] - 2026-11-16

### Changed

- Ending a Tenancy early is now written once (#599). An owner ending a Tenancy from `/tenants`,
  the board ending one from the Tenants panel, and the automatic ends when an Ownership ends, is
  voided or transferred, or a Lot is retired each built their own end. The rule for which day it
  ends on, the conditions it ends under, and its `tenancy_ended` Roster Change were therefore
  written in three places, and the two routes' answers had already drifted once (#468). All three
  now share one module. Every response, refusal message and Roster Change is unchanged; the owner
  still sees the same "not found" for a Tenancy outside their Lots, and ending still never waits on
  the tenant-access setting.

## [2.11.33] - 2026-11-15

### Changed

- The docs refresh now checks `SECURITY.md` when a change alters what the site sends a
  third-party provider, or what a member page or API discloses (#595). Its Doc map entry fired only
  on auth, visibility or access-model changes and on confirmation-hook changes. So when #562 added
  the Payment Reference to what the payment provider receives and to the member payments page, the
  two `SECURITY.md` statements it made stale had to be found by hand.

## [2.11.32] - 2026-11-15

### Fixed

- The agent confirmation hook now reads a Bash command the way the shell runs it (#591). It used
  to split a command only at `&&`, `||`, `;` and `|`, and split words only at spaces, so a gated
  command ran with no prompt in any of these forms:
  - on its own line of a multi-line command;
  - against an unspaced `&`, `>` or `(`;
  - with its quotes splitting a word (`npm run de"ploy"`);
  - inside `$(…)` or backticks;
  - handed to `bash -c`, `eval` or a shell reading its input.

  It now finds every command the shell runs. Its operators may be spaced or not. Redirections and
  their targets are dropped. Substitutions are read wherever the shell expands them, and nested
  shell strings are read in turn: `bash`, `sh`, `zsh`, `dash`, `ksh` and `ash -c`, `eval`,
  `cmd //c`, `pwsh -Command`, and a shell fed through a pipe, a heredoc or `/dev/stdin`. Brace
  expansion is read too. An `npm run` whose script name is a variable or a substitution now asks,
  as it already did in PowerShell. Text the shell only passes along no longer prompts: quoted
  arguments, comments, and heredoc bodies that no shell reads, such as a file written with
  `cat > notes.md <<'EOF'`. Text the hook cannot parse is still read as before, so it loses no
  prompt the old reading gave. Which operations are gated, and every reason shown, are unchanged.

## [2.11.31] - 2026-11-15

### Fixed

- The agent confirmation hook now checks a shell command whichever tool runs it (#592). It was
  registered for the Bash tool only, so the same production command run through Claude Code's
  PowerShell tool ran with no prompt. It now runs on every tool call and checks any call that
  carries a command: PowerShell's is read as PowerShell, and every other tool's (Bash, Monitor, a
  future one) as Bash, exactly as before. The PowerShell reading follows separators, backtick
  escapes and line continuations, `$()` subexpressions, script blocks, `iex`, `pwsh`, `cmd /c`,
  `bash -c` and `Start-Process`, program names such as `NPM`, `npm.cmd` or a full path, and the
  `$env:npm_config_*` install-script settings. Comments, quoted strings and here-strings are data
  unless a command runs them. An encoded PowerShell command (`-EncodedCommand`) and an `npm run`
  whose script name is a variable or subexpression always prompt, because the hook cannot read
  them. Which operations are gated is unchanged. A call with no command, such as a file read, passes
  without a prompt; each one now costs about a tenth of a second to check.

## [2.11.30] - 2026-11-14

### Fixed

- The agent confirmation hook now recognizes the production `npm run` scripts (`deploy`,
  `db:migrate:remote`, `secrets:put`, the `--commit`/`--wipe` document imports and
  `roster:backfill --remote --write`) however npm's arguments are arranged (#588). Before this, a
  value flag written with a space on either side of `run` (`npm --prefix . run deploy`,
  `npm run -w x deploy`) or one of npm's other names for `run` (`run-script`, `rum`, `urn`, and the
  abbreviations npm accepts, such as `ur` and `runScript`) ran the script with no prompt. Words after
  npm's `--` are now read as npm reads them, so `npm --prefix . -- run deploy` and
  `npm -- install-scripts approve` prompt too. Which operations are gated is unchanged, and
  `npm run deploy:check` and `npm run lint -- deploy` still run without a prompt.

## [2.11.29] - 2026-11-14

### Changed

- The docs refresh now knows which documents describe the agent confirmation hook. A change to what
  `scripts/require-production-confirmation.ts` prompts for points it at `AGENTS.md` (Deploy),
  `SECURITY.md` ("Confirmation-gated production mutations") and the Worker-types paragraph of
  `docs/agents/ci-and-release.md`. #586 had to find those three by hand.

## [2.11.28] - 2026-11-14

### Changed

- The agent confirmation hook now asks before anything that lets dependency install scripts run,
  rather than before installs (#586). npm 12 blocks every dependency's install scripts until they
  are approved, so a plain install runs no dependency code, yet `npm add`, `npm update` and the
  approval commands went unprompted. It now prompts for `npm install-scripts approve`,
  `npm approve-scripts`, `npm pkg set allowScripts…`, and npm's `allow-scripts` and
  `dangerously-allow-all-scripts` settings as an `npm` or `npx` flag, an `npm config set` key or an
  `npm_config_*` variable. `npm install`, `add`, `update`, `uninstall` and `ci` no longer prompt.
  Every production gate is unchanged. `AGENTS.md` and `SECURITY.md` state the same rule, including
  that an `allowScripts` or `.npmrc` change made with an editor is left to review of the diff.

## [2.11.27] - 2026-11-14

### Removed

- The unused test-coverage setup (#584): the `coverage` block in the jsdom Vitest config (provider
  `v8`, with 55/50/40/55 thresholds) and the `@vitest/coverage-v8` dev dependency. Nothing ran it, and
  a manual `vitest run --coverage` skipped the 64 modules that import `cloudflare:*`, which do not
  resolve under jsdom. Even with that fixed, a jsdom-only figure reads far below the thresholds,
  because the route handlers are tested in the Workers pool, which measures no coverage.

## [2.11.26] - 2026-11-14

### Changed

- Dependency updates (Dependabot, #583): `@anthropic-ai/sdk` 1.7.0 → 1.8.0, `@astrojs/cloudflare`
  14.4.6 → 14.4.7, `@astrojs/react` 7.1.5 → 7.1.7, `astro` 7.4.8 → 7.4.10, `better-auth`,
  `@better-auth/core` and `@better-auth/drizzle-adapter` 1.7.19 → 1.7.20, `@cloudflare/vitest-plugin`
  1.6.1 → 1.7.0 and `wrangler` 4.159.0 → 4.160.0. The committed Worker types were regenerated for
  the newer `workerd` (1.20261110.1).

## [2.11.25] - 2026-11-13

### Changed

- `vitest` and `@vitest/coverage-v8` move from 5.0.5 to 5.1.0 (#535), which ends the 5.0.x hold.
  `@cloudflare/vitest-plugin` 1.6.1 (in 2.11.24) makes `AsyncLocalStorage#disable()` a no-op in the
  Workers test runtime, so Vitest 5.1's module mocker no longer breaks the `vi.mock()` suites.
  Dependabot no longer skips Vitest 5.1 and later.

## [2.11.24] - 2026-11-13

### Changed

- Dependency updates (Dependabot, #581): `@anthropic-ai/sdk` 1.6.0 → 1.7.0, `@astrojs/react`
  7.1.4 → 7.1.5, `astro` 7.4.7 → 7.4.8, `better-auth`, `@better-auth/core` and
  `@better-auth/drizzle-adapter` 1.7.18 → 1.7.19, `@cloudflare/vitest-plugin` 1.6.0 → 1.6.1,
  `@cloudflare/workers-types` 5.20261109.1 → 5.20261110.1, `@testing-library/user-event`
  14.6.8 → 14.6.9 and `wrangler` 4.158.0 → 4.159.0. The committed Worker types were regenerated for
  the newer `workerd` (1.20261109.1).

## [2.11.23] - 2026-11-13

### Changed

- Dependency update (Dependabot, #580): `oxlint` 1.92.0 → 1.93.0.

## [2.11.22] - 2026-11-12

### Changed

- **`/what-next` puts an active handoff first.** When `handoff_map.json` names one for this
  repository, the report leads with it and recommends `/lets-go`, and one whose document has not
  reached this machine is shown as pending. It still changes nothing, and a machine without the
  handoffs config skips the check.

## [2.11.21] - 2026-11-12

### Added

- **`/what-next` reports what to work on next.** A shared skill from `jwh3times/skills`: it reads the
  open issues, open PRs and the board, and ranks the work by the board's manual order, per the new
  `Priority order` setting in `docs/agents/issue-tracker.md`. It names one item and the command that
  takes it, and changes nothing on GitHub. The development flow's routing points at it when nothing
  is chosen yet.

## [2.11.20] - 2026-11-12

### Changed

- Dependency update (Dependabot, #576): `@cloudflare/workers-types` 5.20261108.1 → 5.20261109.1 and
  `@vitejs/plugin-react` 6.2.1 → 6.3.0.

## [2.11.19] - 2026-11-12

### Fixed

- **The Workers test suite no longer fails in the hour before midnight after a clock change
  (#575).** Two suites built Association Days by stepping the clock back in 24-hour blocks. A
  New York day is 25 hours long when the clocks go back, so in the last local hour before midnight,
  two neighbouring days could land on the same date, and a test's "day before" fixture was seeded
  on the day itself. That turned #572's `build` red until it was re-run after midnight. Both suites
  now share one test helper that shifts the calendar date rather than the clock, and new tests pin
  it at the autumn and spring clock changes. The site's own date handling was correct and is
  unchanged.

## [2.11.18] - 2026-11-12

### Changed

- Dependency update (Dependabot, #572): `@cloudflare/workers-types` 5.20261107.1 → 5.20261108.1.

## [2.11.17] - 2026-11-11

### Fixed

- **ADR 0025 now says when a dispute takes the money (#566).** Its event table listed a "lost
  dispute" as a cause of `funds_withdrawn`, but the Stripe sandbox rehearsal showed that the funds
  leave as soon as a dispute opens. Losing it moves no money and sends nothing, so the withdrawal's
  exception simply stays with the board. A dated amendment records this. The online-payment rail
  already behaved this way, so nothing about it changes.
- The `2.11.14` section of this changelog is now dated 2026-11-11, the day its tag was minted,
  rather than 2026-11-10.

## [2.11.16] - 2026-11-11

### Changed

- `AGENTS.md`, which loads into every agent request, is about 2,500 characters shorter. It no
  longer repeats the generated shared-skills block's opening sentence or restates what `ship`,
  `end-session`, `docs-updater`, `handoff` and `lets-go` do, since each skill's own `SKILL.md` says
  so. How the skill and agent trees are generated, and which `scripts/*.mjs` files are shared with
  other repositories, moved word for word to the new `docs/agents/agent-skills.md`. `AGENTS.md`
  keeps the never-edit rules and points there from its "Where to look next" table.

## [2.11.15] - 2026-11-11

### Added

- **Every online payment now has a Payment Reference, the same on the site and on Stripe's receipt
  (#562).** A homeowner who quoted their receipt to the board used to give a number the site never
  showed: Stripe's receipt prints its own receipt number, and the site showed Stripe's long session
  id. Each payment now gets a short reference such as `DE50-1DC2`, taken from its own id. Stripe
  prints it on the checkout page and the receipt, as the item's name and the payment's description,
  and a sandbox payment's receipt showed both. Homeowners see only this reference, on
  `/lot-records` and the payment's return page. The board's Payments panel shows it first, then
  Stripe's reference for looking a payment up in Stripe's dashboard, and names each row's buttons
  by it. Nothing new is stored or sent to Stripe. Whether Stripe emails receipts at all stays the
  association's account setting. Online payments remain off in production until the association
  turns them on.

### Changed

- **The treasurer's ledger export has a Payment Reference column (#562).** The column that held
  Stripe's id is now headed `Provider reference`, and a `Payment Reference` column beside it
  matches each entry to the homeowner's receipt. It is empty for an entry tied to no payment.
  ADR 0025 records the change in a dated amendment, including why Stripe's own receipt number was
  not used.

## [2.11.14] - 2026-11-11

### Changed

- **The domain glossary now defines the Payment Reference** (#562). `CONTEXT.md` gains **Payment
  Reference**: the identifier the site gives an Online Payment, which the homeowner and the board
  both see and the payment provider prints on its receipt, so a homeowner can quote what is in their
  inbox. The association owns it, and it is never the provider's receipt number or session id. The
  term comes first; #562 builds the feature that uses it. `docs/agents/data-model.md` no longer
  calls the provider's id a "payment reference".

## [2.11.13] - 2026-11-10

### Changed

- The installed-skills check (`scripts/check-skills.mjs`) reads the version 2 `skills-lock.json`
  that `skills` CLI 1.8.0 writes, whose hashes no longer depend on line endings, so the shared
  skills install with the current CLI instead of a pinned 1.7.4 (#568). The lock is now version 2;
  no skill's content changed.

## [2.11.12] - 2026-11-10

### Changed

- Dependency update (Dependabot, #564): `@cloudflare/workers-types` 5.20261101.1 → 5.20261107.1.

## [2.11.11] - 2026-11-10

### Changed

- Dependency update (Dependabot, #563): `oxlint` 1.91.0 → 1.92.0.

## [2.11.10] - 2026-11-10

### Fixed

- **The Workers test suite passes again on a machine whose `.dev.vars` holds a Stripe sandbox
  (#560).** Three tests that check what the site shows when no payment provider is configured
  failed there, because they read the payment keys `.dev.vars` supplies. They now clear those keys
  first, as the payment tests already did. Both files also start with sandbox keys set, so CI,
  which has no `.dev.vars`, now catches a test that forgets. No change to the site itself.

## [2.11.9] - 2026-11-10

### Fixed

- **The setup guide's Stripe sandbox steps now match what a sandbox actually does (#547).** The
  end-to-end rehearsal found two places the guide was wrong.
  - **Verifying the test bank account.** The guide said to enter the micro-deposit amounts `32` and
    `45`. The sandbox asked for a descriptor code instead, and sends no email for it. The guide now
    says to post the test code `SM11AA` through Stripe's API. It also covers entering the bank
    details by hand, skipping the offer to save the account with Link, a second failing test
    account, and the test card.
  - **A new optional step rehearses a missed webhook.** It shows how to run the daily
    reconciliation job locally and prove that it recovers a payment the site never heard about.
    Wrangler's old trigger address for the job now answers "not found", so the step uses the
    current one.

## [2.11.8] - 2026-11-10

### Fixed

- **Paying online now reaches Stripe's payment page (#559).** Every attempt had failed with "The
  payment service could not be reached", because the Stripe API version the site uses no longer
  accepts the way it chose payment methods. Found in the sandbox rehearsal (#547) before anyone
  could pay: no payment provider is configured in production. Stripe's page now offers exactly a
  US bank account and a card (Apple Pay included), and no longer adds Link's own button or a
  Klarna pay-later option. Stripe lists the card first; it orders its page itself.

## [2.11.7] - 2026-11-09

### Added

- **The treasurer can export the payment provider's ledger entries as a spreadsheet, from the
  board's Payments tab (#538, #546).** It is for matching the provider's payouts against the
  association's bank statement outside the site.
  - **Choose a first and last day** under "Export for bank reconciliation", then **Export CSV**.
    The file holds every ledger entry the payment provider wrote with an effective day in that
    range, both days included: the day, the lot, the kind (payment or reversal), the amount, the
    payment reference and the entry's id. Entries the board recorded by hand, such as checks, are
    not included. A range with nothing in it gives a file with only the column headings.
  - **Amounts carry the ledger's sign,** so a payment is negative and its reversal positive, and
    they stay numbers a spreadsheet can add up. They are worked out in whole cents, so no rounding
    creeps in.
  - **Opening the file is safe.** A lot address or payment reference that a spreadsheet would run
    as a formula is shown as plain text instead.
  - The export only reads, so it changes nothing, and it is held during a maintenance freeze like
    the board's other actions. No payment provider is configured in production, so the tab still
    offers nothing there.

## [2.11.6] - 2026-11-09

### Changed

- Dependency update (Dependabot, #556): `jsdom` 30.1.3 → 31.0.0, used only by the component tests.

## [2.11.5] - 2026-11-09

### Changed

- Dependency updates (Dependabot, #555): `@anthropic-ai/sdk` 1.4.0 → 1.6.0, `@astrojs/cloudflare`
  14.4.4 → 14.4.6, `@astrojs/react` 7.1.2 → 7.1.4, `astro` 7.4.5 → 7.4.7, `better-auth`,
  `@better-auth/core` and `@better-auth/drizzle-adapter` 1.7.15 → 1.7.18,
  `@cloudflare/vitest-plugin` 1.5.1 → 1.6.0, `@cloudflare/workers-types` 5.20261103.1 →
  5.20261106.1 and `wrangler` 4.157.0 → 4.158.0. The committed Worker types were regenerated for
  the newer `workerd` (1.20261104.1) that the lockfile brought in transitively.

## [2.11.4] - 2026-11-09

### Changed

- Dependency update (Dependabot, #554): `oxlint-tsgolint` 7.0.2005 → 7.0.2006.

## [2.11.3] - 2026-11-09

### Added

- **The board can investigate and resolve online payments, from a new Payments tab beside Dues
  ledger (#538, #545).** It answers "I paid, and the ledger says I didn't".
  - **Each payment's detail** shows everything the payment provider reported about it, the ledger
    entries those reports wrote, and every question it raised for the board with how each was
    closed. A second refund of the same amount shows as its own report, even though it raises no
    second question.
  - **Re-sync** asks the provider about one payment there and then, so a missed confirmation can be
    closed while the homeowner is still on the phone. A report the site already has is never
    counted twice.
  - **The queue of open questions** says why each one opened: an amount that differs, a payment
    taken back or disputed, money matching no payment, one that looks like a check already entered,
    or one still processing after ten days. The board resolves each with a reason and an optional
    board-only note, required when the reason is "Other". The decision and who made it are added
    to the record; nothing is edited.
  - **Apply to a lot** credits a payment taken outside the site, such as through a payment link, to
    the lot it was for, exactly once. Later news about that payment, such as a refund, then lands
    on the same lot. It needs Lot records switched on.
  - No payment provider is configured in production, so the tab says so and offers nothing there.

## [2.11.2] - 2026-11-09

### Added

- **A homeowner can see the online payments on each lot they hold, and check how one is going
  (#538, #544).** On `/lot-records`, each lot lists its online payments, newest first, with their
  status, amount, the day each started and Stripe's reference. Each status links to that payment's
  own page. A co-owner sees payments a fellow co-owner made; a buyer never sees the seller's. A
  payment that has not settled yet also appears in a notice just above **Pay**, so nobody pays a
  second time by mistake. The payment's own page now updates by itself while the payment settles:
  it checks with the site for about three minutes, then says it has stopped. It also says that bank
  payments take several business days, while card payments usually confirm within minutes. Asking
  for a fresh status reaches Stripe at most once a minute per payment, and only for a payment still
  settling. Turning online payments off stops new payments only: payments already made stay listed
  and can still be checked. No payment provider is configured in production, so none of this
  appears there.

### Changed

- A payment's page (`/lot-records/payments/<id>`) is now "not found" while no payment provider is
  configured, like the rest of the online-payment pages.

## [2.11.1] - 2026-11-08

### Added

- **A payment whose message from Stripe went missing is still recorded within a day (#538,
  #543).** Once a day the site asks Stripe what has happened since it last asked, and checks on
  every payment still unconfirmed an hour after it started. Anything Stripe reports goes through
  the same path as Stripe's own messages, so a payment already recorded is never counted twice.
  This still works when the daily check has not run for longer than the 30 days Stripe keeps its
  messages, because each unconfirmed payment is checked directly. A payment still waiting to settle
  ten days after it started is flagged for the board, once. The check pauses during maintenance
  and catches up the next day. No payment provider is configured in production, so there it does
  nothing.

## [2.11.0] - 2026-11-07

### Added

- **A homeowner can pay dues online, once the association turns it on (#538, #542).** On
  `/lot-records`, each lot the homeowner holds gets a **Pay** action beside its balance. It
  suggests the balance owed, takes any amount from $1.00 to $10,000.00, and sends the homeowner to
  Stripe's secure page to pay by bank account or card. Bank and card details are entered there,
  never on this site. Afterwards the homeowner lands on a page for that payment, which shows what
  the site has actually recorded ("Not confirmed yet", "Processing", "Received"), never what the
  return address claims. A payment counts toward the lot's balance; it is never presented as
  settling a particular charge. No payment provider is configured in production yet, so the Pay
  action does not appear there.
- **An "Online payments" switch in Site Settings.** Like the other gates it is off by default,
  changes only through its own audited switch, and needs Official mode and Lot records on as well.
  Turning it off stops new payments only: a payment already started is still recorded when it
  settles, and its page stays readable.

### Changed

- The privacy policy now says that Stripe processes online payments, what Stripe receives, and that
  the site keeps only the facts of each payment, never bank or card details or Stripe's full
  messages.

## [2.10.52] - 2026-11-07

### Added

- **The site can now hear from the payment provider, in the groundwork for online dues payments;
  nothing here can be seen or used yet.** When Stripe confirms, withdraws or disputes a payment,
  it tells the site at `POST /api/webhooks/payments`, and the site records the fact on the lot's
  dues ledger once, however many times Stripe repeats it. A delivery that is not signed with the
  site's Stripe secret records nothing. A delivery the site could not record, or one that arrives
  during maintenance, is answered so that Stripe tries again. A refund comes off the ledger at its
  own amount, never counted twice. Production has no payment provider configured, so there the
  address does not exist; `SETUP.md` explains how to point a development copy at a Stripe sandbox
  and forward its webhooks locally (#538, #541).

## [2.10.51] - 2026-11-07

### Added

- **Online payments that are withdrawn, reinstated or disputed stay visible on the dues ledger, in
  the groundwork for online dues payments; nothing here can be seen or used yet.** When the
  provider reports that a credited payment was withdrawn, the ledger gains a separate entry that
  takes the credit back, and the board is flagged. If the money comes back, a new credit is added
  rather than the withdrawal being erased, and the board's flag closes on its own. So the
  homeowner and the board see every step, and the balance is their sum. A dispute is flagged for
  the board without moving the balance. A partial withdrawal, a withdrawal with nothing credited,
  or a reinstatement of a different amount changes nothing and is flagged instead. An online
  credit that looks like a payment the board already entered by hand (the same amount on the same
  lot within the previous 14 days) is still credited, and flagged as a possible duplicate. A
  report that arrives again, or by a second route, takes effect once and raises at most one flag.
  No payment provider is connected yet (#538, #540).

## [2.10.50] - 2026-11-07

### Added

- **The groundwork for online dues payments, and nothing that can be seen or used yet.** Once the
  provider confirms a payment, it will credit the lot's dues ledger exactly once, as an online
  payment the board and the homeowner both see. That holds however many times, and by however
  many routes, the confirmation arrives. A payment reported pending, failed or canceled never
  moves the balance. A confirmed amount that differs from what was asked is credited at the
  confirmed amount and flagged for the board. A payment in another currency, or one the site never
  started, is never guessed at: it is recorded with no credit and flagged. No payment provider is
  connected, and no page or route can start or receive a payment; later releases add those
  (#538). A database migration adds the payment tables; see `docs/agents/migrations.md`.

### Changed

- The board's dues ledger API refuses an operation key starting with `provider:`, which is now
  reserved for provider payments. The admin panel never sends one. (#539)

## [2.10.49] - 2026-11-06

### Changed

- Dependency updates (Dependabot, #537): `wrangler` 4.156.2 → 4.157.0 and
  `@cloudflare/vitest-plugin` 1.5.0 → 1.5.1, with the committed Worker types regenerated.

## [2.10.48] - 2026-11-06

### Changed

- Dependency update (Dependabot, #536): `oxlint` 1.90.0 → 1.91.0. Its new check against
  reassigning a captured variable inside an async function flagged the roster admin panel's
  organization save, which now returns its name-collision warning directly. That warning still
  shows exactly as before.

## [2.10.47] - 2026-11-06

### Changed

- Dependency updates (Dependabot, #533): `@anthropic-ai/sdk` 1.3.0 → 1.4.0,
  `@astrojs/cloudflare` 14.4.3 → 14.4.4, `astro` 7.4.4 → 7.4.5, `@cloudflare/vitest-plugin`
  1.4.11 → 1.5.0, `@cloudflare/workers-types` 5.20261101.1 → 5.20261103.1, `@vitejs/plugin-react`
  6.1.2 → 6.2.1, `pdfjs-dist` 6.4.299 → 6.5.438 and `wrangler` 4.156.0 → 4.156.2, with the
  committed Worker types regenerated. `vitest` and `@vitest/coverage-v8` stay on 5.0.x: 5.1.0
  fails to load most of the Workers-pool suite (#535), so Dependabot now skips 5.1 and later.

## [2.10.46] - 2026-11-06

### Changed

- Docs only: the tracker conventions now define the `blocked` label and the `P1-critical` to `P4-low`
  priority labels that both issue trackers carry (`docs/agents/triage-labels.md`). They also say the
  project board lists open work in priority order (`docs/agents/issue-tracker.md`, `ROADMAP.md`).
  No code or behavior changes.

## [2.10.45] - 2026-11-04

### Changed

- Release bookkeeping only: the changelog gains the missing 2.10.44 section for Dependabot's #528.
  No code or behavior changes.

## [2.10.44] - 2026-11-04

### Changed

- Dependency updates (Dependabot, #528): `better-auth`, `@better-auth/core` and
  `@better-auth/drizzle-adapter` 1.7.14 → 1.7.15, with the other Better Auth packages in the
  lockfile following transitively, and `@cloudflare/workers-types` 5.20261031.1 → 5.20261101.1.

## [2.10.43] - 2026-11-04

### Fixed

- A full local `npm test` on a busy machine no longer times out on the sign-up and sign-in form
  tests or the pseudonymizer's roster-scale test, which were the slowest in the suite and kept
  crossing Vitest's 5-second limit while passing in CI. The form tests now fill each field in one
  step instead of typing it a key at a time, since none of them checks the typed text (the slowest
  fell from about 2.1 seconds to a quarter of a second), and they still fail if either form echoes
  Better Auth's account-exists or unverified-email error. The roster-scale test is slow by design,
  because its roster sizes are what it tests, so it gets its own 15-second limit. The default limit
  for every other test is unchanged.

## [2.10.42] - 2026-11-04

### Fixed

- A full local `npm run test:server` on a worktree set up with `npm run bootstrap:env` no longer
  shows false failures. The test pool loads the worktree's `.dev.vars` (or `.env`) into its
  environment, so tests that expected Google sign-in or the Drive import to be switched off saw
  real local credentials and failed, while passing in CI. The two Google sign-in configuration
  tests now build an environment without the Google keys, and the Drive connection, keepalive and
  import tests and the permission matrix clear the Drive keys before their first test.
  `AGENTS.md`'s testing guidelines now say a `test:server` test must not rely on the bare pool
  environment for a secret the pool doesn't set itself.

## [2.10.41] - 2026-11-04

### Fixed

- The footer now reads "Raleigh, NC · Privacy". The separator before **Privacy** used to run
  straight into the link ("Raleigh, NC ·Privacy") in both resident and official mode, because a
  line break in the source was the only space between them and the page dropped it.

## [2.10.40] - 2026-11-04

### Changed

- Board guidance: a blocker that is an issue in the same tracker is recorded as a native `blocked_by`
  edge, not in the `Blocking Item` field. The field keeps blockers outside the project and blockers
  on the other tracker. The open issues waiting on #361 now carry that edge.

## [2.10.39] - 2026-11-03

### Fixed

- `SECURITY.md` no longer says CodeQL scans every pull request and must pass before a merge. A pull
  request whose latest commit is Dependabot's is not analysed: its neutral result doesn't block the
  merge, and the change is scanned on `main` afterwards. `docs/agents/ci-and-release.md` gains a
  CodeQL section covering this, including `gh pr update-branch` as the way to get a scan first.
- The CI docs no longer say every `@cloudflare/workers-types` or `wrangler` bump drifts the
  generated Worker types. A `@cloudflare/workers-types` bump on its own hasn't, and a `wrangler`
  bump usually does but not always.
- The README and `SECURITY.md` no longer say the build workflow runs on every push. It runs on pull
  requests and on pushes to `main`.

## [2.10.38] - 2026-11-03

### Fixed

- With official mode on, a board-written About page is now linked from the footer, beside
  **Privacy**. Before, the only link sat in the resident disclaimer, which official mode hides, so
  the page was reachable only by its URL or the sitemap. While the board's About text is blank,
  there is no link, matching the page's 404. With official mode off, the footer is unchanged.

## [2.10.37] - 2026-11-03

### Changed

- Dependency update (Dependabot, #521): `@cloudflare/workers-types` 5.20261030.1 → 5.20261031.1.

## [2.10.36] - 2026-11-02

### Changed

- `end-session` now closes every session with the same report: what it did, the docs it searched and
  updated, open PRs and security alert counts, and the human steps owed before the next session.

## [2.10.35] - 2026-11-02

### Changed

- Dependency updates (Dependabot, #515): `astro` 7.4.3 → 7.4.4, `@cloudflare/workers-types`
  5.20261028.1 → 5.20261030.1 and `@napi-rs/canvas` 1.0.13 → 1.1.0.

## [2.10.34] - 2026-11-02

### Fixed

- With official mode on, `/about` no longer says the site isn't affiliated with the HOA. It answers
  the generic 404 and leaves the sitemap until the board saves its own About text, and then shows
  that text. With official mode off, `/about` and the sitemap are unchanged.
- With official mode on, the home page's dues tile no longer names PayPal, Venmo, Zelle or check,
  which the saved dues settings might not offer. The tile and the **Pay Dues** button stay.
- The About text field in Site Settings now says what leaving it blank does in each mode.

## [2.10.33] - 2026-11-01

### Added

- `THIRD_PARTY_NOTICES.md` carries the MIT license notice of the installed `mattpocock/skills`
  skills, which install without it.

## [2.10.32] - 2026-11-01

### Changed

- Every `mattpocock/skills` skill now installs from one snapshot pinned by commit, the same in every
  repository that shares `jwh3times/skills`, and `resolving-merge-conflicts` is gone.
  `scripts/check-skills.mjs` fails CI when an installed skill differs from `skills-lock.json`, and
  the rules local edits carried moved to `AGENTS.md` or `docs/agents/`.

## [2.10.31] - 2026-11-01

### Changed

- The Drive import design spec now cites the prototype's results under the tag
  `archive/290-drive-import`. The never-merged `prototype/290-drive-import` branch was deleted, and
  the tag keeps its code and `RESULTS.md` reachable.

## [2.10.30] - 2026-10-31

### Changed

- Dependency updates (Dependabot, #503): `astro` 7.4.2 → 7.4.3, `@astrojs/cloudflare` 14.4.2 → 14.4.3,
  `@astrojs/react` 7.1.1 → 7.1.2, `@cloudflare/workers-types` 5.20261027.1 → 5.20261028.1 and
  `@types/node` 26.6.5 → 26.6.6.

## [2.10.29] - 2026-10-31

### Changed

- The development flow and shared-skills text in `AGENTS.md` now come from `jwh3times/skills`:
  `scripts/sync-agents.mjs` writes them between marked lines, and its check fails when they drift.
  `docs/agents/dev-flow.md` and `docs/agents/triage-labels.md` hold only what this repository adds
  to the shared defaults, and the shared skills are refreshed to match.

## [2.10.28] - 2026-10-31

### Changed

- HSTS on the `ashebrookresidents.com` zone now lasts six months instead of one
  (`max-age=15552000`), the raise planned when it was enabled (#238). A browser that has seen the
  header keeps refusing plain HTTP for that long. Subdomains and preload stay off. This is a zone
  setting rather than code, so `SECURITY.md` and `SETUP.md` change only to record the new value.

## [2.10.27] - 2026-10-31

### Changed

- **The daily R2 orphan sweep now deletes what it finds** (#442). A document file or search twin that
  no `documents` row points at, and that is more than 7 days old, is removed instead of only being
  logged. The report-only runs were reviewed against production and found none, so nothing is
  deleted today; this covers future leftovers, such as a file whose delete fails after its row is
  gone. Deleted objects can't be restored, because the bucket has no versioning.
- The sweep's sanity threshold goes from a provisional 200 to 50: a run finding more than 50 orphans
  deletes nothing and fails.

## [2.10.26] - 2026-10-31

### Changed

- `ROADMAP.md` no longer names a current priority. Its section pointed at #212, which is closed, in
  a file that says it holds no status lines.
- `docs/agents/migrations.md` records that `0045` was applied to production on 2026-10-26.

## [2.10.25] - 2026-10-31

### Changed

- **The domain glossary now covers the tenant invitation** (#473). `CONTEXT.md` gains **Tenancy
  Invitation** and **Tenancy Claim**, and **Person Verification** names the claim as its third
  route. **Tenancy Request** no longer lists "tenant invitation" as a term to avoid, since the code
  and the site use that word for the invitation.

## [2.10.24] - 2026-10-31

### Changed

- The version, changelog, docs and sync scripts are now the canonical ones from `jwh3times/skills`,
  and the shared skills are refreshed to match. The Version workflow tags with
  `scripts/next-version.mjs` instead of its own copy of the rule. **Changelog Version** also requires
  a section for every released build, so a Dependabot merge must be backfilled by the next human PR.
  CI now runs `node scripts/check-docs.mjs`: local links and anchors must resolve, and the doc map
  must list every document.

## [2.10.23] - 2026-10-31

### Changed

- **Worker tests moved to `@cloudflare/vitest-plugin`, and Vitest to 5** (#313). The plugin 1.4.11
  replaces the deprecated `@cloudflare/vitest-pool-workers`, and its peer range accepts Vitest 5, so
  `vitest` and `@vitest/coverage-v8` go from 4.1.12 to 5.0.5. Dependabot no longer ignores their
  major updates. No production dependency changes; `wrangler` moves from 4.154.0 to 4.156.0.
- `overrides.zod` is gone. The plugin keeps its own patched copy of `zod` 4.6.6 and the rest of the
  tree, including the Worker, resolves 4.6.7, with `npm audit` still clean.

### Fixed

- **The ADR 0022 phase 1 migration tests read the SQL statements again.** The plugin's migration
  reader keeps each statement's leading comments, so the check that every `CREATE` is re-runnable
  would have passed while skipping nearly every statement, and the check that only one file holds
  `ALTER`s failed. Both now read comment-free SQL, and the `CREATE` check fails if it finds fewer
  statements than there are phase 1 tables.

## [2.10.22] - 2026-10-31

### Security

- **Patched the 14 open Dependabot alerts** (9 high, 5 moderate) in `zod` and `undici`. `npm audit`
  now reports no vulnerabilities.
  - `zod`: the deployed Worker's auth code carried `zod` 4.4.3 and 4.5.4, both open to a
    memory-exhaustion advisory on oversized collections. `@cloudflare/vitest-pool-workers` pins
    4.4.3 exactly, and that copy sat at the root of the tree where production packages resolved it
    too. A new `overrides.zod` floor of `^4.6.6` gives the whole tree a single copy, 4.6.7.
  - `undici`: none of it ships in the Worker; these are build, local-development and test tooling.
    The miniflare override's floor goes to `^7.30.1`, which moves 7.30.0 to 7.30.1, and jsdom's copy
    goes from 8.12.1 to 8.12.3.

## [2.10.21] - 2026-10-30

### Changed

- Dependency update (#490): `better-auth`, `@better-auth/core` and `@better-auth/drizzle-adapter`
  1.7.13 → 1.7.14, `@cloudflare/workers-types` 5.20261026.1 → 5.20261027.1, and `wrangler` 4.152.0 →
  4.154.0, with `worker-configuration.d.ts` regenerated.

## [2.10.20] - 2026-10-30

### Changed

- Dependency update (#489): `oxlint` 1.89.0 → 1.90.0.

## [2.10.19] - 2026-10-30

### Changed

- The doc map now covers `ROADMAP.md`, `SUPPORT.md`, `CODE_OF_CONDUCT.md`, `LICENSE` and the
  TypeScript 6 bridge's README, and the drift probes read the ruleset's required status checks.
  `/end-session` handles worktrees through its own finished-branch check rather than a cleanup-list
  entry.

## [2.10.18] - 2026-10-30

### Fixed

- A homeowner's correction request can no longer propose a malformed or over-long contact value
  (#491). Submitting a correction to an email address or phone number, or proposing a new one, now
  gets the same check the board's roster and the tenant request use: "Invalid email address",
  "Invalid phone number", or "Contact must be N characters or fewer". Nothing is stored. A request
  for someone else's contact method still answers "Not found" whatever its value. When the board
  accepts a request already on file, its value is checked again; a value that fails is refused,
  nothing is written, and the request stays open. The board's message for a bad value changes from
  "Proposed value is not a valid email address" (or phone number) to the shared wording. Name
  corrections are unchanged.

## [2.10.17] - 2026-10-30

### Fixed

- A dues ledger test no longer times out in a full local `npm test` run (#494). The bulk-assessment
  key test typed its form keystroke by keystroke three times, about 75 simulated keystrokes that each
  re-rendered the whole panel. That took about 2.4 seconds on its own. Its fields are now filled in
  one step each, and it takes about half a second. The "fresh key after a post succeeds" test, which
  typed the same way, gets the same change. Both still assert which key each submit sends. No site
  behavior changes.

## [2.10.16] - 2026-10-30

### Changed

- The shared agent skills are refreshed from `jwh3times/skills`, which now give most settings a
  default, so the ones that matched leave `docs/agents/`. `/end-session` ends by proving both
  repositories clean and pushed, and `/handoff` names `npm run bootstrap:private` for a machine
  without `private/`, which `/lets-go` offers.

## [2.10.15] - 2026-10-30

### Fixed

- The board's roster can no longer record a contact method of any length (#483). Adding one now
  refuses an email address over 320 characters or a phone number over 32, the same limits the
  tenant-request form already enforced, with "Contact must be N characters or fewer". The board
  panel's Value field stops typing at the limit for the chosen channel. Contact methods already on
  file are not checked, so none of them is refused. The tenant-request form's message changes from
  "contact must be…" to "Contact must be…".

## [2.10.14] - 2026-10-30

### Changed

- The shared agent skills are refreshed from `jwh3times/skills`. Agents now commit in `private/`
  only after asking, by one procedure every repository shares, which also confirms the companion is
  private before pushing; until now they committed it without asking. `docs/agents/workspace.md`
  keeps this repository's own checks under `Companion commit checks`. `/ship` reports an open PR
  that claims the same version again, and `/lets-go` installs from a changed lockfile.

## [2.10.13] - 2026-10-29

### Changed

- Dependency update (#486): `@cloudflare/workers-types` 5.20261025.1 → 5.20261026.1.

## [2.10.12] - 2026-10-29

### Changed

- Internal cleanup from the tenant-invitation review (#472), with no change in behavior:
  - The daily limits on Tenancy invitation sends and tenant claim attempts now use the same KV
    counter as the verification send limits.
  - Sign-in and registration build the link that carries a tenant's invitation from one shared
    helper.
  - An error message for a refusal that is always answered with a plain "Not found" has been
    removed.

## [2.10.11] - 2026-10-29

### Fixed

- A sign-in form test no longer times out in a full local `npm test` run (#485). It signed in five
  times inside one 5-second test, which took about 4 seconds on its own. Each of the five rejected
  return links is now its own test. No site behavior changes.

## [2.10.10] - 2026-10-28

### Changed

- ADR 0028 records the limit of 10 open requests for a new tenant per Lot as a decision, with its
  reason: each open request holds an unapproved person's contact for the board to review. The limit
  shipped in 2.10.6 (#468) and is unchanged.

## [2.10.9] - 2026-10-28

### Changed

- Dependency updates (#478): `better-auth`, `@better-auth/core` and `@better-auth/drizzle-adapter`
  1.7.12 → 1.7.13, and `@cloudflare/workers-types` 5.20261024.1 → 5.20261025.1.

## [2.10.8] - 2026-10-28

### Changed

- A change to `skills-lock.json` counts as agent config in the development flow, as `.agents/` and
  `.claude/` do, so refreshing the shared skills no longer needs an issue or a waiver.

## [2.10.7] - 2026-10-28

### Changed

- The shared agent skills are refreshed from `jwh3times/skills`: code spans that broke across a
  line in the skills and their settings now stay on one line. No behavior changes.

## [2.10.6] - 2026-10-28

### Fixed

- **An owner's tenant request is capped.** The contact is limited to the same lengths as other
  board-entered contacts: 320 characters for an email address and 32 for a phone number. The form's
  contact field enforces the same limit. A Lot may also hold at most 10 open requests for a new
  tenant at once, and an eleventh answers "This Lot already has 10 open requests for a new tenant;
  withdraw one first". Renewals do not count toward that limit. The limit is checked again inside
  the write, so two requests racing for the last place cannot both land (#468).
- **Ending a lapsed Tenancy says why it can't be ended.** When an owner tries to end a Tenancy that
  is past its end day but was never ended, `/tenants` now answers "Tenancy has already reached its
  end day", as the board's screen does, instead of "Tenancy already ended or voided" (#468).
- The `maskEmail` doc comment and its unit test use a reserved example address (#468).

## [2.10.5] - 2026-10-28

### Changed

- **The shared agent skills take their new defaults.** `ship`'s release commit is now
  `docs: update docs and changelog for v<version>`, which `docs/agents/dev-flow.md` exempts as
  release prep, and an empty `Unreleased` section holds the line `No unreleased changes.` `ship` now
  runs the Vitest suite (`npm test`) before it pushes a branch that changes `src/`, `test/`, the
  Vitest config or `package.json`; `test:server`, `build` and `deploy:check` stay in CI. New
  follow-up wiki pages are named `<Topic>-<YYYY-MM-DD>`; existing pages keep their names.

## [2.10.4] - 2026-10-28

### Changed

- **The agent workflow skills install from a shared repository.** `ship`, `end-session`,
  `handoff` and `lets-go` are now the shared versions from `jwh3times/skills`, and the
  `docs-updater` subagent became a `docs-updater` skill from the same place (ADR 0029). Their bodies
  are identical in every repository that installs them; what is particular to this one moved into
  settings files under `docs/agents/`: the new `workspace.md`, `docs.md`, `releases.md`, `ship.md`,
  `handoffs.md` and `human-follow-up.md`, and settings sections in `issue-tracker.md`. Human
  follow-ups are filed as before, but their private links now go in the closing report rather than
  the public PR body. `AGENTS.md` gives the reinstall command; `npx skills update` is not used.
- The `build` check also runs `npm run lint:agents`, which fails on agent or skill wording one tool
  cannot follow and on links that break once a skill is mirrored, and tests it.
  `scripts/sync-agents.mjs` takes the shared copy, which replaces a mirrored skill directory that an
  installer left as a link.

## [2.10.3] - 2026-10-27

### Changed

- Dependency updates (Dependabot, #475): `@anthropic-ai/sdk` 1.2.0 → 1.3.0,
  `@cloudflare/workers-types` 5.20261023.1 → 5.20261024.1 and `prettier-plugin-astro` 1.1.1 → 1.1.2.

## [2.10.2] - 2026-10-26

### Changed

- **The skill flow is now the binding development process for agents.** Every code change starts
  from a ready issue: a `ready-for-agent` spec, ticket, or triage brief, or a bug worked through
  `/diagnosing-bugs`. When there is none, the agent stops before editing and names the flow command
  to run next (`/grill-with-docs`, `/wayfinder`, `/triage`, or `/implement`). The flow skills stay
  user-invoked, so the human starts every phase. Dependency bumps, docs-only changes, release prep,
  and an explicit, recorded user waiver are exempt. The routing, exemptions, and the branch and PR
  links that tie work to its issue are in `docs/agents/dev-flow.md`.
- `CONTRIBUTING.md` now asks contributors to name the branch for its issue and open the PR
  description with `Closes #N` or `Part of #N`.

### Fixed

- `CONTRIBUTING.md` no longer tells contributors to run `npm run db:generate` for a schema change.
  Its output replays old table rebuilds, so it now describes the hand-authored migration workflow
  and points to `docs/agents/migrations.md`.

## [2.10.1] - 2026-10-26

### Changed

- Dependency update (Dependabot, #470): `@anthropic-ai/sdk` 0.135.0 → 1.2.0. The package's
  license changed from MIT to Apache-2.0 with this release.

## [2.10.0] - 2026-10-26

### Added

- **An approved tenant is invited, and claims access with their own account (#294, slice 4 of
  tenant access).** Approving a request now emails or texts the tenant a single-use link, good for
  14 days, at the contact the board approved. The link opens `/tenant-invite`, which only displays:
  a signed-out tenant is offered sign-in or registration and comes back to the link afterwards,
  and a signed-in tenant sees the Lot's address and a Claim button. Claiming links their account
  to their roster record, recorded like an owner's verification, and they can then read the
  documents the board marks for tenants. Opening the link never uses it up, because mail scanners
  open links on their own.
- **Owners and the board can send a fresh invitation** to a tenant who has not claimed yet, from
  a Re-invite action on `/tenants` and in the Tenants panel, at most three a day for one Tenancy.
  A new link replaces the old one only once it has actually been sent. After approving, the panel
  says whether the invitation went out, and points to Re-invite if it could not be sent.
- A tenant who owns nothing sees Documents and Account in the header instead of "Verify your
  property", and an owner sees a Tenants link while tenant access is on.

### Changed

- A claim is refused if the link has expired, been used or been replaced, or if the contact it
  was sent to is no longer on file, all with the same answer. It is also refused once the Tenancy
  has ended, for an account already linked to someone else, and when another account has already
  claimed. Each account may try five claims a day. Sign-in returns to an invitation link only
  when `next` is exactly that link, so it cannot redirect anywhere else.
- The daily cleanup deletes invitations 30 days after they expire. The site keeps only a one-way
  fingerprint of each link, never the link itself. The privacy policy describes both.
- ADR 0028 is amended: the claim uses the single-use link instead of a 6-digit code, and refusing
  a request or an owner ending or withdrawing stay available with tenant access off.
- Migration `0045` adds the `tenancy_invitations` table and the Tenancy's approved contact. It
  must be applied to production **before** this release deploys, because approval now writes
  both.

## [2.9.2] - 2026-10-25

### Changed

- Dependency updates (Dependabot, #469): `astro` 7.3.8 → 7.4.2, `@astrojs/cloudflare` 14.4.0 →
  14.4.2, `@astrojs/react` 7.1.0 → 7.1.1, `better-auth`, `@better-auth/core` and
  `@better-auth/drizzle-adapter` 1.7.10 → 1.7.12, `wrangler` 4.151.1 → 4.152.0,
  `@cloudflare/workers-types` 5.20261016.1 → 5.20261023.1 and `@napi-rs/canvas` 1.0.11 → 1.0.13.
  The generated Worker types were regenerated for the new `wrangler`.

## [2.9.1] - 2026-10-25

### Changed

- Development dependency update (Dependabot, #467): `oxlint` 1.88.0 → 1.89.0 and `oxlint-tsgolint`
  7.0.2004 → 7.0.2005.

## [2.9.0] - 2026-10-25

### Added

- **Owners can ask the board to approve a tenant (#294, slice 3 of tenant access).** A new
  `/tenants` page lets anyone who currently holds a Lot ask the board to give a tenant access, until
  an end day up to 13 months out, and later renew that Tenancy, end it, or withdraw a pending
  request, whoever on the Lot made it. The page lists each of the owner's Lots with its Tenancies,
  pending requests and recent refusals with the board's reason. It shows a tenant's contact only
  as its last few characters, and it is a 404 to anyone who holds no Lot.
- **The board approves or refuses requests from the Tenants panel.** Requests wait in a queue
  above the Tenancies list. Approving one records the tenant as a new person or, after a roster
  search by name or contact, as someone already on the roster, then records the Tenancy, all in
  one step that re-checks the request against the roster as it stands. Refusing one needs a
  reason the owner sees. Either way the request's tenant name and contact are cleared.
- The privacy policy describes what a request collects and how long it keeps it.

### Changed

- New requests, renewals and approvals need tenant access switched on. Refusing, withdrawing and
  an owner ending a Tenancy do not, so access can always be ended and a pending name and contact
  always cleared. With tenant access off, `/tenants` shows only what is already on file.
- Migration `0044` adds the `tenancy_requests` table. It must be applied to production **before**
  this release deploys, because the board's Tenants panel now reads it.

## [2.8.0] - 2026-10-21

### Added

- **Tenancies exist on the roster (#294, slice 2 of tenant access).** A Tenancy records that a
  tenant may use the site for a Lot, from a start day to an end day, resting on the owning party's
  Ownership. A current Tenancy gives its tenant's account read access to the documents marked
  Tenant-Visible, once tenant access is switched on. It gives no Lot Authority: a tenant cannot
  vote, grant proxies or act for the Lot, and a tenant who owns nothing still sees only public
  pages beyond those documents.
- **A Tenants panel for the board.** It lists every Tenancy with its tenant, Lot and status, and
  can end one today or void one recorded in error. Both work whether or not tenant access is
  switched on, because ending access must never wait on a setting. Owners requesting tenants and
  tenants claiming access come in later slices, so for now the list starts empty.
- **Tenancies end with the Ownership they rest on.** Ending, voiding or transferring an Ownership,
  or retiring its Lot, ends that Ownership's Tenancies in the same step, recorded in the audit
  ledger. The transfer review names each Tenancy that will end and on which day.
- Two new data checks, bringing the invariant gate and the daily check to 19: no overlapping
  Tenancies for one tenant and Lot, and no Tenancy left running after its Ownership ended.

### Changed

- Migration `0043` adds the `tenancies` table and lets an audit ledger entry name a Tenancy. It
  must be applied to production **before** this release deploys, because every signed-in request
  now reads `tenancies`.

## [2.7.0] - 2026-10-21

### Added

- **The board can mark homeowner documents Tenant-Visible (#294, slice 1 of tenant access).** The
  Documents panel's edit form has a Tenant-Visible checkbox for homeowner-tier documents, plus a
  Tenant-Visible filter tab and badge. The mark exists for the architectural rules, amenity policy
  and similar documents a tenant needs. Only a homeowner document can carry it. Moving a document
  to another tier clears the mark, and a new upload or Drive import starts unmarked.
- **A Tenant access setting**, off by default, joins site settings. Like the other feature gates,
  it changes only through the audited switch and needs official mode as well.

Tenants cannot have accounts yet; later slices add them. Until then the mark only prepares which
documents tenants will see. Homeowners, the board and visitors see exactly what they saw before.

### Changed

- The document list and file downloads now decide visibility with one shared check, so the two
  can never disagree about a document.
- Migration `0042` adds `documents.tenant_visible`. It must be applied to production **before**
  this release deploys, because the document list, downloads and the admin list read the column.

## [2.6.9] - 2026-10-20

### Added

- **The tenant-access implementation spec (#294).** `docs/specs/2026-10-20-tenant-access-design.md`
  turns ADR 0028 into tables, routes, screens, tests and four delivery slices: the Tenant-Visible
  document flag and its setting, the Tenancy fact, owner requests with board approval, and the
  invitation and claim. Nothing is built yet. The tenant claims with a 14-day, single-use link
  rather than a 6-digit code, because the invitation reaches the tenant before they have an
  account. Each slice's migration must be applied to production before that slice merges.

## [2.6.8] - 2026-10-20

### Added

- **ADR 0028 records how tenant accounts will work (#294).** It turns the board's 2026-08-11
  decisions into a design; nothing is built yet. A tenant gets a **Tenancy**, a new roster
  relationship kept apart from Lot Authority, so a tenant can never vote, grant a proxy or read
  Lot Records. An owner requests the Tenancy, the board approves it, and only then does the tenant
  receive a code to claim it. A Tenancy runs to an end day at most 13 months out and ends with the
  owner's Ownership. Tenants see the public site plus the homeowner documents the board marks
  Tenant-Visible. The feature needs official mode and its own audited, default-off setting.
  `CONTEXT.md` gains Tenancy, Tenant, Tenancy Request, Tenant Access and Tenant-Visible Document.

## [2.6.7] - 2026-10-20

### Changed

- Development dependency update (Dependabot, #452): `wrangler` 4.151.0 → 4.151.1.

## [2.6.6] - 2026-10-20

### Fixed

- **A document search that fails once is tried again (#455).** About 2 in 100 searches fail once,
  with a gateway timeout or a vector-search error, and succeed when repeated. Until now, one such
  failure made the board assistant answer with an error, and a report, which runs several searches
  at once, failed about one time in six. Each search is now tried once more after a 200 ms pause
  before it counts as failed. The retry is logged with the start of the error message only, never
  the search text, which can name a resident.

## [2.6.5] - 2026-10-20

### Fixed

- **Board reports now draw on the bylaws and covenants too (#453).** A report's searches ranked
  correspondence and checklists above the governing documents, so a report could be written from
  letters while the covenants went unread, or fail to start at all. Every search a report runs now
  also searches the Governing Documents category on its own. Those passages are placed first
  within the report's 30-passage limit, since the report already treats the governing documents
  as controlling. A report is told which governing documents the library holds, with titles
  pseudonymized, and is told never to say a listed document is missing.
- **The governing-documents search keeps working as that category grows.** Cloudflare's search
  rejects a filter that names more than 48 documents. The assistant and reports now search the
  governing documents in groups of 40 and keep the best passages across the groups; if one group
  fails, the others' passages are still used.

## [2.6.4] - 2026-10-20

### Fixed

- **The board's document assistant now finds the bylaws and covenants (#305).** Its search
  ranked homeowner correspondence, checklists and a roster export above the governing documents,
  so it often saw no bylaws or covenants passage and said the association had none. Each question
  now also searches the Governing Documents category on its own, and adds up to four passages from
  it after the usual eight. The assistant is told which governing documents the library holds,
  with titles pseudonymized like every other title, and is told never to say a listed document is
  missing: it says instead that the passages it was given don't cover the point. A follow-up
  question is searched together with the previous question, so "and what about quorum?" keeps
  its context.

## [2.6.3] - 2026-10-19

### Changed

- Bumped `oxlint` 1.87.0 → 1.88.0 (#449).

## [2.6.2] - 2026-10-19

### Changed

- Bumped ten packages in the npm minor-and-patch group (#450):
  - `better-auth`, `@better-auth/core` and `@better-auth/drizzle-adapter` 1.7.9 → 1.7.10;
  - `astro` 7.3.8 → 7.4.0, `@astrojs/cloudflare` 14.3.4 → 14.4.0 and `@astrojs/react`
    7.0.1 → 7.1.0;
  - `@anthropic-ai/sdk` 0.134.0 → 0.135.0;
  - `@cloudflare/workers-types` 5.20261015.1 → 5.20261016.1;
  - `vitest` and `@vitest/coverage-v8` 4.1.11 → 4.1.12.

## [2.6.1] - 2026-10-19

### Added

- **A daily sweep reports document files that nothing points at (#442).** It lists the
  `documents/` originals and `rag/` search twins in R2 that are more than 7 days old and that no
  document row points at, and logs them by document id, never by key, since a filename can name a
  resident. It never touches any other key. It deletes nothing until `R2_SWEEP_DELETE` is set to
  `"true"` by a later, reviewed change. Once deletion is on, it never deletes during the write
  freeze, deletes at most 100 objects a run, and deletes nothing and fails the run when it finds
  more orphans than a sanity threshold. It runs independently of the other daily jobs.

### Changed

- **`docs:import` and `corpus:import` refuse `--commit` unless the write freeze is on.** Both
  write R2 first and their D1 rows only at the end, and the sweep never deletes during the freeze,
  so an interrupted import can't lose its uploads. SETUP.md §7 has the step.
- **A document whose R2 file could not be deleted is logged by document id rather than by key.**

### Fixed

- **`docs:dedupe` now removes each duplicate's search twin, and deletes rows before files.**
  Previously it left the `rag/<id>.md` twin behind, and removed the files first, so a duplicate
  that a recorded change cites could keep a row with no file. Now D1 refuses the delete before
  anything is removed from R2. `corpus:import --wipe` deletes rows before files for the same
  reason.

## [2.6.0] - 2026-10-18

### Added

- **Board admins can import files from the association's Google Drive (#290, slice 3 of the
  design spec).**
  - **Picking and previewing.** "Import from Google Drive" sits beside Upload in the Documents
    panel. It opens Google's file picker on the association's account, and a preview shows what
    each file would become: Docs and Slides as PDF, Sheets as XLSX, and stored PDFs, Word,
    Excel, text and CSV files as they are. It also says why a file can't be imported, and warns
    about duplicates.
  - **Settings.** Category is set for the batch (required) and visibility defaults to board;
    either can be changed per file.
  - **Importing.** Files import one at a time, each with its own result, and a near-duplicate
    can be imported anyway.
  - **Duplicates.** A second import of the same Drive version is refused. Two admins importing
    it at the same moment get one import and one refusal.
  - **What an import is.** Each one is an ordinary document: the same search twin and visibility
    rules, the importing admin recorded as uploader, and no difference anywhere outside the
    admin panel.
  - **Not yet visible.** The feature appears only once the Drive connection is set up and
    connected. Migration `0041` must be applied before the Drive secrets are set.

### Changed

- The admin panel's Content Security Policy now allows Google's file picker: its script from
  `apis.google.com`, and its frames from `docs.google.com` and `accounts.google.com`. Every
  other page keeps the policy it had.

## [2.5.1] - 2026-10-18

### Changed

- Bumped eleven packages in the npm minor-and-patch group, with the generated Worker types
  regenerated to match (#447):
  - `better-auth`, `@better-auth/core` and `@better-auth/drizzle-adapter` 1.7.7 → 1.7.9;
  - `better-auth-cloudflare` 0.4.0 → 0.4.1;
  - `@anthropic-ai/sdk` 0.133.0 → 0.134.0;
  - `react` and `react-dom` 19.3.0 → 19.3.1;
  - `@cloudflare/workers-types` 5.20261012.1 → 5.20261015.1 and `wrangler` 4.149.0 → 4.151.0;
  - `@testing-library/user-event` 14.6.7 → 14.6.8 and `jsdom` 30.1.2 → 30.1.3.

## [2.5.0] - 2026-10-18

### Added

- **A Google Drive connection for the association (#290, slice 2 of the design spec; ADR 0027).**
  A System Administrator can connect the association's own Google account from a new **Google
  Drive connection** card in Site Settings. Board admins see the connection's status there, and
  System Administrators also see a one-line status above Documents.
  - **What it asks for:** the site requests only Google's narrow `drive.file` permission, plus
    the account's identity, and refuses a connection where Drive access wasn't granted.
  - **What it stores:** the one credential, encrypted. Disconnect withdraws it at Google and
    deletes it, and still works during a site write freeze.
  - **Keeping it alive:** a daily job uses the credential so it never expires from disuse, and
    marks the connection broken if Google stops honoring it.
  - **Not yet:** importing documents arrives with slice 3, so nothing can be imported yet.
  - **Hidden until set up:** the feature stays invisible until all five `DRIVE_*` secrets are
    set. Migration `0040` must be applied before they are.
- `/privacy` describes the association's Drive connection, and its effective date is now
  18 October 2026. Resident Google sign-in still never touches Drive.

### Changed

- The write freeze now has three exemptions. The new one is disconnecting Google Drive, because
  cutting off a third-party credential must never wait for a freeze to lift.
- The test that every admin route refuses anonymous callers now also checks routes in
  subfolders.

## [2.4.0] - 2026-10-18

### Added

- **The board can see who uploaded each document.** The admin Documents panel shows "Uploaded by"
  and the uploader's name, or "a former account" when that Account no longer exists. Documents
  uploaded before this release show no uploader. The uploader is never shown outside the board's
  admin panel. Migration `0039` adds the column and must be applied before this release is
  deployed.

### Fixed

- **A document that a recorded roster, board-service or identity change cites as evidence can no
  longer lose its file when someone tries to delete it (#442).** Deleting one used to remove the
  file first and then fail, which left a listed document with no file behind it. The delete is
  now refused with a plain explanation, and nothing changes. The same applies when resolving a
  duplicate group: nothing is deleted or marked kept.
- Deleting a document now removes its record first and its files second, retrying the file
  removal once. An upload that fails after its file was stored no longer leaves that file behind.
- Resolving a duplicate group that names more than 100 documents no longer fails.
- A failed delete in the Documents panel now shows its reason instead of failing silently.

### Changed

- Uploads and deletes now go through one shared document store, which the planned Google Drive
  import will also use (#290, slice 1 of the design spec). The list of accepted file types now
  has one source, shared by that store, the search-twin builder and the upload form.

## [2.3.17] - 2026-10-18

### Added

- **An accepted design spec and ADR for importing from Google Drive (#290).**
  - **The spec.** `docs/specs/2026-10-18-google-drive-import-design.md` turns the settled
    decisions and the 2026-10-17 prototype results into routes, tables, tests and three delivery
    slices.
  - **Reviewed.** The maintainer reviewed it on 2026-10-18 and signed off three changes to the
    earlier decisions:
    - the connection is kept in a one-row D1 table rather than in KV;
    - the new uploader column is plain text rather than a foreign key;
    - a re-import of the same Drive version gets its own refusal, now enforced by a unique index.
  - **Document deletes.** The first slice also fixes the document delete order tracked in #442.
  - **ADR 0027**, accepted, records the association's Drive connection. It is the site's first
    stored third-party credential.
  - **`CONTEXT.md`** gains three terms: Association Google Account, Drive Connection and Drive
    Import.

  Drive import itself is not built yet.

## [2.3.16] - 2026-10-15

### Security

- **Closed all 23 open Dependabot alerts** (7 high, 10 moderate, 6 low) in
  `undici`, `sharp` and `http-cache-semantics`. None of them ships in the
  deployed Worker: they are build, local-development and test tooling (Astro's
  image build, Miniflare, jsdom). `npm audit` now reports no vulnerabilities.
  - `sharp` 0.35.4 → 0.35.5 and `undici` 7.29.0 → 7.30.0 under Miniflare. The
    miniflare override that forced patched versions in 0.18.22 pinned them
    exactly, so once newer advisories landed it held the vulnerable versions in
    place. It now uses caret ranges from the patched floors, so later patch
    releases come through without another override edit.
  - The `undici` 8.x copies under jsdom and unifont go to 8.12.1, and
    `http-cache-semantics` goes from 4.2.0 to 4.3.0.

## [2.3.15] - 2026-10-15

### Changed

- Bumped `better-auth-cloudflare` from 0.3.1 to 0.4.0 and
  `@cloudflare/workers-types` from 5.20261011.1 to 5.20261012.1 in the npm
  minor-and-patch group (#439).

## [2.3.14] - 2026-10-14

### Changed

- Bumped `oxlint-tsgolint` from 7.0.2003 to 7.0.2004 (#437).

## [2.3.13] - 2026-10-14

### Changed

- Bumped `@cloudflare/workers-types` from 5.20261010.1 to 5.20261011.1,
  `@napi-rs/canvas` from 1.0.10 to 1.0.11, and `prettier` from 3.9.9 to 3.9.10
  in the npm minor-and-patch group (#438).

## [2.3.12] - 2026-10-13

### Changed

- Bumped ten packages in the npm minor-and-patch group, with the generated
  Worker types regenerated to match (#436):
  - `@anthropic-ai/sdk` 0.131.0 → 0.133.0;
  - `@astrojs/cloudflare` 14.3.3 → 14.3.4 and `@astrojs/react` 7.0.0 → 7.0.1;
  - `astro` 7.3.5 → 7.3.8 and `prettier-plugin-astro` 1.1.0 → 1.1.1;
  - `drizzle-orm` 0.45.3 → 0.45.4;
  - `@cloudflare/vitest-pool-workers` 0.22.0 → 0.23.0,
    `@cloudflare/workers-types` 5.20261006.1 → 5.20261010.1 and `wrangler`
    4.147.0 → 4.149.0;
  - `@types/node` 26.6.4 → 26.6.5.

## [2.3.11] - 2026-10-13

### Changed

- Bumped `actions/setup-node` from 7.0.0 to 7.1.0 in CI (#435).

## [2.3.10] - 2026-10-10

### Changed

- Bumped `oxlint` from 1.86.0 to 1.87.0 (#433).

## [2.3.9] - 2026-10-10

### Changed

- Bumped `@cloudflare/workers-types` from 5.20261004.1 to 5.20261006.1,
  `@vitejs/plugin-react` from 6.1.1 to 6.1.2, and `jsdom` from 30.1.1 to 30.1.2
  in the npm minor-and-patch group (#434).

## [2.3.8] - 2026-10-07

### Changed

- Bumped `smol-toml` from 1.8.0 to 1.9.0 (#429).

## [2.3.7] - 2026-10-07

### Changed

- Bumped `source-map-js` from 1.2.1 to 1.2.2 (#430).

## [2.3.6] - 2026-10-07

### Changed

- Bumped `oxlint` from 1.85.0 to 1.86.0 (#424).

### Fixed

- A newly generated board report showed the browser's clock as its
  "Generated" time. It now shows the time the server stored, so it matches what
  the report history shows on a later visit.

## [2.3.5] - 2026-10-07

### Changed

- Bumped nine packages in the npm minor-and-patch group, with the generated
  Worker types regenerated to match (#427):
  - `@anthropic-ai/sdk` 0.128.0 → 0.131.0;
  - `better-auth`, `@better-auth/core` and `@better-auth/drizzle-adapter`
    1.7.6 → 1.7.7;
  - `@cloudflare/workers-types` 5.20260927.1 → 5.20261004.1 and `wrangler`
    4.141.0 → 4.147.0;
  - `@napi-rs/canvas` 1.0.9 → 1.0.10 and `pdfjs-dist` 6.3.289 → 6.4.299;
  - `@types/node` 26.6.3 → 26.6.4.

## [2.3.4] - 2026-10-07

### Added

- **Research notes for the Google Drive import (#290).**
  `docs/specs/2026-09-30-google-drive-import-research.md` records what Google's
  own documentation says, as read on 2026-09-30, about:
  - Drive permission levels and app review;
  - the file picker;
  - export size limits;
  - how long a connection's access lasts and how revoking it works.

  It backs the design decisions recorded on #290. Drive import itself is not
  built yet.

## [2.3.3] - 2026-09-30

### Changed

- Bumped `@cloudflare/workers-types` from 5.20260926.1 to 5.20260927.1 in the
  npm minor-and-patch group (#422).

## [2.3.2] - 2026-09-30

### Added

- **A privacy policy at `/privacy`, linked from every page's footer.** In plain
  language it covers:
  - what the site collects and why: accounts and sessions, optional Google
    sign-in, property verification, the association roster, the contact form,
    the board's AI tools and the administrative change log;
  - the cookies it sets, the service providers it uses and how long it keeps
    each kind of record;
  - the choices residents have, and Google's required Limited Use statement.

  The operator line and the voting, proxy and lot-record section follow
  official mode, as the contact page does. The page is also in the sitemap and
  gives Google's consent screen the privacy-policy link it asks for.

### Changed

- Google sign-in no longer stores the Google profile photo link, which the site
  never displays. It now keeps only name, email and Google's account ID.

## [2.3.1] - 2026-09-29

### Changed

- Bumped `@cloudflare/workers-types` from 5.20260925.1 to 5.20260926.1,
  `@types/node` from 26.6.2 to 26.6.3, and `wrangler` from 4.140.0 to 4.141.0
  in the npm minor-and-patch group, with the generated Worker types regenerated
  to match (#419).

## [2.3.0] - 2026-09-29

### Added

- **Sign in with Google, optionally.** Residents and board admins can sign in
  or register with their own Google account alongside email and password, and
  connect or disconnect Google from a new Account page. Google sign-in grants
  no homeowner or board access by itself: property verification and the roster
  still decide access, exactly as for a password account. The button appears
  only once the operator sets the `GOOGLE_CLIENT_ID` and
  `GOOGLE_CLIENT_SECRET` Worker secrets; without them nothing changes (#415).
- Signing in with Google asks for name and email only, never Drive access, and
  the site keeps none of Google's tokens. A Google account whose email matches
  an existing account is never merged into it silently: the person signs in
  with their password and connects Google from the Account page, which needs a
  recent sign-in and the same verified email. A Google identity already
  connected to another account cannot be moved, and the last way to sign in
  cannot be removed; a Google-only account can email itself a link to set a
  password first.

### Security

- Google identities whose email Google has not verified are refused before any
  account lookup, so they create no account and cannot reveal whether an
  address has one. Provider-token routes (`/api/auth/get-access-token`,
  `/refresh-token`, `/account-info`) now answer 404.

## [2.2.3] - 2026-09-28

### Changed

- Bumped the npm minor-and-patch group (#418): `@anthropic-ai/sdk` 0.127.0 →
  0.128.0, `@astrojs/cloudflare` 14.3.2 → 14.3.3, `astro` 7.3.3 → 7.3.5,
  `better-auth`, `@better-auth/core` and `@better-auth/drizzle-adapter` 1.7.5 →
  1.7.6, `@cloudflare/workers-types` 5.20260922.1 → 5.20260925.1, `prettier`
  3.9.8 → 3.9.9, `prettier-plugin-astro` 1.0.1 → 1.1.0, and `wrangler` 4.136.2
  → 4.140.0, with the generated Worker types regenerated to match.

## [2.2.2] - 2026-09-28

### Changed

- Bumped `@astrojs/react` from 6.0.6 to 7.0.0 in the astro-ecosystem group
  (#416).

## [2.2.1] - 2026-09-28

### Changed

- Bumped `oxlint-tsgolint` from 7.0.2002 to 7.0.2003 in the oxlint group
  (#417).

## [2.2.0] - 2026-09-27

### Added

- **Use recorded plat numbers to recognize Lots.** Board admins can record or
  correct a verified plat Lot number alongside its address, with evidence and
  audit history. Numbers appear throughout the roster and in exports, remain
  with the Lot through ownership and address changes, and cannot duplicate a
  number on another Lot, including a retired one. Unverified numbers stay blank.

### Changed

- Apply additive migration `0038` before deploying this release. It adds the
  optional plat-number field and its constraints; source-verified assignments
  are separate audited roster changes.

## [2.1.0] - 2026-09-27

### Added

- **Review and record an ownership transfer in one operation.** Board admins can
  select departing and incoming owners, retain other co-owners, and preview
  access, board-service, and voting consequences before confirming. The transfer
  records both sides and their consequences atomically, rejects stale previews,
  and preserves historical records and evidence in a shared audit correlation.

## [2.0.3] - 2026-09-27

### Fixed

- **Large voting registers no longer exceed the SQL parameter limit.** Ballot
  replacements and shared Person, proxy, and Lot Authority checks bind ID lists
  as JSON, supporting 150-entry registers while preserving retained ballot
  identities, validation errors, and atomic replacement behavior.

## [2.0.2] - 2026-09-26

### Changed

- **Meeting details use fewer database round trips.** A gated meeting lookup and
  one batch now load attendance, motions, and roll calls, with Person and Lot
  lookups limited to the selected meeting. Historical participants, frozen voting
  weights, and public proxy privacy remain intact.

## [2.0.1] - 2026-09-26

### Changed

- Marked ADR 0022 as implemented following completion of the permanent roster
  contract in v2.0.0.

## [2.0.0] - 2026-09-26

### Changed

- **The permanent roster is now the sole source of site access.** Verification,
  board administration, voting authority, and resident-name masking use the party
  roster throughout. The legacy access mode and compatibility mirrors are removed.
- **Migration 0037 requires a coordinated schema and Worker upgrade.** It renames
  Lots and Board Terms and removes obsolete roster tables while preserving the
  audit history and write freeze. Operators must preserve legacy notes and apply
  the migration with the matching Worker under the freeze; legacy rollback is no
  longer supported.

### Removed

- Retired roster backfill tools and legacy verification cleanup, schema, and
  compatibility code.

## [1.2.33] - 2026-09-25

### Changed

- **The agent-skill synchronizer is now the shared cross-repository
  script.** `scripts/sync-agent-skills.ts` is replaced by
  `scripts/sync-agents.mjs`, kept byte-for-byte identical across repositories
  and tested with `node --test scripts/sync-agents.test.mjs` in CI. The check
  command is now `npm run sync:agents:check`. Generated Codex agents carry
  their instructions as a readable multi-line string, and the read-only
  `code-reviewer` agent now runs in Codex's read-only sandbox.

## [1.2.32] - 2026-09-25

### Changed

- Updated Astro to 7.3.3, its Cloudflare adapter to 14.3.2 and React integration
  to 6.0.6, the Anthropic SDK to 0.127.0, and Drizzle ORM to 0.45.3.
- Updated Wrangler to 4.136.2, Workers types to 5.20260922.1, Node types to
  26.6.2, Drizzle Kit to 0.31.11, jsdom to 30.1.1, Prettier to 3.9.8, and
  its Astro plugin to 1.0.1; regenerated Worker types.

## [1.2.31] - 2026-09-25

### Changed

- Updated Oxlint from 1.83.0 to 1.85.0.

## [1.2.30] - 2026-09-24

### Security

- **Online voting now rechecks the resident roster when a ballot is cast.** A
  homeowner's direct and proxy voting authority comes from their current
  verified Person Link and Lot Authority, including the surviving Person after
  a duplicate record is consolidated. Election snapshots still decide which
  lots may vote and at what weight, while an ended account link or lost current
  authority now stops the cast at the mutation boundary.

## [1.2.29] - 2026-09-23

### Security

- **A document you cannot see now looks exactly like one that does not
  exist.** Opening a homeowner-only or board-only document's download link
  without the access for it answered _Forbidden_, which confirmed the document
  existed to anyone holding the link. It now answers _Not Found_, the same as a
  link to nothing. That matches how the site already treats every other hidden
  record. Someone signed out who follows a homeowner document link now sees
  _Not Found_, and signing in is still the way to reach it.

## [1.2.28] - 2026-09-23

### Changed

- What a signed-in caller may read now goes by one name everywhere.
  `AuthContext.role` was the phase-3 name for the access model's
  `contentTier`, and it is gone. The content and file routes, the member proxy
  route, the voting reads, the public pages and the header's account links now
  read `contentTier`. The guard test that keeps access checks off the tier now
  watches `contentTier`, since the compiler already rules out the old name.
  Nothing visible changes. Part of ADR 0022 phase 4 (#212).

## [1.2.27] - 2026-09-23

### Changed

- The caller's lots are now read under one name everywhere. `propertyIds` was
  the phase-3 name for what the access model calls `lotIds`, kept only so that
  phase could change what the value meant without also renaming it at every
  call site. It is gone. The member proxy route, the `/proxies` page and the
  header's account links now read `lotIds`. Nothing visible changes. Part of
  ADR 0022 phase 4 (#212).

## [1.2.26] - 2026-09-23

### Changed

- **The admin site decides who sees the board panels the same way the admin
  API does.** It used to go by the role stored on the account. Under the
  current access model that role is only a copy of the account's board grant,
  so it could lag behind: the panels could appear for someone whose every
  action would then be refused, or stay hidden from someone the API would
  allow. The site now asks the server what the signed-in account may do, and
  shows the panels only when the answer includes board access. It asks again
  on every sign-in, and shows the non-admin view until the answer arrives or
  if the answer cannot be read. Part of ADR 0022 phase 4 (#212).

## [1.2.25] - 2026-09-23

### Removed

- **The legacy _Homes & owners_ admin tab is gone.** Everything it did now
  happens on the audited roster:
  - adding and editing lots on the _Roster_ panel (v1.2.24)
  - owners, their contact details and who owns which lot, on the roster's
    people, contact and ownership tools
  - retiring a lot, instead of flipping its status

  The old per-lot and per-owner _notes_ stay in the database but no longer
  appear anywhere. Exporting them is a step in ADR 0022 phase 4 (#212). This is
  the third slice of that phase's first wave.

### Security

- **The admin lot pickers no longer receive owners' contact details.** The
  meeting, election, proxy, violation and dues panels listed lots through the
  legacy homes endpoint, which also returned every recorded owner's name, phone
  number and email. None of those panels used them. They now read a lot list
  carrying only each lot's address, unit, status and vote weight.

## [1.2.24] - 2026-09-23

### Added

- **The board can add and edit lots on the Roster panel.** Until now only the
  legacy _Homes & owners_ panel could record a new lot or change a lot's
  address, unit or vote weight. That was the last thing keeping it alive, and
  ADR 0022 phase 4 (#212) retires it. _Add a lot_ and the per-lot _Edit_ action
  now do both on the audited roster. A vote-weight change is recorded as a
  board decision taking effect today, with its old and new weight. An
  address or unit change on its own is recorded as a correction, and the
  record notes only that the address changed, never what it said.

  A lot's weight must still be at least 1. A lot that should not vote is
  retired, not given weight 0. Occasions that have already frozen their
  eligibility keep the weights they froze. If someone else changed the lot
  after you opened its editor, saving tells you to reload instead of quietly
  putting back the value they replaced.

## [1.2.23] - 2026-09-23

### Removed

- **The legacy Members panel is gone from the admin site.** Its one live
  action, revoking a homeowner's access, did exactly what the Access panel's
  _Unlink_ already does. Board members now revoke there, naming why the link
  is ending. Its approve/deny queue had received nothing since v0.10.0, and
  approving from it granted no access under the current model. This is the
  second slice of ADR 0022 phase 4 (#212).

  One behaviour goes with it: the old revoke refused an account that held
  Board Access and sent the board to the Board panel. The Access panel lets a
  board member end such a link, as it always has. Ending another account's
  System Administration still takes a System Administrator, and the last one
  still cannot be removed.

### Fixed

- **Ending a Person Link now keeps the legacy role mirror in step.** Revoking
  from the Access panel, or a homeowner ending their own link, left the old
  stored role and property links saying the account was still a homeowner.
  Nothing reads those for access today. But the site can still be switched
  back to the legacy model until phase 4 finishes, and that switch would have
  handed the access back. Both paths now clear the mirror in the same atomic
  write as the link ending. They do so only while the current model is live,
  a condition checked inside that write so a failed read cannot skip it.

## [1.2.22] - 2026-09-22

### Fixed

- **`npm ci` works again under npm 12.** npm 12 refuses dependencies fetched
  from a URL by default, and `xlsx` is pinned to the SheetJS CDN tarball, so a
  clean install failed partway through, after it had already emptied
  `node_modules`. A tracked `.npmrc` now sets `allow-remote=root`. That admits
  URL-pinned dependencies declared directly in `package.json`, which the
  lockfile's integrity hash still verifies, and still refuses any that arrive
  transitively. CI's older npm was never affected.

### Changed

- `docs/agents/module-map.md` said that recording a failed Board-grant
  re-validation as an Access Event was still waiting on a decision in #217.
  That was decided and shipped: `context.ts` records it through
  `revalidation-event.ts`. The same paragraph also claimed `derive.ts` was read
  only from `getAuthContext`, and misdated the deleted shadow layer.

## [1.2.21] - 2026-09-22

### Removed

- **The ADR 0022 shadow comparison is gone.** It computed the authorization
  model that was _not_ serving a request and recorded any disagreement, behind
  the `CUTOVER_SHADOW` switch, and `npm run shadow:sweep` did the same offline
  for every account. Production has served from the derived model since August,
  so there was nothing left to compare. This is the first slice of ADR 0022
  phase 4 (#212). It needs no schema change: the
  `cutover_shadow_mismatches` table stays until phase 4's migration drops it,
  and nothing writes to it any more.

  The board's roster preview no longer shows the two shadow-mismatch counts.
  Once that table is dropped, those counts would break the whole preview.

## [1.2.20] - 2026-09-22

### Changed

- **A dependency bump that moves `wrangler` is now actually tested.** CI checked
  the generated Worker types first and stopped there, so any Dependabot bump
  touching `wrangler` or `@cloudflare/workers-types` failed in about thirty
  seconds having run none of the lint, type, test, build or deploy checks — the
  drift hid whether the bump was otherwise sound. CI now regenerates those types
  up front, runs the whole suite against them, and reports the drift at the very
  end instead. The gate is no weaker: drift is still a red build, on every
  branch. It just says "commit the regenerated file" against a suite that ran,
  rather than stopping before the suite starts (#358).

  CI still does not commit the regenerated file back. That would mean giving
  write access to a job that has just run the install scripts of the package
  being bumped.

## [1.2.19] - 2026-09-22

### Changed

- `src/lib/admin.ts` described itself as write-only, which it has not been for
  about twenty read helpers. Corrected to say what it is: the board's reads and
  writes against `/api/admin/*`.

## [1.2.18] - 2026-09-22

### Security

- **The dues settings are no longer readable without signing in as the board.**
  `GET /api/content/dues` returned the dues blob — amount, due date, notes and
  payment-option links — to anyone who asked, whether or not the site was in
  official mode, while the **Dues** page itself only shows that information in
  official mode. Nothing sensitive was exposed, because the page publishes the
  same text once official mode is on and the board's panel was the endpoint's
  only caller. It was an open door onto a surface that is about to carry more:
  the same settings area is where per-home dues detail is heading.

  The read now lives beside the write it belongs with, at
  `GET /api/admin/dues`, and requires board access exactly as saving those
  settings already did. The public endpoint is gone.

### Removed

- `GET /api/content/dues`. It was a same-origin endpoint serving this site's own
  admin panel, not a published interface, and its one caller moved with it, so
  nothing outside the site should notice.

## [1.2.17] - 2026-09-22

### Changed

- `/ship` now adds each release's comparison link alongside the changelog
  section it writes. Nothing else maintained that block and no CI job checks
  it, which is how it fell 188 releases behind before the previous release
  regenerated it.

## [1.2.16] - 2026-09-22

### Fixed

- **Every version heading in this file links to its diff again.** The
  comparison links at the foot of the changelog stopped being maintained after
  0.3.15, so the 188 releases since then rendered as plain bracketed text
  pointing nowhere. The block is regenerated from the tags: each version now
  links to the comparison against the release before it, and `[Unreleased]`
  points at the current one rather than at v0.3.15.

## [1.2.15] - 2026-09-22

### Fixed

- **The glossary said a mistaken dues entry gets voided. It does not.**
  `CONTEXT.md` was written for lot records before the dues ledger shipped, and
  read as a whole it gave the wrong answer for half the record types it
  covers: **Voided Lot Record** described a record entered in error as voided
  and vanishing from the lot's own surface, while **Lot Record** offered "a
  dues balance" as an example of such a record. The ledger has no void at
  all — a mistake is corrected by a reversal, which appends the opposite entry
  and deliberately leaves both visible to the board and to the homeowner.
  Those are opposite answers to "what does the homeowner see afterwards".

  **Voided Lot Record** is now scoped to violations and says that only a
  record type which has a void may be voided, pointing at reversal for the
  ledger. **Lot Record** names a Dues Ledger Entry rather than a balance,
  since the balance is derived from the entries and is never stored. **Lot
  Record Event** now records that only a violation has states to move between
  or a void to register, matching the constraint migration `0036` added.

  **Review Flag** listed "Automatic reversal" among the words to avoid for it,
  written when reversal named nothing real. It now says "Automatic rollback",
  so the two senses no longer collide.

### Added

- Four terms the dues ledger put on a homeowner-facing page with nothing in
  the glossary to fix the words: **Dues Ledger Entry** and its four kinds,
  **Balance**, **Opening Balance**, and **Reversal**. **Opening Balance** is
  the one a homeowner already reads as "balance brought forward"; it is
  recorded as deliberately undated, because the day it would need is the first
  day of the reader's own authority rather than the date of any entry
  (ADR 0025, #387).

## [1.2.14] - 2026-09-21

### Changed

- Bumped `oxlint-tsgolint` from 7.0.2001 to 7.0.2002 in the oxlint group
  (#385).

## [1.2.13] - 2026-09-21

### Added

- **Homeowners can see what their lot owes.** The **Lot records** page now
  leads with the balance for each home you hold, followed by the entries
  behind it — every charge, payment, adjustment and correction, in date order,
  each carrying the balance after it. A ledger you cannot follow line by line
  is one you cannot check against your own bank statement, which is the point
  of showing it.

  The page is now organized by home rather than by record type. If you hold
  two, you get two balances and two histories; a single merged figure would be
  true of neither. A credit is called a credit rather than shown as a negative
  amount owed.

  Entries from before you owned the home are not itemised — they are not
  yours to read — but they are not dropped either, because the balance is what
  the lot owes, not what you were billed. They are gathered into one
  "balance brought forward" line, so the figure is always the whole one. A
  home with nothing posted to it says so, rather than showing an empty box,
  and so does a home whose earlier entries settle to nothing.

  Still off unless both **Official mode** and **Lot records** are on (ADR
  0025, #295).

### Changed

- The words used for a charge's category, a payment's method, and an entry's
  kind now come from one place, so the board's screen and the homeowner's page
  cannot describe the same entry differently.

## [1.2.12] - 2026-09-20

### Added

- **A screen for the dues ledger, which says what a correction will do before
  it does it.** The admin panel gains a **Dues ledger** tab: post a charge, a
  payment, or an adjustment against a lot; post one assessment to every active
  lot at once; and reverse an entry that was wrong.

  Nothing here can be edited or deleted, so the panel is built around that
  rather than around an undo. Reversing states the exact amount it will post,
  that both entries stay on the record, that the homeowner sees both, and that
  it cannot be undone — before the button is pressed. A running balance is
  shown in words, and it says whose balance it is, so the association's total
  is never mistaken for one home's.

  Amounts are typed in dollars and stored as whole cents, with the conversion
  done digit by digit rather than through a decimal number, so no cent is ever
  lost to rounding. Blank is refused rather than read as zero, zero is refused
  as not being an entry at all, and more than two decimal places is refused
  rather than quietly rounded away.

  Still off unless both **Official mode** and **Lot records** are on, and
  homeowners still cannot see any of it — their view comes next (ADR 0025,
  #295).

## [1.2.11] - 2026-09-20

### Added

- **The board can now record what a lot owes and what it has paid — once lot
  records are switched on.** Charges, payments, adjustments, and the one
  correction the ledger has: reversing an entry. There is no edit and no
  delete, by design. A mistake is corrected by recording its reversal, so the
  history reads as what happened rather than as what someone tidied it into,
  and the balance is always the sum of the entries rather than a number kept
  alongside them.

  One assessment can be posted to every active lot at once. Re-running it is
  safe: lots that already have it are left alone, and a lot added since the
  first run still receives it.

  Money is handled as whole cents throughout. A blank amount is refused rather
  than treated as zero, a fraction of a cent is refused, and an amount too
  large to be a whole number of cents is refused as a slipped decimal point. An
  online payment cannot be typed in by hand — it exists because the payment
  provider confirmed it, and one entered by hand would never reconcile.

  Still no screen for any of this, no homeowner view, and no online payments
  (ADR 0025, #295).

## [1.2.10] - 2026-09-20

### Added

- **The groundwork for a dues ledger, and nothing that can be seen or written
  yet.** Each lot gains a ledger of charges, payments, adjustments and
  reversals, stored in whole cents and never in fractions. A balance is always
  the sum of the entries rather than a number kept alongside them, so it cannot
  quietly disagree with them: a positive balance is owed, a negative one is a
  credit the association holds.

  Nothing is ever edited or deleted. A mistake is corrected by recording its
  reversal, and a real-world credit such as a waiver is recorded as an
  adjustment, so the history reads as what happened rather than as what someone
  decided it should look like afterwards.

  What a homeowner will eventually read is decided here too: they see the
  entries from their own period of ownership, and everything before that is
  shown as a single opening figure rather than being dropped. A balance with
  the earlier part missing would be worse than no balance at all — the point of
  the line is that the number is whole.

  There is no board entry screen, no homeowner view, and no online payment
  yet — those follow. This release only creates the storage and the reading
  rules (ADR 0025, #295).

### Fixed

- A safeguard that checks the AI assistant can never reach a lot's private
  records was only half working: one of its two checks had a typo that made it
  match nothing, silently, since it was written. The half that was working is
  what had been holding the line. Both halves now work, confirmed by deliberately
  planting a violation and watching the check fail.

## [1.2.9] - 2026-09-20

### Added

- **A homeowner can now see the records kept for their own lot — once the board
  turns it on.** A new **Lot records** page shows the violations recorded
  against the lots you hold: what was observed, when, and where it stands. It
  appears in your account links only when the board has switched the feature
  on, and the page does not exist at all until then.

  Who sees what follows the ownership record rather than anything the page
  decides. Everyone who holds a lot sees the same records, whether that is two
  spouses or a company's representatives — nothing here is addressed to one of
  them privately. The records shown are the ones from your own period of
  ownership, so someone who has just bought a home does not read what the
  previous owner's period produced, and someone who has sold sees nothing. The
  board's private notes never leave the board's screen, and a record the board
  voided disappears from your view while staying in theirs.

  Anyone who has not verified their property is pointed at verification rather
  than shown an empty page, and the page is marked private and uncacheable,
  because it is the most personal page on the site (ADR 0024, #291).

### Fixed

- **A homeowner whose duplicate record had been merged into another would have
  seen an empty page** instead of their lot's records — the merge marks the
  duplicate without moving what it owns, and the page and the sign-in check
  disagreed about which record was theirs. They now agree.

## [1.2.8] - 2026-09-20

### Added

- **A screen for the board's lot records, which says so plainly when the
  feature is off.** The admin panel gains a **Lot records** tab. With the
  feature switched off — which is how it ships — the tab explains what lot
  records are, that they belong to one lot rather than to the association, and
  which two switches have to be on before anything can be recorded, and offers
  no way to record anything.

  With it on, the board can record a violation against a lot, mark it cured,
  close it, reopen it, correct its wording, and void one entered by mistake.
  Every row is headed by the home's address rather than an internal id, and
  every button on a row names the row it acts on, so "Void" in a long list is
  never ambiguous. Board notes are marked as board-only where they appear.
  Voiding explains itself before it acts — it cannot be undone, the record stays
  visible to the board, and it disappears from the lot's own view — and asks for
  a reason from a fixed list. Each record's history can be opened in place,
  showing what happened, when, and who did it (ADR 0024, #291).

### Fixed

- **A list of one lot's records could briefly appear under another lot's
  heading.** If a change was saved at the same moment the lot filter was
  changed, whichever answer arrived last won, even if it was the older
  question. The filter is now locked while a change is being saved, and a
  slower answer can no longer overwrite a newer one.
- **A failed read no longer reports "no violations recorded".** When the
  records cannot be read, the panel says so and hides both the empty message
  and the entry form, rather than making a claim about a home that nobody
  checked.

## [1.2.7] - 2026-09-20

### Added

- **The board's data entry for a lot's own violation records, still switched
  off.** Building on the previous release's groundwork, the site can now record
  a violation against one lot, move it through its life — cured, closed,
  reopened — correct its wording, and void one entered by mistake. Nothing is
  ever deleted: a voided record stays visible to the board, disappears from the
  lot's own view, and cannot be resurrected or edited afterwards. Voiding
  requires a reason chosen from a fixed list rather than typed, so the log stays
  reportable and free of anything written about a person.

  Every one of those acts leaves one entry in the record's history, recording
  who did it, when, and why, and the entry and the change are written together —
  if the change is refused, no history is invented for it. A change attempted
  while the feature is being switched off is refused outright rather than half
  applied.

  There is still no screen for any of this and no way for a homeowner to see
  anything: the board's panel is the next step, and both the **Lot records**
  switch and official mode must be on before any of it exists (ADR 0024, #291).

### Fixed

- The permission matrix, which checks every API route against every kind of
  caller, was seeding only two of the site's three feature switches. A route
  behind the third answered "not found" before its permission check ever ran,
  which the matrix accepted — so such a route could pass without its permissions
  being tested at all. It now seeds every switch.

## [1.2.6] - 2026-09-20

### Added

- **The groundwork for a lot's own private records — dues balances and
  violations — is in place, and nothing about it is switched on.** A record that
  belongs to one lot rather than to the association has a different audience
  from anything the site has held before: not a sensitivity level that every
  member shares, but the people who hold that one lot, decided from the
  ownership roster on every request. This release adds the database tables for
  the first record type, the module that reads them, and a new **Lot records**
  switch in Site Settings that is off and does nothing yet. No page, no admin
  screen, and no API can reach any of it.

  What the reading rules will be, once there is something to read: co-owners and
  an organization's representatives all see the same records, because the
  audience is the lot and not a named person. Detail is limited to the reader's
  own period of ownership, so a buyer sees the lot's running balance but not the
  seller's itemized history, and someone who sells loses access at transfer. A
  record entered in error is voided rather than deleted — it stays visible to
  the board and disappears from the homeowner's view. None of these records can
  reach the AI assistant's search index, which is enforced by a test rather than
  by a convention.

  The **Lot records** switch will require official mode to be on as well, and
  both must be on for anything to appear. It travels through the same audited,
  one-at-a-time path the official-mode and live-voting switches use, so turning
  it on will leave a record of who did it and when. Turning it on before the
  records are loaded and checked would show homeowners wrong balances, which is
  worse than showing none (ADR 0024, #291).

### Fixed

- The site-settings save path's test coverage now derives from the list of
  feature switches rather than naming them, so a switch added later is covered
  against a stale browser tab reverting it from the moment it exists.

## [1.2.5] - 2026-09-20

### Changed

- **The designs for per-lot private records and the dues ledger are accepted.** ADR 0024 (Lot
  Records are a per-Lot private audience, not a fourth content tier) and ADR 0025 (an append-only
  per-Lot dues ledger with payments reconciled from verified provider events) move from Proposed to
  Accepted, and the ADR index drops their "proposed" marks. The board answered the policy questions
  on 2026-09-18 and the previous release made the documents match those answers; the maintainer's
  acceptance was the one gate left, so per-owner records (#291) and online dues payments (#295) can
  now be built from these designs. Nothing about the designs themselves changes: both features stay
  behind their own flags and ship dark, and the ledger's fee behaviour still waits on figures read
  from the association's executed collection policy, which is evidence rather than a decision.

## [1.2.4] - 2026-09-20

### Changed

- **The designs for per-lot records and the dues ledger now record the board's answers instead of
  asking the questions.** ADR 0024, ADR 0025, and the paper ballot receipt design each carried an
  "Open questions for the board" section the board had already answered (minutes 2026-09-18). Each
  is now a "Board decisions" section, and the design text that deferred to those questions states
  what was decided. Three answers change what the designs say rather than confirming it: Stripe
  with ACH as the default method is the chosen payment provider, which ADR 0025 had deliberately
  left to the board; a partial payment must apply in the association's adopted order — attorney
  fees, then fines, then late fees and interest, and lastly assessments — which is a new constraint
  on the ledger taken from the association's collection policy rather than a restatement of the
  design; and the pre-certification dispute window is board practice, not something the site
  enforces. ADR 0025 also now states that the association is self-managed, so the
  previous-management owner portal in the document corpus is historical rather than current. The
  collection policy's fee figures are not legible in the corpus and are not invented here, and both
  ADRs remain Proposed (#374).

## [1.2.3] - 2026-09-19

### Changed

- Updated `oxlint` to 1.83.0 (#368).

## [1.2.2] - 2026-09-19

### Changed

- Updated Better Auth to 1.7.5 (`better-auth`, `@better-auth/core`, `@better-auth/drizzle-adapter`)
  and `@cloudflare/workers-types` to 5.20260915.1 (#369).

## [1.2.1] - 2026-09-19

### Fixed

- **The offline document OCR job can no longer pick up documents that were left out of the search
  index on purpose.** It selected its work as "every PDF whose conversion is marked unsupported",
  which quietly treated that mark as meaning "should be indexed". Fourteen preliminary monthly
  financial reports, superseded by the final board copies, have no search twin because the corpus
  build excluded them deliberately — so giving them an accurate "Not searchable" badge in the admin
  Documents panel, an otherwise sensible thing to do, would have made them the job's default work
  list and indexed superseded figures alongside the real ones. Those documents are now named and
  refused by the job whatever their status, the refusal is reported on every run rather than
  assumed, and a new `--only=` flag scopes a run to named documents without being able to override
  the exclusion. Nothing is re-indexed by this change; it makes the badge correction safe to do
  later (#278).

## [1.2.0] - 2026-09-18

### Added

- **A homeowner can now check that their paper ballot was received.** Beside each recorded
  election on the elections page, a verified homeowner sees, for each lot they held **on that
  election's date**, whether the lot is recorded as having returned a ballot. It never shows what
  any ballot said, and never says anything about a lot the reader did not hold. Where no ballot is
  recorded, the page says so plainly and points the homeowner at the board, because a missing
  record is a real state to dispute rather than an error; where the board has not yet entered the
  register at all, it says that instead, so an unkeyed election does not tell everyone "not
  recorded". On a certified result the note adds that correcting it means the board must uncertify
  it first. A homeowner who held no lot on the date sees one neutral line, which reveals nothing
  about any lot. Which lots count is decided on the election's date, not today, so someone who
  sold afterwards still sees the ballot that was their act, and a buyer learns nothing about the
  seller's participation. Any page carrying a receipt is marked private and uncacheable.
- **The board's Elections panel spells out how to correct a missed paper ballot.** A new "If a
  homeowner reports a missing paper ballot" section gives the four steps: verify against the
  physical ballots, uncertify first if the result is certified, add the lot to the register and
  re-enter tallies if the recount needs it, then certify again and re-grant board access. The
  uncertify confirmation now names both this and the challenge procedure, and warns that
  uncertifying ends the board access the certified terms qualified — which never comes back on its
  own (#302).

## [1.1.3] - 2026-09-18

### Fixed

- **Correcting one lot on a recorded election's ballot register no longer disturbs the rest of
  it.** Recording ballots replaced the whole register by deleting it and re-inserting every row,
  so adding a single missed lot gave every other ballot a new identity and a new recording time.
  Two things quietly depended on those: an open review flag pointing at a ballot lost its
  reference, erasing the evidence trail on the very election under review; and because a
  backdated ownership transfer looks for activity by when a ballot was recorded, the next such
  transfer flagged every ballot in the election instead of the one genuinely recorded in the
  window. A lot that stays on the register now keeps both, a lot the board adds is timed to the
  correction that added it, and a lot dropped from the register is still removed. Two board
  members submitting the same correction at once now converge on one row rather than failing on a
  database error. Recording ballots behaves the same from the outside — it is still a full
  replacement, with the same responses and the same protection against a competing certify or
  void (#302).

## [1.1.2] - 2026-09-18

### Changed

- Bumped the `devalue` transitive dependency from 5.8.1 to 5.9.2.

## [1.1.1] - 2026-09-18

### Changed

- Bumped the `@cloudflare/workers-types` dev dependency from 5.20260911.1 to 5.20260914.1 and
  `wrangler` from 4.131.1 to 4.131.2.

## [1.1.0] - 2026-09-17

### Added

- **Turning `officialMode` or `liveVotingEnabled` on or off is now a recorded, deliberate act.**
  Each gate has its own toggle in Site Settings, which sends the value the form loaded as the
  expected current value. If someone else changed it first the save is refused with a conflict
  message rather than applied, and every successful change appends a row to the new append-only
  `setting_changes` table naming the key, the old and new values, the acting account, and the
  time.

### Fixed

- **A stale Site Settings tab can no longer silently revert a feature gate.** Saving the form
  used to write back the whole settings blob, including the gate values the tab loaded with, so
  an unrelated edit to the tagline could turn official mode or live voting back off — or on. The
  save now preserves whatever the gates are at the moment it lands, inside the write itself, and
  a first-ever save writes the gates' defaults whatever the request says. Reported as #363 while
  drafting ADR 0024, which needs the same mechanism for its own flags.

### Migration

- `0033_setting_changes.sql` adds the `setting_changes` table and its index. **It is not safe in
  either order**: deployed ahead of the migration, the gate transition fails and the settings save
  can no longer change a gate either, leaving no way to turn live voting off. Apply it before this
  version is deployed. It was applied to production on 2026-09-17, before merge.

## [1.0.22] - 2026-09-17

### Added

- **Designs for three board-approved features, none of them built yet.** The board approved all
  three at its 2026-08-11 meeting.
  - **ADR 0024 (proposed, #291):** per-Lot private records such as dues balances and violations
    become their own audience, scoped by Lot Authority inside the query and gated by a new
    default-off `lotRecordsEnabled` flag alongside `officialMode`.
  - **ADR 0025 (proposed, #295):** an append-only per-Lot dues ledger in integer cents, and online
    payments where the provider is an adapter. A payment is credited only from a verified provider
    event, deduplicated by both event and effect, with its own `onlinePaymentsEnabled` flag and a
    daily reconciliation job. The provider remains the board's choice.
  - **ADR 0026 and the paper ballot receipt spec (#302):** a lot's holders on the election date
    may see whether that lot's paper ballot was recorded, and nothing more. The board corrects a
    missed ballot before certification, or after uncertifying.

## [1.0.21] - 2026-09-17

### Added

- **The admin Elections panel shows the board's challenge procedure.** A collapsible "If a result
  is challenged" block sets out the procedure the board decided on 2026-08-11 (#303): recount
  first; if the recount matches and the challenge was only about the count, the result stands;
  otherwise the board votes on a motion to void, uncertifying first when certified, and the same
  motion decides whether the new election is held on the site or on paper. The void and uncertify
  confirmations now point at it.

### Fixed

- **Documentation no longer claims a conducted election cannot be recounted.** ADR 0017's
  analysis of an increment-only tally is marked superseded by ADR 0020, whose retained,
  identity-unlinked choice rows let the aggregate be recounted deterministically; what still cannot
  be done is adjudicating an individual ballot. `docs/agents/voting-and-ballots.md` gains a
  "Recount and challenge" section recording both facts and the procedure.

## [1.0.20] - 2026-09-16

### Changed

- **`/handoff` and `/lets-go` work without the Proton Drive desktop client.** Proton ships no
  Linux sync client, so on that machine `HANDOFFS_DIR` is a local mirror that both skills pull from
  and push to the cloud `Handoffs` folder through the `proton-drive` CLI at each point the map or a
  document is read or written. Downloads replace a stale local copy and uploads create a new cloud
  revision, so neither transfer can stall on a conflict prompt. The helper script also accepts
  `HANDOFFS_DIR` alongside the older `HANDOFF_DIR`, and names the pull command when the mirror
  folder holds no map yet.

## [1.0.19] - 2026-09-16

### Changed

- Bumped the `wrangler` dev dependency from 4.131.0 to 4.131.1 and regenerated
  `worker-configuration.d.ts` for it (dependabot, #356).

## [1.0.18] - 2026-09-15

### Added

- **Hand a session between computers through Proton Drive with `/handoff` and `/lets-go`.**
  `/handoff` now writes its document into the Proton Drive `Handoffs` folder instead of the OS
  temporary directory, registers it as this repository's active handoff in `handoff_map.json`, and
  runs `end-session` to close out the session. `/lets-go` on the other computer reads the map,
  resumes from the document, and clears the entry. A shared helper script reads and writes the map
  identically on Windows and Linux.

### Changed

- **`/handoff` alerts on work that has not reached `main`.** Before writing and again after
  `end-session`, it reports uncommitted files, unpushed or unmerged branches, stashes, and open PRs
  across the checkout and the private companion, flagging what exists only on the current machine.
  `end-session` recognizes when `/handoff` invoked it rather than asking for a handoff in return.

## [1.0.17] - 2026-09-14

### Security

- **Require explicit confirmation for high-impact production mutations by agents.** Claude Code's
  project hook now returns deploys, remote D1 writes, secret changes, destructive imports, and
  other non-read-only Wrangler operations to an interactive permission prompt while leaving local,
  dry-run, and read-only checks unattended. The single production environment and the accepted
  code-agent credential trust boundary are documented without requiring a separate vault.

## [1.0.16] - 2026-09-14

### Security

- **Harden the protected `main` branch against direct and destructive updates.** The active,
  empty-bypass ruleset now requires every change to arrive through a pull request, blocks force
  pushes and branch deletion, and retains the strict build, changelog, CodeQL, and code-quality
  gates. The documented secret-scanning posture now also records GitHub's current generic-pattern
  eligibility limit for this user-owned repository.

## [1.0.15] - 2026-09-14

### Security

- **Replace script `'unsafe-inline'` with a fresh per-response CSP nonce.** Every script rendered
  by Astro now receives the matching nonce, and Cloudflare documents that JavaScript Detections
  copies the response-header nonce to scripts it injects later at the edge. This restores strict
  script injection protection without disabling the live bot-detection signal; the primary-source
  compatibility research is recorded under #335.

## [1.0.14] - 2026-09-14

### Changed

- Bump `prettier-plugin-astro` from 0.14.1 to 1.0.0 and apply the new formatter output across the
  Astro pages (#352).

## [1.0.13] - 2026-09-14

### Changed

- Bump `@anthropic-ai/sdk` to 0.125.0, `@astrojs/cloudflare` to 14.3.1, Astro to 7.3.2,
  `@better-auth/core`, `@better-auth/drizzle-adapter`, and `better-auth` to 1.7.4, and React and
  React DOM to 19.3.0 (#351).
- Bump `@cloudflare/workers-types` to 5.20260911.1, `@napi-rs/canvas` to 1.0.9, `@types/node` to
  26.5.1, `@types/react` and `@types/react-dom` to 19.3.0, and Wrangler to 4.131.0; regenerate the
  compatibility-date-aligned Worker bindings (#351).

## [1.0.12] - 2026-09-12

### Changed

- The private companion's `handoffs/` directory is now `session-history/`, and
  `end-session` names it accordingly. The old name read as "where handoffs
  live", which is how a handoff came to be filed there in the first place;
  nothing new belongs in it, because the `handoff` skill writes the current one
  to the OS temporary directory. Companion-side only apart from the skill text.

## [1.0.11] - 2026-09-12

### Changed

- The `end-session` skill no longer writes the handoff document. The `handoff`
  skill owns that, including where it goes — the OS temporary directory, not the
  workspace and not the private companion. The two had drifted into contradicting
  each other, and an end-session pass duly filed a handoff in the wrong place.
  `end-session` now treats `private/handoffs/` as history, points at `handoff`,
  and notes that `handoff` is user-invocable only, so it has to be requested
  rather than called.

## [1.0.10] - 2026-09-12

### Changed

- Bump `@cloudflare/workers-types` to 5.20260908.1, `@types/node` to 26.5.0, and
  `wrangler` to 4.129.1 (#347). The wrangler bump regenerates
  `worker-configuration.d.ts`, which Dependabot cannot do itself, so the
  generated types were refreshed by hand to clear the `types:worker:check` gate.

## [1.0.9] - 2026-09-12

### Changed

- Bump `oxlint` from 1.81.0 to 1.82.0 (#346).

## [1.0.8] - 2026-09-12

### Changed

- `SECURITY.md` now says owner names, emails, and phone numbers are never in the
  **tracked tree**, and names the CI gate that enforces it, rather than claiming
  they are never in committed files. The narrower statement is the one that is
  true on every reading and is machine-checked on each change;
  `npm run lint:fixtures` has failed CI on a non-synthetic phone number or email
  address in the tree since v0.18.6.

## [1.0.7] - 2026-09-09

### Changed

- Record migrations `0030` through `0032` as applied to production. The
  applied-to-production ledger in `docs/agents/migrations.md` stopped at `0029`,
  and the deployment-ordering note for `0030` still read as an instruction rather
  than a record of an ordering that was honoured. Documentation only.

## [1.0.6] - 2026-09-09

### Fixed

- **`test/unit/sync-main.test.ts` no longer fails at random during a local
  `npm test` on Windows.** Every failure was a 5-second timeout, never a wrong
  assertion, and only in the cases that build real Git repositories — each drives
  around two dozen real `git` subprocesses, which already used 1–2 seconds of that
  budget on an idle machine and routinely blew through it when ninety-odd test
  files ran in parallel. Those cases now get a timeout that reflects what they do,
  spawn roughly half as many subprocesses, and run outside jsdom, which they never
  needed. They are also pinned against the developer's own Git configuration,
  which could previously change what they exercised. Three of three full runs
  failed before the change; four of four passed after (#336).

## [1.0.5] - 2026-09-09

### Added

- A `ballots_property_id_idx` index, in migration `0032`. Every index the table
  carried led with the election, so the two places the roster looks up a lot's
  ballots when it changes hands had nothing to search. This is the sibling
  `0031` deliberately left for later (#340); with it the roster's
  transfer-effects work no longer scans a table anywhere. Additive, and safe to
  apply before or after this release deploys — `0031` and `0032` are expected to
  be applied together.

## [1.0.4] - 2026-09-09

### Changed

- **The board's Resolutions panel now loads its motion picker in one request
  instead of one per meeting.** Citing the motion that adopted or superseded a
  resolution needs a list of every motion on record, and the panel built that on
  every mount by fetching the meeting list and then the full detail of each
  meeting that had motions. A new `GET /api/admin/meetings?motions=all` returns
  the flat list directly. Board members see exactly the same options in the same
  order; only the number of round trips changed (#237).

### Added

- Two database indexes, `member_attendance_property_id_idx` and
  `member_votes_property_id_idx`, in migration `0031`. Both tables' existing
  unique indexes lead with the meeting or motion, so neither could serve a lookup
  that knows only the lot — which is what the roster asks three times over when a
  lot changes hands. The migration is additive and safe to apply before or after
  this release deploys (#237). `ballots` has the same shape and is deliberately
  left for later (#340).

## [1.0.3] - 2026-09-09

### Changed

- Bump the transitive `smol-toml` dependency from 1.7.0 to 1.8.0 (#339).

## [1.0.2] - 2026-09-09

### Changed

- Bump `@cloudflare/workers-types` from 5.20260905.1 to 5.20260906.1 (#331).

## [1.0.1] - 2026-09-09

### Fixed

- The end-session skill locates this project's memory from the active harness or
  existing local directories on Windows and Linux, then reads the memory index
  before updating a file. It no longer assumes one workstation's path or filenames
  (#317).

## [1.0.0] - 2026-09-09

### Changed

- Upgrade Better Auth to 1.7.3 and move auth throttling to atomic D1 counters,
  allowing Dependabot updates again (#316, #260). Apply additive migration `0030`
  before deploying. Existing account and session columns are unchanged.
- Use the matching `auth` CLI for auth schema generation.
- Store single-use auth verification tokens in D1 for atomic consumption;
  password reset links issued before the upgrade must be requested again.

## [0.18.26] - 2026-09-09

### Changed

- `SECURITY.md` now records why the script policy still permits inline scripts, rather than leaving
  it as an unexplained gap: the attempt to remove it and what defeated it, that a partial version is
  not possible, and the reasoning for accepting the residual — no injection point exists in the
  application today, so what is forgone is insurance against a future mistake, while the control
  that would have to be disabled to gain it is working now. Also names the two things that would
  reopen the decision.

## [0.18.25] - 2026-09-09

### Reverted

- **Restored `'unsafe-inline'` in `script-src`, undoing v0.18.24.** Cloudflare's bot-detection
  feature injects a small script into every page at the edge, after the site has finished
  rendering, and that script embeds a different request identifier every time — so it can never be
  covered by the per-script hashes the stricter policy relies on. The browser blocked it on every
  page view: no visible breakage, but a console error for every visitor and a weakened bot control,
  which is a bad trade for the protection gained. Adding `'unsafe-inline'` back alongside the hashes
  is not an option — browsers ignore it whenever a hash is present — so the policy returns to its
  previous form until the injection is turned off at the edge.

## [0.18.24] - 2026-09-09

### Security

- Moved page Content-Security-Policy generation to Astro to authorize inline scripts
  by hash, with a restrictive fallback for non-page responses. This change was
  reverted in 0.18.25 after production verification found a conflict with
  Cloudflare's injected JavaScript Detections probe.

## [0.18.23] - 2026-09-09

### Fixed

- `.dev.vars.example` now lists `BOOTSTRAP_SECRET`, which `SETUP.md` documents and the app declares
  but the example file omitted, so a new operator could not see that it exists.
- Corrected a comment in `src/ambient.d.ts` claiming `CUTOVER_SHADOW` was removed at the phase-3
  flip. It is still read on every request; removing it is phase-4 work (#212).
- `SECURITY.md`'s automated-safeguards list named only Dependabot and CI. It now also names CodeQL,
  secret scanning with push protection, and what the `main` ruleset actually requires — verified
  against the live ruleset rather than described from memory.

## [0.18.22] - 2026-09-09

### Security

- **Forced `sharp` to the patched 0.35.4 through the existing miniflare override**, closing the last
  open Dependabot alert (a high-severity libheif issue). Dependabot could not fix this one itself:
  every Cloudflare tool in the tree — the Vite plugin, the Workers test pool, and wrangler — pins
  miniflare to an exact `sharp` version, so the available update path kept resolving backwards. The
  override that already existed for this dependency was simply pointing at what used to be the safe
  version. The Workers/D1 suite, the unit suite, the build, and the deploy dry-run all pass on
  0.35.4.

## [0.18.21] - 2026-09-09

### Security

- Bumped `js-yaml` from 4.3.1 to 4.3.2, fixing a high-severity advisory where `maxTotalMergeKeys`
  did not bound CPU use for empty merge sources (#327).

## [0.18.20] - 2026-09-09

### Security

- Bumped `svgo` from 4.0.2 to 4.1.0, fixing two advisories in its `removeScripts` plugin — one high
  (executable links passed through namespace and content handling) and one moderate (incomplete
  sanitization of executable HTML in SVG `foreignObject`) (#326).

## [0.18.19] - 2026-09-09

### Added

- **ADR 0023 records the issue-tracking model** — two trackers routed by the content of an issue's
  body rather than its topic, the project board as a view over both with the issue itself as the
  record, and the fixed Gate vocabulary. The rule was already followed and already written down as
  instructions; what was missing was the reasoning, which is what makes it possible to tell whether
  a future change respects it. `docs/agents/issue-tracker.md` remains the how-to and now points at
  the ADR. Closes #304.

## [0.18.18] - 2026-09-09

### Security

- **Every GitHub Action is pinned to a commit SHA rather than a moving tag.** A release tag can be
  re-pointed at different code by whoever controls the action's repository, and the next push would
  run it — and this project's CI has repository write, since the version workflow pushes release
  tags. Both `v7` majors resolved to exactly the releases they claimed, so nothing about what runs
  changed; what changed is that it can no longer change without a commit here. Dependabot still
  proposes updates and rewrites both the SHA and its version comment.

## [0.18.17] - 2026-09-09

### Security

- **Sign-in and sign-up no longer reveal whether an email address has an account here.** Better
  Auth answers differently for a taken address, an existing-but-unverified account, and a wrong
  password, and both forms passed those messages straight through — so anyone could type a
  neighbour's address and learn whether they are a member of this site. Every sign-in failure now
  shows the same wording, and so does every sign-up outcome. The admin sign-in page was already
  written to be uniform, but the server's message was overriding its copy; it no longer can.
- Signing up with an address that already exists but has never been confirmed now quietly sends a
  fresh verification link, so the unchanged "check your email" message is true for the person it
  most often belongs to — someone who registered, missed the email, and tried again. Whether that
  resend succeeds is never shown, because that would reopen the same question from the other side.

## [0.18.16] - 2026-09-09

### Fixed

- **A Turnstile outage no longer turns a gated form into an error page.** If Cloudflare's
  verification endpoint was unreachable or answered with something that was not JSON, the failure
  escaped as a `500` from routes whose contract is a `400` for a failed captcha. An unreachable
  verifier is now treated as an unverified token, so the form says "complete it again and retry"
  as it does for any other captcha failure. A verification response whose `success` field is not
  the boolean `true` is also no longer accepted.
- **Editing a document that does not exist now says so.** `PATCH /api/admin/documents` updated by
  id without checking, and answered `204`, telling the board their change had been saved when
  nothing was. It answers `404` instead.
- **Malformed JSON to the site-settings and dues endpoints answers `400`, not `500`**, matching
  every other admin route.

### Security

- **The AI assistant's conversation history is bounded in size, not just in turn count.** The
  ten-turn cap limited how many turns were scanned but not how large they were, so a board caller
  could hand the pseudonymization pass an arbitrarily large payload. History is now held to a
  character budget spent newest-first, enforced by dropping whole turns — never by trimming inside
  one, which could cut a resident's address or phone number in half and let the unmasked fragment
  through.

## [0.18.15] - 2026-09-09

### Security

- **The middleware backstop and the write freeze now classify the path the request is actually
  routed to.** Astro decodes a percent-encoded pathname before matching a route, so
  `/api/%61dmin/roles` reaches the admin handler — but both classifiers read the raw URL, so the
  middleware saw an unnamed path and the freeze put `/api/%6dember/proxies` in the mutations class,
  leaving homeowner reads live through a freeze that is meant to stop them. No request was ever
  authorized that should not have been, because every route's own guard answered regardless; what
  was bypassable is the second layer that exists for a route shipped without its guard. Decoding is
  repeated to the same depth Astro uses, so a doubly-encoded path cannot slip through the same gap
  one level down.

## [0.18.14] - 2026-09-09

### Security

- **The homeowner verification request now answers before it does any roster work, closing a timing
  oracle.** `/api/verify/request` returns one identical body for every outcome — match, unknown
  address, unmatched name, ambiguous name, rate limit — but it did not take the same amount of time
  to say it: a match paid for an email or SMS send plus several KV writes first, an unknown address
  returned after a couple of database reads, and a rate-limited caller returned fastest of all. The
  latency alone told an attacker which outcome they had hit, which is exactly what the identical
  body exists to prevent. The rate-limit check, the roster lookup, and the send now all run after
  the response is produced, so every path answers at the same point.

## [0.18.13] - 2026-09-08

### Security

- **Ending a Person Link can no longer strip a System Administrator's access unless the caller is
  one.** `/api/admin/access-grants` has always held that System Administration grants may be
  touched only by a System Administrator, but the two paths that end grants as a _consequence_ of
  ending a link — `/api/admin/person-links` `unlink` and `/api/admin/members` `revoke` under
  `derived` — asked only for board access, so any board admin could demote an administrator by
  unlinking them. Both now answer `403` when the target holds a live System Administration grant
  and the caller does not, and the same condition is repeated inside the link-ending statement's
  `WHERE`, so a grant created between the check and the write loses the whole command with a `409`
  rather than being ended by a caller who may not touch it. Board access is unaffected: a board
  admin may still unlink an account that holds only board grants, their own included. The refusal
  is checked before the last-System-Administrator invariant, so a board admin aiming at the sole
  administrator now sees the authority refusal rather than the invariant.

## [0.18.12] - 2026-09-08

### Security

- **The trusted auth origin list now names only origins a request can actually complete on.**
  `trustedOrigins` carried `www.ashebrookresidents.com` and the `workers.dev` fallback; the zone
  now 301-redirects `www` at the edge and both `*.workers.dev` routes are disabled, so neither
  host serves the app. `http://localhost:4321` is trusted only when the resolved base URL points
  at localhost, so a production deployment no longer carries a development origin. Sign-in under
  `npm run dev` is unaffected, because `.dev.vars` sets `BETTER_AUTH_URL` to the localhost origin.
- **`workers_dev` and `preview_urls` are pinned off in `wrangler.toml`.** Disabling the routes in
  the dashboard alone was undone by the next deploy, since an unset `workers_dev` defaults to on.
  `preview_urls` is the wildcard that would otherwise serve every uploaded version of the Worker
  on its own hostname against the production D1, R2, and secrets. Both flags carry into the
  adapter-emitted `dist/server/wrangler.json`, so a Workers Builds deploy cannot restore either.

### Changed

- HSTS is enabled on the `ashebrookresidents.com` zone — max-age one month, subdomains off,
  preload off — and `www.ashebrookresidents.com` resolves for the first time, as a proxied CNAME
  that redirects to the apex preserving path and query string. Both are zone settings rather than
  code; noted here because they are what makes the origin list above correct.

## [0.18.11] - 2026-09-08

### Changed

- Bumped `@anthropic-ai/sdk` from 0.123.0 to 0.124.0 and the `@cloudflare/workers-types`
  development dependency from 5.20260904.1 to 5.20260905.1 (#318).

## [0.18.10] - 2026-09-07

### Changed

- **vitest is held below 5 until `@cloudflare/vitest-pool-workers` accepts it.** The pool that
  runs the Worker and D1 suite declares a `vitest@^4.1.0` peer, so the 5.0.0 bump failed `npm ci`
  before any gate ran (#308). `.github/dependabot.yml` now ignores `vitest` and `@vitest/*` major
  updates, with the reason beside the better-auth rule and in `docs/agents/ci-and-release.md`;
  4.x minors and patches still arrive. #313 tracks the upstream gate and says when to remove the
  rule.

## [0.18.9] - 2026-09-07

### Changed

- Bumped `astro` from 7.2.10 to 7.3.1, `@astrojs/cloudflare` from 14.2.6 to 14.3.0,
  `@anthropic-ai/sdk` from 0.122.0 to 0.123.0, and `wrangler` from 4.127.1 to 4.129.0, plus the
  `@cloudflare/workers-types` (5.20260901.1 to 5.20260904.1), `@testing-library/user-event`
  (14.6.6 to 14.6.7), `@types/node` (26.4.0 to 26.4.1), and `@types/react-dom` (19.2.5 to 19.2.7)
  development dependencies. `worker-configuration.d.ts` was regenerated for the new wrangler and
  workers-types (Hyperdrive dynamic-config types and an optional `code` on tail-stream exceptions),
  which is what the group bump had failed on.

## [0.18.8] - 2026-09-07

### Changed

- Bumped the `oxlint` development dependency from 1.80.0 to 1.81.0.

## [0.18.7] - 2026-09-07

### Changed

- **Human follow-ups from agent work are now filed, not narrated.** When completed agent work
  leaves a step only a human can take — a dashboard, DNS, or zone setting, a production migration
  or secret, a force-push, a named sign-off, an association decision — the agent files a
  `ready-for-human` issue on the private tracker, adds it to the project board, writes step-by-step
  instructions on the private wiki linked from its `Human-TODO` page, and reports both links.
  `docs/agents/issue-tracker.md` carries the procedure, together with the 2026-09-05 routing rules
  for unfixed security findings (draft advisories on this repository) and long-form reviews (the
  private wiki). The `ship` skill files any follow-up before it reports, `end-session` audits that
  every human-only step from a session has both records, `docs-updater` treats a missing pair as
  drift, and `code-reviewer` flags a diff that introduces an operator step without a linked
  follow-up. The reviewer's stale instruction that schema changes come with a generated migration
  now matches the hand-authored workflow.

## [0.18.6] - 2026-09-05

### Security

- **Every phone number and email address in the repository is now a reserved synthetic value,
  enforced by CI.** `npm run lint:fixtures` (`scripts/check-fixture-values.ts`) fails the build on
  any number outside the NANP fictional shapes or any address outside the RFC 2606 reserved names,
  apart from a short allowlist of published contact addresses. It reports `file:line` and the kind
  of value, never the value itself, and a deliberate case needs a trailing `fixture-ok` comment
  with a reason. The roster import test's sample cells and the import script's example comment now
  use those values, and the other suites' fixture domains moved onto `.test`. The gate checks the
  shape of a phone number or an email address only — names and street addresses in a fixture still
  need a reviewer to ask where they came from. It also runs in the `/ship` fast checks and is
  listed among `SECURITY.md`'s automated safeguards.

## [0.18.5] - 2026-09-04

### Changed

- Bumped `astro` from 7.2.9 to 7.2.10, `@astrojs/cloudflare` from 14.2.5 to 14.2.6, and
  `@astrojs/react` from 6.0.4 to 6.0.5, and the `@cloudflare/workers-types` development dependency
  from 5.20260831.1 to 5.20260901.1.

## [0.18.4] - 2026-09-04

### Changed

- **The backlog now lives in GitHub issues instead of `ROADMAP.md`.** All twelve numbered roadmap
  items are tracked as issues, each naming the gate that has to open before work can start — a
  spec, a board decision, an operator action, an upstream release, an observed need, or a calendar
  date plus sign-off. `ROADMAP.md` keeps only what has no completion state: where the two trackers
  are, what a gate means, the current priority, what deliberately stays in files, and the
  longer-range product opportunities. The per-item status lines are gone, because they were a
  second copy of state that drifted out of step with the issues that owned it.
- **`docs/agents/issue-tracker.md` now records which tracker an issue belongs in** — the public
  repository by default, the private operations repository only when the issue body itself cannot
  be public — along with the project board's fields and the rule that the issue, not a board field,
  is the durable record. It also warns that `gh project` writes fail silently without the `project`
  token scope, which is how a previous board drifted unnoticed.
- **The `end-session` skill now closes out the project board, not only the issue tracker.** It
  previously described GitHub issues as this repository's only tracker, so a session could end with
  the board's Status, Gate, Next Action, and Blocking Item untouched and still look complete. It now
  names both trackers with the routing rule, adds a board pass, and requires the closing report to
  say when that pass was skipped for a missing `project` token scope — the failure mode that is
  otherwise indistinguishable from success. ADR 0009's dangling reference to a numbered roadmap item
  now points at the issue that replaced it.

## [0.18.3] - 2026-09-03

### Changed

- Bumped the `@cloudflare/workers-types` development dependency from 5.20260830.1 to 5.20260831.1.

## [0.18.2] - 2026-09-03

### Fixed

- **Historical proxy attendance, votes, and ballots now validate the grantor on the recorded
  occasion date.** A later property transfer no longer blocks legitimate late record entry, while
  proxies that were invalid on the meeting or election day remain refused. The replacement writes
  repeat proxy scope and grantor authority inside their atomic D1 batches, so a concurrent proxy or
  roster correction returns a conflict without erasing the prior record.

## [0.18.1] - 2026-09-03

### Fixed

- **Admin row actions now name the record they affect for screen-reader users.** Repeated actions
  such as Edit, Delete, Resolve, Revoke, and Keep expose distinct accessible names across every
  admin panel, including visible lot units and review-flag identifiers where needed to distinguish
  otherwise similar rows.

## [0.18.0] - 2026-09-03

### Added

- **Board administrators can page through saved reports without loading the complete report
  history at once.** The reports API now uses stable opaque cursors, and the admin report manager
  offers a **Load more** action while additional results remain.

### Changed

- Report generation now uses Anthropic structured output for retrieval planning and stops with a
  clear 422 response when search finds no usable supporting documents, avoiding an unsupported
  generated report or saved result.

### Security

- Saved report text and source references are removed after 90 days while non-sensitive audit
  metadata remains. A successful person or contact redaction also purges saved report content in
  the same D1 batch so previously generated text cannot retain the redacted information.

## [0.17.12] - 2026-09-02

### Changed

- **The roadmap now names ADR 0022 phase 4 as the next architectural priority without presenting
  the gated migration as immediately executable.** It records the earliest production entry date
  and remaining sign-off conditions, points to issue #212 as the live checklist, and repairs the
  malformed AI report status text.

## [0.17.11] - 2026-09-02

### Security

- Updated the transitive `browserslist` dependency from 4.28.4 to 4.28.8, including refreshed
  browser-compatibility data packages, to take the fixes for its unbounded query-cache growth and
  unsafe custom-statistics normalization advisories.

## [0.17.10] - 2026-09-02

### Fixed

- The private-root resolver unit suite now isolates `ASHEBROOK_PRIVATE_ROOT`, so the clean-machine
  portability drill can run the application and full test suite against an external restored root
  without changing the test that verifies the default `private/` location.

## [0.17.9] - 2026-09-02

### Changed

- Dependency updates from the `npm-minor-and-patch` group: `@cloudflare/workers-types`
  5.20260829.1 to 5.20260830.1 and `pdfjs-dist` 6.2.108 to 6.3.289.

## [0.17.8] - 2026-09-01

### Added

- **`npm run sync:main` brings this checkout and the private operations companion to the latest
  default branch in one command.** Work here spans two Git repositories with separate remotes —
  the public tree and the companion clone under `private/` — so "pull latest" was two sets of
  commands in two directories, and the companion is the one that gets forgotten, because nothing
  in a build or a test run reads it and its staleness is therefore silent. Per repository the
  command runs `git fetch --prune origin`, checks out the default branch (from `origin/HEAD`,
  falling back to `main`), then fast-forwards it, printing one line per repository.

  It refuses rather than guesses: a repository with uncommitted changes is reported and left
  untouched, never stashed and never carried across a branch switch, and the merge is
  fast-forward only, so a local branch that has diverged from its remote errors instead of
  minting a merge commit. Each repository is handled independently, so one dirty tree does not
  block the other. A companion that is not installed is skipped with a pointer to
  `npm run bootstrap:private`, since a fresh worktree legitimately has none. `--branch <name>`
  targets a branch other than `origin/HEAD`, `--skip-private` limits the run to the public tree,
  and `--target <dir>` (or `ASHEBROOK_OPS_ROOT`) points at a companion kept elsewhere.

## [0.17.7] - 2026-09-01

### Changed

- Dependency updates from the `npm-minor-and-patch` group: `@anthropic-ai/sdk` 0.120 to 0.122,
  `astro` 7.2.6 to 7.2.9, `@astrojs/cloudflare` 14.2.4 to 14.2.5, `@cloudflare/workers-types`
  5.20260825.1 to 5.20260829.1, `wrangler` 4.125.0 to 4.127.1, `@types/node` 26.3 to 26.4,
  `@testing-library/react` 16.3.2 to 16.3.3, and `@vitejs/plugin-react` 6.1.0 to 6.1.1.
  `worker-configuration.d.ts` was regenerated for the newer Wrangler and workers types.

### Fixed

- The `Changelog Version` workflow's Dependabot exemption now reads the pull request's author
  (`github.event.pull_request.user.login`) rather than `github.actor`. `github.actor` is whoever
  triggered the run, so a maintainer re-running or updating a Dependabot PR failed the check the
  exemption exists to skip.

## [0.17.6] - 2026-08-31

### Changed

- **`AGENTS.md` is factored from 1,871 lines down to roughly 370, with per-surface detail moved
  behind a pointer table into `docs/agents/`.** The file is loaded on every turn of every session,
  and 83% of it was a single Architecture section carrying endpoint contracts, a module map,
  per-table schema notes, and a migration-by-migration history — reference material that bears on
  a task only once that task touches the surface. `AGENTS.md` now carries what binds every change
  (commands, the coding rules, architecture at altitude, roles and the board glossary, testing,
  deploy) and routes everything else by task to one of seven new files: `http-endpoints.md`,
  `data-model.md`, `migrations.md`, `roster-and-access.md`, `voting-and-ballots.md`,
  `module-map.md`, and `ci-and-release.md`. No rule was dropped: live rules moved verbatim, while
  settled history — completed migration phases, applied-on dates, issue-by-issue archaeology — was
  compressed to the rule that survives plus its issue citation.
- The `docs-updater` subagent routes documentation changes by surface and now carries a standing
  rule to keep `AGENTS.md` small, so the file does not re-inflate. The `code-reviewer` subagent and
  the `code-review` skill read the per-surface file covering the diff under review.

### Removed

- **`docs/architecture.md`**, which duplicated `AGENTS.md` at prose altitude and had gone stale in
  two places: it still described board service as living in `board_people`/`board_terms`, retired
  by ADR 0022 phase 3b, and owner lookup as reading the legacy owner roster, repointed by #248. Its
  unique prose folded into the `docs/agents/` files, and `README.md` and `SETUP.md` now link to
  `AGENTS.md` and `docs/agents/` instead.

## [0.17.5] - 2026-08-30

### Fixed

- **`npm run bootstrap:private` no longer tells an operator to restore a snapshot over records
  that are already there.** Run from the main checkout, the command seeds the records into
  themselves, which is deliberately a no-op — but the no-op was indistinguishable from an empty
  source, so it printed "No record families found". It now reports what is present and that there
  is nothing to seed, and keeps the restore-the-snapshot message for the case it was written for:
  a source that genuinely holds no record families, whether or not it is the checkout's own.
- A Windows-only failure in the companion-location unit test, which compared a resolved path
  against a joined one — the two agree on Linux but not on Windows, where resolving a rooted POSIX
  path prepends the current drive letter.

## [0.17.4] - 2026-08-27

### Changed

- Bumped `@astrojs/cloudflare` from 14.2.3 to 14.2.4 and `astro` from 7.2.4 to 7.2.6, and the
  direct development dependencies `@cloudflare/workers-types` from 5.20260823.1 to 5.20260825.1,
  `@napi-rs/canvas` from 1.0.7 to 1.0.8, `@types/node` from 26.2.0 to 26.3.0, and
  `@types/react-dom` from 19.2.4 to 19.2.5.

## [0.17.3] - 2026-08-27

### Added

- **`npm run secrets:put -- <NAME>` deploys a Worker secret straight from 1Password.** The
  secret's location is taken from the private companion's `.dev.vars.tpl` (a name it does not
  declare is refused), the value reaches `wrangler secret put` on stdin, and the Cloudflare
  operator token is read from 1Password into the child process's environment only — nothing is
  printed, written, or passed as an argument, and no interactive `wrangler login` is needed on a
  new machine.

## [0.17.2] - 2026-08-27

### Added

- **A new worktree now gets the resident records it needs from `npm run bootstrap:private`.**
  After cloning the private companion, the command hardlinks the machine's record families
  (`HOA_files/`, `rag_corpus/`, generated SQL and manifests) from the main checkout's `private/`
  into the worktree's — no duplicated disk, nothing overwritten, rerun-safe — with
  `--records-from`, `--copy`, and `--no-records` overrides. The records themselves are restored
  once per machine from the encrypted snapshot by the companion's new POSIX restore script.

## [0.17.1] - 2026-08-27

### Changed

- **The private operations companion is now installed into the checkout's gitignored
  `private/` directory** rather than a sibling directory, so `npm run bootstrap:private` gives
  each checkout or worktree its own companion clone and nothing lands outside the project folder.
  `private/` remains the default `ASHEBROOK_PRIVATE_ROOT`; the companion's own ignore rules
  exclude the resident-derived records the import tooling writes there.

## [0.17.0] - 2026-08-27

### Added

- **Private records and private knowledge can now live outside the checkout, so the project
  is workable from more than one computer.** The document, corpus, deduplication, roster, and
  manifest tools read a new `ASHEBROOK_PRIVATE_ROOT` setting for where resident-derived records
  live. Leaving it unset keeps today's `private/` directory; a relative value resolves from the
  repository root; an absolute value points at an approved external working copy (a mounted or
  synchronized encrypted-records folder). See the new `docs/workstation-bootstrap.md`.
- **`npm run bootstrap:private` installs the private operations companion.** It clones the
  separate private repository (runbooks, design history, 1Password secret-reference templates)
  beside the main checkout — linked worktrees share that one clone — reading its location from
  1Password at run time, so no private locator is ever committed or printed. It refuses to
  overwrite a non-empty directory that is not already a Git checkout, and is a no-op once
  installed.
- **`npm run bootstrap:env` recreates `.env` and `.dev.vars` from 1Password.** It runs the
  companion's bootstrap against the current worktree, validating every referenced secret first
  and reporting variable names only — never values. A locally edited file is preserved unless
  `-- --force` is passed. Requires PowerShell 7 (`pwsh`) on every platform.
- `.env.example` now lists the browser-visible `TURNSTILE_SITE_KEY` and `WEB3FORMS_KEY`
  placeholders the pages actually read, so a fresh checkout's example is complete.

### Changed

- The `end-session` maintainer skill now updates the private companion repository (versioned,
  pushed) rather than loose files under `private/`, which remains a gitignored working area for
  records only.

## [0.16.8] - 2026-08-25

### Changed

- Routine dependency updates: `@anthropic-ai/sdk` 0.117.1 → 0.120.0, `@astrojs/cloudflare`
  14.2.1 → 14.2.3, `@astrojs/react` 6.0.2 → 6.0.4, `astro` 7.2.2 → 7.2.4, `better-auth`
  1.6.29 → 1.6.30 (still held on the 1.6 line), `@cloudflare/vitest-pool-workers` 0.21.3 →
  0.22.0, `@cloudflare/workers-types` 5.20260821.1 → 5.20260823.1, `@testing-library/user-event`
  14.6.5 → 14.6.6, `@vitejs/plugin-react` 6.0.5 → 6.1.0, and `@vitest/coverage-v8` 4.1.10 →
  4.1.11.

## [0.16.7] - 2026-08-25

### Changed

- **Updates to the tool that checks code quality are now proposed on their own
  rather than bundled with routine dependency updates.** Such an update can
  introduce a new check that fails the build on code nobody edited — which is
  what happened when the most recent one arrived alongside ten unrelated
  updates, stopping the whole batch and every verification step that runs after
  it. Kept separate, a new check arrives as its own reviewable change. This is
  the same protection added for the sign-in library in 0.16.4.
- The set of checks run before merging was broadened: accessibility, import,
  and background-task handling are now covered, and the rules that catch
  mistaken data loading in a screen's setup code are switched on individually.
  A few new checks that give the wrong advice for this codebase are turned off
  with the reason recorded next to each, rather than left to fail silently or
  be worked around in the code.

### Fixed

- **Opening a second meeting in the admin meeting record no longer briefly
  shows the previous meeting's motions underneath it.** The panel now works out
  which meeting the loaded detail belongs to as it draws, instead of clearing
  it afterwards, so a slow load shows the loading state rather than another
  meeting's contents.
- **Form labels in the admin panels are now attached to the boxes they
  describe.** Twenty-one fields across the announcements, documents, dues, site
  settings, and board access editors were labelled only visually, so a screen
  reader announced them as unlabelled and clicking a label did not move the
  cursor into its field. The forms look exactly the same as before.
- Six admin and homeowner screens now discard a data load that finishes after
  the screen has gone away, instead of writing the result into a view that is
  no longer shown.

## [0.16.6] - 2026-08-24

### Fixed

- **Production builds can be deployed again after Wrangler removed its obsolete
  `legacy_env` setting.** The Cloudflare build plugin is now locked to the
  compatible release that stops writing that setting into Astro's generated
  deployment configuration, and CI dry-runs the generated artifact so a future
  build/deploy tool mismatch is caught before it reaches `main`.

## [0.16.5] - 2026-08-24

### Fixed

- **Saving a member meeting's complete attendance roll no longer fails when the
  neighborhood has enough homes to exceed Cloudflare D1's per-statement
  parameter limit.** The save is split into database-safe statements while
  remaining one atomic full replacement, so a failed write can never leave a
  partially updated attendance record.

## [0.16.4] - 2026-08-21

### Changed

- **The automated dependency assistant will stop re-proposing the sign-in
  library update that had to be rejected in 0.16.3.** Because it bundles all
  routine updates into a single batch, that one unusable update was holding
  four harmless ones back with it. Corrections released on the version
  currently in use are still offered, so a genuine fix is not hidden — only
  the jump to the newer line that would break signing in is set aside, until
  the gap in the underlying Cloudflare storage adapter is closed.

## [0.16.3] - 2026-08-21

### Changed

- Routine updates to four supporting tools the site is built with, and a
  regenerated type file that has to be refreshed by hand whenever those tools
  change. No change to how the site behaves.

### Security

- **A proposed update to the sign-in library was held back because it would
  have broken signing in, signing up, and resetting a password on the live
  site.** The newer version requires a counting feature from the storage it
  rate-limits against, and the Cloudflare storage adapter this site uses does
  not offer one — its most recent release still does not. The failure happens
  on every affected request rather than at start-up, so it would have shown up
  as visitors simply being unable to sign in. The four updates bundled
  alongside it were safe and are included; the sign-in library stays on the
  version currently running until the gap upstream is closed.

## [0.16.2] - 2026-08-21

### Fixed

- **Saving a meeting's attendance or a roll-call vote that named a person or a
  home no longer on record failed with a generic server error**, which reads as
  "the site is broken" rather than "check what you sent". Three admin saves were
  affected: the board attendance roll, the board roll-call vote, and the member
  meeting attendance roll. Each now says what it could not find — an
  unrecognised person, or the particular homes by name — so the board can fix
  the entry instead of guessing. The equivalent saves for member votes and
  ballots already did this; these three were missed, two of them because the
  names they record only moved onto the neighbourhood roster in 0.15.0.
- Those saves each replace the whole list rather than adding to it, and the new
  check runs before anything is removed. A rejected save now leaves the
  attendance or roll call already on record exactly as it was, instead of
  clearing it.

## [0.16.1] - 2026-08-21

### Added

- **Applying a database change from an out-of-date copy of the project is now
  refused instead of quietly doing nothing.** The tool that applies these
  changes reads them from the maintainer's own computer, so running it from a
  copy that predates the change reported "No migrations to apply!" — which
  reads exactly like success, while the live site was left running new code
  against an old database. It now stops and says which changes are missing,
  with instructions to update first. This happened on 2026-08-21 and was
  noticed only by chance.
- **A stray or misnumbered database-change file is now caught before it can
  reach the live site.** The tool that applies these changes runs every file in
  one folder, in name order — so a scratch file left there would be applied to
  the real database as though someone had meant it. A new automated check
  rejects files that are not named to the pattern, two files claiming the same
  position, and a gap left by a deleted one.

### Changed

- The setup and maintainer notes record that database changes must be applied
  from an up-to-date copy, and how to confirm afterwards that the database is
  sound — including the check that catches a change which left records
  pointing at something no longer there.
- Two long-standing notes in the maintainer documentation were wrong and are
  corrected: one about which file decides that a database change runs, and one
  promising that an automatic change-generator still works here. It has not
  worked since the roster rebuild earlier this month, and the notes now say so
  plainly rather than sending the next person down a misleading path.

## [0.16.0] - 2026-08-21

### Changed

- **Records of who acted for a home — who attended a member meeting, who cast a
  vote or a ballot, and who granted or holds a proxy — now name a resident from
  the neighborhood roster, instead of the older separate list of owners.** This
  is the other half of the change made in 0.15.0 for meeting minutes and
  election records, and it finishes moving the site off that older list.
- **The people offered for those records are now whoever actually holds the
  home**, which the roster answers the same way it answers who may serve on the
  board: an owner, or the named representative of a company that owns a home.
  A representative could not be recorded at all before, because the older list
  had no way to say that a company owns a home and a particular person acts for
  it.
- Someone who used to hold a home is still offered when recording a past
  meeting or a paper proxy — a meeting held last spring was attended by
  whoever lived there then — and is now labelled as no longer holding it. A
  proxy from such a person can still be written down for the paper record, and
  is still refused wherever it would be used, exactly as before.
- The proxy form's grantor field reads "Grantor (owner or representative)", and
  the warning when the chosen person no longer holds the home now says so in
  those words.
- The address lookup a homeowner uses to find a proxy holder returns the same
  thing it always did — names and nothing else, never phone numbers or email
  addresses — but reads them from the roster, so a company's representative can
  now be named as a holder.

### Fixed

- Four of the five records above could have lost the name of who acted without
  any warning, once the older list of owners is eventually removed: the
  database was set up to quietly blank the name rather than refuse. They now
  point at the roster, so the name is kept and the removal cannot silently
  erase it.

### Security

- `SECURITY.md` records that a proxy's grantor is re-checked against the roster
  rather than the older owner list every time the proxy is used. The check is
  unchanged in what it refuses; only where it reads from has moved.

## [0.15.3] - 2026-08-21

### Changed

- **Two internal working notes are no longer stored in the public repository.**
  The folder they live in is meant to be kept out of it, but these two files
  had been committed before that rule existed, and the rule only applies to
  files that were never committed in the first place — so they stayed visible
  while the other twenty-seven notes beside them were correctly excluded. They
  are now excluded too. The files themselves are untouched and remain where the
  maintainer keeps them; only their presence in the published repository
  changed.

## [0.15.2] - 2026-08-20

### Fixed

- A note in the maintainer documentation still said the latest database change
  had not yet been applied to the live site. It was applied on the day it
  merged; the note now records that, so nobody reads it later and concludes the
  site is running against an older database than it is.

## [0.15.1] - 2026-08-20

### Added

- **A routine for closing out a day's work so nothing learned during it gets
  lost.** A working session usually produces more than the changes to the site
  itself: things learned about how the system behaves, decisions that belong on
  the issue that prompted them, notes that belong in the private operations
  folder, and leftover scratch files on the maintainer's own computer. None of
  those live in the site's code, so nothing catches them when they are
  forgotten. There is now a written end-of-session routine that walks through
  each one in turn — record what was learned, bring the issue tracker up to
  date, update the private operational notes, then tidy the local working copy
  — and it is deliberately cautious: it never deletes anything without showing
  the list first, never touches production data, and says plainly when a step
  had nothing to record rather than inventing something. This is a maintainer
  tool only; it changes nothing about the site itself.

## [0.15.0] - 2026-08-20

### Changed

- **Meeting minutes and election records now name a resident from the
  neighborhood roster, instead of a separate list of board members kept only
  for that purpose.** Attendance, who moved and seconded a motion, roll-call
  votes, and the link from an election candidate to a person all used to point
  at an older, separate record of board members. That record was never filled
  in after the roster changeover, so the pickers the board used to record a
  meeting were simply empty. They now offer the residents already on the
  roster. A resident whose name has been erased shows the same durable
  stand-in label used everywhere else, and someone recorded twice and since
  merged is no longer offered at all.
- The candidate field that read "Link to board member" now reads "Link to a
  resident", which is what it does.
- Motions used to carry two separate slots for who moved them — one for board
  meetings, one for member meetings — told apart by which kind of meeting they
  belonged to. There is one kind of person now, so there is one slot. Nothing
  was ever recorded in the discarded one.

### Fixed

- Deleting an election with recorded votes could succeed or fail depending on
  internal database ordering that nothing in the code controlled. It now
  behaves the same way every time: the election and its votes are removed
  together, while deleting a candidate who still has votes recorded against
  them is refused, exactly as before. Nothing about how votes are stored
  changed, and the separation that keeps a vote from being traced back to a
  home is untouched.

### Security

- `SECURITY.md` no longer says board meeting records are unaffected by the
  roster changeover — as of this release they name a roster resident like
  everything else.

## [0.14.1] - 2026-08-20

### Added

- **A check that lists every part of the site still relying on the old
  neighborhood records, so none of them is missed when those records are
  finally removed.** The site changed over to a new way of storing who owns
  what earlier this month, and the old tables are still sitting underneath,
  due to be deleted in the last step of that changeover. Earlier this week one
  part of the site was found to be quietly still reading the old tables, with
  nothing to catch it — the check that would have caught it was looking at who
  is allowed to do what, not at where information is read from. There is now a
  written-down list of every place that still reads the old records, what has
  to happen to each one, and a test that fails if someone adds a new one
  without saying so. The list also fails if an entry is left behind after the
  work is done, so it cannot quietly turn into a stale document that nobody
  trusts.
- The audit behind that list turned up something that had not been noticed:
  twelve places in the meeting minutes, proxy, and election records point back
  at the old records to say who acted — who moved a motion, who attended for a
  home, who cast a ballot. Removing the old records without moving those links
  first would, in several cases, quietly blank out who acted while leaving the
  record itself looking complete. That is now written down as work that has to
  happen first, rather than being discovered partway through the removal.

## [0.14.0] - 2026-08-20

### Added

- **The site now checks its own records for damage every day, instead of only
  when someone remembers to ask.** There is a set of seventeen checks that look
  for records which should be impossible — one home owned by the same person
  over two overlapping periods, a board term that outlived the ownership that
  qualified it, a history entry with no record of what it was, a person with no
  person record behind them. Until now those checks only ran when an operator
  typed a command, which meant a problem introduced on a Tuesday could sit
  undetected until somebody happened to look. They now also run automatically
  as part of the daily overnight maintenance the site already performs. A
  problem is written to the site's logs, naming only record identifiers and
  never anyone's personal details, and the overnight run is marked as failed so
  it is visible rather than buried.
- Nothing is stored when a problem is found, and there is no new screen to
  check. A genuine problem does not go away on its own, so it is reported again
  the next night, and every night after, until it is fixed.

### Changed

- The seventeen checks now live in one place, shared by the daily automatic run
  and the command an operator still runs by hand before and after a database
  change. The two run in different ways and cannot share how they reach the
  database, so they share the questions instead — which is what stops one of
  them from quietly drifting into asking something different from the other. A
  test refuses to let either side define a check of its own.
- A check that cannot be run is now reported as a failure rather than as a
  pass. This sounds obvious, but a check that succeeds and a check that fails
  to run both return nothing, and "nothing" is what this system treats as good
  news — so the distinction had to be made deliberately.

## [0.13.6] - 2026-08-20

### Changed

- Updated the development-only Cloudflare Workers type definitions
  (`@cloudflare/workers-types`) from `5.20260816.1` to `5.20260817.1`. No
  runtime or user-visible effect.

## [0.13.5] - 2026-08-20

### Fixed

- **Resident names recorded in the new roster are now hidden from the AI
  assistant again.** Before any document text reaches the AI provider, the site
  swaps every resident's name, phone, email, and address for a realistic
  stand-in. That list of things to hide was still being read from the old owner
  records, which nothing writes to any more — so anyone added to the roster
  after the recent changeover was missing from it, and their name could have
  been sent out as-is if it appeared in a document. The list is now built from
  the roster the site actually uses, together with the old records that still
  exist, so people carried over and people newly recorded are protected the
  same way. Names and contact details that have been erased from the roster
  stay erased: they contribute nothing to the list rather than being brought
  back. Former owners and old phone numbers are still hidden, because they
  still appear in old documents.
- Organization names are deliberately left out of that list, and the reason is
  now written down where the next person will find it: names are matched word
  by word, so an organization named after the neighborhood itself would cause
  the neighborhood's own name to be replaced with an invented person's name
  throughout every document excerpt. An organization's email and phone are
  still hidden.

### Security

- `SECURITY.md` now describes what the site actually does here — which records
  feed the hiding step, that it is deliberately not limited to current owners,
  that erased entries are never resurrected, and the organization-name
  exception and its one known gap.

## [0.13.4] - 2026-08-19

### Changed

- Updated the development-only Cloudflare Workers type definitions
  (`@cloudflare/workers-types`) from `5.20260815.1` to `5.20260816.1`. No
  runtime or user-visible effect.

## [0.13.3] - 2026-08-18

### Changed

- Updated the development-only Cloudflare Workers type definitions
  (`@cloudflare/workers-types`) from `5.20260814.1` to `5.20260815.1`. No
  runtime or user-visible effect.

## [0.13.2] - 2026-08-17

### Changed

- **The neighborhood's records now run on the new roster, and the
  documentation says so.** The migration's final cutover was carried out on
  the live site: from now on, who may see and do what is worked out from the
  roster itself — which people are linked to which sign-in accounts, which
  homes they own or represent, which board terms they hold, and which access
  they have been granted — rather than from a role stored on the account. The
  old role column survives only as a copy kept in step for the sign-in system;
  nothing reads it to make a decision. Every project document that still said
  the old model was live has been corrected, including the one-line summary
  of what a "board admin" is and where it lives, so anyone — person or
  agent — reading them now starts from what the site actually does.
- **Written down what must never be run against the live database again.**
  The roster import tool has two modes: the original one wipes the roster and
  rebuilds it, which was safe only while the new records were unused, and the
  cutover mode, which only ever adds. Now that the live roster is real, the
  wipe-and-rebuild mode would destroy it along with its permanent history, so
  the documentation states plainly that any future run against production
  must use the add-only mode.
- **The first-administrator setup instructions now describe what actually
  works.** The one-time bootstrap needs the operator's signed-in session, and
  copying that session by hand out of browser developer tools is easy to get
  wrong in a way that looks exactly like a rejected password. The guide now
  offers the reliable alternative — issuing the request from the site's own
  developer console, where the browser supplies the session itself — notes the
  PowerShell naming collision that silently changes what `curl` means, and
  records that this deployment's bootstrap has already been used and is
  permanently closed.

## [0.13.1] - 2026-08-17

### Changed

- Routine dependency maintenance: `@anthropic-ai/sdk`, `astro`,
  `@astrojs/cloudflare`, `better-auth`, `@cloudflare/vitest-pool-workers`,
  `@cloudflare/workers-types`, `@napi-rs/canvas`, and
  `@testing-library/user-event` moved to their current minor and patch
  releases. No behavior change.

## [0.13.0] - 2026-08-17

### Added

- **The cutover's account-classification decision now has a switch.** The
  roster backfill accepts `--classify=<accountId>=technical`, which resolves
  its one remaining flip-blocking exception — a sign-in account holding board
  access for technical rather than governance reasons — as a deliberate,
  printed decision. The classification writes nothing: administrator access
  under the new model comes only from the cutover's own bootstrap step, so
  the flag's entire effect is recorded suppression. A classification naming
  an account that doesn't hold board access blocks the run instead of
  silently doing nothing.

### Fixed

- **The pre-cutover account sweep now works against the production
  database.** Run remotely, the sweep previously crashed on Cloudflare's
  bulk-import output, which reports a single upload summary rather than one
  answer per query — so the "every account checked" cutover criterion could
  not actually be measured. Remote runs now use the per-query API, and every
  response is shape-checked before it is trusted: an answer that isn't the
  expected list of per-query results is a loud failure, never silently read
  as "no differences found".
- **The data-integrity gate no longer fails on a known Windows flake.** The
  tooling occasionally crashes on exit after its query already finished,
  which showed up as phantom "query failed" results. Each check now retries a
  bounded number of times; a real error — like a genuine SQL failure — is
  reported immediately, and a persistent failure still fails the gate.

### Changed

- **The deployment guide no longer claims database migrations apply
  themselves.** Observed directly on 2026-08-17: deploys had succeeded for
  days while five committed migrations sat unapplied. The docs now state the
  truth — an operator applies migrations manually — and add a standing
  pre-maintenance check that production's schema is caught up before any
  freeze, backfill, or other schema-dependent operation.

## [0.12.0] - 2026-08-17

### Added

- **The board can now run the new neighborhood records from the admin site.**
  Five new admin panels — Roster, Board, Access, Review, and Compliance —
  make every record the migration introduced editable: homes and their
  retirements, people and organizations (including merging duplicates, where
  the board must explicitly choose which record survives), ownerships and
  representations with their board-service consequences, contact details,
  board terms and offices (ending, cancelling, and voiding a term are three
  distinctly named actions, never one button with a hidden mode), sign-in
  access grants, and the transfer-review queue — which the board can now
  both see and resolve. A roster export sits behind a confirmation stating
  the export is permanently recorded. The Compliance panel is reserved for
  the System Administrator role that begins at the cutover; until then it
  explains itself instead of erroring. In production these panels stay held
  by the maintenance freeze until the cutover's final data load has run.
- **Two request queues the board can act on.** Verification requests
  (residents asking the board to verify them by hand) and correction
  requests (members asking to fix their own name or contact details) now
  each have a queue in the Members panel with accept and decline actions.
- **A warning when a proxy is dead on arrival.** Recording a paper proxy
  whose signer is no longer an active owner of the home is still allowed —
  the paper record is real — but the entry form now says plainly that the
  proxy cannot be used.

### Changed

- **The promote, demote, and revoke buttons now act on whichever record
  system is live.** Before the cutover they behave exactly as they always
  have; after it, promoting to board records a real access grant (and tells
  you what roster fact is missing if it can't), and demoting or revoking
  ends the grants and links the new records actually read. Either way, a
  button that looks like it worked has worked.
- The legacy editors are labeled as such — "Homes & owners (legacy)" and
  "Board access (legacy)" — and the read-only "New roster (preview)" tab,
  now superseded by the writable panels, is gone.

### Fixed

- **Verification requests are visible to the board again.** Since 0.10.0, a
  resident asking the board for hands-on verification created a request no
  admin screen displayed; the new Members-panel queue shows them.
- Two board members demoting people at the same moment can no longer
  accidentally empty the board: the "last board member" safeguard now holds
  even when demotions race.

## [0.11.0] - 2026-08-16

### Added

- **Selling a home now carries its consequences into votes and proxies,
  correctly and automatically.** When the board records that an ownership
  ended, the system settles what that means in the same stroke: the seller's
  vote on any question still open is cleared so the current owner can decide
  it (a finished vote is never touched — a recorded outcome must not change
  under its minutes), and every activity the departing owner had in flight is
  found and queued for one human look. A backdated sale is handled honestly:
  the search covers the whole gap between the day the sale really happened
  and the day it was typed in, so nothing that happened in between slips
  past unexamined.
- **A review queue for the board.** Each thing a transfer disturbs — a
  cleared vote, a proxy for an upcoming meeting whose signer no longer owns
  the home, activity found in a backdated gap, or a secret ballot that
  nobody can redo — becomes one item the board reviews once and marks
  handled. Items are never deleted: resolving one records who looked and
  what they concluded, and voiding an erroneous transfer marks its items
  superseded rather than erasing them. The cleared vote's choice is
  preserved in the permanent history (member-meeting votes are attributable
  by design), so the board can judge whether a re-vote is warranted.
- **Secret ballots survive everything.** A transfer never touches a cast
  election ballot: the buyer of a home that already voted cannot vote it
  again, and the review item for that situation references only the fact
  that the home voted — never what it chose. A standing test suite now
  enforces, permanently, that no review item, history entry, or export can
  reach a ballot's contents.

### Fixed

- **A former owner's proxy no longer works.** Recording attendance, votes,
  or ballots through a proxy — and casting a live vote with one — now
  verifies the person who signed the proxy still owns the home, not merely
  that they owned it when they signed. Previously a seller's proxy remained
  usable after the sale; now it is refused with a clear message, while the
  proxy record itself stays on file.
- **Restored the 0.9.0 release notes**, which were lost from this file in a
  release-collision merge.

## [0.10.0] - 2026-08-15

### Added

- **Homeowner verification now proves who you are, not just which house you
  can type.** The sign-up flow asks for your name as well as your address.
  Once the new records take over, the confirmation code goes only to the one
  person on the roster whose name matches — never blasted to every contact on
  file for the home — and it must reach a contact that belongs to exactly one
  person across the whole neighborhood, so a shared household inbox can no
  longer verify either of its owners. Verifying once covers every home that
  person owns, including homes bought years later. Until the records
  switch-over, the existing address-based flow keeps working unchanged behind
  the same screens.
- **Asking the board for help is now an explicit choice.** When a code does
  not arrive, a "Didn't get a code? Ask the board to review" action sends the
  board a review request with the name and address you claimed. Nothing is
  queued automatically anymore, so every request the board sees is one a
  resident deliberately made, and each account can have one open request at a
  time. The board reviews these on new surfaces that can confirm the
  applicant's identity — citing the request itself as evidence — or decline
  it, with either decision recorded permanently.
- **Accounts can be unlinked, carefully.** A resident can disconnect their own
  account from their verified identity at any time, and the board can do so
  with a recorded reason (a replaced account, a suspected compromise, an
  error). Ending the link also ends every access the identity supported, in
  the same action — and the one link protecting the association's last System
  Administrator can never be ended by any path; the refusal itself is
  permanently recorded.
- **The one-time first-administrator bootstrap is rebuilt for the records
  switch-over.** It now links a signed-in account to a named person on the
  roster and grants System Administration in a single all-or-nothing action
  that can only ever happen once, stays reachable while the maintenance
  freeze is on (the switch-over depends on that), and writes its own
  permanent record. The old first-board sign-up via `BOARD_EMAIL` and
  `BOARD_PASSWORD` environment variables is retired.

### Changed

- **Verification no longer confirms whether an address or name is on file.**
  Every request for a code — matched or not, rate-limited or not — gets the
  same neutral response, closing a lookup channel that previously revealed
  which addresses exist in the roster. Guessing is further limited by
  per-person and per-home daily caps and a cap on how many different names one
  account may claim for one home.
- An organization's contact details can never satisfy a person's
  verification — enforced by the database's own structure, not convention.

### Added

- **The association's new records can now be operated, not just previewed.**
  The rebuild around durable people and homes gains its working surfaces: the
  board can record who owns which home and since when, who acts for an owning
  company, which homes a person's board service rests on, and who may sign in
  with board or administrator access. Every change is validated against the
  record as it exists at that moment — two people cannot hold overlapping
  terms on one home's strength, a home cannot be retired while an election
  still counts it, and a lost race leaves nothing half-written.
- **Every change to the new records writes a permanent, tamper-evident
  account of itself.** Each accepted change records what happened, who did it,
  on what real-world day it took effect, and what evidence supported it — and
  consequences stay causally linked to the change that forced them. Personal
  details never enter this history: it records that "her name changed," never
  what the name was, which is what makes true removal possible later.
- **Losing the home a board seat rests on now settles itself correctly.**
  When a sale or a change of representation removes the basis for someone's
  board service, the term ends on the real-world day the basis ended — while
  their sign-in access ends immediately, because access already used cannot be
  un-used. The board may name a substitute qualifying home in the same action,
  and a substitute that does not hold up fails the whole action rather than
  silently dropping the person.
- **Members can ask for corrections without being able to change records.**
  A signed-in resident can review their own record and submit a correction to
  their own name or contact details. The request waits for the board; accepting
  it applies the fix as an ordinary board-recorded change citing the request,
  and declining it leaves no trace in the permanent history.
- **Election certification now creates the durable record directly.** Winners
  are certified onto the new board-service record with the home their
  eligibility rests on, validated at certification; reversing a certification
  now marks those terms as voided rather than erasing them, so the record can
  always say what happened. Certification still never grants sign-in access by
  itself.
- **Privacy boundaries ship inside the new surfaces, not after them.** Contact
  details stay board-only on every surface (residents always see their own); a
  removed name renders as the same neutral label for every viewer, board
  included; the one bulk export of resident data is itself permanently
  recorded before any data leaves; and the most sensitive views — redaction,
  denial detail, ledger integrity — answer only to a system administrator, a
  role that exists only after the eventual switchover.

### Changed

- **The old board-roster admin screens are retired.** The legacy
  board-people/board-terms records and their panel are replaced by the new
  board-service record; the meeting record's people pickers keep working
  unchanged. The remaining new-record admin screens stay read-only until the
  switchover, and none of this changes what any visitor, resident, or board
  member can see or do on the live site today.

### Fixed

- **Two latent switchover blockers found while building.** The migration
  baseline for board terms used a reason code the ledger's own rules rejected,
  and the board-eligibility integrity check wrongly flagged terms that had
  already ended — including every term the new consequence machinery ends
  correctly. Both are fixed before either could block the eventual flip.

## [0.9.0] - 2026-08-15

### Added

- **The association's new records can now be operated, not just previewed.**
  The rebuild around durable people and homes gains its working surfaces: the
  board can record who owns which home and since when, who acts for an owning
  company, which homes a person's board service rests on, and who may sign in
  with board or administrator access. Every change is validated against the
  record as it exists at that moment — two people cannot hold overlapping
  terms on one home's strength, a home cannot be retired while an election
  still counts it, and a lost race leaves nothing half-written.
- **Every change to the new records writes a permanent, tamper-evident
  account of itself.** Each accepted change records what happened, who did it,
  on what real-world day it took effect, and what evidence supported it — and
  consequences stay causally linked to the change that forced them. Personal
  details never enter this history: it records that "her name changed," never
  what the name was, which is what makes true removal possible later.
- **Losing the home a board seat rests on now settles itself correctly.**
  When a sale or a change of representation removes the basis for someone's
  board service, the term ends on the real-world day the basis ended — while
  their sign-in access ends immediately, because access already used cannot be
  un-used. The board may name a substitute qualifying home in the same action,
  and a substitute that does not hold up fails the whole action rather than
  silently dropping the person.
- **Members can ask for corrections without being able to change records.**
  A signed-in resident can review their own record and submit a correction to
  their own name or contact details. The request waits for the board; accepting
  it applies the fix as an ordinary board-recorded change citing the request,
  and declining it leaves no trace in the permanent history.
- **Election certification now creates the durable record directly.** Winners
  are certified onto the new board-service record with the home their
  eligibility rests on, validated at certification; reversing a certification
  now marks those terms as voided rather than erasing them, so the record can
  always say what happened. Certification still never grants sign-in access by
  itself.
- **Privacy boundaries ship inside the new surfaces, not after them.** Contact
  details stay board-only on every surface (residents always see their own); a
  removed name renders as the same neutral label for every viewer, board
  included; the one bulk export of resident data is itself permanently
  recorded before any data leaves; and the most sensitive views — redaction,
  denial detail, ledger integrity — answer only to a system administrator, a
  role that exists only after the eventual switchover.

### Changed

- **The old board-roster admin screens are retired.** The legacy
  board-people/board-terms records and their panel are replaced by the new
  board-service record; the meeting record's people pickers keep working
  unchanged. The remaining new-record admin screens stay read-only until the
  switchover, and none of this changes what any visitor, resident, or board
  member can see or do on the live site today.

### Fixed

- **Two latent switchover blockers found while building.** The migration
  baseline for board terms used a reason code the ledger's own rules rejected,
  and the board-eligibility integrity check wrongly flagged terms that had
  already ended — including every term the new consequence machinery ends
  correctly. Both are fixed before either could block the eventual flip.

## [0.8.0] - 2026-08-14

### Added

- **The switch that will one day change how the site decides who someone is now
  actually works.** The association is partway through rebuilding its records
  around durable people and their homes rather than login accounts. An operator
  can now point the site's access decisions at either the current records or
  the new ones by changing a single database row — it takes effect within
  seconds, needs no deploy, and reverses just as fast, which is what makes the
  eventual switchover safe to attempt: if anything looks wrong, turning it back
  is one command, not a rebuild. The site ships still pointed at the current
  records, and with no row set it behaves exactly as it always has.
- **Access is now understood as a set of abilities rather than a ranking.**
  Internally, what a signed-in person may do is expressed as specific abilities
  — act for their own home, manage association records, administer the system —
  instead of a single level where each rank includes the ones below. Under the
  current records nothing changes; under the new records, being on the board no
  longer quietly includes the right to act as a homeowner for a home one does
  not own. Every page and check that decides what content is visible is
  untouched.
- **A board member's access is re-checked against its justification on every
  request.** Under the new records, board access exists because of a current
  term of service, and the site now verifies that connection each time rather
  than trusting that it was true when granted. Access that has lost its
  justification — a term that ended, was cancelled, or was voided without the
  access being cleaned up — stops working on the very next request, and so does
  any revocation.
- **A standing test suite now proves what every kind of caller can and cannot
  do.** Every administrative and homeowner endpoint is checked against every
  kind of caller — visitor, homeowner, board member, board member who owns no
  home, administrator — and the suite is a permanent fixture rather than
  migration scaffolding, because the answers it locks down are the point of the
  whole effort.

### Fixed

- **The comparison that watches the two record systems for disagreement could
  silently go blind after the switchover.** It compared "what the site decided"
  against "what the new records say" — which, once the site is pointed at the
  new records, is the same thing twice, so it could never again report a
  disagreement. It now always computes the other system's answer fresh,
  whichever one is in charge.
- A handful of checks asked "what rank is this person" where the real question
  was "what may this person do" — including the proxy and voting pages and the
  owner-address lookup. All of them now ask the right question; behavior today
  is unchanged.

## [0.7.0] - 2026-08-14

### Added

- **The site can now be put into a read-only maintenance state.** An operator
  can halt every change to the association's records — board edits, homeowner
  proxy grants, sign-up verifications, and ballots alike — while leaving the
  public site, document downloads, and sign-in working normally. Residents keep
  reading announcements, documents, and the meeting record throughout, and the
  board can still open the admin panel and read everything in it; only the act
  of changing something is refused, with a message saying the site is
  temporarily read-only rather than a page-not-found. It is off unless an
  operator turns it on, takes effect within seconds without a deploy, and
  reverses just as quickly.
- **The pause covers everything by default, rather than a list of things
  somebody remembered.** Any part of the site that changes a record is paused
  unless it is one of two named exceptions — signing in, and creating the very
  first administrator — both of which exist because pausing them would make it
  impossible to finish the maintenance the pause is for. A feature added later
  is covered from the day it is written, and a test fails the build if some
  future change to the records slips outside the pause without being declared.
- The switch exists for the roster migration, where a single change landing
  mid-run would corrupt the record being rebuilt, but it is deliberately built
  to outlive it. A way to pause changes while keeping the site readable is
  useful for any future schema change, a suspected compromise, or a database
  incident, so it stays after the migration finishes rather than being deleted
  with the project that motivated it.
- The control is not exposed anywhere in the admin panel, and no board member
  can reach it. It is written directly against the database by whoever is
  running the migration, because pausing the site is an operator action rather
  than a board decision.

### Changed

- The live-voting request checks now consider the maintenance state immediately
  after the two feature flags, so a paused site answers the same way whether or
  not the caller's request was well-formed. If the setting cannot be read at
  all, the site treats itself as paused rather than guessing — the same
  fail-closed rule the rest of the access checks follow.

## [0.6.0] - 2026-08-14

### Added

- **The association's records can now be rehearsed in the new roster shape
  without anything depending on it.** An operator can run the roster backfill,
  which reads the existing roster and writes the new durable one, and reports
  what it could not decide on its own — an owner name that looks like a company,
  a board term with no scheduled end, a shared phone number that two households
  hold. It changes nothing until run with an explicit write flag, and reports
  before it writes every time. Nothing on the site reads the result: the
  existing roster stays in charge of every page, every login, and every vote.
- **A new board-only panel shows what that rehearsal produced.** "New roster
  (preview)" lists structural counts across five sections — roster, board,
  access, review, and compliance — and is deliberately read-only, because the
  rehearsal replaces those records wholesale each time it runs and any edit
  would be lost.
- **An integrity report now covers the whole association record.** Seventeen
  checks look for contradictions — a person owning the same Lot twice over
  overlapping periods, a board term whose qualifying home is no longer theirs, a
  history entry missing its explanation — and report identifiers only, never
  personal information. It fails loudly rather than warning, so a problem stops
  the next migration step instead of being noticed later.
- **A comparison mode can now check the new access rules against the current
  ones**, either as people use the site or as a sweep across every account at
  once. It records only the disagreements, and only as counts and identifiers.
  It is off unless an operator turns it on, and it can never change what a
  visitor is allowed to see or do.

### Changed

- The migration's own history records now have somewhere to be read from,
  through a set of server-side views covering events, their subjects, an
  entity's history, an operation's causal chain, the review queue, and redaction
  compliance. These are reporting shapes only and grant no access on their own.

## [0.5.1] - 2026-08-14

### Changed

- **The contributor guide now records that merging to `main` applies database
  migrations automatically.** The deploy that follows every merge applies any
  unapplied migration files as part of that deploy, with no separate operator
  step — which the guide had never stated, and which its note about migrations
  "not yet recorded as applied" actively implied the opposite of. The
  consequence worth knowing is that a schema change goes live the moment its
  pull request merges, so it and the code depending on it have to be safe in
  either order. The manual apply command remains available as a catch-up and is
  documented as such.

## [0.5.0] - 2026-08-14

### Added

- **The party-roster, audit, and cutover tables from ADR 0022 now exist, and
  nothing reads them.** Twenty-nine tables land across four migrations covering
  durable parties and their Lot ownerships, organizational representation,
  identity verification and account links, board service and access grants, an
  immutable audit ledger, and the operational settings the eventual cutover
  needs. This is the first of four migration phases and is deliberately inert:
  no page, route, guard, or component reads any of it, the existing roster stays
  fully authoritative, and site behavior is unchanged. Applying the migrations is
  the only operator action required.
- **A new `npm run verify:invariants` gate checks the association's data for
  contradictions.** Fifteen checks cover foreign-key integrity, overlapping
  ownership, representation, board-term and office periods, parties missing their
  person or organization record, audit-ledger completeness and causal ordering,
  and the standing prohibition on any record linking a ballot to a voter. It
  reports identifiers and codes only, never personal information, and exits with
  a failure so a bad state blocks the next migration step rather than being
  noticed later. Pass `--local` or `--remote`.

### Changed

- **Lots can now record when they were retired.** Properties gain a retirement
  day and timestamp, both empty for every existing property and read by nothing
  yet. The day may be absent while the timestamp is set, because the current
  inactive flag carries no date and inventing one would assert a retirement that
  did not happen.
- Every value the new tables accept is now enforced by the database itself rather
  than only by the type system, so an out-of-range status, channel, or office can
  no longer be written by any route, script, or manual query.

## [0.4.16] - 2026-08-13

### Changed

- **The association glossary now names the board's actual offices.** The bylaws provide for a
  president, a vice-president, and a combined secretary/treasurer, not the three separate
  President, Secretary, and Treasurer offices the glossary and ADR 0022 previously described. The
  board composition rule now counts only current terms toward its three-to-five range, and an
  office assignment is documented as belonging to a single term rather than carrying across a
  later one.
- **Requiring a board-qualifying Lot is recorded as an association practice, not a bylaws rule.**
  The bylaws set no eligibility qualification for board service at all, so the planned model's
  mandatory qualifying Lot is a deliberate choice this project enforces and should not be cited as
  a governing-document requirement. ADR 0022 carries a dated correction for both points rather than
  a rewritten decision, so the original text and the correction both remain readable.
- **A board term is now described by when it overlaps rather than by how many are current.** Two
  terms may never overlap for the same person or the same qualifying Lot, which permits a scheduled
  successor term alongside a current one, and the glossary distinguishes a cancelled term that
  never began from a voided term that was never a fact. Planned documentation only; no behavior
  changes.

## [0.4.15] - 2026-08-13

### Changed

- **The association glossary now distinguishes identity and review history.** Identity Events,
  Review Flags, and Review Events describe durable verification and follow-up records separately
  from roster and access changes, while Roster Redaction now states its enforceable boundary over
  authoritative and directly derived roster data without claiming erasure from independent records
  or backups.

## [0.4.14] - 2026-08-12

### Added

- **Association identity, ownership, board service, and access now have a shared domain model.** A
  new glossary and ADR define durable Lots, Persons, and Organizations; time-bounded Ownerships,
  Representations, Board Terms, and identity links; derived member authority; separate Board and
  System Administration Access; and immutable audit history. Existing ADRs now identify the older
  identity assumptions this model supersedes, while implementation remains separate future work.

## [0.4.13] - 2026-08-12

### Changed

- **Route-level D1 race tests now share one batch-interleaving harness.** The retained election,
  motion-voting, certification, and resolution tests continue to verify their distinct endpoint
  conflict behavior and atomicity without maintaining four copies of the same test utility.

## [0.4.12] - 2026-08-12

### Changed

- Updated `@testing-library/jest-dom` to 7.0.1. The other routine dependency updates tracked
  alongside it had already landed through earlier Cloudflare and dependency maintenance work.

## [0.4.11] - 2026-08-12

### Changed

- **Worker integration tests now run on Cloudflare's config-based Vitest pool.** Updated
  `@cloudflare/vitest-pool-workers` to 0.21.2 with its matching Wrangler 4.122.0 and workerd
  runtime, while preserving the existing Astro plugin graph and explicit Miniflare binding
  overrides. The committed Worker declarations now match the upgraded runtime.

## [0.4.10] - 2026-08-12

### Changed

- **Cloudflare runtime and binding types now come from the deployed Worker configuration.**
  Wrangler generates the committed declarations from the compatibility date, flags, bindings,
  and public environment template; CI rejects drift when that configuration changes. Application
  code no longer maintains parallel Worker binding interfaces or imports runtime globals directly.

## [0.4.9] - 2026-08-12

### Changed

- Updated `@cloudflare/workers-types` to 5.20260809.1 and `@napi-rs/canvas` to 1.0.5.

## [0.4.8] - 2026-08-12

### Fixed

- **Meeting approval provenance now names a real motion.** The board API rejects unknown approving
  motion IDs, while the database enforces the relationship and clears it if the motion is deleted.
  The upgrade preserves valid existing approval links and safely clears legacy dangling values
  without deleting meeting motions or votes.

## [0.4.7] - 2026-08-12

### Fixed

- **Resolution lifecycle transitions now fail cleanly when board actions race.** Adoption and
  supersession recheck their lifecycle preconditions at the mutation boundary, so a stale caller
  receives a readable conflict instead of overwriting the winning adoption or surfacing a raw D1
  uniqueness error. Supersession still moves the new and predecessor resolutions together, and a
  losing request leaves its draft unchanged.

## [0.4.6] - 2026-08-11

### Changed

- Updated `@anthropic-ai/sdk` to 0.116.0, `@cloudflare/vitest-pool-workers` to 0.20.3,
  `@cloudflare/workers-types` to 5.20260808.1, and `@types/node` to 26.2.0.

## [0.4.5] - 2026-08-11

### Fixed

- **Type checking no longer applies Cloudflare Workers globals to code that runs on Node.** The
  repository previously checked every file in one TypeScript program, so the Workers ambient
  declarations that the application needs also reached the operator scripts and the jsdom unit
  tests, which never run on Workers. When `@cloudflare/workers-types` began declaring `Buffer`,
  `process`, and `global` as untyped values for Node compatibility, those declarations shadowed
  Node's own and silently removed `Buffer.equals` and `Buffer.toString(encoding)` from Node-only
  code, failing the type check on an otherwise routine dependency update. Node-side files are now
  checked as their own program that omits the Workers types, and `npm run check` runs both
  programs. Declarations that both programs need moved to a shared ambient file that names
  Cloudflare types explicitly instead of relying on globals.

## [0.4.4] - 2026-08-10

### Security

- **Updated `nanoid` to the patched 3.3.18 release.** The lockfile now resolves the identifier
  generator that PostCSS pulls in through Vite outside the range affected by an infinite loop in
  `customAlphabet`/`customRandom` when called with a size of zero (GHSA-2v37-7h3g-55p8,
  CVE-2026-67213). Nothing in the deployed Worker reached the affected code — PostCSS calls only
  the fixed-size `nanoid(6)` during the build — so this closes the advisory rather than a live
  exposure. Dependabot reported the fix as impossible because every top-level package reaches the
  vulnerable version through one pinned PostCSS release; the caret range it already declares
  admits the patched version, so re-resolving the lockfile was sufficient and no dependency
  override was needed.

## [0.4.3] - 2026-08-10

### Changed

- **Moved the project compiler to TypeScript 7.** TypeScript and JavaScript sources now pass the
  native TypeScript 7 compiler before Astro diagnostics run. Until Astro supports TypeScript 7's
  native compiler API, its unchanged checker runs in a locked, isolated TypeScript 6 environment
  that is installed automatically with the project.

## [0.4.2] - 2026-08-10

### Added

- Added type-aware Oxlint as the repository's JavaScript and TypeScript correctness linter,
  including native React Hooks and Vitest checks, the TypeScript 7 `typescript-go` backend,
  safe-fix scripts, and a required CI gate. The TypeScript configuration no longer relies on the
  TypeScript 7-incompatible `baseUrl` option.

## [0.4.1] - 2026-08-10

### Changed

- Updated Astro to 7.2.0, the Cloudflare adapter to 14.2.0, Better Auth to 1.6.26, and the
  Cloudflare Workers Vitest pool to 0.20.2.

## [0.4.0] - 2026-08-09

### Added

- **Shipping now evaluates release impact before choosing a version.** The `/ship` skill classifies
  the complete branch diff as major, minor, or build using project-level compatibility rules,
  explains the decision, and idempotently starts a new release line when a major or minor increase
  is warranted. Dependency version labels no longer stand in for the project's own release impact.

## [0.3.72] - 2026-08-09

### Changed

- **Brought the `code-reviewer` agent's rules up to the current codebase.** Its checklist was
  frozen at the pre-voting era; it now also covers the two-layer gating of `/api/admin`,
  `/api/member`, and `/api/vote`, unconditional draft filtering with 404-masking, transition-only
  fields, `ballot_choices` secrecy, single-batch D1 write integrity, the
  `Number(x) || <default>` coercion trap, and the Drizzle ALTER-added-FK trap.
- The `/ship` skill's fast pre-push checks now include `npm run lint:coercions`, closing the gap
  where a branch could pass `/ship` locally and still fail that CI gate, and the `/code-review`
  skill's Standards axis now always reads `AGENTS.md` — previously it looked only for files this
  repo doesn't have, so reviews ran blind to the documented house rules.
- Localized four generic third-party skills to this repo so they stop pointing agents at wrong
  or forbidden locations: `teach` works under `private/teach/` instead of the repo root,
  `implement` runs both test suites and never commits on `main`, `research` saves findings under
  the tracked `docs/` tree rather than the gitignored `docs/superpowers/`, and `wizard` keeps
  ephemeral scripts in `private/` instead of the committed `scripts/` directory.

### Removed

- Deleted the 25 unused `agents/openai.yaml` files from the authored skill tree (and their 25
  generated mirrors) — nothing in either CLI's toolchain read them. Agent tooling only; no
  application code changed.

## [0.3.71] - 2026-08-09

### Changed

- Recorded the repository's agent-skill configuration under `docs/agents/` — where issues live, the
  triage label vocabulary, and how the engineering skills should read the domain docs — with a
  pointer to each from `AGENTS.md`. Documentation only.

## [0.3.70] - 2026-08-09

### Fixed

- **A failed admin action now always shows the reason the server gave.** Twenty-two of the admin
  write helpers discarded the response body and reported only a status code, so explanations the
  routes go to real trouble over — "Proxy is in use (attendance) — remove those records first",
  "Inactive lots cannot be recorded present" — were replaced with `Delete failed: 409`. Surfacing
  the server's message is now a property of the shared request helper rather than something each
  of sixty-odd call sites had to remember.

### Changed

- Server tests no longer keep private copies of the shared row builders; the last three suites now
  use the common fixtures module. No behaviour changes.

## [0.3.69] - 2026-08-09

### Changed

- The protocol that keeps a multi-statement election change atomic — replacing typed tallies,
  replacing the ballot register, and certifying — now lives in one module instead of being spelled
  out separately in each of the three. The per-statement safety check was previously hand-copied
  eight times and is now generated once, so it cannot be forgotten on a new statement. No change to
  what any of the three actions does or to the errors they return.

## [0.3.68] - 2026-08-09

### Changed

- Added a structural test over the server read model, mirroring the one that already covers the
  admin routes: every read must declare whether it is filtered by the caller's tier, board-only by
  construction, or limited to lots the caller controls. A new read that declares none of the three
  now fails the build instead of relying on a reviewer noticing. No behaviour changes.

## [0.3.67] - 2026-08-09

### Fixed

- **Two member-record rules are now enforced by the server, not only by the browser.** An inactive
  lot can no longer be recorded present at a member meeting, nor have a vote recorded on a motion
  that has not yet opened — ADR 0015 makes deactivation the sanctioned way to pull a lot out of
  voting, and the quorum denominator already excludes it, so counting it inflated the numerator
  against a denominator that never included it. A member motion can no longer name a board member
  as mover or second, which is incoherent provenance for a motion moved by owners. Both rules
  previously existed only in the admin panel, so a direct API call bypassed them.
- **The motion editor is no longer offered while voting is open.** Any edit is refused in that
  state, so the Edit button produced a guaranteed error while the vote editor beside it had
  already hidden itself for the same reason.

### Changed

- An inactive lot may still be recorded **absent**, so a historical attendance roll stays
  re-saveable after a lot leaves the roster. Votes recorded after a motion has opened continue to
  use its frozen electorate, so a lot deactivated mid-vote remains correctable.

## [0.3.66] - 2026-08-09

### Fixed

- **The Elections panel no longer offers an add-candidate form that the server refuses.** A closed
  recorded election showed a working-looking form, but candidates can only be added while an
  election is a draft, so submitting it always failed. A candidate may also now be withdrawn from
  a conducted election while voting is open — the one change the record permits at that point,
  which the panel previously hid.

### Changed

- What the board may do to an election — edit, add or remove a candidate, type tallies or a ballot
  register, certify, uncertify, void, delete — is now decided in one place rather than by a single
  catch-all condition inside the list rendering, so each control matches the rule the server
  actually enforces.

## [0.3.65] - 2026-08-09

### Fixed

- **A lot deactivated while voting is open stays votable, and no longer takes the caller's other
  proxies with it.** The `/vote` page resolved a caller's lots from the general homeowner access
  set, which excludes inactive properties, while the cast endpoint correctly used the frozen
  electorate recorded when the occasion opened. Deactivating a lot mid-election therefore removed
  it from the page — along with any proxies that caller held for entirely unrelated lots — even
  though a ballot for it would still have been accepted. Both paths now resolve lots the same way,
  and eligibility remains the frozen snapshot's decision.

## [0.3.64] - 2026-08-09

### Changed

- Server tests now share one fixtures module (`test/server/fixtures.ts`) for the request helper,
  the row builders, and the foreign-key-safe table reset that each suite previously re-derived by
  hand. No application code or behaviour changes.

## [0.3.63] - 2026-08-09

### Fixed

- **Recording attendance or a member vote for an owner who does not exist now returns a readable 400.** `represented_by_owner_id` and `cast_by_owner_id` are real foreign keys to the owner
  roster, so an unknown id previously escaped `setMemberAttendance` and `setMemberVotes` as a raw
  database constraint error — a 500 with no explanation. Only the ballot register pre-checked it.
  All three entry-set routes now share one guard and answer the same way.

### Changed

- The rule that an entry names either a proxy or an acting owner but never both — the same
  invariant in member attendance, member votes, and the ballot register — is now defined once in
  the proxy guards rather than restated in each of the three routes.

## [0.3.62] - 2026-08-09

### Fixed

- **Large meeting archives and high-turnout elections no longer fail to load.** D1 accepts at most
  100 bound parameters per query, and two reads bound one parameter per row of a prior result
  without batching: the motion counts behind the public meeting list, and the per-lot address
  lookup behind the board Elections panel. An association with more than 100 approved meetings, or
  a single election in which more than 100 lots voted, hit `too many SQL variables` and the page
  failed outright. Both now batch, and the limit itself moved out of a private constant in the
  read model into `src/server/db/chunked.ts`, so future reads of the same shape inherit it.

## [0.3.61] - 2026-08-09

### Fixed

- **A failed admin panel load no longer hangs on "Loading…".** `useAdminResource` had error
  handling for saves but none for the load it runs on mount, so a rejected fetch left every
  affected admin panel stuck on its loading state, produced an unhandled rejection, and told the
  board nothing. The load now records a `loadError` and writes the same `"Error: …"` text into the
  message banner each panel already renders, so the failure is visible in all twelve panels
  without per-panel handling. `reload()` still rethrows after recording, because the panels call
  it from inside a save action — swallowing there would report success over a list that never
  refreshed.

## [0.3.60] - 2026-08-07

### Changed

- **Agent synchronization now starts from `.agents/skills`.** Each authored skill is a complete
  directory source, so synchronization safely replaces former junctions, regenerates
  `.claude/skills` for Claude Code, and emits `.codex/agents` custom-agent TOML from the authored
  Claude agent definitions. Format first, then run `npm run sync:agents`; generated trees should
  not be edited or replaced with skill symlinks.

## [0.3.59] - 2026-08-07

### Changed

- Bumped the direct development dependencies `@cloudflare/workers-types` from 5.20260801.1 to
  5.20260804.1 and `@testing-library/user-event` from 14.6.1 to 14.6.3.

## [0.3.58] - 2026-08-07

### Added

- **Completed the default-off live homeowner voting experience.** When official mode and live voting
  are both enabled, verified homeowners can use `/vote` to cast a conducted-election ballot or
  member-motion vote for their own lot or an occasion-valid proxy they hold. The review dialog names
  the pending selection and provenance, moves and traps keyboard focus, supports Escape/cancel with
  focus restoration, disables background voting controls, and warns that the homeowner cannot
  change, recover, or recast through `/vote`. An exact-204 success becomes a selection-free receipt;
  conducted-election choices are application-wide undisplayable and irreplaceable, while attributed
  member-motion votes remain board-correctable after close.
- **Added board controls for the complete live-voting lifecycle.** Site settings can enable or
  globally pause voting; the Elections panel separates draft/open **Active** records from durable
  **History**, opens and closes conducted elections, and monitors turnout by count and weight. The
  Meetings panel opens, closes, and reopens member-motion voting while preserving its frozen
  electorate and votes.

### Changed

- Opening an election or motion freezes active lots and voting weights as the historic denominator.
  Disabling official mode or live voting pauses new opens and casts without closing an occasion or
  deleting snapshots, turnout, votes, or retained choices; restoring both settings resumes an
  occasion that is still open. Closing a conducted election atomically derives its final aggregate
  candidate totals and moves it to History, while a closed member motion may reopen against its
  original snapshot.

### Security

- The voting route requires the `Origin` header to equal the request URL's origin exactly before it
  processes JSON, session, role, or resource input. Casting repeats official-mode/live-voting,
  visibility, own-lot or held-proxy authority, frozen eligibility and weight, open-state, and
  one-cast checks inside the atomic D1 mutation, so a racing pause, close, authority change, or
  duplicate leaves no partial write.
- Conducted turnout and retained choices remain structurally non-linked: choice rows carry only
  election, candidate, and frozen weight, with no ballot, lot, owner, proxy, caster, timestamp,
  shared receipt, or other identity join field. No live candidate tally or lot-to-choice history is
  exposed; totals appear only after close. Rare weights, SQLite insertion order, and D1 Time Travel
  remain documented residual inference limits rather than a claim of mathematical anonymity.

## [0.3.57] - 2026-08-06

### Security

- **Updated `js-yaml` to the patched 4.3.1 release.** The lockfile now resolves Astro's YAML
  parser dependency outside the range affected by quadratic CPU consumption during `!!omap`
  parsing (GHSA-5p4m-2wfm-xmqj).

## [0.3.56] - 2026-08-06

### Added

- **Added the default-off homeowner casting API and eligible-caller read model.** `POST /api/vote`
  accepts final conducted-election ballots and one-time member-motion votes for a verified lot or
  an occasion-scoped proxy the caller holds. The server-only open-voting projection returns visible
  open occasions, caller-controlled eligible lots, frozen weights, valid owner/proxy options,
  election candidates, and only a per-lot `hasCast` receipt. There is still no GET voting API,
  `/vote` page, navigation entry, homeowner voting UI, or new admin UI.

### Security

- **Made the voting surface fail closed before input or resource processing.** Both middleware and
  the route guard require official mode and live voting first, then exact equality between the
  required `Origin` header and request origin, JSON media type, an authenticated session, and the
  homeowner role. Unknown or out-of-tier occasions remain `404`, and own-lot or held-proxy
  authority is checked server-side.
- **Kept record-date weights and race checks inside the atomic write boundary.** Election turnout
  and identity-unlinked retained choices are inserted together using only the frozen eligibility
  snapshot; motion votes use the corresponding frozen motion weight. Mutation predicates repeat
  visibility, authority, open state, feature flags, and one-cast-per-lot checks, so a racing close,
  global pause, authority change, or duplicate cast records nothing and returns `409`. Disabling
  official mode or live voting pauses new casts without deleting snapshots or voting history.

## [0.3.55] - 2026-08-06

### Added

- **Added the default-off foundation for live homeowner voting without exposing a homeowner voting
  route yet.** Site settings now persist a fail-closed `liveVotingEnabled` flag, and additive D1
  migrations introduce identity-unlinked retained `ballot_choices`, frozen election and motion
  eligibility snapshots, member-motion voting state, and a monotonic correction revision. No `/vote`,
  `/api/vote`, casting flow, or homeowner voting UI is part of this release.

### Changed

- **Conducted elections and member motions now have atomic board-only lifecycle foundations.**
  Opening freezes the active-property electorate and weights; conducted-election configuration and
  motion text are then protected as historical facts. Conducted elections publish no live tally
  and derive final candidate totals from retained choices only when closing. Motion close/reopen
  retains its original snapshot and votes, while state-plus-revision compare-and-swap prevents a
  stale board correction from overwriting an intervening session. Election, motion, and meeting
  deletion guards retain every record that has live-voting history.

### Security

- **Digital election choices are recountable without an explicit turnout identity link.** Choice
  rows contain no ballot, lot, owner, proxy, caster, timestamp, or other identity/join field;
  supported reads never correlate them to turnout, and ADR 0020 prohibits adding such a field.
  This is not mathematical anonymity: a rare or unique snapshotted weight retained on both turnout
  and choice rows may identify or narrow a property's selections, while SQLite insertion order and
  D1 Time Travel add residual operator-level temporal correlation risk.

## [0.3.54] - 2026-08-05

### Security

- **Cleared the Undici and Sharp dependency advisories in the Cloudflare development toolchain.**
  Miniflare now resolves Undici 7.29.0 and Sharp 0.35.2, while the refreshed Astro language-server
  chain resolves YAML 2.8.3; both production-only and full-tree npm audits now report zero
  vulnerabilities.

## [0.3.53] - 2026-08-05

### Changed

- **Refreshed the project roadmap around the shipped structured association record and made live
  homeowner voting the next product priority.** Architecture and operator documentation now cover
  meetings, resolutions, recorded elections, proxies, saved AI reports, the production migration
  ledger, and the fact that Worker deployments do not apply D1 migrations automatically.

## [0.3.52] - 2026-08-05

### Changed

- Bumped the transitive development dependency `fast-uri` from 3.1.4 to 3.1.5.

## [0.3.51] - 2026-08-04

### Changed

- Bumped `@cloudflare/vitest-pool-workers` from 0.19.0 to 0.20.1,
  `@cloudflare/workers-types` from 5.20260730.1 to 5.20260801.1, `@types/react` from 19.2.17 to
  19.2.18, `@types/react-dom` from 19.2.3 to 19.2.4, and `@vitejs/plugin-react` from 6.0.4 to
  6.0.5; the refreshed lockfile also updates Wrangler from 4.115.0 to 4.118.0.

## [0.3.50] - 2026-08-04

### Added

- **Verified homeowners can now grant and revoke proxies online when the site is operating in
  official HOA mode.** The new Proxies page lists the caller's active lots, published upcoming
  member meetings and elections, proxies they granted, and proxies they hold. A grant identifies
  the granting owner, resolves the holder from an active-owner street-address lookup, and stays
  tied to exactly one occasion; an unused grant can be revoked until that occasion has passed,
  while a proxy already cited by attendance, a vote, or a ballot remains protected from deletion.

### Security

- Homeowner proxy pages and APIs fail closed when official mode is off, require a current verified
  lot, scope grants and revocations to that lot, and return indistinguishable not-found responses
  for hidden occasions and foreign proxy ids. Holder lookup returns only active-owner names and
  opaque ids—never contact data—and held proxies redact occasion titles and dates above the
  caller's visibility tier. The occasion cutoff follows the association's `America/New_York`
  calendar day, and the grant form invalidates stale holder selections after address changes,
  failed lookups, or out-of-order responses. See
  [ADR 0019](docs/adr/0019-homeowner-writes-official-mode-gate.md).

## [0.3.49] - 2026-08-03

### Added

- **Recorded proxies can now be edited from the admin Proxies tab.** An Edit button on each proxy
  loads it into the form for correcting the holder's name, the holder-as-owner link, or which of
  the lot's owners granted it — the fields a mis-read paper form actually gets wrong. The lot and
  the occasion stay fixed while editing, since moving a proxy to another lot or occasion is a
  different proxy, not an edit; recording that remains delete-and-re-add, as before.

### Changed

- **A proxy can no longer be recorded against a board meeting.** Only member attendance, member
  votes, and election ballots can cite a proxy, so a proxy tied to a board meeting could never be
  used — it was an inert row waiting to confuse someone. The Proxies tab now offers only member
  meetings as occasions, and the API refuses a board-meeting proxy outright, so the rule holds
  even for a caller bypassing the picker. Election occasions are unchanged, and any proxy recorded
  against a board meeting before this rule still displays in the record list.
- The proxy pickers in the attendance, vote, and ballot editors are now one shared component, so
  the rule for which proxies are offered — including "a proxy for the annual meeting also covers
  the election held there" — lives in exactly one place. No visible behavior changed.

## [0.3.48] - 2026-08-03

### Added

- **A proxies record: the board can now record that an owner authorised someone to act for their
  lot** at one meeting or one election, entered from the signed paper forms the association already
  collects. A proxy names the lot, the granting owner, and the holder — who need not be an owner
  (a spouse, a neighbour, an attorney); when the holder is an owner, the link is recorded too, so
  "whose proxies did Jane hold?" stays answerable. Each proxy is scoped to exactly one occasion,
  enforced by a database CHECK constraint rather than only a route guard, and one lot can hold at
  most one proxy per occasion. Revocation is deletion: an unused proxy is simply removed, while a
  proxy already cited by attendance, a vote, or a ballot is refused deletion with a message naming
  where it is used. See [ADR 0018](docs/adr/0018-proxies-record-via-proxy-consolidation.md).
- A new **Proxies** tab in the admin panel records and deletes proxies, grouped by the meeting or
  election they cover, so the board sees "who is covered for the March meeting" at a glance. The
  attendance, vote, and ballot editors replace their old "via proxy" checkbox with a proxy picker
  that offers only the proxies actually valid for that lot at that occasion; choosing one clears
  the owner picker beside it, since who acted now lives on the proxy record itself.
- Recording attendance, votes, or ballots against a proxy is validated server-side, not just in
  the picker: the proxy must exist, must belong to the lot it is used for, and must be scoped to
  the occasion being written — a proxy signed for the March meeting cannot justify a vote at the
  June meeting. A proxy scoped to a meeting also covers an election held at that meeting, matching
  what a form signed "for the annual meeting" actually authorises, while a standalone election
  accepts only its own proxies.
- Migrations `0014` and `0015` add the `proxies` table and replace the free-floating `via_proxy`
  booleans on member attendance, member votes, and ballots with a real `proxy_id` reference —
  "acted by proxy" is now derived from an actual proxy on file rather than asserted by a checkbox
  nothing backed. All three tables carry no production rows, so the change rewrites no history.

### Changed

- Who held a lot's proxy is board-only. Public meeting and election pages still show that a lot
  acted by proxy — that fact carries the tier of the meeting or election it belongs to — but the
  proxy's identity, and even its opaque id, never appear on a public read, so two lots can never
  be publicly correlated to the same holder.
- Deleting a meeting is now also refused when an election's recorded ballots cite a proxy scoped
  to that meeting — previously reachable only through an unusual sequence (recording ballots under
  a meeting-scoped proxy, then detaching the election from the meeting), which would have surfaced
  as a raw database error instead of a readable message.

## [0.3.47] - 2026-08-03

### Added

- **A build check rejects numeric form values defaulted with `||`.** `Number('')` and `Number('0')`
  are both `0`, so a pattern like `Number(field) || 1` cannot tell an empty box from a typed zero
  and quietly substitutes the default — and because that happens in the browser, the server never
  receives the zero to reject it, so nobody sees an error. This shipped twice as a real bug: a
  lot's vote weight became 1 when a board member entered 0, and a candidate's tally was stored as
  a genuine zero when the field was simply left blank. Both were caught in review before release;
  the check now fails the build instead of relying on someone noticing.

## [0.3.46] - 2026-08-02

### Added

- **An elections book records the outcome of board elections held on paper**, distinct from the
  meeting record's motions and from the resolutions book's standing rules: an election has its own
  title, seat count, election date, and a roster of candidates, each with a name, an optional
  statement, and a per-candidate tally. The ballot itself is never linked to a candidate anywhere
  in the record — only that a lot returned a ballot is stored, which is what makes the aggregate
  turnout figure answerable while individual choice stays unrecorded, not merely hidden. See
  [ADR 0017](docs/adr/0017-elections-secret-by-construction.md).
- An election moves through four board-driven transitions: **close** ends voting and locks in the
  candidate roster and turnout as recorded; **certify** declares winners from the closed election's
  candidates and writes the board's official acceptance of the result; **uncertify** reverses a
  certification that needs correction; **void** abandons an election that should not stand as a
  record at all. A closed or certified election is a settled fact and is never surfaced to the
  public while still a draft or once voided, regardless of who is asking.
- **Certifying an election opens a term of service** for each winner on the board roster: a winner
  who already has a board-person record gets a new term starting from the date the board supplies,
  and a first-time winner gets a new board-person record created alongside it. A candidate cannot
  be certified into a term while they already hold one that hasn't ended, and the same candidate
  cannot win the same election twice.
- A new **Elections** tab in the admin panel creates elections, manages their candidates, records
  each candidate's tally and the per-lot ballots that produced the turnout figure, and drives all
  four transitions from the closed/certified/void state machine. A tally left blank stays
  unrecorded rather than counting as zero — the two are different facts, and a candidate whose
  tally was never entered is shown as not recorded on the public page instead of appearing to have
  been shut out.
- A new public page, `/elections`, lists closed and certified elections with each candidate's
  tally, winners marked, and turnout stated only in aggregate — lots and vote weight, both against
  their eligible totals — never the per-lot list of who returned a ballot. A visibility tier applied
  per election controls who sees it, the same as resolutions and meetings.
- Migration `0013` adds the `elections`, `candidates`, and `ballots` tables, with a unique index
  preventing two ballots from the same lot on one election and another preventing two candidates
  from sharing a sequence position within one election.

### Changed

- Deleting a meeting is now refused when an election records it as where it was held. The link
  would otherwise be dropped silently, leaving a certified election with no record of the meeting
  it took place at — unlink the election first if the meeting really needs to go.
- A term of service created by certifying an election can no longer be deleted directly from the
  board roster. Removing it that way would leave the election still claiming a winner whose term
  had vanished; uncertifying the election is the way to undo it, which removes the terms it
  created and reopens the result for correction.

### Fixed

- A meeting's `body` (board vs. member) could previously be changed after creation through the
  general-purpose `PATCH` endpoint, even once the meeting already had attendance or votes recorded
  against the voter model that `body` selects — silently producing a meeting record whose attendance
  and vote rows no longer matched what the meeting claimed to be. `body` is now fixed at creation;
  changing it requires creating the meeting again with the right value.
- Deleting a board person linked to a candidacy previously raised a raw, uncaught D1 foreign key
  error instead of a clear response. The `board_people` delete pre-check now covers that case too,
  alongside the meeting-record references it already checked, and returns a `409` naming it.

## [0.3.45] - 2026-08-02

### Added

- **A resolutions book records the board's standing rules** — pool hours, parking, architectural
  guidelines, and similar policies adopted outside individual meeting motions. Each resolution is
  its own durable record with a citation number, title, body, and effective date, distinct from the
  meeting record's motions: a motion that fails still happened and stays in the meeting record, but
  only an adopted resolution appears in the book. Amending a resolution creates a new one that
  supersedes the old rather than editing it in place, so "what's in force today" is always a single
  lookup and the full history stays traceable back through the chain of replacements. See
  [ADR 0016](docs/adr/0016-resolutions-supersession-chain.md).
- A resolution moves through three board-driven transitions: **adopt** brings a drafted resolution
  into force with an effective date and, optionally, the motion that authorized it; **supersede**
  brings a new resolution into force while retiring its predecessor as superseded, both in one
  atomic write so the two can never land out of step; **repeal** retires an in-force resolution
  without replacing it, leaving its place in the chain intact for anyone tracing the history later.
- A new **Resolutions** tab in the admin panel creates and edits resolutions and drives all three
  transitions, grouping the book by status so what is currently in force reads first. Adopting or
  superseding offers a picker of recorded motions, so the rule can be tied back to the vote that
  authorized it without anyone handling an internal identifier. A resolution can be deleted only
  while still a draft; anything that has ever taken effect is permanent history.
- A new public page, `/resolutions`, lists in-force resolutions by default, with a toggle to include
  superseded and repealed ones, each with its full text and a rendered chain of what it supersedes.
  A visibility tier applied per resolution controls who sees it, and the chain itself respects that
  tier in both directions: an out-of-tier predecessor or successor shows only that a link exists,
  never its number or title.
- Migration `0012` adds the `resolutions` table, with unique indexes preventing two resolutions from
  sharing a citation number or both claiming to supersede the same predecessor.

### Changed

- Deleting a motion, or a meeting containing one, is now refused when a resolution cites that motion
  as the one that adopted it. Previously the deletion succeeded and silently detached the
  resolution's provenance, which nothing could restore — the link is recorded when the resolution is
  adopted and cannot be edited afterward. Ending a motion's tie to a resolution is now an explicit
  act rather than a side effect of tidying up a meeting.
- An effective date supplied when adopting or superseding a resolution must be a real calendar date.
  Dates that merely look well-formed, such as `2026-02-31`, are rejected rather than stored and
  displayed verbatim on the public page.

## [0.3.44] - 2026-08-01

### Added

- **Member meetings now record per-property attendance and votes**, alongside the existing board
  attendance and roll-call votes on the same meeting record. The admin panel's Meetings tab gains
  property-based editors for both; the public meeting page renders a weighted "N of M votes
  represented" attendance line and each property's vote on a motion.
- **Properties carry a vote weight** (defaulting to 1, one vote per lot), editable from the roster
  admin panel; a weight of zero is rejected, since a property that should not vote belongs at
  inactive status instead. Every member tally and quorum figure sums weight rather than counting
  properties, so associations that vote one-lot-one-vote see identical results to a simple count,
  and associations that weight by lot size or ownership share need no separate mode. See
  [ADR 0015](docs/adr/0015-weighted-member-voting.md).
- Migration `0011` adds `properties.vote_weight`, `member_attendance`, `member_votes`, and nullable
  mover/seconder property references on `motions`.

### Changed

- **Publishing a member meeting exposes each property's address alongside how it voted.** No
  resident names are published, but the admin panel now warns about this at the visibility
  control before a board member makes a member meeting public.

## [0.3.43] - 2026-08-01

### Added

- **Board meetings, motions, and roll-call votes are now a structured record**, with new public
  pages, `/meetings` and `/meetings/[id]`, listing and detailing approved meetings: attendance,
  each motion's text, mover and second, and how every board member voted, alongside a derived tally
  and the board's recorded outcome.
- A new **Meetings** tab in the admin panel creates and edits meetings (body, kind, date, time,
  location, a linked minutes document, a written summary), records board attendance, and manages
  each meeting's motions and roll-call votes.
- Four new tables (migration `0010`): `meetings`, `board_attendance`, `motions`, and `board_votes`.
  New board-only endpoints `/api/admin/meetings` (create, edit, attendance, approve, unapprove,
  delete) and `/api/admin/motions` (create, edit, votes, delete).

### Changed

- **A meeting only appears on the public pages once a board member explicitly approves it.**
  Publication now asks two questions instead of one: has this meeting been approved, and who may
  see it. Approving and unapproving are explicit actions, each recording (or clearing) who approved
  the meeting and when. See [ADR 0014](docs/adr/0014-meeting-record-status-gate.md).
- `ReportMarkdown` moved from the admin components to `src/components/react/`, gaining a safe-link
  allow-list so links inside a generated report render only when they point somewhere expected.

## [0.3.42] - 2026-08-01

### Security

- **The board-only API surface is now gated in middleware**, not only by a guard repeated by hand in
  every route handler. Requests to `/api/admin/*` are rejected before they reach a route — `401` for
  an anonymous caller, `403` for an authenticated non-board one, matching the codes `requireBoard`
  already returned. Previously `src/middleware.ts` protected the `/admin` pages but not the API
  behind them, so an admin route shipped without its guard would have been live and no existing test
  would have failed. Every handler keeps its own `requireBoard` call as the enforced layer; the
  middleware gate is a backstop.
- Added a structural test that enumerates every module under `src/pages/api/admin/` and asserts each
  exported verb rejects an anonymous caller. Per-resource gate tests only cover routes someone
  remembered to write a test for; this one fails when the _route_ is added, so a new endpoint cannot
  ship ungated.

See [ADR 0013](docs/adr/0013-admin-api-gated-in-middleware.md).

## [0.3.41] - 2026-08-01

### Added

- Board roster in the admin panel: board members with their offices and terms of service, on a new
  **The Board** tab. A person who leaves and returns keeps one entry with multiple terms.
- `board_people` and `board_terms` tables (migration `0009`), plus board-only
  `/api/admin/board-people` and `/api/admin/board-terms` endpoints.
- [ADR 0012](docs/adr/0012-board-record-as-structured-rows.md) — the board record is modeled as
  structured rows, a person and a term are separate entities, and board membership is independent
  of site accounts.

### Changed

- The admin **Board members** tab is now labeled **Board access**, since it manages who can sign in
  to the admin panel rather than who serves on the board.

## [0.3.40] - 2026-07-31

### Changed

- **Roadmap refreshed after the governing-documents report shipped.** The AI CC&R Compliance
  Report item is now marked partially implemented, pointing at the report feature released in
  0.3.39 and naming what it does not yet cover: the compliance angle proper — where current
  practice diverges from the governing documents — which needs a record of current practice to
  compare against, plus deferred refinements (a retention policy for saved report content, a
  structured-output query planner, saved-report list pagination, and skipping generation when
  retrieval returns nothing).
- Recorded three further product backlog items — minutes and motion/vote records, election
  management, and a reserve planning tracker — each gated on its own spec or a board decision, and
  added a Product Opportunities section that keeps longer-range product vision out of the backlog
  proper. No code or architecture changes accompany this; nothing here is scheduled work.

## [0.3.39] - 2026-07-31

### Added

- **Board members can generate saved, citable AI reports over the governing documents.** A new
  **Reports** section in the admin panel offers six curated topics (rentals & leasing, fences &
  improvements, assessments & collections, enforcement & fines, meetings & voting, maintenance
  responsibilities) plus a freeform topic box. Each report runs several targeted searches over the
  document library, pools the best excerpts, and streams a structured brief — Summary, What the
  documents say, Where it lives, Ambiguities and conflicts, Gaps — with `[Source N]` citations
  linking back to the tier-checked document downloads. Reports persist to a new `reports` table
  (migration `0008`) as a board-only history with view and delete (with confirmation); a failed or
  disconnected generation saves nothing. Freeform topics are expanded into search queries by a
  small Claude Haiku planning call that degrades gracefully to a single query if it fails.
- New board-only endpoint `POST/GET/DELETE /api/admin/reports` (SSE generation stream, metadata
  list, full detail, delete), fail-closed like the rest of the admin surface.

### Security

- Both AI calls behind report generation — the Haiku query planner and the Claude generation
  pass — receive only pseudonymized text via the same roster-based pseudonymization the document
  assistant uses; server tests assert no real roster values reach either payload. Saved report
  content is de-anonymized (real) text stored in D1 at the same board-only tier as the documents
  it cites.

## [0.3.38] - 2026-07-30

### Changed

- Bumped `@astrojs/cloudflare` from 14.1.6 to 14.1.7, `astro` from 7.1.5 to 7.1.6, and
  `@cloudflare/workers-types` from 5.20260729.1 to 5.20260730.1.

## [0.3.37] - 2026-07-29

### Changed

- Bumped `@astrojs/cloudflare` from 14.1.4 to 14.1.6, `@astrojs/react` from 6.0.1 to 6.0.2,
  `astro` from 7.1.3 to 7.1.5, `@astrojs/check` from 0.9.9 to 0.9.10,
  `@cloudflare/vitest-pool-workers` from 0.18.8 to 0.19.0, `@cloudflare/workers-types` from
  5.20260727.1 to 5.20260729.1, `@napi-rs/canvas` from 1.0.2 to 1.0.3, `@types/node` from 26.1.1
  to 26.1.2, `jsdom` from 30.0.0 to 30.0.1, and `pdfjs-dist` from 6.1.200 to 6.2.108.

## [0.3.36] - 2026-07-27

### Changed

- Bumped `@cloudflare/workers-types` from 4.20260702.1 to 5.20260727.1 (major version update).

## [0.3.35] - 2026-07-27

### Changed

- Bumped `jsdom` from 29.1.1 to 30.0.0 (major version update).

## [0.3.34] - 2026-07-27

### Changed

- Bumped `@anthropic-ai/sdk` from 0.114.0 to 0.115.0.

## [0.3.33] - 2026-07-24

### Changed

- Bumped the transitive `postcss` dependency from 8.5.16 to 8.5.23.

## [0.3.32] - 2026-07-24

### Added

- **Codex now runs this repo's agents and skills, generated from the Claude Code originals.**
  `.claude/agents/` and `.claude/skills/` remain the single source of truth, and
  `npm run agents:sync` renders the mirror Codex actually discovers at
  `.agents/skills/<name>/SKILL.md`. Skills copy verbatim under a provenance banner; subagents are
  re-rendered as skills — Codex has no project-level subagent registry — with the Claude-only
  `tools:`/`model:` frontmatter dropped and a short "delegated role" preamble added. `ship`,
  `code-reviewer`, and `docs-updater` are now reachable under the same names in either CLI. See
  [ADR 0011](docs/adr/0011-claude-sourced-agent-assets-mirrored-for-codex.md).
- **Drift between the source and that mirror is caught automatically.** `npm run agents:check`
  reports the exact missing, stale, extra, or orphaned paths and exits non-zero. It runs in CI on
  every pull request, in `/ship`'s fast checks, and from a `PostToolUse` hook that re-syncs the
  mirror the moment a `.claude/` agent or skill file is written, so an edit in one CLI cannot
  silently leave the other behind.

### Removed

- Deleted the hand-written `.codex/agents/*.toml` files. Codex reads neither `.codex/agents/` nor a
  repo-level `.codex/skills/`, so those files were parity in appearance only.

## [0.3.31] - 2026-07-24

### Changed

- Bumped `@anthropic-ai/sdk` from 0.113.0 to 0.114.0, `better-auth` from 1.6.24 to 1.6.25,
  `better-auth-cloudflare` from 0.3.0 to 0.3.1, and `@cloudflare/vitest-pool-workers` from 0.18.7
  to 0.18.8.

## [0.3.30] - 2026-07-23

### Changed

- Bumped `@anthropic-ai/sdk` from 0.112.5 to 0.113.0 and `better-auth` from 1.6.23 to 1.6.24.

## [0.3.29] - 2026-07-22

### Changed

- Bumped `@testing-library/jest-dom` from 6.9.1 to 7.0.0.

## [0.3.28] - 2026-07-22

### Changed

- Bumped the transitive `svgo` dependency from 4.0.1 to 4.0.2.

## [0.3.27] - 2026-07-22

### Changed

- Bumped the transitive `fast-uri` dependency from 3.1.2 to 3.1.4.

## [0.3.26] - 2026-07-22

### Changed

- Bumped `@anthropic-ai/sdk` from 0.112.4 to 0.112.5, `react` and `react-dom` from 19.2.7 to
  19.2.8, `@cloudflare/vitest-pool-workers` from 0.18.6 to 0.18.7, and `@vitejs/plugin-react` from
  6.0.3 to 6.0.4.

## [0.3.25] - 2026-07-21

### Changed

- Bumped `@anthropic-ai/sdk` from 0.112.1 to 0.112.4, `@astrojs/cloudflare` from 14.1.3 to 14.1.4,
  `astro` from 7.1.1 to 7.1.3, and `prettier` from 3.9.5 to 3.9.6.

## [0.3.24] - 2026-07-17

### Changed

- Bumped `@anthropic-ai/sdk` from 0.111.0 to 0.112.1, `astro` from 7.0.9 to 7.1.1, and
  `@cloudflare/vitest-pool-workers` from 0.18.4 to 0.18.6.

## [0.3.23] - 2026-07-15

### Changed

- Removed the per-turn documentation-freshness Stop hook from `.claude/settings.json`.
  Documentation is now kept current at ship time by the `ship` skill's scoped `docs-updater` pass,
  so routine work no longer triggers an end-of-turn docs check.

## [0.3.22] - 2026-07-15

### Fixed

- **The admin sidebar's "View site" and "Log out" links stay in view on long pages.** The left
  navigation no longer stretches to match tall page content — most noticeable on the Documents
  panel, where reaching the footer actions previously meant scrolling to the very bottom. The
  sidebar is now pinned to the viewport height and scrolls on its own when it can't fit, so its
  footer actions remain visible regardless of how long the main content is.

## [0.3.21] - 2026-07-15

### Added

- **A `ship` skill now takes a finished branch to an open PR.** Running `/ship`
  (`.claude/skills/ship/`) refreshes the docs, writes the CHANGELOG entry for the exact version
  the merge will mint, runs the fast format and type checks, and opens or updates the pull
  request — so the changelog stays in lockstep with the release tags instead of drifting behind
  them.
- **CI now guards the changelog against drift.** A new "Changelog Version" workflow
  (`.github/workflows/changelog.yml`) fails any non-dependabot pull request unless `CHANGELOG.md`
  documents the version that PR's merge will mint. The target version is computed by the new
  `scripts/next-version.sh`, which mirrors the auto-tagging algorithm in `version.yml`. Dependabot
  PRs are exempt; their entries are backfilled by `/ship` on the next human PR.

## [0.3.20] - 2026-07-15

### Changed

- Dependabot pull requests are now labeled by ecosystem (`npm`, `github-actions`).

## [0.3.19] - 2026-07-15

### Changed

- Bumped `actions/setup-node` from 6 to 7 in the CI workflow.

## [0.3.18] - 2026-07-15

### Changed

- Dependabot now checks for updates daily at 05:00 instead of on its previous schedule.

## [0.3.17] - 2026-07-14

### Changed

- Bumped `@astrojs/cloudflare` from 14.1.2 to 14.1.3 and `astro` from 7.0.7 to 7.0.9.

## [0.3.16] - 2026-07-13

### Changed

- Bumped `@anthropic-ai/sdk` from 0.110.0 to 0.111.0.

## [0.3.15] - 2026-07-13

### Added

- **Search the admin document library by name.** The board's Documents panel now has a search box
  that filters the list as you type, matching either the document title or the underlying uploaded
  filename (case-insensitive). It works alongside the existing visibility tabs — searching narrows
  within the selected tier — so finding one document among hundreds no longer means scrolling.

## [0.3.14] - 2026-07-13

### Fixed

- **Scanned PDFs are correctly flagged "Not searchable" again.** Image-only PDF uploads were being
  marked searchable even when no text could be extracted, because the searchability check counted
  the metadata boilerplate that Workers AI wraps around every document. The check now measures only
  the extracted page text, so a scan with no real content is flagged "Not searchable" and becomes
  eligible for the `npm run ocr:scanned` recovery job. Text-native files (`.md`/`.txt`/`.csv`) are
  unaffected, and the stored search copy still keeps the document's metadata for retrieval context.

## [0.3.13] - 2026-07-12

### Added

- **Scanned PDFs can now be made searchable.** A new operator command
  (`npm run ocr:scanned`) OCRs scanned/image-only PDF uploads — which upload fine
  but were flagged "Not searchable" — into the assistant's search index, using
  Cloudflare Workers AI (document content stays within Cloudflare). Results become
  searchable at the next search sync.

## [0.3.12] - 2026-07-12

### Changed

- The assistant's "general knowledge only" empty-retrieval notice now has a distinct tint so it
  stands out from the answer instead of blending in. (Internal: simplified a pseudonymizer dedup
  key; no behavior change.)

## [0.3.11] - 2026-07-12

### Added

- **New document uploads become assistant-searchable automatically.** Uploading a document now
  builds its search index copy (via Cloudflare Workers AI), so board members no longer need an
  operator to re-run the import for a new file to show up in the assistant. Files that can't be
  converted to searchable text (scans or unsupported formats) are marked "Not searchable" in the
  admin Documents panel and still download normally.

## [0.3.10] - 2026-07-12

### Changed

- **Assistant is clearer and more accurate.** When no documents match a question, the answer is now
  flagged as general-knowledge-only; each cited excerpt shows its category and (pseudonymized)
  title; and stale index entries with no matching document are ignored instead of showing an empty
  citation. A "New conversation" button resets the chat.

### Fixed

- **Assistant stops garbling document numbers and words.** The PII pseudonymizer no longer masks
  arbitrary long/bare numbers as phone numbers, and no longer replaces common English words that
  happen to match a resident's name token. Roster phone numbers are still masked in any format, and
  conversation history is fully pseudonymized before any length cap is applied.

### Security

- Document titles sent to the AI provider are now pseudonymized (previously they were withheld);
  roster names, addresses, phones, and emails are still always masked.

## [0.3.9] - 2026-07-12

### Changed

- Documentation and internal tooling only — public docs brought in line with the already-shipped AI
  assistant, a docs-freshness automation fix, and a changelog restructure. No user-facing changes.

## [0.3.8] - 2026-07-12

### Fixed

- **Assistant no longer hangs on a full roster** — the PII pseudonymizer's surrogate name pools
  were finite, so a large enough roster could exhaust them mid-request and spin forever, hanging
  the Worker on every assistant call. Surrogate generation is now injective over an unbounded index
  range (deterministic disambiguation tiers), so it always terminates. Answer generation also gets
  more token headroom so adaptive thinking no longer starves the visible answer, and a cut-off reply
  now shows a visible "cut off by the length limit" notice instead of ending silently.

### Security

- Generated surrogate names are now checked against the roster so a disambiguated placeholder can
  never coincide with a real resident's actual name.

## [0.3.7] - 2026-07-11

### Changed

- **Document search index split from the download library** — the AI assistant now retrieves over
  a dedicated Markdown index (one `rag/<uuid>.md` per document, indexed by Cloudflare AI Search)
  instead of the raw files, so scanned and oversized documents become searchable while citations
  still link to the original human-readable file for download. Deleting or de-duplicating a document
  now also removes its search-index copy. The document library's category list expanded from 5 to 16
  for finer organization.

## [0.3.6] - 2026-07-10

### Changed

- **Hybrid assistant answers** — answers now draw on both the documents and general knowledge,
  clearly labeling which parts come from the documents (cited by `[Source N]`) versus general
  knowledge not found in them.

## [0.3.5] - 2026-07-10

### Fixed

- **Assistant retrieval works in production** — an unexpected Cloudflare AI Search response shape
  returned a production `500` on every question; the response is now normalized so document search
  returns results.

## [0.3.4] - 2026-07-10

### Added

- **Board-only AI document assistant** — ask questions about the document library from the admin
  panel and get streamed answers with per-document citations that link back to the tier-checked
  download (Cloudflare AI Search retrieval + Claude generation).

### Security

- The assistant pseudonymizes known resident PII (current and former owners, best-effort and
  roster-based) before sending document excerpts to Anthropic; document titles are never sent.

## [0.3.3] - 2026-07-10

### Changed

- Internal cleanup of the duplicate-resolution response payload (removed a vestigial `deleteIds`
  field and a stale test payload). No behavior change.

## [0.3.2] - 2026-07-10

### Changed

- Dependency updates (Dependabot: npm minor/patch group).

## [0.3.1] - 2026-07-10

### Changed

- **Duplicate review remembers resolved groups** — resolving duplicates now marks the file(s) a
  board member keeps with a `keep_verified_at`/`keep_verified_by` state, and the admin
  **Duplicates** panel hides any group whose members are all already kept-verified instead of
  re-showing it on every visit. Resolving now takes an explicit list of files to keep alongside
  the files to delete, rather than a single keeper, so a "keep all" action can mark a group
  reviewed without deleting anything. If a later upload is confirmed as a near duplicate of a
  previously-kept file, that file's kept state is cleared so the group resurfaces for review. The
  panel also adds a per-file "View" link and a "kept" badge.

## [0.3.0] - 2026-07-09

### Changed

- **Release-line versioning scheme** — adopted the `<major>.<minor>.<build>` release-line tagging
  used for these releases (the first tag on a line uses the package build value; later merges on the
  same line increment the build segment), replacing the earlier four-part build tags.

## [0.2.2] - 2026-07-09

### Changed

- Dependency updates (Dependabot: npm minor/patch group).

## [0.2.1] - 2026-07-08

### Changed

- Introduced `AGENTS.md` as the canonical contributor/agent guide and pointed the docs and agent
  references at it.

## [0.2.0] - 2026-07-08

Initial public release for the resident-run Valleys at Ashebrook site. This release establishes the
Cloudflare Workers/D1/R2 foundation, homeowner verification, board admin workflows, document
library, security hardening, public documentation cleanup, and the remaining roadmap.

### Added

- **Roadmap, architecture, and ADR docs** — remaining roadmap work now lives in `ROADMAP.md`,
  public architecture is summarized in `docs/architecture.md`, and architecture decision records
  live under `docs/adr/` for durable choices that future roadmap work should preserve.
- **Scheduled verification cleanup** — the Worker now exposes a daily scheduled handler that purges
  old consumed/expired property-verification rows and resolved manual-approval rows through the
  shared cleanup routine.
- **Document deduplication** — documents now store a nullable SHA-256 `content_hash`; board uploads
  block exact duplicates, warn on metadata-only near duplicates with an explicit override, and a new
  admin **Duplicates** panel plus `npm run docs:dedupe` dry-run/commit script help clean up the
  imported archive.
- **Board-editable disclaimer and About copy** — the footer "not affiliated" disclaimer and the
  `/about` page text are now editable from the admin **Site Settings** panel (two new fields on the
  site settings blob — no migration). Left blank, both fall back to the built-in copy, so existing
  deployments render unchanged; changing this text no longer needs a code deploy.
- **Signed-in presence in the header** — the public header now reflects the visitor: anonymous
  users get **Sign in** / **Register** links, a signed-in user without a verified home gets a
  **Verify your property** link, board members get an **Admin** link, and any signed-in user gets a
  **Sign out** control — replacing the single hardcoded "Admin sign in" link. Homeowners no longer
  have to guess the `/login`, `/register`, or `/verify-property` URLs.
- **Tiered content + document library** — site content served from Cloudflare D1 with
  `public | homeowner | board` visibility tiers, document files in R2 behind a tier-checked
  download endpoint, and an import pipeline for the document archive (replacing the earlier
  Firebase/Firestore stack).
- **Identity & roles** — homeowner and board accounts on Better Auth (email/password + admin
  plugin), with possession-based homeowner verification: a one-time code sent to the phone/email
  already on the owner roster (Resend / Twilio), gated by Cloudflare Turnstile. Roles are enforced
  server-side and fail-closed.
- **Resident rebrand + official mode** — the public site is branded "The Valleys at Ashebrook
  Residents", with an admin-toggleable official-mode flag that switches on official-HOA
  presentation (branding, footer disclaimer, HOA-only surfaces such as dues).
- **People-per-home roster** — the flat owner list split into `properties` (homes) and `owners`
  (people), verification matched by home with the code fanned out to all contacts on file, and a
  per-person spreadsheet import.
- **Roster & members admin UI** — board-only Roster (properties/owners CRUD) and Members
  (approval queue / revoke) sections in the admin panel.
- **Board members admin panel** — a board-only **Board members** section that promotes another
  account to `board` and demotes a board member (the last remaining board member can't be demoted),
  making board handoff a supported workflow via direct database writes rather than the Better Auth
  admin API.
- **Admin content management** — announcements, documents, dues, and site settings managed through
  the board-only admin panel.
- **First-board bootstrap endpoint** — a permanent `POST /api/bootstrap/board` creates the very
  first `board` account (which can't be made through the self-service flow), replacing the old
  hand-written temporary-route procedure. It requires a bootstrap secret matched in constant time
  plus first-board account config.
- **SEO basics** — a branded custom 404 page, a `robots.txt` (allowing public content, disallowing
  `/admin` and `/api`), and a `/sitemap.xml` of the public content pages. The sitemap is served by
  a small SSR route rather than `@astrojs/sitemap`, which emits nothing under full-SSR output.

### Changed

- **Public setup vs. private operations docs** — public `SETUP.md` now stays generic and
  resident-run-site focused, while deployment-specific runbooks, roster erasure commands,
  bootstrap details, and backup notes belong under gitignored private operations docs.
- **Release-line tag workflow** — the version workflow now allows the first tag on a release line
  to use the package patch value, so this initial release can be tagged `v0.2.0`; later merges on
  the same line continue as `v0.2.1`, `v0.2.2`, and so on.
- **CI and deployment posture** — the build workflow runs the Worker/D1 integration suite, Vitest
  coverage thresholds are set from the current baseline, CodeQL stays in GitHub default setup, and
  production deploys intentionally remain with Cloudflare Workers Builds rather than a duplicate
  GitHub deploy workflow.
- **Shared admin-manager scaffolding** — the board admin managers (announcements, documents, dues,
  site settings, roster, board members) now share a `useAdminResource` hook for the load / busy /
  status-message boilerplate each was repeating by hand, instead of duplicating the same
  `try/catch/finally` save logic six times. No behavior change.
- **Public content is now server-rendered** — announcements, documents, and dues are read in each
  page's Astro frontmatter (tier-filtered by the visitor's role) and rendered server-side instead of
  fetched client-side into `client:only` islands. The HTML now ships with the real content — better
  SEO, faster first paint, and it works with JavaScript disabled — rather than a "Loading…"
  placeholder. The `/api/content/*` endpoints remain for the admin panel.
- **Database uniqueness + hot-path indexes** — migration `0003` adds a `UNIQUE` index on
  `properties.address_normalized` and on `user_property_links (user_id, property_id)`, plus indexes
  on the roster/verification/content hot-read columns (`owners.property_id`,
  `property_verifications.user_id`, `manual_approval_queue.status`, `documents.visibility`,
  `announcements (visibility, date)`). Creating or renaming a property to a duplicate address now
  returns `409` instead of an opaque `500`, and re-verifying (or re-approving) a home no longer
  accumulates duplicate ownership links.
- **Enabled Workers Logs** — `[observability]` turned on in `wrangler.toml` so production
  invocation logs, console output, and errors are visible from the Cloudflare dashboard. Also
  removed a stray `console.log` from the site-settings read endpoint.
- **Resolve the caller once per request** — API routes now read the auth context the middleware
  already put on `locals` (via a new `resolveAuthContext` helper and a `requireBoard` that takes
  `locals`), instead of each route re-running a full Better Auth session + D1 role/link lookup. A
  fail-closed fallback preserves behavior when `locals` is absent (e.g. direct handler invocation
  in tests).

### Removed

- **Stale public execution docs** — old implementation handoff files and the
  `docs/superpowers/` scratch/spec tree were removed from the public documentation surface after
  preserving durable decisions in ADRs.
- **Stale Firebase `.gitignore` entries** — the project no longer uses Firebase/Firestore, so the
  `.firebase/` and `*firebase*-debug.log` ignore block was dropped. (The `SESSION` KV binding and
  the `requirePropertyAccess` guard were investigated as possible cruft too but both are
  load-bearing — the binding is required by the Cloudflare adapter and the guard backs a planned
  feature — so they were documented in place rather than removed.)

### Fixed

- **Local sign-in works under `npm run dev`** — `http://localhost:4321` is now a trusted Better Auth
  origin, so signing in on the dev server no longer fails with an origin error (the dev server's
  `BETTER_AUTH_URL` points at the production URL, which had left localhost untrusted). Production
  auth is unaffected.
- **Property-verification flow polish** — the single-use Turnstile token is now reset after every
  verification request, so retrying after a rate-limit or error no longer fails with "Bad captcha";
  the one-time code message now names the (masked) requesting account (e.g. `Requested by
j***@gmail.com`) so a recipient can tell a real request from an attacker probing their contact;
  and a successful confirmation shows a success state with a link to the resident documents (a full
  navigation that re-resolves the now-homeowner role).

### Security

- **Roster PII operating stance** — setup/security docs now state where roster data comes from, that
  it is used for owner verification, how removal requests are handled, and how D1 restore/export
  retention works.
- **Verify-request rate limiting** — `POST /api/verify/request` is throttled in KV with a per-user
  cooldown plus daily caps per user and per property; the limit surfaces as a `429` in the verify
  form, curbing abuse of the SMS/email fan-out.
- **Document upload allowlist + canonical content type** — uploads are restricted to an extension
  allowlist and stored with a server-derived content type (HTML and SVG excluded as stored-XSS
  vectors); disallowed types are rejected with `415`.
- **Hardened document downloads** — responses are sent with `nosniff`, forced to `attachment` for
  anything other than PDF, and given a sanitized filename.
- **Baseline security headers** — every response now carries `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and an **enforced**
  Content-Security-Policy. The policy allows exactly the third-party resources the site uses
  (Google Fonts, the Google Calendar embed, Turnstile, Web3Forms) plus the Cloudflare Web Analytics
  beacon that Cloudflare's edge injects, and was flipped from Report-Only to enforced after auditing
  every resource against the directive list.
- **HMAC-keyed, constant-time one-time codes** — verification codes are stored only as keyed
  HMAC-SHA-256 hashes and compared in constant time, so a leaked database backup can't be reversed
  with a precomputed table.
- **Settings validated on write, normalized on read** — dues and site settings are coerced and
  validated so malformed values can't reach rendering.
- **Impersonation/ban/set-role closed to board sessions** — the Better Auth admin-plugin
  capabilities are intentionally not granted; all role changes are direct, board-only database
  writes.
- **Fail-closed first-board bootstrap** — the new `POST /api/bootstrap/board` self-disables the
  moment any board account exists (`410`), so the bootstrap can no longer be a forgotten,
  standing role-escalation route the way the previous hand-added temporary endpoint could. A
  missing `BOOTSTRAP_SECRET` is treated as closed (`403`), never as "unset means open".
- **Public documents read no longer leaks storage metadata** — `GET /api/content/documents` now
  projects only the `DocumentItem` contract (id, title, category, visibility, updatedAt); the
  internal R2 object key, filename, byte size, and content type are no longer sent to callers.
- **Admin write validation** — announcement, property, owner, and document writes now trim, cap
  length, validate enums/dates, drop unknown keys, and reject empty required fields with a `400`
  (instead of persisting coerced, unvalidated strings). Malformed JSON bodies return `400` rather
  than an opaque `500`, the public announcements `limit` is clamped to a non-negative integer (a
  negative value previously dropped items off the end), and the members "approve" action refuses a
  `propertyId` that doesn't exist (`404`) or is inactive (`409`).

[Unreleased]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.63...HEAD
[2.37.63]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.62...v2.37.63
[2.37.62]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.61...v2.37.62
[2.37.61]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.60...v2.37.61
[2.37.60]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.59...v2.37.60
[2.37.59]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.58...v2.37.59
[2.37.58]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.57...v2.37.58
[2.37.57]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.56...v2.37.57
[2.37.56]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.55...v2.37.56
[2.37.55]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.54...v2.37.55
[2.37.54]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.53...v2.37.54
[2.37.53]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.52...v2.37.53
[2.37.52]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.51...v2.37.52
[2.37.51]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.50...v2.37.51
[2.37.50]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.49...v2.37.50
[2.37.49]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.48...v2.37.49
[2.37.48]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.47...v2.37.48
[2.37.47]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.46...v2.37.47
[2.37.46]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.45...v2.37.46
[2.37.45]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.44...v2.37.45
[2.37.44]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.43...v2.37.44
[2.37.43]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.42...v2.37.43
[2.37.42]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.41...v2.37.42
[2.37.41]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.40...v2.37.41
[2.37.40]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.39...v2.37.40
[2.37.39]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.38...v2.37.39
[2.37.38]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.37...v2.37.38
[2.37.37]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.36...v2.37.37
[2.37.36]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.35...v2.37.36
[2.37.35]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.34...v2.37.35
[2.37.34]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.33...v2.37.34
[2.37.33]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.32...v2.37.33
[2.37.32]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.31...v2.37.32
[2.37.31]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.30...v2.37.31
[2.37.30]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.29...v2.37.30
[2.37.29]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.28...v2.37.29
[2.37.28]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.27...v2.37.28
[2.37.27]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.26...v2.37.27
[2.37.26]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.25...v2.37.26
[2.37.25]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.24...v2.37.25
[2.37.24]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.23...v2.37.24
[2.37.23]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.22...v2.37.23
[2.37.22]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.21...v2.37.22
[2.37.21]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.20...v2.37.21
[2.37.20]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.19...v2.37.20
[2.37.19]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.18...v2.37.19
[2.37.18]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.17...v2.37.18
[2.37.17]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.16...v2.37.17
[2.37.16]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.15...v2.37.16
[2.37.15]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.14...v2.37.15
[2.37.14]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.13...v2.37.14
[2.37.13]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.12...v2.37.13
[2.37.12]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.11...v2.37.12
[2.37.11]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.10...v2.37.11
[2.37.10]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.9...v2.37.10
[2.37.9]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.8...v2.37.9
[2.37.8]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.7...v2.37.8
[2.37.7]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.6...v2.37.7
[2.37.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.5...v2.37.6
[2.37.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.4...v2.37.5
[2.37.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.3...v2.37.4
[2.37.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.2...v2.37.3
[2.37.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.1...v2.37.2
[2.37.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.37.0...v2.37.1
[2.37.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.36.0...v2.37.0
[2.36.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.35.0...v2.36.0
[2.35.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.34.0...v2.35.0
[2.34.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.33.8...v2.34.0
[2.33.8]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.33.7...v2.33.8
[2.33.7]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.33.6...v2.33.7
[2.33.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.33.5...v2.33.6
[2.33.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.33.4...v2.33.5
[2.33.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.33.3...v2.33.4
[2.33.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.33.2...v2.33.3
[2.33.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.33.1...v2.33.2
[2.33.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.33.0...v2.33.1
[2.33.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.32.0...v2.33.0
[2.32.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.31.2...v2.32.0
[2.31.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.31.1...v2.31.2
[2.31.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.31.0...v2.31.1
[2.31.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.30.0...v2.31.0
[2.30.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.29.2...v2.30.0
[2.29.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.29.1...v2.29.2
[2.29.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.29.0...v2.29.1
[2.29.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.28.4...v2.29.0
[2.28.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.28.3...v2.28.4
[2.28.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.28.2...v2.28.3
[2.28.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.28.1...v2.28.2
[2.28.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.28.0...v2.28.1
[2.28.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.27.5...v2.28.0
[2.27.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.27.4...v2.27.5
[2.27.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.27.3...v2.27.4
[2.27.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.27.2...v2.27.3
[2.27.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.27.1...v2.27.2
[2.27.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.27.0...v2.27.1
[2.27.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.26.0...v2.27.0
[2.26.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.25.3...v2.26.0
[2.25.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.25.2...v2.25.3
[2.25.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.25.1...v2.25.2
[2.25.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.25.0...v2.25.1
[2.25.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.24.0...v2.25.0
[2.24.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.23.1...v2.24.0
[2.23.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.23.0...v2.23.1
[2.23.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.22.0...v2.23.0
[2.22.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.21.1...v2.22.0
[2.21.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.21.0...v2.21.1
[2.21.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.20.1...v2.21.0
[2.20.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.20.0...v2.20.1
[2.20.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.19.1...v2.20.0
[2.19.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.19.0...v2.19.1
[2.19.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.18.1...v2.19.0
[2.18.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.18.0...v2.18.1
[2.18.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.17.1...v2.18.0
[2.17.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.17.0...v2.17.1
[2.17.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.16.1...v2.17.0
[2.16.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.16.0...v2.16.1
[2.16.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.15.2...v2.16.0
[2.15.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.15.1...v2.15.2
[2.15.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.15.0...v2.15.1
[2.15.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.14.4...v2.15.0
[2.14.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.14.3...v2.14.4
[2.14.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.14.2...v2.14.3
[2.14.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.14.1...v2.14.2
[2.14.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.14.0...v2.14.1
[2.14.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.13.0...v2.14.0
[2.13.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.19...v2.13.0
[2.12.19]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.18...v2.12.19
[2.12.18]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.17...v2.12.18
[2.12.17]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.16...v2.12.17
[2.12.16]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.15...v2.12.16
[2.12.15]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.14...v2.12.15
[2.12.14]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.13...v2.12.14
[2.12.13]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.12...v2.12.13
[2.12.12]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.11...v2.12.12
[2.12.11]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.10...v2.12.11
[2.12.10]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.9...v2.12.10
[2.12.9]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.8...v2.12.9
[2.12.8]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.7...v2.12.8
[2.12.7]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.6...v2.12.7
[2.12.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.5...v2.12.6
[2.12.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.4...v2.12.5
[2.12.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.3...v2.12.4
[2.12.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.2...v2.12.3
[2.12.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.1...v2.12.2
[2.12.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.12.0...v2.12.1
[2.12.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.106...v2.12.0
[2.11.106]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.105...v2.11.106
[2.11.105]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.104...v2.11.105
[2.11.104]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.103...v2.11.104
[2.11.103]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.102...v2.11.103
[2.11.102]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.101...v2.11.102
[2.11.101]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.100...v2.11.101
[2.11.100]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.99...v2.11.100
[2.11.99]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.98...v2.11.99
[2.11.98]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.97...v2.11.98
[2.11.97]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.96...v2.11.97
[2.11.96]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.95...v2.11.96
[2.11.95]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.94...v2.11.95
[2.11.94]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.93...v2.11.94
[2.11.93]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.92...v2.11.93
[2.11.92]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.91...v2.11.92
[2.11.91]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.90...v2.11.91
[2.11.90]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.89...v2.11.90
[2.11.89]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.88...v2.11.89
[2.11.88]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.87...v2.11.88
[2.11.87]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.86...v2.11.87
[2.11.86]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.85...v2.11.86
[2.11.85]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.84...v2.11.85
[2.11.84]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.83...v2.11.84
[2.11.83]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.82...v2.11.83
[2.11.82]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.81...v2.11.82
[2.11.81]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.80...v2.11.81
[2.11.80]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.79...v2.11.80
[2.11.79]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.78...v2.11.79
[2.11.78]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.77...v2.11.78
[2.11.77]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.76...v2.11.77
[2.11.76]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.75...v2.11.76
[2.11.75]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.74...v2.11.75
[2.11.74]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.73...v2.11.74
[2.11.73]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.72...v2.11.73
[2.11.72]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.71...v2.11.72
[2.11.71]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.70...v2.11.71
[2.11.70]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.69...v2.11.70
[2.11.69]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.68...v2.11.69
[2.11.68]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.67...v2.11.68
[2.11.67]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.66...v2.11.67
[2.11.66]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.65...v2.11.66
[2.11.65]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.64...v2.11.65
[2.11.64]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.63...v2.11.64
[2.11.63]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.62...v2.11.63
[2.11.62]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.61...v2.11.62
[2.11.61]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.60...v2.11.61
[2.11.60]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.59...v2.11.60
[2.11.59]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.58...v2.11.59
[2.11.58]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.57...v2.11.58
[2.11.57]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.56...v2.11.57
[2.11.56]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.55...v2.11.56
[2.11.55]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.54...v2.11.55
[2.11.54]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.53...v2.11.54
[2.11.53]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.52...v2.11.53
[2.11.52]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.51...v2.11.52
[2.11.51]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.50...v2.11.51
[2.11.50]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.49...v2.11.50
[2.11.49]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.48...v2.11.49
[2.11.48]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.47...v2.11.48
[2.11.47]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.46...v2.11.47
[2.11.46]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.45...v2.11.46
[2.11.45]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.44...v2.11.45
[2.11.44]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.43...v2.11.44
[2.11.43]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.42...v2.11.43
[2.11.42]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.41...v2.11.42
[2.11.41]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.40...v2.11.41
[2.11.40]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.39...v2.11.40
[2.11.39]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.38...v2.11.39
[2.11.38]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.37...v2.11.38
[2.11.37]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.36...v2.11.37
[2.11.36]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.35...v2.11.36
[2.11.35]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.34...v2.11.35
[2.11.34]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.33...v2.11.34
[2.11.33]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.32...v2.11.33
[2.11.32]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.31...v2.11.32
[2.11.31]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.30...v2.11.31
[2.11.30]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.29...v2.11.30
[2.11.29]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.28...v2.11.29
[2.11.28]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.27...v2.11.28
[2.11.27]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.26...v2.11.27
[2.11.26]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.25...v2.11.26
[2.11.25]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.24...v2.11.25
[2.11.24]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.23...v2.11.24
[2.11.23]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.22...v2.11.23
[2.11.22]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.21...v2.11.22
[2.11.21]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.20...v2.11.21
[2.11.20]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.19...v2.11.20
[2.11.19]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.18...v2.11.19
[2.11.18]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.17...v2.11.18
[2.11.17]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.16...v2.11.17
[2.11.16]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.15...v2.11.16
[2.11.15]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.14...v2.11.15
[2.11.14]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.13...v2.11.14
[2.11.13]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.12...v2.11.13
[2.11.12]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.11...v2.11.12
[2.11.11]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.10...v2.11.11
[2.11.10]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.9...v2.11.10
[2.11.9]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.8...v2.11.9
[2.11.8]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.7...v2.11.8
[2.11.7]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.6...v2.11.7
[2.11.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.5...v2.11.6
[2.11.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.4...v2.11.5
[2.11.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.3...v2.11.4
[2.11.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.2...v2.11.3
[2.11.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.1...v2.11.2
[2.11.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.11.0...v2.11.1
[2.11.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.52...v2.11.0
[2.10.52]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.51...v2.10.52
[2.10.51]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.50...v2.10.51
[2.10.50]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.49...v2.10.50
[2.10.49]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.48...v2.10.49
[2.10.48]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.47...v2.10.48
[2.10.47]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.46...v2.10.47
[2.10.46]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.45...v2.10.46
[2.10.45]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.44...v2.10.45
[2.10.44]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.43...v2.10.44
[2.10.43]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.42...v2.10.43
[2.10.42]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.41...v2.10.42
[2.10.41]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.40...v2.10.41
[2.10.40]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.39...v2.10.40
[2.10.39]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.38...v2.10.39
[2.10.38]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.37...v2.10.38
[2.10.37]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.36...v2.10.37
[2.10.36]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.35...v2.10.36
[2.10.35]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.34...v2.10.35
[2.10.34]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.33...v2.10.34
[2.10.33]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.32...v2.10.33
[2.10.32]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.31...v2.10.32
[2.10.31]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.30...v2.10.31
[2.10.30]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.29...v2.10.30
[2.10.29]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.28...v2.10.29
[2.10.28]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.27...v2.10.28
[2.10.27]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.26...v2.10.27
[2.10.26]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.25...v2.10.26
[2.10.25]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.24...v2.10.25
[2.10.24]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.23...v2.10.24
[2.10.23]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.22...v2.10.23
[2.10.22]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.21...v2.10.22
[2.10.21]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.20...v2.10.21
[2.10.20]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.19...v2.10.20
[2.10.19]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.18...v2.10.19
[2.10.18]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.17...v2.10.18
[2.10.17]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.16...v2.10.17
[2.10.16]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.15...v2.10.16
[2.10.15]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.14...v2.10.15
[2.10.14]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.13...v2.10.14
[2.10.13]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.12...v2.10.13
[2.10.12]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.11...v2.10.12
[2.10.11]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.10...v2.10.11
[2.10.10]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.9...v2.10.10
[2.10.9]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.8...v2.10.9
[2.10.8]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.7...v2.10.8
[2.10.7]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.6...v2.10.7
[2.10.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.5...v2.10.6
[2.10.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.4...v2.10.5
[2.10.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.3...v2.10.4
[2.10.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.2...v2.10.3
[2.10.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.1...v2.10.2
[2.10.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.10.0...v2.10.1
[2.10.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.9.2...v2.10.0
[2.9.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.9.1...v2.9.2
[2.9.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.9.0...v2.9.1
[2.9.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.8.0...v2.9.0
[2.8.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.7.0...v2.8.0
[2.7.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.6.9...v2.7.0
[2.6.9]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.6.8...v2.6.9
[2.6.8]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.6.7...v2.6.8
[2.6.7]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.6.6...v2.6.7
[2.6.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.6.5...v2.6.6
[2.6.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.6.4...v2.6.5
[2.6.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.6.3...v2.6.4
[2.6.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.6.2...v2.6.3
[2.6.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.6.1...v2.6.2
[2.6.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.6.0...v2.6.1
[2.6.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.5.1...v2.6.0
[2.5.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.5.0...v2.5.1
[2.5.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.4.0...v2.5.0
[2.4.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.17...v2.4.0
[2.3.17]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.16...v2.3.17
[2.3.16]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.15...v2.3.16
[2.3.15]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.14...v2.3.15
[2.3.14]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.13...v2.3.14
[2.3.13]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.12...v2.3.13
[2.3.12]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.11...v2.3.12
[2.3.11]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.10...v2.3.11
[2.3.10]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.9...v2.3.10
[2.3.9]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.8...v2.3.9
[2.3.8]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.7...v2.3.8
[2.3.7]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.6...v2.3.7
[2.3.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.5...v2.3.6
[2.3.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.4...v2.3.5
[2.3.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.3...v2.3.4
[2.3.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.2...v2.3.3
[2.3.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.1...v2.3.2
[2.3.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.3.0...v2.3.1
[2.3.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.2.3...v2.3.0
[2.2.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.2.2...v2.2.3
[2.2.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.2.1...v2.2.2
[2.2.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.2.0...v2.2.1
[2.2.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.0.3...v2.1.0
[2.0.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.0.2...v2.0.3
[2.0.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.0.1...v2.0.2
[2.0.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.33...v2.0.0
[1.2.33]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.32...v1.2.33
[1.2.32]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.31...v1.2.32
[1.2.31]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.30...v1.2.31
[1.2.30]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.29...v1.2.30
[1.2.29]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.28...v1.2.29
[1.2.28]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.27...v1.2.28
[1.2.27]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.26...v1.2.27
[1.2.26]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.25...v1.2.26
[1.2.25]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.24...v1.2.25
[1.2.24]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.23...v1.2.24
[1.2.23]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.22...v1.2.23
[1.2.22]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.21...v1.2.22
[1.2.21]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.20...v1.2.21
[1.2.20]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.19...v1.2.20
[1.2.19]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.18...v1.2.19
[1.2.18]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.17...v1.2.18
[1.2.17]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.16...v1.2.17
[1.2.16]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.15...v1.2.16
[1.2.15]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.14...v1.2.15
[1.2.14]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.13...v1.2.14
[1.2.13]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.12...v1.2.13
[1.2.12]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.11...v1.2.12
[1.2.11]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.10...v1.2.11
[1.2.10]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.9...v1.2.10
[1.2.9]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.8...v1.2.9
[1.2.8]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.7...v1.2.8
[1.2.7]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.6...v1.2.7
[1.2.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.5...v1.2.6
[1.2.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.4...v1.2.5
[1.2.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.3...v1.2.4
[1.2.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.2...v1.2.3
[1.2.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.1.3...v1.2.0
[1.1.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.1.2...v1.1.3
[1.1.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.22...v1.1.0
[1.0.22]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.21...v1.0.22
[1.0.21]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.20...v1.0.21
[1.0.20]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.19...v1.0.20
[1.0.19]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.18...v1.0.19
[1.0.18]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.17...v1.0.18
[1.0.17]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.16...v1.0.17
[1.0.16]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.15...v1.0.16
[1.0.15]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.14...v1.0.15
[1.0.14]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.13...v1.0.14
[1.0.13]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.12...v1.0.13
[1.0.12]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.11...v1.0.12
[1.0.11]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.10...v1.0.11
[1.0.10]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.9...v1.0.10
[1.0.9]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.8...v1.0.9
[1.0.8]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.7...v1.0.8
[1.0.7]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.6...v1.0.7
[1.0.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.5...v1.0.6
[1.0.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.4...v1.0.5
[1.0.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.3...v1.0.4
[1.0.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.26...v1.0.0
[0.18.26]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.25...v0.18.26
[0.18.25]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.24...v0.18.25
[0.18.24]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.23...v0.18.24
[0.18.23]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.22...v0.18.23
[0.18.22]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.21...v0.18.22
[0.18.21]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.20...v0.18.21
[0.18.20]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.19...v0.18.20
[0.18.19]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.18...v0.18.19
[0.18.18]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.17...v0.18.18
[0.18.17]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.16...v0.18.17
[0.18.16]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.15...v0.18.16
[0.18.15]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.14...v0.18.15
[0.18.14]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.13...v0.18.14
[0.18.13]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.12...v0.18.13
[0.18.12]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.11...v0.18.12
[0.18.11]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.10...v0.18.11
[0.18.10]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.9...v0.18.10
[0.18.9]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.8...v0.18.9
[0.18.8]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.7...v0.18.8
[0.18.7]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.6...v0.18.7
[0.18.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.5...v0.18.6
[0.18.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.4...v0.18.5
[0.18.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.3...v0.18.4
[0.18.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.2...v0.18.3
[0.18.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.1...v0.18.2
[0.18.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.18.0...v0.18.1
[0.18.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.17.12...v0.18.0
[0.17.12]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.17.11...v0.17.12
[0.17.11]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.17.10...v0.17.11
[0.17.10]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.17.9...v0.17.10
[0.17.9]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.17.8...v0.17.9
[0.17.8]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.17.7...v0.17.8
[0.17.7]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.17.6...v0.17.7
[0.17.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.17.5...v0.17.6
[0.17.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.17.4...v0.17.5
[0.17.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.17.3...v0.17.4
[0.17.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.17.2...v0.17.3
[0.17.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.17.1...v0.17.2
[0.17.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.17.0...v0.17.1
[0.17.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.16.8...v0.17.0
[0.16.8]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.16.7...v0.16.8
[0.16.7]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.16.6...v0.16.7
[0.16.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.16.5...v0.16.6
[0.16.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.16.4...v0.16.5
[0.16.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.16.3...v0.16.4
[0.16.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.16.2...v0.16.3
[0.16.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.16.1...v0.16.2
[0.16.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.16.0...v0.16.1
[0.16.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.15.3...v0.16.0
[0.15.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.15.2...v0.15.3
[0.15.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.15.1...v0.15.2
[0.15.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.15.0...v0.15.1
[0.15.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.14.1...v0.15.0
[0.14.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.14.0...v0.14.1
[0.14.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.13.6...v0.14.0
[0.13.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.13.5...v0.13.6
[0.13.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.13.4...v0.13.5
[0.13.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.13.3...v0.13.4
[0.13.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.13.2...v0.13.3
[0.13.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.13.1...v0.13.2
[0.13.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.13.0...v0.13.1
[0.13.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.16...v0.5.0
[0.4.16]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.15...v0.4.16
[0.4.15]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.14...v0.4.15
[0.4.14]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.13...v0.4.14
[0.4.13]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.12...v0.4.13
[0.4.12]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.11...v0.4.12
[0.4.11]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.10...v0.4.11
[0.4.10]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.9...v0.4.10
[0.4.9]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.8...v0.4.9
[0.4.8]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.7...v0.4.8
[0.4.7]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.6...v0.4.7
[0.4.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.5...v0.4.6
[0.4.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.4...v0.4.5
[0.4.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.3...v0.4.4
[0.4.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.2...v0.4.3
[0.4.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.72...v0.4.0
[0.3.72]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.71...v0.3.72
[0.3.71]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.70...v0.3.71
[0.3.70]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.69...v0.3.70
[0.3.69]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.68...v0.3.69
[0.3.68]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.67...v0.3.68
[0.3.67]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.66...v0.3.67
[0.3.66]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.65...v0.3.66
[0.3.65]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.64...v0.3.65
[0.3.64]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.63...v0.3.64
[0.3.63]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.62...v0.3.63
[0.3.62]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.61...v0.3.62
[0.3.61]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.60...v0.3.61
[0.3.60]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.59...v0.3.60
[0.3.59]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.58...v0.3.59
[0.3.58]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.57...v0.3.58
[0.3.57]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.56...v0.3.57
[0.3.56]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.55...v0.3.56
[0.3.55]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.54...v0.3.55
[0.3.54]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.53...v0.3.54
[0.3.53]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.52...v0.3.53
[0.3.52]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.51...v0.3.52
[0.3.51]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.50...v0.3.51
[0.3.50]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.49...v0.3.50
[0.3.49]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.48...v0.3.49
[0.3.48]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.47...v0.3.48
[0.3.47]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.46...v0.3.47
[0.3.46]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.45...v0.3.46
[0.3.45]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.44...v0.3.45
[0.3.44]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.43...v0.3.44
[0.3.43]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.42...v0.3.43
[0.3.42]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.41...v0.3.42
[0.3.41]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.40...v0.3.41
[0.3.40]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.39...v0.3.40
[0.3.39]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.38...v0.3.39
[0.3.38]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.37...v0.3.38
[0.3.37]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.36...v0.3.37
[0.3.36]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.35...v0.3.36
[0.3.35]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.34...v0.3.35
[0.3.34]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.33...v0.3.34
[0.3.33]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.32...v0.3.33
[0.3.32]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.31...v0.3.32
[0.3.31]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.30...v0.3.31
[0.3.30]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.29...v0.3.30
[0.3.29]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.28...v0.3.29
[0.3.28]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.27...v0.3.28
[0.3.27]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.26...v0.3.27
[0.3.26]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.25...v0.3.26
[0.3.25]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.24...v0.3.25
[0.3.24]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.23...v0.3.24
[0.3.23]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.22...v0.3.23
[0.3.22]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.21...v0.3.22
[0.3.21]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.20...v0.3.21
[0.3.20]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.19...v0.3.20
[0.3.19]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.18...v0.3.19
[0.3.18]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.17...v0.3.18
[0.3.17]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.16...v0.3.17
[0.3.16]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.15...v0.3.16
[0.3.15]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.14...v0.3.15
[0.3.14]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.13...v0.3.14
[0.3.13]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.12...v0.3.13
[0.3.12]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.11...v0.3.12
[0.3.11]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.10...v0.3.11
[0.3.10]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.9...v0.3.10
[0.3.9]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.8...v0.3.9
[0.3.8]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.7...v0.3.8
[0.3.7]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.6...v0.3.7
[0.3.6]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.5...v0.3.6
[0.3.5]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.4...v0.3.5
[0.3.4]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.3...v0.3.4
[0.3.3]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.2...v0.3.3
[0.3.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.1...v0.3.2
[0.3.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.2.2...v0.3.0
[0.2.2]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/jwh3times/valleys-at-ashebrook-hoa/releases/tag/v0.2.0
