# Valleys at Ashebrook Association

The language used to describe the association's membership, governance, and records.

## Lots and ownership

**Lot**:
A durable association membership and voting unit with a permanent internal identity, linked to Owners through Ownerships. Its address may change without creating a new Lot; retirement occurs only when it permanently ceases to be an association unit, ends its Current Ownerships and derived Lot Authority, and preserves the Lot and all related history.
_Avoid_: Property, home

**Lot Address**:
The Lot's current, unique address used for display and lookup. It is mutable, is not the Lot's identity, and every change is captured by a Roster Change.
_Avoid_: Lot identity, property ID

**Plat Lot Number**:
The optional, source-verified label printed on the recorded plat for a Lot. It is unique within the roster, including retired Lots, and stays with the Lot through address and ownership changes. An unverified label remains blank; assignment or correction is an audited board action. It supplements the permanent internal Lot ID and is neither a sign-in Account nor a credential.
_Avoid_: Account number, generated Lot number

**Ownerless Lot**:
A non-retired Lot with no Current Ownership. It remains an association unit but is flagged for Board review and supplies no Member Access or Lot Authority until a Current Ownership is recorded.
_Avoid_: Retired Lot, inactive property

**Person**:
A durable human identity, independent of mutable names and Contact Methods. A Person may own Lots directly, represent an Organization, serve on the Board, and have at most one current Person Link.
_Avoid_: Account, user, person record

**Organization**:
A durable non-human ownership identity, such as an LLC, corporation, or trust, that may own Lots and act through Representatives.
_Avoid_: Person, Account

**Owner**:
A Person or Organization that holds or has held an Ownership. Owner identity remains durable after its Ownerships end and is never deactivated.
_Avoid_: Homeowner, resident, account

Public-facing copy is the exception: there "homeowner" names the audience and the content tier it unlocks ("Homeowner documents"), and "lot" names one specific property ("Lot 12"). The domain terms above stay in admin screens and docs.

**Duplicate Owner Consolidation**:
An explicit, audited correction used only when two Owner records represent the same Person or Organization. One Owner survives, the duplicate remains historically traceable to it, and their Ownerships, Contact Methods, Board Terms or Representations, Person Link, and history are preserved; distinct co-owners are never consolidated, and conflicting Person Links must first be resolved by a System Administrator without combining Accounts.
_Avoid_: Owner merge, owner deletion, automatic deduplication

**Contact Method**:
A current email address or phone number belonging to a Person or Organization, with at most one preferred value per channel. Each may have multiple Contact Methods; changes are captured by Roster Changes, and a value shared by multiple identities is not uniquely attributable for automatic verification.
_Avoid_: Lot contact, Account email, Ownership contact

**Account**:
An identity used by one Person to sign in to the site. An Account may have at most one current Person Link, through which its authority follows that Person's Current Ownerships and Representations; Accounts are never shared between Persons.
_Avoid_: Owner, Lot access

**Person Link**:
A time-bounded, verified relationship establishing that an Account represents a Person. Each Account and Person may have at most one current Person Link; the linked Account may end it, while a System Administrator or current Board Member with Board Access may end it with a reason, except that the last System Administrator's link cannot end. Ending removes derived authority and Access Grants, and a replacement requires Person Verification while all links remain auditable.
_Avoid_: Owner Link, Lot link, Account ownership

**Person Verification**:
Proof that an Account represents a specific Person, established through Automatic Person Verification, Manual Person Verification, or a Tenancy Claim.
_Avoid_: Ownership proof, Lot verification

**Identity Event**:
An immutable account of an accepted Person Verification or the creation or ending of a Person Link, including the acting Account or automatic cause and when it was recorded. Operational verification attempts, codes, and routine failed matches are not Identity Events.
_Avoid_: Roster Change, Access Event, verification attempt

**Automatic Person Verification**:
A process in which an applicant supplies a Lot Address and Person name without being shown the Lot's Owners, then proves control of a Contact Method uniquely attributable to the one matching individual Current Owner. Success creates a Person Link; organizational ownership, ambiguity, unavailable or shared contacts, and already-linked identities require manual review.
_Avoid_: Owner Verification, Lot verification, property verification

**Manual Person Verification**:
An audited decision creating a Person Link when Automatic Person Verification cannot do so. It may be approved only by a System Administrator or a current Board Member who holds Board Access, and records the approver and reason; authority for an organizational Owner additionally requires a Representation.
_Avoid_: Manual Owner Verification, manual Lot approval, role promotion

**Ownership**:
A non-proportional relationship between an Owner and a Lot whose first Association Day is inclusive and whose optional ending Association Day is exclusive. It records neither ownership percentage nor legal subtype; its first day may be unknown for legacy history, ended Ownerships are preserved, and reacquisition creates a new Ownership.
_Avoid_: Owner record, owner assignment, mapping

**Current Ownership**:
An Ownership whose effective period includes the current Association Day.
_Avoid_: Active owner, active ownership

**Current Owner**:
An Owner with a Current Ownership in the Lot being considered.
_Avoid_: Active owner, homeowner

**Representation**:
A time-bounded, audited authorization for a Person to act for an Organization without becoming an Owner, either organization-wide or limited to explicitly named Lots the Organization owns. An Organization may have multiple current Representatives with equal authority within their scopes; only a System Administrator or current Board Member with Board Access may create, correct, or end one, and Representatives cannot directly appoint others.
_Avoid_: Ownership, Account role, organizational contact

**Tenancy**:
A time-bounded relationship between a Person and a Lot that grants Tenant Access and nothing else: never Lot Authority, Member Access, or Board eligibility. It rests on one basis Ownership, the Current Ownership of the party that owns the Lot for the tenant, and ends when that Ownership ends, when its required end day arrives, or earlier when a current holder of Lot Authority over the Lot or the Board ends it. A renewal is a new, adjacent Tenancy.
_Avoid_: Lease, rental, tenant Representation

**Tenant**:
A Person with a Current Tenancy. A Tenant may also be an Owner of another Lot.
_Avoid_: Renter, resident, occupant

**Tenancy Request**:
A request by a current holder of Lot Authority to admit a named Tenant to the Lot until a stated end day. It is not a roster fact: only a System Administrator or a current Board Member with Board Access may approve it, which records the Tenancy as a Roster Change; until then, or once refused, it grants nothing.
_Avoid_: Tenant application, tenant registration

**Tenancy Invitation**:
A single-use link, good for 14 days, sent to the Contact Method the Board approved for a current or upcoming Tenancy so that the Person it names can make a Tenancy Claim. It is a credential rather than a roster fact: a newer one replaces it, it dies if that Contact Method leaves the roster, and a fresh one needs no new approval while that Person has no current Person Link.
_Avoid_: Tenancy Request, claim code, verification code

**Tenancy Claim**:
An Account's use of a live Tenancy Invitation to link itself to the Person the Tenancy names. Following the link is contact proof, so the claim is a Person Verification and creates the Person Link without the Lot Address and name matching of Automatic Person Verification. Opening the link consumes nothing, an Account already linked to that Person needs no claim, and one linked to a different Person cannot make one.
_Avoid_: Tenant verification, tenant sign-up, tenant approval

**Lot Authority**:
Equal authority held by every individual Current Owner and every current Representative of an organizational Current Owner to act for a Lot, with no primary-person hierarchy. When an occasion permits one controlling action per Lot, the first valid action controls unless that kind of action remains revocable or correctable under its own rules.
_Avoid_: Primary owner, account ownership

**Association Member**:
An Owner with at least one Current Ownership. An Association Member may be a Person or Organization.
_Avoid_: Homeowner, resident, member user

**Association Day**:
A calendar date interpreted in the association's local time zone, America/New_York.
_Avoid_: UTC date, timestamp

**Effective Day**:
The Association Day on which a roster or Board-service fact became true in the real world. It may precede when the fact is recorded, but an anticipated Ownership is not recorded before it becomes effective.
_Avoid_: Recorded date, creation date

**Recorded At**:
The precise instant when the system learned or recorded a fact, distinct from its Effective Day. A backdated change affects current access when recorded, while preserving its real-world Effective Day and flagging intervening activity for review rather than silently erasing it.
_Avoid_: Effective date, Association Day

**Review Flag**:
A durable indication that a roster, identity, Board-service, or access change may require a human to inspect an affected fact or intervening action. It does not itself invalidate or rewrite that fact or action, and its opening and resolution are preserved through Review Events.
_Avoid_: Automatic rollback, deletion marker

**Review Event**:
An immutable account of opening or resolving a Review Flag, linked to the change that caused the review and recording who or what acted and when.
_Avoid_: Review note, mutable status

**Roster Change**:
An immutable account of a creation, correction, consolidation, retirement, or ending involving a Lot, Person, Organization, Ownership, Representation, Tenancy, or Contact Method. Only a System Administrator or current Board Member with Board Access may accept such a fact, recording its Effective Day, reason, supporting reference, actor, and Recorded At, except that a current holder of Lot Authority may end a Tenancy of that Lot; member-submitted information remains a request until accepted.
_Avoid_: Ownership change, mutable audit row

**Roster Redaction**:
An exceptional, System-Administrator-only removal of a specific Person-name or Contact Method value from authoritative and directly derived roster storage when required by law or binding policy. It preserves an immutable account of what category was redacted, who authorized and performed it, when, and why, without retaining the erased value. Independently authored governance records, correspondence, external systems, and backups follow their own legally governed removal or retention processes.
_Avoid_: Roster correction, record deletion, global string erasure

## Board service and access

**Board Term**:
A period during which an eligible Person serves on the Board and is qualified by one named Lot. Its first day is inclusive, its scheduled ending day is exclusive, and a separate actual ending day preserves an early end. Two Board Terms may never overlap for the same Person or the same Board-Qualifying Lot, so a Person has at most one current Board Term and a Lot qualifies at most one current Board Member; adjacent Terms are valid, which is how a renewal or a successor is recorded.
_Avoid_: Board role, access role

**Cancelled Board Term**:
A Board Term withdrawn before its first day, so no service ever occurred. It is distinct from an early ending, which records service that really happened, and from a Voided Board Term, which records an entry that was never a fact.
_Avoid_: Actual Term End, voided Term

**Voided Board Term**:
A Board Term recorded in error and therefore never true. It is preserved and auditable but is excluded from Board composition, from overlap rules, and from every derivation of authority, and any action recorded during its apparent period is flagged for review rather than erased.
_Avoid_: Deleted Term, Cancelled Board Term

**Scheduled Term End**:
The exclusive Association Day on which a Board Term was expected to end when authorized. It remains preserved if service ends early.
_Avoid_: Actual Term End, overwritten end date

**Actual Term End**:
The exclusive Association Day on which Board service ended earlier than scheduled because of resignation, eligibility loss, or another recorded cause.
_Avoid_: Scheduled Term End, correction date

**Board Office Assignment**:
A time-bounded assignment of one Board Office to a Board Member within a single Board Term. A Board Member may hold at most one office at a time, each office may have at most one current holder, and office changes within a Term preserve continuous Board service. It never carries across into a later Board Term: because the Board appoints its own officers, a renewed Term requires a fresh appointment.
_Avoid_: Board Term, access role, mutable title

**Board Office**:
One of the Board's three named offices: President, Vice President, or Secretary/Treasurer. Secretary and Treasurer are one combined office, as the bylaws provide. Fourth and fifth Board Members serve without a Board Office.
_Avoid_: Access role, Board membership, separate Secretary and Treasurer

**Board Composition Rule**:
The requirement that the Board consist of three to five current Board Members, with its three Board Offices filled by different Board Members. Only current Board Members count toward it; a scheduled Board Term does not. A noncompliant period remains recordable and auditable but is prominently flagged until corrected.
_Avoid_: Access limit, Account count

**Board-Qualifying Lot**:
The one Lot named by a Board Term as the source of the Person's eligibility. For a Representative it must fall within the Representation's scope; a Lot may qualify only one current Board Member, and an eligible substitute may be named only through an audited Board Service Change, never automatically. Requiring one is a deliberate Association practice rather than a bylaws requirement: the bylaws set no eligibility qualification for Board service at all.
_Avoid_: Owned Lot, represented Lot, Board seat

**Board Member**:
An eligible Person serving in a current Board Term.
_Avoid_: Board user, administrator

**Board Service Change**:
An immutable account of a creation, correction, substitution, or ending involving a Board Term or Board Office Assignment, including who made the change and when it was recorded.
_Avoid_: Updated term, mutable audit row

**Access Grant**:
Authorization for an Account with a current Person Link to use a protected part of the site, separate from the Person's association status or service history.
_Avoid_: Board Term, Ownership

**Member Access**:
Access automatically available to an Account linked to a Person who is an individual Association Member or a current Representative of an organizational Association Member. It follows Current Ownership and Representation rather than an Access Grant and ends when the Person loses their final qualifying relationship, without ending the Person Link.
_Avoid_: Homeowner role, member role

**Tenant Access**:
Read-only access available to an Account linked to a Person with a Current Tenancy whose basis Ownership is current: the public site plus Tenant-Visible Documents. It follows the Tenancy rather than an Access Grant, and it confers no Member Access.
_Avoid_: Tenant role, resident access, homeowner access

**Board Access**:
An Access Grant allowing an Account linked to a Person with a current or scheduled Board Term to use the Board's administration surfaces. It is revoked when that qualifying term ends or is cancelled, never resumes automatically after a later term, and may otherwise be granted or revoked by a System Administrator or by a current Board Member who holds Board Access.
_Avoid_: Board membership, Board Term

**System Administrator**:
An Account holding System Administration Access. A System Administrator need not be an Owner or Board Member.
_Avoid_: Board Member, officer

**System Administration Access**:
An Access Grant containing all Board Access capabilities plus protected technical capabilities. It may be held by an Account that is not linked to an Owner, may be granted or revoked only by a System Administrator, and cannot be revoked from the last System Administrator.
_Avoid_: Board Access, Board membership

**System Administrator Bootstrap**:
A one-time, deployment-authorized grant establishing the first System Administrator for an Account with a current Person Link. It permanently becomes unavailable once any System Administrator exists and cannot create Ownerships, Board Terms, or other association facts.
_Avoid_: Board bootstrap, permanent backdoor

**Access Event**:
An immutable account of a privileged access grant, revocation, or denied attempt, including the acting Account or automatic cause and when the event occurred. Automatic consequences remain linked to the initiating change.
_Avoid_: Access change, mutable audit row

## Lot records

**Lot Record**:
A record whose audience is the parties holding Lot Authority over one Lot, plus Board Access — a Dues Ledger Entry or a violation, not a shared association document. Its audience is the Lot, never a named Person: co-owners and an Organization's Representatives all see the same record, and nothing on this surface can be addressed to one of them privately. Access follows the roster on every request rather than a stored permission, so it begins and ends with Lot Authority; detail is limited to records dated within the reader's own period of authority.
_Avoid_: Owner record, homeowner data, private tier, fourth tier

**Lot Record Event**:
An immutable account of a Lot Record being created, moved between states, or voided, recording the acting Account, the reason, and when. Only a violation has states to move between or a void to record; a Dues Ledger Entry can only ever be created. Reading a Lot Record is not an event; a bulk export of Lot Records is.
_Avoid_: Record history, mutable audit row

**Voided Lot Record**:
A violation recorded in error and therefore never true. It is preserved and remains visible to the Board, and it disappears from the Lot's own surface; nothing about a Lot Record is hard-deleted, and a correction that is not an error is a new record rather than an edit of the old one. Only a record type that has a void may be voided: the dues ledger has none, and its correction is a Reversal.
_Avoid_: Deleted record, closed record, voided ledger entry

**Dues Ledger Entry**:
One posting against a Lot's dues, in signed integer cents, of one of four kinds: a charge, which is positive; a payment, which is negative; an adjustment, either sign, for a real-world credit or debit such as a board-approved waiver; and a Reversal. Entries are appended and never edited or deleted.
_Avoid_: Transaction, invoice, dues record, dues balance

**Balance**:
What a Lot owes, derived on every read as the sum of its Dues Ledger Entries and never stored, so no figure can drift from the entries it came from. A positive Balance is owed and a negative one is a credit.
_Avoid_: Balance column, amount due, running total

**Opening Balance**:
The sum of every Dues Ledger Entry posted before the reader's own period of authority, collapsed into one line so that the Balance stays whole while an earlier Owner's itemized entries stay invisible. It is deliberately undated, because the day it means is the first day of the reader's authority rather than the date of any entry; the homeowner surface words it "balance brought forward".
_Avoid_: Starting balance, previous balance, balance before the earliest entry

**Reversal**:
The correction path for a Dues Ledger Entry: an appended entry negating exactly one earlier one. An entry may be reversed at most once, and a Reversal may not itself be reversed. Unlike a Voided Lot Record it hides nothing — both entries stay visible to the Lot and to the Board.
_Avoid_: Void, deletion, edit, un-payment

**Online Payment**:
A homeowner's attempt to pay a Lot through the payment provider. It posts a payment Dues Ledger Entry only once the provider confirms the money moved, and it may never: it can be abandoned, fail or expire. Money that comes back after a Reversal of it, such as a dispute the association won, is posted as a new payment entry, never as an undoing of the Reversal.
_Avoid_: Transaction, checkout, charge, pending entry

**Payment Reference**:
The identifier the site gives an Online Payment when it starts, shown to the homeowner and the Board and printed on the payment provider's receipt, so the homeowner can quote what is in their inbox and the Board can find the same payment. It belongs to the association, exists whether or not the provider sends receipts, and is never the provider's own receipt number or session identifier.
_Avoid_: Receipt number, transaction id, session id, confirmation number

## Documents

**Tenant-Visible Document**:
A homeowner-tier document the Board has marked for Tenants to see, such as the architectural rules or amenity policy. Only a homeowner-tier document can carry the mark, and the rest of the homeowner tier stays hidden from Tenants.
_Avoid_: Resident tier, tenant tier, public document

**Document Description**:
A short plain-text note a board admin may write about a document, saying what it is and when a reader would want it. It is optional, at most 300 characters, and a document without one simply shows none. Board admins write it in the documents panel on upload, edit and Drive Import; the library shows it in a document's preview, and the Library Filter matches it.
_Avoid_: Summary, abstract, notes

**Document Date**:
The date a document itself carries: the meeting day on minutes, the day a policy took effect, the day the declaration was recorded. It is as exact as the document allows: a day, a month (a bank statement) or only a year (a tax return). It is optional and set by a board admin, and it is not the day the file was added to the library, which the site records on its own. Where a document has no Document Date, the library falls back to the day it was added. Board admins set it in the documents panel on upload, edit and Drive Import, where the list sorts by it; the imported corpus gets its dates from a one-off reviewed backfill; the library shows it on each document and sorts Newest by it, undated documents last.
_Avoid_: Upload date, updated date, effective date (Effective Day is a roster term)

**Association Google Account**:
The Google account held for the association rather than by any one person: the residents' account while the site is resident-run, and the association's own account once the Board adopts the site. It holds the association's working files and the Association Calendar, and is the only account a Drive Connection may reach. No one uses it as a personal login, and it never signs in to the site.
_Avoid_: Board Gmail, shared login, a Board Member's Google account

**Drive Connection**:
The association's single standing authorization for the site to read the files in the Association Google Account that an Account with Board Access picks. Only a System Administrator connects, reconnects, or disconnects it, and a reconnect keeps the same Association Google Account unless the connection was disconnected first. A broken Drive Connection is one Google no longer honors; it stays recorded until a System Administrator reconnects or disconnects it.
_Avoid_: Google sign-in, linked account, Drive login

**Drive Import**:
A one-time snapshot of a picked Drive file taken into the document library as an ordinary document, attributed to the Account that imported it. It is never refreshed from Drive; a newer version of the file is a new Drive Import.
_Avoid_: Sync, linked document, Drive mirror

## Announcements

**Announcement**:
A dated notice a board admin posts to the site for one tier to read, optionally pinned above the rest, and filed under exactly one Announcement Category. An Announcement is a **Draft** until it has a Publish Day, **Scheduled** while that day is still to come, and **Published** from that day on; only a Published Announcement is read anywhere outside the admin panel, even by a board admin. A Draft needs only a title, and may not yet have its message, its tier or its category; it cannot be Scheduled or Published until it has all three.
_Avoid_: News item, post, bulletin; unpublished, pending, live or hidden (for a Draft or Scheduled one: hidden means out of the reader's tier)

**Publish Day**:
The day an Announcement goes up for its tier to read: the day a board admin publishes it, or a later day they schedule it for (scheduling it for today is publishing it). It is the date the Announcement shows and is ordered by. Unpublishing an Announcement takes its Publish Day away, so publishing it again gives it a new one. Announcements from before Publish Days existed keep the date they were posted under as theirs.
_Avoid_: Post date, display date

**Announcement Category**:
The one subject an Announcement is filed under: Meetings, Forms, Community or General. It is a fixed list, changed only deliberately. It says what an announcement is about, never who may read it; that is the Announcement's tier. Announcements from before categories existed are General.
_Avoid_: Tag, topic, "Homeowners" as a category

## Meetings

**Meeting**:
A gathering of the Board or of the Association Members, held on one Association Day and shown to one tier. It is Upcoming through the end of that day, Held from the next day until its minutes are approved, and then has approved minutes. Minutes are approved by a motion at a later meeting, so a Meeting is usually Held for weeks. Every Meeting at the caller's tier has a page in all three states.
_Avoid_: Draft meeting (for an Upcoming or Held one), event

**Meeting Notice**:
What anyone at a Meeting's tier may know about it, whether it is Upcoming, Held or has approved minutes: when and where it happens, which body meets and what kind of meeting it is, its agenda, and its Meeting Attachments other than the minutes.
_Avoid_: Announcement, Calendar Entry, scheduled existence

**Meeting Record**:
What becomes visible at a Meeting's tier only once its minutes are approved: the summary, the motions and their votes, attendance, and the Minutes attachment.
_Avoid_: Minutes (for the whole record), meeting page

**Meeting Attachment**:
A library document attached to a Meeting in one role: Agenda, Minutes, Treasurer's report or Supporting. It keeps its own tier, so a caller who may not read the document never sees it on the Meeting, and a Meeting has at most one Minutes attachment. A board admin picks a Meeting's attachments from the library, each with its role, in the order the page lists them.
_Avoid_: Meeting document, linked file

## Finding things

**Site Search**:
A keyword search across the site's records (documents, announcements, meetings, resolutions and elections), and the titles of Calendar Entries, by their titles and the text the site itself shows for them. It returns only what the searcher's tier may already read, and never searches inside document files. Built for the five record kinds (#734); Calendar Entry titles join it with the Community Calendar.
_Avoid_: Search (unqualified), AI search, full-text search

**Library Filter**:
Narrowing the public document library's list by words or category. Its words match a document's title, category and Document Description, and the list keeps its chosen sort. It never narrows by tier, because the list already holds only what the reader may open. It covers documents only and leaves the rest of the site alone. The board's own document list in the admin panel has a separate filter that is not this.
_Avoid_: Search, document search

**Assistant**:
The Board's AI helper in the admin panel, which answers questions in prose from the association's documents. It is not Site Search and is not offered to homeowners or visitors.
_Avoid_: Search, AI search, chatbot

**FAQ Entry**:
A question and short public answer a board admin publishes on the home page, shown only while the site's settings make its answer true. Every visitor sees the same entries; where the true answer differs between settings, each version is its own FAQ Entry. It is not a document, and Site Search does not cover it. Planned for the redesign; not built yet.
_Avoid_: FAQ document, help article, "FAQs & How-To" (that is a document category)

**Association Calendar**:
The public Google Calendar in the Association Google Account, where the people the Board names post public meetings and neighborhood happenings, with their places and online meeting links, from their own Google accounts. Anyone may read or subscribe to it, so nothing goes on it that a visitor may not know.
_Avoid_: Google calendar (unqualified), the calendar, the feed

**Community Calendar**:
The schedule the site shows: the Association Calendar together with the site's own scheduled meetings and elections, each of those shown only to callers whose tier may see it. A meeting or election the Board has tied to its Association Calendar entry appears once. Planned for the redesign; today's calendar page shows only the Association Calendar.
_Avoid_: Calendar (unqualified), events page, Google Calendar

**Calendar Entry**:
One dated item on the Community Calendar: an Association Calendar entry, a scheduled meeting or election, or both tied together. It says only when and where something happens, never a meeting's content. Planned for the redesign, with the Community Calendar.
_Avoid_: Event, appointment
