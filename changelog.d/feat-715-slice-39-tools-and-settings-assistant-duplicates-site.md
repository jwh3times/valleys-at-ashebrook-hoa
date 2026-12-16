### Changed

- The Document **Assistant** shows each answer in labelled parts (#754): **From the documents**,
  with its cited sources, and **General knowledge** for anything the documents do not say. The
  Assistant is now asked to write those two headings instead of marking general knowledge inline.
  - When no document matched the question, the whole answer is labelled General knowledge.
  - A part claiming the documents but citing none shows with no label rather than a wrong one.
- The admin **Assistant**, **Duplicates**, **Site Settings** and **Drive** panels take the Admin
  design (#754):
  - The Assistant shows the AI notice, the conversation as a log of bubbles with each answer's
    sources under it, and a question box. Enter sends, Shift+Enter starts a new line, and focus
    returns to the box when the answer is in.
  - Each group of duplicate documents is a table, with a Delete check named by the file's title and
    filename, and a View link.
  - Drive Import's preview is a table whose audience column reads **Visible to**.
  - Site Settings and the Drive connection card are form cards. Their switches are whole-row
    targets that show on only for a setting stored as exactly true, and Live voting says it needs
    official mode.
- The Drive connection card shows a failed Google outcome, such as a cancelled or wrong-account
  sign-in, as an error rather than as information.
