-- #728 (spec #715): every announcement has one Announcement Category, and
-- readers filter by it. The CHECK holds the keys `ANNOUNCEMENT_CATEGORY_KEYS`
-- in src/lib/types.ts lists, in the same order. The default files every
-- existing row under General, so no rebuild is needed; the admin route still
-- requires a category on every new post, so nothing new lands there by
-- default.
-- The Announcement drafts slice (#729) builds on this column. A draft may
-- leave its category blank, so #729 makes it nullable (keeping this CHECK for
-- every non-null value) in the table rebuild that `body` and `visibility`,
-- also NOT NULL, already need.
-- Apply BEFORE merging the code that uses it, as with 0042: /announcements,
-- the home preview and the admin write all read or write the column, so each
-- of them fails until it exists.
ALTER TABLE announcements ADD COLUMN category TEXT NOT NULL DEFAULT 'general'
  CHECK (category IN ('meetings', 'forms', 'community', 'general'));
