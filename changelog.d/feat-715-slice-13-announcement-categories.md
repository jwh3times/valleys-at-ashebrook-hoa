### Added

- Announcements now have categories (#728): Meetings, Forms, Community or General. Every
  announcement is in exactly one, and those posted before categories existed are filed under
  General. Each announcement shows its category as a badge on home and on Announcements.
- Announcements can be filtered by category, at `/announcements?category=<category>`, from a
  Category list beside the announcements (in the filters sheet on a phone). It offers only the
  categories the visitor can read something in, keeps pinned announcements first, and shows All for
  a category it does not know.
- Home's announcements have category tabs: All and each category the visitor can read something
  in, each showing its three newest. Without JavaScript the tabs are links; with it they switch in
  place and keep the address in step, and "See all" opens that category on Announcements. On a
  phone they are a row of chips that scrolls sideways.

### Changed

- The board chooses a category for every announcement: the editor's Category list starts on
  "Choose a category" and must be set before posting, and the admin list shows each
  announcement's category. A post with a missing or unknown category is refused.
- Filtered views of home and Announcements name their unfiltered address as the canonical page for
  search engines.
