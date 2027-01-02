/**
 * How long the app was used: one visit from opening it to closing it, or to half an hour in which
 * nothing happened. A screen that only stands there does not count, and when the power goes the visit
 * ends at the last moment that was seen, not at a guessed one. Pure: storage and clock come in.
 */
import { fieldsOf, readJson, type Store } from './keys';

export type VisitEnd = 'closed' | 'rested' | 'unknown';
export interface Visit {
  /** In seconds. */
  readonly active: number;
  /** In the background, in seconds. */
  readonly away: number;
  readonly rounds: number;
  readonly end: VisitEnd;
  /** ms since 1970: the last moment that was seen. */
  readonly at: number;
}
export interface VisitOptions {
  readonly store: Store;
  readonly key: string;
  readonly now: () => number;
  /** A clear yes to figures: without it nothing is kept, not even here. */
  readonly may: () => boolean;
  readonly ended: (visit: Visit) => void;
}

/** Somebody reads a screen for a while without a press. */
const STILL_HERE_MS = 2 * 60_000;
const REST_MS = 30 * 60_000;
/** The page is often loaded again by itself: that is the same visit. */
const SAME_MS = 5 * 60_000;
/** Between two looks; longer means that the device slept, and that is no use. */
const MOST_MS = 90_000;
const DAY_S = 86_400;

interface Kept {
  active: number;
  away: number;
  rounds: number;
  /** The last look. */
  seen: number;
  /** The last sign of somebody. */
  used: number;
  closed: boolean;
}

export function createVisits(o: VisitOptions) {
  let visit: Kept | null = read();

  function read(): Kept | null {
    const k = fieldsOf(readJson(o.store, o.key));
    const n = (name: string): number => {
      const v = k[name];
      return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0;
    };
    if (!n('seen')) return null;
    return {
      active: n('active'),
      away: n('away'),
      rounds: n('rounds'),
      seen: n('seen'),
      used: n('used'),
      closed: k['closed'] === true,
    };
  }
  const save = (): void => {
    if (visit) o.store.setItem(o.key, JSON.stringify(visit));
    else if (o.store.getItem(o.key) !== null) o.store.removeItem(o.key);
  };
  function end(why: VisitEnd): void {
    if (!visit) return;
    const v = visit;
    visit = null;
    save();
    const seconds = (ms: number): number => Math.min(DAY_S, Math.round(ms / 1000));
    if (v.active >= 1000)
      o.ended({
        active: seconds(v.active),
        away: seconds(v.away),
        rounds: Math.min(1000, v.rounds),
        end: why,
        at: v.used,
      });
  }
  function forget(): void {
    visit = null;
    save();
  }
  /** What the last visit left behind, when this page opens. */
  function begin(): void {
    if (!visit) return;
    if (!o.may()) return forget();
    const gone = o.now() - visit.seen;
    if (gone < 0 || gone > SAME_MS) end(visit.closed ? 'closed' : 'unknown');
    else visit.closed = false;
  }

  return {
    begin,
    /** A press, a touch, or a round that runs. */
    used(): void {
      if (!o.may()) return forget();
      const now = o.now();
      visit ??= { active: 0, away: 0, rounds: 0, seen: now, used: now, closed: false };
      visit.used = now;
    },
    round(): void {
      if (visit) visit.rounds++;
    },
    /** Every half a minute. `hidden`: another app is in front. */
    look(hidden: boolean): void {
      if (!visit) return;
      if (!o.may()) return forget();
      const now = o.now();
      const since = now - visit.seen;
      if (now - visit.used > REST_MS) return end('rested');
      if (since > 0 && since <= MOST_MS) {
        if (hidden) visit.away += since;
        else if (now - visit.used <= STILL_HERE_MS) visit.active += since;
      }
      visit.seen = now;
      save();
    },
    /** The page goes: whether for good is known when it opens again. */
    closing(): void {
      if (!visit) return;
      visit.closed = true;
      visit.seen = o.now();
      save();
    },
  };
}
