### Changed

- The admin **Tenancy Requests** panel takes the redesign's card queue (#749):
  - Waiting requests sit under "Requests waiting", each a card with Approve and Refuse. A request
    whose owner's ownership has ended is marked with an amber edge.
  - Tenancies are listed as rows, each with a status dot and its actions.
  - Approve and Refuse open the decision dialog. It takes focus, keeps Tab inside it, and gives
    focus back to the button that opened it when it closes. Escape cancels it, except while its
    decision is being saved, when it stays open.
  - "Who is the tenant?" is a set of whole-row choices, and the refusal reason counts its
    characters against the 500 allowed.
- The admin **Review**, **Compliance** and **Reports** panels follow the same layout (#749):
  - Review shows open flags as cards, with resolved flags in a section of their own below.
  - Compliance's Refresh is beside its title, and the redaction form is a card. Cleanup tasks are
    queue cards above Redactions, and denials and integrity checks are lists.
  - Reports lists saved reports as rows with Open and Delete, offers the topic templates as cards,
    and gives the own-topic box a visible label. Delete on an open report is named with its topic.
  - Each panel keeps its own decision controls for now. Moving them onto the decision dialog is
    #880.
