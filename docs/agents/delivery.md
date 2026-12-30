# Delivery pilot

## Held paths

- `^src/pages/` — Review routes, API handlers and page behavior.
- `^src/components/` — Check interactions and accessibility.
- `^src/layouts/` — Review shared structure and navigation.
- `^src/styles/` — Check visual changes across pages.

## Always held paths

- `^src/server/db/migrations/` — Reverting code cannot undo an applied D1 migration.
- `^wrangler\.toml$` — Review operator and migration targets.
- `^cloudflare\.config\.ts$` — Review production bindings, builds and triggers.
- `^scripts/require-production-confirmation\.ts$` — Protect the production confirmation boundary.

## Before any pilot

Only the human can initiate or resume delivery. The opt-in change itself requires
attended review. Check both hooks in each harness as described in
[the workstation guide](./workstation.md#the-production-confirmation-hook). Missing
evidence blocks the pilot. Use no permission bypass. Verify green main, release
and deployment, then follow the installed preflight, including guard proof.

Review the fixed order of eligible public tickets and answer all questions up front.
Revisit a changed preview. Only the human may lift a specific UI hold for this run.
The snapshot from main lasts for the run. Always-held and built-in protections win.
Actual changes decide, including old names and directory replacements. Incomplete
file lists hold the PR. Leave package and install policy, privileged workflows and
operator scripts out of pilot selection pending separate review.

For Stage 1, answer **no** to each proposed lift, including forecasts triggered by words
like “pages” in a documentation ticket. If a change actually needs a held path, leave it
held and review the selection. An unused lift still counts as a pilot exception.

On Windows, check [shell selection](./workstation.md#shells) before starting. Include the
selected shell and executable names in worker briefs. Use host access from the outset
for authenticated GitHub calls and Git writes that require it. Record any denied command
and follow the delivery skill's outcome rules without retrying it through another route.

## Stages and evidence

1. Start with exactly three independent small ready documentation tickets outside
   all holds, with no lifts. Expect all three and only those three to land in order,
   without prompts, refusals, parks, holds or intervention.
2. Save the final report, plan, exceptions, ticket and PR links, timings, denials,
   skips and interventions. For each landing verify review and proof, CI on the
   exact head, merge, issue closure, board status, tag on the merge, stamp and
   successful main deployment before continuing. Investigate every deviation.
3. Only after human review and a separate human start, try a small batch with
   low-risk code and focused tests. Use the same criteria except that anticipated
   holds may stay green and open. Record UI exceptions in advance. No automatic expansion.

## Stop and disable

No run authorizes production operations. Park a ticket that needs a denied action
and set dependents aside. Preserve shared halt rules including two consecutive
independent parks, a refused merge, red main or failed release or deployment.
Never retry a refused merge or trigger a deploy. Stop pilot use on scope drift,
unexpected prompts, missing evidence or failed protections. Keep branches, open
PRs and the report. Do not revert automatically.

Have the human end the run in its owning session and verify it ended. Confirm no
session is working before recovering a stale record. Policy edits cannot revoke
an active snapshot. In an attended PR withdraw these settings and remove the guide
grant, retaining both hooks and ordinary approval. Verify new preflight refuses
and attended confirmation still works. Two lists set to `none` still opt in.
