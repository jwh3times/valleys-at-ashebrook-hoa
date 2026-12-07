-- #730 (spec #715, ADR 0031): a meeting's agenda, one plain-text item per
-- line, shown in its Meeting Notice at the meeting's tier as soon as it is
-- saved. Nullable with no default: a meeting with no agenda posted stores
-- NULL, never an empty string (the admin route turns a blank field into NULL).
-- Additive, so no rebuild; nothing references the column yet.
-- Apply BEFORE merging the code that uses it, as with 0042 and 0047: the
-- meeting pages, the admin meeting list and editor select `agenda`, so each
-- fails against a database that lacks it. The Worker before #730 does not name
-- the column, so applying it early is harmless.
ALTER TABLE meetings ADD COLUMN agenda TEXT;
