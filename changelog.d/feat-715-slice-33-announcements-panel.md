### Added

- **Search and filter the admin Announcements list** (#748): a "Search titles" box and a
  Visible to filter (All, Everyone, Homeowners, Board) narrow the table as you type, with a count
  of what it shows. Both stay in the address (`?q=`, `?visible=`), so a copied or refreshed link
  keeps the list as it was.
- A link to `/admin/announcements?new` opens the New announcement form directly, and the address
  keeps `?new` while that form is open, as it already kept `?edit=` for a saved one.

### Changed

- The admin **Announcements** panel takes the redesign's layout, which the other admin panels will
  follow (#748):
  - A table with Status (Draft, "Scheduled · Dec 5" or Published), Category, Visible to and
    Publish Day columns, a Pinned mark, and Edit and Delete on each row. On a phone each row
    becomes a card, its title first.
  - The editor stays closed until **New announcement** or a row's **Edit** opens it beside the
    table, says what state the post is in, and closes from its close button. Focus moves into the
    editor and back to whatever opened it.
  - Each state's buttons are Save draft · Schedule… · Publish now for a draft, Save · Back to
    draft · Publish now for a scheduled post, and Unpublish · Save for a published one.
    **Schedule…** asks for a "Publish on" day after today instead of an always-visible date field.
  - The audience field is now **Visible to**, with Everyone, Homeowners and Board.
  - Pressing New announcement while a new one is open keeps what was typed.
- Deleting an announcement now says it was deleted, and a delete that fails says so instead of
  failing silently.
