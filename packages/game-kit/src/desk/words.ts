/**
 * The desk's words. English now, written where they are used; a Tamil text goes into `TA` under its
 * English one and is shown at once. Nobody has written or checked the Tamil yet, so the desk stays
 * in English until the table is filled.
 */
import { language } from '../i18n';
import type { CommandProblem, EndReason, PayMethod, WaitReason } from '../venue/types';

const TA: Readonly<Record<string, string>> = {};

export function w(en: string, params: Readonly<Record<string, string | number>> = {}): string {
  const text = (language.value === 'ta' ? TA[en] : undefined) ?? en;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => String(params[name] ?? whole));
}

const money = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2 });
/** ₹1,20,000 or ₹99.50 */
export const rupees = (paise: number): string =>
  `${paise < 0 ? '−' : ''}₹${(paise % 100 ? exact : money).format(Math.abs(paise) / 100)}`;
/** What somebody typed, in paise; null when it is no amount. */
export function toPaise(text: string): number | null {
  const plain = text.replace(/[₹,\s]/g, '');
  return /^\d{1,7}(\.\d{1,2})?$/.test(plain) ? Math.round(Number(plain) * 100) : null;
}

/** 12:05, or 1:02:05 */
export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
export const timeOf = (ms: number): string =>
  new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
export const dateOf = (ms: number): string =>
  new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const PROBLEMS: Readonly<Record<CommandProblem, string>> = {
  not_signed_in: 'Please sign in with your PIN first.',
  not_allowed: 'Only the owner can do this.',
  busy: 'This station has a session already, or everything is stopped.',
  no_session: 'Nobody is playing here now.',
  unknown: 'That does not fit any more. Please look again.',
  too_much: 'That is more than is possible here.',
  reason_missing: 'Please say why.',
  not_licensed: 'The licence has ended. Only free demonstrations can begin.',
  no_price: 'The owner has to set a price for this first.',
  not_saved: 'NOT SAVED. The device could not write it down. Please try again.',
};
export const METHOD_NAMES: Readonly<Record<PayMethod, string>> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  other: 'Other',
};
export const WAITS: Readonly<Record<WaitReason, string>> = {
  operator: 'Paused by staff',
  player_lost: 'The camera does not see the player',
  camera: 'Camera trouble',
  menu: 'A menu is open',
  between_rounds: 'Between two rounds',
};
export const ENDS: Readonly<Record<EndReason, string>> = {
  time_up: 'Time used up',
  operator: 'Ended by staff',
  left: 'Left early',
  emergency: 'Emergency',
  moved: 'Moved to another station',
  lost_power: 'Cut off (power or closing)',
};
