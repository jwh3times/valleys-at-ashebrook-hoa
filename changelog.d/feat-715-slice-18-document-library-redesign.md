### Added

- The document library at `/documents` is redesigned (#733). A search box in the page band narrows
  the list by title, category and Document Description as you type; a category column, grouped as
  Rules & governance, Money and Records, shows how many documents each category holds; and the
  list sorts Newest (by Document Date, undated last) or A–Z. Choosing a document opens a preview
  with its description, date, format and who it is visible to, beside the list on a wide screen,
  under its row on a narrower one, and full screen on a phone. Every search, category, sort and
  preview is a link that works without JavaScript; with it they act in place and the address bar
  keeps up.
- Each document shows its real file type (PDF, Word document, Spreadsheet, Text) and its Document
  Date ("2023", "March 2023", "14 March 2023"), or "Added <day>" when it has none. Open shows for
  PDF and text files, which now open in the browser; Download shows for every type. A meeting's
  attachments use the same file types and offer Open or Download the same way.
- The List pages' filters (`/announcements`, `/resolutions` and the library) show a count beside
  each option, a Clear link and a "Show N" button in the phone's Filters sheet, and a chip naming
  the active filter that removes it in one tap.

### Changed

- The library no longer has a tier filter or locked rows: it lists only what the reader may open,
  marks homeowner and board documents with a badge, and tells a signed-out visitor, or an account
  not yet verified, in one line what signing in or verifying would show.
- Home's resource cards open their library category as a filtered view (`/documents?category=…`)
  rather than a heading on one long page.
- Plain text and Markdown files are served to open in the browser, as UTF-8 plain text; Word and
  spreadsheet files still download.
