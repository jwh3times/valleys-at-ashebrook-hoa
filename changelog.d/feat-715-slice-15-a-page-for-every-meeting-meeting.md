### Added

- Every meeting has a page, whatever its status (#730). A meeting reads Upcoming through its own
  date, Held from the next day, and Minutes approved once the board approves its minutes. Its
  notice — title, date, time, place and agenda — shows to everyone who can see the meeting, in
  every state.
- Meetings can carry an agenda. The board types one item per line in the meeting editor, and the
  meeting's page shows it as a numbered list as soon as it is saved.
- A meeting's page links the previous and next meeting of the same body ("← Previous: Oct 14",
  "Next: Dec 9 →"), skipping meetings the reader cannot open.
- A meeting whose minutes are approved says when ("Minutes: Approved December 9, 2026") and links
  the meeting that approved them, when the reader can open it. A Held meeting reads "Not yet
  approved".

### Changed

- `/meetings` lists upcoming meetings first, soonest first, then past meetings newest first, each
  marked Held or Minutes approved. Before, it listed only meetings whose minutes were approved.
- A meeting's summary, motions and votes, attendance and minutes still appear only once its
  minutes are approved, for a board member too; until then its page says the record appears
  there once they are. The motion count on `/meetings` waits for approval the same way.
- Meetings already set to Public or Homeowners while their minutes were still a draft become
  visible at that level, showing only their notice. New meetings still start as Board only.
