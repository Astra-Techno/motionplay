/**
 * When nobody plays, the game plays by itself to draw people in. Pure: when that starts and ends,
 * and how the batter meets his balls meanwhile.
 */
import { Over, type OverEvents } from './over';

/** Nobody ready to play for this long starts the show; somebody ready for this long ends it. */
export const showAfterMs = 12_000;
const backMs = 350;

export class ShowTimer {
  on = false;
  private alone = 0;
  private back = 0;

  /** Somebody touched a button or a key. */
  poke(): void {
    this.on = false;
    this.alone = this.back = 0;
  }
  /** `ready`: somebody stands in the picture, measured and seen. */
  update(ms: number, ready: boolean, after = showAfterMs): boolean {
    if (ready) {
      this.back += ms;
      if (this.back >= backMs) this.poke();
    } else {
      this.back = 0;
      this.alone += ms;
      if (this.alone >= after) this.on = true;
    }
    return this.on;
  }
}

/** Off the right moment, ms, and how hard: mostly fours and sixes, and a pull and a cut to see. */
const shots = [
  [20, 0.95],
  [-30, 0.9],
  [-170, 0.7],
  [10, 0.3],
  [0, 0.96],
  [180, 0.7],
] as const;

/** The over of the show, which starts again after its last ball. */
export class ShowOver {
  over: Over;
  private swungAt = 0;
  constructor(private readonly events: (over: () => Over) => OverEvents) {
    this.over = this.fresh();
  }
  restart(): void {
    this.over = this.fresh();
  }
  advance(ms: number): void {
    if (this.over.phase === 'done') this.over = this.fresh();
    const o = this.over;
    o.advance(ms);
    if (o.phase !== 'flight' || this.swungAt === o.number) return;
    const [off, power] = shots[(o.number - 1) % shots.length]!;
    if (o.clock < o.arrival + off - 130) return;
    this.swungAt = o.number;
    o.swing({ at: o.arrival + off, side: o.side, path: 'show', power: () => power });
  }
  private fresh(): Over {
    this.swungAt = 0;
    return new Over(
      { side: 'right', pace: 'slow', delay: 0 },
      this.events(() => this.over),
    );
  }
}
