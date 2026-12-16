import type { AdminRoster, ContactChannel } from '../../lib/roster-admin';
import {
  associationDateIso,
  formatDate,
  formatLotLabel,
} from '../../lib/format';

// What the Roster panel's three views (#751) share: the roster as loaded, the
// panel's write wrapper, and the labels every view names lots and parties by.
//
// Display names arrive already rendered (a real name, or the durable-ID
// redaction fallback). They are shown exactly as given and NEVER re-derived
// here — a privileged variant would defeat redaction.

export interface RosterTools {
  roster: AdminRoster;
  labels: RosterLabels;
  busy: boolean;
  /** `useAdminResource`'s write wrapper: the server's refusal is surfaced
   * verbatim, because every one of them is a sentence the board must read. */
  run: (
    action: () => Promise<string | void>,
    successMsg: string,
  ) => Promise<void>;
  reload: () => Promise<void>;
  setMsg: (msg: string) => void;
}

export interface RosterOption {
  id: string;
  label: string;
}

export interface RosterLabels {
  lotLabel: (id: string | null) => string;
  partyLabel: (id: string) => string;
  lotOptions: RosterOption[];
  partyOptions: RosterOption[];
}

export function rosterLabels(roster: AdminRoster): RosterLabels {
  const lotOptions = roster.lots.map((lot) => ({
    id: lot.id,
    label: formatLotLabel(lot),
  }));
  const lots = new Map(lotOptions.map((lot) => [lot.id, lot.label]));
  const partyOptions = [
    ...roster.people.map((person) => ({
      id: person.partyId,
      label: person.displayName,
    })),
    ...roster.organizations.map((org) => ({
      id: org.partyId,
      label: org.displayName ?? org.legalName,
    })),
  ];
  const parties = new Map(partyOptions.map((party) => [party.id, party.label]));
  return {
    lotLabel: (id) => (id ? (lots.get(id) ?? id) : '—'),
    partyLabel: (id) => parties.get(id) ?? id,
    lotOptions,
    partyOptions,
  };
}

export const CHANNEL_LABELS: Record<ContactChannel, string> = {
  email: 'Email',
  sms: 'Text message',
};

export function dayText(day: string | null): string {
  return day ? formatDate(day) : '—';
}

/** New-model timestamps are epoch milliseconds, not ISO strings. */
export function stampText(ms: number | null): string {
  return ms === null ? '—' : formatDate(associationDateIso(new Date(ms)));
}
