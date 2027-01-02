/** A day or a month to look at, and its neighbours. Pure. */
import { dayOf } from '../exhibition/tally';
import { daySpan, monthSpan, type Span } from '../venue/numbers';

export interface Period {
  readonly kind: 'day' | 'month';
  /** Any moment inside it. */
  readonly at: number;
}
export const spanOf = (p: Period): Span =>
  p.kind === 'day' ? daySpan(dayOf(p.at)) : monthSpan(p.at);
/** One further back (-1) or on (1); never beyond `now`. */
export function step(p: Period, by: -1 | 1, now: number): Period {
  const span = spanOf(p);
  const at = by < 0 ? span.from - 1 : span.to;
  return at > now ? p : { kind: p.kind, at };
}
export const isNow = (p: Period, now: number): boolean => spanOf(p).to > now;
