### Added

- A link ending in `?new` opens the create form of the admin **Proxies**, **Board service**,
  **Access** and **Board access** panels directly (#752), as it already did for Announcements.

### Changed

- The admin **Proxies**, **Board service**, **Access** and **Board access** panels take the layout
  Announcements introduced (#752):
  - Each has a title with one primary action: New proxy, New term, New access grant, or Promote an
    account.
  - Their records are tables that stack into cards on a phone. A panel with more than one table
    (an occasion's proxies, terms and offices, grants and person links) stands them in a column.
  - The editor opens beside the tables from the primary action or a row's action, and hands focus
    back when it closes.
- A form opened while an earlier save was still going keeps what was typed: a save closes the
  editor only while it still holds what was saved.
- Wording: Proxies' Property field and column are **Lot**, beside a **Grantor** column; Board
  access's button is **Promote to board admin**; Board service names a term's status and its badge
  the same way everywhere, and its Offices table says while it is loading.
