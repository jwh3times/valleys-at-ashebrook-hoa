// A meeting's page as readers see it (#730, ADR 0031): where it stands, its
// agenda as a list, and the short dates its previous and next links carry.
// Pure, so the read helpers, the pages and the tests all derive the same
// answer from the stored row.
import { dayOfMonth, shortMonth } from './format';
import type { MeetingState, MeetingStatus } from './types';

/**
 * Upcoming through the end of the meeting's date, Held from the next day until
 * the minutes are approved, then Minutes approved. `today` is the Association
 * Day (`associationDateIso()`); the start time is ignored. Approval wins over
 * the date, so minutes approved early never read as Upcoming.
 */
export function meetingState(
  meeting: { date: string; status: MeetingStatus },
  today: string,
): MeetingState {
  if (meeting.status === 'approved') return 'approved';
  return meeting.date >= today ? 'upcoming' : 'held';
}

export const MEETING_STATE_LABELS: Record<MeetingState, string> = {
  upcoming: 'Upcoming',
  held: 'Held',
  approved: 'Minutes approved',
};

/** The agenda's items, one per non-blank line, trimmed. */
export function agendaItems(agenda: string | null): string[] {
  if (!agenda) return [];
  return agenda
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

/** "Oct 14", read from the stored YYYY-MM-DD so no time zone can move it. */
export function shortDate(iso: string): string {
  return `${shortMonth(iso)} ${dayOfMonth(iso)}`;
}
