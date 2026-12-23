# Module map

What lives where in `src/lib/` (browser-reachable helpers) and `src/server/` (server-only logic),
and the non-obvious constraints attached to each. This is a map, not an index — it names the
modules whose purpose or boundary is not evident from the filename, and skips the rest.

The boundary itself is the rule: **server-only code stays in `src/server/` and is never imported
into a client-side module.**

## Client helpers (`src/lib/`)

- `src/lib/content.ts` handles public reads from `/api/content/*` endpoints. The dues read
  is not among them — it lives in `src/lib/admin.ts` beside `saveDues` (#364).
- `src/lib/member.ts` handles the official-mode homeowner proxy API: `fetchMyProxies`,
  `grantProxy`, `revokeProxy`, and `lookupLotPersons` (over the unchanged `/api/member/owner-lookup`
  path), with the write/lookup request shapes kept beside those helpers. It also holds
  `startDuesPayment` (`POST /api/member/payments`, #542), which answers the provider's checkout URL
  for `PayDuesForm` to navigate to, and `refreshDuesPayment` (`POST /api/member/payments/refresh`,
  #544), which the return page's `PaymentStatus` island (`src/components/member/PaymentStatus.tsx`)
  calls on a bounded backoff — 5, 10, 20, 40, 60 and 60 seconds, a failed check counting as a try —
  while the payment is in flight, then stops and says so.
- `src/lib/admin.ts` handles board reads and writes against `/api/admin/*` endpoints, typed document duplicate
  errors, duplicate-resolution helpers, saved-report list/fetch/delete helpers (`fetchReports`,
  `fetchReport`, `deleteReport`), the meeting editor's people-picker and party-roster reads that
  replaced the retired board-roster helpers (`fetchMeetingRosterPeople` — the flat `{id,
fullName}` list from `GET /api/admin/meetings?roster=people` — plus `fetchLotPeople`, the per-lot
  Lot Authority list from `GET /api/admin/meetings?roster=lot-people` that backs the member
  attendance, member vote, ballot, and proxy pickers (#248 part 2; former holders included and
  flagged `current: false`, so a past occasion stays recordable and the Proxies panel can warn that
  current status does not decide whether a past occasion-day use is valid), and `fetchRosterPeople` and
  `fetchRosterLots` over `GET /api/admin/roster`), meeting helpers
  (`fetchMeetings`, `fetchMeeting`, `fetchAllMotions` — the flat archive-wide motion list from
  `GET /api/admin/meetings?motions=all`, which replaced the Resolutions panel's per-meeting
  fan-out (#237) — `saveMeeting`, `deleteMeeting`, `approveMeeting`,
  `unapproveMeeting`, `setAttendance`, `setMemberAttendance`, `saveMotion`, `deleteMotion`,
  `openMotionVoting`, `closeMotionVoting`, `setVotes`, `setMemberVotes`), resolutions-book helpers (`fetchResolutions`,
  `saveResolution`, `deleteResolution`, `adoptResolution`, `supersedeResolution`,
  `repealResolution`), and elections-record helpers (`fetchElections`, `saveElection`,
  `deleteElection`, `openElection`, `closeElection`, `voidElection`, `certifyElection`, `uncertifyElection`,
  `setTallies`, `setBallots`, `saveCandidate`, `deleteCandidate`) — the board-only `GET` for
  resolutions, elections, and proxies already returns every record's full detail, so unlike
  meetings/motions none of them has a separate single-record fetch — and proxies-record helpers
  (`fetchProxies`, `saveProxy`, `deleteProxy`). `fetchCalendarEntryOptions` (#739) reads the cached
  Association Calendar entries on one day from `GET /api/admin/calendar-entries` for the meeting and
  election forms' `CalendarEntryPicker` (`src/components/admin/CalendarEntryPicker.tsx`).
  `setMemberAttendance`, `setMemberVotes`, and
  `setBallots` each take a `proxyId?: string | null` per entry, replacing the old `viaProxy?:
boolean`. Lot Record helpers (#291 slice 3, ADR 0024) — `fetchLotViolations` (reports the
  feature-off `404` as `{ enabled: false, rows: [] }` rather than throwing, so the panel can render
  the gate explanation instead of an error), `fetchLotRecordEvents`, `createLotViolation`,
  `transitionLotViolation` (the four named status actions — `cure`, `close`, `reopen`, `void` — over
  one call, never a raw `status` field), and `editLotViolation` — back the admin `LotViolationsManager`
  panel, the only caller of any of them. Dues ledger helpers (ADR 0025, #295 slice 3) —
  `fetchDuesLedger` (same feature-off `404` → `{ enabled: false, rows: [] }` shape as
  `fetchLotViolations`), `fetchDuesEntryEvents`, `postDuesCharge`, `postDuesPayment`,
  `postDuesAdjustment`, `reverseDuesEntry`, `postBulkAssessment`, and `newOperationKey` (mints the
  `crypto.randomUUID()` key a form holds in a ref for its lifetime, so a retry re-sends the same key
  and a new intent gets a new one) — back the admin `DuesLedgerManager` panel, the only caller of
  any of them. Online-payment helpers (ADR 0025, #545) — `fetchBoardPayments` (the route's `404`
  without a configured provider read as `{ enabled: false, … }`), `fetchBoardPayment`,
  `resyncBoardPayment`, `resolvePaymentException`, `applyUnmatchedPayment`, and
  `exportProviderEntries` (#546; answers the CSV's text, not through `adminRequest`, which parses
  JSON) — back the admin `PaymentsManager` panel, which mints each form's key with
  `newOperationKey` the same way.
- `src/lib/roster-admin.ts` (ADR 0022 phase 3e, #221) handles board — and, for its three
  System-Administrator-only actions, capability-gated — writes to every phase 3b/3c/3d roster admin
  surface, one group per admin panel: Roster (`fetchRoster`, lot create/update/retire/correct, party
  create/correct/consolidate, ownership create/end/void, representation
  create/end/void/correctScope, contact-method add/end/void/setPreferred, `exportRoster`), Board
  (`fetchBoardService` plus the nine create/end/cancel/void-term, substitute-qualifying-lot,
  correct-term, and assign/end/void-office actions), Tenants (`fetchTenancies`/`endTenancy`/`voidTenancy`/`approveTenancyRequest`/`refuseTenancyRequest`,
  `AdminTenancy`), Access
  (`fetchAccessGrants`/`grantAccess`/`revokeAccess`,
  `fetchPersonLinks`/`manualVerifyPersonLink`/`unlinkPersonLink`, and the
  verification-review/correction-request queue helpers), Review
  (`fetchReviewFlags`/`resolveReviewFlag`), and Compliance
  (`fetchRedactions`/`redactPersonName`/`redactContactMethod`/`recordRedactionCleanup`,
  `fetchAccessDenials`, `fetchAuditIntegrity`). `isCapabilityRefusal` identifies the bare `403`
  every System-Administrator-only helper returns to a caller holding no live `system_admin` grant
  . The five admin
  panels (`RosterAdminPanel`, `BoardServicePanel`, `AccessPanel`, `ReviewPanel`, `CompliancePanel`)
  call these helpers rather than the routes directly. `RosterAdminPanel` also uses
  `src/lib/ownership-transfer.ts` through `OwnershipTransferForm` for the preview/commit contract;
  `RosterEvidenceFields` shares evidence inputs with the other roster forms. Since #751 the panel
  is a shell (`?view=`, `?lot=`, `?q=` and `?new` through `useSearchParam`/`useNewParam`) over
  three views, `RosterLotsView` (lots, their ownerships and the transfer), `RosterPartiesView` and
  `RosterRepresentationsView`; `RosterContactMethods` is one Party's Contact Methods, used under
  each owner and beside the Parties table; `RosterEditor` holds the forms' box (focus in, and
  back to the opener on close) and the board-term `SubstitutionEditor`; and `roster-view.ts` the
  `RosterTools` the views share and the lot and party labels.
- `src/lib/voting.ts` handles the exact-204 browser writes to `POST /api/vote` for one-time
  homeowner election-ballot and member-motion submissions; failed responses surface their server
  message and never create a receipt.
- `src/lib/reports.ts` contains the six curated `REPORT_TEMPLATES` (rentals, fences/improvements,
  assessments, enforcement, meetings/voting, maintenance) with their hand-tuned retrieval
  sub-queries, pagination constants, and the shared `ReportPage`/`ReportListItem`/`ReportDetail`/
  `ReportSource` shapes used by both the admin UI and the `/api/admin/reports` endpoint.
- `src/lib/assistant-answer.ts` (#754) is the Assistant answer's two headings,
  `DOCUMENTS_HEADING` ("From the documents") and `GENERAL_HEADING` ("General knowledge"), shared by
  the system prompt in `src/server/ai/assistant.ts`, which tells the model to start each part with
  one, and `splitAnswer(text, noDocuments)`, which `AssistantChat` uses to show each part under its
  label. With no matching documents every part is labelled general knowledge, whatever the model
  wrote, and a "From the documents" part that cites no `[Source N]` goes unlabelled, so no label
  claims the documents for text that may not come from them.
- `src/lib/document-types.ts` is the single document upload allowlist (extension to content type),
  shared by the store, the search-twin builder (`ai/twin.ts`), and the upload form's file picker.
  It also holds the one file-type mapping every surface that lists a document uses (#733):
  `documentFileType` turns a stored content type into its badge (PDF, DOC, XLS, CSV, TXT, MD), its
  label (PDF, Word document, Spreadsheet, Text) and whether it opens in the browser, and
  `opensInBrowser` is the same answer for `/api/files`, which serves exactly those types inline,
  with `servedContentType` (text as UTF-8, and text shown in place as `text/plain`). The meeting
  record's attachments use the same mapping.
- `src/lib/library.ts` (#733) is the document library's Library Filter, pure and client-safe, so
  `/documents` and its `DocumentLibrary` island compute the same view from the same state:
  `libraryStateFrom` reads a URL (a category or document the reader can't see reads as none),
  `libraryHref` writes one, `libraryView` gives the rows (the Newest order, or A–Z), the
  per-category counts and the category column's groups (`DOCUMENT_CATEGORY_GROUPS`, beside
  `DOCUMENT_CATEGORIES` in `types.ts`), and `documentDateLabel` and `audienceLabel` say a
  document's date and who may read it.
- `src/lib/search.ts` (#735) holds Site Search's client-safe half, so the server module
  (`src/server/content/search.ts`), the `/search` page and the `SiteSearch` suggestions island
  (`src/components/react/SiteSearch.tsx`) share one shape and one rule: `SearchKind` and
  `SearchResult`, `SEARCH_QUERY_MIN` (2) and `SEARCH_QUERY_MAX` (100), `normalizeSearchQuery` and
  `isSearchable` (the island asks for suggestions only for a query the server would search), and
  `searchHref` (`/search?q=`, a Popular chip's link) and `searchEndpoint`
  (`/api/content/search?q=`, what the suggestions read). Admin jump search (#746) shares the query
  rule too, and `jumpEndpoint` (`/api/admin/jump?q=`) is what the island reads in its `jump` mode.
- `src/lib/hero-photo.ts` (#742) holds the home hero photo's client-safe half: the widths and
  formats each upload is converted to, the upload limits (`HERO_PHOTO_MAX_BYTES`,
  `HERO_PHOTO_MIN_WIDTH`, `HERO_PHOTO_TYPES`), the alt text default and limits with
  `parseHeroPhotoText` (the routes' and the island's one rule), the photo-mode eyebrow, the copies'
  R2 prefix and `/media/hero/` URLs (`heroPhotoUrl`, `heroPhotoSrcset`), and `shownHeroPhoto`,
  the photo home shows: the stored one while `heroPhotoMode` is on, else none.
- `src/components/ListFilters.tsx` (#723, #733) is the List template's filters: the column or
  sheet (`ListFilterSheet`) and the line above the list (`ListToolbar`), with each option's count,
  the sheet's Clear and "Show N" button, and the active filter's chip. `ListLayout` renders them on
  the server from its `filters` prop; the library's island renders them itself, taking their
  links' clicks in place.
- `src/lib/document-dates.ts` (#732) is the one parser for the Document Date and Document
  Description: `parseDocumentDate`/`isDocumentDate` (a year, month or day, never padded, a day the
  calendar has), `parseDocumentDescription` (at most 300 characters, counted as SQLite counts
  them), `formatDocumentDate` ("2023", "March 2023", "14 March 2023") and
  `compareDocumentDatesNewestFirst` (undated last). The admin upload, edit and Drive Import routes,
  their forms, and the backfill script (`scripts/document-date-backfill.ts`) all use it, so they
  refuse the same input that migration `0052`'s CHECKs refuse.
- `src/lib/types.ts` contains shared shapes, `DEFAULT_*` fallbacks, `DOCUMENT_CATEGORIES` (with
  `DOCUMENT_CATEGORY_CHIPS`, each category's Site Search chip, keyed by the union), the
  Announcement Category vocabulary (#728: `ANNOUNCEMENT_CATEGORY_KEYS` in tab order, the same keys
  migration `0047`'s CHECK holds, with `ANNOUNCEMENT_CATEGORIES`, `announcementCategoryLabel` and
  `parseAnnouncementCategory`), the announcement state and action vocabulary (#729:
  `AnnouncementState`, `AdminAnnouncement`, `ANNOUNCEMENT_ACTIONS`), the `Visibility` type, fail-closed `SiteSettings.liveVotingEnabled`,
  the Popular chips' limits (#735: `POPULAR_SEARCHES_MAX` and `POPULAR_SEARCH_MAX_LENGTH`, with
  `popularSearchesProblem`, which the site `PUT` answers `400` with, while `normalizeSiteSettings`
  quietly drops a stored word that breaks them), admin-write input normalizers
  (`normalize{Announcement,Property,Owner,Resolution,Election,Candidate,Proxy}Input`,
  `INPUT_LIMITS`, and the per-channel `CONTACT_INPUT_LIMITS` built from it) that trim, cap,
  validate, and reject on write, the resolution shapes
  (`ResolutionStatus`, `RESOLUTION_STATUSES`, `ResolutionSummary`, `ResolutionDetail`,
  `ResolutionChainLink`, `ResolutionInput`), the elections shapes (`ElectionStatus`,
  `ElectionSource`, `ELECTION_STATUSES`, `ELECTION_SOURCES`, `ElectionSummary`, `ElectionDetail`,
  `CandidateSummary`, `ElectionTurnout`, `ElectionEligibleProperty`, `BallotRow`, `ElectionInput`,
  `CandidateInput`), member-motion `MotionVotingState` and shared `EligibilityTotals`, the
  caller-specific voting read shapes (`OpenVotingItem`, `OpenElectionVoting`, `OpenMotionVoting`,
  `VotingLot`, `VotingPersonOption`, `VotingProxyOption`), cast inputs/results (`VoteAction`,
  `CastBallotInput`, `CastMotionVoteInput`, `VoteWriteResult`), the proxies shapes (`ProxyDetail`,
  `ProxyInput`, `MemberProxyDetail`, `MemberProxyLists`, `MemberLot`, and `UpcomingOccasion`), a shared
  `isoDateOrError` calendar-date validator used by both the declarative normalizers and the
  resolutions route's `adopt`/`supersede` and the elections route's `certify` transition
  arguments, and `MemberAttendanceRow`/`MemberVoteRow`/`BallotRow`'s `proxyId` field (board-only,
  `null` on every public read — `viaProxy` on all three is now derived as `proxyId !== null` rather
  than a stored column).
- `src/lib/admin-sections.ts` (#743) is the admin shell's section list: `ADMIN_SECTION_GROUPS` (the
  sidebar's six groups), `ADMIN_SECTIONS` (every panel slug, in order), `ADMIN_OVERVIEW` and
  `adminSection(slug)`, null for an unknown slug or the reserved `jump` (`/admin/jump` is its own
  page, `src/pages/admin/jump.astro`, #746). The shell, jump search, the admin page suite and the
  `pages` check's `ADMIN_NO_JS` all read it, so a new panel is one entry here plus its island in
  `src/pages/admin/[section].astro`. An entry marked `serverRead` (Review, Compliance and Reports,
  #747) has its first view read and rendered on the server, so it works with JavaScript off; every
  other panel says it needs JavaScript.
- `src/lib/site.ts` contains branding constants and official-mode presentation logic: the header's
  `siteNav` (the neighborhood links, `GOVERNANCE_LINKS` for the Governance menu, and Contact),
  `brandTag`, `accountNav` and `accountMenuLinks` (the signed-in caller's account menu), the
  footer's `footerColumns` and `footerNote` (#719), and `dashboardNav`, the Member dashboard's
  "Your account" sidebar (#725), which lists each member page only under that page's own gate, so
  it never links to a 404, and always lists the page being read. The footer disclaimer and `/about` copy are
  board-editable via site settings, with `DISCLAIMER_SHORT` and `DISCLAIMER_LONG` as fallbacks.
  `disclaimer(site)` and `aboutParagraphs(site)` return overrides or built-in copy when blank, and
  so do `heroHeading(site)` and `heroLede(site)` for the home hero (#727): the board's
  `welcomeHeading` and `welcomeBody`, else `HERO_HEADING` and the mode's `HERO_LEDE` (both ship
  blank in `DEFAULT_SITE_SETTINGS`, so a fresh site shows the built-in copy); in
  official mode `footerNote` gives `OFFICIAL_FOOTER_NOTE` instead of the disclaimer, and only
  resident mode shows `RESIDENT_TAGLINE`. `hasAboutPage(site)` is the one rule for whether `/about`
  exists: in official mode the page, its sitemap entry and the footer's About link (in the "This
  site" column) exist only once `aboutBody` is set, and `aboutDescription(site)` is its meta
  description for the mode. This is a pure module usable in `.astro` files, islands, and unit
  tests.
- `src/lib/color-scheme.ts` (#720) is the one vocabulary of the day/dusk choice, shared by
  `BaseLayout`, `/verify-property`'s Turnstile theme, `POST /api/preferences/color-scheme` and the
  header control's script, so it imports nothing: the `__Host-color-scheme` cookie, its parsers
  (anything unrecognised reads as "follow device"), and `themeColorMetas`. Its `THEME_COLOR` copies
  `--color-bg` from `src/styles/tokens.css` by hand; `test/unit/tokens-contrast.test.ts` fails when
  the two drift. `src/lib/scheme-control.ts` is that control's enhancement: it repaints exactly as
  the server would render the choice, then saves it in the background. The forms work without it.
- `src/lib/calendar.ts` (#736) is the Community Calendar's client-safe half: the
  `CalendarEntry` and `CommunityCalendarItem` shapes, `calendarRange` (this month through
  `CALENDAR_MONTHS_AHEAD` more), `monthWeeks` for the grid, Eastern-time labels, `linkedText`
  (bare `https://` URLs as links, nothing else) and Google's subscribe and entry links. It imports
  no server code, so a client island can render from the same helpers. It holds the one rule
  `/calendar`, home and home's `HomeCalendar` island (#737) choose a month and day by
  (`chosenMonth`, `chosenDay`, `itemsInMonth`, `dayCellLabel`), so the island's in-place state
  always matches what the server renders for its URL; `itemHref` (where an item leads, landing an
  Association Calendar entry where `/calendar` renders it anchored) and `nextCalendarItem` (the
  hero chip's next item within 30 days); and `gridItem`, the slim shape the island is sent. A
  meeting or election item carries the Association Calendar entry it is linked to, if any (#739):
  `associationItem` is an entry listed on its own, and `nextUpMeeting` and `nextUpLine` pick and
  word home's phone "Next up" card (the soonest Upcoming meeting the caller can see). The
  `CalendarEntryOption(s)` shapes are the admin picker's answer.
- `src/lib/home-query.ts` (#737) is `/`'s URL state: the announcement tab (`category`) and the
  month calendar's `month` and `day`. Each home island's links and in-place URLs carry the other's
  state through `homeHref`, so the address bar always names the page the server would render.
- `src/lib/format.ts` contains shared formatting helpers, including `associationDateIso` for the
  `America/New_York` proxy cutoff, unit-tested in `format.test.ts`, and `blankLineParagraphs`, the
  one rule for board-entered plain text shown as paragraphs (split on blank lines, trimmed, empties
  dropped, never parsed as markup), shared by `aboutParagraphs` in `src/lib/site.ts` and the home
  page's FAQ answers (#744).
- `src/lib/faq.ts` (#744) is the FAQ Entry vocabulary, client-safe and shared by
  `/api/admin/faq`, the home page and the admin `FaqManager`, so the editor's limits and the
  server's are the same numbers (migration `0054`'s CHECKs repeat them in the database): the
  length limits, `FAQ_SHOWN_WHEN` and its editor labels, `FAQ_GENTLE_LIMIT` (above it the editor
  suggests trimming the list), `normalizeFaqInput` (the route's body parser), `isFaqLinkTarget`
  (a site-relative path or an `https://` URL, refused rather than cleaned up), and
  `faqConditionsFor(site)`, the Shown-when conditions the site's switches make true —
  `live_voting_on` only when `officialMode` and `liveVotingEnabled` are both literal `true`, the
  voting code's own test, so a non-literal flag reads as off.
- `src/lib/season.ts` (#727) is the home hero's season: `heroSeason(day)` maps an Association Day
  (`associationDateIso()`, so the hero turns on the right day in `America/New_York`) to one of
  `SEASONS` by month, and `HERO_EYEBROW` holds each season's day and dusk eyebrow. The home page
  sets the result as the hero's `data-season`, which selects that season's palette in
  `src/styles/home.css` and its art layers in `src/components/home/HeroArt.astro`.
- `src/lib/announcements.ts` (#728) is Announcement Categories as readers see them, shared by home's
  `AnnouncementPreview` island and `/announcements`. Every helper takes only the announcements the
  caller may already read, so a category with nothing readable in it never becomes a tab:
  `categoriesIn` (the tabs, in order), `inCategory`, `chosenCategory` (what a `?category=` value
  picks; an unknown key or an empty category shows All) and `announcementsHref`. A category becomes
  a badge only through `src/components/ui/CategoryBadge.tsx`. It is also the one home of an
  announcement's Draft / Scheduled / Published state (#729), shared by the admin route, the
  board-only reader and the admin editor: `announcementState` derives it from the Publish Day and
  today's Association Day, `ACTIONS_OFFERED` is each state's actions (the route's `409` check and
  the editor's buttons read the same table), `needsEveryField` says whether an action leaves the
  post needing every field, `INCOMPLETE_ANNOUNCEMENT` is the message for that gap, and
  `announcementStateLabel` is the admin list's "Draft" / "Scheduled · Dec 5" / "Published".
- `src/lib/meetings.ts` (#730, ADR 0031) is a meeting's page as readers see it: `meetingState`
  (Upcoming through the end of its date by Association Day, Held from the next day until the
  minutes are approved, then Minutes approved; approval wins over the date), shared by
  `fetchMeetingsFor` and `fetchMeetingNoticeFor`; `MEETING_STATE_LABELS`; `agendaItems`, the
  agenda's non-blank lines; and `shortDate`, the "Oct 14" previous/next labels.
- `src/lib/anchors.ts` (#723) builds the in-page anchors list entries carry:
  `announcementAnchor` (`a-<id>`), `electionAnchor` (`e-<id>`, #734) and `resolutionAnchor`
  (`r-<number>`, each run of whitespace in the free-text number turned into one dash so the `id`
  stays valid). The List pages build them here, and so does Site Search (#734). `/resolutions`
  shows only resolutions in force, so a link to a superseded or repealed one goes to
  `/resolutions?status=all#r-<number>`. A library category is a view of its own,
  `/documents?category=<category>` (`libraryHref`, #733), which home's resource cards link to, and
  a document's entry is `/documents?doc=<id>#row-<id>`. `voteAnchor(kind, id)` (`vote-<kind>-<id>`,
  #741) is an occasion's heading id on `/vote`, set by `VoteManager` and linked by the
  voting-is-open callout.
- `src/lib/voting-callout.ts` (#741) is the voting-is-open callout's wording, a pure module:
  `votingCallout(items)` keeps the occasions where some lot has not cast and words the headline,
  link text and `/vote` link for them, or returns `null`. Who gets a callout is decided server-side
  by `src/server/content/open-voting.ts`; see
  [`voting-and-ballots.md`](./voting-and-ballots.md#the-voting-is-open-callout).
- `src/lib/lot-records.ts` (#291, ADR 0024; dues vocabulary added by ADR 0025, #295 slice 4) is a
  pure module holding Lot Record display vocabulary — `LOT_VIOLATION_CATEGORY_LABELS`,
  `LOT_VIOLATION_STATUS_LABELS`, `LOT_RECORD_REASON_LABELS`, `LOT_RECORD_EVENT_LABELS`, and now
  `DUES_LEDGER_KIND_LABELS`/`DUES_CHARGE_CATEGORY_LABELS`/`DUES_PAYMENT_METHOD_LABELS` (moved out of
  `DuesLedgerManager`, which aliases them under its own local `CATEGORY_LABELS`/`METHOD_LABELS`/
  `KIND_LABELS` names) — keyed by their
  `src/lib/types.ts` unions rather than `string`, so an added category fails the build here instead
  of rendering raw. Shared by the admin `LotViolationsManager`/`DuesLedgerManager` panels and the
  homeowner `/lot-records` page, deliberately, so the two surfaces cannot word the same category or
  ledger entry differently.
- `src/lib/money.ts` (ADR 0025, #295 slice 3) is a pure module converting between what a board
  member types and what the dues ledger stores: `parseDollarsToCents` parses the typed digits into
  separate whole-dollar and cents integers rather than multiplying a parsed fraction (the classic
  `parseFloat(x) * 100` floating-point bug), refuses blank, zero, and more-than-two-decimal-place
  input rather than coercing them, and can never produce `-0`; a refusal carries a `reason`
  (`blank`/`shape`/`too_large`/`zero`) so a caller with its own bounds can word it.
  `formatCents` and `describeBalance` render cents back for display, sign-first, and
  `centsAsTypedDollars` is the parser's integer-built inverse for prefilling a field.
  `MAX_ENTRY_CENTS` (the $1,000,000 single-entry cap) lives here rather than in
  `src/pages/api/admin/dues-ledger.ts`, which imports it, so the form and the route agree on one
  number. The parser's callers are `DuesLedgerManager` and the homeowner `PayDuesForm`, which
  applies the separate online-payment bounds in `src/lib/payments.ts`.
- `src/lib/auth-client.ts` contains the Better Auth browser client. `/account` (`SignInMethods` in
  `src/components/react/GoogleAuth.tsx`) connects/disconnects Google and refuses removing the last
  sign-in method.

## Server code (`src/server/`)

`src/server/` contains:

- `auth/`: Better Auth 1.7.6 config (including the optional identity-only Google provider,
  active only when both Google secrets are set, `isGoogleSignInConfigured`), Resend and Twilio senders. Auth rate limits use
  D1 database storage (`rate_limits`, migration `0030`) with guarded atomic increments;
  KV remains the secondary storage for auth data. The global limit is 100 requests
  per 60 seconds, with Better Auth's stricter endpoint rules (3 per 10 seconds for
  sign-in/sign-up and 3 per 60 seconds for reset/verification email requests).
  Apply migration `0030` before deploying this configuration. The generated core
  account/session columns are unchanged from 1.6; `auth:generate` uses the matching
  `auth` CLI, replacing the retired `@better-auth/cli` package.
  Verification tokens also use the existing D1 `verifications` table because the
  KV adapter lacks 1.7's atomic `getAndDelete`. Pre-upgrade reset links held only
  in KV must be requested again. The Cloudflare adapter's Drizzle/core peers are
  explicitly aligned with Better Auth 1.7.3.
- `authz/`: `context.ts` is the single seam every guard, page, and route resolves its caller
  through. `getAuthContext(request, env, associationDay)` resolves the session and always calls
  `deriveAccess` against current D1 facts. No cutover setting or stored role selects another model.
  `associationDay` is computed once by middleware or `resolveAuthContext`, never trusted from
  caller-controlled data. `admin-page.ts` (#743) is the admin pages' own guard:
  `adminPageRedirect(authContext, url)` answers `/login?next=<path and query>` for any caller
  without `board`, failing closed on a missing context, through `adminSignInLocation`, which the
  middleware's `/admin*` redirect shares; `adminAccountEmail` reads the shell's "Signed in as".
  `guards.ts` defines `AuthContext`: `userId`, nullable `personId`, a
  capability set (`member`, `board`, `systemAdmin`), `lotIds`, `contentTier`, and
  `hasCurrentBoardTerm`. System Administration implies Board Access; neither implies Lot
  Authority or member access. `requireCapability` gates actions; `requireRole` is for content tiers.
  Admin, member, and voting routes retain their per-handler guards and middleware backstops.
  `request-path.ts` (`routedPathname`) is the shared normalizer for anything that classifies a
  path rather than just reading it: it repeatedly runs `decodeURI` — matching Astro's own
  `validateAndDecodePathname`, capped at 10 iterations — so `/api/%61dmin/roles` and the
  doubly-encoded `/api/%2561dmin/roles` both classify the same way Astro will route them, and falls
  back to the partially decoded value if a malformed escape throws. Both `middleware.ts` (before
  `isAdminApi`/`isMemberApi`/`isVotingApi`) and `write-freeze.ts` (inside `freezePolicyFor`) call it
  before classifying, so neither can be fooled by an encoded segment the other already decoded.
  `write-freeze.ts` (`isWriteFrozen`, `writeFreezeError`, `freezePolicyFor`,
  `isMutatingMethod`) is the operator-only maintenance switch built for the ADR 0022 phase-3 flip
  and retained after phase 4: it reads the uncached `cutover_settings.write_freeze` singleton
  (fail-closed — a read error or an active freeze answers `503`; an absent row is the normal
  un-frozen state, not an error). Coverage is **deny-by-default and path-derived**:
  `freezePolicyFor(path)` normalizes through `routedPathname` first, then is the single authority
  both enforcement layers consult, returning
  `everything` for `/api/member/*` and `/api/vote` (no read-only half worth keeping live),
  `exempt` for exactly three paths, and `mutations` for **everything else** — including paths nobody
  has written yet. `writeFreezeError(env, request)` therefore takes no scope argument: it derives
  coverage from the request's own path, so no call site can hold a stale opinion about what its
  surface freezes, and middleware and the per-route guards cannot drift. The three exemptions are
  `/api/auth/*` (sign-in writes a session row; an operator locked out of `/admin` cannot run the
  flip) and `/api/bootstrap/board` (flip step 4 creates the first System Administrator while the
  freeze is on) and `/api/admin/drive/disconnect` (ending the stored Drive credential must not wait
  for a freeze). Called from `requireBoard`, `requireMemberApi`, `requireVotingApi`,
  `requirePaymentStartApi`, `requirePaymentRefreshApi`, every `/api/verify/*` route, the payment webhook's `handlePaymentWebhook`, the day/dusk choice's `handleColorSchemePost`, and `src/middleware.ts` —
  whose final `else` branch is what catches any surface no named branch claims. `test/unit/freeze-coverage.test.ts` enumerates every route module
  and fails if a mutating route ends up live without being declared in both that test and
  `ALWAYS_LIVE`. `authz/` also holds `derive.ts` (`deriveAccess`/`toDerivedAccess`, a capability SET
  — `member`/`board`/`systemAdmin`, not a ladder — plus `lotIds`, `contentTier`, and
  `hasCurrentBoardTerm`, recomputed from current D1 facts on every call with nothing cached, its
  `Capability` type imported from `guards.ts` rather than redeclared) that also returns
  `invalidBoardGrantId` — a live Board grant whose qualifying term has lapsed, been cancelled, or
  been voided (`test/server/access-revalidation.test.ts`); evaluation refuses the caller `board` on
  the strength of it, independent of whether the write path already ended the grant. `context.ts`
  records that finding as a day-idempotent Access Event through `revalidation-event.ts`'s
  `recordGrantRevalidationDenial` (#217, option 1). The
  phase-2 shadow layer (`shadow.ts`, `shadow-compare.ts`, the `CUTOVER_SHADOW` env var, and the
  offline `scripts/shadow-sweep.ts` sweep) was deleted in phase 4 (#212). `getAuthContext`/`resolveAuthContext` remain the entry
  point for every request.
- `content/`: `visibility.ts` (`tierAllows`, `visibleTiers`, and `documentVisibleTo(reader)`, the one
  SQL condition for "may this reader see this document" (#294): the tier rule, plus Tenant-Visible
  documents for a caller holding the `tenant` capability while both gates are on. `fetchDocumentsFor`,
  `GET /api/files/[id]` and the meeting pages' attachment reads all filter with it so the list, the
  download and a meeting's documents cannot disagree; also `publishedBy(today)`, the announcement
  reader predicate, `RECORDED_ELECTION_STATUSES` and `PUBLIC_RESOLUTION_STATUSES`, shared by
  `reads.ts` and Site Search;
  `fetchDocumentsFor(env, reader)` takes an `AuthContext`-shaped reader or `null`, not a role), `reads.ts` (per-role reads for
  announcements, documents, and meetings — `fetchAnnouncementsFor` returns Published
  announcements only, a board caller's included, so a Draft or Scheduled post is reachable only
  through the board-only `fetchAdminAnnouncements` (#729). Meetings split along
  [ADR 0031](../adr/0031-meeting-notice-before-approval.md) (#730): `fetchMeetingsFor` lists every
  meeting at the caller's tier whatever its status, each with its `state` (`upcoming`/`held`/
  `approved` by Association Day, from `meetingState` in `src/lib/meetings.ts`) and a motion count
  only once approved; `fetchMeetingNoticeFor` returns one meeting's Meeting Notice (title, kind,
  date, time, place, agenda, the approval day, and the non-Minutes Meeting Attachments) with its
  previous/next meeting of the same body and the approving meeting, each chosen only among meetings
  that render for the caller, and selects no Meeting Record column; `fetchMeetingRecordFor` returns
  the Meeting Record, the Minutes attachment included, and keeps
  [ADR 0014](../adr/0014-meeting-record-status-gate.md)'s `status = 'approved'` filter
  UNCONDITIONALLY, including for a board caller, so a draft meeting's record is reachable only
  through the board-only `fetchAdminMeetings`/`fetchAdminMeeting`; a shared
  `assembleMeetingDetail` builds the attendance/motions/roll-call body for the record and admin
  reads and carries no status or tier logic itself. Both public meeting readers take a
  `MeetingReader`: a tier, or an `AuthContext`-shaped reader whose capabilities also decide which
  attached documents it may open. Meeting Attachments (#731) come from one
  `meetingAttachmentsQuery` in the same batch as the rest of the read, scoped `notice` (non-Minutes),
  `minutes` or `all` (the board read only); both public scopes filter each document with
  `documentVisibleTo` in that query, so an attachment the caller can't open is left out, never
  shown locked, and each row carries its `position` so the page can merge the two halves in the
  board's order.
  After the caller selects the meeting, the assembler uses one D1 batch, making a single-meeting
  read two D1 calls regardless of motion count (#237). Person labels and Lot addresses/weights are
  scoped to references in that meeting; historical participants and inactive/retired Lots remain
  included, and Person identities are not canonicalized to consolidation survivors. Labels use
  `personDisplayLabel`, preserving the durable-ID fallback for redacted Persons. Frozen motion
  eligibility is aggregated in SQL; one active-Lot aggregate supplies both current eligibility
  fallback and the member quorum denominator.
  `assembleMeetingDetail` also assembles the member side — `MeetingDetail.memberAttendance`,
  per-motion `MotionDetail.memberVotes`/`memberTally`, and `totalActiveWeight`, a `SUM(vote_weight)`
  aggregate over ACTIVE properties that is the member quorum denominator, computed unconditionally
  for every meeting (including board ones) so consumers must gate its use on `meetings.body`, never
  on the value itself being non-zero; see [ADR 0015](../adr/0015-weighted-member-voting.md)).
  `assembleMeetingDetail` also takes an `includeProxyIds` admin-caller flag — the second instance of
  the ADR-0017 admin-only-field pattern, recorded together in
  [ADR 0018](../adr/0018-proxies-record-via-proxy-consolidation.md): `MemberAttendanceRow.proxyId`
  and `MemberVoteRow.proxyId` carry the real proxy id only when `fetchAdminMeeting`/
  `fetchAdminMeetings` call it `true`; `fetchMeetingRecordFor` calls it `false`, and
  `viaProxy` — always present — is derived as `proxyId !== null` rather than a stored flag. `content/`
  also has `dedupe.ts` (SHA-256 exact matching and metadata-only near-duplicate scoring, plus the
  Duplicates panel's two rules, `validContentHash` for a hash to trust and `hasUnverifiedMember` for
  a group that still needs the board, which `admin/attention.ts` shares, #745),
  `proxy-guards.ts` (`proxyUseError`, the shared cross-row preflight `setMemberAttendance`,
  `setMemberVotes`, and `setBallots` each call before writing a `proxyId`, and
  `proxyUsesValidAtMutation`, which repeats those proxy predicates inside their replacement batches,
  plus
  `parseProvenance`/`personExistenceError` — the latter now shared by five entry-set columns
  referencing `people(party_id)` (#234): the three acting-Person provenance columns beside a proxy
  (`member_attendance.represented_by_person_id`, `member_votes.cast_by_person_id`,
  `ballots.cast_by_person_id`), plus the two NOT NULL board roll-call columns
  `board_attendance.person_id`/`board_votes.person_id` that `setAttendance`/`setVotes` check
  directly by a plain `personId` field — `PersonFieldName` widens `ProvenancePersonKey` to admit
  that fifth field name without letting `parseProvenance` itself be asked for it). The Person and
  proxy preflights bind each ID set as one JSON array through `json_each`; their dependent
  `roster/authority.ts` Lot filter does the same, so a full register cannot exhaust D1 parameters
  during validation (#370). `voting-state.ts`
  (the shared SQL predicate requiring both official mode and live voting to be literal JSON
  booleans `true` for database-conditioned open and cast transitions), `casting-authority.ts`
  (`resolveCastingAuthority`, the shared read/preflight resolver: resolves the
  Account's current Person Link, canonicalizes a consolidated Person one hop to the survivor, and
  reads that Person's current Lot Authority; there is no account-to-Lot fallback. Its raw-SQL `castingAuthorityExists` counterpart repeats the current
  Person Link plus canonical Lot Authority check inside the cast `INSERT`, while
  `personSharesCastingAuthority` intersects those caller Lots with the uncanonicalized historical
  proxy-holder Person's Lot Authority), `voting-reads.ts`
  (`fetchOpenVotingFor`, the server-only caller-specific projection of visible open occasions,
  eligible own/proxied lots, frozen weights, valid provenance options, candidates, and `hasCast`
  receipts; it never reads `ballot_choices` or returns live tallies), `open-voting.ts` (#741:
  `openVotingFor`, the one gate in front of that read for `/vote` and the voting-is-open callout —
  both flags literal `true`, then a session, then the `member` capability and a Lot — and
  `votingCalloutFor`, which turns it into home's and `/elections`' callout, reports whether the
  caller-specific read ran so the page can send `private, no-store`, and logs and hides a failed
  read), and `voting.ts`
  (`normalizeVoteAction`, preflight error mapping, and atomic election/motion casting whose SQL
  repeats visibility, authority, frozen eligibility, open state, feature flags, and duplicate
  exclusion at the mutation boundary). `reads.ts` also
  has the resolutions book — `fetchResolutionsFor(env, role, { includeHistoric? })` filters
  `status != 'draft'` UNCONDITIONALLY, including for a board caller, the same rule ADR 0014 sets for
  a meeting's record, so a draft resolution is reachable only through the board-only `fetchAdminResolutions`;
  by default it returns only `in_force`, and `includeHistoric` adds `superseded` and `repealed`.
  Both share a chain-walk helper that follows `supersedesId` backwards and re-applies the caller's
  tier filter at every step, masking an out-of-tier predecessor/successor to
  `{ id: null, number: null, title: null, visible: false }` rather than omitting it, so the chain's
  true length is never hidden. See [ADR 0016](../adr/0016-resolutions-supersession-chain.md).
  For motions, `assembleMeetingDetail` attaches current active-property eligibility totals until
  first open, then frozen totals from `motion_eligibility`. `reads.ts` also has the elections record
  — `fetchElectionsFor(env, role)` filters
  `status IN ('closed', 'certified')` UNCONDITIONALLY, including for a board caller, the same rule
  ADR 0014 sets for a meeting's record, so a draft or void election is reachable only through the board-only
  `fetchAdminElections`; both share `assembleElectionDetail`, which always computes aggregate
  turnout (`ballotsCast`, `weightCast`, `eligibleCount`, `eligibleWeight`, `eligibilityFrozen`),
  using current active properties before first open and `election_eligibility` afterward, but
  attaches the per-lot `eligibleProperties` and `ballots` lists only for the admin caller — both
  fields are `null` on every public read. It never reads or returns `ballot_choices`. See
  [ADR 0017](../adr/0017-elections-secret-by-construction.md) and
  [ADR 0020](../adr/0020-digital-ballot-box.md). `reads.ts` also has
  `fetchAdminProxies(env)`, the board-only complete-register read: it returns every `ProxyDetail`
  with its property address and grantor/holder Person names resolved (through `personNameMap`,
  using the same `personDisplayLabel` fallback as the meeting reads), the same
  full-detail-on-list shape as `fetchAdminResolutions`/`fetchAdminElections`. Homeowner proxy reads
  use `fetchUpcomingOccasionsFor` (minimal tier-filtered scheduled-event metadata regardless of
  draft status; `fetchCalendarRecordsFor` is its Community Calendar sibling, every meeting, with its
  time and place, and every `open` election in a day range at the caller's tier, each with its
  linked calendar entry id, and a meeting with whether it has an agenda, never the agenda itself), `fetchMemberLots` (the caller's active lots and the Persons who may act for them),
  and
  `fetchMemberProxies` (lot-scoped granted/held lists with the ADR 0019 own-lot occasion exception
  and held-row tier redaction); these are not a public or complete tier-gated proxy register.
  `content/` also has `homeowner-items.ts` (#722): the copy that says what signing in and verifying
  open — `welcomeLine` (`/login`), `allSetLine` and `verifiedDestination` (`/verify-property`'s
  success step), and home's For homeowners panel, shown to signed-out visitors, as a list
  (`homeownerItemLabels`) and as one phone-width sentence (`signInForLine`, #727) — built from the
  site flags, each item shown only under the rule its own page
  uses (`lotRecordsVisible`, official mode, official mode with live voting), so no line names a
  page that would answer 404.
  `content/` also has `faq.ts` (#744): `fetchFaqEntriesFor(env, site)`, home's read, which keeps
  only the entries whose Shown-when condition `faqConditionsFor` makes true (every entry is public,
  so there is no tier filter), and `fetchAdminFaqEntries(env)`, every entry for the board; both
  order by `position`, then `id`. `linkColumns` maps an entry's links onto the table's two pairs
  for `/api/admin/faq`'s writes.
  `content/` also has `ballot-receipts.ts` (`fetchPaperBallotReceipts`, #302/ADR 0026): a
  caller-specific read for `/elections`, deliberately a sibling of `voting-reads.ts` rather than an
  export of `reads.ts` (its signature fits none of the three shapes `reads-all-scoped.test.ts`
  classifies). For each visible `recorded` election, it returns a
  `{ address, platLotNumber, recorded }` row (the plat number only names the lot, #726) per
  lot the caller's Person held Lot Authority over on that election's own Association Day — never a
  selection, weight, or proxy/caster provenance, and never logged. It embeds `derive.ts`'s
  `LOT_SQL` directly as a subquery because a recorded-election receipt asks for authority on that
  election's historical Association Day and excludes retired Lots; `/vote`'s
  `resolveCastingAuthority` asks for current authority and lets the frozen eligibility snapshot,
  not current Lot status, decide whether an open occasion's Lot still counts.
  `content/` also has `search.ts` (Site Search, #734): `runSiteSearch(env, request, reader, q)`,
  the one function the `/search` page and `GET /api/content/search` both call, so they cannot
  disagree about results or the rate limit. Its search is one D1 `LIKE` statement, a `UNION ALL` over documents, announcements, meetings, resolutions
  and elections, each filtered by exactly its public read's predicate in the same SQL
  (`documentVisibleTo`, `publishedBy`, the tier list, `PUBLIC_RESOLUTION_STATUSES`,
  `RECORDED_ELECTION_STATUSES`; a meeting's summary is searched only once its minutes are
  approved). The query is normalized (`normalizeSearchQuery` from `src/lib/search.ts`: trimmed,
  collapsed, 100 characters, 2 at least), cut to 8 words of at most 40 escaped bytes (`searchWords`, inside D1's 50-byte
  `LIKE` limit), and each word is bound once in a `search_words` CTE that every field reads. Rank
  is title equal, starts with, a title word starts with, contains, every word in the title, then
  another field (a resolution ranks on its title, not its number); ties go newest first with
  undated documents last. Association Calendar entries (#740, the `calendar-entry` kind under the
  "Event" chip) are not in D1: beside the statement, `fetchAssociationEntriesFor` (below) gives
  the entries whose title holds every word (ASCII case-folded, as SQLite's `LIKE` folds), and
  `mergeRanked` places them among the rows by `compareRanked`, the statement's `ORDER BY` in
  JavaScript (`titleRank` is `rankOf` for a title), within the same 50-result cap. A copy that
  cannot be read is logged and leaves the D1 results standing. Only a searchable query spends a token from the `SEARCH_RATE_LIMITER`
  binding (about 60 a minute per `CF-Connecting-IP`), and a limiter that throws refuses. The
  predicates it shares with `reads.ts` (`publishedBy`, `RECORDED_ELECTION_STATUSES`,
  `PUBLIC_RESOLUTION_STATUSES`) live in `visibility.ts`, so `reads.ts` exports only reads
  (`reads-all-scoped.test.ts`). No query is stored or logged.
  The same module holds the board's record match for admin jump search (#746),
  `searchRecordsForBoard(env, query)`: the five kinds' `UNION ALL` (`recordMatches`) with every
  visibility filter dropped, so drafts, Draft and Scheduled announcements, unapproved minutes'
  summaries and every tier are found, at most `BOARD_SEARCH_PER_KIND` (8) of each kind in Site
  Search's order, with a state chip (Draft, Scheduled, Open, Void) after the kind chip. It is not
  Site Search and finds no Calendar Entries. It applies no visibility rule at all, so only a board
  caller's path may reach it.
- `db/`: Drizzle `schema.ts`, `auth-schema.ts`, `client.ts` (`getDb(env)`), migrations, and
  `invariants.ts` (`INVARIANT_CHECKS`, `runInvariants(env)`, `formatInvariantRun` — see the
  invariant-gate section of [`roster-and-access.md`](./roster-and-access.md)).
- `cleanup/`: retention jobs. `verification.ts` expires completed verification state;
  `reports.ts` purges de-anonymized saved-report text after 90 days and supplies the statement that
  performs the same purge atomically with roster redactions.
- `calendar/` (#736): the Community Calendar. `google.ts` reads the Association Calendar
  through Calendar API v3 `events.list` with the server-only `GOOGLE_CALENDAR_API_KEY`, asking
  for `CALENDAR_FIELDS` only (never the organizer, creator or attendees) in a fresh request, and
  keeps each entry's display fields as plain text. `ics.ts` (#738) is the fallback: it reads the
  public `basic.ics` feed and expands it with `ical.js` over the same window
  (`entriesFromIcs`), deriving the API's ids (the `UID` without `@google.com`, plus
  `_<original start in UTC>` for an instance, or `_<date>` in an all-day series) and the Meet link
  from `X-GOOGLE-CONFERENCE`; `test/server/calendar-ics.test.ts` holds the two readers to parity
  on one synthetic calendar. `cache.ts` holds the copy in the `KV`
  namespace (`calendar:entries`, rewritten only on change, and `calendar:checked-at`, on every
  success from either source) and `refreshAssociationCalendar`, which reads the feed when the API
  read fails (or there is no key) and names the API's failure in `apiFailure`, which the cron and
  the page both still report as a failure; `calendarConfig` reads the build-time
  `PUBLIC_GOOGLE_CALENDAR_ID` (a runtime binding of that name wins). `community.ts`'s
  `fetchCommunityCalendarFor(env, role, { defer })` is the one builder of the Community Calendar:
  the cached entries merged with `fetchCalendarRecordsFor`, refreshing a copy over two hours old
  through `defer` (the request's `waitUntil`) and waiting briefly when there is no copy at all. A
  record linked to an entry (`calendar_entry_id`, #739) shows once: the record supplies the title,
  tier and page, and Google the day, time, place and Meet link. Only records the caller can see
  claim their entries, so a board meeting linked to a public entry leaves everyone else the plain
  Google entry; a record whose entry is gone from the copy shows from its own date and time. That
  merge is `mergeCalendar`, which `fetchAssociationEntriesFor(env, role, today, only)` (#740)
  reuses for Site Search: the cached entries `only` keeps, in the calendar's range and claimed by
  no record the caller can see, so a linked pair is found once, as the record. It reads the copy
  and nothing else (never Google, never a refresh) and, with no calendar configured, nothing at
  all. The calendar's elections are open ones, which claim their entries, while Site Search lists
  only recorded elections, so an entry linked to an open election is not found at all (#830).
- `admin/attention.ts` (#745): what needs a board admin, for the admin Overview and the sidebar.
  It has no JSON endpoint: each admin page calls it in its frontmatter after `adminPageRedirect`,
  fresh on every request, so a caller without `board` never receives a count. One `QUEUES` list
  drives both the Overview's Needs attention tiles and the sidebar's badges: open tenancy requests,
  open review flags, open payment exceptions (left out, not zero, while `paymentProviderFor` finds
  no provider) and identical documents, grouped by the Duplicates panel's own `groupExact`,
  `validContentHash` and `hasUnverifiedMember` so the tile and the panel cannot disagree (a tile
  with no badge; near-duplicates are not counted). `readAttention(env, today)` returns the tiles,
  the badges and `readComingUp`'s list; `readAttentionBadges(env)` reads only the badged queues,
  for the panel pages. `readComingUp` lists at most five items within `COMING_UP_DAYS` (60):
  meetings at every tier with whether the agenda is posted, non-void election dates, and the dues
  due date when the free-text dues setting names exactly one month and day. It reads the site's own
  records only, never the Association Calendar.
- `admin/jump.ts` (#746): admin jump search, `runJumpSearch(env, q)`, the one function
  `GET /api/admin/jump` (after `requireBoard`) and `/admin/jump` (after `adminPageRedirect`) both
  call, for a caller already known to be board. It matches the Overview and the panels by label
  (ranked as Site Search ranks a title, then in sidebar order), records through
  `searchRecordsForBoard` (above), and Lots by address (an inactive one chipped "Inactive"), at most
  8 of each, and never a person. Each result links into the panel that edits it: a record as
  `/admin/<panel>?edit=<id>`, a Lot as `/admin/lot-records?lot=<id>`. The panels honour those
  through `src/components/admin/useEditParam.tsx`: Announcements, Documents, Meetings, Resolutions
  and Elections open the record with their own `startEdit` once their list has loaded (an id the
  list lacks shows "That record wasn’t found."; Elections refuses one its row would not offer Edit
  for), and Lot records starts its Lot filter from `?lot=`. Each keeps the parameter in step with
  what is on screen through `replaceSearchParam` (`src/lib/url-params.ts`, which writes an empty
  value as a bare key), and a failed list read leaves it in the URL for a refresh to retry. A
  manager's own state is in the URL too (#748), through `src/components/admin/useSearchParam.ts`:
  `useNewParam` opens the create form from `?new` (unless `?edit=` names a record) and keeps
  `?new` there exactly while it is open, and `useSearchParam` mirrors one parameter, such as
  Announcements' search `?q=` and its Visible to filter `?visible=`. Both read the URL in an
  effect after mount, since the island is first rendered on the server. `useEditParam` and
  `useNewParam` write it in a layout effect, in the same commit as the screen change, so the URL
  never names a record or form the screen no longer shows (#901). The content managers
  (Documents, Meetings, Resolutions, Elections, #750) share `src/components/admin/ContentManagerParts.tsx`:
  the New button's plus, the toolbar's search field and row count, the Close button of the editor
  and of the record below the table, and `useEditorFocus`, which moves focus into either as it
  opens and back to the control that opened it as it closes, or to the New button when that
  control's row is gone. Lot records and Dues ledger (#753) call `useNewParam` from a child
  mounted only once their first read shows they can take a record, so `?new` opens nothing while
  the feature is off or the read failed.
- `admin/review-flags.ts`, `admin/reports.ts` and `admin/compliance.ts` (#747): the reads behind
  the three `serverRead` panels. Each is the one function its `GET /api/admin/*` route calls after
  its guard and `src/pages/admin/[section].astro` calls after `adminPageRedirect`:
  `listReviewFlags(env)`, `listReports(env, { limit, after })` (with `decodeReportCursor`) and the
  three compliance reads. The page passes each result to its island as `initial`;
  `useAdminResource`'s `{ loaded: true }` (and `ReportsManager`'s own flag) skips the mount fetch,
  and a write still reloads through the GET. `readCompliance(env, ctx)` reads each part only under
  its capability (`redactionAuthorize`, `accessDenialDetail`, `auditIntegrityViews`) and returns
  null for the rest; `readComplianceRecord(env, ctx)`, which the page calls, returns the whole
  `ComplianceView` only when all three are present and otherwise `null`, which renders the
  capability card, as a refused reload does. The three panels date what they show with
  `associationMoment` and `associationShortDate` (`src/lib/format.ts`), fixed to the Association
  Day's zone and `en-US`, so the Worker's server HTML and the browser's hydration agree.
- `scheduled.ts`: `runScheduledJobs(env, cron)`, the body of both cron triggers, dispatched on
  `controller.cron`: `*/15 * * * *` refreshes the Association Calendar only; the daily
  `0 7 * * *` trigger independently runs verification cleanup, saved-report cleanup, ADR 0022 invariants, the
  Drive keepalive (a broken connection is logged, not a failure), the R2 orphan sweep
  (over-threshold or a throw fails the run; it logs counts and document ids, never keys), and
  payment reconciliation (`payments/reconcile.ts`, below; a failed event list or any failed pull
  fails the run; it logs counts and payment ids only) — see **Deploy** below.
- `roster/tenancy.ts` (#294, ADR 0028): `TENANT_ACCESS_ENABLED_SQL`, the mutation-boundary fragment
  requiring `officialMode` AND `tenantAccessEnabled` literal JSON `true`, fail-closed
  (`documentVisibleTo` embeds it, so turning either gate off takes effect on the next request);
  `tenancyCurrentSql(alias, day)`, the one Tenancy currency rule; and `tenancyLossStatements`, the
  statements that end Tenancies when their basis Ownership or Lot is lost, each written through
  `tenancy-ending.ts`'s `tenancyEndStatement` as an automatic end. Never a Lot Authority
  reader. Slice 3 adds `tenantAccessAvailable(env)` (both gates, read in route code) and
  `tenantAccessVisible` (the `/tenants` page rule), `basisCurrentSql` (basis Ownership still current),
  `TENANCY_MAX_MONTHS`/`latestTenancyEndDay`, and `CLEAR_REQUEST_CONTACT_SQL` (the one statement that
  nulls a decided or withdrawn request's name and contact).
- `roster/tenancy-ending.ts` (#599): the one home of ending a Tenancy early. `tenancyEndStatement`
  is the only writer of the guarded end `UPDATE` (on `MAX(start_day, day)`, unvoided, unended, before
  the scheduled end day, plus an optional caller guard) and its `tenancy_ended` Roster Change, for
  the caller's batch. `endTenancy(db, { tenancyId, today, by })` runs the owner's and the board's
  `end` as one batch: `by` is `board` (authority is the route's guard; the caller's evidence) or
  `lot-authority` (checked with `lotAuthorityBasis` before the write, outside the person's Lots
  answering `not-found`, and with `lotAuthorityExists` inside it). It returns `{ ok: true }` or a
  refusal (`not-found`, `voided`, `already-ended`, `end-day-reached`, `lost-race`) that each route
  maps to its own response.
- `roster/tenancy-approval.ts` (#294 slice 3): `approveTenancyRequest`, the board's approval as one
  batch; a single list of named checks builds both the in-batch gate and the diagnosis, so the `409`
  message cannot drift from the condition enforced (`APPROVAL_REFUSAL_MESSAGES`).
- `roster/tenancy-invitation.ts` (#294 slice 4): `inviteTenant`, which issues and sends the claim link
  (`<BETTER_AUTH_URL>/tenant-invite?token=…`, 256-bit token, stored only as an HMAC) through the existing
  email/SMS senders. The insert re-checks both gates, Tenancy currency, an unclaimed tenant, the live
  approved contact and the caller's authority (`scope`: an owner's Lot Authority or `boardAccessSql`);
  3 sends a day per Tenancy (KV); earlier invitations are superseded only after a successful send, and
  a failed send deletes the row. `reinviteResponse` and `approvalInvitation` map the result for the routes.
- `roster/tenancy-claim.ts` (#294 slice 4): `claimTenantInvitation`, the one-batch claim behind
  `/api/verify/tenant-claim`, `spendClaimAttempt` (5 a day per Account), and `invitationForDisplay`, the
  read-only lookup `/tenant-invite` renders (a GET never consumes; mail scanners prefetch links).
- `roster/builders.ts`: the shared statement builders `normalizedContactValue`, `recordPerson` and
  `recordContactMethod`, used by approval and the admin roster routes so a Person or Contact Method is
  recorded one way. `normalizedContactValue` is for newly typed values only: it caps the length at
  `CONTACT_INPUT_LIMITS` (#483) and checks the shape, so it must never be run over a recorded
  Contact Method's value. A correction request's proposed value is new, so it is checked at
  submission and again at acceptance (#491). `roster/authority.ts` gained `authorityBranches` and `lotAuthorityBasis` (which
  Ownership gives the caller authority over a Lot, direct wins). `roster/reads.ts` carries
  `fetchMemberTenancies` and `fetchAdminTenancyRequests`.
- Client: `src/lib/invitation-token.ts` (the 43-char base64url token shape) and `src/lib/return-path.ts`
  (login, register and Google sign-in honour `next` only when it is exactly
  `/tenant-invite?token=<token>`, or, since #743, exactly `/admin` or a path under `/admin/` with
  its query (`adminReturnPath`, refusing `//`, a backslash, a scheme, a fragment and dot segments),
  so it is no open redirect); `src/lib/refusal-message.ts` (shows a
  JSON refusal's `message`, else the plain text); member `TenantClaimButton` (the `/tenant-invite` island);
  `maskContact` and `dayAfter` in `src/lib/format.ts`; `src/components/react/modalKeyDown.ts`
  (shared Escape/focus-trap handler for dialogs); admin `QueueDialog`/`RequestQueue` (the
  card-queue panels' decisions, drawn as the card queue with its decision dialog since #749:
  `QueueDialog` sits on the shared native `Dialog` and hands focus back to its opener on close;
  it carries Tenants' Approve and Refuse, and since #880 Review's Resolve, Compliance's redaction
  and Reports' Delete, its `confirmName` naming the record on the confirm button. `RequestQueue`
  emits the `admin-queue__*` cards Review and Compliance also wear, and `QueueSection` draws
  every section of the four card-queue panels); member `TenancyActions`,
  `TenancyRequestForm` and `useTenancyAction` (the `/tenants` page's islands).
- `roster/` and `verification/`: homeowner verification support. `roster/verification.ts` is the
  ADR 0022 phase 3c derived-mode Person matcher and confirm flow, `roster/identity.ts` is the
  shared Person Link creation/ending machinery behind `/api/verify/unlink` and
  `/api/admin/person-links` — including `contactProofStatements` (#600), the one writer of
  accepted contact proof (the `automatic_contact_proof` Person Verification, the Person Link and the
  `person_verified` event, all gated on the caller's consumed credential) that one-time-code
  confirmation and the Tenancy Claim (`roster/tenancy-claim.ts`) both batch; board
  `manualVerificationStatements` and the bootstrap keep their own writers —
  `roster/bootstrap.ts` is the first-System-Administrator bootstrap
  behind `POST /api/bootstrap/board`, and `roster/transfer-effects.ts` is the phase 3d (#220)
  transfer-time effects engine behind `/api/admin/roster-ownerships` and
  `/api/admin/roster-representations` (see [`http-endpoints.md`](./http-endpoints.md) and [`data-model.md`](./data-model.md)) — all four join the phase 3b roster writer machinery
  described below. `roster/authority.ts` is the #248 part 2 addition and the only definition of
  "this Person holds Lot Authority over this Lot" — Ownership, or Representation of an owning
  Organization, mirroring `board-consequences.ts`'s `qualifiesGuard` — exposed both as Drizzle
  readers (`fetchLotAuthority`, `fetchPersonAuthority`, `fetchLotAuthorityHistory`,
  `hasEverHeldLotAuthority`, `fetchLotAuthorityKeys`) and as the raw-SQL `lotAuthorityExists` fragment the casting
  predicates embed; a `day` of `null` asks "did this authority EVER exist", which is what lets the
  board's pickers still offer a former owner for a past occasion, while proxy use checks the
  meeting or election's own Association Day. `lotAuthorityCoversRecordDay` (#291, ADR 0024) shares
  `lotAuthorityExists`'s builder and additionally bounds the result to records dated on or after the
  start of the caller's own period of authority — the read condition Lot Records need and Lot
  Authority itself does not; see the `lot-records/` entry below.
  `verification/rate-limit.ts` holds the KV verification throttles, including per-Person and
  distinct-claimed-name limits, and the keyed daily counter (`dailyCount` /
  `incrementDailyCount`) that the roster's Tenancy invitation and claim caps share. Person
  verification lives in `roster/verification.ts`.
- `roster/ownership-transfer.ts` (#411) owns the read-only projected Ownership preview and
  atomic transfer command behind the existing roster-ownerships API. It reuses authority SQL,
  `board-consequences.ts`, `transfer-effects.ts`, and `AuditCorrelation`; it does not define a
  second access model. `roster/ownership-input.ts` shares evidence and substitution parsing with
  that route's existing actions. The browser contract lives in `src/lib/ownership-transfer.ts`.
- `payments/` (ADR 0025, #538): the online-payment rail. `provider.ts` is the provider seam, with
  the `PaymentProvider` interface and `NormalizedPaymentEvent`, ADR 0025's seven-type vocabulary.
  Nothing outside `payments/providers/` may name a provider. `registry.ts`'s
  `paymentProviderFor(env)` is the one "provider configured" predicate: the adapter
  `PAYMENTS_PROVIDER` names in `providers/index.ts`'s `ADAPTERS`, with `PAYMENTS_API_KEY` and
  `PAYMENTS_WEBHOOK_SECRET` both set, or `null` (not configured, which production is).
  `providers/stripe.ts` is the one adapter: plain `fetch` and WebCrypto with a pinned API version.
  Its `verifyAndParseWebhook` checks the `v1` signature over the raw body (five-minute tolerance)
  before parsing, maps the Checkout Session, dispute and refund events, and finds a dispute's or
  refund's session by listing sessions filtered by payment intent; a signed event it cannot read
  throws `UnreadableStripeEvent`. Its `createCheckout` opens a one-hour, one-line, neutrally named
  `usd` Checkout Session with an idempotency key per payment. It offers exactly a US bank account
  and a card through `allowed_payment_method_types` (the pinned version answers `400` to the older
  `payment_method_types`, #559) and sets Link's display to `never`, so Link adds no button or
  pay-later option of its own;
  its `retrievePayment` reads a session with its payment intent's latest charge and returns its
  settlement state as facts with stable ids (`reconciliation:<session>:<type>`), and its
  `listEventsSince` lists the mapped event types from an hour before the cursor (no cursor: the
  30 days Stripe keeps), oldest first, minting the listing's start time as the next cursor.
  `gate.ts` holds `paymentsStartable(site, env)` (the three flags and
  a configured provider), `paymentsReadable(site, env)` (#544: `officialMode`, `lotRecordsEnabled`
  and a configured provider, without `onlinePaymentsEnabled`, deciding whether `/lot-records`
  lists payments, whether the return page exists, and the refresh route's `404`) and
  `ONLINE_PAYMENTS_ENABLED_SQL`. `checkout.ts`'s `startPayment` is the
  only writer of a new `checkout` payment (the board's `board_applied` payments are `apply.ts`'s,
  below): it resolves the account's Person one consolidation hop to
  check Lot Authority (the initiator stays the account's own Person, since it records who acted), opens the provider's checkout under a payment id it mints, passing that payment's
  Payment Reference for the provider to print (#562), then writes the
  row with the provider's reference in one `INSERT … SELECT` that re-checks the flags and Lot
  Authority, so the row is never updated outside `apply.ts`. The shared amount bounds
  (`MIN_PAYMENT_CENTS`, `MAX_PAYMENT_CENTS`, `paymentAmountError`), the homeowner status labels
  (`paymentStatusLabel`, which reads a withdrawn payment as `Withdrawn` whatever its checkout status),
  `paymentInFlight` (`created` or `pending`) and `paymentReference(paymentId)` (#562: the Payment
  Reference every surface shows, derived from the id and never stored) live in
  `src/lib/payments.ts`.
  `lot-records/reads.ts`'s `fetchMemberPayment` is the scoped read behind the return page (#542),
  and `fetchMemberPayments(env, personId, associationDay)` lists, newest first, the payments
  `/lot-records` shows (#544): those on a Lot the caller holds today, each scoped to Lot Authority
  on its own Association Day (so a co-owner sees a fellow co-owner's and a buyer none of the
  seller's), in two statements because SQLite cannot tell which Association Day a stored instant
  fell on. Neither returns who started a payment.
  `refresh.ts`'s `refreshPayment(env, provider, payment, now)` is the refresh route's body (#544):
  it pulls only a payment still in flight, through `retrievePayment` and `applyPaymentEvent` like
  the daily job's pull, and at most once per `REFRESH_EVERY_MS` (a minute) per payment, claimed by
  `apply.ts`'s `claimPaymentPull` — a guarded `UPDATE` stamping `payments.updated_at` only when the
  payment was last touched at least that long ago, which changes no status and re-checks neither
  Lot Authority nor the flags, since the caller scoped the payment a moment before and ingestion
  never reads a flag.
  `webhook.ts`'s `handlePaymentWebhook` is the webhook route's body: `404` unconfigured, freeze
  `503`, unverified `400`, then each fact applied in its own batch, `500` on any failure so the
  provider redelivers. `setPaymentProviderForTests` is the test-only hook, and the fake it injects
  lives in `test/server/payments-fixtures.ts`. `apply.ts`'s `applyPaymentEvent(env, event)` is the
  application path and the only writer of the payment tables and of provider-sourced ledger rows.
  It decides from a read, writes the event, the projection, at most one entry and any exception as
  one D1 batch, and re-decides on a lost race. It dedupes per event and per effect, never lets a
  status move down, and opens exceptions for a mismatched amount, a non-USD currency and an
  unmatched payment. A withdrawal reverses exactly the payment's current credit (or, for less than
  it or with nothing credited, opens an exception and writes nothing); a reinstatement adds a new
  `payment` entry and resolves the withdrawal's exception as the system; a dispute opens an
  exception only; and a credit resembling a board-entered payment (same Lot and amount, within 14
  days before) is credited and flagged `possible_duplicate`. A report of an earlier withdrawal
  cycle, by the provider's clock, changes nothing. It never reads a site flag, because the ledger
  outlives the flags. It throws `InvalidPaymentEvent` for a fact no adapter should produce, storing
  nothing. Its `openStalePendingExceptions` opens `stale_pending` for a payment still `pending`
  ten days after it started, once per payment ever. (#539, #540, #541, #543)
  `apply.ts` also holds the board's two writes behind `/api/admin/payments` (#545), each keyed by
  the board's operation key as the id of the row it creates, so a retry is told apart from someone
  else getting there first. `resolvePaymentException` appends one resolution row.
  `applyUnmatchedPayment` applies an unmatched settled USD sale (`UNMATCHED_SALE_SQL`, which the
  board's queue reads too) to a Lot in three idempotent steps: a `board_applied` payment carrying
  the sale's reference, whose INSERT re-checks the Lot Records flags (the only payment write that
  reads them); the stored fact replayed through `applyPaymentEvent` as a `board` fact; and the
  exception resolved `applied_to_lot`. Applying again resumes an apply interrupted after its first
  step. `board.ts` is the board's read side, unscoped by Lot Authority because the caller passed
  `requireBoard`: `listBoardPayments`, `listOpenPaymentExceptions` (the queue, oldest first),
  `fetchBoardPaymentDetail` (a payment beside every stored fact, the ledger entries it wrote and
  every exception with its resolution) and `resyncBoardPayment`, the on-demand pull, which unlike
  the homeowner's refresh pulls in any status with no rate limit and writes only through
  `applyPaymentEvent`. `export.ts`'s `exportProviderEntries(env, { from, to })` is the
  treasurer's read-only CSV of provider-sourced ledger entries over a range of Association Days
  (#546), behind the route's `export` action: board-recorded entries are left out, amounts are
  built from integer cents, and every text cell is neutralized against spreadsheet formulas before
  RFC 4180 quoting. The board panel is `src/components/admin/PaymentsManager.tsx`, the
  **Payments** panel (`/admin/payments`) after **Dues ledger**, whose labels for exception reasons, resolutions, fact
  types, `via` and outcomes live in `src/lib/payments.ts`.
  `reconcile.ts`'s `reconcilePayments(env, now)` is the daily job's body (#543): silent with no
  provider configured and skipped during the write freeze, it applies the provider's events since
  the cursor in the `settings` row `payments_event_cursor` (`{provider, cursor}`; another
  provider's cursor is ignored), advancing it only when the listing and every fact in it were
  recorded; then pulls each of this provider's `created`/`pending` payments older than an hour,
  where a failed pull is named, the rest go on, and the cursor is not held; then opens
  `stale_pending`. Every fact goes through `applyPaymentEvent`, so one the webhook delivered is a
  duplicate.
- `lot-records/` (#291, ADR 0024; the admin `LotViolationsManager` panel shipped in slice 3, and
  slice 4 completed the feature with the homeowner-facing `/lot-records` page): `gate.ts` exports
  `LOT_RECORDS_ENABLED_SQL`/`lotRecordsEnabledInDb` (the mutation-boundary SQL fragment),
  `lotRecordsAvailable(env)` (the read-time check, called by `/api/admin/lot-violations`), and
  `lotRecordsVisible(site)` (the same answer for a caller that already holds a `SiteSettings` —
  `/lot-records` calls it directly off `Astro.locals.site` rather than re-fetching settings; the
  former now delegates to it), all requiring `officialMode` AND `lotRecordsEnabled` fail-closed.
  `reads.ts` holds the first Lot Record type's reads: `fetchMemberLotViolations`/
  `fetchMemberLotViolation` take a `personId` (never a caller-supplied lot list) and embed
  `roster/authority.ts`'s `lotAuthorityCoversRecordDay` in their `WHERE` clause, so a row the caller
  may not read is `null`/absent rather than filtered after the fact; their `MemberLotViolation`
  return shape lives here rather than in `src/lib/types.ts`, deliberately: it never selects
  `internal_note`, unlike the admin `LotViolationDetail` shape in `src/lib/types.ts` that does;
  keeping the two apart means an admin-only field can never leak by way of a shared type. Both
  reads, and the new `fetchMemberLotAddresses(env, personId, associationDay)` (the id-to-address
  map `/lot-records` renders against, holding no other roster PII), first resolve the caller's
  Person one hop through `COALESCE(consolidated_into_party_id, id)` via an internal `me` CTE,
  matching `derive.ts`'s `LOT_SQL` — see the consolidation-canonicalization note in
  [`roster-and-access.md`](./roster-and-access.md#lot-authority). `fetchAdminLotViolations`/
  `fetchAdminLotRecordEvents` are unscoped and board-only by construction, and are called by
  `/api/admin/lot-violations`'s `GET` (see [`http-endpoints.md`](./http-endpoints.md)). This is a
  separate scoping axis from `content/reads.ts`'s content tier — see
  [`data-model.md`](./data-model.md) and [`roster-and-access.md`](./roster-and-access.md).
  ADR 0025's dues ledger (#295 slice 1) adds a second pair here: `fetchMemberDuesLedger(env,
personId, associationDay)` returns each Lot's itemized entries from the caller's own period of
  authority plus an `openingBalanceCents` collapsing everything earlier — the running-figure rule
  ADR 0024 requires, so a caller with an earlier owner's history behind them still sees a whole
  balance rather than a partial one — and `fetchAdminLotDuesLedger(env, lotId?)` is the unscoped,
  board-only read carrying every column including `reference` and provider-sourced rows.
  `fetchMember*`/`fetchAdminLot*` is a naming convention the module now documents and
  `test/server/lot-records-reads-scoped.test.ts` actually asserts — every export's prefix is
  checked, not just its membership in one of the two lists — rather than only claiming it in prose.
  Slice 2 (#295, v1.2.11) added the write path, `src/pages/api/admin/dues-ledger.ts` (new route; see
  [`http-endpoints.md`](./http-endpoints.md)), which gives `fetchAdminLotRecordEvents` a second
  caller alongside `/api/admin/lot-violations`'s `GET`; `test/unit/lot-records-boundaries.test.ts`
  source-scans both routes' mutation statements for `LOT_RECORDS_ENABLED_SQL` so the flags re-check
  claimed above is proven, not just asserted by each route's `404` test. Slice 3 (#295, v1.2.12)
  added the board's admin panel, `DuesLedgerManager`, over that same route — see the `src/lib/`
  entries above for its helpers and `src/lib/money.ts`. Slice 4 (#295, ADR 0025) gives
  `fetchMemberDuesLedger` its second caller: `/lot-records` now renders each held Lot's balance and
  running ledger alongside its violations, reorganizing the page by Lot rather than by record type —
  the per-Lot section list is built from `fetchMemberLotAddresses` rather than from either record
  read, because both omit a Lot with nothing on it and a page driven by them would drop the home of
  a reader who owes nothing and has no violations.
- `documents/store.ts`: the one place a document is stored or deleted. `storeDocument` enforces the
  allowlist and 25 MiB cap, exact/near-duplicate checks, then R2 original, search twin, D1 insert
  through a batch (R2 objects removed if it fails); a caller's `alsoInBatch(documentId)` returns
  extra statements that commit or fail with the document, which is how the Drive import writes its
  `drive_imports` row. `nearMatches` is exported for the Drive preview. `deleteDocuments` deletes D1 rows first in one batch
  (optionally with a caller's extra statements), then R2 with one inline retry, and refuses with
  `document-cited` when evidence records cite a document. Used by `/api/admin/documents` and
  `/api/admin/duplicates`; the Drive import (#290 slice 3) also uses it. Wide IN-lists go through
  `db/chunked.ts` (`chunkedIn`, D1's 100-bound-parameter limit).
- `documents/sweep.ts`: `sweepR2Orphans(env, opts)`, the daily R2 orphan sweep (#442). Lists only
  `documents/` and `rag/`; a `documents/<id>/<name>` object is an orphan when no `documents` row has
  that exact `r2_key`, a `rag/<id>.md` twin when no row has that id; other keys are never touched,
  the hero photo's `site/hero/` copies (#742) among them. Objects younger than 7 days (R2 `uploaded`) are spared. It deletes only when the Worker var
  `R2_SWEEP_DELETE` is exactly `"true"`, as `cloudflare.config.ts` sets it; otherwise it only reports. When
  deleting it skips during the write freeze (freeze read before rows, both after the listing),
  deletes nothing and returns `over-threshold` past `ORPHAN_THRESHOLD` (50), deletes at most 100 per run, and throws past 20 list pages
  per prefix. Any code that uploads to R2 before writing its row (the import scripts) must run under
  the freeze for this reason.
- `site/hero-photo.ts` (#742): the home hero photo's server half. `inspectHeroPhoto` reads an
  upload's format and width through the `IMAGES` binding (null for a non-image or a type outside
  JPEG, PNG, WebP and HEIC), `convertHeroPhoto` makes the six copies (400, 800 and 1,200 px, AVIF
  and WebP; neither format keeps EXIF, and the binding applies the orientation first) and throws on
  any failure before anything is stored, `storeHeroCopies` writes them under `site/hero/<id>/`
  (removing its own partial set if a write fails) and `deleteHeroCopies` removes one photo's.
  `storedHeroPhotoId` reads the stored id raw, `swapHeroPhoto` compare-and-swaps the `site`
  settings' `heroPhoto` on it (seeding the defaults row first) and `editHeroPhotoText` changes the
  alt text and credit only while the id is still stored. None of them touches `heroPhotoMode`.
- `drive/`: the association's Google Drive connection (#290 slice 2, ADR 0027) — the site's first
  stored third-party credential. `config.ts` (`driveConfig`) returns null unless all five `DRIVE_*`
  secrets are set and the key decodes to 32 bytes; every route then 404s and the keepalive skips.
  `seal.ts` seals the refresh token (AES-256-GCM bound to account + key version) and signs the
  HKDF-derived HMAC OAuth state cookie and PKCE values. `oauth.ts` holds the redirect and scope
  constants; `google.ts` does token exchange, refresh, and revoke and checks the `id_token`
  issuer/audience. `connection.ts` (`mintAccessToken`, `markBroken`) is the only path to a usable
  access token and writes by compare-and-swap on `revision` plus the sealed value.
  `history.ts` records transitions in `setting_changes` (key `drive_connection`, with a
  `scheduled-job` actor sentinel). `keepalive.ts` is the daily cron job. Client side,
  `src/lib/drive.ts` reads `/api/admin/drive/status` and is the import client (picker-session,
  preview, import). Slice 3 adds `connection.ts` helpers (`touchLastUsed`, `noConnection`,
  `googleUnavailable`; `mintAccessToken` also returns `googleSub`) and `files.ts`: `getDriveFile`
  (metadata), `planFor` (export vs. download vs. refused, and the stored filename/title),
  `fetchDriveContent` (streaming, enforces the 10 MiB export / 25 MiB download caps),
  `DRIVE_FILE_ID` (shape check applied before any ID reaches a URL) and `MAX_FILES_PER_BATCH`.
  `src/lib/drive-picker.ts` is the browser adapter that loads Google's Picker script and opens it
  with the minted token; `src/components/admin/DriveImport.tsx` (below the panel's title and its
  Upload a document button in `DocumentsManager`, #750) drives pick, preview table, per-file
  import results, and "Import anyway".
- `http.ts`: `readJson` and `stringField` request-body helpers for admin writes.
- `ai/`: the board-only document assistant and report generator — `search.ts` (`retrieve`, library-wide
  Cloudflare AI Search/autorag retrieval, and `retrieveFrom`, the same query restricted to named
  documents' twins by an `or` of `filename eq <id>.md` filters — AI Search matches a twin by its
  bare name, without `rag/`; empty id list returns `[]` without searching; AI Search fails any `or` filter over 48 clauses, so ids are split into batches of `FILTER_BATCH = 40`, searched in parallel, and the best `limit` by score kept — a failed batch is logged and dropped, and it throws only when every batch fails; the shared `search()` call behind both retries a failed binding call once after `RETRY_DELAY_MS` (200 ms) before throwing `AiSearchUnavailableError`, and the retry warning logs only the first 200 chars of the error message, never the query or options), `pii.ts` (`buildPseudonymizer`, a reversible
  roster-based PII pseudonymizer with streaming de-anonymization), `sources.ts` (`toSources` maps
  retrieved chunks back to real D1 document rows for citations; `docIdFromFolder` extracts a
  document's uuid from either R2 key shape, `documents/<uuid>/…` or `rag/<uuid>.md`), `context.ts`
  (`buildExcerptContext`, shared by the assistant and the report generator: resolves chunks to real
  documents, drops orphan/empty chunks, and builds the pseudonymized, per-document
  `[Source N]`-numbered excerpt text), `anthropic.ts` (`getAnthropic`, Anthropic client + config
  guard), `assistant.ts` (`answer`, `loadRosterEntries` — the pseudonymization dictionary source,
  combining Person names and Contact Methods from the party roster (`people`, `contact_methods`)
  with `lots.address`, deduped
  by `(type, value)`; unfiltered by status/interval/void/consolidation so a former owner or an
  ended contact value already used in a document stays masked, redacted rows arrive `NULL` and are
  skipped, and Organization names are deliberately excluded from tokenized name matching (their
  contact methods are still masked) — see #233 and SECURITY.md — and the shared `claudeTextStream`/
  `ClaudeStream` streaming helpers; orchestrates retrieve (top 8, library-wide) plus `governingPassages` (top 4 from the `Governing Documents` category, run in parallel, governing passages not already present appended; the search query also carries the previous user question so follow-ups keep context) -> pseudonymize -> Claude generation ->
  de-anonymized streamed output), and `report.ts` (`planSubQueries`, a small Claude Haiku call that
  expands a freeform topic into 3-6 retrieval sub-queries from the pseudonymized topic and returns
  de-anonymized queries, degrading to a single query on any failure; `generateReport`, which uses a
  template's fixed sub-queries or a planned freeform topic, retrieves and pools/dedupes/caps chunks
  at 30, and streams one Claude Opus generation into a five-section governing-documents report.
  Per sub-query it also runs `governingPassages`, in parallel with the library `retrieve` calls;
  pooling puts governing passages first (best score first, at most 24), then library ones (best
  score first), deduped, capped at `REPORT_CONTEXT_CHUNK_CAP` = 30, so a report whose library search
  finds nothing can still be written from governing passages). `governing.ts` is the Governing
  Documents support shared by both: `loadGoverningDocuments` (D1 read of the category, ordered by
  title), `governingPassages` (`GOVERNING_PASSAGES = 4`; failure-tolerant — logs `[governing] ...`
  and returns `[]`), `governingCatalog` (the pseudonymized title list prefixed to the user
  message), `governingInstruction('question'|'topic')` (system-prompt line never to deny a listed
  document exists), and `uniqueChunks` (dedupe keyed on folder plus content).
