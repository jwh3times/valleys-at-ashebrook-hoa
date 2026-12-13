### Added

- A **Common questions** section at the foot of the home page (#744): short answers to what
  neighbors ask most, each opening in place like an accordion, with the first one open. It works
  with JavaScript off. Beside it, links to send a question and to the library's how-to guides.
  - It starts with six answers: setting up a homeowner account, where the covenants and rules are,
    asking before a fence or paint change, how board meetings work, and whether you can vote online.
  - An answer can link to up to two pages, such as the Governing Documents or Forms in the library.
  - Each answer can be shown always, only in Resident or Official mode, or only while live voting
    is off or on. So "Can I vote online?" gives the right answer whichever way the site is set.
- A **FAQ** panel in admin, under Content (`/admin/faq`). Board admins add, edit, reorder and delete
  the questions, and changes show on the home page at once.
  - The panel reminds the board that everything in the FAQ is public.
  - Above eight entries, it suggests combining or removing a few.
  - If two board admins reorder the list at the same time, the second is told the order changed
    and nothing is half-saved.
