/**
 * Points for two players: together for one goal, or each for themselves. Pure and small; a game
 * brings its own points.
 */
import type { BodySide } from './types';

export type PairMode = 'together' | 'against';

export interface PairRules {
  readonly mode: PairMode;
  /** Together: the round is won at this sum. */
  readonly goal?: number;
  /** Together: ...and only when each of them brought this much, so that nobody just watches. */
  readonly each?: number;
  /** Against each other: a lead up to this is a draw. */
  readonly drawWithin?: number;
}

export type PairScore = Readonly<Record<BodySide, number>>;
export const NO_POINTS: PairScore = Object.freeze({ left: 0, right: 0 });

/** Points for one side; nothing ever goes below zero, and nobody pays for the other one. */
export const addPoints = (score: PairScore, side: BodySide, points: number): PairScore => ({
  ...score,
  [side]: Math.max(0, score[side] + points),
});

export interface PairResult {
  readonly total: number;
  /** Together: 0..1 of the goal; 1 only when it is reached. Against each other: null. */
  readonly goalShare: number | null;
  readonly reached: boolean;
  /** Together: whose part is still missing. */
  readonly needs: readonly BodySide[];
  /** Against each other: who is ahead; null for a draw, and together always. */
  readonly leader: BodySide | null;
}

export function pairResult(score: PairScore, rules: PairRules): PairResult {
  const total = score.left + score.right;
  if (rules.mode === 'against') {
    const lead = score.left - score.right;
    return {
      total,
      goalShare: null,
      reached: false,
      needs: [],
      leader: Math.abs(lead) <= (rules.drawWithin ?? 0) ? null : lead > 0 ? 'left' : 'right',
    };
  }
  const goal = rules.goal ?? Infinity;
  const each = rules.each ?? 0;
  const needs = (['left', 'right'] as const).filter((side) => score[side] < each);
  const reached = total >= goal && needs.length === 0;
  return {
    total,
    goalShare: reached ? 1 : Number.isFinite(goal) && goal > 0 ? Math.min(0.99, total / goal) : 0,
    reached,
    needs,
    leader: null,
  };
}
