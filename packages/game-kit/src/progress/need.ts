/** What one round adds to a goal. Pure. */
import type { RoundReport } from '../game/report';
import type { Need } from './types';

/** `left` never counts; practice counts for goals about practice and for nothing else. */
export function countsFor(need: Need, r: RoundReport): boolean {
  if (r.ended === 'left') return false;
  if ((r.ended === 'practice') !== (need.stat === 'practice')) return false;
  if (need.mode !== undefined && need.mode !== r.mode) return false;
  if (need.levels && !need.levels.includes(r.level)) return false;
  return !need.atMost || figure(r, need.atMost.stat) <= need.atMost.n;
}

export function figure(r: RoundReport, stat: string): number {
  if (stat === 'rounds' || stat === 'practice') return 1;
  const v = stat === 'score' ? r.score : (r.stats[stat] ?? 0);
  return Number.isFinite(v) ? Math.max(0, v) : 0;
}

/**
 * How far the goal is after this round, from how far it was. Of `once` goals the best single round
 * counts; `ways` says how many were played and won so far, this round's among them.
 */
export interface Ways {
  readonly ways: number;
  readonly waysWon: number;
}
export const isWays = (stat: string): stat is keyof Ways => stat === 'ways' || stat === 'waysWon';
export function after(need: Need, before: number, r: RoundReport, ways: Ways): number {
  if (!countsFor(need, r)) return before;
  if (isWays(need.stat)) return Math.max(before, ways[need.stat]);
  const v = figure(r, need.stat);
  return need.once ? Math.max(before, v) : before + v;
}
