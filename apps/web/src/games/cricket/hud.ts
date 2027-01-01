import { reactive } from 'vue';
import type { BatLook, BodySide, BattingState } from '@mp/game-kit';
import type { BallResult, Pace, Phase } from './over';
import type { Way } from './play';
import type { Explained } from './explain';
import { emptyBoard, type Board, type Placed } from './board';

/** The hands' speed around one ball, as points for a small picture: x 0..1, y 0..1 (1 is fast). */
export interface Trace {
  readonly line: string;
  /** Moments with the hands out of view, as stretches of x. */
  readonly gaps: readonly (readonly [from: number, to: number])[];
}
export interface BallRow {
  readonly result: BallResult;
  readonly said: Explained;
  readonly trace: Trace | null;
}

/** Set by the game: ends a practice, which has no end of its own. */
export const actions = { stop: (): void => undefined };

/** What the overlay shows. The game writes it; Vue only redraws what changed. */
export const hud = reactive({
  ball: 1,
  runs: 0,
  phase: 'wait' as Phase,
  rows: [] as BallRow[],
  /** The hand the player bats with, and whether the stance showed it. */
  side: 'right' as BodySide,
  sideKnown: false,
  hands: 'no_body' as BattingState['hands'],
  /** A real bat or stick in the player's hands, as far as the camera can tell. */
  bat: 'off' as BatLook,
  /** The delay learned from the swings, ms. */
  delay: 0,
  advice: '',
  /** The whole test as text, for the QR code. */
  record: '',
  /** Nobody plays: the batter shows the game by himself. */
  show: false,
  /** The results are up; afterwards the start screen waits for the next player. */
  results: false,
  board: emptyBoard as Board,
  /** The round just played, on today's board. */
  placed: null as Placed | null,
  /** How the round on the screen is played, and what it has to beat; null without a target. */
  way: 'six' as Way,
  target: null as number | null,
  won: false,
  /** The ball of that round now: it may follow the player. */
  pace: 'slow' as Pace,
});
