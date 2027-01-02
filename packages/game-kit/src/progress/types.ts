/**
 * What a game can offer to reach: goals that are done once, small challenges for a day or a week, a
 * path from practice to harder play, and extras for the eye. A game brings them in its own
 * `goals.ts` (see docs/commercial-edition/GAME_IMPROVEMENTS.md, "Goals and challenges"); without one
 * it works the same, only personal bests are kept. Pure data.
 *
 * Never a goal for strength, height, getting tired, long play, or playing every day.
 */
import type { PlayLevel, PlayStyle } from '../player/style';

/** One text in both languages. No Tamil reader has checked the Tamil ones yet. */
export interface Words {
  readonly en: string;
  readonly ta: string;
}

/** What has to happen, read from the round reports alone (`game.report`). */
export interface Need {
  /**
   * A figure of the game's own report, or one of these: `rounds` (every real round is 1),
   * `practice` (every practice round is 1), `score`, `ways` (how many different ways of playing,
   * over all rounds) and `waysWon` (in how many of them a round was won: the figure `won`). The
   * last two are not for a challenge.
   */
  readonly stat: string;
  readonly n: number;
  /** All in one round. Without it rounds add up. */
  readonly once?: true;
  readonly mode?: string;
  readonly levels?: readonly PlayLevel[];
  /** A round counts only while this figure of it is not higher, like "no more than one stumble". */
  readonly atMost?: { readonly stat: string; readonly n: number };
}

export interface Goal {
  /**
   * Small letters, digits and dashes, at most 32. It is kept with the player, so its meaning never
   * changes: for another goal take another id.
   */
  readonly id: string;
  /** What to do, short: "Collect 20 coins in one run". */
  readonly text: Words;
  readonly need: Need;
}
export interface Achievement extends Goal {
  readonly name: Words;
}

/** What a challenge can't do without: it is not offered to somebody with such a wish. */
export type Wish = 'noJump' | 'noSquat' | 'seated' | 'slower';
export type Wishes = Pick<PlayStyle, Wish | 'level'>;
export interface Challenge extends Goal {
  readonly span: 'day' | 'week';
  /** About how long it takes, a guess: a day's challenges together stay near ten. */
  readonly minutes: number;
  readonly not?: readonly Wish[];
}

/** One step of the path. Who did a later one needs no earlier one. */
export interface Step extends Goal {
  /** Said once when the step is done: what could suit the player now. Only ever an idea. */
  readonly next?: Words;
}

/** Something for the eye that came with an achievement. Nothing that was there before is locked. */
export interface Extra {
  readonly id: string;
  readonly name: Words;
  readonly colour: string;
  /** The achievement of this game that brings it. */
  readonly after: string;
}

export interface GameGoals {
  /** What a personal best is measured by; leave it out where comparing makes no sense. */
  readonly best?: {
    readonly stat: string;
    readonly unit: Words;
    /** Figures that make it another kind of round (helped, gentler): each has its own best. */
    readonly apart?: readonly string[];
    /** Where the game itself has kept this best since before there were goals, by its name here. */
    readonly older?: Readonly<Record<string, string>>;
  };
  /** The ways of playing that the report names, as a player calls them. */
  readonly ways?: Readonly<Record<string, Words>>;
  readonly achievements: readonly Achievement[];
  readonly missions: readonly Goal[];
  readonly path: readonly Step[];
  readonly challenges: readonly Challenge[];
  readonly extras?: readonly Extra[];
}
/** Checks the shape of a game's goals while they are written. */
export const defineGoals = (goals: GameGoals): GameGoals => goals;

/** A game as this part needs it. */
export interface GoalGame {
  readonly id: string;
  readonly title: string;
  readonly suits?: readonly Wish[];
  readonly goals: GameGoals | null;
}
