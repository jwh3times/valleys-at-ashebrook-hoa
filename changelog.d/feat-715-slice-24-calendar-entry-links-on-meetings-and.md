### Added

- The board can link a meeting or an election to its entry on the Association Calendar (#739).
  The meeting and election forms in `/admin` have a new "Association Calendar entry" field that
  lists the calendar's entries on the record's date. For a new record, a day with only one entry
  has it chosen already, ready to confirm by saving. A link made while Google's Calendar API is
  unavailable, to an event imported from another calendar, may need choosing again later.
- A linked meeting or election now shows once on the Community Calendar, with its own title and
  page and Google's day, time, place and Meet link. On `/calendar` a linked meeting with a Google
  Meet link has a Join with Google Meet button. If the entry is later deleted in Google, the
  record shows from its own date and time again. A board-only meeting linked to a public entry
  still shows to everyone else only as the public entry.
- On a phone, the home page has a "Next up" card under the hero: the soonest upcoming meeting the
  visitor can see, how many days away it is, and buttons for its agenda (when it has one) and for
  adding it to your own calendar (when it is linked to its calendar entry). While the card shows,
  the hero's "next on the calendar" chip is hidden on a phone.
