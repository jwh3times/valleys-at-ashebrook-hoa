# Do the redesign's platform choices fit Workers Free?

Date: 2026-11-30  
Issue: [Do the map's platform choices fit Workers Free?](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/693),
a child of [UI redesign: City of Oaks](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/660)

Research only, not a design. Every Cloudflare page below was read on 2026-11-30 (the Markdown
form each page serves at `<url>/index.md`). The production measurements are read-only queries
run the same day: Workers Logs through the observability telemetry query API, and the GraphQL
Analytics API (`workersInvocationsAdaptive`, `d1AnalyticsAdaptiveGroups`,
`kvOperationsAdaptiveGroups`). Nothing was deployed or written. Statements marked
**Inference** are this document's reasoning, not something a Cloudflare page says.

## Bottom line

- **The documented 10 ms CPU limit does not describe what production already does.** Over
  the last 7 days, 18% of the Worker's request invocations (872 of 4,798) used more than
  10 ms of CPU. `/` has a median of 36 ms. Every daily cron run used 31 to 57 ms. Over
  29 days, none of these invocations ended `exceededCpu`. So either the account is not on
  Free, or Free's "built-in flexibility" is absorbing the overrun. The API cannot tell which
  (the subscriptions endpoint answers `403`). On the documented limit, the site does not fit
  Free **today**, before any redesign page is built, and the redesign adds server-rendered
  React islands on the heaviest pages.
- **Every other item fits Free as decided, apart from one gap in Site Search's D1 budget.**
  One client searching continuously at the decided 60 per minute would use up D1's
  5 million rows a day in about three hours. After that, every D1 query fails for the rest
  of the UTC day, including sign-in and admin.
- **Two Site Search details break on any plan.** These are D1 limits, not Free limits: a
  `LIKE` pattern can be at most 50 bytes, and a query can bind at most 100 parameters.
- **Workers Paid ($5 a month) is the simpler answer.** It removes the CPU question (30 s
  default per request) and the D1 exhaustion risk (rows past the included 25 billion a month
  cost $0.001 per million). This site's measured usage is far inside Paid's included
  allowances, so the bill would be the flat $5. Paid does not change the Images allowance,
  which is a separate product plan, and it does not need to.

## Verdicts

| Item                     | Fits Free as decided?                                                                                                                                                               | What has to change on Free                                                                                                                            | Is Paid simpler?                                                               |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| CPU, requests            | **No, on the documented limit.** Production already runs 18 to 36 ms median per page with no termination seen.                                                                      | Nothing reliable can be done: the base Astro and auth render is already above 10 ms. Relying on the undocumented flexibility is the only Free option. | **Yes.** 30 s default per request.                                             |
| CPU, crons               | **No, on the documented limit.** The daily cron runs 31 to 57 ms. The new `*/15` run is light (one fetch, a small JSON parse).                                                      | Split the daily jobs across invocations, or rely on the flexibility.                                                                                  | **Yes.** 30 s default for intervals under an hour, 15 min for an hour or more. |
| Cron trigger count       | **Yes.** Free allows 5 per **account**, and the account uses 3 (this Worker's one plus two on another Worker). Adding `*/15` makes 4.                                               | Nothing, but only one slot is left for the whole account.                                                                                             | Paid allows 1,000. Not needed for this.                                        |
| Rate Limiting binding    | **Probably.** No Cloudflare page restricts it by plan or prices it, but no page says it is on Free either.                                                                          | Confirm at the first deploy that adds `[[ratelimits]]`. The limit is per location and approximate.                                                    | Not needed for availability.                                                   |
| Images binding           | **Yes.** Binding calls are "Images Transformed", which Images Free includes (5,000 unique a month). An upload is 3 unique transformations, because format and quality are excluded. | Nothing. The Astro adapter already deploys an `IMAGES` binding on this Worker.                                                                        | No. Images is billed separately from Workers.                                  |
| KV                       | **Yes.** 100,000 reads and 1,000 writes a day. Production used no KV operations in 29 days.                                                                                         | The spec must say how `fetchedAt` is kept current (see [KV](#kv)).                                                                                    | Not needed.                                                                    |
| Subrequests              | **Yes.** 50 per invocation on Free, and a search needs about 6 to 10.                                                                                                               | Nothing.                                                                                                                                              | Not needed.                                                                    |
| D1 per-invocation        | **Yes.** 50 queries per invocation on Free. A search is 5 queries, or 1 batch.                                                                                                      | Nothing.                                                                                                                                              | Not needed.                                                                    |
| D1 rows read per day     | **Under normal use, yes; under abuse, no.** Use today peaks at 11,725 rows a day out of 5 million.                                                                                  | Something must cap total search rows, not only the per-IP rate (see [D1](#d1-and-site-search)).                                                       | **Yes.** Overage costs cents, and the site never goes dark.                    |
| D1 `LIKE` and parameters | **No, on any plan.** A 100-character query can break the 50-byte `LIKE` pattern limit and can break the 100-parameter limit.                                                        | Cap each word's length, and never `LIKE` the whole query. Bind each word once (`?NNN`), or cap the word count.                                        | No. These limits are the same on Paid.                                         |

## What production uses now

Measured read-only on 2026-11-30. Workers Logs runs at this Worker's 100% head sampling
(`[observability]` in `wrangler.toml`). The GraphQL figures are Cloudflare's adaptive
(sampled) counts.

### CPU per invocation (Workers Logs, `$workers.cpuTimeMs`)

| Scope (window)                 | Invocations | p10   | p50   | p90   | max   |
| ------------------------------ | ----------- | ----- | ----- | ----- | ----- |
| All `fetch` (7 days)           | 4,798       |       | 5 ms  | 25 ms | 85 ms |
| `GET /` (14 days)              | 213         | 15 ms | 36 ms | 58 ms | 83 ms |
| `GET /documents` (14 days)     | 15          | 9 ms  | 30 ms | 41 ms | 58 ms |
| `GET /calendar` (14 days)      | 16          | 3 ms  | 18 ms | 59 ms | 62 ms |
| `GET /announcements` (14 days) | 17          | 8 ms  | 24 ms | 55 ms | 72 ms |
| `GET /meetings` (14 days)      | 13          | 9 ms  | 23 ms | 54 ms | 61 ms |
| `GET /resolutions` (14 days)   | 15          | 7 ms  | 26 ms | 34 ms | 49 ms |
| `GET /elections` (14 days)     | 12          | 7 ms  | 23 ms | 35 ms | 40 ms |
| `scheduled` (7 days)           | 7           |       | 42 ms | 57 ms | 57 ms |

- Of the 4,798 `fetch` invocations in 7 days, 872 (18%) used more than 10 ms and 358 (7.5%)
  more than 30 ms. The overall median is low because most invocations are cheap (bot probes
  and API calls), not because the pages are.
- The seven daily cron runs used 57, 38, 50, 44, 34, 31 and 42 ms of CPU, all with outcome
  `ok`. Their wall time was 0.7 to 8 s, mostly waiting on D1 and R2.
- GraphQL `workersInvocationsAdaptive` over 29 days gives this Worker's status breakdown as
  `success` 17,310, `clientDisconnected` 60 and `responseStreamDisconnected` 10, with no
  `exceededCpu`. Its quantiles agree with the logs: p50 5.2 ms, p75 8.0 ms, p90 25.1 ms,
  p99 59.7 ms, p99.9 82.4 ms.

### Volume (GraphQL, 29 days)

- **Workers requests, whole account:** at most 2,650 a day, against Free's 100,000 a day.
  The limit is per account and shared with the account's other Workers.
- **D1 (`ashebrook-hoa`):** at most 11,725 rows read and 25 rows written a day, against
  5 million and 100,000.
- **KV:** no operations recorded on any namespace in the account. Only the sign-up
  verification counters use `env.KV` today (`src/server/verification/rate-limit.ts`).
- **Search corpus:** 444 `documents` rows. `announcements`, `meetings`, `resolutions` and
  `elections` are empty in production.

## Item by item

### CPU

**The limit.** "CPU time per HTTP request | 10 ms | 5 min (default: 30 seconds)" and "CPU time
per Cron Trigger | 10 ms | 5 min (default: 30 seconds) for intervals under 1 hour / 15 min for
intervals of 1 hour or more"
([Workers limits, CPU time](https://developers.cloudflare.com/workers/platform/limits/#cpu-time)).
Waiting on `fetch()`, KV or D1 "does **not** count toward CPU time". The same section says:
"Each isolate has some built-in flexibility to allow for cases where your Worker infrequently
runs over the configured limit. If your Worker starts hitting the limit consistently, its
execution will be terminated". It gives no size or window for that flexibility. A terminated
request returns Error 1102, and analytics shows the outcome `exceededCpu`. The page also
notes that "Heavier workloads that handle authentication, server-side rendering, or parse
large payloads typically use 10-20 ms."

**What the measurements say.** Every public page already has a median above 10 ms, and the
home page is at 36 ms. That is "consistently" by any reading, yet nothing was terminated in
29 days. **Inference:** one of two things is true, and the API cannot tell them apart:

1. The account is on Workers Paid after all, despite what
   [Confirm a key-only Calendar API read, Meet links, ical.js under workerd and the Workers plan](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/683)
   recorded. A person should look at the Workers plan in the dashboard (Workers & Pages >
   Plans, or Manage Account > Billing > Subscriptions).
2. The account is on Free, and the flexibility is generous at this traffic. That is
   undocumented, so it can change without notice. If it is tightened, the first sign would
   be 1102 errors on the home page.

**The redesign.** The redesigned pages add server-rendering of React islands to what is
already the heaviest render: the home calendar grid and announcement tabs on `/`, and the
documents library on `/documents`, which serializes every tier-visible document into the
island's props. That was decided in
[How each interactive part works without JavaScript](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/665).
**Inference:** this can only raise CPU per page. It cannot bring any page under 10 ms,
because the floor (the Astro render, the session and roster reads and the layout) is
already above it. The added cost cannot be measured before a slice is built: workerd
freezes its clocks inside an invocation, so a local run gives no CPU time, as
[the Workers plan spike](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/683)
also found.

**Crons.** The daily `0 7 * * *` run (six jobs in `src/server/scheduled.ts`) already uses
31 to 57 ms. The decided `*/15` run (one Calendar API fetch, a few KB of JSON, and a KV
write on change) is light. Its JSON parse cost no measurable CPU in the spike. On Free, the
daily jobs would have to be split across separate invocations to fit 10 ms each. Free's
five-trigger budget leaves no room for that (see below).

**On Paid** the limits are 30 s per request by default (up to 5 min), 30 s by default for
the `*/15` cron and 15 min for the daily one
([Workers limits](https://developers.cloudflare.com/workers/platform/limits/#cpu-time)).
Paid includes "30 million CPU milliseconds included per month"
([Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/#workers)).
This Worker used about 163,000 ms of CPU in 29 days, about 0.5% of that.

### Cron triggers

- "Number of Cron Triggers per account | 5 | 1,000"
  ([Workers limits, account plan limits](https://developers.cloudflare.com/workers/platform/limits/#account-plan-limits)).
  The [Cron Triggers page](https://developers.cloudflare.com/workers/configuration/cron-triggers/#limits)
  points there and gives no separate per-Worker limit.
- Read-only, from the Workers schedules API: this Worker has `0 7 * * *`. Another Worker on
  the same account has two triggers. That makes 3 of 5 today, and 4 of 5 with `*/15`.
- Several triggers on one Worker invoke the same `scheduled()` handler, and "`controller.cron`
  is the exact cron expression string from your configuration", so the dispatch decided in
  [Calendar source: Google Calendar, the site's own records, or both](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/669)
  works as described
  ([Scheduled handler](https://developers.cloudflare.com/workers/runtime-apis/handlers/scheduled/#handle-multiple-cron-triggers)).
- A trigger change "may take several minutes (up to 15 minutes) to propagate", and runs can
  be missed until then
  ([Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)).
- Cron runs are billed as ordinary requests and CPU
  ([Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)). The
  `*/15` run adds 2,880 requests a month.

**Verdict:** it fits Free, using the account's fourth of five slots.

### Rate Limiting binding

- Configured as `[[ratelimits]]` with `name`, `namespace_id` (a positive integer unique in
  the account) and `simple = { limit, period }`. `period` "Must be either 10 or 60". It needs
  Wrangler 4.36.0 or later, and the repository has 4.167.0
  ([Rate Limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)).
- "Rate limits are approximate and apply separately in each Cloudflare location. Requests can
  exceed your configured limit while counts update in the background." A strict limit needs
  a Durable Object (same page).
- **Plan availability is not stated.** Neither the binding page, the
  [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) page, the
  [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) page nor the
  [GA changelog](https://developers.cloudflare.com/changelog/2025-09-19-ratelimit-workers-ga/)
  restricts it to a plan or gives it a price. **Inference:** it is available on Free and
  free of charge, but this is unverified on this account. The first deploy that adds the
  binding is the practical test, and the build slice should check that its first
  production search returns a result rather than an error.
- The decided 60 a minute per IP protects the endpoint's latency. It does not protect the
  D1 daily budget (see [D1](#d1-and-site-search)).

### Images binding

- "Calls to the Images binding are billed as unique transformations: each unique combination
  of source image and parameters is billed only once per calendar month"
  ([Images binding](https://developers.cloudflare.com/images/optimization/binding/)).
- Images Free covers "Images Transformed", which is available on "Free and Paid plans", with
  "up to 5,000 unique transformations each month". Past that, "New transformations will
  return a `9422` error", and "You will not be charged for exceeding the limits in the Free
  plan". Paid is "$0.50 / 1,000 unique transformations / month" past the first 5,000
  ([Images pricing](https://developers.cloudflare.com/images/pricing/)).
- "Cloudflare excludes `format` and `quality` when determining whether a transformation is
  unique", so one upload is **3** unique transformations (400, 800 and 1,200 px), not 6
  (same page).
- The binding's `.input()` takes "image bytes up to 20 MB", matching the decided 20 MB upload
  cap ([Images binding](https://developers.cloudflare.com/images/optimization/binding/)). HEIC
  is a supported input, and "Image dimension, AVIF | 1,200 pixels"
  ([Images limits](https://developers.cloudflare.com/images/get-started/limits/)).
  **Inference:** a landscape photo 1,200 px wide is under that limit. A portrait upload's
  1,200 px copy would be taller than 1,200 px, and Cloudflare "will fall back to WebP or
  JPEG" for AVIF it cannot encode quickly. The slice should test a portrait input.
- **Already on this Worker:** the deployed Worker carries an `images` binding named `IMAGES`.
  `@astrojs/cloudflare` 14 adds it by default (`DEFAULT_IMAGES_BINDING_NAME`) for Astro's
  image service. Nothing in `src/` uses `astro:assets` today, so it has made no
  transformations. Any future `<Image>` would draw on the same 5,000 a month.
- **CPU:** the transformation runs in the Images service, not in the Worker. Parsing a
  multipart body of up to 20 MB with `request.formData()` does run in the Worker.
  **Inference:** that could pass 10 ms. Uploads are a few a year, which is the
  "infrequently" case the flexibility covers.

**Verdict:** it fits Free, and Paid changes nothing here. Images Paid is a separate
purchase, and the hero does not need it.

### KV

- Free: "100,000 reads per day", "1,000 writes per day" to different keys, and
  "1 per second" to the same key on both plans
  ([KV limits](https://developers.cloudflare.com/kv/platform/limits/)). "Daily usage limits
  reset daily at 00:00 UTC. If you exceed any one of these limits, further operations of
  that type will fail with an error"
  ([Workers pricing, KV](https://developers.cloudflare.com/workers/platform/pricing/#workers-kv)).
- Reads: one per `/` and `/calendar` request. That is a few hundred a day at today's traffic
  (`/` had 213 GETs in 14 days), plus 96 a day from the `*/15` cron comparing against the
  cached copy. Writes: only when the entries change. Production made no KV operations in
  29 days. The color-scheme cookie uses no KV.
- **A gap for the spec.** The decision in
  [Calendar source](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/669) has
  the cron write KV "only when the fetched entries differ", and has a page read that finds
  `fetchedAt` over 2 hours old refresh in `waitUntil`. **Inference:** if `fetchedAt` is
  written only on change, an unchanged calendar looks stale 2 hours after its last change.
  From then on, every page read starts a Google fetch, and maybe a KV write. Either the cron
  writes `fetchedAt` on every successful run (96 writes a day, about 10% of Free's 1,000), or
  the stale check reads a "last checked" value that the cron keeps elsewhere. Both fit Free.

**Verdict:** it fits Free.

### D1 and Site Search

- **Subrequests.** "Subrequests per invocation | 50 | 10,000", and a subrequest includes calls
  "to Cloudflare services like R2, KV, or D1"
  ([Workers limits, subrequests](https://developers.cloudflare.com/workers/platform/limits/#subrequests)).
  D1 has its own "Queries per Worker invocation" limit of 50 on Free, and "a `db.batch()` call
  counts as a single query against it"
  ([D1 limits](https://developers.cloudflare.com/d1/platform/limits/)). A search makes the
  session and roster reads, 5 kind queries (or 1 batch), one KV read for cached calendar
  entries, and the rate-limit call. The docs do not say whether `limit()` counts as a
  subrequest. That is roughly 6 to 10 in all. **It fits.**
- **Rows read per day.** Free allows "5 million / day". "When your account hits the daily
  read and/or write limits, you will not be able to run queries against D1", until 00:00 UTC.
  A row read is any row scanned, and a filter on an unindexed column "is still required to
  read (scan)" the rows
  ([D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)). Site Search's
  `%word%` `LIKE` scans every row of the five tables on each search: about 450 rows today,
  nearly all of them documents.
  - Normal use fits easily. Even 2,000 searches a day, counting each debounced keystroke of
    the suggestions, is about 1 million rows.
  - **Abuse does not fit.** One client held at the decided 60 a minute makes 86,400 searches
    a day. At about 450 rows each, that reaches 5 million rows in about 3 hours. After that,
    the whole site loses D1 (sign-in, admin and every page read) until 00:00 UTC. Because the
    limit is per location, a client that reaches several locations gets more than 60.
    **Inference:** the binding's 10 s and 60 s periods cannot express a daily cap.
  - **Options on Free:** add a second rate limit on a shared key (for example `search:all`,
    still per location) sized so the daily total stays well under 5 million; cache results
    per tier and normalized query in the Cache API (internal only, since the response stays
    `private, no-store`); or add an index that searches without scanning. **On Paid** the
    same abuse costs about $0.04 a day ("First 25 billion / month included + $0.001 / million
    rows"), and the site stays up.
- **A 50-byte `LIKE` limit, on any plan.** "Maximum characters (bytes) in a `LIKE` or `GLOB`
  pattern | 50 bytes" ([D1 limits](https://developers.cloudflare.com/d1/platform/limits/)).
  Site Search caps the query at 100 characters, which break it in two places:
  - one word longer than about 48 bytes, once `%…%` and `%`/`_` escapes are added;
  - the "title starts with the query" rank step, written as `LIKE 'query%'` over the whole
    query.

  **Fix:** cap each word (for example at 40 bytes, or drop longer words), and rank "starts
  with" using `instr(lower(title), lower(?)) = 1` or `substr`, never `LIKE`. The 50 is
  bytes, so non-ASCII letters count double.

- **A 100-parameter limit, on any plan.** "Maximum bound parameters per query | 100" (same
  page). Every word must match some field, so a query of n words over k fields binds n × k
  parameters if each occurrence is a separate `?`. Meetings have 4 indexed fields, so 26
  words would pass 100. **Fix:** bind each word once and refer to it by number (`?1`, `?2`)
  in every field's clause, or cap the word count (for example at 8).
- **A per-database size limit.** "Maximum database size | 10 GB (Workers Paid) / 500 MB
  (Free)" (same page). This is not affected by search.

## Recommendation

1. **A person confirms the Workers plan in the dashboard.** The CPU measurements are what
   Paid would show, or a Free plan whose flexibility covers the site's current rendering.
   Record the answer on this issue. If it is Paid, the conclusions of
   [Confirm a key-only Calendar API read, Meet links, ical.js under workerd and the Workers plan](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/683)
   that rest on 10 ms (the dropped ICS fallback) can be revisited. The Calendar API remains
   the better source either way.
2. **If it is Free, move to Workers Paid ($5 a month)** before the redesign's first page
   slice ships. That is the simplest way to make every item fit with room to spare. At this
   site's measured volume, nothing exceeds Paid's included usage, so the cost is the flat
   $5. It also covers the account's other Workers, because the plan is per account.
3. **On either plan,** Site Search's build slice adopts the `LIKE` and parameter fixes above,
   and the Community Calendar spec says how `fetchedAt` stays current.
4. **If the account stays on Free by choice,** Site Search needs a daily-budget guard
   (a shared-key limit or a result cache), and the daily cron should be watched for
   `exceededCpu`. Nothing else in the map changes.

## Measurement still needed

- **CPU of the redesigned pages.** It cannot be measured before they are built (workerd
  freezes clocks locally). After the first page slice deploys, rerun the per-path Workers
  Logs query: `$workers.cpuTimeMs` p50, p90 and max, grouped or filtered by
  `$workers.event.path`, with `$workers.eventType = fetch`. Compare it against the table
  above, and check `$workers.outcome` for `exceededCpu`.
- **The `*/15` cron's own CPU** after it ships (the same query, `$workers.eventType =
scheduled`).
- **The plan** (step 1 above): the API returns `403` on `/accounts/{id}/subscriptions` for
  this connection.

## Sources

- Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Workers pricing: https://developers.cloudflare.com/workers/platform/pricing/
- Cron Triggers: https://developers.cloudflare.com/workers/configuration/cron-triggers/
- Scheduled handler: https://developers.cloudflare.com/workers/runtime-apis/handlers/scheduled/
- Rate Limiting binding: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
- Rate Limiting GA changelog: https://developers.cloudflare.com/changelog/2025-09-19-ratelimit-workers-ga/
- Images binding: https://developers.cloudflare.com/images/optimization/binding/
- Images pricing: https://developers.cloudflare.com/images/pricing/ (dated 2026-10-19)
- Images limits: https://developers.cloudflare.com/images/get-started/limits/
- KV limits: https://developers.cloudflare.com/kv/platform/limits/
- D1 limits: https://developers.cloudflare.com/d1/platform/limits/
- D1 pricing: https://developers.cloudflare.com/d1/platform/pricing/ (dated 2026-10-30)
- Repository state: `wrangler.toml` (`[triggers] crons = ["0 7 * * *"]`, `[observability]`),
  `src/worker.ts` (`scheduled` delegates to `runScheduledJobs`), `src/server/scheduled.ts`
  (six independent daily jobs), `src/server/verification/rate-limit.ts` (the only `env.KV`
  user), and `node_modules/@astrojs/cloudflare` 14.4.9 (the default `IMAGES` binding).
