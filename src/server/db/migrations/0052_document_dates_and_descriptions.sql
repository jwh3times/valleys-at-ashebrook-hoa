-- #732 (spec #715, #702): two optional, board-written fields on a document.
-- `description` is plain text of at most 300 characters (SQLite's length()
-- counts characters, as the admin routes do). `document_date` is the date the
-- document carries: a year, a month or a day, stored as `YYYY`, `YYYY-MM` or
-- `YYYY-MM-DD` and never padded, so the month and day ranges refuse a `00`
-- standing in for a part nobody knows. The CHECK is on the shape; the routes
-- also refuse a day the calendar lacks. Both are nullable with no default: a
-- blank field is NULL, never an empty string. Additive, so no rebuild; nothing
-- references the columns yet.
-- Apply BEFORE merging the code that uses it, as with 0042 and 0050: the admin
-- document list and every document write name both columns, so each fails
-- against a database that lacks them. The Worker before #732 does not name
-- them, so applying it early is harmless.
ALTER TABLE documents ADD COLUMN description TEXT
  CHECK (description IS NULL OR length(description) BETWEEN 1 AND 300);--> statement-breakpoint
ALTER TABLE documents ADD COLUMN document_date TEXT
  CHECK (
    document_date IS NULL
    OR document_date GLOB '[0-9][0-9][0-9][0-9]'
    OR (
      document_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
      AND substr(document_date, 6, 2) BETWEEN '01' AND '12'
    )
    OR (
      document_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
      AND substr(document_date, 6, 2) BETWEEN '01' AND '12'
      AND substr(document_date, 9, 2) BETWEEN '01' AND '31'
    )
  );
