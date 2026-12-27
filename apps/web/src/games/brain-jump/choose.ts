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
  /** False while the camera does not see the child; what the other values say is then no news. */
  readonly seen?: boolean;
}

export interface Tuning {
  /** A small step or a good lean reaches a side board; coming back needs less. */
  readonly enter: number;
  readonly exit: number;
  /** Standing at a board: this long, with at least two readings, and hardly moving (s, lengths). */
  readonly settle: number;
  readonly still: number;
  /** The hand stays up this long to answer; shorter gaps in seeing it do not matter (s). */
  readonly hold: number;
  readonly gap: number;
  /** After a jump the player must still be at the same board this long after landing (s). */
  readonly landed: number;
  /**
   * Only time between two readings that both show the hand counts, and at most this much of it (s).
   * A camera that falls silent with the hand up therefore never answers for the child.
   */
  readonly trust: number;
}

export const tuning: Tuning = {
  enter: 0.5,
  exit: 0.28,
  settle: 0.35,
  still: 0.3,
  hold: 0.7,
  gap: 0.25,
  landed: 0.35,
  trust: 0.5,
};

/** What a grown-up can pick: how far to step, and how long the hand stays up. */
export const reaches = { small: 0.36, normal: 0.5, big: 0.7 } as const;
export const holds = { short: 0.5, normal: 0.7, long: 1.2 } as const;
export type Reach = keyof typeof reaches;
export type Hold = keyof typeof holds;

export function tuned(reach: Reach = 'normal', hold: Hold = 'normal'): Tuning {
  const enter = reaches[reach];
  // The way back stays the same share of the way there, so a board never flickers.
  return {
    ...tuning,
    enter,
    exit: enter * 0.56,
    still: Math.min(0.3, enter * 0.7),
    hold: holds[hold],
  };
}

export interface Choice {
  readonly lane: Lane;
  /** 0 to 1 of the raised hand's hold. */
  readonly hold: number;
  /** Chosen, in this very frame. */
  readonly answered: boolean;
}

export class Chooser {
  lane: Lane = 0;
  /** Seconds the hand has been up, as far as readings show it. */
  private held = 0;
  private wasRaised = false;
  /** Since the newest reading came in (s). */
  private waited = 0;
  private lost = 0;
  private down = 0;
  private armed = false;
  private at = 0;
  private readings: { t: number; x: number }[] = [];
  private jump: { x: number; since: number; landed: boolean } | null = null;

  constructor(public tune: Tuning = tuning) {}

  /** Nothing done so far counts any more: the hand must come down first. */
  rest(): void {
    this.held = this.down = this.at = this.waited = this.lost = 0;
    this.armed = this.wasRaised = false;
    this.readings = [];
    this.jump = null;
  }
  /** A jump was seen; it answers if they come down where they stood. */
  jumped(x: number): void {
    if (this.settled()) this.jump = { x, since: 0, landed: false };
  }

  advance(dt: number, b: Body): Choice {
    const c = this.tune;
    if (b.seen === false) {
      // Out of the picture: the board stays, and whatever was begun is forgotten.
      this.lost += dt;
      if (this.lost > c.gap) {
        const { lost } = this;
        this.rest();
        this.lost = lost;
      }
      return { lane: this.lane, hold: 0, answered: false };
    }
    this.lost = 0;
    this.at += dt;
    this.waited += dt;
    const last = this.readings.at(-1);
    const fresh = !last || b.timestampMs !== last.t;
    /** What this reading proves about the time since the one before it (s). */
    let step = 0;
    if (fresh) {
      step = last ? Math.min(c.trust, Math.max(0, (b.timestampMs - last.t) / 1000)) : 0;
      this.waited = 0;
      this.readings.push({ t: b.timestampMs, x: b.sideways });
      const from = b.timestampMs - c.settle * 1000;
      // The newest two stay however far apart they are: a slow camera has no more.
      this.readings = this.readings.filter((r, i, all) => r.t >= from || i >= all.length - 2);
    }
    const lane = this.laneOf(b.sideways);
    if (lane !== this.lane) {
      this.lane = lane;
      this.held = this.at = 0;
      this.wasRaised = false;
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
      if (fresh && this.wasRaised && (this.held > 0 || this.settled())) this.held += step;
      // Walking on with the hand up: not an answer yet.
      if (this.spread() > c.still * 1.6) this.held = 0;
    }
    if (fresh) this.wasRaised = Boolean(b.raised) && this.armed;
    let answered = this.held >= c.hold - 1e-6;
    if (this.jump) {
      if (b.airborne) {
        this.jump.since = 0;
        this.jump.landed = false;
      } else if (fresh) {
        if (this.jump.landed) this.jump.since += step;
        this.jump.landed = true;
      }
      if (Math.abs(b.sideways - this.jump.x) > c.still) this.jump = null;
      else if (this.jump.since >= c.landed) answered = true;
    }
    // Between readings the ring runs on a little, but it is never full before the camera agrees.
    const ahead = b.raised && this.wasRaised ? Math.min(this.waited, c.trust) : 0;
    const hold = answered ? 1 : Math.min(0.95, (this.held + (this.held > 0 ? ahead : 0)) / c.hold);
    if (answered) this.rest();
    return { lane: this.lane, hold, answered };
  }

  private laneOf(x: number): Lane {
    const c = this.tune;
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
    const c = this.tune;
    return this.at >= c.settle && this.readings.length >= 2 && this.spread() <= c.still;
  }
}

/** What the camera says about the hands of a child who sits. */
export interface Hands {
  readonly timestampMs: number;
  readonly raised: 'left' | 'right' | null;
  readonly both?: boolean;
  readonly seen?: boolean;
}

/**
 * For a child who sits: the left hand is the left board, the right hand the right one, and both
 * together the middle. As with standing, only time that readings prove counts, and the hands must
 * come down before they can answer again.
 */
export class HandChooser {
  lane: Lane = 0;
  private held = 0;
  private waited = 0;
  private down = 0;
  private armed = false;
  private last: number | null = null;
  private showing: Lane | null = null;

  constructor(public tune: Tuning = tuning) {}

  rest(): void {
    this.held = this.waited = this.down = 0;
    this.armed = false;
    this.showing = null;
  }

  advance(dt: number, b: Hands): Choice {
    const c = this.tune;
    if (b.seen === false) {
      this.rest();
      this.last = null;
      return { lane: this.lane, hold: 0, answered: false };
    }
    this.waited += dt;
    const fresh = b.timestampMs !== this.last;
    const step =
      fresh && this.last !== null
        ? Math.min(c.trust, Math.max(0, (b.timestampMs - this.last) / 1000))
        : 0;
    if (fresh) {
      this.last = b.timestampMs;
      this.waited = 0;
    }
    const at: Lane | null = b.both ? 0 : b.raised === 'left' ? -1 : b.raised === 'right' ? 1 : null;
    if (at === null) {
      this.down += dt;
      if (this.down > c.gap) {
        this.held = 0;
        this.showing = null;
        this.armed = true;
      }
    } else {
      this.down = 0;
      if (this.armed && fresh) {
        // The other hand came up too, or went down: the hold begins again.
        if (at === this.showing) this.held += step;
        else this.held = 0;
        this.showing = at;
        this.lane = at;
      }
    }
    const answered = this.held >= c.hold - 1e-6;
    const ahead = at !== null && this.held > 0 ? Math.min(this.waited, c.trust) : 0;
    const hold = answered ? 1 : Math.min(0.95, (this.held + ahead) / c.hold);
    if (answered) this.rest();
    return { lane: this.lane, hold, answered };
  }
}
