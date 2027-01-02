/**
 * Ways to play beside the rally: a short challenge, practice without an end, a chosen difficulty and
 * easy arms. Pure, but for the little that the start screen shows; nothing of it is kept.
 */
import { reactive } from 'vue';
import type { PlayLevel, PlayStyle } from '@mp/game-kit';
import { Pace } from './pace';
import type { Shot, Wishes } from './rally';

/** `rally`: two minutes, three lives. `free`: no clock, no lives, no points that count. */
export const ways = ['rally', 'quick30', 'quick60', 'free'] as const;
export type Way = (typeof ways)[number];
export const secondsOf: Readonly<Record<Way, number>> = {
  rally: 120,
  quick30: 30,
  quick60: 60,
  free: Infinity,
};
export const play = reactive({
  way: 'rally' as Way,
  /** `adaptive` is how it always was: the speed follows the player. */
  level: 'adaptive' as PlayLevel,
  gentle: false,
});
export function freshPlay(style?: Readonly<PlayStyle>): void {
  Object.assign(play, { way: 'rally', level: style?.level ?? 'adaptive', gentle: false });
}

/** Times the designed speed, for who chose one: it does not follow the player. */
const chosen: Readonly<Partial<Record<PlayLevel, number>>> = {
  easy: 0.78,
  normal: 1,
  advanced: 1.22,
};
/** A speed that stays. */
export class FixedPace extends Pace {
  constructor(private readonly fixed: number) {
    super(fixed);
  }
  override get tempo(): number {
    return this.fixed;
  }
}
/** `calm`: the share of the speed that a slower game or easy arms leave. */
export const calmOf = (style: Pick<PlayStyle, 'slower'>, gentle: boolean): number =>
  (style.slower ? 0.85 : 1) * (gentle ? 0.9 : 1);
export function paceOf(level: PlayLevel, last: number, calm: number): Pace {
  const speed = chosen[level];
  if (speed !== undefined) return new FixedPace(speed * calm);
  return calm === 1 ? new Pace(last) : new CalmPace(last, calm);
}
/** Follows the player, a share slower. */
class CalmPace extends Pace {
  constructor(
    start: number,
    private readonly calm: number,
  ) {
    super(start);
  }
  override get tempo(): number {
    return super.tempo * this.calm;
  }
}

/** What the balls and the rings are like for this player; `gentle`: no arms above the head. */
export function wishesOf(
  style: Pick<PlayStyle, 'noSquat' | 'seated' | 'biggerTargets'>,
  gentle: boolean,
): Wishes {
  return {
    noHigh: gentle,
    noLow: style.noSquat || style.seated,
    near: style.seated,
    bigger: style.biggerTargets,
  };
}
/** Seconds more to hit a ball, for who wants them. */
export const extraOf = (style: Pick<PlayStyle, 'longerWindows'>): number =>
  style.longerWindows ? 0.15 : 0;

const bestKey = 'wallvolley.rally.v1';
/** The best rally, one list for each way of playing that is a game of its own. */
export function bestKeyOf(way: Way, level: PlayLevel, easier: boolean): string {
  // As it always was: the long rally whose speed follows the player.
  if (way === 'rally' && level === 'adaptive' && !easier) return bestKey;
  return `wallvolley.best.${way}.${level}${easier ? '.gentle' : ''}.v1`;
}
export const bestKeys: readonly string[] = ways.flatMap((way) =>
  (['easy', 'normal', 'advanced', 'adaptive'] as const).flatMap((level) =>
    [false, true].map((easier) => bestKeyOf(way, level, easier)),
  ),
);

/** So many hits with one hand are looked at, and so large a share of them is too much. */
const looked = 10;
const tooMuch = 0.75;
/** After a hint there is time to follow it. */
const quietHits = 12;
/** Arms may hang for a moment after so long. */
const restAfterS = 75;

/**
 * Watches over the arms: one that does nearly all the work, and a long time without a rest. Says
 * nothing about health; it only reminds. Pure.
 */
export class ArmWatch {
  private hits: ('left' | 'right')[] = [];
  private since = quietHits;
  private seconds = 0;

  /** A swing that played a ball. Returns the arm to use more, or null. */
  swing(hand: 'left' | 'right'): 'left' | 'right' | null {
    this.hits = [...this.hits.slice(1 - looked), hand];
    this.since++;
    if (this.hits.length < looked || this.since < quietHits) return null;
    const left = this.hits.filter((h) => h === 'left').length / looked;
    if (Math.max(left, 1 - left) < tooMuch) return null;
    this.since = 0;
    return left > 0.5 ? 'right' : 'left';
  }
  /** Every frame of play. True when it is time to let the arms hang. */
  advance(dt: number): boolean {
    this.seconds += dt;
    if (this.seconds < restAfterS) return false;
    this.seconds = 0;
    return true;
  }
  get left(): number {
    return this.hits.filter((h) => h === 'left').length;
  }
}
export const isSwing = (shot: Shot | null): boolean => shot === 'smash';
