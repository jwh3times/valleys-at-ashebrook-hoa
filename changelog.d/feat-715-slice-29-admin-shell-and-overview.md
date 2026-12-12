### Added

- A new admin home and one address per panel (#743). `/admin` now opens on an Overview: the day's
  date, whether Official mode and Live voting are on (each a link to its setting in Site Settings,
  where it is changed), and quick links to New announcement, Upload a document, Schedule a meeting
  and Record a resolution.
  - Every panel has its own address, `/admin/<panel>` (`/admin/announcements`,
    `/admin/site-settings`, …), so a panel can be bookmarked, shared or opened in a new tab, and the
    browser's Back button steps between panels.
  - The sidebar keeps its six groups as links, with the current panel marked. On a phone it opens
    from a Menu button. "Board" is now **Board service**, so it isn't mistaken for Board access.
  - The top of every admin page shows who is signed in, a link back to the site and Sign out.
  - A board admin who follows a link to an admin page while signed out is asked to sign in and
    then lands on that page, with email or Google alike.

### Changed

- With JavaScript off, an admin panel now says it needs JavaScript instead of showing nothing.
- After connecting or disconnecting Google Drive, the board admin is returned to Site Settings,
  and the Documents panel's Drive status links there.
- An old `/admin?section=…` link opens the Overview, and an old panel name in the address (such as
  `/admin/party-roster`) shows the not-found page.
- The admin area no longer has its own sign-in form: anyone without board access who opens an
  admin page is sent to the site's sign-in page.

### Fixed

- Announcements' "Pin to top" checkbox is a full-size target, easy to tap on a phone.
