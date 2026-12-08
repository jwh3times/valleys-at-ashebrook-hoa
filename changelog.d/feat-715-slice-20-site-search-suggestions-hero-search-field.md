### Added

- Search from the home page (#735). The hero, on a wide screen and a phone, now has a "Search the
  site" box that opens the results at `/search`. From two letters, it suggests up to six matches as
  you type, each with its kind. The arrow keys choose one, Enter opens it, and Escape closes the
  list. A screen reader hears how many suggestions there are. `/search` suggests the same way.
  Without JavaScript, both boxes are plain search forms.
- Popular searches. Under the home page's search box, and on an empty `/search`, a "Popular:" line
  offers a few words to start from, each a link to its search. The board sets up to five words of
  at most 24 characters each in Site Settings, and Site Settings refuses a blank or repeated word.
  Until the board changes them they are Fence, Budget and Minutes, and clearing them all hides
  the line. With JavaScript, a click fills the box and shows suggestions instead of leaving the
  page.
