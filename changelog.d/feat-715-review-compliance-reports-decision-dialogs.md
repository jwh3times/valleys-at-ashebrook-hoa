### Changed

- The admin **Review**, **Compliance** and **Reports** panels take their decisions in the same
  dialog as Tenancy Requests (#880). Each dialog names the record it acts on, takes focus when it
  opens, keeps Tab inside, closes on Escape and hands focus back to the button that opened it:
  - Review's Resolve opens a dialog naming the flag, where the outcome is chosen. The choice is no
    longer on the flag's card, and Resolve in the dialog waits until one is picked.
  - Compliance's Redact permanently opens a dialog naming the person or contact method, with the
    warning that the redaction cannot be undone, in place of the browser's confirm box. An id of
    only spaces is refused with a message before the dialog opens, where before the server
    answered that it found no such record.
  - Reports' Delete, from the list or from an open report, opens a dialog naming the report, in
    place of the browser's confirm box. Delete stays unavailable while a delete is on its way.
