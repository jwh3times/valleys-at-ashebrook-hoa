### Added

- A library document can carry a Document Date and a Document Description (#732). The Document
  Date is the date the document itself carries, as exact as it allows: a year (`2023`), a month
  (`2023-03`) or a day (`2023-03-14`). The description is optional plain text of up to 300
  characters. Board admins write both on upload, on edit and per file in Drive Import; both start
  blank, and a Drive file's own dates are never used.
- The admin Documents list shows each document's Document Date, or "No Document Date", and sorts
  by Document Date newest first (undated last) or oldest first (undated first), so the blanks are
  easy to find and fill.
- A one-off, reviewed backfill for the imported library's Document Dates
  (`npm run docs:backfill-dates`). It proposes a date per undated document from its private search
  twin and its file name into a private review list, leaving disagreements and undated rows blank,
  and writes only the dates the owner has reviewed, only where a document still has none. No
  descriptions are backfilled. See SETUP.md §7.

### Changed

- `npm run corpus:import -- --commit` refuses while the library already holds documents, unless
  `--wipe` is given: re-importing over a loaded library would silently overwrite every board edit.
  SETUP.md §7 now warns that a wipe discards everything the board has written, Document Dates and
  descriptions included.
