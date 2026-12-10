-- #739 (spec #715): a meeting or an election may name the Association Calendar
-- entry it is, so the Community Calendar shows the pair once. The value is the
-- Google entry id as the cached copy carries it (each instance of a recurring
-- series has its own). It is a soft link: Google owns the entry, nothing here
-- can enforce that it still exists, and a link to an entry that is gone or
-- cancelled only makes the record show from its own date. Nullable with no
-- default: an unlinked record is NULL, never an empty string. Additive, so no
-- rebuild.
-- Apply BEFORE merging the code that uses it, as with 0050 to 0052: every read
-- of a whole meetings or elections row names the column (the meeting page,
-- /elections, the admin panels), and so does the calendar's record read behind
-- home and /calendar, so each fails against a database that lacks it. The
-- Worker before #739 does not name it, so applying it early is harmless.
ALTER TABLE meetings ADD COLUMN calendar_entry_id TEXT
  CHECK (calendar_entry_id IS NULL OR length(calendar_entry_id) BETWEEN 1 AND 1024);--> statement-breakpoint
ALTER TABLE elections ADD COLUMN calendar_entry_id TEXT
  CHECK (calendar_entry_id IS NULL OR length(calendar_entry_id) BETWEEN 1 AND 1024);
