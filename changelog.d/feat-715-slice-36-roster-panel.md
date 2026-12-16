### Added

- **Find a Lot on the admin Roster by its address or plat number** (#751), and open one Lot's
  record by itself.
- The Roster keeps its place in the address: the view (`?view=`), the chosen Lot (`?lot=`), the
  finder's words (`?q=`) and Add a lot (`?new`), so a copied or refreshed link opens the same
  record.

### Changed

- The admin **Roster** panel takes the Roster design (#751). Its five sections become three tabs:
  - **By lot:** a Lot's card with its Owners, each owner's Contact Methods and the Lot's earlier
    ownerships, and the ownership transfer form with its review.
  - **Parties** and **Representations:** the same lists as before, in the table and editor the
    other admin panels use.
- Each Contact Method form, and the button that closes it, names the owner and the method it acts
  on, so two open forms can be told apart.
- End is no longer offered on a Contact Method that has already ended, and Correct scope is not
  offered once a representation's end day has come: the server refused both.
