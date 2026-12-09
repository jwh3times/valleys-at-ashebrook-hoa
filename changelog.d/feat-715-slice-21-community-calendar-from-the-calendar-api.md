### Added

- The Community Calendar (#736). `/calendar` now shows the Association Calendar together with the
  site's own meetings and open elections, each at the visitor's access level. It has a month
  grid, the chosen day's items and an "Upcoming" list for the month, and it reaches six months
  ahead. A meeting shows only its title, day, time and place, and links to its page. An
  Association Calendar entry opens in place, with its details, its Google Meet link and a link to
  it in Google Calendar. "Add to Google Calendar" and "Subscribe in Apple or Outlook" add the
  calendar to your own app, and an "as of" line says how fresh the copy is. Without JavaScript, every month
  and day is a link.
- The site reads the Association Calendar from Google itself, every 15 minutes, and keeps a copy.
  When Google can't be read, the page says so and still shows the site's own meetings and
  elections. With no Association Calendar set up, the page shows the site's own records, or
  "Nothing scheduled yet", and no setup notice.

### Changed

- Visitors' browsers no longer contact Google for the calendar page, so Google doesn't learn who
  views it. `/privacy` says so.

### Removed

- The embedded Google Calendar on `/calendar`, and the `PUBLIC_GOOGLE_CALENDAR_TIMEZONE` setting
  only the embed used.
