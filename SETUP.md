# Setup Guide — The Valleys at Ashebrook Residents

This site is an independent, resident-run information hub for the Valleys at Ashebrook
neighborhood. It is **not** the official HOA website unless the HOA board formally adopts it and
turns on official mode in the admin panel.

The app is built with [Astro](https://astro.build) + [React](https://react.dev) and runs on
Cloudflare:

- **Workers** — SSR, API routes, and scheduled maintenance
- **D1** — relational data: content metadata, accounts, roles, roster, verification state
- **R2** — document files
- **KV** — session/rate-limit storage required by the Cloudflare adapter and verification flow
- **Better Auth** — email/password accounts, optional Google sign-in, and roles

Better Auth HTTP throttles and single-use password-reset tokens use D1. KV still supports
auth sessions and the separate homeowner-verification rate limits.

External services are optional but expected in production: an email provider such as Resend,
Twilio for SMS verification codes, Cloudflare Turnstile, a public Google Calendar, and Web3Forms
for the contact form.

Production operators should keep site-specific resource names, roster files, bootstrap secrets,
backup commands, and resident-data handling runbooks in a private operations document, not in this
public repo.

---

## What You'll Need

- A Cloudflare account.
- Node.js at the version in `.nvmrc` (`nvm use`).
- Provider accounts for email delivery, SMS delivery, Turnstile, Web3Forms, and Google Calendar.
- A private owner roster source if homeowner verification will be enabled.

---

## 1. Install Tools

```bash
npm install
npm run types:worker
npx wrangler login
npx cf auth login
```

The two CLIs keep separate sign-ins. Wrangler runs the migrations and operator commands; `cf`
deploys, and `npm run dev` uses its sign-in to reach Workers AI, which has no local version, so the
dev server does not start without it.

`worker-configuration.d.ts` is generated from `wrangler.toml` plus the public variable names in
`.env.example` and is committed to the repository. Regenerate it after changing either file;
`npm run types:worker:check` verifies that the committed declarations are current without writing
them.

## 2. Create Cloudflare Resources

Create one D1 database, one KV namespace for app/auth support, one KV namespace named `SESSION` for
Astro sessions, and one R2 bucket for documents.

```bash
npx wrangler d1 create <database-name>
npx wrangler kv namespace create KV
npx wrangler kv namespace create SESSION
npx wrangler r2 bucket create <documents-bucket-name>
```

Copy the printed IDs into both `cloudflare.config.ts`, which the site is built from, and
`wrangler.toml`, which the Wrangler commands read. After a build, `npm run check:worker-config`
fails if the two disagree, or if either differs from `EXPECTED_WORKER` in
`scripts/check-worker-config.ts`, so record your deployment's values there too. Resource names in
this repository are examples; use the names for your deployment.

Site Search's rate limiter (`SEARCH_RATE_LIMITER`, in both files)
needs no create command: it comes into being with the deploy. Its `namespace_id` must be an
integer no other rate-limit binding in the Cloudflare account uses, because bindings that share
one share their counters; change it if another Worker in your account already uses it.

The Images binding (`IMAGES`, in both files) needs no create command
either: it comes into being with the deploy, on the Images Free plan every account starts on. It
converts the home hero photo a board admin uploads in **Site Settings** into resized copies stored
in the documents bucket under `site/hero/`. Each upload is three unique transformations (the AVIF
and WebP copies of one width count once), well inside the Free plan's 5,000 a month.

## 3. Configure Secrets and Public Values

Server secrets are set locally in `.dev.vars` and in production with Cloudflare Worker secrets.
Do not commit real values. If you already have access to this deployment's private operations
companion repository, `npm run bootstrap:env` (see
[Workstation bootstrap](./docs/workstation-bootstrap.md)) materializes `.env`/`.dev.vars` for the
current worktree from 1Password instead of copying these values by hand, and
`npm run secrets:put -- <NAME>` deploys a production secret the same way — value-free, via stdin
and the operator token from 1Password. Both report variable names only.

| Secret                                                    | Purpose                                                       |
| --------------------------------------------------------- | ------------------------------------------------------------- |
| `BETTER_AUTH_SECRET`                                      | Better Auth secret and verification-code HMAC key             |
| `EMAIL_API_KEY`, `EMAIL_FROM`                             | Account verification and password-reset email                 |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`  | SMS homeowner-verification codes                              |
| `TURNSTILE_SECRET_KEY`                                    | Server-side Turnstile verification                            |
| `BOOTSTRAP_SECRET`                                        | One-time first-System-Administrator bootstrap secret          |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (optional)     | Individual Google sign-in; set both or neither                |
| `DRIVE_CLIENT_ID`, `DRIVE_CLIENT_SECRET` (optional)       | Association Google Drive OAuth client (#290)                  |
| `DRIVE_PICKER_API_KEY`, `DRIVE_PROJECT_NUMBER` (optional) | Google Picker API key and Cloud project number                |
| `DRIVE_TOKEN_KEY` (optional)                              | Seals the stored Drive refresh token: 32 random bytes, base64 |
| `GOOGLE_CALENDAR_API_KEY` (optional)                      | Reads the Association Calendar; see section 9                 |

The Drive connection is off unless **all five** `DRIVE_*` secrets are set (and `DRIVE_TOKEN_KEY`
decodes to exactly 32 bytes); otherwise every `/api/admin/drive/*` route answers 404 and the daily
keepalive skips. Apply migrations `0040` (`drive_connection`) and `0041` (`drive_imports`) **before** setting the secrets. Once
configured, a System Administrator connects the association's Google account from Site Settings;
the grant is `drive.file` scope only. The Google Cloud project setup and key generation
step-by-step live in the private wiki. Losing or rotating `DRIVE_TOKEN_KEY` makes the sealed token
unreadable, so reconnect afterward.

Google sign-in is off unless **both** Google secrets are set; without them `/sign-in/social`
answers 404 and email/password is unchanged. To enable it, create an OAuth 2.0 Web client in Google
Cloud with authorized redirect URI `https://<site>/api/auth/callback/google`, and configure the
consent screen with the `openid`, `email`, and `profile` scopes only. A Google identity grants no
site access by itself; homeowner and board authority still derive from the roster. Keep the
step-by-step in the private wiki.

Public build-time values are safe to expose and are inlined by Astro:

```ini
PUBLIC_GOOGLE_CALENDAR_ID=xxxx@group.calendar.google.com
```

Non-secret runtime values live in `cloudflare.config.ts` under `env`, and the same values in
`wrangler.toml` under `[vars]`:

```ts
BETTER_AUTH_URL: bindings.text('https://example.com'),
TURNSTILE_SITE_KEY: bindings.text('0x...'),
WEB3FORMS_KEY: bindings.text('...'),
```

In `npm run dev`, a value in `.dev.vars` replaces the one of the same name here.

Set `BETTER_AUTH_URL` to the exact production origin visitors use.

## 4. Apply Migrations

**Merging to `main` does NOT apply migrations to production.** Deploys never run D1 migrations —
this was verified on 2026-08-17, when daily deploys succeeded while five committed migrations sat
unapplied. Migrations are applied by hand, for the local database and for production alike; the
command is safe to re-run, since Wrangler tracks applied files in D1 and skips them:

```bash
npm run db:migrate:local
npm run db:migrate:remote
```

Because merged code can run ahead of the production schema, check parity — the following must list
nothing unapplied — before trusting schema-dependent code in production, and always before a
maintenance freeze or backfill:

```bash
npx wrangler d1 migrations list DATABASE --remote
```

Before applying migrations that add referential integrity to an existing remote database, run the
orphan audit in your private operations workflow and confirm every count is zero.

**Migrations `0028` and `0029` are not safe in either order.** Every migration before them was
written so merged code works against the schema whether or not the migration has run yet; these two
break that, since they rename columns the deployed code reads and writes.

- `0028` renames `candidates.board_person_id` to `candidates.person_id` and repoints several
  meeting/election identity columns off the legacy `board_people` onto the party roster.
- `0029` renames `member_attendance.represented_by_owner_id`, `member_votes.cast_by_owner_id`,
  `ballots.cast_by_owner_id`, and `proxies.grantor_owner_id`/`holder_owner_id` to their
  `*_person_id` forms, repointing them off the legacy `owners` table onto the party roster.

Run `npm run db:migrate:remote` for either one before or together with deploying the code that
ships with it — not on the otherwise-safe any-time-before-the-next-freeze schedule above. Skipping
that ordering breaks the admin meeting-record people picker and the candidate-link write path for
`0028`, and the member attendance, member vote, ballot, and proxy surfaces for `0029`, until the
migration runs.

**Migration `0030` must run before deploying Better Auth 1.7.3.** It adds the `rate_limits`
table required by the auth handler. Apply it with `npm run db:migrate:remote` from the current
release branch before merging, since a merge triggers Workers Builds. The previous application
can run with the added table; rolling back the application can leave the table in place.
Password-reset links issued into KV before this upgrade must be requested again because new
reset tokens are stored and consumed in D1. Existing sessions are unchanged.

**Migration `0038` must run before deploying plat Lot numbers.** Apply it with
`npm run db:migrate:remote` from the current release branch before merging. It adds
the nullable column required by roster reads; the previous Worker remains compatible.
The migration assigns no numbers. Record source-verified labels afterward through
the Roster panel with evidence, leaving unverified numbers blank. Rolling back the
Worker can leave this additive schema and recorded labels in place.

**Use a current checkout before you apply.** For already-merged migrations, pull `main` first.
For a required pre-merge migration such as `0030`, stay on the release branch, fetch `origin/main`,
and ensure the branch contains its latest changes as well as the pending migration.
`wrangler d1 migrations apply` reads migrations from your LOCAL disk, so a checkout that lacks
the migration has nothing to offer and reports:

```
✅ No migrations to apply!
```

That is true of the disk and indistinguishable from a database that is already current — while the
merged code is deployed and running against the old schema. It happened with `0029` on 2026-08-21.
`npm run db:migrate:remote` now runs `scripts/check-migrations-current.ts` first and refuses when
the checkout is behind `origin/main`, naming the migrations it lacks; set `MIGRATE_ALLOW_BEHIND=1`
to apply anyway (a deliberate older tree, or an unreachable network). Belt and braces, check npm's
banner: the version it prints is your checkout's, and it should match the release the merge minted.

Afterwards, confirm the schema is sound rather than assuming it:

```bash
npx wrangler d1 migrations list DATABASE --remote   # nothing unapplied
npm run verify:invariants -- --remote               # 17/17, incl. PRAGMA foreign_key_check
```

The invariant run is what catches a botched table rebuild — a row left pointing at a parent that no
longer exists — which a migration that rebuilds tables under `PRAGMA defer_foreign_keys` can
otherwise leave behind silently.

## 5. Prepare the Party Roster

Verification uses the party roster's People, Contact Methods, and Ownerships. Maintain these
from the admin Roster panel after bootstrap. The historical owner import and phase-2 backfill
commands were retired with migration `0037`; they must not be run against the permanent schema.

A fresh deployment needs its initial Person seeded before bootstrap. Prepare reviewed SQL for
the permanent `parties`/`people` schema and its audit baseline in the private operations repository;
rehearse it locally and obtain confirmation before applying it remotely. This one-time seed is
separate from account creation. Keep resident data and generated SQL under the configured
private root, never in the public repository. See [Workstation bootstrap](./docs/workstation-bootstrap.md).

## 6. Bootstrap the First System Administrator

The first System Administrator account is created through `POST /api/bootstrap/board`. The
endpoint is permanently fail-closed and self-disables (`410`) the moment its one-time
`system_admin_bootstrap` record is written — not "once a board account exists" (an account can
also be promoted board later from `/admin`), but "has bootstrap itself already run."

Bootstrap **links** an already-signed-in account to an already-recorded roster Person; it does not
create a new account from board credentials.

1. Sign up a normal account on the site (email/password) and sign in with it.
2. Prepare the initial Person as described in §5 and retain its `people.party_id` for bootstrap.
3. While signed in as the account from step 1, call the endpoint with the bootstrap secret and
   that Person's id:
   ```bash
   curl -X POST https://<your-domain>/api/bootstrap/board \
     -H "x-bootstrap-secret: <BOOTSTRAP_SECRET>" \
     -H "content-type: application/json" \
     --cookie "<your session cookie>" \
     -d '{"personId":"<party_id from step 2>"}'
   ```
   The session cookie is `httpOnly`, so it has to be copied out of the browser's devtools by
   hand — easy to mangle, and a mangled value looks exactly like an auth failure (`401`). The
   reliable alternative is to send the request from the site's own devtools **Console**, where a
   same-origin `fetch` attaches the cookie and a correct `Origin` automatically:
   ```javascript
   await fetch('/api/bootstrap/board', {
     method: 'POST',
     headers: {
       'x-bootstrap-secret': '<BOOTSTRAP_SECRET>',
       'content-type': 'application/json',
     },
     body: JSON.stringify({ personId: '<party_id from step 2>' }),
   }).then((r) => r.status); // expect 204
   ```
   Delete the secret afterwards (`npx wrangler secret delete BOOTSTRAP_SECRET`). Note that in
   PowerShell `curl` is an alias for `Invoke-WebRequest`; use `curl.exe` if you take the curl
   route there.

A successful call links the account to that Person, records a `bootstrap` Person Verification,
grants `system_admin` Access, and records its audit provenance. Access is derived immediately;
`users.role` stays a neutral Better Auth field. Keep the exact bootstrap command, secret, and session details in private operations
notes. After the first account exists, board and System Administrator access are managed from
`/admin`.

This section describes a **fresh** deployment. On the existing production deployment bootstrap has
already run — it was step 4 of the ADR 0022 phase 3f flip on 2026-08-18 — so the endpoint there is
permanently disabled and answers `410`. Additional System Administrators are granted from the admin
**Access** panel by an existing one; the last live `system_admin` grant cannot be revoked.

## 7. Import Documents

Document archive files and generated manifests belong under the configured private root described
in §5. They may live outside the public checkout through `ASHEBROOK_PRIVATE_ROOT`; leaving it unset
continues to use `private/`.

**Imports run under the write freeze.** `docs:import` and `corpus:import` upload to R2 first and
write their D1 rows only at the end, so mid-run the bucket holds files no row points at yet. The
daily R2 orphan sweep never deletes while the operator write freeze is on, so both scripts refuse
`--commit` unless it is on. Turn the freeze on before committing (the private operator runbook
has the procedure), and turn it off only once the import has finished. If you turn it off with an
import still unfinished, delete the script's private resume file (`documents-uploaded.json` or
`rag_corpus/import-uploaded.json`) before resuming, so files the sweep has since removed are
uploaded again.

```bash
npm run docs:import
# Review the private manifest and proposed visibility tiers.
npm run docs:import -- --commit
```

Uploaded documents are stored in R2 with D1 metadata. Visibility is enforced server-side for both
document lists and downloads.

### Deduplicating Documents

```bash
npm run docs:dedupe
# Review the private duplicate report.
npm run docs:dedupe -- --commit
```

The cleanup script auto-resolves only same-tier exact duplicates. It deletes their D1 rows first,
then each one's file and search twin; if D1 refuses (a recorded change cites one of them as
evidence), nothing is removed from R2. Cross-tier exact groups and
near-duplicate groups are left for board review in `/admin` -> **Duplicates**.

### Importing the RAG/Download Corpus

The document library and the AI Search index are two R2 representations of the same corpus, keyed
by uuid (see [ADR 0009](./docs/adr/0009-rag-index-separate-from-download-library.md)):
human-readable originals under `documents/<uuid>/<filename>` (what residents download) and Markdown
twins under `rag/<uuid>.md` (what AI Search indexes). `scripts/import-corpus.ts` loads both from a
private manifest as a **clean replace** — it is operator-run, not part of the app's normal write
path.

```bash
npm run corpus:import
# Dry run: review the manifest and planned R2/D1 writes.
npm run corpus:import -- --commit --wipe
# Destructive: wipes the current documents/R2 corpus, then loads it fresh.
```

A full run loads 444 human-readable documents and 429 Markdown twins (some human files have no
searchable twin, e.g. formats AI Search can't usefully index). After a commit, follow §8 step 4 to
trigger an AI Search sync and confirm the indexed count lands around 429.

**A wipe discards everything the board has written.** The import writes rows under stable ids
with `INSERT OR REPLACE`, so it is a first load or a deliberate clean replace, never a merge:
`--commit` without `--wipe` refuses while `documents` has any rows. With `--wipe`, every board
edit since the last load is gone: titles, categories and tiers changed in the admin panel, Document
Dates, Document Descriptions, Tenant-Visible marks, and documents uploaded or imported from Drive
since. The manifest carries none of them. Export what you need to keep before a wipe.

### Backfilling Document Dates

The imported corpus came in with no Document Dates. A one-off, reviewed backfill proposes one per
undated document from its private Markdown twin's frontmatter `date` and its file name, and writes
only what the owner has reviewed (#702). It is separate from `corpus:import` and backfills no
descriptions.

```bash
npm run docs:backfill-dates
# Writes the private review list document-date-backfill.csv: title, category, tier,
# each source's date, a disagreement flag, and proposed_date.
npm run docs:backfill-dates -- --apply
# Dry run: checks every reviewed date and writes the SQL, touching nothing.
npm run docs:backfill-dates -- --apply --commit
# Writes the reviewed dates to production D1.
```

- Where the twin and the file name disagree, or neither gives a date, `proposed_date` starts
  blank. A blank row writes nothing.
- The owner reviews and edits `proposed_date` on the operator machine; if the owner is not a board
  admin, a board admin signs the list off first. That review is what makes these board-written
  values.
- The apply refuses the whole list if any reviewed date is not a year, a month or a day
  (`2023`, `2023-03`, `2023-03-14`), and writes each date only where the document still has none,
  so it never overwrites a date the board has entered and a second run changes nothing.
- It touches no R2, so it needs no write freeze. The production write is confirmation-gated.
  `--local` rehearses both steps against local D1.
- The proposal refuses to replace an existing review list, which may hold the owner's edits; move
  it aside (or pass `--force`) to propose again.

### OCR scanned uploads (make "Not searchable" PDFs searchable)

Scanned/image-only PDFs upload fine but are flagged "Not searchable" (no text to
index). To OCR them into the search index, set `CLOUDFLARE_ACCOUNT_ID` and a
`CLOUDFLARE_API_TOKEN` with **Workers AI Run**, **R2 object read/write**, and
**D1 read/write** permissions (the script's wrangler R2/D1 calls inherit this
token, so a Workers-AI-only token would 403 those steps), then run:

- `npm run ocr:scanned` — lists the unsupported-PDF candidates (no changes).
- `npm run ocr:scanned -- --sample` — OCRs one document and prints the Markdown
  so you can judge quality (no changes).
- `npm run ocr:scanned -- --commit` — OCRs and writes each usable twin, flipping
  `rag_status` to `ok`. Add `--limit=N` to do a small batch first.
- `npm run ocr:scanned -- --only=<id,id>` — scopes any of the above to specific
  document ids. It can only narrow a run, never widen it (see below); `--only=`
  with no ids refuses to run unscoped.

OCR runs on Cloudflare Workers AI (document content stays within Cloudflare).
Results become assistant-searchable at the next AI Search sync (default ≤6h). A
scan with no readable text is left "Not searchable" rather than indexed empty.

A fixed set of document ids is permanently excluded from candidacy — fourteen
preliminary monthly financial reports superseded by the final board copies,
named in `OCR_EXCLUDED_DOCUMENT_IDS` in `scripts/ocr-meta.ts` (#278) — and
`--only=` cannot override the exclusion. Every run prints the exclusion count
so the protection is visible rather than assumed. Because the exclusion is
enforced in code rather than by leaving `rag_status` NULL, a future
`rag_status = 'unsupported'` badge backfill for those "Not searchable" rows is
now safe to do without making them the default OCR candidate set — that
backfill has not been done as of this writing.

## 8. AI Document Assistant (optional)

The admin panel's **Assistant** tab lets a board member ask natural-language questions about the
document library and get a streamed, cited answer (Cloudflare AI Search + Claude). It's optional —
the rest of the site works without it — and only useful once documents have real content indexed.
What it costs to run is in the [README's cost note](./README.md#tech-stack).

1. In the Cloudflare dashboard, create an **AI Search** instance pointed at the same R2 bucket used
   for documents (`ashebrook-hoa-docs` in this repo's `wrangler.toml`). **Scope the instance's R2
   data source to the `rag/` folder only** (not the bucket root) — AI Search must index the
   `rag/<uuid>.md` Markdown twins, never the human-readable originals under `documents/<uuid>/…`
   (see [ADR 0009](./docs/adr/0009-rag-index-separate-from-download-library.md)). AI Search only
   indexes files up to 4 MB and does not index `.xlsx` spreadsheets, but that no longer matters for
   the resident-facing library: the `rag/` twins are plain Markdown, so retrieval quality no longer
   depends on the original file's format or size.
2. Set the instance name in `cloudflare.config.ts` and `wrangler.toml` as `AI_SEARCH_INSTANCE` (this repo uses
   `ashebrook-ai-docs-search`; use whatever name you gave the instance in step 1).
3. Set the generation secret: `wrangler secret put ANTHROPIC_API_KEY`.
4. Load or refresh the corpus with `scripts/import-corpus.ts` (see "Importing the RAG/Download
   Corpus" under §7), then trigger a sync on the AI Search instance from the Cloudflare dashboard and
   confirm it reports roughly **429 indexed objects** — the count of `rag/<uuid>.md` twins, not the
   larger human-file count. A fresh deployment with an empty or newly created bucket will return
   "could not find it in the documents" for everything until the corpus is imported and indexed.
   After this initial load, board uploads made through the admin panel build their own
   `rag/<uuid>.md` twin automatically and become assistant-searchable at the next AI Search sync
   (default sync interval is ≤6h, not instant). An upload that can't be converted to searchable text
   (a scan or an unsupported format) still stores and downloads normally, but shows a
   "Not searchable" badge in the admin Documents panel.
5. Before any document excerpt, the question, or prior chat turns are sent to Anthropic, known
   resident PII is pseudonymized: roster names (including individual first/last name tokens, so a
   standalone first name or surname is also caught, except tokens that are common English words,
   which are left intact so ordinary document text isn't garbled) and addresses are matched against
   the current roster and swapped for realistic, consistent placeholder values. Any email address
   found anywhere in the text is pseudonymized the same way; roster phone numbers are pseudonymized
   in any format, and any number written in a standard phone format is pseudonymized whether or not
   it matches the roster, but bare/long numeric IDs are left alone. Document titles are
   pseudonymized the same way and sent as part of each excerpt's label. The real values are restored
   only in the answer streamed back to the board member's browser, and citations use index labels
   resolved back to real documents server-side. This is **best-effort**, not a guarantee: it does
   not catch non-resident names, free text that doesn't match a roster value, or narrow edge cases
   such as a roster value whose closing abbreviation period is glued directly to the next word with
   no separating space.

## 9. Connect Calendar and Contact Services

- Association Calendar: the calendar page shows the Association Calendar, a public Google
  Calendar in the Association Google Account, merged with the site's own meetings and elections.
  The Worker reads it with the Calendar API every 15 minutes (the `*/15 * * * *` cron) and keeps
  the last good copy in the `KV` namespace; visitors' browsers never contact Google for it.
  1. Make the calendar public (Settings and sharing > Access permissions > "Make available to
     public", with "See all event details"), and copy its Calendar ID from "Integrate calendar".
  2. In a Google Cloud project, enable the Google Calendar API and create an API key restricted to
     the Calendar API alone. The key is server-only: never reuse the browser-facing Picker key.
  3. Set the ID as the `PUBLIC_GOOGLE_CALENDAR_ID` build variable (`.env` locally, the Workers
     Builds build variables in production), and the key as the `GOOGLE_CALENDAR_API_KEY` secret
     (`.dev.vars` locally, `npm run secrets:put -- GOOGLE_CALENDAR_API_KEY` in production).

  With no ID the page shows the site's own records, or "Nothing scheduled yet", and the cron does
  nothing. When the Calendar API fails (or there is an ID with no key) the Worker reads the
  calendar's public `basic.ics` feed instead, which needs no key, so residents still see a current
  calendar, but every such refresh still fails in the dashboard until the API answers again. Set
  both together. The step-by-step for the association's own calendar and key lives in the private
  wiki.

- Web3Forms: create an access key and set `WEB3FORMS_KEY` in `cloudflare.config.ts` and
  `wrangler.toml`.

## 10. Deploy

Production deploys from `main` are handled by Cloudflare Workers Builds. GitHub Actions is the
verification gate for formatting, type checks, tests, build, the built Worker's configuration, and a
dry run of its deploy.

Manual deploys use:

```bash
npm run types:worker:check
npm run build
npm run deploy:check
npx cf deploy --prebuilt --mode production
```

`cloudflare.config.ts` names `src/worker.ts` as the entrypoint so the custom Worker can handle Astro
SSR requests and both scheduled triggers. A deploy keeps the secrets already on the Worker.

## Scheduled Maintenance

The Worker has two cron triggers, and `runScheduledJobs` dispatches on which one fired.
The `*/15 * * * *` trigger only refreshes the Association Calendar's cached copy in KV (section 9):
it does nothing with no calendar configured. A failed Calendar API read falls back to the public
feed and still fails the run; when the feed fails too, the run fails and the last good copy stays.

The daily trigger (`0 7 * * *`) runs six jobs independently, so a failure in one does not hide or
stop the others:

- `cleanupVerificationState`, which keeps 30 days of consumed/expired property-verification rows
  and resolved manual-approval rows (pending manual approvals are retained), plus the ADR 0022
  phase 3c equivalents: pending Person Verification codes (`verification_codes`) age out after
  about a day past consumption/expiry, since a code is only ever useful for its ~10-minute TTL, and
  resolved (accepted/declined) verification review requests (`verification_review_requests`) age
  out after 30 days — open requests are retained. It also deletes Tenancy invitations
  (`tenancy_invitations`, #294) that expired more than 30 days ago, and logs `tenancy_invitations=`.
- `cleanupSavedReportContent`, which replaces de-anonymized report content, freeform-capable topics,
  and cited-source metadata with a fixed non-PII removal state after 90 days while retaining the
  report ID, template, creator, and timestamp. An authorized roster name/contact redaction performs
  the same purge immediately in its mutation batch.
- The ADR 0022 invariant drift check (`runInvariants`, the same 19 checks `npm run
verify:invariants` runs) — added by #240 so the phase-4 soak isn't running without automated
  drift detection. A violation is logged (IDs and codes only, never a personal value) and fails the
  cron invocation, which surfaces as a red run in Workers Logs/the Cloudflare dashboard; nothing is
  stored, and a real violation re-fires every day until it's fixed.
- The Google Drive connection keepalive (`driveKeepalive`, #290), which keeps the association's
  Drive refresh token and OAuth client inside Google's inactivity limit. A broken connection is
  logged for a System Administrator to reconnect; only a transient failure fails the run.
- The R2 orphan sweep (`sweepR2Orphans`, #442), which finds document files and search twins no row
  points at. It deletes only when the `R2_SWEEP_DELETE` var is exactly `"true"`, as this repository sets it, never deletes
  during the write freeze, and logs document IDs, never keys.
- Payment reconciliation (`reconcilePayments`, #543), which recovers a payment whose webhook was
  missed or delayed: it reads the provider's events since its stored cursor, pulls every payment
  still in progress after an hour, and flags one still pending after ten days for the board. It
  does nothing while no payment provider is configured, which is production's default, and skips
  during the write freeze. A failed event list or a failed pull fails the run; it logs counts and
  payment IDs only.

No job's failure blocks another; if any fails, the invocation throws so the dashboard shows the run
as failed.

## Security Headers

The Worker sets baseline security headers, including an enforced Content-Security-Policy. HSTS is
enabled separately at the Cloudflare zone level (not by this repository or the Worker) — currently
`max-age=15552000` (six months), subdomains not included, preload off.

## Local Development

```bash
npm run dev
```

The dev server runs the Worker with local D1, R2 and KV, kept in `.wrangler/state` where
`npm run db:migrate:local` migrates them, and with every value in `.dev.vars`. Workers AI is always
remote, so the server needs `npx cf auth login` once per machine. To run the built Worker instead, use
`scripts/serve-build.ts`, as the webhook rehearsal below does.

`http://localhost:4321` is a trusted auth origin **only when `BETTER_AUTH_URL` points at
localhost**, so a production deployment never carries a development origin. If you use a different
local origin, add it to `trustedOrigins` in the Better Auth config alongside the same condition.

## Day-to-Day Content Updates

Board members use `/admin` to manage announcements, documents, duplicate cleanup, dues, site
settings, roster records, homeowner access, board membership, the board roster, meetings,
resolutions, recorded elections, proxies, and saved AI reports. Changes are written to D1/R2 and
appear on the site without a code deploy.

## Official Mode

The public site defaults to unofficial resident mode. In this mode it presents as an independent,
resident-run information hub, shows the disclaimer, and hides official-HOA surfaces such as dues
navigation.

If the HOA board formally adopts the site, a board member can enable official mode from `/admin` ->
**Site Settings** using its own **Official mode** toggle. The toggle is a dedicated, audited
transition (#363/ADR 0024) rather than part of the settings form's Save — it is unaffected by
whatever else is filled in on that form — and takes effect on the next SSR page request. Every
successful flip is recorded in D1's append-only `setting_changes` ledger with who changed it and
when; the toggle shows a conflict message and reloads to the actual stored value if someone else
changed it first.

## Live Voting Rollout

Live Voting is a separate, default-off operational gate. Homeowner `/vote` and `/api/vote`
surfaces are available only while both **Official Mode** and **Live Voting** are enabled, each by
its own toggle in `/admin` -> **Site Settings**. Do not enable Live Voting in production until the
board has formally adopted the site for official business and recorded its authorization of the
live-voting process.

Turning the **Live voting** toggle off is the emergency pause. It blocks new opens and casts but
does not close an open election or motion, replace its frozen electorate, or delete received
ballots, motion votes, or lifecycle history. Turning it back on resumes every item that was already
open, so review all active elections and motions before re-enabling it. Like Official Mode, each
flip is its own audited transition, independent of the rest of the settings form, and is recorded
in `setting_changes`.

After every production deploy, confirm in **Site Settings** that **Live Voting** remains off
(`liveVotingEnabled: false`). The safe code default is false, but the D1 setting persists across
deploys and is not reset by a new build. Before the first production enablement:

- [ ] Confirm the board's formal adoption and live-voting authorization are recorded.
- [ ] Confirm the deployed revision passed CI and Live Voting is still off after deployment.
- [ ] In a non-production environment, smoke-test an eligible homeowner and held-proxy cast for a
      conducted election and a member motion, including selection-free receipts.
- [ ] Verify a second or stale cast is rejected, open elections expose turnout but no live tally,
      and closing derives the expected weighted result.
- [ ] Pause an open test item by turning Live Voting off, confirm voting surfaces are hidden, then
      turn it back on and confirm the lifecycle, frozen eligibility, and received casts resume
      unchanged.
- [ ] Review every production item that would resume, then have the designated board operator
      enable both required settings and verify `/vote` with a controlled eligible account.

This rollout uses the existing D1 site setting and standard deployment steps; it adds no Cloudflare
resource, binding, or secret.

## Lot Records Rollout

Lot Records is a separate, default-off gate (`lotRecordsEnabled`, ADR 0024, #291) for a per-lot
record family — enforcement records, plus (as of ADR 0025, #295) a per-Lot dues ledger. Slice 1
shipped the ledger's table and reads; slice 2 added the board's write path,
`/api/admin/dues-ledger`; slice 3 added the board's admin panel (the **Dues ledger** tab in
`/admin`, over the same route), so a board member can now post charges, payments, adjustments,
reversals, and a bulk assessment across every active lot without a direct API call; slice 4 added
the homeowner-facing render, so `/lot-records` now shows each held lot's balance and itemized
ledger alongside its enforcement records. Ledger entries are board-entered unless online payments
are set up as described in [Online Payments (Stripe sandbox)](#online-payments-stripe-sandbox). Both **Official Mode** and **Lot Records** must be
on, each by its own toggle in `/admin` -> **Site Settings**, before the board's data entry becomes
visible to homeowners at `/lot-records`. Like Official Mode and Live Voting, each flip is its own
audited transition, independent of the rest of the settings form, and is recorded in
`setting_changes`.

Turning **Lot Records** on publishes every record already entered for every lot at once — there is
no per-record or per-lot publish step — to whoever currently holds that lot. Before enabling it in
production:

- [ ] Have the board review the enforcement records and dues ledger entries already entered
      through the admin **Lot records** and **Dues ledger** panels for accuracy, since enabling the
      flag makes all of them readable immediately, not just new ones.
- [ ] Confirm the deployed revision passed CI and Lot Records is still off after deployment.
- [ ] In a non-production environment, verify a homeowner sees only their own lot's balance,
      ledger, and records (and a co-owner or Representative sees the same), a former owner sees
      nothing, and the `/lot-records` page 404s while either flag is off.

This rollout uses the existing D1 site setting and standard deployment steps; it adds no Cloudflare
resource, binding, or secret.

## Online Payments (Stripe sandbox)

Online dues payments (ADR 0025, #538) are built, and none of it is live in production. A
homeowner can start a payment from `/lot-records` with the **Pay** action, which sends them to
Stripe's hosted Checkout page and back to `/lot-records/payments/<id>`; Stripe's webhook,
`POST /api/webhooks/payments`, records what Stripe confirms on the lot's dues ledger. Production
sets none of the payment values, so there neither exists (`404`). Work against a **Stripe sandbox**
only; a sandbox gives test keys without activating an account, and no real money moves.

Payments are configured only when all three values are set, in the local `.dev.vars`:

| Name                      | Value                                                        |
| ------------------------- | ------------------------------------------------------------ |
| `PAYMENTS_PROVIDER`       | `stripe`                                                     |
| `PAYMENTS_API_KEY`        | the sandbox's secret key, `sk_test_…`                        |
| `PAYMENTS_WEBHOOK_SECRET` | the signing secret `stripe listen` prints, `whsec_…` (below) |

With any of the three blank, every payment surface is absent, which is the default.

1. **Provision a sandbox.** Either create one in the Stripe Dashboard (the account picker →
   **Sandboxes** → **Create**), or, with the [Stripe CLI](https://docs.stripe.com/stripe-cli)
   installed, run `stripe sandbox create` for one with no account registration. Copy the sandbox's
   secret key (`sk_test_…`) into `PAYMENTS_API_KEY`. Never put a live key (`sk_live_…`) in
   `.dev.vars`.
2. **Log the CLI into the sandbox:** `stripe login`, choosing the sandbox.
3. **Forward webhooks to the local site.** With the site running locally, run:

   ```bash
   stripe listen --forward-to localhost:4321/api/webhooks/payments \
     --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired,charge.dispute.created,charge.dispute.funds_withdrawn,charge.dispute.funds_reinstated,refund.created,refund.failed
   ```

   It prints `Ready! Your webhook signing secret is whsec_…`. Put that value in
   `PAYMENTS_WEBHOOK_SECRET` and restart the local site. Later runs for the same sandbox print the
   same secret.

4. **Check the signature gate.** `stripe trigger checkout.session.completed` delivers a signed
   event: the `stripe listen` window shows `200` for it. The triggered session belongs to no
   payment the site started, so it is stored unmatched and flagged for the board, and no ledger
   changes. An unsigned `curl -X POST localhost:4321/api/webhooks/payments -d '{}'` answers `400`
   and stores nothing.

The webhook verifies Stripe's signature over the raw body before reading it, refuses one more than
five minutes old, answers `503` during the write freeze so Stripe retries, and answers `500` when
it could not record a delivery, which Stripe also retries. It never reads a site flag: a payment
already in flight lands whatever the gates say. A delivery that never arrives is recovered by the
daily [payment reconciliation](#scheduled-maintenance) job, which uses the same three values and
needs nothing else configured.

5. **Make a test payment.** In `/admin` → **Site Settings**, turn on **Official mode**, **Lot
   records** and **Online payments** (each its own audited switch). Sign in as a homeowner who
   holds a lot, open `/lot-records`, and use **Pay**: Stripe's page offers a card and a US bank
   account (Stripe chooses the order).
   For the bank account, choose **Enter bank details manually**, with routing `110000000` and
   account `000123456789`. Stripe may offer to save the account with Link; **Finish without
   saving** continues. The payment then waits for micro-deposit verification. A sandbox sends no
   email for it, so verify through the API instead: for the payment intent's
   `verify_with_microdeposits` action of type `descriptor_code`, post the test code `SM11AA` to
   `/v1/payment_intents/<id>/verify_microdeposits` (the type `amounts` takes `32` and `45`
   instead). You return to the payment's page, which says **Not confirmed yet** until Stripe's
   first event arrives and **Processing** while the bank payment settles, usually under a minute in
   a sandbox. Other test accounts: `000111111116` and `000222222227` fail, `000555555559` is
   later disputed, and `000000000009` stays processing. The test card `4242 4242 4242 4242` is
   confirmed at once.

6. **Rehearse a missed webhook (optional).** The reconciliation job runs only in the built Worker.
   Run `npm run build`, then
   `node --experimental-strip-types scripts/serve-build.ts --state .wrangler/state --dev-vars .dev.vars --port 42000 --inspector-port 42001`,
   and trigger the scheduled handler with
   `curl -X POST "http://127.0.0.1:42000/cdn-cgi/local/explorer/api/local/scheduled?worker=valleys-at-ashebrook-hoa" -H "content-type: application/json" -d '{"cron":"0 7 * * *"}'`.
   It shares the local database with `npm run dev`. The payment's own page also asks Stripe a few
   seconds after it loads, so to prove the job recovers a payment, keep that page from loading
   (stop the site, or leave Checkout before the redirect).

Going live is a separate, later step: it needs the association's merchant account, a webhook
endpoint registered in the live Dashboard for the event types above, and the three values set as a
var in `cloudflare.config.ts` and `wrangler.toml` and two Worker secrets.

## Public Architecture

See [AGENTS.md](./AGENTS.md) for the architecture overview, [docs/agents/](./docs/agents/) for
per-surface detail, and [docs/adr/](./docs/adr/) for durable architecture decisions.
