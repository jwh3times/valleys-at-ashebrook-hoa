# Security Policy

## Supported versions

This repository powers a single, continuously deployed website (Cloudflare Workers). The latest
state of `main` is the only supported version — there are no released versions or backports.

## Reporting a vulnerability

**Please do not open a public issue for security problems.**

- Preferred: open a private report via **GitHub → Security →
  [Report a vulnerability](https://github.com/jwh3times/valleys-at-ashebrook-hoa/security/advisories/new)**.
- Alternatively, email **<jerryholland00@gmail.com>** with the details and reproduction steps.

Please include the affected URL/endpoint or component, the impact, and steps to reproduce. We aim
to acknowledge within a few days and will coordinate a fix and disclosure timeline with you.

## Security model

- **Auth throttles and single-use tokens use atomic D1 operations.** Better Auth
  checks and increments request counters through guarded database updates, and
  consumes verification/reset tokens with `DELETE ... RETURNING`. KV remains
  secondary auth storage but is not the authority for either atomic operation.
  Limits apply per client IP and endpoint, including stricter sign-in and email
  request limits; server-side `auth.api` calls bypass the HTTP rate limiter.

- **Google sign-in is an optional identity method and grants no authority.** It is enabled only
  when both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set; otherwise the social routes
  answer 404. Only identity scopes (`openid`, `email`, `profile`) are requested, and requests
  carrying `scopes` or `additionalParams` are refused. An identity whose email Google has not
  verified is refused before any lookup, with a uniform error, so it cannot pre-create an account
  or reveal whether one exists. Accounts are never linked implicitly by matching email; linking
  happens only from a fresh session (under one day) with a matching verified email. Provider
  tokens are never stored, and the token-returning routes (`/get-access-token`, `/refresh-token`,
  `/account-info`) and bare ID-token sign-in are disabled. Access still derives per request from
  the roster via Person Verification. `/api/auth` is exempt from the write freeze, so Google
  sign-up, link, and unlink stay available during a freeze, as email sign-up does; unlinking
  Google does not revoke sessions already started through it. The Google profile photo URL is not
  stored (`users.image` stays empty). The public `/privacy` page is the residents' statement of
  data handling, including the Google Limited Use statement; keep it in sync whenever data
  collection, retention, or third-party providers change.
- **Access is enforced server-side and fail-closed.** Roles are `visitor | homeowner | board`;
  content visibility tiers are `public | homeowner | board`. Anonymous users resolve to `visitor`
  and unknown states resolve to the most restrictive tier. Document downloads are tier-checked on
  the server before the R2 object is served. A homeowner-tier document the board marks Tenant-Visible
  (`documents.tenant_visible`, ADR 0028, #294) is additionally readable by a caller holding the
  `tenant` capability, and only while `officialMode` and `tenantAccessEnabled` are both literally on,
  checked inside the query. The list, the download, a meeting page's attached documents and Site
  Search share one predicate, so they cannot disagree. Site Search (`/search` and
  `GET /api/content/search`) filters each record kind it covers by its list page's own predicate
  inside its query, and finds Association Calendar entries only as the Community Calendar lists
  them to the caller, so it finds nothing the caller's pages do not already show.
  The capability is derived per request from a current Tenancy (unvoided, within its dates, on a
  still-current basis Ownership); it is read-only, never raises the content tier, and ends with its
  basis Ownership. A Tenancy is never Lot Authority.
- **Homeowner business is available only after the board enables official mode.** The `/proxies`
  page and every `/api/member/*` handler fail closed to 404 while `officialMode` is off. When it is
  on, the page offers sign-in/verification guidance while the API returns 401 to anonymous callers
  and 403 to callers below `homeowner`. Each handler calls
  `requireMemberApi` (starting an online payment calls the stricter `requirePaymentStartApi`, and
  checking one calls `requirePaymentRefreshApi`, both described below), and middleware independently gates the whole prefix as a production
  backstop. Proxy writes are then scoped to the caller's verified `lotIds`; verification
  proves control of a lot, while the grantor selects which of the Persons currently holding Lot
  Authority there is acting — Ownership, or Representation of an owning Organization (#248 part 2
  moved that question from the lot's `owners` rows to the party roster).
  Identity within a jointly owned lot is therefore self-asserted, matching the explicit trust
  decision in [ADR 0019](./docs/adr/0019-homeowner-writes-official-mode-gate.md), rather than bound
  to a specific roster row on the user's verification link.
- **The proxy holder lookup deliberately discloses a narrow roster slice to verified
  homeowners.** `POST /api/member/owner-lookup` resolves one explicitly typed active-property
  address to the names and opaque IDs of the Persons who may act for that lot, never phone numbers
  or email addresses;
  a non-board caller with no currently verified lot is refused. This makes online grants usable by
  a holder in the later voting flow without exposing a browsable roster, but a verified homeowner
  can still repeat address queries to collect those names and IDs. That accepted tradeoff and a
  possible future rate limiter are recorded in ADR 0019.
- **Board handoff uses Access Grants.** `POST /api/admin/roles` promotes or demotes Board
  Access through the same guarded builders as `/api/admin/access-grants`, validating the
  account's Person Link and qualifying Board Term. It preserves the last-administrator
  protections and cannot grant System Administration Access. Better Auth's impersonation,
  ban, and set-role endpoints are not granted to board sessions. The first System Administrator
  account is bootstrapped through a
  permanent, fail-closed `POST /api/bootstrap/board` endpoint (rewritten by #219) that self-disables
  (`410`) the moment its one-time `system_admin_bootstrap` record is written — not merely "once a
  board account exists," since an account can also be promoted board by ordinary means. It requires,
  in order, a constant-time `x-bootstrap-secret` match against `BOOTSTRAP_SECRET`, an already
  authenticated session, and a body naming an existing, unconsolidated roster Person to link (see
  `SETUP.md` §6). The retired BOARD_EMAIL/BOARD_PASSWORD/BOARD_NAME signup path — which used to
  create a brand-new account directly from board credentials — is gone. **On this deployment the
  singleton was consumed during the ADR 0022 phase 3f flip on 2026-08-18, so the endpoint is now
  permanently disabled and answers `410` to every caller**; further System Administrators are
  granted through `/api/admin/access-grants` by an existing one, and the last live `system_admin`
  grant cannot be revoked.
- **A homeowner can end their own Person Link at any time, and a board caller can end anyone's.**
  `POST /api/verify/unlink` (session-gated only — deliberately outside `officialMode` and
  `/api/member/*`, since an account must always be able to disown a bad link) and the board's
  `/api/admin/person-links` `unlink` action both end a Person Link and every Access Grant it
  currently supports in one atomic batch, so an ended link never leaves a stray Board or System
  Administrator grant live. Ending the sole `system_admin` grant is refused (`409`) on both paths,
  and the refusal is permanently recorded as a denied Access Event so an attempted lockout leaves a
  durable trace even though nothing changes. Manual board verification (`POST
/api/admin/person-links` `manualVerify`, and its `POST /api/admin/verification-requests` `accept`
  counterpart) only ever links an EXISTING Person to an account — it never creates a Person and
  never grants access on its own — keeping identity and authority as separate decisions.
- **A public member meeting publishes each represented property's address alongside its vote,
  gated only by the meeting's own visibility tier.** The public meeting pages (`/meetings`,
  `/meetings/[id]`, rendered server-side via `fetchMeetingsFor`, `fetchMeetingNoticeFor` and
  `fetchMeetingRecordFor` — there is no `/api/content/meetings` JSON endpoint) render, for a
  `public`-visibility member meeting whose minutes are approved, a per-motion roll call listing
  each property's street address next to its
  `yes`/`no`/`abstain` choice, weight, and a derived `viaProxy` flag; the attendance summary above
  the motions (the "N of M votes represented" line) is aggregate-only and names no property.
  **Who held a lot's proxy is absent from public meeting and election reads.** `viaProxy`
  (`proxy_id IS NOT NULL`) is the only proxy fact those tier-filtered records expose; the real
  `proxyId` — which would let a caller work backward to the named holder recorded on `proxies` — is attached to
  `MemberAttendanceRow`/`MemberVoteRow` only for the admin caller (the same admin-only-field
  pattern `ElectionDetail.ballots` already uses, see [ADR 0017](./docs/adr/0017-elections-secret-by-construction.md)),
  and `ElectionDetail.ballots[].proxyId`, already board-only, carries it unconditionally. There is
  no public proxy register. In official mode, `GET /api/member/proxies` separately returns only
  proxies for the caller's verified lots plus proxies naming a Person with authority over one of
  those lots as holder. An own-lot grant always includes its occasion title/date so the homeowner can understand
  and revoke it; for a proxy held on another lot, those fields are redacted when the occasion is
  above the caller's visibility tier. The complete `GET /api/admin/proxies` list remains
  `requireBoard`-gated. See [ADR 0018](./docs/adr/0018-proxies-record-via-proxy-consolidation.md)
  and [ADR 0019](./docs/adr/0019-homeowner-writes-official-mode-gate.md).
  **No resident name is ever published**: `castByName` and `representedByName` are present on the
  `fetchMeetingRecordFor` payload for the admin panel's use, but the public template never interpolates
  them, and a test (`test/server/meeting-pages.test.ts`) pins that a name on the payload does not
  reach the rendered HTML. This is a deliberate data-contract decision, not an oversight: which lot
  voted which way is the kind of detail a member meeting's minutes traditionally record, and the
  existing `visibility` tier (`public`/`homeowner`/`board`) is the only gate — a board member who
  sets a member meeting's visibility to `public` is warned about the address exposure directly on
  the admin panel's visibility control. Board meetings are unaffected: `board_attendance`/
  `board_votes` reference a party-roster Person (`people`, repointed from the legacy `board_people`
  by #248), not addresses, and a board meeting's roll call has always named board members, never
  homeowners.
- **A proxy's grantor is re-validated as holding the lot on the occasion day every time the proxy
  is used, not only when it is granted.** The ADR 0022 phase 3d grantor re-validation (#220, decided by
  #204) adds a check to the shared `proxyUseError` guard behind `setMemberAttendance`,
  `setMemberVotes`, and `setBallots`, and to both live-cast authority predicates behind
  `POST /api/vote`: a proxy whose grantor did not hold Lot Authority over the proxy's lot on the
  relevant day is refused (`409`) rather than accepted on the strength of having been valid when granted. Since
  #248 part 2 that question is asked of the party roster — Ownership, or Representation of an
  owning Organization, through the single definition in `src/server/roster/authority.ts` — rather
  than of the legacy `owners.status`. Board-entered attendance and member votes use the meeting's
  Association Day; recorded-election ballots use the election's Association Day, including when a
  meeting-scoped proxy covers the election. A later sale therefore does not invalidate a proxy that
  was valid on a past occasion. The board replacements repeat that occasion-day rule inside their
  mutation batches, while live casts repeat the current-day rule inside their mutation SQL, so an
  ownership correction racing either kind of use returns `409` without a partial write.
- **Election turnout and candidate choices have no explicit identity link or join key.** `ballots`
  records only that a lot participated — election, property, frozen record-date weight, and
  person-or-proxy provenance. A successful conducted ballot atomically inserts that turnout row and
  one independent `ballot_choices` row per selection, using only the weight frozen in
  `election_eligibility` when the election first opened. Each choice retains an independent id,
  election, candidate, and non-negative weight. It deliberately has no `ballot_id`, `property_id`,
  owner/proxy/caster field, timestamp, shared receipt, or other explicit correlation field; none may
  be added through schema, types, APIs, logs, or exports, and supported reads never join choices to
  turnout. This does not guarantee mathematical anonymity: `ballots.weight` and
  `ballot_choices.weight` retain the same snapshotted value, so a rare or unique weight may identify
  or narrow a property's selections. Conducted ballots are final: the caller-specific read model
  returns only a per-lot `hasCast` receipt and never resolves retained choices for display, editing,
  or replacement. `candidates.votes` remains `NULL` while a conducted election is open and is
  derived from the retained choice rows only in the atomic close operation, so there is no live
  tally to diff. For recorded paper elections, `candidates.votes` remains the board-entered
  aggregate and no choice row exists. The public `/elections` read still exposes only
  closed/certified results and aggregate turnout; per-lot ballots and frozen eligible-property rows
  are board-only. SQLite insertion order and D1 Time Travel add residual operator-level temporal
  correlation risks that application schema cannot fully remove. See
  [ADR 0017](./docs/adr/0017-elections-secret-by-construction.md) for the paper-election baseline and
  [ADR 0020](./docs/adr/0020-digital-ballot-box.md) for the retained digital ballot box and its
  limits.
- **A lot's own holders may see whether its paper ballot was recorded — never what it said, and
  never anything about another lot.** For a `recorded` (paper) election, `/elections` renders a
  verified homeowner, per lot they held on that election's own Association Day, only whether a
  ballot is recorded for it (`fetchPaperBallotReceipts`, `src/server/content/ballot-receipts.ts`,
  SSR-only — there is no API route, and the page sets `Cache-Control: private, no-store` whenever a
  receipt renders). Lot Authority is evaluated on that day, not today, so a seller still sees a lot
  they later sold and a buyer sees nothing for an election before their Ownership began. This
  narrows ADR 0017's board-only per-lot turnout register by exactly one fact: a co-holder of the
  same lot who did not hand in its ballot learns the lot returned one — the same arithmetic-
  disclosure residual `hasCast` already accepts for conducted elections — and it never reaches
  anyone outside the lot's holders on the election date. Neither `officialMode` nor
  `liveVotingEnabled` gates it: it is a scoped read of a record `/elections` already publishes in
  resident mode, not homeowner-initiated business under ADR 0019. The board corrects a missed
  ballot through the existing `setBallots` path (uncertifying first if the result is already
  certified, which ends the Board Access grants its terms qualified until re-granted by hand); no
  audit-ledger event exists for an election family. See
  [ADR 0026](./docs/adr/0026-paper-ballot-receipt-for-own-lot.md).
- **The ADR 0022 phase 3d transfer-effects and review-flag machinery is held to the same
  ballot-secrecy boundary.** A property transfer's automatic discovery of a not-yet-concluded
  conducted ballot (`ballot_final_after_transfer`) reaches only the identity-linked turnout
  `ballots` row and the election occasion — it never reads, joins, names, or counts
  `ballot_choices` or a candidate selection, and the board's `GET /api/admin/review-flags` queue
  exposes the same limited reach. A two-layer test suite (`test/unit/ballot-privacy-boundary.test.ts`,
  a static scan of `src/`; `test/server/ballot-privacy.test.ts`, a runtime proof that
  `ballot_choices` rows are byte-identical across a transfer) plus a `verify:invariants` check
  hold that boundary as a permanent gate on the discovery/flag/ledger/export machinery, not a
  point-in-time review. As of #240, that invariant check reaches production two ways: on demand
  as the operator-run `npm run verify:invariants`, and automatically every day on the Worker's
  existing cron trigger (`src/server/db/invariants.ts`, shared by both), so a violation of this
  boundary is caught the day it occurs rather than only when someone thinks to check.
- **Live-vote eligibility and lifecycle history are immutable records.**
  `election_eligibility` and `motion_eligibility` are the record-date snapshots: they freeze every
  active property and its vote weight at first open, and every live ballot or motion vote stamps its
  weight only from the corresponding frozen row. Later roster or weight edits therefore cannot
  change eligibility, rewrite a cast vote, or alter the historic tally. An opened election cannot
  return to draft, and a motion or parent meeting with live-voting history cannot be deleted. Board
  `setMemberVotes` corrections are refused while voting is open and use a
  state-plus-monotonic-revision compare-and-swap in one D1 batch, preventing a stale replacement
  from erasing votes from an intervening close/reopen session. Meeting approval conditionally
  re-checks that no child motion vote is open. Recorded tally/ballot replacements reserve their
  parent election in the same batch, so a racing certification or void cannot leave stale child
  data behind; certification likewise reserves the closed election and re-checks the open-term
  invariant so concurrent elections cannot open two terms for the same existing person.
- **The live-voting API is default-off, same-origin, and independently guarded.** Middleware and
  `POST /api/vote` both enforce the surface. The route guard's fixed order is: require
  `officialMode` and `liveVotingEnabled` to be literal JSON booleans `true` (`404` otherwise);
  require the operator-only write freeze to be off (`503` otherwise, see below); require the
  request's `Origin` header to equal `new URL(request.url).origin` exactly (`403` when
  missing or different); require an `application/json` media type (`415` otherwise); resolve a
  session (`401` when anonymous); then require at least the `homeowner` role (`403` otherwise).
  Only after those gates does input normalization run. Resource reads then mask out-of-tier or
  unknown elections and motions as `404`, while own-lot and held-proxy authority, frozen-snapshot
  eligibility, open state, and one-cast-per-lot constraints are checked server-side. Under derived
  access, casting authority comes from the Account's current Person Link, its one-hop canonical
  Person, and that Person's Lot Authority rather than from the legacy account-to-Lot mirror.
- **Casting re-checks authority and live state at the mutation boundary.** The insert predicates
  repeat the current Person Link and canonical own-lot or occasion-scoped held-proxy Lot Authority,
  visibility tier, frozen eligibility, open lifecycle state, and both feature flags inside D1. A
  held proxy intersects the canonical caller's Lots with the uncanonicalized historical holder
  Person's Lot Authority; no choice data participates in that check. Election turnout and all
  retained choices are one checked batch; motion voting checks the single insert result. A stale
  link, close, duplicate cast, authority change, or global-pause race therefore records nothing and
  maps to `409` rather than relying on the earlier preflight. Turning off either flag pauses new
  opens and casts without deleting open state, snapshots, turnout, votes, or retained choices;
  re-enabling resumes an occasion that is still open.
- **The homeowner voting experience preserves finality and selection non-disclosure.** There is no
  GET voting API: the feature-gated SSR `/vote` page reaches the server-only `fetchOpenVotingFor`
  projection through `openVotingFor` (`src/server/content/open-voting.ts`), which returns visible open occasions and eligible lots the caller controls directly
  or through a held proxy, their frozen weights and provenance options, election candidates, and
  only a `hasCast` receipt — never a retained ballot choice or live conducted-election tally. Before
  `POST /api/vote` sends either `castBallot` or `castMotionVote`, the labeled modal review names the
  pending selection and owner/proxy provenance, moves and traps focus, supports Escape/cancel with
  focus restoration, and disables background voting controls. It warns that the homeowner cannot
  change, recover, or recast that submitted selection through `/vote`. A successful exact-204
  response replaces the form with a receipt containing only the occasion title and the lot's name
  (its plat number, when recorded, and address), plus, for an election, a fixed line that results
  appear on the Elections page after voting closes — never the selection.
  Only conducted-election choices are undisplayable, unrecoverable, uneditable, and irreplaceable
  throughout the supported application because they have no identity link. Member-motion votes
  remain attributable and board-visible, and the board-only correction workflow may replace them
  after voting closes. Admin election history exposes turnout and final aggregate results without a
  lot-to-choice link.
- **The voting-is-open callout shows a caller only what `/vote` would.** Home and `/elections`
  run the same `openVotingFor` gate as `/vote` (#741), so only a caller `/vote` would show ballots
  to sees the callout, and it names at most an occasion's title or its meeting's date and whether
  any of the caller's lots has yet to cast. Because both pages are otherwise public, any render that
  ran this caller-specific read, ballot found or not, is sent `Cache-Control: private, no-store`,
  so the HTML can never become cacheable if a zone cache rule is added later. A failed read hides
  the callout and logs only the error message.
- **Homeowner verification is possession-based, throttled, and answers uniformly regardless of
  whether anything matched — including in how long it takes.** `POST /api/verify/request` takes
  `{ address, name, channel, turnstileToken }` and, once past the write freeze/session/Turnstile
  gates — none of which touch the roster — returns the exact same `200 { ok: true, message: 'If
the information matches our records, a code has been sent.' }` for success, an unknown address,
  an unmatched or ambiguous name, an organization-owned lot, a shared/unattributable contact, an
  already-linked account or Person, and every rate limit. This closes the address-existence oracle
  the previous `queued`/`rateLimited` distinction (and its `429`) exposed; there is no longer a way
  to learn from the response alone whether an address, a name, or a rate limit caused a given
  outcome. The uniform body used to be paired with divergent latency — a matched name paid for a
  Resend/Twilio send plus several KV writes before answering, an unmatched address returned after
  a few D1 reads, and a rate-limited caller returned fastest of all — which was itself a timing
  oracle for the same question. The rate-limit check, the roster match, and the send are now all
  deferred to the runtime's `waitUntil` after the response is built, so every path answers at the
  same point in the handler regardless of what it goes on to do.
  Turnstile verification itself fails closed: `verifyTurnstile` (`src/server/authz/turnstile.ts`)
  treats a siteverify network failure or a non-JSON reply as an unverified token rather than
  throwing, and requires the response's `success` field to be the literal boolean `true`. A
  Cloudflare-side Turnstile outage therefore denies the captcha (the caller sees the same `400`
  as a genuinely failed challenge) instead of a request being let through as unverified, or the
  route throwing a `500`.
  `POST /api/verify/confirm` is equally non-committal: every internal failure collapses to
  `{ ok: false, reason: 'mismatch' }` except `expired`/`locked`, which keep their own reason. Which
  Person is verified depends on the claimed name matched
  against the Lot's current Person owners
  (an exact normalized match, or a first-and-last-token match if none matched exactly) and sends a
  single code to that one matched Person's own contact — never a fan-out — and only if that contact
  is uniquely attributable to one Party roster-wide. Codes are stored only as keyed HMAC-SHA-256
  hashes and compared in constant time, so a leaked database backup can't be reversed with a
  precomputed table. Requests are rate-limited in KV: a short per-account cooldown, a daily cap per
  account, a daily cap per Lot, a daily cap per matched Person (so a
  Person owning several Lots isn't re-sendable once per Lot), and a cap on the number of distinct
  names one account may try against one Lot per day — the roster-walking control. Nothing
  auto-queues for board review anymore: an applicant who can't complete the code flow must take the
  explicit `POST /api/verify/review` action (session-gated, one open request per account), with one
  exception — a claimed Person already linked to a different account auto-creates that review row,
  since #201 treats that specific collision as worth a board look regardless of the uniform
  response the requester sees.
- **Sign-in and sign-up disclose no membership information from the site's own forms, but the
  uniformity is a client-side UI choice, not a server-side one.** Better Auth's wire responses are
  unchanged and still distinguish the cases on the status code: sign-in returns `403
EMAIL_NOT_VERIFIED` for an existing-but-unverified account versus `401` for anything else, and
  sign-up returns `422 USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` for a taken address. On a
  roster-backed neighborhood site, confirming from a form response that a given address has an
  account is itself a membership disclosure, so `useLoginForm` (backing the sign-in form, the
  only one since the admin shell's own was retired in #743) always shows its own `signInFailed` and
  `resetFailed` messages instead of `result.error.message`, and `RegisterForm`
  (`src/components/react/AuthForms.tsx`) shows one constant message for every sign-up outcome. On
  a sign-up error, `RegisterForm` also fires `authClient.sendVerificationEmail` and discards its
  result, so an existing-but-unverified address quietly gets a fresh link while an already-verified
  address, an unknown address, and a send failure all render identically. This closes what a
  visitor can learn by using the site's forms; it does not change what Better Auth answers on the
  wire, so someone inspecting raw HTTP responses (rather than the rendered page) can still tell the
  cases apart.
- **Authorization always derives from the party roster.** Every request recomputes the
  caller's capabilities and content tier from Person Links, Ownerships, Representations,
  Board Terms, and Access Grants. The obsolete mode switch and role/link mirrors are gone.
  `users.role` remains a neutral Better Auth compatibility field; it grants no site access.
- **ADR 0022 derived authorization re-validates every stored Board grant on every request.**
  `src/server/authz/derive.ts` computes the authorization context from the party-roster
  tables, re-validating every stored Board grant against its qualifying term on every call — a live
  grant whose term has lapsed, been cancelled, or been voided is refused, independent of whether
  the write path already ended it. The board-only
  `GET /api/admin/roster-preview` panel is read-only by design — roster maintenance belongs to the dedicated write routes — and exposes only
  structural counts, never resident names, addresses, or contact data.
- **An operator-only write freeze can halt mutations site-wide without a deploy.** The
  `cutover_settings.write_freeze` singleton (built for the ADR 0022 phase-3 flip and retained
  afterward as a general maintenance switch) is read uncached on every covered request, in two
  layers — the per-route guards and a middleware backstop. Coverage is **deny-by-default**: a single
  `freezePolicyFor(path)` freezes every mutation unless the path is one of three declared exemptions,
  so admin writes, the whole homeowner-write surface (`/api/member/*`, `POST /api/vote`, frozen on
  reads too), homeowner verification, and any route added later are all covered without being
  enumerated. `test/unit/freeze-coverage.test.ts` fails the build if a mutating route escapes.
  Reads stay live throughout — public pages, `/api/content/*`, `/api/files/*`, and admin `GET`s —
  so a frozen site remains fully readable. The three exemptions are `/api/auth/*`, `/api/bootstrap/board`, and
  `POST /api/admin/drive/disconnect`, each because freezing it would break the freeze's own purpose: an operator
  locked out of sign-in cannot run the flip, the flip creates its first System Administrator
  while the freeze is on, and cutting off the stored Google Drive credential must never wait for a
  freeze to lift. A frozen request answers `503`, never `404`, so a frozen site does not
  appear to mask a surface's existence. Reading the setting fails closed: an error is treated as
  frozen, and an absent row is the normal un-frozen state. It is written only by direct D1 access
  (`wrangler d1 execute`); it is not exposed in the admin Site Settings panel, because pausing the site is an
  operator action rather than a board decision.
- **The site holds one stored third-party credential: the association's Google Drive connection
  (ADR 0027, #290).** A System Administrator connects it through Google's OAuth consent; the
  refresh token is stored only sealed (AES-256-GCM, bound to the Google account and key version) in
  the single-row `drive_connection` table, under `DRIVE_TOKEN_KEY`, a Worker secret that never
  reaches D1, logs, or any response. The OAuth `state`/PKCE cookie is an HMAC keyed by a value
  derived from that secret, and the returned `id_token` issuer and audience are checked. The
  requested scope is `drive.file` only, so the site can reach just the files an administrator
  explicitly picks. Only System Administrators may connect, reconnect, or disconnect; board admins
  can read non-secret status. Disconnect revokes the token at Google and deletes the row, and is
  exempt from the write freeze. The connection is absent entirely (every Drive route answers 404)
  unless all five `DRIVE_*` secrets are set. A daily keepalive refreshes the token so Google's
  inactivity expiry does not silently break it; a connection Google has revoked is marked broken
  and its credential cleared. `/privacy` discloses it.
- **Every response carries baseline security headers.** Middleware sets `X-Content-Type-Options:
nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and an **enforced**
  Content-Security-Policy that allowlists only the third-party resources the site uses (Turnstile,
  Web3Forms, and the Cloudflare Web Analytics beacon). The calendar page frames nothing: the Worker
  reads the Association Calendar itself (#736). Fonts are served
  from the site itself (#717), so `font-src` and `style-src` name no third-party host.
  HSTS is enabled at the Cloudflare zone level (`max-age=15552000`, six months; subdomains not
  included; preload off) — a zone-level operator setting, not a repository or Worker header.
- **The CSP differs on `/admin` pages only (#290 slice 3).** The admin panel opens Google Picker,
  so `/admin` and `/admin/*` responses additionally allow `https://apis.google.com` in `script-src`
  and `https://docs.google.com https://accounts.google.com` in `frame-src`; every other route keeps
  the base policy. The origin set is Google's documented one and has not yet been measured in
  production. Opening the Picker requires the browser to hold a short-lived Drive access token from
  `POST /api/admin/drive/picker-session` (board-only, `no-store`, never stored, valid for up to an
  hour, `drive.file` scope so it reaches only files the association has picked). This exposure to
  board-admin browsers was accepted in review. Imports themselves run server-side, re-check the
  file's version and duplicates, and are subject to the write freeze.
- **`script-src` does not permit `'unsafe-inline'`.** Middleware generates a fresh 128-bit nonce for
  every HTML response, adds its nonce source to the enforced CSP response header, and applies the
  matching `nonce` attribute to every script already present in Astro's rendered HTML. Cloudflare
  documents that JavaScript Detections parses a nonce from that response header and adds it to the
  scripts it injects later at the edge, so the application's scripts and the bot-detection probe can
  coexist under the same nonce-only policy. The documented mechanism and its constraints are
  recorded in
  [`docs/specs/2026-09-14-cloudflare-js-detections-csp-nonce.md`](./docs/specs/2026-09-14-cloudflare-js-detections-csp-nonce.md).

  The nonce closes the residual accepted on 2026-09-09 after the first strict-policy attempt
  (v0.18.24) had to be reverted (v0.18.25): build-time hashes could cover the site's scripts but not
  Cloudflare's per-request injection. `style-src` still permits `'unsafe-inline'` deliberately;
  React emits style attributes, which script nonces do not authorize.

- **The site is served from exactly one origin, and Better Auth trusts only that origin (plus a
  conditional dev exception).** `*.workers.dev` is disabled two ways: both routes (production and
  the preview wildcard) are turned off in the Cloudflare dashboard, and `cloudflare.config.ts` pins
  `workersDev: false` / `previewUrls: false` so a deploy cannot quietly restore them.
  `www.ashebrookresidents.com` is a proxied CNAME that 301-redirects to the
  apex at the edge, preserving path and query, rather than serving the app directly. Better Auth's
  `trustedOrigins` (`src/server/auth/index.ts`) matches that reality: it always trusts the apex,
  and trusts `http://localhost:4321` only when the resolved base URL starts with
  `http://localhost`, so a production deployment — which always sets `BETTER_AUTH_URL` — never
  carries a development origin.
- **Document files are constrained on upload and download.** Uploads are limited to an extension
  allowlist with a server-derived canonical content type and a size cap (HTML and SVG are excluded
  as stored-XSS vectors; disallowed types are rejected with `415`). Downloads are sent with
  `nosniff`, forced to `attachment` for anything but PDF, plain text and Markdown (the types the
  library offers to Open, #733; each stored type is chosen from the extension, never from the
  client), with text sent as UTF-8 and text shown in place sent as `text/plain`, and given a
  sanitized filename.
- **The home hero photo is converted, never stored as uploaded** (#742). Only a board admin can
  upload it, with alt text and a confirmation that the board may use it. The upload is capped in
  size, its type is read by the Cloudflare Images binding rather than taken from the client (JPEG,
  PNG, WebP or HEIC only), and it is kept only as resized AVIF and WebP copies, formats that
  discard EXIF metadata such as location; the original is never written. The public
  `/media/hero/` route serves only the copies of the photo stored now, by their fixed names, with
  `nosniff`, so it reaches nothing else in the bucket, and a removed photo stops being served.
- **Secrets never live in the repo.** Runtime secrets (auth, Resend, Twilio, Turnstile) are set as
  Cloudflare Worker secrets via `wrangler secret put` (see `SETUP.md`); only `PUBLIC_*` build-time
  variables are non-secret. `.env` files are git-ignored.
- **The roster is personal data, used for verification and lot-scoped association workflows.**
  Owner names, emails, and phone numbers live only in the D1 database — never in the tracked
  tree. `npm run lint:fixtures` enforces that for emails and phone numbers in CI on every change,
  everywhere but the two paths it skips (see "Synthetic-fixture gate" below).
  Contact data delivers the one-time verification code to the contact already on file and also
  contributes matching values to the AI pseudonymizer described below; it is never returned by the
  proxy holder lookup. A Tenancy invitation (ADR 0028, #294) is a 256-bit link token sent to the
  contact the board approved; only its HMAC is stored, it lasts 14 days, and opening the link
  (`/tenant-invite`) only displays it — an Account must sign in and `POST` to claim, rate-limited per
  Account, with one indistinguishable refusal for any invalid token, and the page is `no-store`
  with `Referrer-Policy: no-referrer`. Names and opaque IDs of Persons who currently hold Lot Authority support
  the official-mode proxy grant/holder workflow described above. Public docs describe the purpose
  and high-level handling; deployment-specific removal, erasure, backup, and retention runbooks
  live in the private operations companion repository (see `AGENTS.md`), never in this repo.
- **The admin document assistant is board-only and pseudonymizes known PII before it leaves the
  Worker.** `POST /api/admin/assistant` is gated by `requireBoard` (fail-closed, same as every other
  admin endpoint). Answering a question sends retrieved document excerpts, the question, and recent
  chat history to Anthropic; the question is capped at `INPUT_LIMITS.assistantQuestion`, and
  history is capped both to the last 10 turns and to a total budget of ten times that same
  per-question limit across every kept turn, spent newest-first. That budget is enforced by
  dropping an oversized turn WHOLE rather than trimming it: a per-turn character cap could shear a
  roster value in half, and the surviving fragment would no longer match anything in the
  pseudonymizer's dictionary, letting an unmasked head reach Anthropic. Before any of that text is
  transmitted, every roster name, contact value, and Lot address is swapped for a realistic,
  consistent placeholder — including each individual
  name token (so a resident's standalone first name or surname is also replaced, not just their full
  name) — except tokens that are common English words, which are left intact so ordinary document
  text is not garbled — and any email address found anywhere in the text is pseudonymized the same
  way; roster phone numbers are pseudonymized in any format (including bare digits), and any number
  written in a standard phone format (parenthesized area code or separators) is pseudonymized
  whether or not it matches the roster. Document titles are pseudonymized the same way and sent as
  part of each excerpt label, and the pseudonymized titles of the Governing Documents category are
  listed at the start of the model input; citations
  reference retrieved excerpts by index label and are resolved back to real documents server-side.
  The dictionary uses Person names and Contact Methods from the permanent party roster
  (`people`, `contact_methods`), plus Lot addresses. It
  is deliberately not filtered by status, interval, void, or consolidation: a former owner or an
  ended contact value still appears in old documents and must still be masked. A redacted name or
  contact value arrives as a NULL and contributes nothing, so redaction is never undone by the
  dictionary. A Lot address is the one exception to that "still appears, still masked" rule: it is
  read from the current `lots.address` row only, so editing a Lot's address on the admin
  Roster panel (`update`, #212) overwrites the prior value in place, and any document text carrying
  the address as it read before the edit is no longer matched by the dictionary and goes
  unmasked. A Lot's unit carries no PII and is never in the dictionary.
  This is **best-effort, not a guarantee**: it only catches PII matching a current roster entry or
  the email/phone patterns, so it does not cover non-resident names or other free text that doesn't
  match those patterns, and has narrow documented edge cases (for example, a roster value whose
  closing abbreviation period is glued directly to the next word with no separating space).
  **Organization names are deliberately excluded** from the dictionary: name entries are matched
  per token, so registering an organization named for the neighborhood itself would rewrite that
  name into a surrogate person throughout every excerpt. An organization's contact methods are
  still masked; a person's name embedded in an organization's legal name is not.
- **The board-only report generator shares the assistant's pseudonymization and is also board-only
  end to end.** `POST /api/admin/reports` is gated by `requireBoard` the same as every other admin
  endpoint. For one of six curated templates, hand-tuned retrieval sub-queries are used directly;
  for a freeform topic, a small Claude Haiku structured-output call first expands the
  **pseudonymized** topic into 3-6 retrieval sub-queries and the returned queries are de-anonymized
  before retrieval, so search still runs over real document text — any planning failure degrades to
  a single query on the raw topic rather than failing the request. Every sub-query also pulls
  passages from the Governing Documents category, and the pseudonymized titles of that category
  are listed at the start of the model input, as in the chat assistant. Retrieval (library and
  governing) that yields no usable excerpt returns before a report-writing model call. Otherwise the Claude Opus call receives the
  same pseudonymized excerpt and title context as the chat assistant, built from one shared
  pseudonymizer instance per request, and the streamed markdown is de-anonymized server-side
  before it reaches the board member's browser. Retrieval itself is not tier-aware for the same
  reason described below, so this endpoint stays board-only rather than being exposed to
  homeowners.
- **Saved reports retain real, de-anonymized text in D1 for 90 days — unlike the chat assistant,
  which saves nothing.** `reports.content_md`, the freeform-capable topic, and
  `reports.sources_json` carry the final report and its cited document metadata so a board member
  can reopen it during that window; this is equivalent exposure to the documents it cites, is
  protected by the same board-only access as every other admin surface, and has no additional
  encryption. The daily scheduled job replaces all three text-bearing fields with a fixed non-PII
  removal state after 90 days while retaining the report ID, template key, creator ID, and timestamp.
  Any authorized Person-name or Contact Method redaction performs that purge for every saved report
  in the same D1 batch, so an old de-anonymized copy cannot outlive the roster erasure. A board
  member may still delete the retained row manually (`DELETE /api/admin/reports`). Only a completed
  generation is saved — the row is inserted before the SSE `done` frame is emitted, so a failed or
  client-disconnected generation leaves no row.
- **The retrieval query is not pseudonymized.** The question, plus the previous user question from
  chat history so follow-ups keep context, is sent as-is to Cloudflare AI Search, which runs inside
  the same Cloudflare account as the Worker, and so are the report generator's sub-queries; only
  text bound for Anthropic is pseudonymized.
- **The AI Search index is not tier-aware, which is why the assistant stays board-only.** Retrieval
  runs over a single Cloudflare AI Search index built from every document's Markdown text
  (`rag/<uuid>.md`) regardless of that document's visibility tier, and returns un-pseudonymized
  excerpt **text** for the model to compose an answer from — only the citation _link_ is tier-checked
  (`/api/files/<id>`), not the retrieved text itself. Exposing `POST /api/admin/assistant` to
  `homeowner` or public callers would let board-tier document text (financials, per-owner
  correspondence, legal/collections) surface verbatim in an answer even though the citation download
  would still correctly return 403 — a tier bypass through the answer body, not the download. See
  §2 of [ADR 0009](./docs/adr/0009-rag-index-separate-from-download-library.md) for the constraint
  in full: relaxing the board-only gate requires per-caller retrieval filtering or separate per-tier
  indexes, plus a re-review of the PII-pseudonymization boundary described above.
- **Uploaded document content is converted to build the search index.** `POST /api/admin/documents`
  produces the `rag/<uuid>.md` twin by running binary uploads (pdf/docx/xls/xlsx/doc) through
  Cloudflare Workers AI's `env.AI.toMarkdown`, while text-native uploads (md/txt/csv) are used
  as-is with no AI call. Either way this stays within Cloudflare (not a third-party egress like the
  Anthropic answer-generation step); the resulting index text is un-pseudonymized and board-only,
  consistent with the non-tier-aware index described above.
- **Lot Records never reach the AI Search index or an assistant answer.** Lot Records (ADR 0024,
  #291 — a board-only data-entry API and its admin screen (slices 2-3), plus the homeowner-facing
  `/lot-records` page (slice 4) that completes the feature, all gated behind two default-off flags)
  are not documents: they never enter `documents`, never reach R2 under `documents/` or `rag/`, and
  so can never surface through the non-tier-aware index described above. `test/unit/lot-records-boundaries.test.ts`
  statically scans every module under `src/server/ai/` and the document-writing admin routes for any
  reference to a Lot Record table or Drizzle identifier and fails the build on one.
- **`/lot-records` is server-rendered and marked `private, no-store`.** Like the ballot-receipt
  renders on `/elections`, it is the most caller-specific HTML on the site — one Lot's own dues
  balance, ledger, and enforcement records (ADR 0025, #295 slice 4), and, with a payment provider
  configured, its online payments, each named by its Payment Reference (#544, #562), never who
  started them — so its response must never be cacheable if a zone cache rule is added later. Each payment's
  return page, `/lot-records/payments/<id>`, is marked the same way. With either gating flag off, or for a caller who
  lacks the `member` capability, it answers the generic 404 rather than 403, consistent with the
  rest of the site's hidden-record behavior.
- **The payment provider's webhook is authenticated by signature, never by a session.**
  `POST /api/webhooks/payments` (ADR 0025) answers 404 unless `PAYMENTS_PROVIDER` names a known
  adapter and both `PAYMENTS_API_KEY` and `PAYMENTS_WEBHOOK_SECRET` are set; production sets none
  of them. It verifies the provider's signature over the exact raw body, refusing a timestamp more
  than five minutes from now, before parsing anything, and an unverified delivery answers 400 with
  nothing stored. It is not exempt from the write freeze (503, which the provider retries).
  Middleware adds no gate beyond the freeze, so `test/server/webhook-routes-all-gated.test.ts`
  enumerates every route under `/api/webhooks/` and fails the build if one accepts an unsigned
  request. A verified event reaches the dues ledger only through the one idempotent application
  path, and the route logs event ids, never the payload. The daily reconciliation job (#543)
  reads the same facts from the provider's API with the configured key, never from a caller, and
  feeds them through that same path, logging counts and payment ids only.
- **Card and bank details never touch this site: online payments use hosted checkout (PCI DSS
  SAQ A).** `POST /api/member/payments` (ADR 0025, #542) opens a Checkout Session on the
  provider and answers its URL; the homeowner enters payment details on the provider's own page,
  so no account or card number is ever sent to, rendered by, or stored on this site. The site
  sends the provider only the amount, its own payment id and the Payment Reference derived from
  it (#562), never an address or a name, and keeps only normalized payment facts. Starting a payment follows the live-voting order: three
  flags and a configured provider (`404`), the write freeze (`503`), exact `Origin` (`403`), the
  JSON media type (`415`), the session (`401`) and `member` (`403`). The insert re-checks the
  flags and Lot Authority, so a lost race writes nothing (`409`, or the masked `404`). The
  return and cancel URLs are built from `BETTER_AUTH_URL`, never the request's `Host`, and the
  return page shows the payment's stored status and never reads its query string.
- **A homeowner can ask the site to check a payment, but cannot make it ask the provider often.**
  `POST /api/member/payments/refresh` (ADR 0025, #544), which the return page calls a bounded
  number of times while a payment is in flight, follows the same order as starting one, except that
  its `404` step needs `officialMode`, `lotRecordsEnabled` and a configured provider but not
  `onlinePaymentsEnabled`. It answers the masked `404` for any payment the caller could not read on
  `/lot-records`, pulls only a payment still in flight, and asks the provider about one payment at
  most once a minute, claimed in a single guarded update, so an open page or repeated reloads cannot
  run up calls against the association's provider account. What it pulls is applied through the
  same idempotent path as the webhook, and a provider failure is logged with ids only.

## Automated safeguards

- **Dependabot** — dependency update PRs and security alerts (`.github/dependabot.yml`).
- **CI** — every pull request and every push to `main` runs format, type-check, unit tests,
  Worker/D1 integration tests (`test:server`), and build gates (`.github/workflows/build.yml`).
  The one exception is the Version workflow's `[skip ci]` changelog stamp commit, which changes
  only `CHANGELOG.md` and `changelog.d/` (ADR 0030); CodeQL still analyzes it.
- **Actions pinned to commit SHAs** — every `uses:` in `.github/workflows/` names a full commit SHA
  with the human-readable version beside it in a comment, rather than a moving tag like `@v7`. A
  release tag can be re-pointed at different code by whoever controls the action's repository; a
  SHA cannot. Dependabot still proposes updates and rewrites both the SHA and the comment, so
  pinning costs no freshness. New workflow steps must be pinned the same way.
- **CodeQL** — GitHub's default-setup code scanning analyses JavaScript/TypeScript, Actions
  workflows, and Python on every push to `main` and on pull requests, and the `main` ruleset's
  code-scanning rule blocks a merge whose analysis finds an error-level alert or a high-or-higher
  security alert. A pull request whose head commit is Dependabot's is not analysed: CodeQL reports
  a neutral result, which the rule does not block, and the change is scanned on `main` after the
  merge. That is the accepted posture for dependency bumps, which change only `package.json` and
  the lockfile; updating such a branch first makes a merge commit that is scanned before the merge.
  See `docs/agents/ci-and-release.md`.
- **Secret scanning with push protection** — a commit containing a recognized provider credential
  is blocked at push time rather than found afterwards. GitHub's generic-pattern scanning (formerly
  called non-provider patterns) remains unavailable for this user-owned public repository: GitHub
  currently limits it to organization-owned repositories on GitHub Team with
  [Secret Protection enabled](https://docs.github.com/en/code-security/how-tos/secure-your-secrets/detect-secret-leaks/enabling-secret-scanning-for-generic-patterns).
- **Protected `main`** — an active GitHub ruleset requires every change to arrive through a pull
  request, blocks force pushes and branch deletion, requires the branch to be up to date, and
  requires the build gate, changelog check and code-quality analysis to pass, with CodeQL gating as
  described above. Required approvals remain zero for the solo maintainer; the PR and checks still
  apply to the repository owner. Its one bypass actor is the release GitHub App, whose token only
  `.github/workflows/version.yml` uses, to push the changelog stamp commit and the release tag after
  each merge (ADR 0030).
- **Synthetic-fixture gate** — `npm run lint:fixtures` (`scripts/check-fixture-values.ts`) fails CI
  when any phone number or email address in the tracked tree is outside the NANP fictional ranges
  or the RFC 2606 reserved domains, aside from a short allowlist of published contact addresses and
  infrastructure hosts, so test data and documentation examples cannot carry a resident's contact
  details. It skips two paths: `package-lock.json`, which holds no prose, and `design/`, the
  exported design canvas, whose SVG path coordinates read as phone numbers. `design/` is checked by
  hand on each re-export instead (`design/README.md`). The gate catches the shape of a phone number
  or an email address, not a name or a street address.
- **Confirmation-gated production mutations** — agents are authorized to operate the single
  production environment, but deployments, remote data writes, secret changes, destructive corpus
  imports, direct queries and exports of the production database, and equivalent high-impact
  operations require explicit user confirmation. During a [delivery run](./docs/agents/delivery.md),
  the production hook in Claude Code and Codex denies gated shell commands. It also denies
  them if it cannot determine delivery status. In attended work Claude Code prompts for
  confirmation. Codex leaves it to the agent to require a current human request naming the
  operation and target. The hook ignores mentions of production tools and operator scripts in
  arguments to programs it recognizes as only listing, reading or searching files (`ls`, `cat`,
  `grep`, `rg` and others). Other reads can still prompt
  ([hook rules](./docs/agents/workstation.md#the-production-confirmation-hook)).
  Encoded PowerShell commands and npm scripts whose names the hook
  cannot determine are gated. Letting dependency install
  scripts run is gated as well, because they would execute while the production credentials are
  available. That covers approving them (`npm install-scripts approve`, `npm approve-scripts`, `npm
pkg set allowScripts…`) and npm's `allow-scripts` and `dangerously-allow-all-scripts` settings,
  whether passed to `npm` or `npx` as a flag, saved with `npm config set`, or set as an
  `npm_config_*` variable. Installing, updating or removing dependencies is not gated, because npm
  12 blocks every dependency's install scripts until they are approved. The hook sees shell commands
  only, so an `allowScripts` or `.npmrc` change made with an editor is left to review of the diff.

## Responsible disclosure

We will not pursue legal action against good-faith security research that respects residents'
privacy, avoids data destruction, and gives us reasonable time to remediate before public
disclosure.
