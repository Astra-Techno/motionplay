/**
 * How old the camera's readings are when the game gets them, and how far apart. Pure. A phone that
 * plays alone draws the game and reads the camera on one chip: there both can be half a second,
 * and a ball that does not know it is long gone when the swing is seen.
 */
import type { CameraPace } from './over';

const keep = 20;
/** Longer than this is a pause, not a pace. */
const pauseMs = 1500;

const sorted = (list: readonly number[]) => [...list].sort((a, b) => a - b);
/** As long as the slow ones take; a hitch is left out. */
const late = (list: readonly number[]) => sorted(list)[Math.floor((list.length - 1) * 0.85)]!;

/** Slower than this, what the camera says about a moving bat is long over when it shows. */
const slowFromMs = 190;
const slowUntilMs = 160;
/** Nor does it help when quick readings come in bunches, with holes like this in between. */
const holesFromMs = 300;
const holesUntilMs = 250;

export class PaceMeter {
  /** Too few readings to follow a bat: the batter plays from the swings alone. */
  slow = false;
  private ages: number[] = [];
  private gaps: number[] = [];
  private last: number | null = null;

  /** `newest`: when the newest reading was taken, on the clock of `now`. Called for every frame. */
  update(newest: number | undefined, now: number): void {
    if (newest === undefined || newest === this.last) return;
    const gap = this.last === null ? 0 : newest - this.last;
    this.last = newest;
    if (now < newest || gap <= 0 || gap > pauseMs) return;
    this.gaps = [...this.gaps.slice(1 - keep), gap];
    // What happened right after the reading before this one is known only now.
    this.ages = [...this.ages.slice(1 - keep), Math.min(pauseMs, now - newest + gap)];
    const { everyMs } = this.read();
    const longMs = late(this.gaps);
    if (everyMs > slowFromMs || longMs > holesFromMs) this.slow = true;
    else if (everyMs < slowUntilMs && longMs < holesUntilMs) this.slow = false;
  }

  /** Nothing until a few readings came in. */
  read(): CameraPace {
    if (this.gaps.length < 3) return { ageMs: 0, everyMs: 0 };
    const { length } = this.gaps;
    // An uneven camera is waited for as long as its slow readings take; a hitch is left out.
    return {
      ageMs: late(this.ages),
      everyMs: sorted(this.gaps)[Math.floor(length / 2)]!,
    };
  }
}
