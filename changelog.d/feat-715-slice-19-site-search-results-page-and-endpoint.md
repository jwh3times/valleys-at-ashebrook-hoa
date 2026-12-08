### Added

- Site Search at `/search` (#734). One box finds documents, announcements, meetings, resolutions
  and elections: by title, and by a document's category and Document Description, an
  announcement's text, a meeting's kind, date and approved Meeting Record, and a resolution's
  number and text. Every word of the query must match. An exact title comes first, then titles
  that start with or contain the query, newest first on a tie, up to 50 results, each with its
  kind, date and a link to the record on its own page. A reader finds only what that record's list
  page already shows them, and a signed-out visitor is told that signing in finds more.
- The search page works without JavaScript, is kept out of search engines and the sitemap, and
  is never cached. The same results come as JSON from `/api/content/search?q=`.
- About 60 searches a minute are allowed from one address; past that, the page and the endpoint
  answer `429` and ask to try again in a minute. Queries are not stored.
- The 404 page links to Site Search.
