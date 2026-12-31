# HTTP endpoints

Every API route under `src/pages/api/`, with the guard order, error codes, and mutation-boundary
re-checks each one owes. Read the entry for a route before changing it; the codes and the order
they fire in are contract, and several are pinned by tests.

Two rules govern this whole surface and are stated once here rather than repeated per route:

- **Two-layer gating.** `src/middleware.ts` rejects a namespace before the route runs, and every
  handler independently opens with its own guard. The per-route call is the enforced and tested
  layer; the middleware gate is the production backstop. See
  [ADR 0013](../adr/0013-admin-api-gated-in-middleware.md) and the Roles & access section of
  `AGENTS.md`. The admin pages follow the same rule (#743): middleware redirects a caller without
  `board` away from `/admin*`, each page makes its own check with `adminPageRedirect`, both
  redirecting to `/login?next=<path and query>`, and `test/server/admin-pages.test.ts` enumerates
  every admin slug as the enforced layer. Sign-in honours `next` only as exactly `/admin` or a path
  under `/admin/` (`adminReturnPath` in `src/lib/return-path.ts`), besides the tenant invitation. Both the namespace backstop and the write freeze classify the path Astro will
  actually route to, not the one on the wire: `routedPathname`
  (`src/server/authz/request-path.ts`) repeatedly decodes the pathname the same way Astro's own
  route matching does (capped at 10 iterations, falling back to the partial decode on a malformed
  escape), so an encoded segment like `/api/%61dmin/roles` cannot reach its handler while
  classifying as an unnamed path.
- **Re-check at the mutation boundary.** A passed preflight grants nothing. Visibility, authority,
  frozen eligibility, open state, feature flags, and duplicate exclusion are all repeated inside
  the mutation SQL, so a race returns `409` rather than a partial write.
- **A malformed JSON body answers `400`, never `500`.** Every route that reads a JSON body does so
  through `readJson` (`src/server/http.ts`), which turns a `request.json()` parse failure into
  `{ ok: false }` instead of a thrown rejection, so the handler answers a readable `400` rather
  than letting the exception fall through to the runtime's generic `500`. `/api/admin/site` and
  `/api/admin/dues` were the last two board-write routes parsing the body directly and are now on
  `readJson` too (the 2026-09-04 L5 route-hygiene review); a new route that reads a body should
  use it from the start rather than reintroduce the gap. The one exception is the payment
  webhook, `POST /api/webhooks/payments`, whose body is signed: an unsigned or forged body is `400`,
  but a correctly signed one that cannot be read answers `500`, because the provider retries any
  non-`2xx` and the fault is then the site's to fix, not the sender's.

## Routes

API routes live under `src/pages/api/`:

- Public tier-filtered reads: `GET /api/content/{announcements,documents,site}`. Announcements are
  Published ones only, a board caller's included: `fetchAnnouncementsFor` keeps a post whose
  Publish Day (`publishOn` in the JSON) is today's Association Day or earlier, so a Scheduled post
  appears on its day with no write (#729). The dues
  blob's read is **not** here: it is `GET /api/admin/dues`, board-only beside the `PUT` it
  mirrors, because the board's Dues panel is its only caller and `/dues` reads
  `getDuesSettings` in its own frontmatter (#364).
- Site Search (#734): `GET /api/content/search?q=` returns `{ results }`, each result
  `{ kind, title, href, date, chips, snippet }`, from `runSiteSearch`, the function the `/search`
  page calls, with the caller's `resolveAuthContext` as the reader and no guard. Site Search
  filters each record kind by its list page's own predicate inside the query. It finds Association
  Calendar entries only as the Community Calendar lists them to the caller (#740), so callers find
  only what their pages already show them. The API answers `Cache-Control: private, no-store` on
  every path. A missing, blank or one-character `q` is `200` with an empty list, never a `400`, and
  spends neither a D1 read nor a rate-limit token. Over the `SEARCH_RATE_LIMITER` binding's limit
  (about 60 a minute per client IP), or when the limiter throws, it answers `429` with
  `Retry-After: 60` and `{ results: [], error }`; the `/search` page answers the same status and
  header. No query is stored. The `SiteSearch` island's suggestions (#735, on the home hero and
  `/search`) read it too, from 2 characters after a pause in typing, keep its first 6 results, and
  show nothing on a `429` or a failure rather than an empty answer.
- Admin jump search (#746): `GET /api/admin/jump?q=`, `requireBoard` first (`401`, then `403`),
  returns `{ results }`, each `{ kind, title, href, chips }`: the matching sections, then records,
  then Lots, from `runJumpSearch` (`src/server/admin/jump.ts`), the function the `/admin/jump` page
  calls. It is not Site Search: its record match applies no tier or draft filter, which is why it
  is board-only, and it never searches people. It answers `Cache-Control: private, no-store`; a
  missing, blank or one-character `q` is `200` with an empty list, never a `400`. It has no rate
  limit and stores no query. The admin top bar's jump field (the `SiteSearch` island in `jump`
  mode) reads it for its suggestions and keeps the first 8.
- Gated document download from R2 with tier checks: `GET /api/files/[id]`. Visibility is decided by
  `documentVisibleTo` (the same predicate the document list uses, evaluated inside the lookup
  query), so a download is allowed exactly when the list shows the document. A document outside
  the caller's reach answers `404 Not Found`, exactly as an unknown id does, so the response never
  confirms it exists.
- The caller's own access: `GET /api/me` returns `{ capabilities, contentTier }` from the same
  `AuthContext` every route gate reads (`401` when anonymous, `no-store`). It sits outside the
  gated prefixes on purpose — any signed-in account may ask about itself — and answers about the
  caller alone. Nothing in the site reads it since #743: the admin shell, whose retired `useAuth`
  hook it served (#212), now checks `board` on the server, in each admin page's frontmatter.
- Default-off live homeowner voting: `POST /api/vote` accepts `castBallot` and `castMotionVote`
  only; there is no GET voting endpoint. Middleware is the namespace backstop and the handler calls
  `requireVotingApi` independently. Its fixed guard order is: literal-boolean `officialMode` plus
  `liveVotingEnabled` (`404`), the operator-only write freeze (`503`, see
  `src/server/authz/write-freeze.ts` below), exact equality of the required `Origin` header with
  `new URL(request.url).origin` (`403`), `application/json` media type (`415`), authenticated
  session (`401`), then `homeowner`-or-higher role (`403`). Only then are the action and resource
  resolved. Out-of-tier or unknown occasions are masked as `404`. In derived mode, own-lot and
  occasion-scoped held-proxy authority resolve the Account's current Person Link, canonicalize a
  consolidated Person one hop to its survivor, and read Lot Authority from the party roster; only
  there is no legacy account-to-Lot fallback. The mutation SQL repeats the current-link
  and canonical Lot Authority predicates, and a held-proxy cast intersects those caller Lots with
  the uncanonicalized historical holder Person's Lot Authority. It also re-checks that the proxy's
  grantor holds Lot Authority over the proxy Lot (the ADR 0022 phase 3d grantor re-validation,
  #220/#204, exact at-the-occasion semantics for a live cast). Frozen-snapshot eligibility and
  weight, open state, both feature flags, and
  one cast per lot are re-checked inside the mutation SQL. Election turnout and identity-unlinked
  retained choices are a single checked D1 batch, and a race with close, pause, authority change,
  or another cast returns `409` without a partial write. Conducted ballots are final: supported
  reads expose only `hasCast`, never choices for display or replacement. Turning either flag off
  pauses new opens and casts without deleting lifecycle state, snapshots, turnout, votes, or
  choices; an occasion still open resumes when both flags return true.
- Board-only writes: `/api/admin/{documents,announcements,dues,site}`. `dues` is a read/write pair
  rather than a write-only module: it carries the board's `GET` for the dues blob as well as the
  `PUT` (#364). `/api/admin/announcements` (#729) also carries the board's `GET`
  (`fetchAdminAnnouncements`): every post, drafts and scheduled ones included, each with its derived
  `state`, drafts first. Its `POST` and `PATCH` (`PATCH` by `id`) each name an `action` from
  `ANNOUNCEMENT_ACTIONS`, and the client never sends a free Publish Day: `save` keeps the stored day
  (a new post saves as a Draft), `publish` sets today's Association Day on the server, `schedule`
  sets `publishOn`, which must be a real day after today (`400` otherwise), and `draft` (Back to
  draft) and `unpublish` clear it. An unknown action answers `400`, and `POST` accepts only `save`,
  `publish` and `schedule`. Each action is taken only in the states `ACTIONS_OFFERED`
  (`src/lib/announcements.ts`) offers it from, a check made in the `UPDATE`'s `WHERE`, so a post
  that has since changed state answers `409` and an unknown `id` `404`. Only the title is required,
  and a blank `body`, `visibility` or `category` is stored as `null`; a write that would leave a
  Scheduled or Published post with a blank is refused by migration `0048`'s
  `announcements_complete_unless_draft` CHECK and answers `400` with `INCOMPLETE_ANNOUNCEMENT`. A
  category, when sent, must be one of `ANNOUNCEMENT_CATEGORY_KEYS` (#728). The writes are not
  audited. `/api/admin/board-people` and
  `/api/admin/board-terms` were **retired by phase 3b (#218), not ported**: the identity layer
  moved to the party roster and `board_terms` (see the ADR 0022 roster routes below), and
  porting the legacy routes would have kept two identity layers alive. The legacy tables are removed by `0037`;
  #248 had already repointed meeting and election records onto the party roster (`0028`), so
  the record-keeping pickers (attendance, mover/second, roll call, the candidate link) now read a
  flat `{id, fullName}` list of `people` — excluding consolidated parties, names rendered through
  `personDisplayLabel` — from `GET /api/admin/meetings?roster=people` instead. The legacy "The
  Board" editor stayed retired; the writable board-service surface is now the phase-3e (#221)
  **Board service** panel (`BoardServicePanel`), which writes `board_terms`/
  `board_office_assignments` through `/api/admin/board-service` (see the ADR 0022 roster routes
  below), not the legacy `board_people`/`board_terms` tables.
  `POST /api/admin/documents` hashes uploads, blocks exact duplicates, warns on near duplicates,
  and stores `content_hash` and the acting Account as `uploaded_by` on success (all through
  `storeDocument`, `src/server/documents/store.ts`; if the D1 insert fails the R2 objects are removed); a confirmed near-duplicate upload also clears
  `keep_verified_at`/`keep_verified_by` on the existing documents it near-matches, so that
  duplicate group resurfaces for review. `PATCH /api/admin/documents` answers `404 "Document not
found"` for an id that does not match any row — the update uses `.returning({ id })` and checks
  the result rather than trusting an unconditional `UPDATE` to have matched anything, so an unknown
  id can no longer read back as the same silent `204` a real edit gets.
  `PATCH` also takes `tenantVisible` (#294): a non-boolean is `400`; `true` with a `visibility` other
  than `homeowner` in the same body is `400`; `true` on its own adds `visibility = 'homeowner'` to
  the `UPDATE`'s `WHERE`, so the tier is re-checked at write time, and a row that exists but is not
  homeowner-tier answers `400 "Only a homeowner document can be Tenant-Visible"` (an unknown id is
  still `404`). A `visibility` change to `public` or `board` clears the mark in the same `UPDATE`.
  `GET /api/admin/documents` also returns `uploadedBy` and `uploadedByName` (left join `users`).
  The Document Description and Document Date (#732, migration `0052`) are optional on the upload
  (`description` and `documentDate` form fields), the `PATCH` (JSON keys of the same names) and the
  Drive import (JSON keys), and `GET` returns both. Each goes through `parseDocumentDescription` /
  `parseDocumentDate` (`src/lib/document-dates.ts`): blank or `null` stores `NULL` (on `PATCH` it
  clears the field; a key the body leaves out is left as it is); a date that is not `YYYY`,
  `YYYY-MM` or `YYYY-MM-DD`, is padded (`2023-00`, `2023-03-00`) or names a day the calendar lacks
  is `400`, as is a description over 300 characters or a value that is not a string. A refused
  `PATCH` changes nothing, and a refused Drive import is answered before Google is asked.
  `DELETE /api/admin/documents` goes through `deleteDocuments`: D1 rows are deleted first in one
  batch, then the R2 original and twin; a document cited as evidence by `roster_changes`,
  `board_service_changes`, or `identity_events` answers `409 { error: 'document-cited', citedBy }`
  with nothing changed (also when the citation races the batch, via the RESTRICT FK).
- Site settings and feature gates, `requireBoard`-gated (#363, ADR 0024): `/api/admin/site`
  supports `PUT` and `POST`. **`PUT` no longer writes any gate.** It replaces the presentation
  fields (name, tagline, welcome copy, public contact email (`contactEmail`), disclaimer, about
  body, Popular searches) but the `ON CONFLICT DO UPDATE`'s
  `json_set` rewrites every key in `SITE_GATE_KEYS` (`officialMode`, `liveVotingEnabled`,
  `lotRecordsEnabled`, `tenantAccessEnabled`, and `onlinePaymentsEnabled`) back to whatever is currently stored on the row, regardless of what the body
  sends — a `json_type = 'true'` check re-wrapped through `json('true'|'false')` so the value stays
  a JSON boolean rather than the integer `json_extract` would coerce it to, which
  `LIVE_VOTING_ENABLED_SQL` would then read as permanently off. A first-ever `PUT` (no stored row to
  preserve) inserts every gate at its coded default regardless of the body — a gate cannot be
  switched on through `PUT` even once, and a future gate added to `SITE_GATE_KEYS` rides this rule
  for free. After `requireBoard` and `readJson` (`400` on a malformed body), `PUT` answers `400`,
  writing nothing, when `popularSearches` (the Popular chips, #735) is not a list, holds more than
  `POPULAR_SEARCHES_MAX` (5) words, or holds a word that is not a string, is blank, is over
  `POPULAR_SEARCH_MAX_LENGTH` (24) characters trimmed, or repeats another case-insensitively
  (`popularSearchesProblem` in `src/lib/types.ts`): the limits are refused, never cut down unseen. A
  body without the key saves the default list. `POST { action:
'setGate', key, expected, value }` is the only way to change a gate: `requireBoard` first (write
  freeze `503`, then unauthenticated `401`, then non-board `403`), then `readJson` (`400` on
  malformed body), then dispatch. `400` for a `key` outside `SITE_GATE_KEYS`, or if `expected`/
  `value` aren't both booleans; `409` if `expected === value` (a same-value "swap" is refused as a
  conflict, not a silent no-op, since a boolean has no way to record afterward which request caused
  its final state); `409` if the stored value at `expected` has already moved (a missing key reads
  as `false` via `COALESCE`, never as an automatic mismatch); `500` if the compare-and-swap applied
  but its `setting_changes` row did not (contact an administrator — the gate did change); `204` on
  success. One D1 batch: an idempotent `ON CONFLICT DO NOTHING` defaults seed (so a transition
  attempted before `settings` has ever been written compares against the real coded defaults rather
  than losing the race unconditionally), the CAS `UPDATE` gated on the current stored boolean, and
  a `setting_changes` INSERT gated on `changes() = 1` from that `UPDATE`. The admin Site Settings
  panel (`SiteManager`) calls this per-toggle with the value it loaded as `expected`, shows the
  `409` message, and reloads either way so the checkbox settles to what is actually stored.
  `PUT` saves photo mode (`heroPhotoMode`, #742), a presentation field like the rest, but keeps the
  stored `heroPhoto` whatever the body sends, by the same in-SQL preserve (`settings.value ->
'$.heroPhoto'`, re-parsed with `json()`), and a first-ever `PUT` stores none: only the hero-photo
  routes below write it.
- The home hero photo (#742), `requireBoard`-gated: `/api/admin/site/hero-photo` supports
  `POST`/`PATCH`/`DELETE`, none of which touches `heroPhotoMode`. `POST` is a multipart upload
  (`photo`, `alt`, `credit`, `permission`), sent by the Site Settings island; after `requireBoard`
  (write freeze `503`, `401`, `403`) it answers `400` for a body that is not a form, no photo, no
  `permission=on` (never stored), blank alt text or alt text over 250 or a credit over 100
  characters (`parseHeroPhotoText`); `413` over 20 MB, before the binding reads it; `415` when the
  `IMAGES` binding's `info` fails or names a type other than JPEG, PNG, WebP or HEIC; `400` under
  1,200 px wide; `422` when a conversion fails; `500` when an R2 write fails (its partial copies
  removed). Then the six copies are under `site/hero/<id>/` (a new id), and the `site` row's
  `heroPhoto` is compare-and-swapped on the id stored when the upload began (seeding the defaults
  row first): a lost race is `409`, with the new copies deleted. Only after the swap are the old
  copies deleted, best effort. It answers `201 { heroPhoto }`. `PATCH { id, alt, credit }` edits
  the text (`400` on bad text, `409` unless `id` is the stored photo, `204`); both are replaced, so
  a body without `credit` clears it. The `IMAGES` binding may name a HEIC upload `image/heic`,
  `image/heif` or `image/avif` (HEIF containers both); `image/avif` is accepted only from an
  upload whose type or name says HEIC. `DELETE { id }` clears
  `heroPhoto` by the same compare-and-swap (`409` unless `id` is stored), then deletes the copies;
  `204`. Malformed JSON is `400`.
- The hero photo's copies (#742): `GET /media/hero/<id>/<width>.<avif|webp>`, public and
  outside `/api/`. Only the six names an upload writes, under the id the `site` settings store now,
  are looked up, so nothing else in the bucket is reachable and a removed photo stops being served
  even if deleting its copies failed; anything else, or a missing copy, is `404`. It
  answers the format's type, `nosniff`, and `Cache-Control: public, max-age=31536000, immutable`,
  safe because every upload gets a new id.
- Board-only meeting administration (board and member meetings — proxies recorded by the board or granted
  online by a homeowner attach to member attendance/votes and election ballots):
  `/api/admin/meetings` supports `GET`/`POST`/`PATCH`/`DELETE`.
  `GET` lists every
  meeting including drafts, or returns one full meeting detail with `?id=`, or — with
  `?motions=all` — every motion in the archive as one flat list (`id`, `meetingId`, the parent
  meeting's `date`, `sequence`, `text`), newest meeting first then by motion sequence. That branch
  exists for the pickers that offer or resolve a motion independently of its meeting (the
  Resolutions panel's adopting/superseding motion picker), which otherwise fanned out to the
  meeting list plus one detail fetch per meeting with motions on every mount (#237); it carries
  the parent date because the picker labels options `date — text`, and it is `requireBoard`-gated
  like every other branch, since it spans draft and board-tier meetings alike. `POST`
  creates a meeting, or with `{ action: 'setAttendance' }` fully replaces a board meeting's
  per-person attendance roll, or with `{ action: 'setMemberAttendance' }` fully replaces a member
  meeting's per-property attendance roll, or with `{ action: 'approve' }`/`{ action: 'unapprove' }`
  flips `status` (`approve` returns `400` if `approvedByMotionId` names no motion — a motion from a
  different, normally following meeting is valid — and `409` if already approved or if a child
  motion vote is open, with the open-vote check in the conditional status update so approval
  cannot win that race;
  `unapprove` clears `approved_at`/`approved_by`/`approved_by_motion_id`); `PATCH` updates a meeting's fields but
  cannot write `status`. The create and `PATCH` take an optional `attachments` list, the meeting's
  whole set of Meeting Attachments in order (#731): `400` for a repeated document, a second Minutes,
  an unknown role, more than 50 attachments or a document that does not exist, and on `PATCH` an
  omitted `attachments`
  leaves the set as it is. Both also take an optional `calendarEntryId` (#739), the Association
  Calendar entry the meeting is: trimmed, at most 1,024 characters (`400` when longer), with blank
  or `null` clearing the link and an edit that omits it leaving it as it is. Only its length is
  checked, since Google owns the entry. The board reads return it; the public meeting reads always
  return `null` for it. The meeting write and the replacement set run in one batch, so a
  document or the meeting deleted after the preflight fails it on a foreign key and answers `409`
  with nothing written; `DELETE` returns `409` on an approved meeting (unapprove first), `409` if
  any motion belonging to it is cited as a resolution's adopting motion (see the resolutions
  bullet below), `409` if an election records it as where it was held (see the elections bullet
  below), `409` if an election ballot cites a proxy scoped to this meeting (closes a raw-D1-error
  path that opens once an election's `meetingId` is detached from a meeting after ballots were
  recorded against a meeting-scoped proxy — the meeting-still-linked check above can't catch that
  case), and `409` if any child motion has a live-voting state or eligibility snapshot, otherwise
  cascading its attendance, motions, votes, proxies, and Meeting Attachments (the documents stay
  in the library). `/api/admin/motions`
  supports `POST`/`PATCH`/`DELETE`. `POST` creates a motion with a server-assigned `sequence`
  (unique per meeting), or with `{ action: 'setVotes' }` fully replaces a board motion's roll-call
  vote set, or with `{ action: 'setMemberVotes' }` fully replaces a member motion's per-property
  vote set, or with `{ action: 'openVoting' }`/`{ action: 'closeVoting' }` moves a member motion's
  live-voting state. First open requires both official mode and the default-false live-voting flag
  to be literal JSON booleans `true`, a draft member meeting, no pre-entered member votes, and at
  least one active property; it
  atomically freezes every active property's weight in `motion_eligibility`. Close is reversible
  while the meeting stays draft, and reopen retains the original eligibility snapshot and any live
  votes. `setMemberVotes` returns `409` while open; after first open it stamps weights from the
  immutable snapshot and performs the full replacement as a state-plus-`voting_revision`
  compare-and-swap in one D1 batch, so a stale correction cannot overwrite an intervening session.
  `PATCH` cannot edit a motion while open or change its text after first open; `DELETE` returns `409`
  if the motion is cited as a resolution's adopting motion or has any live-voting history,
  otherwise cascading its votes. `setAttendance`/`setMemberAttendance` and board `setVotes` each
  replace their full child set in one `db.batch()`. All four attendance/vote actions return
  `409` if the target meeting's or motion's `body` doesn't match the action — board attendance/votes
  against a member meeting/motion, or vice versa, are refused; all four full-replacement actions
  also pre-check every entry's referenced id before writing, so an unknown one is a readable `400`
  rather than a raw D1 FOREIGN KEY error out of the batch (#234): `setAttendance` and `setVotes`
  return `400 "Unknown personId in entries"` for an unknown `personId` (`board_attendance.person_id`
  and `board_votes.person_id`, both NOT NULL FKs to `people(party_id)`, checked by the shared
  `personExistenceError` guard described under Server code below); `setMemberAttendance` returns
  `400 "Unknown lots in entries: <ids>"` naming every offending id (its own lot-existence check,
  since — unlike its siblings — it stamps no weight, so nothing else resolves the lot); and
  `setMemberVotes` also returns `400`
  for an unknown `propertyId`, since it stamps `memberVotes.weight` from `lots.vote_weight` at
  recording time and must resolve that weight to build a legal row. `setMemberAttendance`,
  `setMemberVotes`, and (on `/api/admin/elections`) `setBallots` each take a per-entry `proxyId`
  instead of the old `viaProxy` boolean; every referenced proxy is checked by the shared
  `proxyUseError` guard (`src/server/content/proxy-guards.ts`) — unknown `proxyId` is `400`, a proxy
  for a different lot or scoped to a different occasion is `409` (a meeting-scoped proxy also
  covers an election held at that meeting; a standalone election accepts only its own), a proxy
  whose grantor did not hold Lot Authority over the proxy's lot on the occasion day is `409` (the
  ADR 0022 phase 3d grantor re-validation, #220/#204, asked of the party roster since #248 part 2;
  meeting attendance and votes use `meetings.date`, while recorded-election ballots use
  `elections.election_date`, including a meeting-scoped proxy covering that election). The same
  proxy predicates are repeated inside each full-replacement batch, so a concurrent proxy or roster
  correction returns `409` without replacing any existing rows. An entry carrying both `proxyId` and
  `representedByPersonId`/`castByPersonId` is `400`, since who acted
  lives on the canonical proxy row, never beside it. All verbs on both routes are
  `requireBoard`-gated.
- The admin meeting and election forms' Association Calendar entry picker (#739):
  `GET /api/admin/calendar-entries?date=YYYY-MM-DD`, `requireBoard`-gated. `400` when `date` is
  missing or not a real calendar day (`isoDateOrError`). With no calendar ID configured it answers
  `{ configured: false, entries: [] }`; otherwise `{ configured: true, entries }`, the cached
  Association Calendar entries on that Association Day as `{ id, title, time, place }`, in calendar
  order. It reads only the KV copy, never Google, so it answers while Google is down. While that
  copy comes from the public feed (#738), an event imported from another calendar carries an id the
  Calendar API does not use, so a link chosen then may stop matching once the API answers again (an
  accepted limit: the record then shows from its own date).
- Board-only resolutions book (standing rules the board adopts; a durable record — amending one
  creates a **new** resolution that supersedes the old, forming a walkable chain; see
  [ADR 0016](../adr/0016-resolutions-supersession-chain.md)): `/api/admin/resolutions` supports
  `GET`/`POST`/`PATCH`/`DELETE`, all `requireBoard`-gated. `GET` lists every resolution including
  drafts, with no tier filter. `POST` creates a `draft` (`201 { id }`); with
  `{ action: 'adopt', id, effectiveDate, motionId? }` moves a `draft` to `in_force` with a
  mutation-boundary status compare-and-swap; with
  `{ action: 'supersede', id, supersedesId, effectiveDate, motionId? }` puts the (draft) resolution
  `id` in force and marks `supersedesId` `superseded` in one D1 batch that atomically re-checks the
  successor is still a draft, the predecessor is still in force, and no other successor exists.
  Concurrent losers return `409` without a partial transition; with
  `{ action: 'repeal', id }` moves an `in_force` resolution to `repealed`, leaving every
  `supersedes_id` link intact. `effectiveDate` is required by `adopt` and `supersede` and validated
  as a real calendar date (`400` on malformed). `PATCH` edits only `number`/`title`/`body_md`/
  `effective_date`/`visibility` — `status`, `supersedesId`, and `adoptedByMotionId` are
  transition-only and rejected on key presence by `normalizeResolutionInput`, so a chain invariant
  can never be bypassed through a plain field write; `PATCH` also returns `409` if it would clear
  `effective_date` on a non-draft resolution. On creation or an edit that supplies `number`,
  the API returns `409` if another resolution has the same `resolutionAnchor` (#782). For example,
  `R 2026 B` and `R-2026-B` both link to `#r-R-2026-B`. Both routes check before saving and again
  in the write so concurrent saves cannot claim the same link. `PATCH` excludes the row being
  edited. `DELETE` removes only a `draft` that nothing supersedes.
- Board-only FAQ Entries (#744, spec #715): `/api/admin/faq` supports `GET`/`POST`/`PATCH`/`PUT`/
  `DELETE`, each opening with `requireBoard`. Writes are live on the next home render, with no
  draft and no audit. `GET` returns every entry whatever its Shown-when condition
  (`fetchAdminFaqEntries`), ordered by `position` then `id`. `POST` and `PATCH` validate the body
  through `normalizeFaqInput` (`src/lib/faq.ts`; `400` with its message on a blank or over-long
  field, more than two links, a link missing its label or target, a target that is not a
  site-relative path or an `https://` URL, or an unknown `shownWhen`). `POST` answers `201 { id }`
  and places the entry last, at `max(position) + 1` computed inside the `INSERT`. `PATCH` (by `id`)
  replaces every field, keeps the entry's place, and answers `204`, or `404` for an unknown `id`
  (`.returning`). A row migration `0054`'s CHECKs refuse still answers `400`, never `500`: the
  route matches the `faq_entries_` constraint names down the error's `cause` chain. `PUT { order }`
  reorders: `order` must be a non-empty list of distinct non-empty ids, else `400`. The reorder is
  one `UPDATE` over `json_each` of a single bound JSON array (D1's 100-parameter cap never binds),
  and its `WHERE` re-checks that the list names exactly the entries there are now — the table's
  count and the count of listed ids present both equal the list's length — so a list an add or a
  delete has made stale changes nothing and answers `409` (`meta.changes` differs from the list's
  length), never half-applying; success is `204`. `DELETE` (by `id`) answers `204`, or `404` for
  an unknown `id`. The home page reads the table itself (`fetchFaqEntriesFor`), not through this
  route.
- Board-only elections record (recorded paper elections plus the default-off conducted-election
  lifecycle foundation; see [ADR 0017](../adr/0017-elections-secret-by-construction.md) and
  [ADR 0020](../adr/0020-digital-ballot-box.md)): `/api/admin/elections` supports
  `GET`/`POST`/`PATCH`/`DELETE`, plus actions `open`, `close`, `void`, `setTallies`, `setBallots`,
  `certify`, and `uncertify`, all `requireBoard`-gated. `GET` returns every election including
  drafts and open elections, each with its candidates, turnout, and frozen/current eligibility
  totals nested and, board-only, its per-lot eligibility and ballot lists — the same
  full-detail-on-list shape as `/api/admin/resolutions`. `POST` creates a `draft` election with
  create-immutable `source: 'recorded' | 'conducted'`; `PATCH` edits
  `title`/`seats`/`electionDate`/`meetingId`/`visibility`/`calendarEntryId` only (`calendarEntryId`,
  #739, is accepted on the create too, with the meetings route's rules, and returned only on the
  board read) — `status`, `source`, and
  certification provenance are transition-only and rejected on key presence by
  `normalizeElectionInput`, and every conducted-election field is frozen after first open.
  `open` accepts only a public- or homeowner-visible conducted draft with at least one
  non-withdrawn candidate
  and one active property while both official mode and the live-voting flag are true; in one D1
  batch it freezes every active property and weight in `election_eligibility` and moves the
  election to `open`. A recorded `close` retains its existing `draft -> closed` transition; a
  conducted close accepts only `open`, atomically moves to `closed`, and derives every candidate's
  final `votes = SUM(ballot_choices.weight)`, using a real zero when no choice row exists. No
  conducted tally is populated or exposed while open, and a closed conducted election cannot
  reopen. `setTallies` and `setBallots` each fully replace their election's candidate-tally set or
  per-lot ballot set in one `db.batch()` (a candidate omitted from `setTallies` has its tally
  restored to `NULL`), and both return `409` for a `certified`/`void` election and for every
  non-`recorded` election. Each replacement reserves the election inside that same D1 batch, so a
  competing certification or void that wins first leaves the existing tallies/ballots intact and
  makes the replacement return `409`. `setBallots` is a full replace at the contract level but is
  **set-convergent, not delete-and-reinsert** (#302 slice 1): a lot omitted from `entries` is
  deleted, and every submitted lot is `INSERT ... ON CONFLICT (election_id, property_id) DO UPDATE`
  against `ballots_election_property_unq`, so a lot that stays on the register keeps its `id` and
  `recorded_at` — the `DO UPDATE` writes only `weight`/`proxy_id`/`cast_by_person_id`. This matters
  because `review_flags.impacted_ballot_id` is `ON DELETE SET NULL` (a re-inserted row would strip
  the reference from every open flag on the election) and because
  `roster/transfer-effects.ts`'s retrospective discovery keys backdated-transfer detection off a
  ballot's real `recorded_at` (re-stamping every row on one amendment would falsely flag the whole
  election). A newly-entered lot's `recorded_at` is the amendment instant, which is the honest
  "entered on" answer for it. The submitted Lot set is bound as one JSON array for both the
  weight lookup and omitted-ballot deletion (`json_each`), keeping their parameter counts
  independent of register size; an empty set still clears the register under the same reservation
  (#370). `setBallots` stamps `weight` from
  `lots.vote_weight` unless explicitly supplied, and each entry's `proxyId` goes through the
  same `proxyUseError` guard described in the meetings bullet above, scoped to `{ electionId,
meetingId: election.meetingId, associationDay: election.electionDate }` so a proxy signed for the
  election's own meeting also covers it while grantor authority is evaluated on the election day.
  `certify` (reworked by phase 3b, #218, per #203) takes per-winner
  `{candidateId, personId?, qualifyingLotId, startDay, scheduledEndDay, office?}` and, in one
  reserved `db.batch()`, creates PARTY-ROSTER facts: a `board_terms` row per winner
  carrying `election_id`, validated in conditional SQL against the winner's qualifying basis
  (`qualifiesGuard` — the person currently owns or represents the lot) and both non-overlap
  directions, plus an optional `board_office_assignments` row; `candidates.won` is set and the
  election moves to `certified`. It writes NO legacy `board_people`/`board_terms` rows, backfills
  no `candidates.person_id`, and creates NO Access Grant — Board Access is never implicit.
  A winner qualifying nowhere is a hard `409` naming them (the escape is recording the Ownership
  or Representation first), and per-winner `assertInBatch` guards make the whole certification
  roll back rather than commit with a term or an explicitly requested office missing.
  `uncertify` VOIDS the terms it created rather than deleting them — the round-trip leaves
  visible voided facts — voids their office assignments, ends any Board grants they qualified
  (`recorded_in_error`), clears `won`, and returns the election to `closed`; an election
  certified under the retired legacy model simply has nothing to void. `DELETE` removes only a
  `draft` election; a `certified` election cannot be voided directly (`void` returns `409` —
  uncertify first). `/api/admin/candidates`
  supports `POST`/`PATCH`/`DELETE`, `requireBoard`-gated; `sequence` is server-assigned, candidates
  can be added or deleted only while the election is a draft, and conducted candidates become
  immutable after open except that a not-yet-withdrawn candidate may be withdrawn once while open.
  An optional `personId` links a candidate to a party-roster Person — repointed from the retired
  `board_people`/`board_person_id` identity by #248 — and is pre-checked against `people` (rejecting
  an unknown id or one whose Party is consolidated with a readable `400`) before it can reach the
  FK, the same avoid-a-raw-D1-error pattern `setBallots`'s `castByPersonId` check uses.
  The homeowner cast path is `POST /api/vote`, reached only through the feature-gated `/vote` page
  for verified callers. The page renders selection-free receipts, whose contents
  [`voting-and-ballots.md`](./voting-and-ballots.md#the-homeowner-surface) lists. Its labeled
  review modal summarizes the pending selection and provenance, moves
  and traps focus, supports Escape/cancel with focus restoration, and disables every background
  voting control. The admin Elections panel separates draft/open Active records from
  closed/certified/void History, exposes conducted Open/Close and count/weight turnout monitoring,
  and never exposes a live conducted tally or editable conducted ballot/choice rows.
- Board-only complete proxies record (including paper proxies entered by the board and online
  grants created by homeowners — one Person authorising one named holder to act for one lot at
  exactly one meeting or election; see
  [ADR 0018](../adr/0018-proxies-record-via-proxy-consolidation.md)): `/api/admin/proxies`
  supports `GET`/`POST`/`PATCH`/`DELETE`, all `requireBoard`-gated. `GET` returns every proxy with
  its property address and grantor/holder names resolved — the same full-detail-on-list shape as
  `/api/admin/resolutions` and `/api/admin/elections`; the member sibling described below is
  lot-scoped rather than a complete register. `POST` returns `201 { id }` with a readable `404` for
  each of the five FKs it
  can write (`propertyId`, `grantorPersonId`, `holderPersonId`, `meetingId`, `electionId`), `400` if
  the grantor has NEVER held Lot Authority over the given property — deliberately the weaker of the
  two questions `roster/authority.ts` answers, since a proxy signed before a sale is a real record
  the board must be able to enter; `proxyUseError` decides whether that proxy was effective on its
  occasion day (ADR 0018's entry/use split, preserved by #248 part 2 rather than tightened) —
  `400` if grantor and holder resolve to the same person,
  `409` if `meetingId` resolves to a board-body meeting ("Proxies apply to member meetings —
  this is a board meeting" — proxies are cited only by member attendance/votes/ballots, so a
  board-meeting proxy could never be used; election occasions are unaffected), and `409` on a
  duplicate occasion (`proxies_property_meeting_unq`/`proxies_property_election_unq`, "This lot
  already has a proxy for this occasion"). `PATCH`
  allow-lists `holderName`/`holderPersonId`/`grantorPersonId` — `propertyId`, `meetingId`, and
  `electionId` are rejected on key presence by `normalizeProxyInput`, since moving a proxy to
  another lot or occasion is a different proxy, not an edit — and re-checks grantor-≠-holder against
  the effective stored-plus-payload values. `DELETE` returns `409` naming which of `attendance`,
  `votes`, or `ballots` still cites the proxy ("Proxy is in use (…) — remove those records first"),
  else deletes; deletion is the entire revocation model, there is no `revoked_at`.
- Official-mode homeowner proxies: `/api/member/proxies` supports `GET`/`POST`/`DELETE`, and
  `/api/member/owner-lookup` supports `POST`. Every handler calls `requireMemberApi`, while
  middleware independently gates `/api/member/*`: `officialMode` off returns `404`, then anonymous
  is `401` and callers below `homeowner` are `403`; board callers pass the rank check. `GET` returns
  only proxies granted for the caller's verified lots plus proxies naming a Person with authority
  over one of those lots as holder. Own-lot rows retain occasion title/date even above the caller's
  tier; held rows for another lot redact those fields above tier. `POST` requires one
  caller-controlled lot, a Person currently holding Lot Authority there as grantor, a different
  Person holding authority somewhere as holder, and exactly one
  visible upcoming member meeting or non-terminal election. Both the picker read and write path
  expose only minimal scheduled-occasion metadata at the occasion's visibility tier even while its
  record remains draft; dates use the `America/New_York` association day. `DELETE` is limited to
  the caller's lots and refuses both past occasions and proxies already cited by attendance, votes,
  or ballots. The address lookup resolves one typed active-property address to the names and opaque
  IDs of the Persons who may act for it (never contact data) — repointed from the lot's active
  `owners` rows by #248 part 2, which also makes an Organization's Representative nameable where
  the legacy shape could only offer the entity; the route keeps its `owner-lookup` path, since #248
  changed what it reads rather than where it lives. Verified homeowners can repeat such lookups, an
  accepted disclosure documented with the lot-control/self-asserted-owner trust model in
  [ADR 0019](../adr/0019-homeowner-writes-official-mode-gate.md).
- Board data entry for Lot Records, gated on both `officialMode` and the default-off
  `lotRecordsEnabled` (ADR 0024, #291 slice 2, with the admin `LotViolationsManager` panel added in
  slice 3, and the homeowner-facing `/lot-records` page — a server-rendered page, not an API route —
  added in slice 4): `/api/admin/lot-violations` supports `GET`/`POST`. Gate order is board-first,
  matching the
  `/api/admin/*` middleware backstop's own order rather than the flags-then-auth order used
  elsewhere: `requireBoard` (write freeze `503` on mutating verbs, then unauthenticated `401`, then
  non-board `403`), THEN both flags together (`404`, masking existence uniformly since the
  namespace already answers `401` for anonymous regardless), then — on `POST` — `readJson` (`400`
  on malformed body), then action dispatch. `GET` with no query returns every violation for every
  lot in every status including `voided`, with the board-only `internal_note`
  (`fetchAdminLotViolations`); `?lotId=<id>` narrows to one lot; `?events=<recordId>` returns that
  record's `lot_record_events` log oldest-first (`fetchAdminLotRecordEvents`), and `?events=` with
  no value is `400` (presence, not truthiness, is checked — an empty value must not silently fall
  through to the full violation list). `POST` is an action bus: `create`, `cure`, `close`, `reopen`,
  `void`, `edit`. `create` requires `lotId`, a `category` from `LOT_VIOLATION_CATEGORIES`, an ISO
  `effectiveDay`, and a non-blank `summary`; `internalNote` and a `reason` (from
  `LOT_RECORD_REASON_CODES`) are optional; an unknown `lotId` or a flags race is a `409` from the
  `INSERT ... WHERE EXISTS (...) AND` the gate SQL, not a raw FK error. `cure` (`open` → `cured`),
  `close` (`open`/`cured` → `closed`), `reopen` (`cured`/`closed` → `open`), and `void`
  (`open`/`cured`/`closed` → `voided`, terminal — no transition and no `edit` ever applies to a
  voided record) are the only ways `status` moves; each is a `409` naming the record as not found,
  not in a state the action applies to, or gate-disabled, all indistinguishable on purpose. `void`
  requires a `reason`; the other three actions accept one optionally. `edit` corrects only
  `category`/`effectiveDay`/`summary`/`internalNote` on a non-voided record — never `status` — and
  is `400 "No fields to update"` if none of those keys are present; a non-string `internalNote` is
  `400` rather than a silent clear (`stringField` would otherwise read it as `''` and blank the
  board's note). Every mutation re-checks both flags inside its own SQL and, in the same D1 batch,
  appends a `lot_record_events` row gated on `changes() = 1` from the statement before it — a
  refused mutation logs nothing — and a logged-but-not-applied state is structurally impossible
  because every mutation here keys on the primary key, so it changes exactly one row or none;
  `500` names the rare case where the mutation applied but its event insert did not. See
  [`data-model.md`](./data-model.md) for the tables and
  [`module-map.md`](./module-map.md) for `lot-records/gate.ts` and `reads.ts`.
- Board write path for the dues ledger (ADR 0025, #295 slice 2, v1.2.11 — slice 1 shipped the table
  and the reads in v1.2.10): `/api/admin/dues-ledger` supports `GET`/`POST`. Gate order matches
  `/api/admin/lot-violations`: `requireBoard` (write freeze `503` on mutating verbs, then `401`,
  then `403`), THEN both flags together (`404`), then — on `POST` — `readJson` (`400` on malformed
  body), then action dispatch. `GET` with no query is the board's unscoped read of the whole ledger
  (`fetchAdminLotDuesLedger`, every column including `reference` and provider-sourced rows);
  `?lotId=<id>` narrows to one lot; `?events=<entryId>` returns that entry's `lot_record_events` log
  (`fetchAdminLotRecordEvents`, the same reader `/api/admin/lot-violations` uses), and `?events=`
  with no value is `400` (presence, not truthiness). `POST` is an action bus: `postCharge`,
  `postPayment`, `postAdjustment`, `reverse`, `postBulkAssessment`. The ledger is append-only — there
  is no `edit` and no `delete` here, ever; a mistake is corrected by `reverse`, a real-world credit
  or debit by `postAdjustment`.

  Money rules apply to every action that takes `amountCents`: it must be present (blank is `400`,
  never defaulted — the same `Number(x) || default` trap the numeric-coercion rule bans elsewhere),
  a whole number, and non-zero, else `400`; and its magnitude is capped at `MAX_ENTRY_CENTS`
  (100,000,000, i.e. $1,000,000) because `Number.isInteger(1e21)` is true and a value that size would
  land in the INTEGER column as a SQLite REAL — a typo/type limit, not a policy one.
  `MAX_ENTRY_CENTS` lives in `src/lib/money.ts` (slice 3, #295) rather than in this route, so the
  board's `DuesLedgerManager` form and the route agree on one number. `postCharge` and
  `postBulkAssessment` require a positive amount and a `category` from `DUES_CHARGE_CATEGORIES`.
  `postPayment` requires a positive amount and a `method` from `DUES_PAYMENT_METHODS`, refuses
  `method: 'online'` (`400` — that row is written only by the payment provider's own event, not by
  hand), and stores the amount negated so the ledger balance stays a plain sum. `postAdjustment`
  takes the board's sign as given, since a waiver credits and a correction may debit. `reverse` takes
  no `amountCents` at all: its amount is derived in SQL as `-original.amount_cents`, which is why it
  is deliberately NOT subject to `MAX_ENTRY_CENTS` — a reversal must match its original exactly, and
  a provider-sourced entry may exceed the board's typo cap. `reverse` also refuses (`409`, all
  indistinguishable on purpose with "not found" and "flags disabled") a target that does not exist,
  is itself a `kind = 'reversal'`, or has `source = 'provider'` — a provider-sourced payment is
  undone only through its own `funds_withdrawn` event, which needs the one `reverses_entry_id` slot
  the UNIQUE index allows.

  Every mutation carries a required `operationKey` (`400` if missing, and `400` if it starts with
  `provider:`, the namespace the payments application path keys its entries in) and is unique per
  lot (`(operation_key, lot_id)`). A UNIQUE violation is resolved by which index it hit, since the
  two mean different things: a hit on `reverses_entry_id` is `409` "already reversed"; a hit on
  `operation_key` re-queries the row already
  posted under that key/lot and returns `409` "already posted" only when its `kind` and
  `amount_cents` match what this request intended — otherwise `409` says the key was reused for a
  different entry, so a stale-tab resubmission is never told its (unposted) money was recorded. A
  constraint violation matching neither is re-thrown, not guessed at. `postCharge`,
  `postPayment`, `postAdjustment`, and `reverse` each run their `INSERT … SELECT` (existence and both
  flags re-checked in the `WHERE`) and their `lot_record_events` append as one D1 batch, gated on
  `changes() = 1` exactly as `/api/admin/lot-violations` does, answering `409` "Lot not found, or lot
  records are not enabled" when the insert applies to zero rows.

  `postBulkAssessment` posts one `charge` to every `lots.retired_at IS NULL` lot in a single
  `INSERT … SELECT … ON CONFLICT (operation_key, lot_id) DO NOTHING` under ONE shared operation key,
  so a re-post reaches only a lot created since the first run and silently skips the rest rather than
  raising — raising would refuse the whole statement and leave that new lot without the assessment,
  reported as "already posted". It appends one `lot_record_events` row per newly-inserted entry in
  the same batch (matched by the shared key and `NOT EXISTS` an event yet, since the single-entry
  `changes() = 1` guard does not generalize to N rows), and generates row ids in SQL
  (`lower(hex(randomblob(16)))`) rather than `crypto.randomUUID()`, since ids assigned per-row in a
  set-based insert have to come from SQL to keep this one statement. `0` rows inserted is `409`
  ("already on every active lot, or there are no active lots, or lot records are not enabled"); a
  logged-count mismatch is the same `500` as the single-entry actions. See
  [`data-model.md`](./data-model.md) for `dues_ledger_entries` and
  [`module-map.md`](./module-map.md) for `lot-records/reads.ts`.

- The board's online payments: `/api/admin/payments` (ADR 0025, #545, #546; see
  `src/server/payments/board.ts`, `apply.ts` and `export.ts`) supports `GET`/`POST`. Gate order is
  `requireBoard` (write freeze `503` on `POST`, `401`, `403`), then a configured payment provider
  (`paymentProviderFor`, `404` without one). It does **not** require the Lot Records flags, since
  ingestion never reads a flag and the board must see payments that keep arriving while Lot
  Records is off; only `applyUnmatched` re-checks them, inside its INSERT. `GET` answers
  `{ payments, exceptions }`: payments newest first, narrowed by `?lotId=` and `?status=` (`400`
  on a status outside `PAYMENT_STATUSES`), each with its count of open exceptions, and every open
  exception oldest first, an unmatched one carrying the fact that opened it and whether it can be
  applied. `?id=<paymentId>` is one payment's detail: every stored provider fact in insertion
  order, the ledger entries naming it, and every exception with its resolution (`404` unknown,
  `400` on an empty id — presence, not truthiness). `POST` reads the body through `readJson`
  (`400`) and is an action bus:
  - `resync` `{ paymentId }` pulls the payment through `retrievePayment` and `applyPaymentEvent`,
    in any status and with no rate limit, answering `200 { recorded }` (the facts new to the
    site). Unknown is `404`; a payment with no provider reference, or taken through another
    provider, is `409`; a provider failure is `502`, logged with the payment id and the error's
    name only. It creates no row of its own, so it takes no operation key.
  - `resolveException` `{ exceptionId, resolution, note?, operationKey }` appends a resolution:
    `resolution` from `BOARD_PAYMENT_RESOLUTIONS` (`reviewed_no_action`, `corrected_by_entry`,
    `other`), a trimmed `note` of at most `MAX_RESOLUTION_NOTE_LENGTH` (2000) characters, required
    for `other` (`400` otherwise). `201 { id }`; `404` unknown exception.
  - `applyUnmatched` `{ exceptionId, lotId, operationKey }` applies a payment taken outside the
    site to a Lot. Only an open `unmatched_payment` exception whose fact is a settled USD
    `payment_succeeded` with a provider reference qualifies (`UNMATCHED_SALE_SQL`, `409`
    otherwise). It is three writes, not one batch, because the second is the application path's
    own batch: a `board_applied` payment for the Lot (its INSERT re-checks the flags, the Lot, and
    that the exception is still open and applicable — `409` "Lot not found, or lot records are not
    enabled"); the stored fact replayed through `applyPaymentEvent` as a `via = 'board'` fact
    under the stable id `board:<payment_events.id>`, so it credits once under the new payment's
    credit key and a look-alike board-entered payment still opens `possible_duplicate`; then the
    exception resolved `applied_to_lot` naming the acting account. An apply interrupted after the
    first write is finished by applying again to the same Lot, which resumes the `board_applied`
    payment already holding the reference there; a reference held by any other payment is `409`.
    `201 { paymentId }`.
  - `export` `{ from, to }` is the treasurer's CSV for bank reconciliation (#546): every
    `dues_ledger_entries` row with `source = 'provider'` whose `effective_day` falls from `from`
    through `to`, both ends included (board-recorded entries are left out). Both are `YYYY-MM-DD`
    Association Days checked by `isoDateOrError` (`400` when missing or not a real calendar day),
    then `400` "to must not be before from". `200` `text/csv; charset=utf-8` with
    `cache-control: no-store`: the header row
    `Effective day,Lot,Kind,Amount,Provider reference,Payment Reference,Entry id`, then one
    CRLF-terminated row per entry ordered by effective day; an empty range answers the header
    alone. `Payment Reference` is the linked payment's (#562), empty for an entry with no payment. `Amount` keeps the ledger's sign (a payment is negative) as `-?digits.dd`
    built from the integer cents; every text cell gets a `'` prefix when it starts with `=`, `+`,
    `-`, `@`, a tab or a carriage return, so a spreadsheet reads it as text, and is then RFC 4180
    quoted. It writes nothing, so it takes no operation key; as a `POST` it is still held by the
    write freeze.

  Each board write's `operationKey` must be a lower-case UUID (`400` otherwise) and **becomes the
  id of the row it creates** (the resolution, or the `board_applied` payment), so the `409`s say
  what happened: the same key retried is "already recorded", an exception someone else resolved
  first is "already been resolved", and a key already used for a different exception is refused as
  reused. Applying a completed apply again writes nothing.

- Board-only duplicate review: `GET /api/admin/duplicates` lazy-backfills document hashes from R2
  and returns exact or near groups, each member annotated with a `verifiedAt` timestamp; groups
  where every member is already kept-verified are hidden until a matching upload resets one.
  `POST /api/admin/duplicates` takes `{ action: 'resolve', keepIds, deleteIds }`, deletes each
  `deleteIds` document through `deleteDocuments` (D1 rows first, then R2), and marks the surviving
  `keepIds` as kept-verified in the same D1 batch; a cited document answers
  `409 { error: 'document-cited', citedBy, documentIds }` with nothing changed;
  `keepIds` must be non-empty and disjoint from `deleteIds`, while `deleteIds` may be empty for a
  keep-all/mark-reviewed resolution.
- Board handoff: `GET /api/admin/roles` lists accounts with live Access Grants, independently
  of `users.role`; `POST` accepts `{ action: 'promote', email }` or `{ action: 'demote', userId }`.
  Promotion validates a Person Link and current-or-scheduled Board Term before creating a
  `board` grant. Demotion ends live Board grants, preserving the last-Board-Access guard.
  Both use `roster/access.ts`'s atomic builders, shared with `/api/admin/access-grants`, and
  return readable `404`/`409` responses for missing or conflicting facts. Member access remains
  independently derived from Lot Authority; no stored-role mirror is written.
- ADR 0022 phase 2 roster preview, `requireBoard`-gated and read-only:
  `GET /api/admin/roster-preview` returns structural counts (IDs and non-personal fields only, not
  a roster browser) across five sections — Roster, Board, Access, Review, Compliance — including
  the two ADR 0022 integrity views. It is not a public or homeowner
  surface and does not affect authorization. Its phase-2 admin panel (`RosterPreview`) was retired
  by phase 3e in favor of the five writable panels below; this route and its structural-count shape
  are unchanged.
- ADR 0022 phase 3b roster, board-service, and access routes (#218; decided by #202/#203/#205 —
  read those resolution comments before touching any of this). Every mutation here is ONE D1 batch
  of conditional statements — domain writes first, then the immutable-ledger rows built by
  `src/server/roster/audit.ts`'s `AuditCorrelation` (one command = one correlation; root event
  seq 0 with a unique `operation_key`; consequences name the root as cause), every statement gated
  so a lost race leaves ZERO rows anywhere, with `meta.changes` on the primary deciding the `409`.
  Since the phase 3f flip these routes write the roster production actually runs on, and the
  authoritative backfill that seeded it is insert-once, so the clean-replace mode that once could
  have erased their rows is permanently retired. The surfaces, all `requireBoard`-gated unless
  noted:
  - `/api/admin/board-service` — `GET` (terms + offices + live-derived composition advisories:
    below-three/above-five, vacant offices, expiring and lapsed terms) and a `POST` action bus
    with NO `PATCH`: `createTerm`, `endTerm`, `cancelTerm`, `voidTerm` (the three disjoint ending
    kinds), `substituteQualifyingLot` (in-place, three typed subjects), `correctTerm`,
    `assignOffice`, `endOffice`, `voidOffice`. Interval non-overlap per Person AND per qualifying
    Lot is conditional SQL at the mutation boundary (`noOverlapGuard`), proven under interleaving;
    ending a term ends its current offices and its Board grants (the grant always at recorded-at).
  - `/api/admin/access-grants` — `grant`/`revoke` for both grant types. Board callers act on
    `board` grants (their own included); `system_admin` grants take a System Administrator. The
    last-System-Administrator invariant lives on exactly this route as a mutation-boundary guard
    (never in evaluation), re-checked inside the batch so concurrent revokes cannot empty the set,
    and a refused attempt is permanently recorded as a denied Access Event. Grants validate the
    account→Person-Link→term chain and are created only through this route's explicit `grant`
    action or, as of phase 3e (#221), the board-handoff `/api/admin/roles` `promote` action under
    `derived` — both call the same `grantStatements` builder in `src/server/roster/access.ts` —
    never implicitly by anything else.
  - Roster: `GET /api/admin/roster` (full-detail Roster surface with the live Ownerless-Lot
    advisory; single-record reads never write the ledger) plus per-entity `POST` action buses —
    `/api/admin/roster-lots` (`GET`, `requireBoard`-gated, returns every Lot as `{id, address,
unit, status, voteWeight}` ordered by address — `status` rather than a derived "retired" flag,
    because the election/motion SQL still decides live Lots from `lots.status` and every
    writer keeps the two in step; this is the Lot list (`fetchLots`/`LotSummary` in
    `src/lib/admin.ts`/`src/lib/types.ts`) the Dues ledger, Elections, Lot violations, Meetings, Payments, and
    Proxies admin panels pick lots from, replacing the deleted `GET /api/admin/properties`, which
    also returned every legacy owner's name, phone, and
    email. `POST`: `create` — inserts a live Lot with vote weight defaulting to 1,
    `409` on a normalized-address collision; `update` — address/unit/vote weight only, both
    `status` and `notes` refused with `400` (retirement and legacy free text are out of scope
    here), `404` unknown, `409` retired, `409` on a stale `expected` snapshot (the values the
    editor loaded) or an address collision, and a no-op diff is a `204` with no ledger row; the
    `UPDATE`'s own `WHERE` re-checks retirement and the prior address/unit/weight, and
    `assertInBatch` on `changes() = 1` rolls the whole batch back rather than record an edit that
    did not happen — a weight change ledgers as `board_recorded` effective today, an address/unit
    -only change as `recorded_in_error` effective `not_applicable`, either way tagged
    `lot_address` sensitive whenever address or unit changed; `retire` — ends current Ownerships
    as caused Roster Changes, keeps `lots.status` consistent with retirement, refuses over a live
    qualifying term or an open frozen snapshot; `correctRetirement` restores the Lot but never the
    ownerships), `/api/admin/
roster-parties` (`createPerson`/`createOrganization` — party+subtype in one batch, org name
    collisions warn rather than merge; name corrections; `consolidate` with an explicit survivor,
    same-kind/one-hop/both-linked refusals; `correctConsolidation` clears the pointer),
    `/api/admin/roster-ownerships` (`create` — no anticipated start OR end; `end` — backdated
    end day allowed, with optional per-affected-term `substitutions` else terminate-by-default via
    `src/server/roster/board-consequences.ts`, then the phase 3d transfer-effects engine below;
    `void` — no vote reset, supersede-on-void of that Ownership's own open flags),
    `/api/admin/roster-representations`
    (`create` — scope XOR, scoped lots must be currently org-owned, end day MAY be future; `end`;
    `void`; `correctScope` — scope rows void, never delete; `end`/`void`/`correctScope` each also
    run the phase 3d transfer-effects engine, discovery-only), and `/api/admin/
roster-contact-methods` (`add`/`end`/`void`/`setPreferred`; values normalize on write and
    reach the ledger as sensitive-field CATEGORIES only; `add` answers `400` "Contact must be N
    characters or fewer" past the channel's `CONTACT_INPUT_LIMITS` cap, #483, from the same
    `normalizedContactValue` check the tenant request uses — the other actions take stored values
    and are never capped).
  - Lot `create` / `update` also accept optional `platLotNumber` (#413): trimmed text,
    1-6 digits starting nonzero with an optional letter suffix, normalized uppercase.
    Blank or null clears the number; omission preserves it on update. Malformed
    labels return `400`; duplicates (including retired Lots) and stale expected
    values return `409`. The roster read and export include this nullable field.
    Its audit uses the `lot_address` sensitive category. The existing internal ID
    remains the key used for every mutation and authorization check.
  - `POST /api/admin/roster-ownerships` also accepts `previewTransfer` and `transfer` (#411),
    after the same `requireBoard` and JSON-body guards. Both take `lotId`, non-empty unique
    `departingOwnershipIds` and `incomingPartyIds`, `effectiveDay`, optional evidence, and optional
    per-term `substitutions`. The date cannot be future or on/before a departing Ownership's known
    start day. Unknown Lots/Parties/departing rows return `404`; malformed input returns `400`;
    retired Lots, consolidated arrivals, overlaps, invalid substitute qualification, and stale
    state return `409`. `previewTransfer` returns `200` with a read-only consequence preview and
    token (`Cache-Control: no-store`). `transfer` additionally requires that token as
    `previewToken`; a missing or stale token returns `409`. In one D1 batch it rechecks current
    board authority, the write freeze, and the preview snapshot; ends only selected Ownerships;
    inserts arrivals; and applies service/voting consequences and one audit correlation. Failed
    assertions roll everything back with `409`; success returns `200` with new `ownershipIds`.
    Unselected co-owners remain unchanged. The Roster panel requires another review after changing
    any input or qualifying-Lot substitution. See
    [`roster-and-access.md`](./roster-and-access.md#reviewed-ownership-transfers).
  - `GET`+`POST /api/admin/tenancies` (#294 slice 2) — `requireBoard` first. `GET` lists every
    Tenancy with a status (`current`/`upcoming`/`ended`/`voided`) computed by the shared currency
    rule. `POST` is an action bus: `end` (ends today, or on the start day if not yet begun; reason
    `board_ended`; `409` if already ended, voided, or past its end day) and `void` (reason
    `recorded_in_error`; `409` if already voided); an unknown id is `404`. Optional `evidence` as on
    the other roster routes. Deliberately **not** gated on `officialMode`/`tenantAccessEnabled`:
    ending access must not wait on a gate. The write freeze covers it by default. Both actions write
    `tenancy_ended`/`tenancy_voided` roster-change events.
  - Slice 3 (requests and approval): `GET` now returns `{tenancies, requests, approvalOpen}` (the
    request queue with full tenant contact for the board, and whether approval is currently open).
    `POST` adds `approve` and `refuse` (`requestId`). `approve` is gated: `404` while `officialMode`
    or `tenantAccessEnabled` is off. It runs `approveTenancyRequest` (`roster/tenancy-approval.ts`),
    one batch that records the tenant Person and Contact Method when needed, then the Tenancy, then
    marks the request approved, each write re-checking open status, both gates, the board's own
    access, the basis Ownership, the requester's Lot Authority, the end-day bounds (13-month cap),
    consolidation and overlap; success is `201 {tenancyId, personId}`, a failed re-check is `409` naming which
    check (`APPROVAL_REFUSAL_MESSAGES`). `refuse` is **not** gated (`reason` required, `400`
    otherwise), re-checks board access in its own `UPDATE`, clears the request's name and contact
    (`CLEAR_REQUEST_CONTACT_SQL`), and answers `204`, `404` for an unknown request, `409` if it is no
    longer open.
  - Slice 4 (invitation): `approve` now also sends the tenant's invitation (`inviteTenant`,
    `roster/tenancy-invitation.ts`) and answers `201 {tenancyId, personId, invitation}` where
    `invitation` is `sent`, `send_failed`, `rate_limited` or `none`; a failed send never fails the
    approval. New `reinvite` action (`tenancyId`): gated like `approve` (`404` while a gate is off),
    `204` sent, `404` unknown, `409 {reason, message}` (`INVITE_REFUSAL_MESSAGES`), `429` past 3
    sends a day per Tenancy, `502` send failed. `GET` rows gain `claimed`.
  - `GET`+`POST /api/member/tenancies` (#294 slice 3) — the owner's half. `requireMemberApi` first
    (so the whole route is `404` while `officialMode` is off, ADR 0019), then the caller's Person is
    resolved; anything outside the caller's own Lots answers the same masked `404` as a missing row.
    `GET` returns the caller's Lots with their Tenancies, open requests with the tenant contact
    **masked** (`maskContact`), and recent refusals with the reason; it stays live with
    `tenantAccessEnabled` off so the page can offer withdraw and end. `POST` actions: `request` (new
    Tenancy: `lotId`, `tenantName`, `channel` `email`/`sms`, contact, `scheduledEndDay`; `400` for a
    bad field or an end day not after the start or beyond 13 months, and `400` "Contact must be N
    characters or fewer" past the channel's `CONTACT_INPUT_LIMITS` cap — 320 for `email`, 32 for
    `sms` — checked inside `normalizedContactValue` before the contact's shape) and `renew` (`tenancyId`, `scheduledEndDay`), both
    `404` unless `officialMode` AND `tenantAccessEnabled` are literal `true`, both answering
    `201 {id}` and re-checking the gates, Lot Authority and the basis Ownership inside the insert
    (race or duplicate open request: `409`). A Lot holds at most 10 open requests for a new tenant
    (`kind = 'new'`; renewals do not count): `request` checks it after the Lot Authority scope check,
    so it never answers for a Lot outside the caller's scope, with `409` "This Lot already has 10
    open requests for a new tenant; withdraw one first", and re-checks it inside the insert, where a
    racing request answers the generic `409` "This Lot can no longer take a request". `withdraw`
    (`requestId`, clears name and contact, `204`) and `end` (`tenancyId`, reason `owner_ended`, `204`;
    `409` "Tenancy already ended or voided", then `409` "Tenancy has already reached its end day"
    for an unended Tenancy whose scheduled end day is today or earlier, the board route's wording;
    the `UPDATE` re-checks the state, so one the board ends or voids first answers the ended `409`)
    are not tied to the tenant-access gate. Every action re-checks the caller's Lot
    Authority in its own statement. Slice 4 adds `reinvite` (`tenancyId`): gated on both gates,
    masked `404` out of the caller's scope, Lot Authority re-checked inside the invitation insert,
    same `204`/`409`/`429`/`502` answers as the board's.
  - `POST /api/verify/tenant-claim` (#294 slice 4) — a tenant claims an invitation. Guard order:
    write freeze (`503`; **not** exempt) → `401` → both gates (`404`) → per-Account limit of 5
    attempts a day (`429`, KV) → body `{token}`. `claimTenantInvitation` (`roster/tenancy-claim.ts`)
    is one batch that consumes the invitation, re-checking it is live and its contact still on
    file, the Tenancy current or upcoming, and both gates, then writes `person_verifications`
    (`otp_email`/`otp_sms`, `automatic_contact_proof`), the `person_links` row and a
    `person_verified` Identity Event with reason `tenant_invitation`. `200 {ok:true}`; `400
invalid-invitation` for every unknown, expired, used, superseded or contact-gone token (no
    oracle); `409 {reason, message}` for `tenancy-ended`, `linked-elsewhere`, `person-linked`. An
    Account already linked to that tenant just consumes it.
  - `/api/admin/roster-ownerships` `end`/`void`/`transfer` and `/api/admin/roster-lots` retire also
    end the affected Tenancies in the same batch (`tenancyLossStatements`); the transfer preview
    lists them as `tenanciesEnding`.
  - `POST /api/admin/roster-export` — the bulk export, deliberately a mutating verb: it is the one
    read that is also a recorded act, writing an `access` ledger event (`roster_export`) BEFORE
    any data leaves and failing closed (500, no export) if the record cannot be written. Nothing
    is persisted server-side.
  - `GET`+`POST /api/admin/correction-requests` — the board review queue for member correction
    requests; `accept` applies the fact as an ordinary Roster Change citing the request id as
    opaque evidence (`evidence_request_id`); `decline` writes no ledger row. A contact request's
    stored value is checked again by `normalizedContactValue` before `accept` writes (#491): a
    value that fails answers `400`, writes nothing, and leaves the request open.
  - The three System-Administrator-only surfaces, gated by `requireApiCapability` on the four
    technical capabilities (#205/#217): `/api/admin/redactions` (`redactPersonName`/
    `redactContactMethod` under `redactionAuthorize` — value and marker nulled together, at least
    one `redaction_tasks` row always created so the integrity view holds; `recordCleanup` under
    `redactionCleanup`, operational only), `GET /api/admin/access-denials`
    (`accessDenialDetail`), and `GET /api/admin/audit-integrity` (`auditIntegrityViews`). These
    capabilities come only with a live `system_admin` grant; everyone else receives `403`. The
    three GET reads live in `src/server/admin/compliance.ts`, which `/admin/compliance` also calls
    through `readComplianceRecord`, checking each part's capability before that part's read and
    rendering the capability card unless all three were read (#747).
  - Member correction requests: `GET /api/member/roster-self` (own Person, Contact Methods,
    Ownerships, Representations, open requests — never the ledger, never another party's data)
    and `GET`/`POST`/`DELETE /api/member/correction-requests` (own name and own Contact Methods
    only; requests are operational rows whose free text NEVER enters the ledger; withdrawal and
    out-of-scope ids mask as `404`; a contact `POST`'s value passes `normalizedContactValue` for
    the method's channel, after that masked scope check, or answers `400` — #491). Both use
    `requireMemberApi` and then answer the deliberate
    no-Person-Link `403` pointing at verification when the account is unlinked.
- ADR 0022 phase 3c Person Verification / Person Link routes (#219; decided by #201, amended by
  #202). `/api/verify/{request,confirm}` use the Person flow in `src/server/roster/verification.ts`.
  `POST /api/verify/request` takes `{ address, name, channel, turnstileToken }`;
  after the write freeze, session, malformed-body, channel, and Turnstile gates — none of which
  touch the roster — EVERY remaining outcome (success, unknown address, unmatched or ambiguous
  name, an organization-owned lot, a shared/unattributable contact, both already-linked
  collisions, and every rate limit) converges on the same byte-identical
  `200 { ok: true, message: 'If the information matches our records, a code has been sent.' }`;
  there is no more `queued`/`rateLimited` distinction and no `429` on this route. The Turnstile gate
  itself fails closed rather than throwing: `verifyTurnstile` (`src/server/authz/turnstile.ts`)
  treats a siteverify network failure or a non-JSON response as an unverified token instead of
  letting the exception surface, and requires `data.success === true` rather than returning the
  field verbatim, so a Cloudflare-side outage or a malformed/non-boolean upstream response answers
  the route's ordinary bad-captcha `400` instead of a `500`. The convergence
  is timing-uniform as well as byte-uniform: the rate-limit check, the roster match, and the send are done inside a closure handed to `locals.cfContext.waitUntil(...)`
  rather than awaited, so the response is built and returned before any of that work runs and
  every path costs the same regardless of what it goes on to do — see
  `test/server/verify-request-timing.test.ts`, which proves this with a sender that never
  resolves. `locals.cfContext` is the `ExecutionContext` under `@astrojs/cloudflare` v14; Astro v6
  removed `locals.runtime.ctx` (its getter now throws), so reach for `cfContext`, not `runtime.ctx`,
  anywhere a route needs to defer work past the response. A handler invoked directly, as the
  Workers test pool does, has no `cfContext`, so the closure is awaited inline instead — existing
  tests still observe the effects synchronously. The matcher (`matchPersonForVerification`) resolves the claimed Lot, filters current Person
  owners (never Organizations — the join through `people` excludes them structurally), applies a
  two-tier name match (exact normalized full match; if zero, a first-and-last-token match; either
  tier requires exactly one candidate), then picks the matched Person's current contact on the
  chosen channel that is ALSO uniquely attributable roster-wide (`(channel, value_normalized)`
  resolves to exactly one Party), and sends exactly one code to that contact — never a fan-out. A
  Person already linked to a different account auto-creates a `verification_review_requests` row
  (`internal_reason='person_already_linked'`) and sends nothing; the caller's own account already
  being linked sends nothing and creates nothing. `POST /api/verify/confirm` collapses every
  internal failure (wrong code, expired, locked, or a batch race) into
  `{ ok: false, reason: 'mismatch' }` except `expired`/`locked`, which keep their own reason; on a
  success it writes, in one D1 batch, `person_verifications`
  (`method='otp_email'|'otp_sms'`), `person_links`, a root `identity`-family ledger event
  (`person_verified`, reason `automatic_contact_proof`). No legacy role or link mirrors are written.
  `POST /api/verify/review` is the one explicit applicant action that queues review (session-gated,
  no Turnstile — the one-open-request-per-account partial unique index is the flooding control),
  writing `verification_review_requests` and always answering the
  uniform `200 { ok: true, message: 'Your request was sent to the board.' }`.
  `POST /api/verify/unlink` is the applicant's always-available self-unlink — deliberately outside
  `/api/member/*` and `officialMode`, gated only by the write freeze and an authenticated session —
  ending the caller's own Person Link and every Access Grant it currently supports in one batch,
  refusing (`409`) to strip the last System Administrator and permanently recording that refusal
  as a denied Access Event. The board's corresponding surfaces are flat and `requireBoard`-gated:
  `/api/admin/person-links` (`GET` the full link register with
  verification provenance; `POST` `manualVerify { accountId, personId, reason:
'manual_board_decision'|'migration_reverification', evidence }` links an EXISTING Person — never
  creates one — with readable `404`/`409` pre-checks for an unknown/organization/consolidated
  Person or either side already linked, and `unlink { linkId, endReason }` for every admin-facing
  end reason except `self_unlink`, sharing the same grant-ending batch and
  last-System-Administrator guard as `/api/verify/unlink`; #212 deleted the standalone
  `/api/admin/members` revoke surface, so `unlink` is now the only board-initiated way to end a
  homeowner's access, and a Board Access holder may unlink an account holding only Board grants,
  their own included) and `/api/admin/verification-requests` (`GET` the
  open review queue; `POST` `accept { id, personId, reason? }` is a `manualVerify` whose evidence
  cites the request's own id, resolving the row `accepted` in the same batch; `decline { id }`
  marks the row `declined` and writes a durable `identity` ledger event — denial IS ledgered here,
  unlike a correction-request decline). Rate limiting (KV, `src/server/verification/rate-limit.ts`)
  keeps Turnstile, the per-account 120s cooldown, and the per-account daily cap (5), keeps the
  per-Lot daily cap (5, both modes), adds a per-Person daily cap (5, `derived` only — a Person who
  owns several Lots must not be re-sendable once per Lot), and adds a distinct-claimed-names-
  per-Lot-per-account cap (3/24h, both modes) — the roster-walking control, capping how many
  different names one account can try against one Lot regardless of whether any of them matched.
- ADR 0022 phase 3d transfer effects and the review-flag queue (#220; decided by #204).
  `src/server/roster/transfer-effects.ts` is the mutation-boundary engine wired into
  `/api/admin/roster-ownerships` `end` and `transfer` (resets every open member-motion vote
  for the departing Lot, then runs retrospective discovery and the forward pass) and `void` (no vote reset — a void
  is not a transfer — plus supersede-on-void of that Ownership's own open flags) and into
  `/api/admin/roster-representations` `end`/`void`/`correctScope` (discovery and the forward pass
  only; a Representation change never resets a vote). Per #204, a transfer changes who may act for
  a Lot, never whether the Lot counts: no eligibility snapshot, weight, turnout row, or quorum
  denominator is touched. The ONE stored action it reverses is an open member-motion vote for the
  transferred Lot — `member_votes` deleted and the motion's `voting_revision` advanced under the
  same compare-and-swap `setMemberVotes` and live casting already require, closed motions
  untouched. Everything else is surfaced, never rewritten, as a `review_flags` row: retrospective
  discovery walks the `[effectiveDay, recordedAt]` window (occasion-day rule for member
  attendance/votes, recorded-instant rule for ballots and granted proxies) and flags
  `intervening_action_backdated`, plus an account-keyed pass over `roster_change`/`identity`
  ledger events for any Board Term the command affected; a forward pass over still-upcoming
  occasions flags a pending held proxy `authority_lost_pending_occasion` and a not-yet-concluded
  conducted ballot `ballot_final_after_transfer` (conducted only — a recorded election's ballots
  stay replaceable via `setBallots`). One flag per record: the forward pass is enumerated first and
  wins any record both passes would reach. A void supersedes its own open flags
  (`resolution_code = 'superseded'`) rather than deleting them; nothing stored is ever reversed.
  Flag INSERTs FK-reference the `review_flag_opened` audit event that opens them, so
  `effects.flagStatements` runs after `correlation.statements` in every caller's batch — the one
  documented exception to `audit.ts`'s domain-writes-first ordering. BALLOT SECRECY: this module
  never reads, joins, names, or counts `ballot_choices` or a candidate selection — a
  `ballot_final_after_transfer` flag reaches only the identity-linked turnout `ballots` row and the
  election occasion. The board's read/resolve surface is `GET`+`POST /api/admin/review-flags`,
  `requireBoard`-gated: `GET` returns the full-detail register (every flag, open first, with its
  typed impacted reference and source-event summary — the same full-detail-on-list shape as the
  other phase-3b/3c registers, read by `listReviewFlags` in `src/server/admin/review-flags.ts`,
  which `/admin/review` also renders, #747); `POST { action: 'resolve', id, resolutionCode }` accepts
  `remediated`/`confirmed_valid`/`no_effect` (`400` for `superseded`, reserved for the automatic
  void/correction path above; `409` on an already-resolved flag) and, in one batch, flips the flag
  and writes an account-attributed `review_flag_resolved` root event. `src/lib/roster-admin.ts`'s
  `fetchReviewFlags`/`resolveReviewFlag` and the phase-3e (#221) **Review** panel (`ReviewPanel`)
  are its client helper and admin panel: `ReviewPanel` lists every flag with its typed `impacted`
  reference (rendering `null` rather than hiding the row), offers only the three manual resolution
  codes, and never offers `superseded`.
- Board-only document assistant: `POST /api/admin/assistant` (SSE) takes `{ question, history? }`
  and streams a Claude-generated, cited answer over the document library, retrieved via Cloudflare
  AI Search; document excerpts and chat history are pseudonymized (known resident PII replaced with
  consistent surrogates) before they reach Anthropic, document titles are pseudonymized before being
  sent, orphan/empty retrieval chunks are dropped before generation, and citations reference
  retrieved chunks back to real documents server-side. See SECURITY.md for the
  pseudonymization guarantees and limits. Retrieval is not tier-aware, which is why this endpoint
  stays board-only — see SECURITY.md and [`data-model.md`](./data-model.md) for the two-representation R2 layout
  retrieval runs over. `POST /api/admin/documents` generates the document's `rag/<uuid>.md` twin on
  upload via Workers AI `toMarkdown` and records `documents.rag_status` (`ok`/`unsupported`); a new
  upload is searchable at the next AI Search sync, and files that cannot be converted (scans, old
  `.doc`) are flagged "Not searchable" in the admin Documents panel via a board-only
  `GET /api/admin/documents`. Scanned uploads that `toMarkdown` cannot convert are flagged
  `rag_status = 'unsupported'` and can be made searchable later by the operator-run
  `scripts/ocr-scanned.ts` (rasterize + Workers AI vision; see [ADR 0010](../adr/0010-ocr-scanned-documents-operator-job.md)).
- Board-only governing-documents reports: `POST /api/admin/reports` (SSE) takes `{ template }` XOR
  `{ topic }` (topic capped at `INPUT_LIMITS.reportTopic`; 400 on malformed/both/neither/
  unknown-template/over-length, 422 when retrieval yields no usable excerpts before any report
  generation call, 500 when the Anthropic key is missing, 503 when AI Search is unavailable). One
  of six curated templates (rentals, fences/improvements, assessments,
  enforcement, meetings/voting, maintenance) supplies fixed retrieval sub-queries; a freeform topic
  is instead expanded into 3-6 sub-queries by a small Claude Haiku structured-output call. Chunks from every
  sub-query are retrieved, pooled, deduped, and capped at 30, then streamed through one Claude Opus
  generation into a five-section markdown report (Summary / What the documents say / Where it
  lives / Ambiguities and conflicts / Gaps) with `[Source N]` citations, built via the same
  excerpt-context and pseudonymization pipeline as the chat assistant (see `src/server/ai/`
  below). The stream emits a `sources` frame, `token` frames, then `done { id }`; a completed
  report is inserted into the `reports` table before `done` is emitted, so a failed or
  client-disconnected generation leaves no row. `GET /api/admin/reports` lists saved report
  metadata newest-first in an `{ items, nextCursor }` envelope (`limit` defaults to 20 and is capped
  at 100; pass the opaque `cursor` to continue; `listReports` in `src/server/admin/reports.ts`,
  which `/admin/reports` also calls for its first page, #747), or returns one full report (`?id=`) including
  `contentMd` and sources;
  `DELETE /api/admin/reports` (body `{ id }`) removes a saved report. All three verbs are
  `requireBoard`-gated, fail-closed. Saved de-anonymized text and source metadata are purged after 90
  days and atomically with any roster name/contact redaction; the row's ID, template, creator, and
  timestamp remain. See SECURITY.md for the privacy model shared with the chat assistant.
- Homeowner verification: `/api/verify/{request,confirm,review,unlink}` (and `tenant-claim`, above) — see the ADR 0022 phase
  3c entry above for the full contract.
- First-System-Administrator bootstrap: `POST /api/bootstrap/board` (rewritten by #219; see
  `src/server/roster/bootstrap.ts`), permanently fail-closed and checked in this order: the
  `system_admin_bootstrap` singleton is unconsumed (`410` once used — this, not "does a board
  account exist," is the primary guard, since an account can also be promoted board by other
  means), a timing-safe `x-bootstrap-secret` match against `env.BOOTSTRAP_SECRET` (missing binding
  = closed, `403`), an authenticated session (`401`, resolved directly from Better Auth), then
  a body `{ personId }` naming an already-recorded roster Person
  (readable `404`/`409` for unknown/organization/consolidated or either side already linked). One
  atomic batch then creates `person_verifications` (`method='bootstrap'`,
  `reason='bootstrap_first_administrator'`), `person_links`, a `system_admin` row in
  `access_grants` (`grant_reason='bootstrap'`), the `system_admin_bootstrap` singleton row itself,
  a root `identity` ledger event plus its caused `access` event. The old credential-based signup and
  board-count guard are retired — `src/server/auth/seed-board.ts` and `scripts/seed-board.ts` are
  deleted. The route stays at its unchanged path and remains one of the write freeze's three
  permanent exemptions; it never calls `writeFreezeError`.
- Start an online dues payment: `POST /api/member/payments` (ADR 0025, #542; see
  `src/server/payments/checkout.ts`). Its guard is `requirePaymentStartApi`, in the live-voting
  order: `officialMode`, `lotRecordsEnabled`, `onlinePaymentsEnabled` and a configured provider
  (`404`), the write freeze (`503`), exact `Origin` (`403`), the JSON media type (`415`), the
  session (`401`) and `member` (`403`). The body is `{ lotId, amountCents }`, integer cents within
  `MIN_PAYMENT_CENTS`–`MAX_PAYMENT_CENTS` (`400` otherwise). A Lot the caller does not hold is the
  masked `404`. It opens the provider's checkout, then records the payment in one insert that
  re-checks the flags and Lot Authority: a lost race is `409`, or `404` if the Lot was lost, with
  nothing written. A provider failure is `502`, with nothing written. It answers `201 { url }` and
  the browser navigates there; the return and cancel URLs come from `BETTER_AUTH_URL`. Middleware's
  member backstop hides every `/api/member/payments` path while `officialMode` or
  `lotRecordsEnabled` is off, and a `POST` to the collection while `onlinePaymentsEnabled` is off.
- Check an online payment with the provider: `POST /api/member/payments/refresh` (ADR 0025, #544;
  see `src/server/payments/refresh.ts`), called by the return page's `PaymentStatus` island. Its
  guard is `requirePaymentRefreshApi`, `requirePaymentStartApi`'s order with a narrower first step:
  `officialMode`, `lotRecordsEnabled` and a configured provider (`paymentsReadable`, `404`), but
  **not** `onlinePaymentsEnabled`, so a payment already in flight stays chaseable after payments
  are switched off; then the write freeze (`503`), exact `Origin` (`403`), the JSON media type
  (`415`), the session (`401`) and `member` (`403`). The body is `{ paymentId }` (`400` on a
  malformed body or a missing id). A payment the caller may not read — another Lot's, one from
  before their own period of Lot Authority, or none — is the masked `404`, decided by the same
  `fetchMemberPayment` read the return page uses. Only a payment still `created` or `pending` is
  pulled, and at most once a minute per payment: `claimPaymentPull` stamps the payment in one
  guarded `UPDATE`, so racing requests ask the provider once. The pulled facts go through
  `applyPaymentEvent`. It answers `200 { status, ledgerState, pulled }`; inside the one-minute
  window, or for a payment no longer in flight, that is the stored status with `pulled: false`. A
  provider failure is `502` with a retry-in-a-minute message, and the claim still holds, so a
  failing provider is not asked again for a minute either.
- Payment provider webhook: `POST /api/webhooks/payments` (ADR 0025, #541; see
  `src/server/payments/webhook.ts`). Outside both session namespaces: the caller is the provider,
  authenticated only by the signature its adapter verifies, so middleware applies the write freeze
  and nothing else. In order: no provider configured (`paymentProviderFor`) is `404`; the write
  freeze is `503`, with no exemption; the body is read as **raw text**, the one route that does not
  use `readJson`, and the adapter verifies it before anything parses it, `400` with nothing stored
  when unverified. Each normalized fact is then applied through `applyPaymentEvent` in its own
  batch, in order; `200` when every one was applied, a duplicate or unmatched, and when the event
  type maps to no fact; `500` on any failure, so the provider redelivers and the earlier facts
  re-apply as duplicates. It reads no site flag. A delivery the provider never makes is recovered
  by the daily reconciliation job (`src/server/payments/reconcile.ts`, #543) through the same
  application path. Only `POST` is exported, and
  `test/server/webhook-routes-all-gated.test.ts` holds every module under `api/webhooks/` to `400`
  unsigned and `404` unconfigured.
- Day/dusk choice: `POST /api/preferences/color-scheme` (#720, decided on #664; see
  `src/server/preferences/color-scheme.ts`). Open to anonymous callers and outside every gated
  namespace, so the handler's own checks are the only layer. In order: the write freeze is `503`,
  under the default policy with no exemption; an exact `Origin` (`sameOriginError`) is `403`; a
  media type other than `application/x-www-form-urlencoded` is `415`; a body over 2,048
  characters (refused by its declared length before it is read), or a `scheme` other than
  `light`, `dark` or `system`, is `400`. `light` and `dark` set `__Host-color-scheme`
  (`HttpOnly; Secure; SameSite=Lax; Path=/`, no `Domain`, one year), and `system` deletes it.
  Nothing is stored in D1. With `Accept: application/json` it answers `204`; otherwise `303` to the
  `return` field, accepted only as a same-origin path (a leading `/`, not `//` or `/\`, and still
  same-origin once resolved, with no `//` left after dot segments are removed), else `/`.
  The `204`, the `303` and the `400` are `no-store`. Only `POST` is exported. `test/server/color-scheme-route.test.ts`
  holds the contract, and walks every module under `api/preferences/` to hold each one to `403`
  for another origin, as the webhook suite does for its folder. Pages read the cookie in
  `BaseLayout` for `data-color-scheme` and `theme-color` (`src/lib/color-scheme.ts`).
- Better Auth handler: `/api/auth/[...all]`.
- Google Drive connection, `/api/admin/drive/*` (#290 slice 2, ADR 0027). Every route returns `404`
  unless `driveConfig(env)` finds all five `DRIVE_*` secrets. `GET status` is board-only
  (`requireBoard`) and returns `{ configured, status: 'none'|'connected'|'broken', canManage, … }`,
  never the credential. `GET connect` and `GET callback` need the `systemAdmin` capability and are
  **explicitly frozen** (`isWriteFrozen`, `503`) because they are GETs that write and the freeze
  policy leaves admin GETs live. `connect` answers `409` if already connected without
  `?reconnect=1`, then sets the HMAC-signed state/PKCE cookie and redirects to Google (`drive.file`
  scope). `callback` checks the cookie's state and account, exchanges the code, verifies the
  `id_token`, requires the `drive.file` scope, and inserts or updates the row with the revision it
  started from; it redirects back to Site Settings with a `?drive=` outcome. A refused grant is
  revoked at Google only when it is not the stored account's own, since revocation is project-wide.
  `POST disconnect` (`systemAdmin`) is the write freeze's **third exemption**: it revokes the token
  (best effort), deletes the row with no revision check, and returns `{ revokeFailed }`, or `204`
  when nothing was stored.
- Google Drive import, `/api/admin/drive/{picker-session,preview,import}` (#290 slice 3). All three
  are `POST`, `requireBoard` (not System-Administrator-only), `404` when `driveConfig` is null, and
  **write-freeze covered** like any admin POST (preview writes nothing but is still a POST). Each
  mints a short-lived access token (`mintAccessToken`) and answers `409` when there is no usable
  connection (`noConnection`) and `503` on a transient Google failure (`googleUnavailable`); each
  success calls `touchLastUsed`. `picker-session` returns `{ accessToken, expiresAt, developerKey,
appId }` with `cache-control: no-store`; the token reaches the browser for up to an hour (accepted
  in review, scope `drive.file`). `preview` takes `{ fileIds }` (1 to `MAX_FILES_PER_BATCH` = 10,
  each matching `DRIVE_FILE_ID`, else `400`), reads Drive metadata only, and returns per-file
  `{ plan: 'export'|'download'|'refused', storedAs, title, filename, newerVersionOf,
nearDuplicates }`; a same-version re-import or an unreadable file is a per-file `refused`, not a
  route error. `import` takes one file per request (`fileId`, `expectedModifiedTime`, `title`,
  `category`, `visibility`, optional `description`, `documentDate` and `confirmDuplicate`; `400` on
  a bad shape, the two board-written fields parsed as for the upload above) and re-checks
  everything preview did. `409` bodies: `{ error: 'not-picked' }`, `'changed-since-preview'`
  (modifiedTime differs), `'refused'` (+ `refusal`), `'drive-duplicate'` (same file and version
  already imported, also returned when `drive_imports`' unique index loses a race),
  `'exact-duplicate'` (+ `existing`, from `storeDocument`), and the warning
  `{ warning: 'near-duplicate', similar }`, which `confirmDuplicate: true` overrides. `413` when
  Drive content exceeds the streaming cap (10 MiB for Google-native exports, 25 MiB for downloads;
  also a known size over the cap before fetching). Success is `201 { id }`; the `drive_imports`
  provenance row is written in the same D1 batch as the document (`storeDocument`'s `alsoInBatch`).
