### Changed

- `docs/agents/migrations.md` says how to rebuild a table that others reference. The usual copy, drop
  and rename deletes or unlinks the rows that reference it, and the foreign key check afterwards
  looks clean. It also warns against ending a rebuild with `PRAGMA defer_foreign_keys = false`,
  which discards broken references instead of refusing them. `SETUP.md` now says to compare row
  counts before and after such a migration.

### Removed

- The unused `meetings.document_id` column, which Meeting Attachments replaced in v2.16.0 (#804).
  Migration `0055` rebuilds the `meetings` table without it and keeps every meeting and every row
  that references one. It can be applied before or after the deploy, but the site can't be rolled
  back past v2.16.0 afterwards without adding the column back.
