### Added

- A link ending in `?new` opens the admin **Lot records** and **Dues ledger** panels' entry form
  directly (#753), as it already did for Announcements. It opens nothing while Lot records is off
  or the panel's first read failed.

### Changed

- The admin **Lot records**, **Dues ledger** and **Payments** panels take the layout Announcements
  introduced (#753):
  - Each has a title with its primary action and a labelled filter in the toolbar.
  - Their records are tables that stack into cards on a phone. A row's void, reverse, history or
    payment detail opens in a row of its own below it.
  - Recording a violation and posting an entry happen in the editor beside the table.
- The **Dues** settings panel is a single form card, with its ways to pay under **Payment
  options**, and each remove button shows the words its name starts with.
- While a violation or ledger entry is saving, its button and the editor's close button are
  locked, so a save cannot close a form opened meanwhile. A draft survives a failed reload, and a
  correction names the row it came from even after the filter hides that row.
- Panel titles are written in sentence case: Lot records, Dues ledger, and Dues (was "Dues &
  Payment Info").
