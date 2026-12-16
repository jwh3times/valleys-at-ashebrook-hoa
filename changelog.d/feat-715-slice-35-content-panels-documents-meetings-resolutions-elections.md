### Added

- **Search the admin Meetings, Resolutions and Elections lists** (#750), as Documents and
  Announcements already could, and filter Resolutions by status.
- The four panels keep their search and filters in the address (`?q=`, Documents' `?visible=`,
  Resolutions' `?status=` and Elections' `?view=` for Active or History), so a copied or refreshed
  link keeps the list as it was.
- A link ending in `?new` opens each of these panels' create form directly, as it already did for
  Announcements, and `?edit=` opens one record.

### Changed

- The admin **Documents**, **Meetings**, **Resolutions** and **Elections** panels take the layout
  Announcements introduced (#750):
  - A table of the records, each row's actions named with its title. On a phone each row becomes a
    card.
  - The editor stays closed until the panel's New or Upload button, or a row's Edit, opens it
    beside the table. Focus moves into it and back to what opened it, and deleting or repealing the
    record it holds closes it.
  - Documents' editor carries the Description and Document Date fields, and Drive import sits
    below the panel's head. The table sorts by Document Date from its column header, in place of
    the Sort by menu, and the visibility filter is a row of Visible to chips.
  - Meetings' editor carries the agenda, the attachment picker and the Calendar Entry picker, and a
    meeting's attendance and motions open below the table.
  - Resolutions show their status in a column rather than under status headings, and Adopt and
    Supersede open in the editor.
  - Elections' procedures are folded sections, and an election's details open below the table.
  - The audience field and column are **Visible to**, with Everyone, Homeowners and Board, and dates
    are written out.
- A Documents form that is missing something now says so as an error, not in the success colour.
