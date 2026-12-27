/**
 * Which board the player stands at, and when they have really chosen it. Made for a phone that
 * sends few and late readings and for children who hop, wave and walk with a hand up: a board
 * counts only once they stand at it, and the hand must come down before it can answer again. Pure.
 */
export type Lane = -1 | 0 | 1;

export interface Body {
  /** Clock of the newest reading; the same until the next one comes. */
  readonly timestampMs: number;
  /** Body lengths (shoulders to hips) from the standing spot, + is right on the screen. */
  readonly sideways: number;
  readonly raised: unknown;
  readonly airborne: boolean;
}

export const tuning = {
  /** A small step or a good lean reaches a side board; coming back needs less. */
  enter: 0.5,
  exit: 0.28,
  /** Standing at a board: this long, with at least two readings, and hardly moving (s, lengths). */
  settle: 0.35,
  still: 0.3,
  /** The hand stays up this long to answer; shorter gaps in seeing it do not matter (s). */
  hold: 0.7,
  gap: 0.25,
  /** After a jump the player must still be at the same board this long after landing (s). */
  landed: 0.35,
} as const;

export interface Choice {
  readonly lane: Lane;
  /** 0 to 1 of the raised hand's hold. */
  readonly hold: number;
  /** Chosen, in this very frame. */
  readonly answered: boolean;
}

export class Chooser {
  lane: Lane = 0;
  private held = 0;
  private down = 0;
  private armed = false;
  private at = 0;
  private readings: { t: number; x: number }[] = [];
  private jump: { x: number; since: number } | null = null;

  /** Nothing done so far counts any more: the hand must come down first. */
  rest(): void {
    this.held = this.down = this.at = 0;
    this.armed = false;
    this.readings = [];
    this.jump = null;
  }
  /** A jump was seen; it answers if they come down where they stood. */
  jumped(x: number): void {
    if (this.settled()) this.jump = { x, since: 0 };
  }

  advance(dt: number, b: Body): Choice {
    const c = tuning;
    this.at += dt;
    const last = this.readings.at(-1);
    if (!last || b.timestampMs !== last.t) {
      this.readings.push({ t: b.timestampMs, x: b.sideways });
      const from = b.timestampMs - c.settle * 1000;
      // The newest two stay however far apart they are: a slow camera has no more.
      this.readings = this.readings.filter((r, i, all) => r.t >= from || i >= all.length - 2);
    }
    const lane = this.laneOf(b.sideways);
    if (lane !== this.lane) {
      this.lane = lane;
      this.held = this.at = 0;
      this.jump = null;
      this.readings = this.readings.slice(-1);
    }

    if (b.raised) this.down = 0;
    else {
      this.down += dt;
      if (this.down > c.gap) {
        this.held = 0;
        this.armed = true;
      }
    }
    if (b.raised && this.armed) {
      if (this.held > 0 || this.settled()) this.held += dt;
      // Walking on with the hand up: not an answer yet.
      if (this.spread() > c.still * 1.6) this.held = 0;
    }
    let answered = this.held >= c.hold;
    if (this.jump) {
      if (b.airborne) this.jump.since = 0;
      else this.jump.since += dt;
      if (Math.abs(b.sideways - this.jump.x) > c.still) this.jump = null;
      else if (this.jump.since >= c.landed) answered = true;
    }
    const hold = Math.min(1, this.held / c.hold);
    if (answered) this.rest();
    return { lane: this.lane, hold, answered };
  }

  private laneOf(x: number): Lane {
    const c = tuning;
    if (x >= c.enter) return 1;
    if (x <= -c.enter) return -1;
    if (this.lane === 1 && x > c.exit) return 1;
    if (this.lane === -1 && x < -c.exit) return -1;
    return 0;
  }
  private spread(): number {
    const xs = this.readings.map((r) => r.x);
    return xs.length ? Math.max(...xs) - Math.min(...xs) : 0;
  }
  private settled(): boolean {
    return this.at >= tuning.settle && this.readings.length >= 2 && this.spread() <= tuning.still;
  }
}
