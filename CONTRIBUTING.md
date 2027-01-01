# Contributing

Thanks for your interest! This site serves the Valleys at Ashebrook neighborhood, and bug reports,
accessibility fixes, and improvements are welcome.

By participating, you agree to abide by our [Code of Conduct](./CODE_OF_CONDUCT.md).

## Getting set up

Follow the [Getting started](./README.md#getting-started) section of the README (Node version from
`.nvmrc` — run `nvm use` — then `npm install`, `npx cf auth login` once per machine, `npm run dev`).
The sign-in is for the dev server only, which reaches Workers AI remotely; the checks below need
none. Full Cloudflare provisioning (D1, KV, R2, secrets) is only needed for deployment and is
documented step-by-step in [SETUP.md](./SETUP.md).

Cloudflare runtime and binding types are generated from `cloudflare.config.ts` into the gitignored
`.cloudflare/types/` by `npm run check` and `npm run lint`. Run either once in a new checkout so your
editor can resolve them.

## Workflow

1. **Open an issue first** for non-trivial changes so we can agree on the approach.
2. Create a branch named for the issue — `<type>/<issue#>-<slug>`, e.g.
   `fix/442-delete-order` — and make your change with tests.
3. Ensure everything is green locally — these mirror the CI checks in
   `.github/workflows/build.yml`:

   ```bash
   npm run format:check   # Prettier (fix with: npm run format)
   npm run lint           # type-aware Oxlint correctness and React Hooks checks
   npm run sync:agents:check # generated agent trees match authored inputs
   node --test "scripts/*.test.mjs" # the shared scripts' own tests
   node scripts/check-skills.mjs # installed skills match skills-lock.json
   node scripts/check-docs.mjs # local doc links and anchors, and doc map coverage
   npm run lint:agents    # agent and skill sources stay tool-neutral
   npm run lint:coercions # reject blank/zero numeric coercion bugs
   npm run lint:migrations # validate the hand-authored migration sequence
   npm run lint:fixtures  # phone numbers and email addresses are reserved synthetic values
   npm run check          # TypeScript 7 + Astro type checks
   npm test               # jsdom unit/component tests
   npm run test:server    # Worker/D1 integration tests
   npm run build          # SSR build
   npm run check:worker-config # built Worker equals production's, and wrangler.toml agrees
   npm run deploy:check   # dry-run the deploy of the built Worker
   npm run test:pages     # page checks on the built Worker (the `pages` job; builds first)
   ```

   `npm run test:pages` needs Playwright's browser, installed once per machine with
   `npx playwright install --only-shell chromium`.

4. Open a Pull Request against `main` whose description opens with `Closes #N` (or `Part of #N`
   when it delivers one slice of a larger issue); an issue number in the title alone links
   nothing. Put the PR's changelog entries in its own `changelog.d/<branch-slug>.md` fragment
   (`changelog.d/README.md`), never in `CHANGELOG.md`, or run the `open-pr` skill to handle the doc,
   changelog, and PR flow for you. After the merge, the Version workflow stamps the fragment into
   the release's dated section.

   CI's **Changelog Version** check compares the version numbers in release headings in order.
   Editing released prose alone passes. A new heading can only fill a gap for an existing tag.
   Clearing `## [Unreleased]` passes, but changing its contents while leaving any bullets fails.
   CI also rejects edits to or deletions of another merge's fragment and malformed new fragments.
   See the [CI guide](docs/agents/ci-and-release.md#changelog) for details.

## Conventions to honour

- **Access control is server-side and fail-closed.** Never rely on the client to hide gated
  content; tier checks live in `src/server/` (`authz/`, `content/visibility.ts`).
- **Schema changes** go through hand-authored migrations: edit `src/server/db/schema.ts`, write
  the next numbered `.sql` file under `src/server/db/migrations/` by hand, and apply it locally
  with `npm run db:migrate:local`. `npm run db:generate` is not part of the workflow — its output
  replays old table rebuilds (#257). See
  [`docs/agents/migrations.md`](./docs/agents/migrations.md) for the rules; production migrations
  are applied by a maintainer.
- **The roster is personal data** — never commit real owner names, emails, or phone numbers
  (fixtures/tests use fake data).
- **`design/` is reference-only** — the redesign canvas, exported. Don't edit it by hand; see
  [`design/README.md`](./design/README.md).
- The full architecture and conventions live in [CLAUDE.md](./CLAUDE.md).

## Security issues

Do not report vulnerabilities in public issues — see [SECURITY.md](./SECURITY.md) for the private
disclosure process.
