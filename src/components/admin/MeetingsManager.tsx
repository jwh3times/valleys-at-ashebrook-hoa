import { useEffect, useState } from 'react';
import {
  fetchMeetings,
  fetchMeeting,
  saveMeeting,
  deleteMeeting,
  approveMeeting,
  unapproveMeeting,
  setAttendance,
  setMemberAttendance,
  saveMotion,
  deleteMotion,
  openMotionVoting,
  closeMotionVoting,
  setVotes,
  setMemberVotes,
  fetchMeetingRosterPeople,
  fetchLots,
  fetchLotPeople,
  fetchProxies,
  fetchAdminDocuments,
} from '../../lib/admin';
import type { LotPeople } from '../../lib/admin';
import { fetchSiteSettings } from '../../lib/content';
import {
  MEETING_BODIES,
  MEETING_KINDS,
  MOTION_OUTCOMES,
  VOTE_CHOICES,
  MEMBER_VOTE_CHOICES,
  MEETING_ATTACHMENT_ROLES,
  MEETING_ATTACHMENT_ROLE_LABELS,
  tallyVotes,
} from '../../lib/types';

// The flat picker shape the meeting record needs — the #218 retirement kept
// this read on the meetings surface (see /api/admin/meetings?roster=people).
type MeetingRosterPerson = { id: string; fullName: string };
import type {
  MeetingSummary,
  MeetingDetail,
  MeetingBody,
  MeetingKind,
  MeetingInput,
  MotionOutcome,
  VoteChoice,
  MemberVoteChoice,
  Visibility,
  LotSummary,
  MotionDetail,
  ProxyDetail,
  AdminDocumentItem,
  MeetingAttachment,
  MeetingAttachmentRole,
} from '../../lib/types';
import { useAdminResource } from './useAdminResource';
import { EditParamNotice, useEditParam } from './useEditParam';
import ProxyPicker, { proxiesForOccasion } from './ProxyPicker';
import CalendarEntryPicker from './CalendarEntryPicker';

const BODY_LABELS: Record<MeetingBody, string> = {
  board: 'Board',
  member: 'Member',
};
const KIND_LABELS: Record<MeetingKind, string> = {
  regular: 'Regular',
  special: 'Special',
  annual: 'Annual',
};
const OUTCOME_LABELS: Record<MotionOutcome, string> = {
  passed: 'Passed',
  failed: 'Failed',
  withdrawn: 'Withdrawn',
  tabled: 'Tabled',
};
const VOTE_LABELS: Record<VoteChoice, string> = {
  yes: 'Yes',
  no: 'No',
  abstain: 'Abstain',
  recused: 'Recused',
  absent: 'Absent',
};
const VISIBILITY_OPTIONS: { value: Visibility; label: string }[] = [
  { value: 'public', label: 'Public (everyone)' },
  { value: 'homeowner', label: 'Homeowners only' },
  { value: 'board', label: 'Board only' },
];

const emptyMeeting = {
  body: 'board' as MeetingBody,
  kind: 'regular' as MeetingKind,
  date: '',
  title: '',
  startTime: '',
  location: '',
  summaryMd: '',
  agenda: '',
  // The whole attachment set, in order (#731); its titles label the rows.
  attachments: [] as MeetingAttachment[],
  quorumRequired: '',
  visibility: 'board' as Visibility,
  // The Association Calendar entry the meeting is (#739).
  calendarEntryId: null as string | null,
};

const emptyMotion = {
  text: '',
  moverPersonId: '',
  secondPersonId: '',
  outcome: 'passed' as MotionOutcome,
};

/** Per-property attendance draft for a member meeting. */
interface MemberAttendanceFormRow {
  present: boolean;
  representedByPersonId: string;
  /** Empty string = no proxy. Picking a proxy clears representedByPersonId. */
  proxyId: string;
}

/** Per-property vote draft for a member meeting's motion. */
interface MemberVoteFormRow {
  choice: MemberVoteChoice;
  castByPersonId: string;
  /** Empty string = no proxy. Picking a proxy clears castByPersonId. */
  proxyId: string;
}

/**
 * Reverse lookup used only to pre-select a motion's mover/second when
 * opening it for edit: MotionDetail (the same shape the public read
 * returns) carries names, not ids. Votes don't need this — VoteRow already
 * carries personId directly.
 */
function personIdByName(
  name: string,
  people: MeetingRosterPerson[],
): string | null {
  return people.find((p) => p.fullName === name)?.id ?? null;
}

/**
 * Same reverse lookup as personIdByName, but for the Persons who may act for
 * one lot: MemberAttendanceRow/MemberVoteRow (the same shapes the public read
 * returns) carry the representing/casting Person's name, not id.
 */
function personIdByLotAndName(
  lotId: string,
  name: string | null,
  lotPeople: LotPeople[],
): string | null {
  if (!name) return null;
  const lot = lotPeople.find((l) => l.lotId === lotId);
  return lot?.persons.find((p) => p.fullName === name)?.id ?? null;
}

/**
 * The Persons offerable for one lot — current holders and former ones alike,
 * since a past meeting was attended by whoever held the lot then.
 */
function personsForLot(lotId: string, lotPeople: LotPeople[]) {
  return lotPeople.find((l) => l.lotId === lotId)?.persons ?? [];
}

export default function MeetingsManager() {
  const {
    data: meetings,
    loading,
    loadError,
    reload,
    busy,
    msg,
    setMsg,
    run,
  } = useAdminResource<MeetingSummary[]>(fetchMeetings, []);
  const [votingAvailable, setVotingAvailable] = useState(false);

  useEffect(() => {
    fetchSiteSettings()
      .then((site) =>
        setVotingAvailable(site.officialMode && site.liveVotingEnabled),
      )
      .catch(() => setVotingAvailable(false));
  }, []);

  // The board roster backs attendance, mover/second pickers, and the roll
  // call — loaded once alongside the meetings, independent of useAdminResource
  // since it isn't the panel's primary save/delete target.
  const [people, setPeople] = useState<MeetingRosterPerson[]>([]);
  useEffect(() => {
    fetchMeetingRosterPeople()
      .then(setPeople)
      .catch((err: unknown) => {
        const message =
          (err as { message?: string } | null)?.message ??
          'could not load the board roster.';
        setMsg('Error: ' + message);
      });
  }, [setMsg]);

  // The property roster backs member-meeting attendance and vote editors —
  // their per-property twins of `people` above — loaded once alongside it.
  const [properties, setProperties] = useState<LotSummary[]>([]);
  useEffect(() => {
    fetchLots()
      .then(setProperties)
      .catch((err: unknown) => {
        const message =
          (err as { message?: string } | null)?.message ??
          'could not load the property roster.';
        setMsg('Error: ' + message);
      });
  }, [setMsg]);

  // Who may act for each lot, for the member attendance and member vote
  // pickers. Separate from `properties` (which supplies addresses and weights)
  // because #248 part 2 moved that answer from the lot's legacy owner rows to
  // the roster's Lot Authority.
  const [lotPeople, setLotPeople] = useState<LotPeople[]>([]);
  useEffect(() => {
    fetchLotPeople()
      .then(setLotPeople)
      .catch((err: unknown) => {
        const message =
          (err as { message?: string } | null)?.message ??
          'could not load who may act for each lot.';
        setMsg('Error: ' + message);
      });
  }, [setMsg]);

  // Recorded proxies back the attendance/vote proxy pickers below — loaded
  // once alongside people/properties, independent of useAdminResource.
  const [proxyList, setProxyList] = useState<ProxyDetail[]>([]);
  useEffect(() => {
    fetchProxies()
      .then(setProxyList)
      .catch(() => {});
  }, []);

  // The document library backs the meeting editor's attachment picker
  // (#731), loaded once alongside the rosters.
  const [library, setLibrary] = useState<AdminDocumentItem[]>([]);
  useEffect(() => {
    fetchAdminDocuments()
      .then(setLibrary)
      .catch((err: unknown) => {
        const message =
          (err as { message?: string } | null)?.message ??
          'could not load the document library.';
        setMsg('Error: ' + message);
      });
  }, [setMsg]);
  const [attachDocumentId, setAttachDocumentId] = useState('');
  const [attachRole, setAttachRole] =
    useState<MeetingAttachmentRole>('supporting');

  // The member attendance and vote editors offer only active properties —
  // ADR 0015 makes `status = 'inactive'` the sanctioned way to pull a lot
  // out of voting, and totalActiveWeight (the public quorum denominator) is
  // summed over active properties only. Letting the board mark an inactive
  // lot present or cast its vote here would inflate the numerator against a
  // denominator that already excludes it.
  const activeProperties = properties.filter((p) => p.status === 'active');

  const [meetingForm, setMeetingForm] = useState(emptyMeeting);
  const [editingMeetingId, setEditingMeetingId] = useState<string | null>(null);
  const editNotice = useEditParam({
    items: meetings,
    loading,
    loadFailed: loadError !== '',
    editingId: editingMeetingId,
    open: startEditMeeting,
  });
  // Set while startEditMeeting's detail fetch is in flight, so the "Edit"
  // button can show feedback without flashing blank fields into edit mode
  // before the meeting's real startTime/location/summaryMd/attachments/
  // quorumRequired — which MeetingSummary doesn't carry — have loaded.
  const [editDetailLoadingId, setEditDetailLoadingId] = useState<string | null>(
    null,
  );

  const [expandedId, setExpandedId] = useState<string | null>(null);
  // The full MeetingDetail (attendance, motions, roll calls) for whichever
  // meeting is expanded, loaded via GET /api/admin/meetings?id= — the admin
  // detail read added alongside this panel so existing motions are editable,
  // not just visible-as-a-count.
  // `loadedDetail` is whatever the last successful fetch returned, tagged by
  // the meeting it belongs to. The detail the UI renders is DERIVED from it
  // during render rather than cleared from an effect: a collapsed row (or a
  // newly expanded one whose fetch is still in flight) simply doesn't match,
  // so there is no stale-detail flash and no extra render pass to clear it.
  const [loadedDetail, setLoadedDetail] = useState<MeetingDetail | null>(null);
  const detail =
    loadedDetail !== null && loadedDetail.id === expandedId
      ? loadedDetail
      : null;
  const [detailLoading, setDetailLoading] = useState(false);
  const [attendanceForm, setAttendanceForm] = useState<Record<string, boolean>>(
    {},
  );
  // Member-meeting twin of attendanceForm, keyed by propertyId instead of
  // personId, carrying the extra representedByPersonId/proxyId fields the
  // property-based editor needs.
  const [memberAttendanceForm, setMemberAttendanceForm] = useState<
    Record<string, MemberAttendanceFormRow>
  >({});
  const [motionForm, setMotionForm] = useState(emptyMotion);
  const [editingMotionId, setEditingMotionId] = useState<string | null>(null);
  const [voteForm, setVoteForm] = useState<Record<string, VoteChoice>>({});
  // Member-meeting twin of voteForm, keyed by propertyId.
  const [memberVoteForm, setMemberVoteForm] = useState<
    Record<string, MemberVoteFormRow>
  >({});

  useEffect(() => {
    if (!expandedId) return;
    let cancelled = false;
    async function loadDetail(meetingId: string) {
      setDetailLoading(true);
      try {
        const d = await fetchMeeting(meetingId);
        if (cancelled) return;
        setLoadedDetail(d);
        setAttendanceForm(
          Object.fromEntries(d.attendance.map((a) => [a.personId, a.present])),
        );
        setMemberAttendanceForm(
          Object.fromEntries(
            d.memberAttendance.map((a) => [
              a.propertyId,
              {
                present: a.present,
                representedByPersonId:
                  personIdByLotAndName(
                    a.propertyId,
                    a.representedByName,
                    lotPeople,
                  ) ?? '',
                proxyId: a.proxyId ?? '',
              },
            ]),
          ),
        );
      } catch (err: unknown) {
        if (cancelled) return;
        const message =
          (err as { message?: string } | null)?.message ??
          'could not load the meeting.';
        setMsg('Error: ' + message);
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    }
    void loadDetail(expandedId);
    return () => {
      cancelled = true;
    };
    // Re-run when the expanded meeting changes, and also when `lotPeople`
    // resolves: personIdByLotAndName reads it via closure, so without this
    // dependency, expanding a meeting before fetchLotPeople() resolves would
    // close over the initial empty array, resolve every
    // representedByPersonId to '', and a subsequent save would write null
    // over every recorded representative. Re-running once the list arrives
    // re-derives memberAttendanceForm correctly; refetching the same meeting
    // detail again is a harmless extra request.
  }, [expandedId, lotPeople, setMsg]);

  async function reloadDetail(meetingId: string) {
    const d = await fetchMeeting(meetingId);
    setLoadedDetail(d);
    return d;
  }

  function resetMeeting() {
    setEditingMeetingId(null);
    setMeetingForm(emptyMeeting);
    setAttachDocumentId('');
    setAttachRole('supporting');
  }

  // Meeting Attachments (#731). A meeting has at most one Minutes attachment,
  // so Minutes is offered only while no other row holds it; the server
  // refuses a second one either way.
  const attachedIds = new Set(meetingForm.attachments.map((a) => a.documentId));
  const minutesHolder = meetingForm.attachments.find(
    (a) => a.role === 'minutes',
  )?.documentId;
  const attachable = library.filter((d) => !attachedIds.has(d.id));
  // Minutes chosen in the picker while another row already holds them: Add
  // waits for a different role rather than changing the choice unseen.
  const minutesTaken = attachRole === 'minutes' && minutesHolder !== undefined;

  function setAttachments(attachments: MeetingAttachment[]) {
    setMeetingForm({ ...meetingForm, attachments });
  }

  function addAttachment() {
    const doc = library.find((d) => d.id === attachDocumentId);
    if (!doc || attachedIds.has(doc.id) || minutesTaken) return;
    setAttachments([
      ...meetingForm.attachments,
      // The position is the list's order; the save sends the list as it is.
      {
        documentId: doc.id,
        title: doc.title,
        role: attachRole,
        position: meetingForm.attachments.length,
      },
    ]);
    setAttachDocumentId('');
  }

  function moveAttachment(index: number, by: -1 | 1) {
    const next = [...meetingForm.attachments];
    const [moved] = next.splice(index, 1);
    next.splice(index + by, 0, moved);
    setAttachments(next);
  }
  function toTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function startEditMeeting(m: MeetingSummary) {
    setMsg('');
    setEditDetailLoadingId(m.id);
    try {
      // Prefill from the real MeetingDetail, not the summary row, so
      // startTime/location/summaryMd/attachments/quorumRequired — none of
      // which MeetingSummary carries — round-trip correctly on save instead
      // of being silently cleared.
      const full = await fetchMeeting(m.id);
      setEditingMeetingId(m.id);
      setMeetingForm({
        body: full.body,
        kind: full.kind,
        date: full.date,
        title: full.title,
        startTime: full.startTime ?? '',
        location: full.location ?? '',
        summaryMd: full.summaryMd ?? '',
        agenda: full.agenda ?? '',
        attachments: full.attachments,
        quorumRequired:
          full.quorumRequired === null ? '' : String(full.quorumRequired),
        visibility: full.visibility,
        calendarEntryId: full.calendarEntryId,
      });
      toTop();
    } catch (err: unknown) {
      const message =
        (err as { message?: string } | null)?.message ??
        'could not load the meeting.';
      setMsg('Error: ' + message);
    } finally {
      setEditDetailLoadingId(null);
    }
  }

  function resetMotion() {
    setEditingMotionId(null);
    setMotionForm(emptyMotion);
    setVoteForm({});
    setMemberVoteForm({});
  }

  function toggleExpand(meetingId: string) {
    setExpandedId((prev) => (prev === meetingId ? null : meetingId));
    setAttendanceForm({});
    setMemberAttendanceForm({});
    resetMotion();
    setMsg('');
  }

  function startEditMotion(motion: MotionDetail) {
    setEditingMotionId(motion.id);
    setMotionForm({
      text: motion.text,
      // MotionDetail carries names, not ids (it's the same shape the public
      // read returns) — the roll call's votes DO carry personId directly, so
      // only mover/second fall back to a name match against the roster. Board
      // rosters are small and names are effectively unique in practice; if a
      // match fails the field just starts blank rather than guessing wrong.
      moverPersonId: motion.moverName
        ? (personIdByName(motion.moverName, people) ?? '')
        : '',
      secondPersonId: motion.secondName
        ? (personIdByName(motion.secondName, people) ?? '')
        : '',
      outcome: motion.outcome,
    });
    setVoteForm(
      Object.fromEntries(motion.votes.map((v) => [v.personId, v.choice])),
    );
    // Only one of votes/memberVotes is populated, depending on the parent
    // meeting's body — the other maps to an empty object, harmlessly.
    setMemberVoteForm(
      Object.fromEntries(
        motion.memberVotes.map((v) => [
          v.propertyId,
          {
            choice: v.choice,
            castByPersonId:
              personIdByLotAndName(v.propertyId, v.castByName, lotPeople) ?? '',
            proxyId: v.proxyId ?? '',
          },
        ]),
      ),
    );
    setMsg('');
  }

  async function submitMeeting(e: React.FormEvent) {
    e.preventDefault();
    await run(
      async () => {
        // Both create and edit send the full field set — except `body`,
        // which the server now refuses on PATCH (changing it on a meeting
        // that already has attendance or votes recorded would produce an
        // incoherent record). On edit, the form was seeded from the real
        // MeetingDetail (see startEditMeeting), so a blank field here means
        // the board actually cleared it — that must reach the server as an
        // explicit null, not be dropped, or clearing summaryMd (the minutes
        // /meetings/[id] renders) would silently no-op. Built without the
        // `body` key on edit, rather than `body: undefined`, since the
        // server's guard fires on key presence, not truthiness.
        const payload: MeetingInput = {
          kind: meetingForm.kind,
          date: meetingForm.date,
          title: meetingForm.title,
          startTime: meetingForm.startTime || null,
          location: meetingForm.location || null,
          summaryMd: meetingForm.summaryMd || null,
          agenda: meetingForm.agenda || null,
          attachments: meetingForm.attachments.map((a) => ({
            documentId: a.documentId,
            role: a.role,
          })),
          quorumRequired: meetingForm.quorumRequired
            ? Number(meetingForm.quorumRequired)
            : null,
          visibility: meetingForm.visibility,
          calendarEntryId: meetingForm.calendarEntryId,
        };
        if (!editingMeetingId) payload.body = meetingForm.body;
        await saveMeeting(payload, editingMeetingId ?? undefined);
        resetMeeting();
        await reload();
      },
      editingMeetingId ? 'Meeting updated.' : 'Meeting added.',
    );
  }

  async function removeMeeting(m: MeetingSummary) {
    if (!confirm(`Delete "${m.title}"? This cannot be undone.`)) return;
    await run(async () => {
      await deleteMeeting(m.id);
      if (expandedId === m.id) setExpandedId(null);
      await reload();
    }, 'Meeting removed.');
  }

  async function handleApprove(m: MeetingSummary) {
    await run(async () => {
      await approveMeeting(m.id);
      await reload();
    }, 'Meeting approved.');
  }

  async function handleUnapprove(m: MeetingSummary) {
    await run(async () => {
      await unapproveMeeting(m.id);
      await reload();
    }, 'Meeting unapproved.');
  }

  async function submitAttendance(e: React.FormEvent, m: MeetingSummary) {
    e.preventDefault();
    await run(async () => {
      if (m.body === 'member') {
        // Full-replace: every property goes in, present or not — an
        // omitted property would silently drop its row.
        const entries = properties.map((p) => {
          const row = memberAttendanceForm[p.id];
          return {
            propertyId: p.id,
            present: !!row?.present,
            representedByPersonId: row?.representedByPersonId || null,
            proxyId: row?.proxyId || null,
          };
        });
        await setMemberAttendance(m.id, entries);
      } else {
        const entries = people.map((p) => ({
          personId: p.id,
          present: !!attendanceForm[p.id],
        }));
        await setAttendance(m.id, entries);
      }
      await reloadDetail(m.id);
    }, 'Attendance saved.');
  }

  const liveTally = tallyVotes(
    Object.values(voteForm).map((choice) => ({ choice })),
  );
  // Weighted, not a row count: each property contributes its own
  // voteWeight, so this will not equal the number of properties touched
  // whenever any property's weight differs from 1 — see the property roster.
  const liveMemberTally = tallyVotes(
    Object.entries(memberVoteForm).map(([propertyId, row]) => ({
      choice: row.choice,
      weight: properties.find((p) => p.id === propertyId)?.voteWeight ?? 1,
    })),
  );

  async function submitMotion(e: React.FormEvent, m: MeetingSummary) {
    e.preventDefault();
    const meetingId = m.id;
    // The mover/second pickers are hidden for member meetings (see the
    // form above) since they're drawn from the board roster, which is the
    // wrong roster to attribute a member motion's mover to. Re-null both
    // here too, not just hide the controls, so a value left over from
    // editing a board motion — or any other stale motionForm state — can
    // never actually be sent for a member meeting's motion.
    const moverPersonId =
      m.body === 'board' ? motionForm.moverPersonId || null : null;
    const secondPersonId =
      m.body === 'board' ? motionForm.secondPersonId || null : null;
    await run(
      async () => {
        let motionId: string | undefined;
        if (editingMotionId) {
          await saveMotion(
            {
              text: motionForm.text,
              moverPersonId,
              secondPersonId,
              outcome: motionForm.outcome,
            },
            editingMotionId,
          );
          motionId = editingMotionId;
        } else {
          motionId = await saveMotion({
            meetingId,
            text: motionForm.text,
            moverPersonId,
            secondPersonId,
            outcome: motionForm.outcome,
          });
        }
        if (motionId) {
          if (m.body === 'member') {
            // Only properties with an entered choice go in — mirrors the
            // board roll call below (Object.entries(voteForm)). A property
            // that was never touched has no row in memberVoteForm and is
            // omitted here, not defaulted to abstain: an untouched lot is
            // absent, not a recorded abstention, and MemberVoteChoice has
            // no "not entered" state to say otherwise. The route's
            // full-replace still deletes any previously saved row for an
            // omitted property, so leaving one out here is how a vote gets
            // un-recorded, same as unchecking it.
            const entries = Object.entries(memberVoteForm).map(
              ([propertyId, row]) => ({
                propertyId,
                choice: row.choice,
                castByPersonId: row.castByPersonId || null,
                proxyId: row.proxyId || null,
              }),
            );
            await setMemberVotes(motionId, entries);
          } else {
            const entries = Object.entries(voteForm).map(
              ([personId, choice]) => ({ personId, choice }),
            );
            await setVotes(motionId, entries);
          }
        }
        resetMotion();
        await reload();
        await reloadDetail(meetingId);
      },
      editingMotionId ? 'Motion updated.' : 'Motion recorded.',
    );
  }

  async function removeMotion(meetingId: string, motion: MotionDetail) {
    if (!confirm(`Delete the motion "${motion.text}"? This cannot be undone.`))
      return;
    await run(async () => {
      await deleteMotion(motion.id);
      if (editingMotionId === motion.id) resetMotion();
      await reload();
      await reloadDetail(meetingId);
    }, 'Motion removed.');
  }

  async function handleOpenMotionVoting(
    meetingId: string,
    motion: MotionDetail,
  ) {
    await run(
      async () => {
        await openMotionVoting(motion.id);
        if (editingMotionId === motion.id) resetMotion();
        await reloadDetail(meetingId);
      },
      motion.votingState === 'closed' ? 'Voting reopened.' : 'Voting opened.',
    );
  }

  async function handleCloseMotionVoting(
    meetingId: string,
    motion: MotionDetail,
  ) {
    await run(async () => {
      await closeMotionVoting(motion.id);
      if (editingMotionId === motion.id) resetMotion();
      await reloadDetail(meetingId);
    }, 'Voting closed.');
  }

  // Edit is now disabled for an open motion, so this can only be reached by
  // voting being opened while its edit form was already up. Kept as the guard
  // for exactly that race: setMemberVotes returns 409 while voting is open.
  const editingOpenMotion =
    detail?.motions.find((motion) => motion.id === editingMotionId)
      ?.votingState === 'open';

  return (
    <div className="admin-panel">
      <div className="admin-bar">
        <h1>Meetings</h1>
      </div>
      <p className="admin-panel__intro">
        Board and member meetings, who attended, and what was moved and how each
        vote went. A meeting starts as a draft and is published to the public
        site once approved. Board meetings record board attendance and a
        roll-call vote; member meetings record per-property attendance and votes
        weighted by each property&rsquo;s vote share.
      </p>

      {msg && (
        <div
          className={
            msg.startsWith('Error:')
              ? 'form-message form-message--error'
              : 'form-message form-message--success'
          }
        >
          {msg}
        </div>
      )}
      <EditParamNotice notice={editNotice} />

      <form
        className="panel-card"
        onSubmit={submitMeeting}
        style={{ marginBottom: '26px' }}
      >
        <div className="panel-editor__title">
          {editingMeetingId ? 'Edit Meeting' : 'Add Meeting'}
        </div>
        <div className="field-grid" style={{ marginBottom: '16px' }}>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor="meeting-body">Body</label>
            <select
              id="meeting-body"
              value={meetingForm.body}
              onChange={(e) =>
                setMeetingForm({
                  ...meetingForm,
                  body: e.target.value as MeetingBody,
                })
              }
            >
              {MEETING_BODIES.map((b) => (
                <option key={b} value={b}>
                  {BODY_LABELS[b]}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor="meeting-kind">Kind</label>
            <select
              id="meeting-kind"
              value={meetingForm.kind}
              onChange={(e) =>
                setMeetingForm({
                  ...meetingForm,
                  kind: e.target.value as MeetingKind,
                })
              }
            >
              {MEETING_KINDS.map((k) => (
                <option key={k} value={k}>
                  {KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="field-grid" style={{ marginBottom: '16px' }}>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor="meeting-date">Date</label>
            <input
              id="meeting-date"
              type="date"
              value={meetingForm.date}
              onChange={(e) =>
                setMeetingForm({ ...meetingForm, date: e.target.value })
              }
              required
            />
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor="meeting-title">Title</label>
            <input
              id="meeting-title"
              type="text"
              value={meetingForm.title}
              onChange={(e) =>
                setMeetingForm({ ...meetingForm, title: e.target.value })
              }
              placeholder="September meeting"
              required
            />
          </div>
        </div>
        <CalendarEntryPicker
          id="meeting-calendar-entry"
          date={meetingForm.date}
          value={meetingForm.calendarEntryId}
          onChange={(calendarEntryId) =>
            setMeetingForm((form) => ({ ...form, calendarEntryId }))
          }
          preselect={!editingMeetingId}
        />
        <div className="field-grid" style={{ marginBottom: '16px' }}>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor="meeting-start-time">Start time (optional)</label>
            <input
              id="meeting-start-time"
              type="text"
              value={meetingForm.startTime}
              onChange={(e) =>
                setMeetingForm({
                  ...meetingForm,
                  startTime: e.target.value,
                })
              }
              placeholder="7:00 PM"
            />
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor="meeting-location">Location (optional)</label>
            <input
              id="meeting-location"
              type="text"
              value={meetingForm.location}
              onChange={(e) =>
                setMeetingForm({
                  ...meetingForm,
                  location: e.target.value,
                })
              }
            />
          </div>
        </div>
        <div className="field" style={{ marginBottom: '16px' }}>
          <label htmlFor="meeting-agenda">Agenda (optional)</label>
          <textarea
            id="meeting-agenda"
            aria-describedby="meeting-agenda-hint"
            value={meetingForm.agenda}
            onChange={(e) =>
              setMeetingForm({
                ...meetingForm,
                agenda: e.target.value,
              })
            }
          />
          <p
            id="meeting-agenda-hint"
            className="muted"
            style={{ marginTop: '6px' }}
          >
            One item per line. It shows on the meeting&rsquo;s page as soon as
            you save, to everyone who can see the meeting.
          </p>
        </div>
        <div className="field" style={{ marginBottom: '16px' }}>
          <label htmlFor="meeting-summary">Minutes (optional)</label>
          <textarea
            id="meeting-summary"
            value={meetingForm.summaryMd}
            onChange={(e) =>
              setMeetingForm({
                ...meetingForm,
                summaryMd: e.target.value,
              })
            }
          />
        </div>
        <div className="field-grid" style={{ marginBottom: '16px' }}>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor="meeting-quorum">Quorum required (optional)</label>
            <input
              id="meeting-quorum"
              type="number"
              min="0"
              step="1"
              value={meetingForm.quorumRequired}
              onChange={(e) =>
                setMeetingForm({
                  ...meetingForm,
                  quorumRequired: e.target.value,
                })
              }
            />
          </div>
        </div>
        <fieldset className="field" style={{ marginBottom: '16px' }}>
          <legend>Attachments</legend>
          <p className="muted" style={{ marginTop: 0 }}>
            Library documents for this meeting, in the order the page lists
            them. Each keeps its own visibility: a visitor never sees one above
            their tier. Minutes show only once the minutes are approved.
          </p>
          {meetingForm.attachments.length === 0 ? (
            <p className="muted">No documents attached.</p>
          ) : (
            <ol style={{ paddingLeft: '20px' }}>
              {meetingForm.attachments.map((a, index) => (
                <li key={a.documentId} style={{ marginBottom: '8px' }}>
                  <div className="btn-row" style={{ alignItems: 'center' }}>
                    <span style={{ flex: 1, minWidth: 0 }}>{a.title}</span>
                    <select
                      aria-label={`Role: ${a.title}`}
                      value={a.role}
                      onChange={(e) =>
                        setAttachments(
                          meetingForm.attachments.map((row) =>
                            row.documentId === a.documentId
                              ? {
                                  ...row,
                                  role: e.target.value as MeetingAttachmentRole,
                                }
                              : row,
                          ),
                        )
                      }
                    >
                      {MEETING_ATTACHMENT_ROLES.map((role) => (
                        <option
                          key={role}
                          value={role}
                          disabled={
                            role === 'minutes' &&
                            minutesHolder !== undefined &&
                            minutesHolder !== a.documentId
                          }
                        >
                          {MEETING_ATTACHMENT_ROLE_LABELS[role]}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn--outline btn--small"
                      aria-label={`Move up: ${a.title}`}
                      disabled={index === 0}
                      onClick={() => moveAttachment(index, -1)}
                    >
                      Up
                    </button>
                    <button
                      type="button"
                      className="btn btn--outline btn--small"
                      aria-label={`Move down: ${a.title}`}
                      disabled={index === meetingForm.attachments.length - 1}
                      onClick={() => moveAttachment(index, 1)}
                    >
                      Down
                    </button>
                    <button
                      type="button"
                      className="btn btn--outline btn--small"
                      aria-label={`Remove attachment: ${a.title}`}
                      onClick={() =>
                        setAttachments(
                          meetingForm.attachments.filter(
                            (row) => row.documentId !== a.documentId,
                          ),
                        )
                      }
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <div className="field-grid">
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="meeting-attach-document">
                Document to attach
              </label>
              <select
                id="meeting-attach-document"
                value={attachDocumentId}
                onChange={(e) => setAttachDocumentId(e.target.value)}
              >
                <option value="">Choose a library document</option>
                {attachable.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="meeting-attach-role">Attach as</label>
              <select
                id="meeting-attach-role"
                value={attachRole}
                onChange={(e) =>
                  setAttachRole(e.target.value as MeetingAttachmentRole)
                }
              >
                {MEETING_ATTACHMENT_ROLES.map((role) => (
                  <option
                    key={role}
                    value={role}
                    disabled={role === 'minutes' && minutesHolder !== undefined}
                  >
                    {MEETING_ATTACHMENT_ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="btn-row" style={{ marginTop: '8px' }}>
            <button
              type="button"
              className="btn btn--outline btn--small"
              disabled={!attachDocumentId || minutesTaken}
              onClick={addAttachment}
            >
              Add attachment
            </button>
          </div>
        </fieldset>
        <div className="field" style={{ marginBottom: '16px' }}>
          <label htmlFor="meeting-visibility">Visibility</label>
          <select
            id="meeting-visibility"
            value={meetingForm.visibility}
            onChange={(e) =>
              setMeetingForm({
                ...meetingForm,
                visibility: e.target.value as Visibility,
              })
            }
          >
            {VISIBILITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {meetingForm.body === 'member' && (
            <p className="muted" style={{ marginTop: '6px' }}>
              A member meeting&rsquo;s motion records list each property&rsquo;s
              address alongside how it voted — setting Visibility to Public
              makes that visible to anyone, not just homeowners.
            </p>
          )}
        </div>
        <div className="btn-row">
          <button className="btn btn--small" type="submit" disabled={busy}>
            {busy
              ? 'Saving…'
              : editingMeetingId
                ? 'Save Meeting'
                : 'Add Meeting'}
          </button>
          {editingMeetingId && (
            <button
              type="button"
              className="btn btn--outline btn--small"
              onClick={resetMeeting}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="panel-list">
        {loading ? (
          <p className="loading panel-pad">Loading…</p>
        ) : meetings.length === 0 ? (
          <p className="muted panel-pad">No meetings recorded yet.</p>
        ) : (
          meetings.map((m) => (
            <div
              key={m.id}
              className="panel-card"
              style={{ marginBottom: '14px' }}
            >
              <div className="list-row">
                <div className="admin-row-main">
                  <div className="admin-row-title">
                    {m.title}{' '}
                    <span className="pinned-badge">
                      {m.status === 'approved' ? 'Approved' : 'Draft'}
                    </span>
                  </div>
                  <div className="admin-row-sub">
                    {m.date} · {BODY_LABELS[m.body]} {KIND_LABELS[m.kind]}{' '}
                    meeting · {m.motionCount}{' '}
                    {m.motionCount === 1 ? 'motion' : 'motions'}
                  </div>
                </div>
                <div className="row-actions">
                  <button
                    className="row-link"
                    aria-label={`Edit meeting: ${m.title}`}
                    disabled={editDetailLoadingId === m.id}
                    onClick={() => startEditMeeting(m)}
                  >
                    {editDetailLoadingId === m.id ? 'Loading…' : 'Edit'}
                  </button>
                  <button
                    className="row-link"
                    aria-label={`${expandedId === m.id ? 'Hide' : 'Show'} attendance & motions for meeting: ${m.title}`}
                    onClick={() => toggleExpand(m.id)}
                  >
                    {expandedId === m.id
                      ? 'Hide attendance & motions'
                      : 'Attendance & motions'}
                  </button>
                  {m.status === 'approved' ? (
                    <button
                      className="row-link"
                      aria-label={`Unapprove meeting: ${m.title}`}
                      onClick={() => handleUnapprove(m)}
                    >
                      Unapprove
                    </button>
                  ) : (
                    <button
                      className="row-link"
                      aria-label={`Approve meeting: ${m.title}`}
                      onClick={() => handleApprove(m)}
                    >
                      Approve
                    </button>
                  )}
                  <button
                    className="row-link row-link--danger"
                    aria-label={`Delete ${m.title}`}
                    onClick={() => removeMeeting(m)}
                  >
                    Delete
                  </button>
                </div>
              </div>

              {expandedId === m.id && (
                <div style={{ paddingLeft: '18px', paddingTop: '10px' }}>
                  {m.body === 'board' ? (
                    <form
                      className="panel-card"
                      onSubmit={(e) => submitAttendance(e, m)}
                      style={{ marginBottom: '14px' }}
                    >
                      <div className="panel-editor__title">Attendance</div>
                      {people.length === 0 ? (
                        <p className="muted">
                          No board roster yet — add people on The Board tab.
                        </p>
                      ) : (
                        people.map((p) => (
                          <label
                            key={p.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              marginBottom: '6px',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={!!attendanceForm[p.id]}
                              onChange={(e) =>
                                setAttendanceForm((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.checked,
                                }))
                              }
                            />
                            {p.fullName}
                          </label>
                        ))
                      )}
                      <div className="btn-row">
                        <button
                          className="btn btn--small"
                          type="submit"
                          disabled={busy || people.length === 0}
                        >
                          {busy ? 'Saving…' : 'Save attendance'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form
                      className="panel-card"
                      onSubmit={(e) => submitAttendance(e, m)}
                      style={{ marginBottom: '14px' }}
                    >
                      <div className="panel-editor__title">Attendance</div>
                      {activeProperties.length === 0 ? (
                        <p className="muted">
                          No properties yet — add homes on The Roster tab.
                        </p>
                      ) : (
                        activeProperties.map((p) => {
                          const row = memberAttendanceForm[p.id];
                          return (
                            <div key={p.id} style={{ marginBottom: '10px' }}>
                              <label
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={!!row?.present}
                                  onChange={(e) =>
                                    setMemberAttendanceForm((prev) => ({
                                      ...prev,
                                      [p.id]: {
                                        present: e.target.checked,
                                        representedByPersonId:
                                          prev[p.id]?.representedByPersonId ??
                                          '',
                                        proxyId: prev[p.id]?.proxyId ?? '',
                                      },
                                    }))
                                  }
                                />
                                {p.address}
                                {p.unit ? ` ${p.unit}` : ''}
                              </label>
                              {personsForLot(p.id, lotPeople).length > 0 && (
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    paddingLeft: '26px',
                                    marginTop: '4px',
                                  }}
                                >
                                  <label
                                    htmlFor={`member-attendance-rep-${m.id}-${p.id}`}
                                  >
                                    Represented by — {p.address}
                                  </label>
                                  <select
                                    id={`member-attendance-rep-${m.id}-${p.id}`}
                                    value={row?.representedByPersonId ?? ''}
                                    disabled={busy || !!row?.proxyId}
                                    onChange={(e) =>
                                      setMemberAttendanceForm((prev) => ({
                                        ...prev,
                                        [p.id]: {
                                          present: prev[p.id]?.present ?? false,
                                          representedByPersonId: e.target.value,
                                          proxyId: prev[p.id]?.proxyId ?? '',
                                        },
                                      }))
                                    }
                                  >
                                    <option value="">— none —</option>
                                    {personsForLot(p.id, lotPeople).map((o) => (
                                      <option key={o.id} value={o.id}>
                                        {o.fullName}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}
                              <ProxyPicker
                                id={`member-attendance-proxy-${m.id}-${p.id}`}
                                address={p.address}
                                lotProxies={proxiesForOccasion(
                                  proxyList,
                                  p.id,
                                  {
                                    kind: 'meeting',
                                    meetingId: m.id,
                                  },
                                )}
                                value={row?.proxyId ?? ''}
                                style={{ paddingLeft: '26px' }}
                                onChange={(proxyId) =>
                                  setMemberAttendanceForm((prev) => ({
                                    ...prev,
                                    [p.id]: {
                                      present: prev[p.id]?.present ?? false,
                                      // Mutual exclusion, mirrored from the
                                      // server: picking a proxy clears the
                                      // represented-by owner.
                                      representedByPersonId: proxyId
                                        ? ''
                                        : (prev[p.id]?.representedByPersonId ??
                                          ''),
                                      proxyId,
                                    },
                                  }))
                                }
                              />
                            </div>
                          );
                        })
                      )}
                      <div className="btn-row">
                        <button
                          className="btn btn--small"
                          type="submit"
                          disabled={busy || activeProperties.length === 0}
                        >
                          {busy ? 'Saving…' : 'Save attendance'}
                        </button>
                      </div>
                    </form>
                  )}

                  <form
                    className="panel-card"
                    onSubmit={(e) => submitMotion(e, m)}
                    style={{ marginBottom: '14px' }}
                  >
                    <div className="panel-editor__title">
                      {editingMotionId ? 'Edit motion' : 'Add motion'}
                    </div>
                    <div className="field" style={{ marginBottom: '16px' }}>
                      <label htmlFor={`motion-text-${m.id}`}>Motion</label>
                      <textarea
                        id={`motion-text-${m.id}`}
                        value={motionForm.text}
                        onChange={(e) =>
                          setMotionForm({
                            ...motionForm,
                            text: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                    {
                      // Mover/second are picked from the board roster
                      // (`people`) below, which is the only roster this
                      // panel has for that purpose. `motions.mover_owner_id`
                      // / `second_owner_id` exist in the schema for an
                      // owner-attributed mover, but nothing writes or reads
                      // them yet — that arrives with PR 4. Until then, a
                      // member meeting's motion has no correct roster to
                      // attribute a mover/second to, so hide the pickers
                      // rather than let this record a board person as the
                      // mover of a motion the members made.
                      m.body === 'board' && (
                        <div
                          className="field-grid"
                          style={{ marginBottom: '16px' }}
                        >
                          <div className="field" style={{ margin: 0 }}>
                            <label htmlFor={`motion-mover-${m.id}`}>
                              Moved by (optional)
                            </label>
                            <select
                              id={`motion-mover-${m.id}`}
                              value={motionForm.moverPersonId}
                              onChange={(e) =>
                                setMotionForm({
                                  ...motionForm,
                                  moverPersonId: e.target.value,
                                })
                              }
                            >
                              <option value="">— none —</option>
                              {people.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.fullName}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="field" style={{ margin: 0 }}>
                            <label htmlFor={`motion-second-${m.id}`}>
                              Seconded by (optional)
                            </label>
                            <select
                              id={`motion-second-${m.id}`}
                              value={motionForm.secondPersonId}
                              onChange={(e) =>
                                setMotionForm({
                                  ...motionForm,
                                  secondPersonId: e.target.value,
                                })
                              }
                            >
                              <option value="">— none —</option>
                              {people.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.fullName}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )
                    }

                    <div className="field" style={{ marginBottom: '16px' }}>
                      <label htmlFor={`motion-outcome-${m.id}`}>Outcome</label>
                      <select
                        id={`motion-outcome-${m.id}`}
                        value={motionForm.outcome}
                        onChange={(e) =>
                          setMotionForm({
                            ...motionForm,
                            outcome: e.target.value as MotionOutcome,
                          })
                        }
                      >
                        {MOTION_OUTCOMES.map((o) => (
                          <option key={o} value={o}>
                            {OUTCOME_LABELS[o]}
                          </option>
                        ))}
                      </select>
                      {/* Live tally, derived from the roll call being entered
                          below — never fetched. The board enters the outcome
                          and the tally sits right beside it so a mismatch
                          between the two is visible to whoever is typing;
                          the server does not enforce that they agree. */}
                      {m.body === 'board' ? (
                        <p
                          className="muted motion-tally"
                          data-testid="motion-tally"
                          style={{ marginTop: '6px' }}
                        >
                          Tally: {liveTally.yes} yes · {liveTally.no} no ·{' '}
                          {liveTally.abstain} abstain · {liveTally.recused}{' '}
                          recused · {liveTally.absent} absent
                          {!liveTally.recorded && ' (no roll call entered yet)'}
                        </p>
                      ) : (
                        <p
                          className="muted motion-tally"
                          data-testid="motion-tally"
                          style={{ marginTop: '6px' }}
                        >
                          {/* Weighted by each property's vote share — with
                              weights other than 1 this will not equal the
                              number of properties voted, by design. */}
                          Weighted tally: {liveMemberTally.yes} yes ·{' '}
                          {liveMemberTally.no} no · {liveMemberTally.abstain}{' '}
                          abstain
                          {!liveMemberTally.recorded &&
                            ' (no votes entered yet)'}
                        </p>
                      )}
                    </div>

                    {m.body === 'board'
                      ? people.length > 0 && (
                          <div style={{ marginBottom: '16px' }}>
                            <div className="panel-editor__title">Roll call</div>
                            {people.map((p) => (
                              <div
                                key={p.id}
                                className="field"
                                style={{ margin: '0 0 10px' }}
                              >
                                <label htmlFor={`vote-${m.id}-${p.id}`}>
                                  Vote — {p.fullName}
                                </label>
                                <select
                                  id={`vote-${m.id}-${p.id}`}
                                  value={voteForm[p.id] ?? ''}
                                  onChange={(e) => {
                                    const value = e.target.value;
                                    setVoteForm((prev) => {
                                      const next = { ...prev };
                                      if (value === '') delete next[p.id];
                                      else next[p.id] = value as VoteChoice;
                                      return next;
                                    });
                                  }}
                                >
                                  <option value="">— not entered —</option>
                                  {VOTE_CHOICES.map((c) => (
                                    <option key={c} value={c}>
                                      {VOTE_LABELS[c]}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            ))}
                          </div>
                        )
                      : activeProperties.length > 0 &&
                        !editingOpenMotion && (
                          <div style={{ marginBottom: '16px' }}>
                            <div className="panel-editor__title">Votes</div>
                            {activeProperties.map((p) => {
                              const row = memberVoteForm[p.id];
                              return (
                                <div
                                  key={p.id}
                                  className="field"
                                  style={{ margin: '0 0 10px' }}
                                >
                                  <label
                                    htmlFor={`member-vote-${m.id}-${p.id}`}
                                  >
                                    Vote — {p.address}
                                  </label>
                                  <select
                                    id={`member-vote-${m.id}-${p.id}`}
                                    value={row?.choice ?? ''}
                                    onChange={(e) => {
                                      const value = e.target.value;
                                      setMemberVoteForm((prev) => {
                                        const next = { ...prev };
                                        if (value === '') delete next[p.id];
                                        else
                                          next[p.id] = {
                                            choice: value as MemberVoteChoice,
                                            castByPersonId:
                                              prev[p.id]?.castByPersonId ?? '',
                                            proxyId: prev[p.id]?.proxyId ?? '',
                                          };
                                        return next;
                                      });
                                    }}
                                  >
                                    <option value="">— not entered —</option>
                                    {MEMBER_VOTE_CHOICES.map((c) => (
                                      <option key={c} value={c}>
                                        {VOTE_LABELS[c]}
                                      </option>
                                    ))}
                                  </select>
                                  {personsForLot(p.id, lotPeople).length >
                                    0 && (
                                    <div
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        marginTop: '4px',
                                      }}
                                    >
                                      <label
                                        htmlFor={`member-vote-cast-by-${m.id}-${p.id}`}
                                      >
                                        Cast by — {p.address}
                                      </label>
                                      <select
                                        id={`member-vote-cast-by-${m.id}-${p.id}`}
                                        value={row?.castByPersonId ?? ''}
                                        disabled={busy || !!row?.proxyId}
                                        onChange={(e) =>
                                          setMemberVoteForm((prev) => ({
                                            ...prev,
                                            [p.id]: {
                                              choice:
                                                prev[p.id]?.choice ?? 'abstain',
                                              castByPersonId: e.target.value,
                                              proxyId:
                                                prev[p.id]?.proxyId ?? '',
                                            },
                                          }))
                                        }
                                      >
                                        <option value="">— none —</option>
                                        {personsForLot(p.id, lotPeople).map(
                                          (o) => (
                                            <option key={o.id} value={o.id}>
                                              {o.fullName}
                                            </option>
                                          ),
                                        )}
                                      </select>
                                    </div>
                                  )}
                                  <ProxyPicker
                                    id={`member-vote-proxy-${m.id}-${p.id}`}
                                    address={p.address}
                                    lotProxies={proxiesForOccasion(
                                      proxyList,
                                      p.id,
                                      {
                                        kind: 'meeting',
                                        meetingId: m.id,
                                      },
                                    )}
                                    value={row?.proxyId ?? ''}
                                    onChange={(proxyId) =>
                                      setMemberVoteForm((prev) => ({
                                        ...prev,
                                        [p.id]: {
                                          choice:
                                            prev[p.id]?.choice ?? 'abstain',
                                          // Mutual exclusion, mirrored from
                                          // the server: picking a proxy
                                          // clears the cast-by owner.
                                          castByPersonId: proxyId
                                            ? ''
                                            : (prev[p.id]?.castByPersonId ??
                                              ''),
                                          proxyId,
                                        },
                                      }))
                                    }
                                  />
                                </div>
                              );
                            })}
                          </div>
                        )}

                    <div className="btn-row">
                      <button
                        className="btn btn--small"
                        type="submit"
                        disabled={busy}
                      >
                        {busy
                          ? 'Saving…'
                          : editingMotionId
                            ? 'Save motion'
                            : 'Add motion'}
                      </button>
                      {editingMotionId && (
                        <button
                          type="button"
                          className="btn btn--outline btn--small"
                          onClick={resetMotion}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="panel-card">
                    <div className="panel-editor__title">Motions</div>
                    {detailLoading && !detail ? (
                      <p className="muted">Loading motions…</p>
                    ) : (detail?.motions.length ?? 0) === 0 ? (
                      <p className="muted">No motions recorded yet.</p>
                    ) : (
                      detail!.motions.map((mo) => (
                        <div key={mo.id} className="list-row">
                          <div className="admin-row-main">
                            <div className="admin-row-title">
                              {mo.text}
                              {m.body === 'member' &&
                                mo.votingState !== 'none' && (
                                  <span className="pinned-badge">
                                    {' '}
                                    {mo.votingState === 'open'
                                      ? 'Voting open'
                                      : 'Voting closed'}
                                  </span>
                                )}
                              {m.body === 'member' &&
                                mo.votingState === 'open' &&
                                !votingAvailable && (
                                  <span className="pinned-badge">
                                    {' '}
                                    Paused globally
                                  </span>
                                )}
                            </div>
                            <div className="admin-row-sub">
                              {m.body === 'board' ? (
                                <>
                                  {OUTCOME_LABELS[mo.outcome]} · {mo.tally.yes}{' '}
                                  yes · {mo.tally.no} no · {mo.tally.abstain}{' '}
                                  abstain · {mo.tally.recused} recused ·{' '}
                                  {mo.tally.absent} absent
                                  {!mo.tally.recorded &&
                                    ' (no roll call recorded)'}
                                </>
                              ) : (
                                <>
                                  {OUTCOME_LABELS[mo.outcome]} · weighted{' '}
                                  {mo.memberTally.yes} yes · {mo.memberTally.no}{' '}
                                  no · {mo.memberTally.abstain} abstain
                                  {!mo.memberTally.recorded &&
                                    ' (no votes recorded)'}
                                  {mo.eligibilityFrozen && (
                                    <>
                                      {' '}
                                      · {mo.eligibleWeight} eligible weight{' '}
                                      (frozen)
                                    </>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                          <div className="row-actions">
                            {m.body === 'member' &&
                              mo.votingState === 'none' && (
                                <button
                                  className="row-link"
                                  aria-label={`Open voting for ${mo.text}`}
                                  disabled={busy}
                                  onClick={() =>
                                    handleOpenMotionVoting(m.id, mo)
                                  }
                                >
                                  Open voting
                                </button>
                              )}
                            {m.body === 'member' &&
                              mo.votingState === 'open' && (
                                <button
                                  className="row-link"
                                  aria-label={`Close voting for ${mo.text}`}
                                  disabled={busy}
                                  onClick={() =>
                                    handleCloseMotionVoting(m.id, mo)
                                  }
                                >
                                  Close voting
                                </button>
                              )}
                            {m.body === 'member' &&
                              mo.votingState === 'closed' && (
                                <button
                                  className="row-link"
                                  aria-label={`Reopen voting for ${mo.text}`}
                                  disabled={busy}
                                  onClick={() =>
                                    handleOpenMotionVoting(m.id, mo)
                                  }
                                >
                                  Reopen voting
                                </button>
                              )}
                            <button
                              className="row-link"
                              aria-label={`Edit motion ${mo.text}`}
                              // motions.ts rejects ANY patch while voting is
                              // open, so offering Edit here only produced a
                              // guaranteed 409 — and the bulk vote editor
                              // twenty lines away already hid itself for the
                              // same reason. Close voting to edit.
                              disabled={busy || mo.votingState === 'open'}
                              title={
                                mo.votingState === 'open'
                                  ? 'Close voting before editing this motion'
                                  : undefined
                              }
                              onClick={() => startEditMotion(mo)}
                            >
                              Edit
                            </button>
                            <button
                              className="row-link row-link--danger"
                              aria-label={`Delete motion ${mo.text}`}
                              onClick={() => removeMotion(m.id, mo)}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
