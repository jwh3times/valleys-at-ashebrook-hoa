# Open PR

Settings the shared `open-pr` skill reads (installed from `jwh3times/skills`, ADR 0029). Each `##`
heading is one setting.

## Fast checks

All from the repository root, in the order `.github/workflows/build.yml` runs them.

- `npm run format:check`, fixed by `npm run format`
- `npm run lint`
- `node scripts/check-docs.mjs`
- only when `scripts/` changed: `node --test "scripts/*.test.mjs"`
- `npm run sync:agents:check`, fixed by `npm run format` then `npm run sync:agents`, committing the
  regenerated trees
- `node scripts/check-skills.mjs`
- `npm run lint:agents`
- `npm run lint:coercions`
- `npm run lint:migrations`
- `npm run lint:fixtures`
- `npm run check`
- only when `src/`, `test/`, `vitest.config.ts`, `vitest.shared.ts` or `package.json` changed:
  `npm test` (Vitest; about 13 seconds locally)
- `npm run types:worker:check`, fixed by `npm run types:worker` and committing
  `worker-configuration.d.ts`

CI-only: `test:server` (the workerd/Miniflare suite), `build`, `check:worker-config` (it reads the
build's output) and `deploy:check`, and the `pages` job (`npm run test:pages`, about two minutes locally; see
[verification](./verification.md#the-pages-check)).

## Redesign check

A PR that touches `src/pages`, `src/components`, `src/layouts` or `src/styles` gets a
**Redesign check** section in its body (#700). `gh` cannot attach images to a PR body, so:

- **Screenshots:** link the `pages` run whose `pages-screenshots` artifact holds the changed pages at
  1280 and 390 px in day and dusk, and name, for each changed page, the canvas artboard in `design/`
  it matches.
- **Checklist:** tick a box only after doing the check in a browser on the changed pages, with one
  line on how. The live site does not have the branch; serve it as
  [verification](./verification.md#the-pages-check) says ("The Redesign checklist by hand"):
  - [ ] Keyboard: tab through each changed page. Focus is always visible, nothing traps it, and the
        sticky header never hides it (SC 2.4.7, 2.4.11, 2.1.2).
  - [ ] Dusk non-text contrast: borders, focus rings and icons reach 3:1 (SC 1.4.11).
  - [ ] 44 px: list each target under 44 px that falls under one of SC 2.5.5's exceptions
        (equivalent, inline, user-agent control, essential), or write "none".

The owner reviews the screenshots and the checklist; their "merge it" is the sign-off.
