# Reading the association's Google Calendar on the server

Date: 2026-11-29  
Issue: [#668 — What reading the association's Google Calendar on the server takes](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/668)
(part of the [City of Oaks redesign map, #660](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/660))

Research only, not a design. Every source was read on 2026-11-29; where a page shows a "last
updated" date it is recorded in [Sources](#sources). Statements marked **Inference** are this
document's reasoning, not something a source says. Statements marked **Unverified** need a spike
against a test calendar before a spec relies on them. No real calendar ID, key or feed was read for
this research; the calendar is referred to only by its env var, `PUBLIC_GOOGLE_CALENDAR_ID`.

## Bottom line

- **Recommended: Calendar API v3 `events.list` with a server-held API key, `singleEvents=true`.**
  Google expands recurring events into instances itself ([S1]), so the Worker gets a bounded,
  already-expanded list for a `timeMin`/`timeMax` window and never runs RRULE or time-zone logic.
  Cost: one new secret (a Calendar-only API key) and enabling the Calendar API in a Google Cloud
  project, which is a human step.
- **Viable fallback: the public `basic.ics` feed plus `ical.js`.** It needs no credential at all,
  since the calendar is already public. `ical.js` 2.2.1 has no dependencies and imports no Node
  API, and it implements RFC 5545 recurrence expansion with overrides. But the feed is the whole
  calendar, so download and expansion grow with its history and cost Worker CPU on every refresh.
- **Quotas are irrelevant at this scale.** 10,000 requests/minute per project and 600 per user
  ([S2]); a refresh every 15 minutes is about 96 requests a day.
- **Cache the last good copy in KV, with no expiry, plus a `fetchedAt` stamp.** Refresh it from a
  cron or after a stale read; never put a Google call on the render path except when the cache is
  empty. KV is eventually consistent (up to 60 s or more to propagate, [S7]), allows 1 write per
  second per key, and the Free plan allows 1,000 writes a day across all keys ([S8]).
- **Privacy improves.** With the iframe gone, a visitor's browser no longer contacts Google on
  `/calendar`; Google sees only the Worker's own requests (a Cloudflare address, a `CF-Worker`
  header naming the zone, the key, the calendar ID) and no visitor data, provided the Worker builds
  a fresh request rather than forwarding the incoming one ([S10]). `/privacy`'s "The calendar page
  embeds a Google Calendar" sentence and the CSP's `frame-src https://calendar.google.com` would
  change in the same PR.
- **The existing Google credentials are not reusable.** The Drive Picker key is a browser key
  restricted to the site's origin; the Drive OAuth token holds `drive.file` only; the sign-in client
  holds identity scopes only. At most, the new key can live in the same Cloud project.

## 1. What the page does today

`src/pages/calendar.astro` reads `PUBLIC_GOOGLE_CALENDAR_ID` and
`PUBLIC_GOOGLE_CALENDAR_TIMEZONE` from `import.meta.env` (build-time, inlined by Astro) and builds
three URLs from them: the `calendar.google.com/calendar/embed` iframe, an "Add to Google Calendar"
link (`/calendar/r?cid=`), and the public feed
`https://calendar.google.com/calendar/ical/<id>/public/basic.ics`. With no ID set it renders a setup
notice. `src/middleware.ts` allows `frame-src https://calendar.google.com` for the iframe. The ID is
already public: it appears in the page's HTML.

## 2. The two ways to read events

### 2a. Calendar API v3 `events.list` ([S1])

`GET https://www.googleapis.com/calendar/v3/calendars/{calendarId}/events`

| Parameter      | What Google documents                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `singleEvents` | Default false. When true, recurring events are expanded into instances and the underlying recurring events are not returned. |
| `orderBy`      | `startTime` (ascending; only with `singleEvents=true`) or `updated`.                                                         |
| `timeMin`      | Lower bound for an event's **end** time; RFC 3339 with offset.                                                               |
| `timeMax`      | Upper bound (exclusive) for an event's **start** time.                                                                       |
| `maxResults`   | Default 250, maximum 2500; more pages via `nextPageToken`.                                                                   |
| `timeZone`     | Response time zone; defaults to the calendar's.                                                                              |
| `syncToken`    | Incremental sync; cannot be combined with `timeMin`/`timeMax`/`orderBy`; an expired token answers `410 Gone`.                |

The Events resource ([S3]) carries what a page needs: `summary`, `description` (may contain
HTML), `location`, `start`/`end` (`date` for all-day, `dateTime` + `timeZone` otherwise), `status`
(`cancelled` instances), `visibility`, `htmlLink`, `hangoutLink`, `conferenceData`, `attachments`,
and also `creator`, `organizer` and `attendees` with email addresses, which the site should never
fetch or render. A `fields=` projection keeps them out of the response entirely (**Inference**: the
standard Google API partial-response parameter; not re-read for this document).

**API key, no OAuth.** Google's general credential guide says an API key is for when you need to
"access publicly available data anonymously" ([S4]); the Calendar discovery document describes the
`key` parameter as "Required unless you provide an OAuth 2.0 token" ([S5]); and the Calendar scope
table has `calendar.events.public.readonly`, "See the events on public calendars" ([S6]). No Google
Calendar page says in one sentence that `events.list` on a public calendar works with a key alone.
FullCalendar's documented Google Calendar integration uses exactly that (an API key plus a calendar
ID, with the calendar public and "Share only my free/busy information" unchecked) ([S12]), which is
strong practical evidence. **Unverified** until a spike calls it against a test calendar.

**Restricting the key.** Google says "Unrestricted API keys are insecure" and recommends both an API
restriction (which APIs) and one application restriction (HTTP referrers, IP addresses, Android or
iOS) ([S9]). For a server key the useful one is the **API restriction to the Calendar API**, with the
key kept as a Worker secret. **Inference**: an IP restriction is impractical because a Worker's
outbound requests do not come from a fixed address the site controls, and a referrer restriction
is meaningless server-side.

### 2b. Public iCal feed + a parser

The feed works only while the calendar is public: "The iCal address only works if the calendar is
public" ([S11]). It takes no range parameters (**Inference**: Google documents none), so every
fetch is the whole calendar, and the Worker must:

- unfold lines (RFC 5545 §3.1: lines "SHOULD NOT be longer than 75 octets" and are folded with
  CRLF + whitespace) and unescape text;
- build each series' recurrence set: "gathering all of the start DATE-TIME values" from `RRULE`
  and `RDATE`, then "excluding any start DATE-TIME values specified by `EXDATE`" (§3.8.5.3,
  §3.8.5.1);
- replace overridden instances, which share the series `UID` and point at one occurrence by
  `RECURRENCE-ID` (§3.8.4.7);
- stop unbounded rules: with neither `UNTIL` nor `COUNT` "the RRULE is considered to repeat
  forever" (§3.3.10), so expansion must be cut at a window end;
- resolve `TZID`s through the feed's `VTIMEZONE` components, one of which "MUST be specified for
  each unique TZID parameter value" (§3.2.19).

### 2c. Workers-compatible parsers

Checked by downloading each package from npm and reading its published files:

| Package                 | Version, licence   | Runtime deps                          | Node APIs in shipped code                           | Recurrence                                                                                                                                                                  |
| ----------------------- | ------------------ | ------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`ical.js`** (Mozilla) | 2.2.1, MPL-2.0     | none ("ICAL.js has no dependencies")  | none found (`import()` hits are JSDoc type imports) | `Event.iterator()`, `RecurExpansion`, `relateException()` for `RECURRENCE-ID` overrides, `getOccurrenceDetails()`; `TimezoneService.register()` for the feed's `VTIMEZONE`s |
| `node-ical`             | 0.27.7, Apache-2.0 | `rrule-temporal`, `temporal-polyfill` | `node:fs`, `node:crypto`                            | via `rrule-temporal`                                                                                                                                                        |
| `rrule`                 | 2.8.1, BSD-3       | `tslib`                               | none expected                                       | RRULE only, no ICS parsing; last published 2023                                                                                                                             |

`ical.js` is the only one that both parses and expands without Node APIs. The repository already
sets `nodejs_compat`, so `node:crypto` would load, but `node-ical`'s `node:fs` file helpers make it
the wrong fit. **Unverified**: `ical.js` was not executed for this research (running the downloaded
package was not permitted in this session), so a spike should run a synthetic feed (weekly series,
an `EXDATE`, a moved instance) through it inside the Workers test pool.

### 2d. Which to choose

|                                           | API key + `events.list`                                          | Public `basic.ics` + `ical.js`                              |
| ----------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------- |
| Credential                                | New secret, Calendar API enabled in a Cloud project (human step) | None                                                        |
| Payload                                   | Bounded by `timeMin`/`timeMax`, `fields=` projection             | Whole calendar, grows with history                          |
| Recurrence                                | Google expands; matches what Google's own UI shows               | Worker expands; must be tested for DST, overrides, `EXDATE` |
| CPU per refresh                           | JSON parse of a small list                                       | Parse + expand the whole feed                               |
| Bundle                                    | No new dependency                                                | ~200 KB unminified library                                  |
| Failure if calendar set to free/busy only | Details hidden                                                   | Details hidden                                              |

**Inference**: the CPU line decides it on the Workers Free plan, where an invocation gets 10 ms of
CPU ([S13]); on Paid (30 s default) either is fine. The repository does not record which plan it
runs on.

## 3. Quotas and cost ([S2])

- 10,000 requests per minute per project; 600 per minute per user per project; sliding window.
- Exceeding them answers `403 usageLimits` or `429 usageLimits`; Google recommends truncated
  exponential backoff (`min(2^n + random ms, 32–64 s)`) with a retry cap.
- Standard Tier is free. A Scaled Tier gives a daily no-charge allowance of 1,000,000 2xx responses
  per billing account, with charges after it from 2027-04-01. One refresh every 15 minutes is about
  96 requests a day, so none of this binds.
- The Worker side: a Free-plan invocation may make 50 subrequests, Paid 10,000 ([S13]); a refresh
  makes one or two.

## 4. Caching in KV, and invalidation

**Shape (Inference).** One key, such as `calendar:events:v1`, holding
`{ fetchedAt, windowStart, windowEnd, events: [...] }` — already filtered to the display fields and
already expanded — written **without** `expirationTtl`, so the last good copy survives any outage.
Freshness is the reader's decision from `fetchedAt`, not KV expiry.

Facts it rests on:

- KV is "optimized for high-read applications" and suits data written "relatively infrequently"
  ([S7]).
- Changes "may take up to 60 seconds or more to be visible in other global network locations";
  negative lookups are cached too ([S7]). Reads take `cacheTtl`, default 60 s, minimum 30 s ([S7],
  [S8]).
- `expirationTtl` minimum is 60 s; concurrent writes to one key are last-write-wins; more than 1
  write per second to a key answers `429` ([S14]).
- Free plan: 100,000 reads and 1,000 writes a day; Paid: unlimited; values up to 25 MiB ([S8]). The
  site's `KV` namespace already carries verification counters, so a 15-minute refresh (96 writes a
  day) shares the Free write budget with them.

**Refreshing.** Two shapes, not exclusive:

1. **A cron.** `[triggers] crons` takes an array ([S15]); today it holds only the daily
   `0 7 * * *`, whose body is `runScheduledJobs` in `src/server/scheduled.ts`. A second expression
   (say every 15 minutes) would need the scheduled handler to tell the two apart; the cron docs
   document `controller.scheduledTime` but this read did not confirm a `cron` field on the
   controller ([S15]) — **Unverified**.
2. **Stale-while-revalidate on read.** `/calendar` reads KV; if `fetchedAt` is older than the
   window, it renders the stale copy and refreshes in `locals.cfContext.waitUntil(...)`, the way
   `src/pages/api/verify/request.ts` already defers work. Concurrent stale reads can each refresh;
   at this traffic that is harmless, and the last write wins.

**Invalidation.** Board edits in Google show on the site within the refresh interval plus KV's
propagation delay. An admin "refresh now" action would just run the refresh and overwrite the key.
Google's push channels (`events.watch`) were not examined; **Inference**: they need a verified
webhook endpoint and are not worth it for a calendar edited a few times a month.

The Cache API is not a substitute: its contents "do not replicate outside of the originating data
center" ([S16]), so each Cloudflare location would refetch from Google.

## 5. Failure modes: the page must still render

- **Never await Google on the render path when a cached copy exists.** Render from KV; refresh
  afterwards.
- **Empty cache (first deploy, or the key was deleted).** Fetch once with a short
  `AbortSignal.timeout(...)`; on timeout or error, render the page without events, keeping the
  "Add to Google Calendar" and "Subscribe" links and a plain "events could not be loaded" note.
- **Stale cache.** Render it, and say when it was last updated if it is much older than the window.
- **Google answers `403`/`429` (quota, bad key) or `404` (calendar made private or deleted).** Keep
  the last good copy; log the status (never the key); retry with backoff on the next refresh, not in
  a loop.
- **Calendar switched to "free/busy only".** Both paths lose titles and details ([S11], [S12]);
  events with Private visibility already appear to public readers only as "Busy" blocks ([S17]).
  The renderer should skip events with no title rather than print "Busy" rows. **Unverified**:
  exactly what the API and the feed return for a Private event on a public calendar.
- **Hostile or messy content.** `description` can contain HTML ([S3]); render it as text, or
  through an allowlist sanitizer. Never fetch or render `creator`, `organizer` or `attendees`.
- **The ID is unset.** Keep today's setup notice.

## 6. What Google receives, and `/privacy`

**Today.** Every visitor to `/calendar` loads the iframe from `calendar.google.com`, so Google
receives that visitor's IP address, browser details and, for anyone signed in to Google, their
Google cookies. `/privacy` covers it in one sentence: "The calendar page embeds a Google Calendar."

**Server-side read.** Google receives only the Worker's requests. Cloudflare adds a `CF-Worker`
header "set to the name of the zone which owns the Worker making the subrequest"; for a
non-Cloudflare origin the Worker controls the client-IP headers, and `CF-Connecting-IP` carries the
visitor's address only if the Worker forwards the incoming request's headers ([S10]). So the code
must build a fresh `fetch` with no incoming headers. Google then sees a Cloudflare address, the zone
name, the API key (which identifies the Cloud project) and the calendar ID, at the refresh
interval, independent of how many people visit.

**For `/privacy` (Inference).** If the iframe goes, replace the embed sentence with one saying the
site copies the association's public Google Calendar and Google does not learn who views it. The
"Add to Google Calendar" and "Subscribe" links stay as links the visitor chooses to follow. Google
stays a named provider (sign-in with Google, the Drive connection). The "Google user data" Limited
Use paragraph concerns data from residents' OAuth grants; an API-key read of the association's own
public calendar is not resident data. Removing `frame-src https://calendar.google.com` from the CSP
belongs in the same change, per AGENTS.md's rule that `/privacy` changes with what is sent to a
provider.

## 7. Are the existing Google credentials relevant?

No, except that the new key could live in an existing Cloud project.

- **`DRIVE_PICKER_API_KEY`** is handed to the browser as the Picker `developerKey`
  (`src/pages/api/admin/drive/picker-session.ts`) and is website-restricted to the site's origin and
  `https://docs.google.com/*` (`docs/specs/2026-10-18-google-drive-import-design.md`, P6 and the
  rollout list). A server call carries no matching referrer, and widening that key to the Calendar
  API would let anyone who reads it from the browser spend it on Calendar. A separate,
  server-only key restricted to the Calendar API is the right shape.
- **The Drive OAuth connection** (`src/server/drive/oauth.ts`) holds `openid`, `email` and
  `drive.file`. It has no Calendar scope, and adding one would reopen ADR 0027's consent and
  verification reasoning for no gain, since the calendar is public.
- **The sign-in client** (`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, `src/server/auth/index.ts`)
  requests identity scopes only and refuses anything else.
- **The ICS path needs no credential at all.**

What a slice would add (Inference): a secret such as `GOOGLE_CALENDAR_API_KEY` in
`src/ambient.d.ts` and `.dev.vars.example`, `npm run secrets:put`, and a private human follow-up to
enable the Calendar API and create the restricted key. `PUBLIC_GOOGLE_CALENDAR_ID` can stay as is:
it is already public.

## 8. Still open (for a spike or the map)

1. An API-key `events.list` call against a test public calendar: does it succeed, and are
   `hangoutLink`/`conferenceData` returned to a key-only reader? The page today promises a Meet
   link inside each online meeting's event.
2. `ical.js` under the Workers test pool on a synthetic feed (series, `EXDATE`, moved instance,
   all-day event, DST crossing).
3. Which Workers plan the site runs on (10 ms Free CPU versus 30 s Paid) — decides 2d.
4. Refresh shape: a second cron versus stale-while-revalidate on read, and the interval.
5. Whether `/calendar` keeps any Google embed (a month grid) or renders a server list only.

## Sources

- [S1] Google, Calendar API v3, Events: list —
  https://developers.google.com/workspace/calendar/api/v3/reference/events/list (no date shown)
- [S2] Google, Calendar API usage limits —
  https://developers.google.com/workspace/calendar/api/guides/quota (no date shown; cites quotas
  "as of May 1, 2026")
- [S3] Google, Calendar API v3, Events resource —
  https://developers.google.com/workspace/calendar/api/v3/reference/events
- [S4] Google Workspace, Create access credentials —
  https://developers.google.com/workspace/guides/create-credentials
- [S5] Google, Calendar API v3 discovery document —
  https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest
- [S6] Google, Calendar API scopes — https://developers.google.com/workspace/calendar/api/auth
- [S7] Cloudflare, How KV works — https://developers.cloudflare.com/kv/concepts/how-kv-works/
  (updated 2026-04-21)
- [S8] Cloudflare, KV limits — https://developers.cloudflare.com/kv/platform/limits/ (updated
  2026-10-30)
- [S9] Google Cloud, Manage API keys —
  https://docs.cloud.google.com/docs/authentication/api-keys
- [S10] Cloudflare, HTTP request headers (`CF-Worker`, `CF-Connecting-IP`) —
  https://developers.cloudflare.com/fundamentals/reference/http-headers/ (updated 2026-11-15)
- [S11] Google Calendar Help, Make your calendar public —
  https://support.google.com/calendar/answer/37083
- [S12] FullCalendar, Google Calendar integration — https://fullcalendar.io/docs/google-calendar
- [S13] Cloudflare, Workers limits — https://developers.cloudflare.com/workers/platform/limits/
  (updated 2026-11-25)
- [S14] Cloudflare, Write key-value pairs —
  https://developers.cloudflare.com/kv/api/write-key-value-pairs/ (updated 2026-11-24)
- [S15] Cloudflare, Cron Triggers —
  https://developers.cloudflare.com/workers/configuration/cron-triggers/ (updated 2026-11-18)
- [S16] Cloudflare, Cache API — https://developers.cloudflare.com/workers/runtime-apis/cache/
  (updated 2026-10-29)
- [S17] Google Calendar Help, Change the privacy settings for your events —
  https://support.google.com/calendar/answer/34580
- RFC 5545, Internet Calendaring and Scheduling Core Object Specification (iCalendar), §3.1,
  §3.2.19, §3.3.10, §3.8.4.7, §3.8.5.1, §3.8.5.3 — https://www.rfc-editor.org/rfc/rfc5545
- npm packages, read from their published tarballs on 2026-11-29: `ical.js@2.2.1`
  (https://github.com/kewisch/ical.js), `node-ical@0.27.7`, `rrule@2.8.1`
- This repository at `db1a8be`: `src/pages/calendar.astro`, `src/pages/privacy.astro`,
  `src/middleware.ts`, `src/server/drive/*`, `src/server/auth/index.ts`,
  `src/pages/api/admin/drive/picker-session.ts`, `src/pages/api/verify/request.ts`,
  `src/server/scheduled.ts`, `wrangler.toml`, `docs/specs/2026-10-18-google-drive-import-design.md`
