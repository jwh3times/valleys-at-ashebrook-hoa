### Added

- Site Search now finds entries on the Association Calendar (#740). An entry whose title holds
  every word of the search shows under the "Event" chip, dated the day it starts, and links to
  that day on `/calendar` with the entry in view. Only entries the Community Calendar shows are
  found, from the first of this month to six months ahead. A meeting or election linked to its
  entry is listed once, as the meeting or election; an entry linked to an election still open for
  voting is not found yet (#830). Search reads only the site's saved copy of the calendar, never
  Google, so it is as current as `/calendar`. With no calendar set up, search works as before.
