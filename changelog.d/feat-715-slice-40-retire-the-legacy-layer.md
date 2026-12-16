### Changed

- The **Elections** and **Vote** pages span the window like every other page (#755), instead of
  sitting on a centred sheet. Each keeps its own width for its content.
- The admin **FAQ** panel takes the layout Announcements introduced (#755):
  - Its entries are listed in their home-page order beside the editor, or above it on a phone,
    each with its condition and its Up, Down, Edit and Delete.
  - Edit takes focus to the entry's question in the editor, rather than scrolling to the top.
  - Its public-content reminder, the note to keep the FAQ short and its messages are the site's
    standard message boxes.
- A `?edit=` link to a record a panel cannot open shows its notice as a warning rather than an
  error.

### Removed

- The pre-redesign stylesheet and its old colour names (#755). The site now has one styling
  system: the design tokens, the elements' own defaults, the shared components, the page
  templates and home's own styles.
