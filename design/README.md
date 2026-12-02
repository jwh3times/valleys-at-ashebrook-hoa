# Design reference

This folder is the redesign canvas exported from Claude Design. It is the visual reference for the
redesign planned on the wayfinder map
[UI redesign: City of Oaks](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/660). It
replaced the original mockup, `Ashebrook HOA.dc.html`, which is in git history before
[#661](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/661).

**Reference only.** Nothing here is built, served or imported. All announcements, events, documents,
names and figures are sample content or `[placeholders]`.

## What is here

- `canvas.json` is the canvas index. It holds each artboard's title and position, and the canvas
  notes. The `mapping` note assigns every file in `src/pages/` to a page template.
- Each artboard is one `.dc.html` file:

| File                      | Artboard                                              |
| ------------------------- | ----------------------------------------------------- |
| `Main.dc.html`            | Home, desktop                                         |
| `Mobile.dc.html`          | Home, phone                                           |
| `Documents.dc.html`       | Documents library                                     |
| `HeroSeasons.dc.html`     | Hero: City of Oaks through the seasons                |
| `Components.dc.html`      | Component sheet: tokens, type, controls, day and dusk |
| `SiteHeader.dc.html`      | Shared site header                                    |
| `SiteFooter.dc.html`      | Shared site footer                                    |
| `MeetingDetail.dc.html`   | Template: detail (meeting)                            |
| `SignIn.dc.html`          | Template: form (sign in and verify)                   |
| `LotRecords.dc.html`      | Template: member dashboard (lot records)              |
| `Privacy.dc.html`         | Template: long text (privacy)                         |
| `Elections.dc.html`       | Elections                                             |
| `Vote.dc.html`            | Vote: open ballots                                    |
| `Admin.dc.html`           | Board admin: Overview and Announcements               |
| `AdminTenants.dc.html`    | Board admin: Tenancy Requests (card queue)            |
| `AdminRoster.dc.html`     | Board admin: Roster and ownership transfer            |
| `AdminAssistant.dc.html`  | Board admin: Document Assistant                       |
| `PhoneDocuments.dc.html`  | Phone: Documents library                              |
| `PhoneLotRecords.dc.html` | Phone: Lot records                                    |
| `PhoneAdmin.dc.html`      | Phone: Admin shell                                    |

The three `Admin*.dc.html` artboards after `Admin.dc.html` hold no drawing of their own: each one
shows a section of `Admin.dc.html` (its `section` value), which is where their markup lives. The
canvas's `phoneNote` says how the views without a phone artboard reflow.

## Reading it

The artboards use the Claude Design component format: `<x-dc>` markup, `{{ }}` holes, and a
`class Component` script that holds the sample data and the day and dusk colour values. They need
the Claude Design runtime (`support.js`, not included), so a browser cannot open them directly.
Read them as source: the colour tokens are in each script's day and dusk objects, and in full on
`Components.dc.html`.

## Changing it

Make design changes on the canvas, never here. Then re-export:

1. Read the canvas's `project/` files.
2. Replace every `.dc.html` file and `canvas.json` here with them, byte for byte, removing any
   artboard the canvas no longer has.
3. Keep this README, and update its table if the artboards changed.

The folder is excluded from Prettier, so the files stay byte-identical to the canvas. It is also
excluded from `npm run lint:fixtures`, because SVG path coordinates read as phone numbers, so check
a re-export by hand for real names and contact values before committing it.
