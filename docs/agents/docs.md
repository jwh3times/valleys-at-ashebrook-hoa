# Docs

Settings the shared `docs-updater`, `end-session` and `open-pr` skills read (installed from
`jwh3times/skills`, ADR 0029). Each `##` heading is one setting.

## Doc map

- `AGENTS.md` — loaded on every turn, so only what binds **every** change: commands, coding rules,
  architecture at altitude, roles, the glossary, testing, deploy, and the pointer table into
  `docs/agents/`. Detail belongs in `docs/agents/`; add a new surface as a `docs/agents/` file plus
  one pointer row, not a new section. **When:** an npm script is added or renamed (the Commands
  block); a Cloudflare binding or secret changes (the bindings paragraph); the two-layer API gating
  pattern changes; roles, visibility tiers, official mode or the verification flow change ("What
  This Is", Roles and access); a skill or agent is added, removed or replaced ("Agents & Docs
  Automation"); `scripts/require-production-confirmation.ts` changes what it prompts for (Deploy).
- `docs/agents/http-endpoints.md` — each route's contract: guard order, status codes, re-checks.
  **When:** an endpoint under `src/pages/api/**` is added or changed.
- `docs/agents/data-model.md` — each table's entry. **When:** `src/server/db/*schema.ts` changes.
- `docs/agents/migrations.md` — the migration ledger; a described entry only when one rebuilds
  tables or breaks the safe-in-either-order rule. **When:** a migration lands under
  `src/server/db/migrations/`.
- `docs/agents/module-map.md` — a map, not an index. **When:** a module under `src/lib/` or
  `src/server/` lands whose purpose or boundary its filename does not make evident.
- `docs/agents/roster-and-access.md` — authorization, the roster, Access Grants, the write freeze.
  **When:** any of those changes.
- `docs/agents/voting-and-ballots.md` — elections, motions, ballots, voting flags. **When:** any of
  those changes.
- `docs/agents/ci-and-release.md` — the pipeline, versioning, the changelog guard, Dependabot.
  **When:** CI, Dependabot, versioning or the changelog workflow changes; the confirmation hook's
  install-script rule changes (the Worker-types paragraph cites it, as does the matching comment in
  `.github/workflows/build.yml`).
- `docs/agents/merging.md`, `docs/agents/verification.md`, `docs/agents/workstation.md` — what to
  do after a PR opens, how to prove a test or a claim, and the development machines' tool traps.
  **When:** a merge, verification or workstation lesson is learned that no script or test enforces;
  a command or check they quote changes; the `pages` harness changes what it checks, its ports or
  its outputs (`scripts/test-pages.ts`, `scripts/serve-build.ts`, `playwright.config.ts`, `test/pages/` apart from
  `known-violations.json`: verification's "The `pages` check", workstation's ports, and
  `open-pr.md`'s Redesign check for the screenshots).
- `docs/agents/agent-skills.md` — how the skill and agent trees are generated, and the shared
  `.mjs` scripts. **When:** `scripts/sync-agents.mjs`, the generated trees, or the shared-script
  set changes.
- `docs/agents/dev-flow.md`, `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`,
  `docs/agents/domain.md` — the conventions the flow skills read. **When:** a convention or route changes.
- `docs/agents/` settings (`workspace`, `human-follow-up`, `docs`, `releases`, `open-pr`, `handoffs`,
  `dependabot`, `test-proof`, and the settings sections of `issue-tracker`) — what the shared
  skills read.
  **When:** a setting changes; for `dependabot`, a Dependabot group, a hard peer it cites, a CI gate
  or a fix it names changes.
- `docs/agents/guard.md` — the commands `scripts/guard.mjs` denies or asks about here, and the paths
  it protects, on top of its universal rules and the production-confirmation hook. **When:** a
  never-run command or a never-remove path in `workspace.md` changes, or the confirmation hook
  starts or stops covering a command.
- `README.md` — human developers: overview and local setup. **When:** a setup step or an npm script
  that is part of setup changes.
- `SETUP.md` — the deployer's guide: Cloudflare resources, secrets, roster import, docs import.
  **When:** a resource, secret, command or port actually changes — a binding or var in
  `cloudflare.config.ts` and `wrangler.toml`, a secret, a new migration step that changes deployment. Touch its steps for nothing else.
- `SECURITY.md` — the reporting process, consistent with the roles and visibility model. **When:**
  the auth, visibility or access model changes; what the site sends a third-party provider changes;
  what a member page or API discloses changes; `scripts/require-production-confirmation.ts` changes
  what it prompts for ("Confirmation-gated production mutations"); `scripts/check-fixture-values.ts`
  changes what it scans or skips ("Synthetic-fixture gate" and the roster paragraph, and `AGENTS.md`'s
  "Fixtures and examples use reserved synthetic contact values").
- `CONTRIBUTING.md` — the workflow and standards. **When:** the development flow or a required check
  changes.
- `SUPPORT.md` — where to ask for help. **When:** the issue templates or the support route change.
- `CODE_OF_CONDUCT.md`, `LICENSE` — `owner-only`.
- `THIRD_PARTY_NOTICES.md` — the license notices of third-party files kept here. `owner-only`: report
  the change when a skill's source changes.
- `ROADMAP.md` — a pointer to the trackers and the board, and the board's vocabulary; it lists no
  work. **When:** where planned work lives, or a board field's meaning, changes.
- `vendor/astro-check-ts6/README.md` — why the Astro checker runs on a TypeScript 6 bridge.
  **When:** the bridge's pins or its wiring into `npm run check` change, or Astro's checker
  supports TypeScript 7.
- `docs/workstation-bootstrap.md` — prerequisites and value-free commands for a new workstation.
  **When:** a prerequisite or bootstrap command changes.
- `CHANGELOG.md` — release notes, one dated section per merge, stamped by `version.yml` after each
  merge. `frozen`: a branch edits only the policy text at the top.
- `changelog.d/*.md` — the branch's changelog fragment, one per branch (`changelog.d/README.md`).
  `ship-owned`.
- `CLAUDE.md` — the Claude Code entry point beside `AGENTS.md`. **When:** only a Claude-specific
  note changes.
- `CONTEXT.md` — the domain glossary, written through `/domain-modeling`. `frozen` for this skill:
  report a term the code contradicts instead of editing it.
- `docs/adr/*.md` — durable decisions, written deliberately, not synced. `frozen`: report a change
  that contradicts an ADR instead of editing it.
- `docs/plans/`, `docs/specs/` — dated historical records. `frozen`.
- `design/` — the exported redesign canvas, reference only, replaced by re-export. `frozen`.
- `.agents/skills/*/**` — skills, mirrored to `.claude/skills/`: the `mattpocock/skills` set and the
  skills from `jwh3times/skills` that the `shared-skills` block in `AGENTS.md` installs, all locked
  in `skills-lock.json`. `frozen`. **When:** a skill is added, removed or replaced: `AGENTS.md`'s
  "Agents & Docs Automation" and, for a shared skill, ADR 0029.
- `.claude/agents/code-reviewer.md` — the reviewer's correctness rules. **When:** a rule it reviews
  against changes (tier enforcement, API gating, ballot secrecy, D1 write integrity).
- `private/operations/OPERATIONS.md` — production identity, roster import, the post-flip
  removal/erasure procedure. **When:** an operator procedure, a resource name, or a bootstrap or
  backup step changes.
- `private/operations/recovery.md` and `private/operations/cross-computer-portability-plan.md` — the
  fresh-workstation runbook and the portability plan's "Resume Here" checkpoint. **When:** a phase's
  state changes (the last checkpoint, current work item, status table, execution log).
- `private/operations/history/` — cutover execution records (runbook, evidence log, allow-list).
  `append-only`: add evidence a session produced (an invariant run, a sweep result, a measurement).
- `private/session-history/` — history only; nothing new belongs in it. `frozen`.
- `private/incidents/`, `private/research/`, `private/design-history/`, `private/inventories/` —
  private analyses, research, reviewed plans and specs, non-resident manifests. **When:** a session
  produces one.
- `private/config/1password/` — unresolved `op://` templates only. **When:** a session adds a secret
  or binding (and the matching Ashebrook item).

**Never in public docs:** resident or roster data, production identifiers, operator procedure
detail, the specifics of an unfixed security problem, secret values; historical narrative belongs in
`CHANGELOG.md` and `docs/adr/`, not in either agent doc.

## Drift probes

- API endpoints: `src/pages/api/**/*.ts`
- D1 tables: `sqliteTable\(` in `src/server/db/schema.ts`
- Migrations: `src/server/db/migrations/*`
- npm scripts: `scripts` in `package.json`
- Bindings: `bindings\.` in `cloudflare.config.ts`, the same as `binding` in `wrangler.toml`
- Lib helpers: `src/lib/*.ts`
- CI steps: the `run:` lines of `.github/workflows/build.yml`
- Required status checks: `gh api repos/jwh3times/valleys-at-ashebrook-hoa/rules/branches/main`

## Docs validation

- `node scripts/check-docs.mjs`
- `npm run format:check` — Prettier over the whole repository, Markdown included.
