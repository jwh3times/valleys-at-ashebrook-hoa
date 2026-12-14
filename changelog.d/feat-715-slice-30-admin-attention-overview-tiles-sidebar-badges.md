### Added

- A **Needs attention** row at the top of the admin Overview (#745): one tile each for tenancy
  requests waiting, open review flags, payment exceptions to resolve and identical documents, with
  its count and a link to the panel that clears it. A tile stands out while something waits and
  goes quiet at zero.
  - The payment tile appears only once a payment provider is set up.
  - Identical documents counts copies whose files match exactly and that the board hasn't yet
    marked as kept on purpose. Near-duplicates aren't counted.
- Count badges in the admin sidebar on **Tenants**, **Review** and **Payments**, on every admin
  page, so the board sees what waits without opening the Overview. A badge is hidden at zero, and
  a screen reader hears the link as, for example, "Review, 3 open".
- A **Coming up** list on the admin Overview, beside Quick actions: up to five dates in the next 60
  days, each linking to its panel.
  - Meetings at every visibility level, each marked "Agenda posted" or "Agenda not posted yet".
  - Election dates. A voided election is left out.
  - The dues due date, when the Dues settings text names one month and day, such as "Due January
    31 each year".
  - With nothing scheduled, it says "Nothing scheduled in the next 60 days".

### Changed

- The admin Overview now runs Needs attention, then Quick actions and Coming up side by side.
