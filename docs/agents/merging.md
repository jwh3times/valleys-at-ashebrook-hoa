# Merging

Everything from an open pull request to a finished merge: checks, order, and the release the merge
gets. `/open-pr` stops when the PR opens, so these steps are done by hand. Each one below
has been missed at least once. The merge itself needs no second confirmation (`AGENTS.md`, Deploy).
How the pipeline, versioning and the changelog guard work is in
[`ci-and-release.md`](./ci-and-release.md).

## Before merging

- **Wait on the PR's current head.** Read `headRefOid` with `gh pr view <n> --json headRefOid`, and
  wait until `gh api repos/<owner>/<repo>/commits/<head>/check-runs` shows every run `completed`.
  Run straight after `gh pr update-branch`, `gh pr checks <n> --watch` watched the old head and
  reported success while the new head's `build` was still queued, and then failed (#572, #576).
- **Watch a new head's runs, not its checks.** Run straight after a push, `gh pr checks <n> --watch`
  printed "no checks reported on the '<branch>' branch" and exited 0, watching nothing, because no
  check had registered on the new head yet (#763). Wait until
  `gh run list --branch <branch> --commit <sha>` lists the new head's runs, then
  `gh run watch <run id> --exit-status` each one.
- **`main` is protected by a ruleset**, not by classic branch protection, so
  `.../branches/main/protection` answers 404. Required: the changelog check, `build`, `pages` (since
  2026-12-03, #756), CodeQL and code quality, with branches up to date. A branch from before #756
  has no `pages` job and waits on it until `main` is merged in. Auto-merge is off. Its one bypass actor is the release GitHub
  App, which pushes `version.yml`'s stamp commit; nobody else bypasses it. To change the ruleset,
  fetch it, edit the `rules` array, and `PUT` the whole ruleset back: a `PUT` replaces it. Keep
  `bypass_actors`, `code_scanning` and `code_quality` exactly as they are.
- **PRs merge in any order.** No branch names a version or edits `CHANGELOG.md`: each writes its own
  `changelog.d/<branch-slug>.md` fragment (`Scheme: stamp-on-tag`, ADR 0030), so open PRs don't
  collide over the changelog, and a Dependabot PR passes the changelog check like any other.
- **A migration the PR needs must be applied first.** When the PR adds a migration that is not safe
  in either order ([`migrations.md`](./migrations.md#deployment-ordering); the PR body's "Before
  merging" section says so), run `npx wrangler d1 migrations list DATABASE --remote` (read-only) and
  do not merge while it lists that migration: the merge deploys, and deploys never apply migrations.
  #807 was ready while `0052` was unapplied, and merging would have broken the admin Documents
  panel. Applying it is a confirmation-gated production write (`AGENTS.md`, Deploy), so stop and ask.
- **Wait for the stamp before updating the next branch.** About a minute after each merge, the
  stamp commit moves `main` again, and the ruleset requires branches to be up to date. Run
  `gh pr update-branch` after that merge's `Version` run finishes, or the branch needs a second
  update and a second `build`.
- **Never write the skip marker in a commit message or a PR title.** GitHub skips every `push` and
  `pull_request` workflow for a head commit whose message contains `[skip ci]` (or `[ci skip]`,
  `[no ci]`, `[skip actions]`, `[actions skip]`) anywhere, the body included, and Workers Builds
  skips it too. Write "the skip marker" instead. The merge commit carries the PR title, so a title
  with the marker would skip `build` and `Version` on `main` and leave the merge untagged.

## Merging

`gh pr merge <n> --merge`, the same command `land` runs.

Leave out `--delete-branch`. GitHub already deletes the remote branch on merge
(`delete_branch_on_merge`), so the flag only adds a local deletion, and when a linked worktree has
the PR branch checked out, `gh` removes that worktree's directory too, ignored files such as
`.dev.vars`, `node_modules` and its `private/` clone included (#637). `end-session` deletes
finished local branches and worktrees after listing them and asking.

If it answers `502 Bad Gateway` and the retry says `Merge already in progress`, the merge may still
never land: #581 stayed open for over two minutes. Wait briefly, then retry the merge rather than
polling.

If it answers `GraphQL: Something went wrong while executing your query`, nothing merged: on #835
it failed that way twice in a row, with the PR still open, `CLEAN` and on the same head, while
GitHub's status page read all operational. It is GitHub, not the branch. Stop after the one retry
`land` allows and run `land` again later: the same command merged #835 about 45 minutes on, with
nothing changed.

## After merging

- **Find the Version run by commit.** `gh run list --workflow version.yml --limit 1` right after a
  merge can return the previous merge's run, because the new one isn't queued yet. Select the run
  whose `headSha` is the merge commit and watch it. It stamps the merge's section into
  `CHANGELOG.md` with its footer link, deletes the merge's fragments, and pushes that as a
  `chore(release): v<x.y.z> [skip ci]` commit, then tags the merge commit and creates its GitHub
  Release. Confirm with `git tag --points-at <merge commit>`: the tag is on the merge, not on
  `main`'s new tip.
- **The merge's `Workers Builds` check is the deploy** (`## Deploys`). `main` deploys with
  `npm run workers-builds:deploy` and a PR branch's check runs `npm run workers-builds:upload`,
  which deploys nothing
  ([CI and release](./ci-and-release.md#workers-builds-deploys-through-npm-scripts)).
- **The stamp commit runs no workflow and deploys nothing.** Its `[skip ci]` skips `build` and
  `Version`, and Cloudflare Workers Builds skips it too: its check run on the stamp commit reads
  `skipped`. Only CodeQL analyzes it.

- **Close a private issue by hand**, then run `npm run sync:main`.

## When a check misbehaves

- **CodeQL failed while uploading**, after the scan finished, and GitHub refuses a re-run ("This
  workflow run cannot be retried"). Push an empty commit to the PR branch.
- **CodeQL failed before scanning**, with a `504` in `Initialize CodeQL` (`Unable to download and
extract CodeQL CLI`). One language's job is red, the rollup shows `skipping`, and the merge is
  blocked. Read the job log first: a 504 is GitHub, not the branch. Same cure: an empty commit, as
  many times as it takes (three on #553).
- **CodeQL never started.** No `CodeQL` or `Analyze` runs, every other check green,
  `mergeStateStatus` `BLOCKED`, and `gh pr merge` says only that the base branch policy prohibits the
  merge (#565). Docs-only PRs are normally scanned, so it isn't a path filter. One empty commit.
- **`build` and the Changelog check never started.** Both are missing on the head, not red, the PR
  is `BLOCKED`, and the head commit's message (`git log -1 --format=%B <head>`) contains the skip
  marker, often quoted while describing the stamp commit (#612). Rewriting the message would need a
  force-push: push an empty commit with a clean message instead, and every check runs on the new
  head.
- **The `CodeQL` rollup stays `queued` after its analyses passed.** Every `Analyze (…)` job is
  green and the analyses registered with no alerts, but the `CodeQL` check run (from
  `github-advanced-security`) never completes, so `land` waits on it as pending and the PR shows
  `UNSTABLE`. On #712 it sat queued for over an hour. One empty commit cleared it: every check,
  the rollup included, passed on the new head.
- **A Dependabot PR conflicts after an earlier merge.** If `gh pr update-branch` reports conflicts
  (usually the lockfile), comment `@dependabot rebase` and wait for a new head. Expect that head to
  go unscanned by CodeQL (`ci-and-release.md`).
- **`Workers Builds` fails uploading the Worker.** The bundle builds, then the upload
  (`npx wrangler versions upload` at the time, `cf` since #873) is refused with
  `The Worker name could not be validated against what is expected by the build system.`
  `Please retry the build.` GitHub holds no log for this check; the Cloudflare Builds API does.
  It is not the branch: on #769 the same check had passed on the PR's previous head, and the red
  head differed from a green `main` only in `package.json`, the lockfile and the changelog. A
  plain retry failed the same way.
  What cleared it was a new Workers Builds API token: the user created one in the Cloudflare
  dashboard and retried the build, which passed, and the merge's production build passed after
  it. Rotating the token is the user's step; `land` stops on this red and asks.
- **`Workers Builds` stops with `Aborting the upload operation because of conflicts`.** The Worker
  was changed outside the repository since its last deploy, and `cf` will not overwrite that in CI
  ([CI and release](./ci-and-release.md#workers-builds-deploys-through-npm-scripts)). The live site
  is still on its previous version. `land` stops and reports the difference in the log.
- **`Workers Builds` is refused by Cloudflare's API rate limit.** The Worker builds, then its
  upload is refused with `code: 971` and a "retry after" a number of seconds (53 on #855,
  2026-12-13). Three builds had run within about eight minutes (two catch-ups of #855 and #857's
  merge), and the same check had passed on the PR's previous head minutes earlier, and on `main`.
  It is not the token failure above, so a new token does not apply. What cleared it: after the wait,
  an empty commit pushed to the PR branch on the user's word; every check, `Workers Builds`
  included, passed on the new head. `land` stops on this red and asks.

## Worker types drift on a Dependabot PR

`ci-and-release.md` explains why a `wrangler` bump usually needs a regenerated
`worker-configuration.d.ts`. The drift can also come from a grouped PR that doesn't name `wrangler`
at all: #555 moved `workerd` through the lockfile alone. Check the `build` log of any grouped bump
touching Cloudflare or Astro packages.

The fix needs no install. CI's failing step prints the full `git diff -- worker-configuration.d.ts`:

1. Extract it from `gh run view <run> --log-failed`, stripping the two tab-separated prefix columns,
   the BOM and the timestamps.
2. `git apply` it on the PR branch.
3. Confirm `git hash-object worker-configuration.d.ts` equals the new blob hash in the diff's
   `index` line, then commit.

The other route, `npm ci` then `npm run types:worker`, works too. Either way, name the commit for
the **workerd** version, as the Playbook in [`dependabot.md`](./dependabot.md) does
(`chore: regenerate worker types for workerd <version>`). Read it from the regenerated file's
header line (`// Runtime types generated with workerd@<version> ...`), not from a grouped PR's
title or the local `node_modules`, which on the no-install route is not the PR's install.

## Linter bumps

- **A stale `node_modules` fails `npm run lint` with a message naming a rule**, such as
  `Rule '…' not found in plugin 'react'`, which reads like a bad `.oxlintrc.jsonc`. Compare
  `npx oxlint --version` with the `package.json` pin; `npm install` is the fix.
- **An oxlint minor can add a `correctness` rule that fails on real code** (#536). Fix the code on
  the Dependabot branch rather than disabling the rule.
- **An oxlint minor can also stop honoring suppression comments** the code relied on (#649: 1.95.0
  ignores suppressions while its React hooks validations are on, so two effects carrying an
  `oxlint-disable-next-line react/exhaustive-deps` comment failed `npm run lint`). The fix is the
  same: rewrite the code on the Dependabot branch, here into the mount-fetch shape `AGENTS.md`
  describes, never re-suppress it or disable the rule.

## Closing references

GitHub treats a negated sentence as a closing reference: `does not close #22` closed #22 when the PR
merged. Never put a closing keyword right before an issue number unless the PR closes it; say the
issue "remains open". If it happens, reopen the issue and restore its board status.

## Deploys

- check: Workers Builds: valleys-at-ashebrook-hoa
