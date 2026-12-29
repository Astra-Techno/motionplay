/**
 * What a movement means in space: a sweep is a nebula, a resting hand lights a star, a circle turns
 * into a planet, hands that open are a starburst, and a hand that goes from star to star draws a
 * constellation. Pure: the hands go in, wishes come out.
 */
import type { BodySide } from '@mp/game-kit';
import { CircleFinder } from '../core/gestures';

export type Element =
  'universe' | 'nebula' | 'stars' | 'planets' | 'comets' | 'asteroids' | 'constellation' | 'hole';

export interface Moving {
  readonly side: BodySide;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly painting: boolean;
  readonly stillMs: number;
}
export interface Spot {
  readonly id: number;
  readonly x: number;
  readonly y: number;
}

/** What the hands may ask of the universe. Places are the stage's units. */
export interface Wishes {
  /** The nearest bright star, or planet, within reach. */
  starNear(x: number, y: number, reach: number): Spot | null;
  planetNear(x: number, y: number, reach: number): Spot | null;
  /** A piece of cloud; `fresh` begins a new movement. */
  nebula(side: BodySide, x: number, y: number, dx: number, dy: number, fresh: boolean): void;
  /** Fine stars along a slow movement. */
  dust(side: BodySide, x: number, y: number, fresh: boolean): void;
  star(x: number, y: number): number;
  /** A star still in the hand: 0 just lit, 1 fully grown. */
  grow(star: number, share: number): void;
  planet(x: number, y: number, radius: number): void;
  /** Rings, then moons, for a planet that is there. */
  adorn(planet: number): void;
  belt(star: number | null, x: number, y: number, radius: number): void;
  comet(x: number, y: number, dx: number, dy: number): void;
  rocks(x: number, y: number, dx: number, dy: number, fresh: boolean): void;
  link(from: number, to: number): void;
  burst(x: number, y: number, size: number): void;
  hole(x: number, y: number, star: number | null): void;
  /** The gas of the circle that was just drawn falls together. */
  gather(side: BodySide, x: number, y: number, radius: number): void;
}

export const STILL_MS = 700;
/** Units a second: above the first it is a sweep, until it falls below the second. */
const SWEEP = [2.7, 1.6] as const;
/** A hand slower than this may take the line of a star it comes to. */
const TAKE = 3.2;
/** Units between two pieces. */
const STEP = { nebula: 0.62, dust: 0.42, rocks: 0.42 } as const;
/** How near a hand must come to a star to take its line. */
export const TOUCH = 0.75;
const LINE = { longest: 9.5, seconds: 5, fastest: 10 } as const;
/** A throw: this quick over this many units, nearly straight. */
const THROW = { pace: 15, units: 4, rest: 7 } as const;
const OPEN = { from: 2.7, to: 5.2, within: 1.1 } as const;
const GROWN_S = 2.6;

interface Line {
  from: number;
  x: number;
  y: number;
  since: number;
  went: number;
}
class HandState {
  seen = -9;
  down = false;
  x = 0;
  y = 0;
  still = 0;
  /** Units since the last piece. */
  gap = 0;
  sweeping = false;
  /** A movement is going on: the next piece belongs to it. */
  going = false;
  held: number | null = null;
  heldFrom = 0;
  /** The hand made something here; it must move on before it makes the next. */
  used = false;
  line: Line | null = null;
  quiet = 0;
  /** Straight run for a throw. */
  run = 0;
  rx = 0;
  ry = 0;
  readonly circles = new CircleFinder();
  lift(): void {
    this.down = this.sweeping = this.going = this.used = false;
    this.held = this.line = null;
    this.gap = this.run = 0;
    this.circles.reset();
  }
}

export class Rules {
  private readonly hands: Record<BodySide, HandState> = {
    left: new HandState(),
    right: new HandState(),
  };
  private closeAt = -9;
  private closeX = 0;
  private closeY = 0;
  private apart = 0;
  /** Units a second. */
  private opens = 0;
  private nextThrow = 0;
  private nextBurst = 0;
  private cupped = 0;
  element: Element = 'universe';

  constructor(private readonly wish: Wishes) {}

  /** The line a hand is pulling from a star right now. */
  lineOf(side: BodySide): Readonly<Line> | null {
    return this.hands[side].line;
  }
  /** Where a hand was last, while it paints. */
  at(side: BodySide): { readonly x: number; readonly y: number } | null {
    const s = this.hands[side];
    return s.down ? s : null;
  }
  /** The hand moves fast enough that the eye should rest. */
  get busy(): boolean {
    const { left, right } = this.hands;
    return left.sweeping || right.sweeping || !!left.line || !!right.line;
  }
  reset(): void {
    this.hands.left.lift();
    this.hands.right.lift();
  }

  hand(h: Moving, now: number): void {
    const s = this.hands[h.side];
    // It was away (a menu, the eraser): what it began is over.
    if (now - s.seen > 0.4) s.lift();
    const [dx, dy] = [h.x - s.x, h.y - s.y];
    s.seen = now;
    s.x = h.x;
    s.y = h.y;
    s.still = h.stillMs;
    if (!h.painting) {
      if (s.down) s.lift();
      return;
    }
    if (!s.down) {
      s.down = true;
      s.rx = h.x;
      s.ry = h.y;
      this.act(h, s, 0, 0, now);
      return;
    }
    this.act(h, s, dx, dy, now);
  }

  private act(h: Moving, s: HandState, dx: number, dy: number, now: number): void {
    const step = Math.hypot(dx, dy);
    const pace = Math.hypot(h.vx, h.vy);
    s.gap += step;
    if (h.stillMs < 200) s.used = false;
    s.sweeping = pace > (s.sweeping ? SWEEP[1] : SWEEP[0]);
    const resting = h.stillMs >= STILL_MS;
    const circle = s.circles.add(h.x, h.y, now * 1000);
    const { element: el, wish } = this;

    if (el === 'constellation') return this.connect(h, s, step, now);
    if (circle) {
      const done = this.round(h.side, circle);
      if (done) {
        s.quiet = now + 0.7;
        s.line = null;
        s.going = false;
        s.gap = s.run = 0;
        return;
      }
    }
    if (s.held !== null) {
      // The star is still in the hand.
      if (h.stillMs > 0 && Math.hypot(h.x - s.rx, h.y - s.ry) < 0.6) {
        wish.grow(s.held, Math.min(1, (now - s.heldFrom) / GROWN_S));
        return;
      }
      s.held = null;
    }
    if (resting && !s.used) {
      s.used = true;
      s.going = false;
      s.rx = h.x;
      s.ry = h.y;
      this.rest(h, s, now);
      return;
    }
    if (resting) return;

    if (el === 'universe' || el === 'stars') {
      if (this.follow(h, s, step, now)) return;
    }
    if (now < s.quiet || this.opening(now)) {
      s.gap = 0;
      return;
    }
    if (el === 'universe' || el === 'comets') this.thrown(h, s, step, pace, now);
    if (el === 'nebula' || (el === 'universe' && s.sweeping)) {
      if (s.gap < STEP.nebula && s.going) return;
      wish.nebula(h.side, h.x, h.y, h.vx, h.vy, !s.going);
      s.going = true;
      s.gap = 0;
    } else if (el === 'asteroids') {
      if (s.gap < STEP.rocks) return;
      wish.rocks(h.x, h.y, h.vx, h.vy, !s.going);
      s.going = true;
      s.gap = 0;
    } else if (el === 'universe' || el === 'stars') {
      if (s.gap < STEP.dust) return;
      wish.dust(h.side, h.x, h.y, !s.going);
      s.going = true;
      s.gap = 0;
    }
  }

  /** A circle: true when it became something. */
  private round(side: BodySide, c: { x: number; y: number; radius: number }): boolean {
    const { element: el, wish } = this;
    if (el === 'nebula' || el === 'stars' || el === 'comets') return false;
    if (el === 'hole') {
      wish.hole(c.x, c.y, null);
      return true;
    }
    const inside = c.radius * 0.7;
    const star = wish.starNear(c.x, c.y, inside);
    if (el === 'asteroids') {
      wish.belt(star?.id ?? null, c.x, c.y, c.radius);
      return true;
    }
    const planet = wish.planetNear(c.x, c.y, inside);
    if (el === 'universe') wish.gather(side, c.x, c.y, c.radius);
    if (planet) wish.adorn(planet.id);
    else if (star && el === 'universe') wish.belt(star.id, c.x, c.y, c.radius);
    else wish.planet(c.x, c.y, c.radius);
    return true;
  }

  /** The hand has stayed: what that makes. */
  private rest(h: Moving, s: HandState, now: number): void {
    const { element: el, wish } = this;
    if (el === 'planets') wish.planet(h.x, h.y, 1.05);
    else if (el === 'hole') wish.hole(h.x, h.y, null);
    else if (el === 'comets') wish.comet(h.x, h.y, h.side === 'left' ? 1 : -1, 0.3);
    else if (el === 'asteroids') wish.belt(wish.starNear(h.x, h.y, 1)?.id ?? null, h.x, h.y, 1.6);
    else if (el === 'nebula') wish.nebula(h.side, h.x, h.y, 0, 0, true);
    else if (!this.cupping(now)) {
      const near = wish.starNear(h.x, h.y, 0.6);
      if (near && el === 'universe') return; // it is lit already
      s.held = wish.star(h.x, h.y);
      s.heldFrom = now;
      s.line = null;
    }
  }

  /** From star to star. True while the hand pulls a line, and paints nothing else. */
  private follow(h: Moving, s: HandState, step: number, now: number): boolean {
    const { wish } = this;
    const near = wish.starNear(h.x, h.y, TOUCH);
    const pace = Math.hypot(h.vx, h.vy);
    if (s.line) {
      s.line.went += step;
      const straight = Math.hypot(h.x - s.line.x, h.y - s.line.y);
      if (near && near.id !== s.line.from) {
        wish.link(s.line.from, near.id);
        s.line = { from: near.id, x: near.x, y: near.y, since: now, went: 0 };
        return true;
      }
      if (near) {
        s.line.since = now;
        s.line.went = 0;
      }
      const lost =
        s.line.went > LINE.longest ||
        s.line.went > straight * 1.6 + 1.2 ||
        now - s.line.since > LINE.seconds ||
        pace > LINE.fastest;
      if (!lost) return true;
      s.line = null;
      s.gap = 0;
      return false;
    }
    // Only a hand that is at the star on purpose takes its line, not a sweep that goes over it.
    if (near && pace < TAKE) {
      s.line = { from: near.id, x: near.x, y: near.y, since: now, went: 0 };
      s.going = false;
      return true;
    }
    return false;
  }

  /** The constellation tool: every line drawn becomes one, with stars where it begins and bends. */
  private connect(h: Moving, s: HandState, step: number, now: number): void {
    const { wish } = this;
    const at = (): Spot => wish.starNear(h.x, h.y, TOUCH) ?? { id: wish.star(h.x, h.y), ...h };
    const line = s.line;
    if (!line) {
      const first = at();
      s.line = { from: first.id, x: first.x, y: first.y, since: now, went: 0 };
      return;
    }
    line.went += step;
    const [dx, dy] = [h.x - line.x, h.y - line.y];
    const far = Math.hypot(dx, dy);
    const near = wish.starNear(h.x, h.y, TOUCH * 0.8);
    if (near && near.id !== line.from) return this.node(s, near, now);
    if (far < 1.15) return;
    const heading = Math.atan2(h.vy, h.vx);
    const line0 = Math.atan2(dy, dx);
    const bend = Math.abs(Math.atan2(Math.sin(heading - line0), Math.cos(heading - line0)));
    const slow = Math.hypot(h.vx, h.vy) < 1.1;
    if (far > 2.9 || (bend > 0.75 && far > 1.3) || (slow && h.stillMs > 350))
      this.node(s, at(), now);
  }
  private node(s: HandState, to: Spot, now: number): void {
    if (s.line && s.line.from !== to.id) this.wish.link(s.line.from, to.id);
    s.line = { from: to.id, x: to.x, y: to.y, since: now, went: 0 };
  }

  private thrown(h: Moving, s: HandState, step: number, pace: number, now: number): void {
    const need = this.element === 'comets' ? 3.6 : THROW.pace;
    if (pace < need) {
      s.run = 0;
      s.rx = h.x;
      s.ry = h.y;
      return;
    }
    s.run += step;
    const straight = Math.hypot(h.x - s.rx, h.y - s.ry);
    if (now < this.nextThrow || straight < (this.element === 'comets' ? 2.2 : THROW.units)) return;
    if (straight < s.run * 0.93) return;
    this.wish.comet(h.x, h.y, h.vx / pace, h.vy / pace);
    this.nextThrow = now + (this.element === 'comets' ? 1.4 : THROW.rest);
    s.run = 0;
    s.rx = h.x;
    s.ry = h.y;
  }

  /** The hands were close, and are on their way apart. */
  private opening(now: number): boolean {
    const since = now - this.closeAt;
    return since > 0 && since < 0.5 && this.opens > 4 && this.bothPaint(now);
  }
  private bothPaint(now: number): boolean {
    return this.both(now) && this.hands.left.down && this.hands.right.down;
  }
  private both(now: number): boolean {
    const { left, right } = this.hands;
    return now - left.seen < 0.2 && now - right.seen < 0.2;
  }
  /** Both hands around one star. */
  private cupping(now: number): Spot | null {
    if (!this.both(now) || this.element !== 'universe') return null;
    const { left, right } = this.hands;
    if (this.apart > 3.4 || this.apart < 0.8) return null;
    return this.wish.starNear((left.x + right.x) / 2, (left.y + right.y) / 2, 1);
  }

  /** After both hands: what they do together. */
  frame(now: number, dt: number): void {
    const { left, right } = this.hands;
    if (!this.both(now)) {
      this.closeAt = -9;
      this.cupped = 0;
      return;
    }
    const wide = Math.hypot(left.x - right.x, left.y - right.y);
    const speed = (wide - this.apart) / Math.max(0.004, dt);
    this.opens += (speed - this.opens) * 0.5;
    this.apart = wide;
    if (this.element !== 'universe' && this.element !== 'stars') return;
    if (wide < OPEN.from) {
      this.closeAt = now;
      this.closeX = (left.x + right.x) / 2;
      this.closeY = (left.y + right.y) / 2;
    } else if (
      wide > OPEN.to &&
      now - this.closeAt < OPEN.within &&
      now > this.nextBurst &&
      this.opens > 2.5 &&
      left.down &&
      right.down
    ) {
      this.wish.burst(this.closeX, this.closeY, Math.min(2.4, wide * 0.32));
      this.closeAt = -9;
      this.nextBurst = now + 1.6;
      for (const s of [left, right]) {
        s.quiet = now + 0.6;
        s.going = false;
        s.line = null;
      }
    }
    // A star held between both hands for long falls into itself.
    const star = left.down && right.down ? this.cupping(now) : null;
    const calm = left.still > 500 && right.still > 500;
    this.cupped = star && calm ? this.cupped + dt : 0;
    if (star && this.cupped > 1.5) {
      this.cupped = -4;
      this.wish.hole(star.x, star.y, star.id);
      left.held = right.held = null;
      left.used = right.used = true;
    }
  }
}
