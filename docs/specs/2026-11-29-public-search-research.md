# Public search: tier-filtered keyword search in D1, or AI Search

Date: 2026-11-29  
Issue: [#666 — Public search: tier-filtered keyword search or AI Search](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/666)
(a research ticket under the redesign map, #660)

Research only, not a design. Every Cloudflare page below was read on 2026-11-29, and its own "Last
updated" stamp is recorded in [Sources](#sources). Statements marked **Inference** are this
document's reasoning, not something a source says.

## Bottom line

**Use (a): a keyword search in D1 over the titles and metadata of announcements, documents,
meetings and resolutions, filtered by tier in the same SQL query as the match.** Two facts settle
it:

1. **The fail-closed tier rule survives (a) unchanged and does not survive (b) as a filter.** Under
   (a) the search applies the predicates the list pages already use (`documentVisibleTo`,
   `visibleTiers`, `status = 'approved'`), read from the live rows on every request. Under (b) the
   tier would be a copy held in the AI Search index. That index is refreshed by a sync job that
   runs every 15 minutes at the fastest, so for up to one sync interval a document moved from
   `homeowner` to `board` would still match a homeowner's search.
2. **D1 supports FTS5, but the corpus is small enough that FTS5 is optional.** D1 lists FTS5
   (including `fts5vocab`) among its supported SQLite extensions. A plain `LIKE` scan over a
   neighbourhood-sized set of titles costs very little against D1's included reads. FTS5 adds
   ranking, stemming and prefix matching, at the price of a synced virtual table, triggers in a
   migration, and an export caveat (below).

(b) would also put a per-query bill behind an unauthenticated endpoint. AI Search billing begins on
**1 December 2026**: 1,000 semantic queries a month are included, then $0.75 per 1,000. The docs
document no rate limit the site could rely on to cap that.

## The question

From #666: should the hero search and the documents-library search for visitors and homeowners be
backed by **(a)** a keyword search in D1 over titles and metadata, filtered by tier in the SQL, or
**(b)** the existing AI Search instance (`ashebrook-ai-docs-search`), which only the board uses
today and which would need per-tier filtering over the `rag/` twins? It asks three things: whether
D1 supports FTS5 and its limits there, whether AI Search can filter by an attribute such as tier
(with its pricing and rate limits), and what each option does to the fail-closed tier rule.

## How tier filtering works today

- **Documents.** `fetchDocumentsFor` (`src/server/content/reads.ts`) filters with
  `documentVisibleTo(reader)` from `src/server/content/visibility.ts`. That is one SQL condition
  that the list and the download both use, "so they can never disagree about a document". It is
  `visibility IN visibleTiers(contentTier)`, with anonymous resolving to `visitor`. A tenant also
  gets Tenant-Visible documents (ADR 0028), but only while the tenant gate is on, "read inside the
  query, so turning it off takes effect on the next request".
- **Announcements, meetings, resolutions, elections.** Each `fetch…For` filters
  `inArray(<table>.visibility, visibleTiers(role))`. Meetings also require `status = 'approved'`
  unconditionally, even for a board caller. Resolutions also mask a predecessor or successor
  outside the caller's tier.
- **AI Search today.** `src/server/ai/search.ts` calls the legacy binding
  `env.AI.autorag(env.AI_SEARCH_INSTANCE).search(...)`. `retrieve()` passes **no filter at all**,
  so the index holds every tier and is safe only because its callers (`/api/admin/assistant`,
  `/api/admin/reports`) are board-only. `retrieveFrom()` already filters by document identity: an
  `or` of `filename eq <id>.md` clauses in batches of 40, because AI Search fails any `or` filter
  with more than 48 clauses (measured in production on 2026-10-20 and noted in the code; the docs
  do not state this limit).
- **No public search exists.** `src/pages/documents.astro` renders `DocumentsList` from
  `fetchDocumentsFor`. It has no query input.

## D1 and FTS5

- **Supported.** D1's SQL statements page: "D1 supports a subset of SQLite extensions … including:
  FTS5 module for full-text search (including `fts5vocab`)", along with JSON and math functions. It
  points to the workerd source for the full list.
- **Export caveat.** The import/export page's known limitations say: "Export is not supported for
  virtual tables, including databases with virtual tables". The workaround it gives is to drop the
  virtual tables, export, and recreate them. A changelog entry dated 2026-11-12 adds
  `dump_options.compatibility: "sqlite3_cli_only"` (and `wrangler d1 export --compatibility`), which
  includes virtual tables, but "You cannot import it back into D1." **Inference:** an FTS5 table
  makes `wrangler d1 export` either fail, or produce a dump that cannot be re-imported. That
  matters for any restore or local-copy procedure built on export. `docs/agents/migrations.md`
  already records that an export dump needs hand-splitting before it re-imports locally.
- **Limits that touch a search query** (D1 limits page): 100 bound parameters per query; a
  100,000-byte statement; a 2 MB maximum string or row; 30 s query duration; a 50 MB result size
  from 2026-11-04; 1,000 queries per Worker invocation on Workers Paid; 10 GB per database on Paid.
  None of these binds a title search. The page says nothing about FTS5 or virtual tables.
- **Cost** (D1 pricing page): rows read are 25 billion a month included on Paid, then $0.001 per
  million. Rows written are 50 million included, then $1.00 per million. "Indexes will add an
  additional written row when writes include the indexed column." **Inference:** a `LIKE` scan
  reads every row of the four tables on each search. Even 10,000 rows × 1,000 searches a day is
  about 300 million rows read a month, roughly 1% of the included allowance. An FTS5 index also
  adds rows written on every content edit, which is negligible at board-edit volume.
- **FTS5 shape, if chosen** (SQLite FTS5 docs; **Inference** for how it applies here):
  - Use an external-content table (`content=`), kept in sync by `AFTER INSERT/UPDATE/DELETE`
    triggers on each base table.
  - Use FTS5 only for `rowid` and `bm25()` rank, and `JOIN` back to the base table. Take every
    returned column, and the tier predicate, from the base table, so a stale index entry can never
    supply a title or a visibility.
  - Quote the user's input as FTS5 strings before `MATCH`. A raw `"`, `-`, `AND` or `NEAR` is query
    syntax, so passing it through gives an error instead of a result.
  - Shadow tables (`<name>_data`, `_idx`, `_content`, `_docsize`, `_config`) appear in
    `sqlite_master`. The existing schema tests check for specific names, so they should not trip,
    but `lint:migrations`, `verify:invariants` and the trigger syntax under Wrangler's statement
    splitter need checking in the slice that adds it.
- **The `LIKE` alternative.** Use a bound parameter with `%`, `_` and the escape character escaped,
  plus an `ESCAPE` clause. SQLite's `LIKE` is case-insensitive for ASCII only. Ranking would be
  hand-rolled (a title match before a category match, then date).

## AI Search: filtering, pricing, limits

- **Metadata filtering exists.** Built-in attributes are `filename`, `folder` and `timestamp`. The
  filtering page says filters are "applied before retrieval", with `$eq`, `$ne`, `$in`, `$nin` and
  range operators on the current API. The legacy AutoRAG format, which this repository uses, allows
  `eq`/`ne`/`gt…` and one level of `and`/`or`, with `or` restricted to `eq` on a single key.
- **Custom metadata (such as `tier`).** These shipped on 2026-03-23, up to 5 fields per instance
  (text, number, boolean, datetime). "Changing the schema triggers a full re-index of all
  documents." Filters match only "the first 64 UTF-8 bytes of each indexed string". For an R2
  source, "AI Search reads metadata from S3-compatible custom headers (`x-amz-meta-*`)" when it
  fetches the file during indexing. **Inference:** the `rag/<id>.md` twins would have to be
  rewritten with an `x-amz-meta-tier` header on every visibility change. A second field would be
  needed for Tenant-Visible. Neither can express "only while the tenant gate is on", which today is
  read inside the query.
- **Freshness.** Sync jobs run "every 24 hours by default", configurable from 15 minutes to 24
  hours. A manual sync can be triggered "at most once every 30 seconds", and a single file can be
  re-indexed. An instance with no searches for 31 days pauses its scheduled syncs. **Inference:**
  the tier filter is only as current as the last sync, so a downgrade (homeowner → board) leaks
  until the twin is re-indexed. That is fail-open for the length of the window, which breaks the
  rule that access is enforced server-side and fail-closed.
- **A fail-closed variant of (b), and its cost.** Compute the caller's visible document ids in D1
  at query time, then filter AI Search by those ids, as `retrieveFrom` does. That keeps the tier
  decision in D1. But it takes ⌈visible docs ÷ 40⌉ billed searches per user search (under the
  measured 48-clause limit), merges scores that are "close to comparable, not exactly" (the
  `retrieveFrom` comment), and still searches only documents. Announcements, meetings and
  resolutions are not in the index. **Inference:** the current API's `$in` might lift the clause
  limit, but that is undocumented, and moving off `env.AI.autorag` is its own change.
- **Pricing** (limits and pricing page): "AI Search billing begins on December 1, 2026." Every
  account gets 1,000 semantic and 1,000 full-text queries a month, 5 M ingestion tokens and
  10 GB-month storage. After that, semantic, vector and hybrid queries cost $0.75 per 1,000,
  full-text queries $0.10 per 1,000, ingestion $0.75 per M tokens, and storage $2.00 per GB-month.
- **Rate limits.** The limits page lists instances, files per instance, file sizes and included
  queries. It "lists no requests-per-second or other rate limits". **Inference:** a public search
  backed by (b) would need its own throttle (Turnstile or a Workers rate limit) to cap spend from
  bots, on top of the tier work.
- **Body text.** The `rag/` twins are whole-document text, and homeowner-tier documents (such as
  correspondence) can name residents. That is why the board assistant pseudonymizes before
  anything leaves for Anthropic (`SECURITY.md`). A public snippet from a twin would show that text
  directly to a homeowner, or to a visitor for public documents. Option (a), limited to titles and
  metadata, does not surface body text.

## What each option does to the fail-closed tier rule

|                                                     | (a) D1 keyword search                                  | (b) AI Search, tier as metadata                                  | (b′) AI Search filtered by D1-computed ids |
| --------------------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------- | ------------------------------------------ |
| Where the tier decision is made                     | The same SQL predicate as the list pages, on live rows | A copy in the index, as current as the last sync                 | D1, at query time                          |
| A visibility downgrade takes effect                 | On the next request                                    | After the next sync or single-file re-index (≥ 15 min scheduled) | On the next request                        |
| Tenant-Visible and its live gate                    | Reuses `documentVisibleTo` as is                       | Needs a second field, and cannot see the gate                    | Reuses `documentVisibleTo`                 |
| Hidden records (draft meetings, masked resolutions) | Reuses the existing `fetch…For` predicates             | Not indexed (documents only)                                     | Not indexed (documents only)               |
| Cost per search                                     | D1 rows read (negligible)                              | 1 billed query after 1,000 a month                               | ⌈visible docs ÷ 40⌉ billed queries         |
| Exposes body text                                   | No (titles and metadata)                               | Yes (chunks of twin text)                                        | Yes                                        |

**Inference for the design:** whichever engine (a) uses, write the search as one server function
per content type that composes the existing visibility helper with the match, rather than a second
copy of the tier logic. That keeps the guarantee that the list and the search "can never disagree"
about a record.

## Open questions this raises

- **Body-text search is out of scope for (a) and should be decided explicitly.** If the redesign
  wants "search inside documents" for homeowners, that is a separate decision. It involves resident
  names in snippets, a `/privacy` update, and either an FTS5 table over twin text (the same
  fail-closed shape) or (b′) with its cost.
- **AI Search billing starts 1 December 2026 for the existing board assistant too.** One assistant
  question already makes several searches (`retrieve` plus the `retrieveFrom` batches over the
  governing documents, and 3–6 sub-queries per report). Whether the 1,000 included semantic queries
  a month cover board use is outside #660, but it is now a real cost.
- **Search results page shape.** For the no-JS bar, a server-rendered `GET /search?q=` page is
  implied. Whether it is excluded from the sitemap and robots, and whether a hidden record's absence
  from results is enough (it never confirms existence, matching the 404 rule), belong in the spec.

## Sources

- Cloudflare D1, SQL statements — Supported SQLite extensions (last updated 2026-04-21):
  https://developers.cloudflare.com/d1/sql-api/sql-statements/
- Cloudflare D1, Import and export data — Known limitations:
  https://developers.cloudflare.com/d1/best-practices/import-export-data/
- Cloudflare changelog, "Export D1 databases with virtual tables" (2026-11-12):
  https://developers.cloudflare.com/changelog/post/2026-11-12-d1-export-virtual-tables/
- Cloudflare D1, Limits (last updated 2026-11-20): https://developers.cloudflare.com/d1/platform/limits/
- Cloudflare D1, Pricing (last updated 2026-10-30): https://developers.cloudflare.com/d1/platform/pricing/
- SQLite, FTS5 extension: https://www.sqlite.org/fts5.html
- Cloudflare AI Search, Filtering (last updated 2026-11-13):
  https://developers.cloudflare.com/ai-search/configuration/retrieval/filtering/
- Cloudflare AI Search, Metadata attributes (last updated 2026-11-13):
  https://developers.cloudflare.com/ai-search/configuration/indexing/metadata/
- Cloudflare AI Search, Metadata filter (legacy AutoRAG format):
  https://developers.cloudflare.com/ai-search/api/migration/autorag-filter-format/
- Cloudflare changelog, "Custom metadata filtering for AI Search" (2026-03-23):
  https://developers.cloudflare.com/changelog/post/2026-03-23-custom-metadata-filtering/
- Cloudflare AI Search, R2 data source (last updated 2026-11-13):
  https://developers.cloudflare.com/ai-search/configuration/data-source/r2/
- Cloudflare AI Search, Indexing (last updated 2026-11-18):
  https://developers.cloudflare.com/ai-search/configuration/indexing/
- Cloudflare AI Search, Limits and pricing (last updated 2026-11-17):
  https://developers.cloudflare.com/ai-search/platform/limits-pricing/
- Repository: `src/server/ai/search.ts`, `src/server/content/reads.ts`,
  `src/server/content/visibility.ts`, `src/pages/documents.astro`, `docs/agents/migrations.md`,
  `SECURITY.md`.
