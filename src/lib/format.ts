import { CALENDAR_TIME_ZONE } from './calendar';

/**
 * Board-entered plain text as paragraphs: split on blank lines, each trimmed,
 * empties dropped. Never parsed as markup. The /about override and FAQ
 * answers share this one rule.
 */
export function blankLineParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Format an ISO date string (YYYY-MM-DD) as a friendly long date. */
export function formatDate(iso: string): string {
  if (!iso) return '';
  // Treat as a local date (avoid timezone shifting a date-only string).
  const [y, m, d] = iso.split('T')[0].split('-').map(Number);
  if (!y || !m || !d) return iso;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * A date block's two lines, "20" and "Nov", read from the stored YYYY-MM-DD
 * so no time zone can move them (home's announcement preview, #727).
 */
export function dayOfMonth(iso: string): string {
  return String(Number(iso.slice(8, 10)));
}

export function shortMonth(iso: string): string {
  return SHORT_MONTHS[Number(iso.slice(5, 7)) - 1] ?? '';
}

/** Today's date as an ISO YYYY-MM-DD string (local time). */
export function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * An instant on the Association Day's clock, as "Jan 14, 2026, 10:00 PM".
 * Fixed zone and locale, so a panel's server HTML (a Worker, in UTC) and the
 * browser's hydration render the same text (#747).
 */
export function associationMoment(at: number | string): string {
  return new Date(at).toLocaleString('en-US', {
    timeZone: CALENDAR_TIME_ZONE,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** An instant's Association Day, as "1/14/2026", on the same terms. */
export function associationShortDate(at: number | string): string {
  return new Date(at).toLocaleDateString('en-US', {
    timeZone: CALENDAR_TIME_ZONE,
  });
}

/** The association's current calendar date in America/New_York. */
export function associationDateIso(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((value) => value.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/**
 * Display name for a Person, or the Roster Redaction fallback (#205).
 *
 * The fallback is a stable, non-identifying label derived from the durable
 * Party id — the SAME string on every surface for EVERY viewer, board
 * included. A privileged "formerly …" variant would defeat the mechanism:
 * redaction exists because a legal or policy obligation says the value must be
 * gone. Every read that renders a Person name goes through this function; a
 * surface with its own fallback is a bug.
 */
export function personDisplayLabel(
  fullName: string | null | undefined,
  partyId: string,
): string {
  return fullName ?? `Resident ${partyId.slice(0, 8)}`;
}

/**
 * Mask an email for display to a third party: keep the first character of the
 * local part and the full domain (`ned@example.test` → `n***@example.test`).
 * The `***` is fixed-width so it never leaks the local-part length. Anything
 * without a usable local part and domain masks entirely to `***`.
 */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at <= 0) return '***';
  const domain = email.slice(at + 1);
  if (!domain) return '***';
  return `${email[0]}***@${domain}`;
}

/**
 * Mask a contact for display to a third party: only its last four characters,
 * so an owner can tell which contact they gave without the page repeating it
 * (`555-555-0142` → `***0142`, `ned@example.test` → `***test`). A phone
 * number counts digits only. Anything shorter than five characters masks
 * entirely to `***`, so the mask never shows the whole value.
 */
export function maskContact(channel: 'email' | 'sms', value: string): string {
  const shown = channel === 'sms' ? value.replace(/\D/g, '') : value;
  return shown.length <= 4 ? '***' : `***${shown.slice(-4)}`;
}

/** The Association Day after `day` (`YYYY-MM-DD`). */
export function dayAfter(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Human-readable Lot reference; the caller continues to use its internal ID. */
export function formatLotLabel(lot: {
  address: string;
  unit?: string | null;
  platLotNumber?: string | null;
}): string {
  const address = lot.unit ? `${lot.address} ${lot.unit}` : lot.address;
  return lot.platLotNumber ? `${address} - Lot ${lot.platLotNumber}` : address;
}

/**
 * A Lot as the voting pages name it to its own holders (#726): "Lot 12 · 101
 * Oak Lane", number first as the Elections and Vote artboards draw it, or
 * the address alone when the plat number is blank.
 */
export function formatLotName(lot: {
  address: string;
  platLotNumber: string | null;
}): string {
  return lot.platLotNumber
    ? `Lot ${lot.platLotNumber} · ${lot.address}`
    : lot.address;
}
