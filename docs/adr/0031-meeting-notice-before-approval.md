# ADR 0031: A Meeting's Notice Shows Before Its Minutes Are Approved; Its Record Still Waits

**Status:** Accepted
**Date:** 2026-11-30

Amends [ADR 0014](./0014-meeting-record-status-gate.md).

## Context

ADR 0014 made `meetings.status` an unconditional gate on the public read path: a meeting whose
minutes are not approved has no public page at all, for any caller. That was right while the page
showed only the record. The redesign links every meeting the caller's tier may see from the
Community Calendar, from the phone home page's "Next up" card and from previous/next links, and an
Upcoming meeting is always a draft. So is a Held one, whose minutes wait for a motion at the
following meeting. Under ADR 0014 every one of those links would be a 404.

[ADR 0019](./0019-homeowner-writes-official-mode-gate.md) already narrowed ADR 0014 once, showing
an upcoming member meeting's title and date at its own tier for the proxy occasion picker.

## Decision

`/meetings/[id]` and `/meetings` show every meeting the caller's tier may see, whatever its
status, in three states counted by Association Day: **Upcoming** through the end of its date,
**Held** from the next day until approval, then with approved minutes.

What a meeting shows is split along the line ADR 0014 drew:

- The **Meeting Notice** (title, body, kind, date, time, place, the agenda, and attachments in any
  role but Minutes) shows at the meeting's tier in every state, and the agenda goes live as soon
  as it is saved.
- The **Meeting Record** (summary, motions and votes, attendance, and the Minutes attachment)
  stays gated on `status = 'approved'` unconditionally, including for board callers, exactly as
  ADR 0014 requires.

One `visibility` governs both halves; a minutes file that must be narrower than the meeting is a
Meeting Attachment with its own, higher tier. Each attachment is filtered by its own document tier
in the read, and one the caller may not see is left out rather than shown locked. Previous and next
link only to meetings of the same body that would themselves render for the caller.

## Consequences

The status gate is no longer a page gate, so the public read helpers split into a notice read and
a record read, and the record read must carry the status filter on its own. The safety default is
unchanged: a new meeting is `board`-tier until the Board raises it, so creating a meeting to type
minutes into publishes nothing. Raising the tier of an Upcoming meeting now publishes its notice
immediately, which is the intent. Site Search uses the same predicate as the pages, so Upcoming and
Held meetings' titles become searchable at their tier.
