/**
 * Tables for a spreadsheet: UTF-8 with its mark in front, so that Tamil opens right in Excel, and
 * no cell that a spreadsheet would run as a formula. Pure.
 */
import { dayOf } from '../exhibition/tally';
import type { Span } from './numbers';
import type { DeskState } from './types';

type Cell = string | number | null;

/** A text that begins like a formula gets an apostrophe in front; numbers stay numbers. */
export function cell(value: Cell): string {
  if (value === null) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  const safe = /^[\s]*[=+\-@\t\r＝＋－＠]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
export const csv = (rows: readonly (readonly Cell[])[]): string =>
  `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;

const two = (n: number): string => String(n).padStart(2, '0');
/** Local day and time, as a spreadsheet reads them. */
export function stamp(ms: number | null): string {
  if (ms === null) return '';
  const d = new Date(ms);
  return `${dayOf(ms)} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}
const rupees = (paise: number): number => paise / 100;
const minutes = (ms: number | null): number | null =>
  ms === null ? null : Math.round(ms / 6000) / 10;

/** `station`: a station's own name for its id. */
type Names = (id: string) => string;

export function sessionsCsv(state: DeskState, { from, to }: Span, station: Names): string {
  return csv([
    [
      'Date',
      'Station',
      'Player',
      'Package',
      'Demonstration',
      'Minutes given',
      'Minutes played',
      'Started',
      'Ended',
      'End',
      'Games',
      'Rounds',
      'Interruptions',
    ],
    ...[...state.sessions.values()]
      .filter((s) => s.createdAt >= from && s.createdAt < to)
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((s) => [
        dayOf(s.createdAt),
        station(s.station),
        s.alias,
        s.packageName,
        s.demo ? 'yes' : 'no',
        minutes(s.budgetMs),
        minutes(s.playedMs),
        stamp(s.startedAt),
        stamp(s.endedAt),
        s.endReason,
        s.games.join(' '),
        s.rounds,
        s.interruptions,
      ]),
  ]);
}

export function chargesCsv(state: DeskState, { from, to }: Span, station: Names): string {
  return csv([
    [
      'Date',
      'Station',
      'Receipt',
      'Package',
      'Price (Rs)',
      'Discount (Rs)',
      'Due (Rs)',
      'Refunded (Rs)',
      'Kept (Rs)',
      'Method',
      'State',
      'Complimentary',
      'Reason',
      'Reference',
      'Asked for',
      'Confirmed',
    ],
    ...[...state.charges.values()]
      .filter((c) => c.at >= from && c.at < to)
      .sort((a, b) => a.at - b.at)
      .map((c) => [
        dayOf(c.at),
        station(c.station),
        c.receipt,
        c.packageName,
        rupees(c.pricePaise),
        rupees(c.discountPaise),
        rupees(c.duePaise),
        rupees(c.refundedPaise),
        rupees(c.state === 'confirmed' ? c.duePaise - c.refundedPaise : 0),
        c.method,
        c.state,
        c.complimentary ? 'yes' : 'no',
        c.reason,
        c.reference,
        stamp(c.at),
        stamp(c.confirmedAt),
      ]),
  ]);
}

export function roundsCsv(state: DeskState, { from, to }: Span, station: Names): string {
  return csv([
    ['Time', 'Station', 'Player', 'Game', 'Mode', 'Level', 'Score', 'Seconds', 'End'],
    ...state.rounds
      .filter((r) => r.at >= from && r.at < to)
      .sort((a, b) => a.at - b.at)
      .map((r) => [
        stamp(r.at),
        station(r.station),
        r.alias,
        r.game,
        r.mode,
        r.level,
        r.score,
        Math.round(r.seconds),
        r.ended,
      ]),
  ]);
}
