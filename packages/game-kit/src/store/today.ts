/**
 * When a list of today's scores is over, one rule for every game. At home an evening may go past
 * midnight: it ends 12 hours after the last round. In a hall today is the calendar day, as in the
 * organiser's own numbers, so that two lists of "today's best" never disagree. Pure.
 */
import { dayOf } from '../exhibition/tally';

export const EVENING_GAP_MS = 12 * 3600_000;

/** `lastMs`: when the last round on the list ended. `hall`: exhibition mode is on. */
export function stillToday(lastMs: number, nowMs: number, hall = false): boolean {
  if (hall) return dayOf(lastMs) === dayOf(nowMs);
  return Math.abs(nowMs - lastMs) <= EVENING_GAP_MS;
}
