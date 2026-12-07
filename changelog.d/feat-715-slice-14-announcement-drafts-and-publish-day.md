### Added

- Announcements can be drafts (#729). The board can save one with only a title and finish it later;
  a draft may leave its message, visibility and category blank, and a blank visibility never
  becomes Public on its own.
- Announcements can be scheduled. The board picks a later day, and the post goes up at midnight on
  that day, Raleigh time, with nothing more to do. Picking today publishes it at once.
- The admin editor offers each post's next steps: Save draft, Publish now or Schedule for a draft;
  Save, Publish now or Back to draft for a scheduled post; Save or Unpublish for a published one.
  The admin list shows each post as Draft, "Scheduled · Dec 5" or Published.

### Changed

- An announcement's date is now its Publish Day, set when it is published or scheduled, instead of
  a date the board types. Announcements posted before keep their date as their Publish Day.
- Drafts and scheduled posts appear nowhere outside the admin panel, not on home, Announcements or
  the content feed, not even for a board member. Saving a published post keeps its day;
  unpublishing it and publishing it again gives it a new one.
- Publishing or scheduling needs a message, a visibility and a category; a post missing one is
  refused. The editor's Visibility list now starts blank, like Category.
- `GET /api/content/announcements` names each post's day `publishOn` instead of `date`.
