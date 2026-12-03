### Changed

- Buttons and form controls take the redesign's shape on every page, admin included: buttons are
  48 px pills, with 44 px row actions; text inputs and selects are 52 px with rounded corners, and
  text areas open at 120 px. Admin forms are taller until the admin slice (#743) reshapes them.
- Error, success and setup messages on public and member pages are one alert style with an icon of
  its own for each kind, so colour is never the only cue. Only a failure interrupts a screen
  reader; the rest are announced politely.
- The Pinned, Winner, Withdrawn, Repealed and Superseded labels are status badges: the word beside
  a coloured dot.
- The redesign's shared parts live in one place for the slices that follow: the component classes
  in `src/styles/components.css` (buttons, filter chips, fields, check and switch, the file
  picker, the data table) and the React wrappers in `src/components/ui/` (tier and status badges,
  alert, empty state, dialog, and tabs that work as an in-page list of sections without
  JavaScript).
