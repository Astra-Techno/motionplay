/**
 * The names of a day and of a week, by the device's own clock: the day is the calendar day, a week
 * begins on Monday, as in the halls' lists. A box without a battery may think it is 1970: then that
 * is the day, and nothing else changes. Pure.
 */
import { dayOf } from '../exhibition/tally';
import { weekOf } from '../venue/boards';

export type Span = 'day' | 'week';
/** Like `d2027-01-02`, and for a week its Monday: `w2026-12-28`. */
export const spanKey = (span: Span, ms: number): string =>
  span === 'day' ? `d${dayOf(ms)}` : `w${weekOf(ms)[0]!}`;
