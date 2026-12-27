# Migrations

How D1 schema changes are authored, applied, and verified — and the four ways this project has
been bitten. Read this before writing a migration or running one against production.

Migrations are applied locally with `npm run db:migrate:local` via Wrangler, which tracks applied
files in D1 independently of Drizzle's `meta/` snapshots.

## Phase 4 contract (`0037`)

The migration and matching Worker must ship under the operator write freeze. Confirm private
legacy-note preservation first, export a recovery copy, and rehearse against an isolated local
copy. Apply the migration only through `npm run db:migrate:remote`, then deploy the matching
Worker and validate the 17 invariants, foreign keys, public reads, and authorized access before
ending the freeze. Both production actions require explicit confirmation. There is no legacy
mode rollback afterward. Any disaster recovery is a separate operator decision. Public reads
need the matching table names during deployment even though the freeze permits those reads.

`0037` drops obsolete roster/verification/link/shadow tables, renames Lots and Board Terms,
removes the mode row, and neutralizes Better Auth's required role field. It preserves the
`write_freeze` row, audit ledger/views, and surviving foreign keys through SQLite renames.

## The rules that bite

**The directory is what runs.** `wrangler d1 migrations apply` reads every `.sql` file under
`migrations_dir` in filename order; it never opens `meta/_journal.json`. Measured 2026-08-21: a
`.sql` file with no journal entry is listed as pending and applied all the same. The risk is
therefore the inverse of what you would assume — a forgotten journal entry is harmless, while a
stray or mis-numbered `.sql` file is a production migration nobody wrote on purpose.
`npm run lint:migrations` (`scripts/check-migration-files.ts`, enforced by CI) is the gate:
well-formed names, unique and contiguous indices, and a journal that does not disagree with the
directory.

**Hand-author structural migrations; `npm run db:generate` is not part of the workflow.** The
Drizzle snapshot chain is deliberately abandoned (#257). Snapshots are missing for `0019`-`0021`
and `0028`-`0029`, so the newest one (`0027`) still describes `candidates.board_person_id`,
`proxies.grantor_owner_id`/`holder_owner_id`, `member_attendance.represented_by_owner_id`, and
both `cast_by_owner_id` columns — every one renamed by #248. Running the generator diffs
`schema.ts` against that stale world and proposes replaying both #248 table rebuilds on top of
whatever you actually changed. `lint:migrations` guards the directory and `verify:invariants` is
the real correctness gate against the live schema; the snapshots under `meta/` are retained as
history, not maintained. If a future change needs the generator, repairing the chain is its first
step, and #257 records what that costs.

**Committed migrations do NOT reach production on their own.** Deploys never apply D1 migrations.
The path is the operator running `npm run db:migrate:remote`, which applies any unapplied files
and is safe to re-run (Wrangler tracks applied files in D1 and skips them). This doctrine once
said the opposite, inferred from `0016`-`0022` landing at one timestamp shortly after their merge;
that inference was falsified on 2026-08-17, when deploys had succeeded daily while migrations
`0023`-`0027` sat unapplied under v0.12.0 code.

**`db:migrate:remote` reads the LOCAL migrations directory, so a stale checkout reports success.**
The first `0029` attempt ran from a checkout that predated the merge. Having no `0029` file on
disk, wrangler compared what it had against `d1_migrations`, found nothing unapplied, and printed
`✅ No migrations to apply!` — true of that disk, and indistinguishable from the message a
correctly-applied database produces. Workers Builds had already deployed the merged code, so
production served the new application against the old schema, with the member attendance, member
vote, ballot, and proxy surfaces failing, while the operator's terminal said everything was fine.
The only tell was npm's own banner printing `@0.15.0` when the merge had minted `0.16.0`. A
`git pull` and a re-run applied it (26 commands: the file's 25 statements plus wrangler's
`d1_migrations` insert), and `verify:invariants --remote` was 17/17 including
`PRAGMA foreign_key_check`. `scripts/check-migrations-current.ts` now refuses the apply from a
checkout behind `origin/main`, naming the migrations it lacks, so the silent no-op becomes a loud
refusal; `MIGRATE_ALLOW_BEHIND=1` is the documented override.

## SQLite and D1 traps

Each of these passed locally or looked like validation, and failed or misled somewhere else.

- **D1 rejects `PRAGMA foreign_keys=OFF`,** which drizzle-kit emits around table rebuilds, while
  Miniflare accepts it, so the whole Workers suite passes and production is the first to refuse.
  Use `PRAGMA defer_foreign_keys = true`. Foreign keys are enforced in the Workers test pool.
- **Don't end a rebuild with `PRAGMA defer_foreign_keys = false`.** It discards the violations still
  pending instead of checking them, so a mistake above it commits. Without it the commit refuses the
  migration and rolls it back, and the pragma resets itself with the transaction. Measured on local
  D1 with `0055`'s restoring `INSERT` removed: refused without the line, committed with every
  meeting gone with it. `0024`, `0026` and `0043` carry the line; don't copy it.
- **`DROP TABLE` fires the children's delete actions, even with foreign keys deferred.** It deletes
  the table's rows first, and deferring puts off violations, not actions. So the `__new` copy, drop
  and rename empties every `ON DELETE CASCADE` child of the table (and their children) and nulls
  every `ON DELETE SET NULL` one, and `PRAGMA foreign_key_check` is clean afterwards, because the lost
  rows break nothing. A `RESTRICT` or `NO ACTION` child with rows loses nothing, but the commit
  refuses the migration: the rename does not settle the violations the drop deferred. It passes on
  empty tables and first fails on real ones. Before rebuilding a table, list the keys that point at it
  (`pragma_foreign_key_list` over every table). If there are any, whatever their action, use `0055`'s
  sequence: hold the rows in a plain table, change the old rows' ids to values no child holds, drop
  the table, create it again under its real name, and insert the held rows with their original ids.
  Test it by comparing the contents of every table before and after, as `0055`'s test does.
- **D1 caps a compound `SELECT` at five terms.** A sixth `UNION ALL` fails with
  `too many terms in compound SELECT`, which refuses a `CREATE VIEW` and fails the whole migration.
  `CASE` with `COALESCE` over one table replaces a branch-per-column union, and is cheaper.
- **`ALTER TABLE … RENAME` reparses every view.** A rebuild fails at the rename if a view still
  references the table: drop those views in the same file and recreate them in the next.
- **`LIKE` is not a format check.** `CHECK("effective_day" LIKE '____-__-__')` admits `zzzz-99-99`,
  because `_` matches any character. Use
  `GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`.
- **`INSERT OR IGNORE` also swallows `CHECK` and `NOT NULL` violations**, so a malformed row
  vanishes instead of failing. Use `ON CONFLICT DO NOTHING` to skip rows that already exist.
- **Drizzle's `text(…, { enum })` emits no SQL constraint.** It refines the TypeScript type only.
  A real constraint needs `check()`.
- **Drizzle emits FK actions only on `CREATE TABLE`** ("The drizzle-kit ALTER trap" below). A later
  `DROP COLUMN` can silently reverse such a pin if drizzle-kit emits a `__new_*` table recreate
  instead of a bare `DROP COLUMN`: inspect the generated SQL.
- **`ON DELETE SET NULL` is the quiet twin of `RESTRICT`.** A new `RESTRICT` key turns a shipped
  endpoint's 409 into a 500, which is loud and cross-cutting: extend the endpoint's pre-check for
  every table that references the row. `SET NULL` silently erases a column, unrecoverably when the
  column is transition-only: deleting a draft meeting once nulled an in-force resolution's
  provenance two hops away. Trace both hops for every new key.
- **SQLite checks foreign keys row by row.** Deleting from a self-referencing table such as
  `audit_events` fails on the first referenced row: delete the children first
  (`WHERE correlation_sequence > 0`), then the rest, test cleanup helpers included.
- **`Number.isInteger(1e21)` is `true`, and SQLite stores such a value as `REAL`.** A column meant to
  hold integer cents needs an explicit cap, not only an integer check.
- **Catching `'UNIQUE'` as a string conflates indexes.** Identify which index refused the write,
  then re-query to see whether the existing row is really the same entry.
- **A generated migration's `meta/` JSON is unformatted**, so run the project-wide
  `npm run format:check`, not a per-file Prettier.
- **`drizzle-kit generate` needs a terminal once a column is renamed:** it asks whether a rename is
  a drop plus an add, and with no TTY it dies mid-diff. The generator isn't part of the workflow
  anyway (above).
- **A `wrangler d1 export` dump doesn't re-import with `--local --file`:** statement order breaks
  foreign keys, and a naive DDL-first reorder makes Wrangler's splitter glue `CASE … END` views to
  what follows. Split it into schema, data (prefixed with `PRAGMA defer_foreign_keys=TRUE`) and one
  file per view, and import in that order.

## Plat Lot numbers (`0038`)

Apply `0038` **before** merging/deploying #413's dependent code. It adds nullable
`lots.plat_lot_number`, a canonical-label CHECK, and a unique index. Old code remains
compatible and may create Lots without a number; new roster reads require the column.
No actual plat labels are inferred or populated by the migration. Source-verified
assignments are separate, evidenced roster writes after deployment. Rollback may
restore the previous Worker while retaining this additive schema and recorded labels.

## Deployment ordering

Migration `0030` adds Better Auth's `rate_limits` table, and had to be applied **before**
deploying #316's database limiter: the previous version ignores the new table,
but the new auth handler requires it. Rollback can restore the previous code
while leaving this additive table in place. That ordering was honoured — the
operator applied it and confirmed invariants before PR #337 merged on
2026-09-09 — so this is now a worked example rather than an instruction.

The default rule is **safe in either order**: merged code can run ahead of the production schema
for days, so a schema change and the code that depends on it must both work against either shape.
That is the whole reason ADR 0022 phase 1 is behaviorally inert. Schema parity is also a
**standing pre-freeze check** — before any write freeze, backfill, or other schema-dependent
operation, `npx wrangler d1 migrations list DATABASE --remote` must list nothing unapplied.

**Migrations `0028` and `0029` break that rule, and are the first two in this project to do so.**
`0028` renames `candidates.board_person_id` to `candidates.person_id` and repoints
`board_attendance.person_id`/`board_votes.person_id`/`motions.mover_person_id`/
`motions.second_person_id` off `board_people` onto `people(party_id)`, while the merged
application code (`GET /api/admin/meetings?roster=people`, `/api/admin/candidates`,
`assembleMeetingDetail` in `src/server/content/reads.ts`) reads and writes only the new column and
table. That code deployed ahead of the migration — Workers Builds deploys on merge — and the admin
meeting-record people picker and the candidate-link write path failed against the still-legacy
schema until the operator ran `npm run db:migrate:remote` minutes later, on 2026-08-21. `0029` is
the second of the kind and was written knowing it, renaming five more columns the merged code
reads and writes.

**The standing rule this leaves behind:** a migration that renames or repoints a column the
merged code depends on is applied _before or together with_ that change's deploy — treat the
merge and `db:migrate:remote` as ONE operator step, ideally under the write freeze — never on the
otherwise-safe any-time-before-the-next-freeze schedule. Phase 4's `properties` → `lots` rename
(`0037`, above) was the next of this kind.

**`0033` is the same rule for a table the merged code writes to, not just a renamed column.** It
creates `setting_changes`, the audit ledger `POST /api/admin/site { action: 'setGate', ... }`
(#363) inserts into as the last statement of its D1 batch. Deployed ahead of `0033`, `setGate`'s
`INSERT INTO setting_changes` fails against the missing table, the whole batch rolls back, and the
route answers `500` for every gate transition — including turning `liveVotingEnabled` off, so
between the deploy and running `npm run db:migrate:remote` there is no way to pause live voting
through the admin UI (`PUT` no longer writes gates at all, by the same change). `0033` must be
applied **before** the merge/deploy that ships `setGate`, not after — the reverse of the default
safe-in-either-order rule.

**`0039` and `0042` follow the same ordering for an added column the merged code reads.** `0039`
(`documents.uploaded_by`) and `0042` (`documents.tenant_visible`) are additive, but the document
list, the download and the admin list select them, so each fails against a database that lacks the
column. Apply with `npm run db:migrate:remote` before the merge, not after.

**`0043` is the same ordering for an added table the merged code reads on every request.**
`deriveAccess` selects from `tenancies` for every signed-in caller, so the merged Worker fails
every signed-in page until the table exists. Apply before the merge/deploy, as with `0033`.

**`0044` is the same ordering for the table the member route and the admin Tenants list read.**
`/api/member/tenancies` and `GET /api/admin/tenancies` select from `tenancy_requests`, so they fail
until it exists. It is additive, so apply it with `npm run db:migrate:remote` before the merge.

**`0047` is the same ordering as `0042`, for `announcements.category`.** `/announcements`, the
home page's announcement preview and the admin announcement write all read or write the column, so
each fails against a database that lacks it. Apply before the merge/deploy.

**`0048` is the same ordering again, for `announcements.publish_on`.** Every announcement reader
and the admin route select the Publish Day, so the #729 Worker fails against a database that lacks
it. The rebuild keeps `date` as a nullable, unread column so the reverse holds: the Worker before
#729 still selects and orders by `date` and keeps working once `0048` is applied, and a post it
writes in between has no Publish Day and waits as a draft. So `0048` can be applied any time before
the merge, never after. `0049` (#795) then drops `date`, and is safe in either order: no Worker
since #729 names the column.

**`0050` is the same ordering as `0042`, for `meetings.agenda`.** A meeting's page
(`/meetings/[id]`, through `fetchMeetingNoticeFor` and `fetchMeetingRecordFor`), the admin
single-meeting read the editor loads (`GET /api/admin/meetings?id=`) and the admin create all name
the column, so the #730 Worker fails every meeting's page and the meeting editor against a database
that lacks it; the `/meetings` list and the admin meeting list do not select it. It is additive and
no earlier Worker names it, so apply it with `npm run db:migrate:remote` any time before the merge,
never after.

**`0051` is the same ordering again, for `meeting_documents`.** A meeting's page (the notice and
record reads), the admin single-meeting read and the admin create and edit all name the table, so
the #731 Worker fails each against a database that lacks it. It is additive and keeps
`meetings.document_id` for the Worker before #731, which still selects and writes the column, so
apply it with `npm run db:migrate:remote` any time before the merge, never after. A minutes link
that Worker writes after `0051` is applied gets no attachment row; production held no meetings
when it was written. `0055` (#804) then drops the column, and is safe in either order: no Worker
since #731 names it.

**`0052` is the same ordering as `0042`, for `documents.description` and
`documents.document_date`.** The admin document list selects both, and the upload, edit and Drive
import write them, so the #732 Worker fails the admin Documents panel and every document write
against a database that lacks them. It is additive and no earlier Worker names the columns, so
apply it with `npm run db:migrate:remote` any time before the merge, never after. The reviewed
Document Date backfill (SETUP.md §7) needs the column too, so it runs after the apply.

**`0053` is the same ordering as `0042`, for `meetings.calendar_entry_id` and
`elections.calendar_entry_id`.** Every read that selects a whole meeting or election row names the
column — a meeting's record page, `/elections`, and the admin meeting and election reads — and so
does the Community Calendar's record read behind `/calendar` and home, so the #739 Worker fails
each against a database that lacks it. It is additive and no earlier Worker names the columns, so
apply it with `npm run db:migrate:remote` any time before the merge, never after.

**`0054` is the same ordering again, for `faq_entries`.** The home page reads the table on every
render (`fetchFaqEntriesFor`), and the admin FAQ panel and `/api/admin/faq` read and write it, so
the #744 Worker fails `/` itself against a database that lacks it. It is additive and no earlier
Worker names the table, so apply it with `npm run db:migrate:remote` any time before the merge,
never after. Its seeded entries are then live as soon as the #744 Worker deploys.

## The ledger

One line per migration. The files themselves are the detail; this table exists so you can find
which migration introduced a shape without reading every file.

| #             | What it did                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0000` `0001` | Initial schema.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `0002`        | Split homes and people into `properties` and `owners`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `0003`        | Uniqueness (`properties.address_normalized`, `user_property_links (user_id, property_id)`) and hot-path indexes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `0004`        | `documents.content_hash` + `documents_content_hash_idx` for duplicate detection.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `0005`        | Reconciled foreign keys and enums on the roster/verification tables.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `0006`        | `documents.keep_verified_at` / `keep_verified_by`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `0007`        | `documents.rag_status`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `0008`        | `reports` table + `reports_created_at_idx`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `0009`        | `board_people`, `board_terms` + indexes on `person_id` and `term_end`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `0010`        | Meeting record: `meetings`, `board_attendance`, `motions`, `board_votes` + status/body/sequence indexes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `0011`        | `properties.vote_weight`; `member_attendance`, `member_votes`; `motions.mover_owner_id`/`second_owner_id`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `0012`        | `resolutions` + `resolutions_number_unq`, `resolutions_supersedes_unq`, `resolutions_status_idx`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `0013`        | `elections`, `candidates`, `ballots` + indexes; nullable `board_terms.election_id`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `0014`        | `proxies` + per-occasion unique indexes and the `proxies_one_occasion` CHECK.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `0015`        | Dropped `via_proxy` from three tables; added each one's `proxy_id`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `0016`        | `ballot_choices`, `election_eligibility`, `motion_eligibility`, `motions.voting_state`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `0017`        | `motions.voting_revision` — the live-motion compare-and-swap token.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `0018`        | `meetings.approved_by_motion_id` FK (delete-set-null), clearing dangling values.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `0019`        | ADR 0022 party-roster core: 13 tables + the `system_admin_bootstrap` singleton, all `IF NOT EXISTS`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `0020`        | Immutable audit ledger: `audit_events`, seven typed detail tables, subject/delta tables, `review_flags`, `redaction_tasks`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `0021`        | `cutover_settings` (the `cutover_mode`/`write_freeze` singletons) and `cutover_shadow_mismatches`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `0022`        | `properties.retired_day`/`retired_at`. **The one non-idempotent file** — SQLite has no `ADD COLUMN IF NOT EXISTS`, so it is isolated to its own migration.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `0023`        | Eight ADR 0022 views, every statement `CREATE VIEW IF NOT EXISTS`, so the file is safe to re-run.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `0030`        | Adds `rate_limits` for Better Auth's atomic D1 throttles; apply before deploying the dependent auth handler (#316).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `0031`        | `member_attendance_property_id_idx` / `member_votes_property_id_idx` — property-first lookups for the transfer-effects engine (#237). Additive. `ballots` has the same shape and is covered by `0032`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `0032`        | `ballots_property_id_idx` — the same property-first lookup for `ballots` (#340), completing what `0031` began. Additive.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `0033`        | `setting_changes` + `setting_changes_key_recorded_at_idx` — the append-only audit ledger for site feature-gate transitions (#363). **Not safe in either order** — see above; apply before the deploy.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `0034`        | `lot_violations` (the first Lot Record type) and `lot_record_events` (the append-only event log every Lot Record type shares) — ADR 0024, #291 slice 1. Purely additive; safe in either order — the feature stays unreachable behind the default-off `lotRecordsEnabled` gate regardless of when it applies.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `0035`        | Rebuilds `lot_record_events` to bound `reason_code` to `LOT_RECORD_REASON_CODES` (ADR 0024, #291 slice 2). Additive in effect and safe in either order with the deploy — with `0035` unapplied the column is still free text and the route only ever writes values from the list. No FK PRAGMA: the table has no FK of its own, nothing references it, and no view reads it.                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `0036`        | Creates `dues_ledger_entries` (the second Lot Record type, ADR 0025, #295 slice 1) and rebuilds `lot_record_events` a second time, widening its `record_type` CHECK to admit it and adding a pair CHECK that a `dues_ledger_entries` subject may only carry `action = 'created'`. Purely additive in effect and safe in either order with the deploy — this slice ships no write route, so nothing depends on the new table yet, and `lotRecordsEnabled` stays default-off regardless. No FK PRAGMA, for the same reason as `0035`: `lot_record_events` has no FK of its own, nothing references it, and no view reads it — `dues_ledger_entries` itself carries ordinary FKs (`lot_id` to `properties`, a self-reference on `reverses_entry_id`) that need no deferral since the table is new. |
| `0037`        | ADR 0022 contract: drops obsolete roster, verification, link, and shadow tables; renames `properties` to `lots` and `board_service_terms` to `board_terms`; removes `cutover_mode` and neutralizes `users.role`. Requires the matching Worker under the write freeze; see above.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `0038`        | Adds nullable `lots.plat_lot_number`, a canonical-label CHECK, and a unique index covering retired Lots (#413). Apply before the dependent Worker; existing rows remain unassigned.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `0039`        | Adds nullable `documents.uploaded_by` (plain text, no FK) for uploader attribution (#290 slice 1). **Not safe in either order**: uploads insert it and the admin document list joins on it, so apply before the merge/deploy, as with `0033`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `0040`        | Creates the single-row `drive_connection` table (sealed refresh token, status `connected`/`broken`, CAS `revision`) for the association's Google Drive connection (#290 slice 2, ADR 0027). Additive and safe in either order with the deploy, but apply it **before** setting the `DRIVE_*` secrets: with the secrets set and no table, the Drive routes and keepalive would error instead of 404/skip.                                                                                                                                                                                                                                                                                                                                                                                        |
| `0041`        | Creates `drive_imports` (`document_id` PK, `ON DELETE CASCADE` to `documents`; unique `(drive_file_id, drive_modified_time)`) for Google Drive import provenance (#290 slice 3). Additive and safe in either order with the deploy while the `DRIVE_*` secrets are unset; apply it **before** setting them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `0042`        | Adds `documents.tenant_visible INTEGER NOT NULL DEFAULT 0` with a CHECK that the mark is `0`/`1` and only ever set while `visibility = 'homeowner'` (#294 slice 1, ADR 0028). The default satisfies the CHECK for every existing row, so no rebuild. **Not safe in either order**: the document list, the `GET /api/files/[id]` download and the admin list all read the column, so apply before the merge/deploy, as with `0033` and `0039`.                                                                                                                                                                                                                                                                                                                                                   |
| `0043`        | Creates `tenancies` (the Tenancy fact: tenant Person, Lot, basis Ownership, optional renewal self-FK, all `RESTRICT`; start / scheduled end / actual end days with CHECKs; `end_reason` paired with the actual end) (#294 slice 2, ADR 0028). **Rebuilds** `roster_change_subjects` (`__new` copy-and-rename) to add `tenancy_id` with the exactly-one-subject CHECK widened and `roster_change_subjects_tenancy_idx`, and drops and recreates `audit_event_subjects_v` (new `tenancy` subject kind) and `audit_entity_history_v`. **Not safe in either order**: apply before the merge/deploy, as with `0033`, `0039` and `0042`.                                                                                                                                                              |
| `0044`        | Creates `tenancy_requests` (an owner's Tenancy request: `new`/`renewal`, `open`/`approved`/`refused`/`withdrawn`; the tenant's name and contact live on the row only while open, enforced by a CHECK; partial unique indexes for one open request per Lot and contact and per renewed Tenancy; all FKs `RESTRICT`) (#294 slice 3, ADR 0028). Additive. **Apply before the merge/deploy**, as with `0043`.                                                                                                                                                                                                                                                                                                                                                                                       |
| `0045`        | Creates `tenancy_invitations` (the claim credential: Tenancy, a Person's Contact Method by the composite `(id, party_kind)` reference `person_verifications` uses, the token's HMAC under a unique index, 14-day expiry, and consumed-by-Account or superseded, never both, by CHECK; FKs `RESTRICT`), and adds the nullable `tenancies.invite_contact_method_id` (FK `contact_methods(id)`), the approved contact every invitation goes to (#294 slice 4, ADR 0028). Additive. **Apply before the merge/deploy**, as with `0044`: approval writes it.                                                                                                                                                                                                                                          |
| `0046`        | Creates the online-payment model (ADR 0025, #539): `payments`, `payment_events`, `payment_exceptions` and `payment_exception_resolutions`, all FKs `RESTRICT`. It also replaces `0036`'s partial UNIQUE `dues_ledger_entries_payment_unq` with a plain `payment_id` index (ADR 0025's 2026-11-06 amendment), so per-effect uniqueness is the deterministic `operation_key`. This drops and creates an index, with no table rebuild. Additive and **safe in either order** with the deploy: the merged code writes these tables only from the application path, which only the payment webhook calls, and that route answers `404` until a provider is configured. Apply it before the first payment route ships (#541).                                                                         |
| `0047`        | Adds `announcements.category TEXT NOT NULL DEFAULT 'general'` with a CHECK over `meetings`/`forms`/`community`/`general`, the keys `ANNOUNCEMENT_CATEGORY_KEYS` lists (#728, spec #715). The default files every existing row under General, so no rebuild; the admin route then required a category on every new post, until `0048` let a draft leave it blank. **Not safe in either order**: apply before the merge/deploy, as with `0042`.                                                                                                                                                                                                                                                                                                                                                   |
| `0048`        | Rebuilds `announcements` (`__new` copy-and-rename; no FK PRAGMA, since nothing references the table and no view reads it) for Announcement drafts (#729, spec #715): adds nullable `publish_on`, the Publish Day, copied from `date`; makes `body`, `visibility` and `category` nullable with no defaults; adds the `announcements_publish_on_shape`, `announcements_category_check` and `announcements_complete_unless_draft` CHECKs; and replaces `announcements_visibility_date_idx` with `announcements_visibility_publish_on_idx`. `date` stays, nullable and unread, for the Worker before #729, until `0049` drops it. **Not safe in either order**: apply before the merge/deploy — see [Deployment ordering](#deployment-ordering).                                                    |
| `0049`        | Drops `announcements.date` in place with `ALTER TABLE … DROP COLUMN`, no rebuild: after `0048` no index, CHECK, trigger or view names it (#795). **Safe in either order** with the deploy: no code names the column.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `0050`        | Adds nullable `meetings.agenda TEXT`, no default and no rebuild: a meeting's agenda, one item per line, part of its Meeting Notice (#730, ADR 0031, spec #715). **Not safe in either order:** a meeting's page and the admin single-meeting read select it, so apply it before the merge.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `0051`        | Creates `meeting_documents`, the Meeting Attachments (#731, spec #715): meeting, document, `role` (CHECK in `agenda`/`minutes`/`treasurers_report`/`supporting`) and `position`, keyed on `(meeting_id, document_id)`, with a partial unique index for one `minutes` row per meeting, a unique `(meeting_id, position)`, and CASCADE on both keys. Backfills each `meetings.document_id` as a `minutes` row at position 0 and leaves the column, unread, for the Worker before #731. **Not safe in either order**: apply before the merge — see [Deployment ordering](#deployment-ordering).                                                                                                                                                                                                    |
| `0052`        | Adds nullable `documents.description` (CHECK 1 to 300 characters) and `documents.document_date` (CHECK on the `YYYY` / `YYYY-MM` / `YYYY-MM-DD` shapes, month `01`-`12`, day `01`-`31`, so never padded) in place, no rebuild: the Document Description and Document Date (#732, spec #715, #702). **Not safe in either order**: the admin list and every document write name both columns, so apply it before the merge — see [Deployment ordering](#deployment-ordering).                                                                                                                                                                                                                                                                                                                     |
| `0053`        | Adds nullable `meetings.calendar_entry_id` and `elections.calendar_entry_id` (CHECK 1 to 1,024 characters, no default) in place, no rebuild: the Association Calendar entry the record is, a soft link to Google's entry id (#739, spec #715). **Not safe in either order**: the meeting, election and calendar reads name both columns, so apply it before the merge — see [Deployment ordering](#deployment-ordering).                                                                                                                                                                                                                                                                                                                                                                        |
| `0054`        | Creates `faq_entries`, the home page's FAQ Entries (#744, spec #715): question, plain-text answer, two optional label/target link pairs, `shown_when` and `position`, with CHECKs for every length limit, both-or-neither link pairs, the link-target shape and the five conditions, and a plain (not unique) `position` index; seeds the six approved entries. **Not safe in either order**: home reads the table on every render, so apply it before the merge — see [Deployment ordering](#deployment-ordering).                                                                                                                                                                                                                                                                             |
| `0055`        | Drops `meetings.document_id`, the minutes link Meeting Attachments replaced (#804). A foreign key names the column, so this **rebuilds** `meetings`, without the `__new` copy-and-rename, which would delete every motion, vote, attendance row, proxy and attachment — see [SQLite and D1 traps](#sqlite-and-d1-traps). Every other column, default, CHECK, foreign key and index is unchanged. **Safe in either order** with the deploy: no Worker since #731 names the column.                                                                                                                                                                                                                                                                                                               |

### `0024`-`0029`: the table-rebuild migrations

These six carry techniques you will need again, so they are described rather than tabulated.

`0024` adds `correction_requests` and **rebuilds** `board_service_changes` so its reason-code
CHECK accepts `legacy_migration_baseline` — the code the backfill's board-term baseline emits, a
latent flip-blocker until this migration. The rebuild drops the two views that reference the table
and `0025` recreates them, because SQLite's `ALTER ... RENAME` reparses every view. It uses D1's
`PRAGMA defer_foreign_keys`, **not** the unsupported `PRAGMA foreign_keys`.

`0025` also redefines `board_eligibility_violations_v` twice over: concluded terms are excluded
(eligibility is owed only while a term is current or scheduled — without this, every
mutation-boundary termination lights the view up), and a Representation's future end day now
reads as authority until it arrives, matching #202.

`0026` rebuilds three more tables inside `PRAGMA defer_foreign_keys`. `contact_methods` gains
`party_kind` plus a composite FK to `parties(id, kind)` and a `UNIQUE (id, party_kind)` index —
the target that lets `person_verifications` structurally require a _Person's_ contact rather than
an Organization's (#202). `person_verifications` gains the paired `contact_method_party_kind`
column replacing its old single-column contact FK, plus a `person_verifications_bootstrap_shape`
CHECK closing the shape gap the automatic/manual CHECKs left open. `identity_events` — provably
empty, having never had a writer — is DROP+CREATEd to add the opaque `evidence_request_id` locator
and an `identity_events_evidence_exactly_one` CHECK mirroring `roster_changes`, dropping the
`election` evidence kind (an election proves nothing about who an account is) while leaving
`reason_code` deliberately unchecked — the same discipline-over-CHECK lesson `0024` recorded. The
file also adds `verification_codes` and `verification_review_requests`, and drops-then-recreates
the two views referencing `identity_events` verbatim.

`0027` gives the never-written `review_flags` table its first writer, as a plain DROP+CREATE (the
`0026` precedent). It adds `impacted_motion_id` (FK restrict to `motions` — a
`vote_reset_on_transfer` flag names the motion whose vote was reset, since the reset DELETES the
`member_votes` row the old shape would have pointed at), widens the at-most-one impact CHECK, and
converts the four legacy-record impacted FKs from RESTRICT to `ON DELETE SET NULL`: proxy deletion
is the entire revocation model and the `setMemberAttendance`/`setMemberVotes`/`setBallots` actions
are full-replacement corrections, so a flag must survive the referenced record's deletion with its
source event intact rather than freezing that record in place.

`0028` and `0029` are #248, the ADR 0022 phase 4 precondition, and they are the two migrations
that rename roster columns — see [Deployment ordering](#deployment-ordering) above.
`0028` repoints five FK columns off the legacy `board_people` onto `people(party_id)` and drops
the parallel `motions.mover_owner_id`/`second_owner_id` pair outright, since nothing ever wrote
it. `0029` does the same for the `owners` half, rebuilding `member_attendance`, `member_votes`,
`ballots`, and `proxies`.

Three durable techniques come out of that pair:

- **Rebuild order follows the FK graph.** `motions` is rebuilt last in `0028` because six FKs
  point into it; `proxies` is rebuilt last in `0029` because the other three cite it.
- **`__new`-copy-and-rename, not DROP+CREATE**, whenever a table is only _provably empty in
  production_ rather than everywhere (the `0024`/`0026` precedent; `0027` could use DROP+CREATE
  because `review_flags` had never had a writer at all). It is for a table no key points at. `0028`
  used it on `motions`, which has cascading children, and that was safe only because production held
  no motions. For a referenced table use `0055`'s sequence
  ([SQLite and D1 traps](#sqlite-and-d1-traps)).
- **Never invent an identity.** A legacy value is carried over only when it already resolves to a
  Person: nullable columns become `NULL`, and a `NOT NULL` column (`board_attendance.person_id`,
  `board_votes.person_id`, `proxies.grantor_person_id`) drops the row rather than fabricate one.

`0028` also moves `ballot_choices.candidate_id` from `ON DELETE RESTRICT` to `NO ACTION`, for an
unrelated reason worth remembering: **RESTRICT is checked immediately and NO ACTION at
end-of-statement**, and only the latter makes an election delete — which cascades into
`candidates` and `ballot_choices` alike — independent of which cascade SQLite happens to run
first. A bare candidate delete is refused identically either way. `0029` applies the same
reasoning deliberately when it recreates the three `proxy_id` FKs as actionless.

### Applied to production

Dates are Association Days (America/New_York); `d1_migrations.applied_at` records UTC.

| Migrations     | Applied    | Note                                                                                             |
| -------------- | ---------- | ------------------------------------------------------------------------------------------------ |
| through `0015` | 2026-08-05 |                                                                                                  |
| `0016`-`0022`  | 2026-08-14 | Verified against the `d1_migrations` ledger, not assumed.                                        |
| `0023`-`0027`  | 2026-08-17 | After sitting unapplied for days under deployed v0.12.0 code.                                    |
| `0028`         | 2026-08-21 | Immediately after its change merged — the ordering hazard above.                                 |
| `0029`         | 2026-08-21 | On the **second** attempt; the first was the stale-checkout trap above.                          |
| `0030`         | 2026-09-09 | Before the dependent auth deploy, as its ordering note requires (#316).                          |
| `0031`-`0032`  | 2026-09-09 | Batched: both additive, so they waited for one pass rather than two.                             |
| `0033`         | 2026-09-17 |                                                                                                  |
| `0034`-`0036`  | 2026-09-21 | Together, in one pass.                                                                           |
| `0037`         | 2026-09-26 | The Phase 4 contract above, under the write freeze.                                              |
| `0038`         | 2026-09-27 | Before #413's dependent code, as its note above requires.                                        |
| `0039`         | 2026-10-17 |                                                                                                  |
| `0040`-`0042`  | 2026-10-21 | Together, before the v2.7.0 merge; `db:migrate:remote` cannot skip, so 0040–0041 went with 0042. |
| `0043`         | 2026-10-21 | Before the v2.8.0 merge: `deriveAccess` reads `tenancies` on every signed-in request.            |
| `0044`         | 2026-10-25 | Before the v2.9.0 merge: the member route and the Tenants panel read `tenancy_requests`.         |
| `0045`         | 2026-10-26 | Before the v2.10.0 merge: it creates `tenancy_invitations`, which the invitation and claim need. |
| `0046`         | 2026-11-07 | From `main` after #539 merged, before #541's v2.10.52 merge: no route wrote the tables earlier.  |
| `0047`         | 2026-12-06 | From #793's branch, before its merge: announcement pages and the admin write read the column.    |
| `0048`         | 2026-12-06 | From #796's branch, before its merge: every announcement read and write names `publish_on`.      |
| `0049`         | 2026-12-07 | From #797's branch, before its merge; safe in either order, since no code names `date`.          |
| `0050`         | 2026-12-07 | From #801's branch, before its merge: the meeting pages and the admin editor name `agenda`.      |
| `0051`         | 2026-12-07 | From #805's branch, before its merge: the meeting pages and editor read `meeting_documents`.     |
| `0052`         | 2026-12-07 | From #807's branch, before its merge: the admin list and every document write name both columns. |
| `0053`         | 2026-12-09 | From #829's branch, before its merge: home, `/calendar` and the meeting pages read both links.   |
| `0054`         | 2026-12-13 | From #856's branch, before its merge: the home page reads `faq_entries` on every render.         |
| `0055`         | 2026-12-27 | From `main`, after #925 merged; safe in either order, since no code names `document_id`.         |

## The drizzle-kit ALTER trap

drizzle-kit silently drops any `ON DELETE` action on an FK column added by `ALTER TABLE`. On
record for `properties.vote_weight`, `board_terms.election_id`, and the three `proxy_id` columns;
`proxy-schema.test.ts` pins that the generated `0014` SQL carries none. Since `0029` rebuilt those
three tables the actionless FKs are a _decision_ rather than an accident — see the `proxies` entry
in [`data-model.md`](./data-model.md).
