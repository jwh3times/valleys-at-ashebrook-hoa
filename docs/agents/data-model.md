# Data model

D1 tables, their columns, and the constraints that carry meaning. Read the entry for a table
before changing its shape or writing to it — several columns encode invariants that the
application relies on and that a plain `ALTER` would silently break.

Schema lives in `src/server/db/schema.ts`, with the ADR 0022 roster, audit, and cutover tables in
`roster-schema.ts`, `audit-schema.ts`, and `cutover-schema.ts`, all merged by `getDb` in
`client.ts` and registered in `drizzle.config.ts`. For applying and authoring migrations see
[`migrations.md`](./migrations.md); for the roster tables' operational model see
[`roster-and-access.md`](./roster-and-access.md).

**Permanent names:** Lots live in `lots`, and board service in `board_terms`.
Migration `0037` renames the former `properties` and `board_service_terms` tables after
dropping the unrelated legacy `board_terms`. Existing `property_id` column names remain
for compatibility; their foreign keys now reference `lots.id`.

## Plat Lot numbers

`lots.plat_lot_number` (#413, migration `0038`) is optional text: 1-6 digits starting
with a nonzero digit, optionally followed by one uppercase letter. The unique index
covers retired Lots too; multiple NULLs represent unverified labels. No numbering is
generated and migration `0038` leaves existing rows NULL. The internal `lots.id`
remains every relationship's key. The field is identifying Lot metadata; its audit
records use the `lot_address` sensitive category, never raw scalar values.

## Core tables

Auth throttling uses `rate_limits`: a unique request key, request count, and
`last_request` epoch milliseconds, with an opaque text primary key. Better Auth
performs guarded atomic increments through the Drizzle adapter. Expired counters
are pruned opportunistically when an existing bucket starts a new window.
These are operational counters, not account or roster records.

D1 tables are defined in `src/server/db/schema.ts`. They include `announcements` (with
`category`, migration `0047`, #728: one of `ANNOUNCEMENT_CATEGORY_KEYS` in `src/lib/types.ts`,
CHECK-bounded; and the nullable `publish_on`, migration `0048`, #729: the Publish Day, an
Association Day. An announcement's Draft, Scheduled or Published state is derived from it and never
stored: no day is a Draft, a later day is Scheduled, today or earlier is Published. Only `title` is
required: `body`, `visibility` and `category` are nullable with no defaults, so a draft may leave
them blank and a blank tier never falls back to `public`, and the
`announcements_complete_unless_draft` CHECK requires all three once `publish_on` is set. Migration
`0049`, #795, dropped the hand-typed `date` column the Publish Day replaced. For the actions that
set the day, see [`http-endpoints.md`](./http-endpoints.md)),
`documents` (metadata including nullable indexed `content_hash`, plus nullable `keep_verified_at`
and `keep_verified_by`, set when a board member explicitly keeps a document during duplicate
review, and nullable `uploaded_by` (migration `0039`, #290: the acting Account id, plain text with
no FK like every actor column so removing an Account never erases attribution; `NULL` = not
recorded; returned only by board-only `GET /api/admin/documents`, never by public/homeowner reads),
and `tenant_visible` (migration `0042`, #294 slice 1, ADR 0028: boolean, `NOT NULL DEFAULT 0`; the
board's "Tenant-Visible" mark. A CHECK allows `1` only while `visibility = 'homeowner'`, and the
PATCH route clears it when a document leaves that tier. It widens who may read the document only for
a caller holding the `tenant` capability, which nothing grants yet),
and the two board-written fields of migration `0052` (#732, spec #715): nullable `description`
(the Document Description, plain text, a CHECK of 1 to 300 characters by SQLite's `length()`) and
nullable `document_date` (the Document Date, `YYYY`, `YYYY-MM` or `YYYY-MM-DD`, never padded: a
CHECK on the shape with the month in `01`-`12` and the day in `01`-`31`, and the routes also
refuse a day the calendar lacks through `src/lib/document-dates.ts`). Blank is `NULL` in both,
never an empty string; neither is ever copied from Drive's modified time, and `corpus:import`'s
manifest carries neither;
the document library uses 16 `DOCUMENT_CATEGORIES`, see `src/lib/types.ts`), `settings`
(key/value singletons `dues`, `site`, and `payments_event_cursor` — the daily payment
reconciliation job's `{provider, cursor}` JSON (#543), its own row so the whole-blob site `PUT`,
which writes only `site`, never moves it; the site JSON includes `officialMode` and the
fail-closed/default-false `liveVotingEnabled` flag — per #363/ADR 0024 both are transition-only:
`PUT /api/admin/site` preserves whatever is already stored for every key in `SITE_GATE_KEYS`
regardless of the request body, and a gate changes only through the audited compare-and-swap
described in [`http-endpoints.md`](./http-endpoints.md); the same `PUT` also keeps the stored
`heroPhoto`, the home hero photo's id, alt text and credit, which only the hero-photo routes write,
while `heroPhotoMode` beside it is a plain presentation field, #742), `setting_changes` (the append-only audit
ledger for that compare-and-swap: `id`, `key`, `old_value`/`new_value` as literal `'true'`/`'false'`
text, `acting_account_id` with no FK, indexed `recorded_at`; no route may `UPDATE` or `DELETE` a
row here, only `INSERT` — a static scan in `test/unit/setting-changes-append-only.test.ts` holds
that. Deliberately separate from `audit_events`: that table's `family` CHECK is the party roster's
ledger, and a site setting has no Party, Lot, or roster fact to attach to), `reports` (saved AI-generated
governing-documents
reports: `topic`, nullable `template_key` — null means freeform — `content_md` (final
de-anonymized markdown), `sources_json` (a `{id, title, category}` snapshot), indexed
`created_at`, and `created_by` as a plain-text board-user-id audit column with no FK; only a
completed generation is saved, so a failed or client-disconnected generation leaves no row;
after 90 days or any authorized roster name/contact redaction, `topic`, `content_md`, and
`sources_json` are replaced with a fixed non-PII removal state while the other metadata remains),
`board_terms` and `board_office_assignments` (the party roster's service history, per
[ADR 0022](../adr/0022-party-roster-derived-access.md): a term references `people.party_id`,
a qualifying Lot, and optional election, with `start_day`, `scheduled_end_day`, and separate
actual-end, cancellation, and void state. Offices are assignments within a term, not a `title`
column on the term). `board_people` and the old term shape were dropped by migration `0037`.
Meetings live in `meetings`, `meeting_documents`,
`board_attendance`, `motions`, `board_votes`, `member_attendance`, and `member_votes` (board and
member meetings; proxies may be board-recorded or granted online by homeowners,
with the default-off live-voting lifecycle foundation described in ADR 0020 — per
[ADR 0014](../adr/0014-meeting-record-status-gate.md) and
[ADR 0015](../adr/0015-weighted-member-voting.md), and
[ADR 0020](../adr/0020-digital-ballot-box.md): `meetings` has `body` (`board`/`member`, the
column that decides which voter model applies), `kind` (`regular`/`special`/`annual`), `date`,
`start_time`, `location`, `title`, `summary_md`, `agenda` (nullable plain text, one item per line,
migration `0050`, #730), `document_id` (the old single minutes link, unread and unwritten since
Meeting Attachments replaced it in #731; it stays in the table only until a later migration drops it),
`quorum_required`, `calendar_entry_id` (migration `0053`, #739: the Google entry id of the
Association Calendar entry the meeting is, nullable, CHECK 1 to 1,024 characters; a soft link, since
Google owns the entry, so one that is gone leaves the meeting showing from its own date, and only a
board read returns it), `status` (`draft`/`approved`,
default `draft`), `visibility` (default `board`), approval provenance
`approved_at`/`approved_by`/`approved_by_motion_id` (the last references `motions` on
delete-set-null), and `created_by`. Per
[ADR 0031](../adr/0031-meeting-notice-before-approval.md), one `visibility` governs a whole
meeting, and `status` no longer gates its page: the Meeting Notice (`title`, `body`, `kind`, `date`,
`start_time`, `location`, `agenda`) shows at the meeting's tier in every state, while the Meeting
Record (`summary_md`, the Minutes attachment, `quorum_required`, attendance, motions and votes) still
shows only once `status = 'approved'`, a board caller included. **Meeting Attachments** live in
`meeting_documents` (migration `0051`, #731): one row per meeting and library document, with a
`role` CHECKed to `agenda`/`minutes`/`treasurers_report`/`supporting` and a non-negative integer
`position`. The primary key `(meeting_id, document_id)` attaches a document to a meeting at most
once, the partial unique index `meeting_documents_one_minutes_unq` allows one `minutes` row per
meeting, and `(meeting_id, position)` is unique; both keys cascade on delete, so deleting the meeting
or the document removes the attachment and nothing else. Each attachment keeps its document's own
tier: the notice read returns the non-Minutes attachments and the record read the Minutes one, each
filtered with `documentVisibleTo` in the same query, so one the caller can't open is left out, never
shown locked. The admin create and edit carry the whole set in order (`attachments`) and replace it
in one batch with the meeting write. A new meeting still defaults to `board`,
so raising an Upcoming meeting's tier publishes its notice at once. `board_attendance` is one
present/absent row per meeting per `people(party_id)` row (repointed from `board_people` by #248,
ADR 0022 phase 4's precondition — see the legacy-FK-columns paragraph under Phase 4 below),
unique per pair; `motions` records one motion per meeting with a server-assigned `sequence` unique
per meeting and board mover/second referencing `people(party_id)` on delete-restrict. Until #248
this was two parallel pairs — `mover_person_id`/`second_person_id` referencing `board_people` for
board motions, plus `mover_owner_id`/`second_owner_id` referencing `owners` for member motions,
told apart only by the parent meeting's `body` — but the owner pair was never written (phase 3b)
and measured 0 rows in production, so #248 dropped it and repointed the person pair at the party
roster's single Person concept; the mover/second pickers stay hidden on member meetings, and a
board-entered
`outcome` (`passed`/`failed`/`withdrawn`/`tabled`). Member motions also carry `voting_state`
(`none`/`open`/`closed`) and a monotonic `voting_revision`: every open, close, and successful
member vote-set replacement advances the revision, so a stale correction cannot overwrite an
intervening live session even when the lifecycle state returns to `closed`; `motion_eligibility`
is unique per `(motion_id, property_id)`, cascades with its motion, restricts property deletion,
and freezes each active property's non-negative weight at first open for unchanged reuse on reopen.
`board_votes` is one roll-call vote per motion per `people(party_id)` row (repointed from
`board_people` by #248; `choice`:
`yes`/`no`/`abstain`/`recused`/`absent`), unique per pair;
`member_attendance` is one present/absent row per meeting per `lots` row, unique per pair,
with nullable `represented_by_person_id` (referencing `people(party_id)` on delete-set-null,
repointed from `owners` by #248 part 2) and a nullable `proxy_id` referencing `proxies` (see below;
carries no `ON DELETE` action, deliberately); `member_votes` is one vote per
motion per `lots` row — that uniqueness is what enforces one vote per lot — with nullable
`cast_by_person_id` (the same Person FK) and the same nullable, actionless `proxy_id`, a `weight` column snapshotting
`lots.vote_weight` as stamped from the current property before first open or from the
immutable `motion_eligibility` record-date row afterward (so correcting a property's weight later
cannot rewrite a past live-voting tally), and `choice` restricted to `yes`/`no`/`abstain`
(`recused`/`absent` are board
roll-call concepts and are excluded). `member_attendance.proxy_id` and `member_votes.proxy_id`
replaced a `via_proxy` boolean each carried until migration `0015`; `viaProxy` on both is now
derived at read time (`proxy_id IS NOT NULL`), never a stored fact a caller could set
independently — see the `proxies` paragraph below and
[ADR 0018](../adr/0018-proxies-record-via-proxy-consolidation.md). A motion's displayed tally
is always derived from
`board_votes` or `member_votes` by the single `tallyVotes` in `src/lib/types.ts`, which sums each
vote's `weight` (defaulting to 1, so board votes — which carry none — tally exactly as before, with
no separate weighted/unweighted mode); `motions.outcome` itself is board-entered and never
computed, because passage thresholds vary and quorum is not modelled), Lots (`lots`, including
positive integer `vote_weight` and nullable `retired_day`/`retired_at`), and Better Auth tables
(`users`, `sessions`, `accounts`, `verifications`). The party roster supplies verification
and authorization; legacy owner, link, and verification tables were removed by `0037`.

## FAQ Entries

`faq_entries` (migration `0054`, #744, spec #715) holds the home page's FAQ Entries (see
`CONTEXT.md`). Every entry is public, so there is no tier column, and there is no draft state or
audit: a write is live on the next home render. Columns: `question`, `answer` (plain text, split
into paragraphs on blank lines when shown, never rendered as markup), up to two links as
`link1_label`/`link1_target` and `link2_label`/`link2_target`, `shown_when`, `position`,
`created_at` and `updated_at`. The CHECKs hold every limit `src/lib/faq.ts` holds for the route and
the editor: `question` 1 to 160 characters and `answer` 1 to 1,500, each non-blank once trimmed;
each link's label and target both set or both `NULL`; a label non-blank and at most 60 characters;
a target at most 500 characters with no whitespace or backslash, and either a site-relative path
(one leading `/`, never `//`) or an `https://` URL, so it cannot name another origin by a trick or
a script by its scheme. `shown_when` is one of `always`, `resident_mode`, `official_mode`,
`live_voting_off`, `live_voting_on` — one condition, never a combination; `live_voting_on` holds
only when `officialMode` and `liveVotingEnabled` are both literal `true` (`faqConditionsFor`).
`position` is the board's order, top first, an integer of at least 0 with a plain index and **no
unique index**, so a reorder can rewrite every row in one statement; readers break a tie by `id`.
The migration seeds the six approved entries.

## The party roster, audit ledger, and cutover tables

[ADR 0022](../adr/0022-party-roster-derived-access.md) adds a durable party roster, an immutable
audit ledger, and cutover-operational tables across `roster-schema.ts`, `audit-schema.ts`, and
`cutover-schema.ts`. Migrations `0019`-`0022` create all 29 tables plus the two `lots`
columns above; migration `0023` adds eight server-side views over them. What those tables mean,
who writes them, and the invariants they must satisfy are in
[`roster-and-access.md`](./roster-and-access.md).

`tenancies` (migration `0043`, #294 slice 2, ADR 0028) is the Tenancy fact: `tenant_person_id` →
`people`, `lot_id` → `lots`, `basis_ownership_id` → `ownerships`, and optional `renews_tenancy_id`
(self-FK), every FK `RESTRICT`. `start_day`, `scheduled_end_day` and nullable `actual_end_day`
(CHECK `>= start_day` and `< scheduled_end_day`); `end_reason` (`owner_ended`, `board_ended`,
`basis_ended`, `lot_retired`) is set exactly when `actual_end_day` is; `ended_by_account_id` is plain
text, no FK; `voided_at` voids. `roster_change_subjects` gained a `tenancy_id` subject column
(exactly one subject per row) and `audit_event_subjects_v` a `tenancy` subject kind. Currency and
authority rules are in [`roster-and-access.md`](./roster-and-access.md#tenancies).

`tenancy_requests` (migration `0044`, #294 slice 3, ADR 0028) is an owner's request for a Tenancy,
deliberately not a roster fact: `lot_id`, `requested_by_person_id`, `basis_ownership_id`,
`renews_tenancy_id` and `tenancy_id` (set on approval) are `RESTRICT` FKs; `requested_by_account_id`
and `decided_by_account_id` are plain text. `kind` is `new` or `renewal` (CHECK that `renews_tenancy_id`
is set exactly for a renewal); `status` is `open`, `approved`, `refused` or `withdrawn`. The tenant's
`tenant_name`, `channel`, `contact_value` and `contact_normalized` (the form
`contact_methods.value_normalized` takes) live on the row **only while a new-kind request is open**
(`tenancy_requests_contact_shape`); approval moves them into `people`/`contact_methods`, and refusal
and withdrawal null them, so Roster Redaction and the pseudonymizer never have a second copy to miss.
Paired CHECKs tie `decided_at`/`decided_by_account_id` to non-open, `refusal_reason` to `refused`, and
`tenancy_id` to `approved`. Partial unique indexes allow one open new request per
`(lot_id, contact_normalized)` and one open request per `renews_tenancy_id`.

`tenancy_invitations` (migration `0045`, #294 slice 4, ADR 0028) is the claim credential, not a roster
fact, and nothing references it. `tenancy_id` is a `RESTRICT` FK; the Person's Contact Method is the
composite `(contact_method_id, contact_method_party_kind)` FK to `contact_methods(id, party_kind)`
(the same reference `person_verifications` uses; CHECK `party_kind = 'person'`). Only the token's
HMAC under `BETTER_AUTH_SECRET` is stored (`token_hash`, unique). `expires_at` is 14 days out (CHECK
after `created_at`); an invitation ends by `consumed_at` + `consumed_by_account_id` (paired CHECK) or
`superseded_at`, never both (`tenancy_invitations_single_end`). `tenancies.invite_contact_method_id`
(nullable, FK `contact_methods(id)`) is the approved contact every invitation goes to: approval sets
it, a renewal copies it from the renewed Tenancy, so a failed send or the daily cleanup (expired >30
days) loses nothing; a Tenancy older than `0045` has none.

## Resolutions

`resolutions` (the resolutions book — standing rules the board adopts, per
[ADR 0016](../adr/0016-resolutions-supersession-chain.md)) is a durable record: amending one
creates a new resolution rather than editing the old one in place. It has a unique `number`,
`title`, `body_md`, `status` (`draft`/`in_force`/`superseded`/`repealed`, default `draft`),
`visibility` (default `board`), nullable `effective_date`, `adopted_by_motion_id` referencing
`motions` on delete-set-null, a self-referencing `supersedes_id` on delete-restrict with a unique
index so two resolutions cannot both supersede one predecessor (RESTRICT rather than SET NULL: a
superseded resolution must not become deletable out from under the chain it participates in), and
`created_at`/`updated_at`/`created_by`. Status is transition-only: only the `adopt`, `supersede`,
and `repeal` actions on `/api/admin/resolutions` move a resolution between statuses, each with its
own preconditions, and `PATCH` cannot write `status`, `supersedes_id`, or `adopted_by_motion_id`.
Because deleting a motion or its meeting could otherwise silently null a resolution's adoption
provenance via the `set null` cascade, `DELETE /api/admin/motions` and `DELETE /api/admin/meetings`
both return `409` if a resolution cites one of the motions being removed as its adopting motion.

## Elections, candidates, ballots, and ballot choices

`elections`, `election_eligibility`, `candidates`, `ballots`, and `ballot_choices` (the recorded
paper-election workflow plus the default-off conducted-election foundation — per
[ADR 0017](../adr/0017-elections-secret-by-construction.md) and
[ADR 0020](../adr/0020-digital-ballot-box.md)): `elections` has a nullable `meeting_id`
referencing `meetings` on delete-set-null (an election may stand alone), `title`, `seats`,
`election_date`, create-immutable `source` (`recorded`/`conducted`, default `recorded`), `status`
(`draft`/`open`/`closed`/`certified`/`void`, default `draft`), `visibility` (default `board`),
certification provenance `certified_at`/`certified_by`, `calendar_entry_id` (migration `0053`,
#739, as on `meetings`), and `created_by`.
`election_eligibility` is unique per `(election_id, property_id)`, cascades with its election,
restricts property deletion, and stores the non-negative property weight frozen when a conducted
election first opens. `candidates` references `elections` on delete-cascade, with a nullable
`person_id` referencing `people(party_id)` on delete-restrict (repointed from
`board_person_id`/`board_people` by #248 — ADR 0022 phase 4's precondition; identity continuity
across terms for a returning board member is now carried by the Party itself, not backfilled by
`certify`, per ADR 0012), a
server-assigned `sequence` unique per election, a nullable `votes` (`NULL` = not yet recorded,
`0` = recorded as zero — and always `NULL` while a conducted election is open), `won`, and
`withdrawn`; it deliberately carries no `updated_at`. `ballots` references `elections` on
delete-cascade and `lots` on delete-restrict, is unique per `(election_id, property_id)`
(`ballots_election_property_unq`), and records only turnout: a `weight` snapshot, nullable
actionless `proxy_id`, nullable `cast_by_person_id` referencing `people(party_id)` on
delete-set-null (repointed from `owners` by #248 part 2), and `recorded_at`. `id` and `recorded_at`
are facts about the ballot, not about whichever `setBallots` call most recently touched the
election's register: since #302 slice 1, `setBallots` is set-convergent
(`INSERT ... ON CONFLICT (election_id, property_id) DO UPDATE`) rather than delete-and-reinsert, so
a lot that stays on the register through an amendment keeps its original `id` and `recorded_at` —
only `weight`/`proxy_id`/`cast_by_person_id` are overwritten — and only a newly-entered lot's
`recorded_at` is the amendment instant. See [`http-endpoints.md`](./http-endpoints.md) for the
statement shape and why: `review_flags.impacted_ballot_id`'s `ON DELETE SET NULL` and
`roster/transfer-effects.ts`'s `recorded_at`-keyed discovery window both depend on it.
`ballot_choices` is the identity-unlinked retained digital ballot box: `id`, `election_id` on
delete-cascade, `candidate_id` on delete-`no action` (changed from `restrict` by #248's `candidates`
rebuild — RESTRICT is checked immediately and NO ACTION at end-of-statement, and only the latter
makes a deleted election's cascade into both `candidates` and `ballot_choices` order-independent;
a bare candidate delete is refused identically either way), and non-negative `weight`, indexed only
by election. It deliberately has no ballot/property/owner/proxy/caster/timestamp/shared-receipt field
or other explicit identity/correlation column; none may be added, and supported reads never join a
choice to a turnout row. This is not mathematical anonymity: because turnout and choice rows retain
the same snapshotted weight, a rare or unique weight may identify or narrow a property's
selections, while SQLite insertion order and D1 Time Travel add temporal inference risk. A
conducted `POST /api/vote` cast writes the per-lot turnout row and every independent choice row in
one checked D1 batch, taking both weights from `election_eligibility`. The supported caller read
returns only `hasCast`, so a conducted ballot is final; conducted close derives final candidate
totals from the retained rows. The boundary is pinned by a three-legged enforcement suite that #206 says outlives the
migration — see [`voting-and-ballots.md`](./voting-and-ballots.md).
The permanent `board_terms.election_id` references the certifying election with `ON DELETE SET NULL`.

## Proxies

`proxies` (the proxies record — either entered from paper by the board or granted online by a
homeowner for a lot they control, per
[ADR 0018](../adr/0018-proxies-record-via-proxy-consolidation.md) and
[ADR 0019](../adr/0019-homeowner-writes-official-mode-gate.md)): one Person
(`grantor_person_id`, referencing `people(party_id)` on delete-restrict — repointed from `owners`
by #248 part 2) authorising one named holder
(`holder_name`, required — a holder need not hold authority anywhere) to act for one lot
(`property_id`,
referencing `lots` on delete-restrict) at exactly one occasion, a nullable `meeting_id` or
`election_id` (each referencing its table on delete-cascade), never both, never neither — enforced
by a schema `CHECK` (`proxies_one_occasion`) rather than left to application code alone, so it holds
even against a direct write that bypasses the route. A unique index per occasion kind
(`proxies_property_meeting_unq`, `proxies_property_election_unq`) enforces one proxy per lot per
occasion, the same NULLs-are-distinct trick `resolutions_supersedes_unq` already relies on. An
optional `holder_person_id` (referencing `people(party_id)` on delete-set-null) is recorded when
the holder is on the roster, plus `created_by`/`created_at`/`updated_at`. `member_attendance.proxy_id`,
`member_votes.proxy_id`, and `ballots.proxy_id` each reference `proxies.id` but carry no `ON DELETE`
action at all. That began as the drizzle-kit trap — they were added by `ALTER TABLE` against tables
that predate this feature, and drizzle-kit silently drops any `ON DELETE` action on an ALTER-added
FK column, the same trap on record for `lots.vote_weight` and `board_terms.election_id`;
`proxy-schema.test.ts` pins that the generated `0014` SQL carries none. Since migration `0029`
rebuilt all three tables it is a DECISION: NO ACTION is re-declared on purpose, because deletion is
the whole revocation model (the route pre-checks instead) and because NO ACTION's
end-of-statement timing keeps a meeting or election delete — which cascades into `proxies` and the
citing table alike — independent of which cascade SQLite runs first, the same RESTRICT coin-flip
`0028` fixed on `ballot_choices`. Because that FK can't enforce a refusal itself, `DELETE
/api/admin/proxies` pre-checks all three citing tables and returns `409` naming which of
`attendance`/`votes`/`ballots` still reference the proxy; an uncited proxy is simply deleted —
deletion is the entire revocation model, there is no `revoked_at`. `viaProxy` on
`MemberAttendanceRow`/`MemberVoteRow`/`BallotRow` is derived (`proxy_id IS NOT NULL`) rather than a
second, independently-settable fact; the real `proxyId` is attached to `MemberAttendanceRow`/
`MemberVoteRow` only for the admin caller (`BallotRow.proxyId`, already board-only, carries it
always) — see the `assembleMeetingDetail`/`includeProxyIds` note in [`module-map.md`](./module-map.md).

## Lot records

`lot_violations` and `lot_record_events` (migration `0034`, ADR 0024, #291 slice 1) are the first of
a family whose audience is not a content tier
but a Lot: whoever holds Lot Authority over that one Lot, plus Board Access. Storage is typed per
record type — there is no generic `lot_records` table with a JSON payload, matching the ADR 0022
ledger's refusal of arbitrary JSON — and neither table carries a `visibility` column, deliberately,
so a future tier edit can never publish one Lot's record to every member. Both tables are gated by
`lotRecordsEnabled`, a new member of `SITE_GATE_KEYS` alongside `officialMode` and
`liveVotingEnabled`: a Lot Record surface requires both `officialMode` and `lotRecordsEnabled`
literally `true`, since presenting the site officially and publishing Lot-level financial and
enforcement detail are separate decisions (`src/server/lot-records/gate.ts`).

`tenantAccessEnabled` (ADR 0028, #294 slice 1) is a further member of `SITE_GATE_KEYS`, default off and
changed only through the same audited compare-and-swap. It too requires `officialMode` literally
`true` alongside it (`TENANT_ACCESS_ENABLED_SQL` in `src/server/roster/tenancy.ts`).

`onlinePaymentsEnabled` (ADR 0025, #542) is the newest member of `SITE_GATE_KEYS`, default off and
changed only through the same audited compare-and-swap. Starting an online payment requires it,
`officialMode` and `lotRecordsEnabled` all literally `true`, plus a configured payment provider
(`ONLINE_PAYMENTS_ENABLED_SQL` and `paymentsStartable` in `src/server/payments/gate.ts`). It gates
starting only: recording and reading a payment already in flight never read it.

Board data entry landed in #291 slice 2 (v1.2.7):
`POST /api/admin/lot-violations` creates and transitions `lot_violations` rows and appends their
`lot_record_events`, and `GET /api/admin/lot-violations` is the board's unscoped read — see
[`http-endpoints.md`](./http-endpoints.md). Slice 3 (v1.2.8) added the board's own screen, the
admin `LotViolationsManager` panel, over that same route — see [`module-map.md`](./module-map.md).
Slice 4 (v1.2.9, ADR 0024) completed the feature with the homeowner-facing surface: the
server-rendered `/lot-records` page reads `fetchMemberLotViolations` (scoped by `personId` and
`lotAuthorityCoversRecordDay`, never by a caller-supplied lot list) and the address-only
`fetchMemberLotAddresses`. Both flags still default off, so the family stays unreachable in
production until an operator turns `lotRecordsEnabled` on.

`dues_ledger_entries` (migration `0036`, ADR 0025, #295 slice 1, v1.2.10) is the second Lot Record
type: the per-Lot dues ledger. Slice 1 shipped the table and its reads read-only; slice 2 (#295,
v1.2.11) added the board's write path, `POST /api/admin/dues-ledger` — see
[`http-endpoints.md`](./http-endpoints.md) — with no schema change; slice 3 (#295, v1.2.12) added
the board's admin panel (`DuesLedgerManager`) over that same route, with no schema change either;
slice 4 (#295) added the homeowner-facing render: `/lot-records` now shows each
held Lot's balance (`describeBalance`) and an itemized, running-balance ledger built from
`fetchMemberDuesLedger`, with no schema change. Provider-sourced `payment` entries come from the
online payment rail described under **Payments** below. Both flags still gate the whole family — it is
append-only and balance-forward:
the balance is `SUM(amount_cents)` over a Lot's rows, never a stored column, so a positive balance
is owed and a negative one is a credit, and there is nothing to drift. Columns: `lot_id` referencing
`lots(id)` on delete-restrict; `kind` (CHECK-bounded to `DUES_LEDGER_KINDS` —
`charge`/`payment`/`adjustment`/`reversal`); `amount_cents`, integer cents, signed, with its sign
fixed per `kind` by CHECK (`charge` positive, `payment` negative, `adjustment`/`reversal`
nonzero) so the sum is meaningful without interpreting `kind`; `effective_day` (`YYYY-MM-DD`,
GLOB-shaped); `description` (CHECK non-blank, homeowner-visible); `category` (CHECK-bounded to
`DUES_CHARGE_CATEGORIES`, present on a `charge` and NULL otherwise, enforced by an equality CHECK
rather than left to a writer); `method` (CHECK-bounded to `DUES_PAYMENT_METHODS`, present on a
`payment` and NULL otherwise, same equality-CHECK shape); `reference` (board-only, e.g. a check
number, projected out of the homeowner read the way `lot_violations.internal_note` is); `source`
(CHECK-bounded to `DUES_ENTRY_SOURCES` — `board`/`provider`); `payment_id` (no FK, since the
column predates `payments` and adding one would rebuild the table; CHECK-restricted to
`source = 'provider'`);
`reverses_entry_id` (self-referencing on delete-restrict, UNIQUE so an entry is reversed at most
once, present exactly when `kind = 'reversal'`); `recorded_by` (the acting account, NULL exactly
when `source = 'provider'`); `recorded_at`; `operation_key`. Two rules cannot be same-row CHECKs and
are enforced by the board route's `INSERT … SELECT` that writes a reversal instead (ADR 0025): a
reversal's amount is exactly the negation of the entry it reverses, and a reversal may not itself be
reversed. The application path's withdrawal holds both by construction: it negates a provider
`payment` entry it read, and entries are never edited.

Two idempotency indexes, each shaped for a different double-submit: **`(operation_key, lot_id)`
UNIQUE**, not `operation_key` alone, because ADR 0025's bulk action posts one assessment to every
Lot under ONE key — a bare unique on the key would make that impossible, since the second lot's row
would collide with the first — while the composite still makes a resubmission a no-op per Lot. The
same composite is also the **per-effect layer** for provider rows: each provider effect has a
deterministic key (`provider:<payment id>:credit`, `…:withdraw:<reversed entry id>`,
`…:reinstate:<withdrawal entry id>`), so a webhook and a reconciliation pull can never both credit
one settlement. Migration `0036` first built that layer as a partial UNIQUE on
`payment_id WHERE source = 'provider'`. Migration `0046` replaced it with a plain index on
`payment_id`, because one payment can carry a credit, a withdrawal and a reinstatement (ADR 0025's
2026-11-06 amendment). An index on `(lot_id, effective_day)` serves the admin per-lot read and its
ordering.

**Payments** (migration `0046`, ADR 0025, #539) are four tables, none naming a provider:

- `payments`: one attempt by a party to pay a Lot. `lot_id` (`lots`, RESTRICT), positive integer
  `amount_cents`, `initiated_by_person_id` (`people`, RESTRICT), `origin` (`checkout` /
  `board_applied`, with the initiator present exactly for `checkout`), `provider` (an adapter id),
  `provider_payment_ref` (UNIQUE per provider; NULL or non-blank in both payment tables, so a blank
  reference can never match), `status` and `ledger_state`. The last two are
  projections, so the ledger stays the authority for money, and only the application path updates
  them. `updated_at` moves with a fact and also with a homeowner's provider pull, which
  `claimPaymentPull` stamps to hold that pull to once a minute per payment (#544), so it is not a
  record of the last status change.
- `payment_events`: every verified provider fact, normalized and append-only. UNIQUE
  `(provider, provider_event_id)` is the per-event idempotency layer. Each row keeps the provider's
  reference (`provider_payment_ref`), a magnitude `amount_cents`, the lower-case `currency`,
  `occurred_at` (which dates the ledger entry), `via` (`webhook` / `reconciliation` / `board`),
  `outcome` (`applied` / `duplicate_effect` / `unmatched` / `exception`, with `unmatched` exactly
  when no payment claims it) and the `ledger_entry_id` it produced. The raw payload is never stored.
- `payment_exceptions`: the board's queue, append-only, citing an event, a payment, or both, with
  a CHECK-bounded `reason`. `stale_pending` is unique per payment by index, and the daily reconciliation job opens it for a
  payment still `pending` ten days after it started (#543), never again once resolved. `amount_mismatch`,
  `currency_mismatch`, `unmatched_payment` and `dispute_opened` are opened at most once per payment
  (or, unmatched, per provider reference) and type of fact, by the application path's conditional
  INSERT, so a webhook and a pull reporting one fact raise one row. `unmatched_payment` opens for
  any unmatched fact that moved money: a settlement, a withdrawal, a reinstatement or a dispute.
  `partial_withdrawal` and `withdrawal_without_credit` can recur, so the same INSERT treats one as
  a repeat only for the same fact type and amount when no later fact for the payment has written an
  entry (by insertion order, never by clock).
- `payment_exception_resolutions`: one appended row per resolved exception (UNIQUE
  `exception_id`). It names the acting account, except for the system's own `funds_reinstated`.
  A resolution the board records through `/api/admin/payments` (#545) takes the board's operation
  key as its `id`, as does the `board_applied` payment an apply creates, so a retried submission
  is recognized as already recorded.

`dues_ledger_entries.payment_id` still has no FK, because adding one would rebuild the ledger. The
application path, `src/server/payments/apply.ts`, is its only writer, and the only writer of the
payment tables too, with one exception: `src/server/payments/checkout.ts`'s `startPayment` inserts
each new `payments` row (`origin = 'checkout'`, `status = 'created'`) in an `INSERT … SELECT` that
re-checks the three payment flags and Lot Authority. `apply.ts` writes the other origin,
`board_applied` (no initiator), when the board applies an unmatched payment to a Lot (#545), in an
`INSERT … SELECT` that re-checks the Lot Records flags and the Lot.
`test/unit/payments-boundaries.test.ts` pins
that nothing outside `src/server/payments/` writes them, that only `apply.ts` updates `payments`,
and that the other three are never updated or deleted. Provider-sourced entries write no `lot_record_events` row, since that log requires an
acting account. Their trail is `payment_events`.

`lot_record_events` now serves two subject tables, and gained a **pair rule** with the widened
CHECK: `record_type IN ('lot_violations', 'dues_ledger_entries')` plus
`lot_record_events_action_for_subject`, which requires `action = 'created'` whenever
`record_type = 'dues_ledger_entries'`. A ledger entry has no lifecycle — it is appended and, if
wrong, corrected by a further entry — so the widened `action` vocabulary (`cured`/`closed`/
`reopened`/`voided`/`edited`) stays reachable only by a violation. Migration `0036` widened the
CHECK by the same `__new`-copy-and-rename rebuild `0035` used, with no FK PRAGMA (see
[`migrations.md`](./migrations.md)).

`src/server/lot-records/reads.ts`'s `fetchMemberDuesLedger` and `fetchAdminLotDuesLedger` are the
reads (see [`module-map.md`](./module-map.md)); `fetchMemberDuesLedger` is where ADR 0024's rule for
a running figure is implemented — entries from before the reader's own period of authority are
collapsed into `openingBalanceCents` rather than dropped, so a caller with an earlier owner's
history behind them still sees a whole balance rather than a partial one.

`lot_violations` has `lot_id` referencing `lots(id)` on delete-restrict (the same
outlive-an-editing-mistake action `ballots`/`proxies`/`member_votes` use), `category` (CHECK-bounded
to the eight `LOT_VIOLATION_CATEGORIES` in `src/lib/types.ts`), `effective_day` (a `YYYY-MM-DD`
Association Day, CHECK-shaped and indexed together with `lot_id` since every read is "this Lot,
newest first"), `summary` (CHECK non-blank), a board-only `internal_note`, `status`
(`open`/`cured`/`closed`/`voided`, default `open`), and plain-text `created_by`/`created_at` with no
FK — the same audit-trail-only pattern `reports.created_by` and `setting_changes.acting_account_id`
use. No Person name or Contact Method value is copied into the table, so Roster Redaction never has
to reach it. A `voided` row stays visible to the board and disappears from the homeowner surface by
construction (excluded in the read's own scoping predicate), never by a caller-side filter.

`lot_record_events` is the append-only log every Lot Record type shares, subject to
`(record_type, record_id)` with **no foreign key** — SQLite cannot express an FK whose target
depends on another column's value — `record_type` CHECK-bounded to `LOT_RECORD_TYPES`
(`lot_violations` and, since migration `0036`, ADR 0025's `dues_ledger_entries`, #295 — see below),
`action` CHECK-bounded to `LOT_RECORD_ACTIONS`, and — since migration `0035` (#291 slice 2) rebuilt
the table — `reason_code` CHECK-bounded to `LOT_RECORD_REASON_CODES` rather than free text, so a
board-typed reason can never accumulate resident-identifying prose in a column Roster Redaction
does not cover; prose that belongs on the record itself goes in the record's own `internal_note`.
Append-only is by convention, the same discipline
the ADR 0022 ledger and `setting_changes` use, since D1 has one binding and this codebase forbids
triggers. Per-record board reads are not logged; only a bulk export, if one is ever added, would be.

`src/server/roster/authority.ts`'s `lotAuthorityCoversRecordDay` is the read-time sibling of
`lotAuthorityExists`, sharing one SQL builder with it: it additionally bounds a Lot Record read to
the caller's own period of authority (a buyer holds Lot Authority today, but sees nothing the
seller's period produced), and it is what `src/server/lot-records/reads.ts`'s homeowner reads embed
in their `WHERE` clause. See [`roster-and-access.md`](./roster-and-access.md).

## Document storage (R2)

Every document has two R2 representations keyed by its D1 uuid, per
[ADR 0009](../adr/0009-rag-index-separate-from-download-library.md): the human-readable original
at `documents/<uuid>/<filename>`, served by `GET /api/files/<id>` with tier checks, and a derived
Markdown twin at `rag/<uuid>.md` that AI Search indexes (see **Cloudflare bindings** and the
board-only document assistant above). `docIdFromFolder` (`src/server/ai/sources.ts`) resolves a
document's uuid from either key shape so citations always point back to the real, tier-checked
download. The document library (444 human documents, 429 Markdown twins) is (re)built by the
operator-run `scripts/import-corpus.ts` as a clean replace; see SETUP.md §7. Its `--commit`
refuses without `--wipe` while `documents` has rows (#732), because its `INSERT OR REPLACE` would
silently overwrite every board edit, and a wipe discards them all. Document Dates for the imported
corpus come instead from the one-off reviewed backfill, `scripts/backfill-document-dates.ts`,
which writes a date only where `document_date` is still `NULL` (SETUP.md §7).

## Google Drive connection

`drive_connection` (migration `0040`, #290 slice 2, ADR 0027) is a single-row table
(`CHECK (id = 1)`; no row means disconnected). `status` is `connected` or `broken`;
`refresh_token_sealed` is non-null exactly when connected and `broken_at` non-null exactly when
broken (both CHECKs), so a broken row keeps its `google_sub`/`google_email` for the same-account
reconnect rule but holds no credential. The token is stored only AES-256-GCM sealed, bound to the
account and `key_version`. `connected_by` is plain text with no FK, like every actor column.
Every write is a compare-and-swap on `revision` (and the sealed value). Transitions are recorded in
`setting_changes` under key `drive_connection`.

`drive_imports` (migration `0041`, #290 slice 3) is the provenance of a document imported from
Drive: `document_id` is the primary key and an FK to `documents` with `ON DELETE CASCADE`, so
deleting the document deletes its row and frees that Drive version to be imported again.
`UNIQUE(drive_file_id, drive_modified_time)` is the Drive-duplicate rule enforced inside the write.
`export_format` is `pdf`, `xlsx`, or `NULL` (CHECK) for a file downloaded as stored; `google_sub` is
the account the token was minted for (plain text, no FK). A document therefore **may or may not**
have a `drive_imports` row; uploaded documents never do. The row is inserted in the same batch as
the document.
