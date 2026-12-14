### Added

- **Jump search** in the admin top bar (#746): a "Jump to a section or record" field, the first
  control after the skip link on every admin page. It finds admin panels by name, records of every
  kind and Lots by address, and suggests up to eight as you type. Without JavaScript it opens
  `/admin/jump`, which lists the same results.
  - Records cover documents, announcements, meetings, resolutions and elections, up to eight of each,
    including drafts, announcements not yet out and every visibility level. A chip marks each one
    still a Draft, Scheduled, Open or Void.
  - A Lot no longer active is marked Inactive.
  - People are never searched, so a resident's name never comes back.
- Links straight into a record's editor: a record found by jump search opens its panel with that
  record ready to edit, and the address follows the editor, so copying or refreshing it reopens the
  same record. A record that no longer exists leaves the list showing with "That record wasn’t
  found". An election that can no longer be edited says so instead.
- A Lot found by jump search opens **Lot records** filtered to that Lot, and the address keeps the
  filter as it changes.

### Changed

- The admin top bar now comes before the sidebar for the keyboard and screen readers. The sidebar
  still sits on the left.
