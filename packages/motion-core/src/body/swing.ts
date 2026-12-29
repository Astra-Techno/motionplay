/**
 * Reads a two-handed swing of an imaginary bat, or of a real one. Pure; time comes from the caller.
 *
 * It looks at the raw pose, not at `BodyMotion`'s front-facing moves, because a batter stands
 * side-on: one shoulder, hip or hand is often hidden behind the body. Only the hands' path in the
 * model's 3D points counts, in arm lengths, so a child and an adult give the same numbers.
 *
 * A swing is the hands going forward (at the bowler, who is at the camera), round to the leg side
 * or down, far and quickly enough. Lifting the bat goes back and up, so it never counts.
 *
 * When the camera finds a real bat or stick (`bat.ts`), it says three more things: a flick of the
 * wrists that hardly moves the hands is a swing too, a fast bat makes a powerful hit, and the way
 * the bat comes tells the stroke. Without one, everything is read from the hands alone.
 */
import type { TimestampMs } from '../types';
import { BatReader, degreesBetween, type BatReading, type BatState } from './bat';
import { BODY, type BodyDetection, type BodySide } from './types';

export interface SwingConfig {
  /** Wrists below this visibility are hidden. Lower than for other joints: a fast hand blurs. */
  readonly handVisibility: number;
  /** Hands farther apart than this (arm lengths) do not hold one bat. */
  readonly apartMax: number;
  /** How far the hands must travel, in arm lengths, and how fast, in arm lengths per second. */
  readonly minTravel: number;
  readonly minSpeed: number;
  /**
   * The same with few readings, 8 a second or less (a phone in a dark room): a swing falls between
   * two of them, so its start and its fastest moment are not seen. More readings bring more noise,
   * so the lower numbers are only for then.
   */
  readonly fewTravel: number;
  readonly fewSpeed: number;
  /** How much faster the hands really were than few readings show. */
  readonly fewPeak: number;
  /**
   * A swing is looked for over this window; it also bridges readings lost to blur. A camera whose
   * readings are far apart gets a longer one: two readings have to fit in, or nothing ever moves.
   */
  readonly windowMs: number;
  /** A swing takes no longer than this: a longer step between two readings held some waiting. */
  readonly swingMs: number;
  /** One reading may jump; a swing needs two steps, or one that took at least this long. */
  readonly singleStepMs: number;
  /** The bat meets the ball when the hands have travelled this far. */
  readonly contactTravel: number;
  /** The swing's power is followed for this long. */
  readonly followMs: number;
  /** No second swing sooner than this: the way back to the stance is not a shot. */
  readonly cooldownMs: number;
  /** Speeds (arm lengths per second) of a soft push and of a full swing. */
  readonly softSpeed: number;
  readonly fullSpeed: number;
  /** A real bat that turns this fast (degrees a second) is a flick, a soft and a full hit. */
  readonly flickRate: number;
  readonly softRate: number;
  readonly fullRate: number;
  /** A flick turns the bat at least so far (degrees), with a little help from the hands. */
  readonly flickTurn: number;
  readonly flickTravel: number;
  /** Hands that went so far across (arm lengths) to the leg or the off side pull or cut. */
  readonly pullAside: number;
  readonly cutAside: number;
  /** The way of the hands is looked at for so long after the swing was seen: until the hit. */
  readonly strokeMs: number;
  /** How long readings are kept for `BattingState.readings`. */
  readonly keepMs: number;
}

/** First values from body proportions and made-up swings, not from real players. */
export const defaultSwingConfig: SwingConfig = Object.freeze({
  handVisibility: 0.3,
  apartMax: 0.9,
  minTravel: 0.6,
  minSpeed: 2.6,
  fewTravel: 0.5,
  fewSpeed: 2,
  fewPeak: 1.35,
  windowMs: 420,
  swingMs: 250,
  singleStepMs: 85,
  contactTravel: 0.8,
  followMs: 300,
  cooldownMs: 650,
  softSpeed: 2.6,
  fullSpeed: 8,
  flickRate: 300,
  softRate: 450,
  fullRate: 1200,
  flickTurn: 70,
  flickTravel: 0.18,
  pullAside: 0.3,
  cutAside: 0.22,
  strokeMs: 140,
  keepMs: 4000,
});

/** What one reading of the camera said about the hands. */
export type HandsSeen = 'ok' | 'apart' | 'hidden' | 'no_body';

export interface SwingReading {
  readonly t: TimestampMs;
  readonly hands: HandsSeen;
  /** Speed of the hands in a swing's direction, arm lengths per second (0 while not seen). */
  readonly speed: number;
  /** How far they have come in that direction, arm lengths. */
  readonly travel: number;
}

/** Straight, round to the leg side, or out to the off side. */
export type SwingStroke = 'drive' | 'pull' | 'cut';

export interface Swing {
  /** Goes up by one with every swing. */
  readonly id: number;
  readonly side: BodySide;
  /** When the bat would meet a ball, on the camera's clock. */
  readonly atMs: TimestampMs;
  /** 0 a soft push .. 1 a full swing; still rises while the swing goes on. */
  readonly power: number;
  /** Highest speed so far, arm lengths per second. */
  readonly peak: number;
  /** Where the hands mostly went: only for the play record, too rough to judge a shot by. */
  readonly path: 'down' | 'across' | 'up' | 'forward';
  /** The way a real bat came; null without one, or when it could not be told. */
  readonly stroke: SwingStroke | null;
  /**
   * The same from the hands alone, by where they went in the picture: always known, and still
   * looked at again for a moment after the swing began, because it shows only then.
   */
  readonly hands: SwingStroke;
}

export interface BattingState {
  /** The hand the player bats with; null until it can be told. */
  readonly side: BodySide | null;
  /** How far the player is turned: 0 facing the camera .. 1 fully side-on. */
  readonly turned: number;
  readonly hands: HandsSeen;
  readonly swing: Swing | null;
  /** The last seconds, oldest first, to explain a swing that was missed. */
  readonly readings: readonly SwingReading[];
  /** The real bat or stick in the hands, when the camera looks for one. */
  readonly bat: BatState;
}

interface Point {
  readonly t: number;
  /** The player's right, up, and towards the camera, in arm lengths. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly apart: boolean;
}

/** Readings farther apart than this do not belong to one movement. */
const slowestMs = 1000;
const longestWindowMs = 1300;
/** So long after a swing the hands may still be on their way back. */
const backMs = 1800;
/** Hands that came this far (arm lengths) swung, whatever the bat seems to do. */
const surelyTravel = 1;
/** From this time between two readings on the end of a swing counts too, and how long it is over. */
const farApartMs = 180;
const finishMs = 170;

/** The best way the hands came to where they are now. */
interface Stretch {
  readonly speed: number;
  readonly travel: number;
  readonly from: Point | null;
  readonly steps: number;
  /** The longest time between two of its readings. */
  readonly longestMs: number;
}

type P3 = { x: number; y: number; z: number };
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const length = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/**
 * How far a movement goes in a swing's direction; 0 or less for lifting the bat.
 *
 * One camera sees left, right, up and down well, but only about half of what goes towards it
 * (measured with the real pose model, 2026-12-29). A shot to the leg side goes across the picture,
 * so it was always seen, while a straight drive (towards the camera, down and up again) and a shot
 * to the off side often were not. So every direction counts in full, and only the lift itself, up
 * and back, is taken off.
 */
function drive(dx: number, dy: number, dz: number, side: BodySide, down: number): number {
  const leg = side === 'right' ? -dx : dx;
  const forward = Math.max(0, dz);
  const back = Math.max(0, -dz);
  const up = Math.max(0, dy);
  const across = Math.max(0, leg);
  // A bat that is lifted wanders to the off side too, but then it goes up or back even more.
  const off = Math.max(0, -leg - 0.8 * (up + back));
  // Up counts only straight and together with forward: from low behind to high in front.
  const through = Math.min(up, 1.5 * Math.max(0, forward - 0.12)) - Math.max(0, -leg);
  return (
    Math.hypot(forward, across, off, down * Math.max(0, -dy), Math.max(0, through)) - 0.8 * back
  );
}

/** A hand up for so long is meant. */
const upMs = 600;

export class SwingReader {
  private readonly cfg: SwingConfig;
  private points: Point[] = [];
  private readings: SwingReading[] = [];
  private arm: number | null = null;
  /** + the left shoulder is nearer (a right-hander), - the right one. */
  private sideScore = 0;
  private turned = 0;
  private side: BodySide | null = null;
  private chosen: BodySide | null = null;
  /** Since when one hand alone is held up high. */
  private upFrom: TimestampMs | null = null;
  private swing: Swing | null = null;
  private firedAt = -Infinity;
  /** Where the hands were as the swing began, and how far to the off side they have been since. */
  private swungFrom: Point | null = null;
  private farthestOff = 0;
  private startT = -Infinity;
  private lastT = -Infinity;
  private count = 0;
  private readonly bat: BatReader;
  /** Usual time between two readings, ms; slow to follow. */
  private every = 47;
  /** The last few times between two readings, for a camera that is really slow. */
  private gaps: number[] = [];

  constructor(
    private readonly mirror = true,
    config: Partial<SwingConfig> = {},
  ) {
    this.cfg = { ...defaultSwingConfig, ...config };
    this.bat = new BatReader(mirror);
  }

  /** The player picked a batting hand; null lets the stance decide. */
  choose(side: BodySide | null): void {
    this.chosen = side;
  }

  /** Another player: forget the stance and the readings. */
  reset(): void {
    this.points = [];
    this.arm = null;
    this.sideScore = this.turned = 0;
    this.side = null;
    this.upFrom = null;
    this.swing = null;
    this.firedAt = this.startT = -Infinity;
    this.bat.reset();
  }

  /** One reading; `d` is null when the player was not found. Returns a swing once, as it starts. */
  update(d: BodyDetection | null, t: TimestampMs): Swing | null {
    if (!(t > this.lastT)) return null;
    const gap = t - this.lastT;
    if (gap < 400) this.every += (gap - this.every) * 0.12;
    if (gap < slowestMs) this.gaps = [...this.gaps.slice(-6), gap];
    this.lastT = t;
    const quick = t - this.firedAt < 900 || (this.readings.at(-1)?.speed ?? 0) > 1.5;
    this.bat.update(d, t, quick, this.paceMs());
    const w = d?.worldLandmarks;
    if (!d || !w || w.length < 33) {
      this.note(t, 'no_body', 0, 0);
      return null;
    }
    const s = this.mirror ? -1 : 1;
    const at = (i: number): P3 => ({ x: s * w[i]!.x, y: -w[i]!.y, z: -w[i]!.z });
    const seen = (i: number) => (d.landmarks[i]?.visibility ?? 0) >= this.cfg.handVisibility;
    const ls = at(BODY.leftShoulder),
      rs = at(BODY.rightShoulder),
      lw = at(BODY.leftWrist),
      rw = at(BODY.rightWrist);
    this.measureArm(
      length(ls, at(BODY.leftElbow)) + length(at(BODY.leftElbow), lw),
      length(rs, at(BODY.rightElbow)) + length(at(BODY.rightElbow), rw),
    );
    const arm = this.arm!;
    const left = seen(BODY.leftWrist),
      right = seen(BODY.rightWrist);
    if (!left && !right) {
      this.note(t, 'hidden', 0, 0);
      return null;
    }
    // Side-on, one hand hides the other: the one that is seen holds the bat for both.
    const hand =
      left && right
        ? { x: (lw.x + rw.x) / 2, y: (lw.y + rw.y) / 2, z: (lw.z + rw.z) / 2 }
        : left
          ? lw
          : rw;
    const apart = left && right && length(lw, rw) / arm > this.cfg.apartMax;
    const point: Point = { t, x: hand.x / arm, y: hand.y / arm, z: hand.z / arm, apart };
    const windowMs = this.windowMs();
    this.points = this.points.filter((p) => t - p.t <= windowMs);
    this.points.push(point);
    if (!this.handUp(t, (ls.y + rs.y) / 2, left ? lw.y : null, right ? rw.y : null))
      this.readStance(ls, rs, point, arm);
    const found = this.look();
    this.note(t, apart ? 'apart' : 'ok', found.speed, found.travel);
    return this.decide(found, t);
  }

  getState(): BattingState {
    return {
      side: this.chosen ?? this.side,
      turned: this.turned,
      hands: this.readings.at(-1)?.hands ?? 'no_body',
      swing: this.swing,
      readings: this.readings,
      bat: this.bat.getState(this.lastT),
    };
  }

  private note(t: number, hands: HandsSeen, speed: number, travel: number): void {
    // A new list each time, so whoever holds the last one can keep it.
    this.readings = [
      ...this.readings.filter((r) => t - r.t <= this.cfg.keepMs),
      { t, hands, speed: Math.max(0, speed), travel: Math.max(0, travel) },
    ];
  }

  /** The longer arm counts (the other is often bent or hidden), and it changes slowly. */
  private measureArm(a: number, b: number): void {
    const now = Math.min(1, Math.max(0.15, Math.max(a, b)));
    this.arm = this.arm === null ? now : this.arm + (now - this.arm) * 0.05;
  }

  /**
   * One hand up and the other one down is the sign that starts a round, not a stance: with the
   * lower hand out of sight it would pass for a batter who waits on that side. Whoever holds it is
   * perhaps the next player, so the stance is read afresh.
   */
  private handUp(t: TimestampMs, shoulders: number, left: number | null, right: number | null) {
    const high = shoulders + 0.4 * this.arm!;
    const [upper, lower] = [Math.max(left ?? -9, right ?? -9), Math.min(left ?? -9, right ?? -9)];
    if (upper < high || lower > shoulders) {
      this.upFrom = null;
      return false;
    }
    this.upFrom ??= t;
    if (t - this.upFrom >= upMs) {
      this.sideScore = 0;
      this.side = null;
    }
    return true;
  }

  /** Which shoulder points at the bowler; facing the camera, on which side the hands wait. */
  private readStance(ls: P3, rs: P3, hand: Point, arm: number): void {
    // Swinging turns the shoulders: only a quiet moment shows the stance.
    if (hand.t - this.firedAt < 900) return;
    const first = this.points[0]!;
    if (length(hand, first) > 0.35) return;
    const wide = Math.hypot(ls.x - rs.x, ls.z - rs.z) || 1;
    const turn = (ls.z - rs.z) / wide;
    this.turned += (Math.min(1, Math.abs(turn)) - this.turned) * 0.15;
    const beside = hand.x - (ls.x + rs.x) / 2 / arm;
    const sideOn = Math.abs(turn) > 0.45;
    const hint = sideOn ? turn : Math.max(-0.5, Math.min(0.5, beside));
    // A slow camera gives few readings: each counts for more, but one alone never decides.
    const facing = Math.min(0.12, 0.05 * Math.max(1, this.every / 47));
    this.sideScore += (hint - this.sideScore) * (sideOn ? 0.12 : facing);
    // Facing the camera only the hands tell, and they rest on the other side after a swing: a
    // batter who was read once changes hands only by standing the other way for a while.
    const enough = this.side === null || sideOn ? 0.15 : 0.35;
    if (this.sideScore > enough) this.side = 'right';
    else if (this.sideScore < -enough) this.side = 'left';
  }

  /** The best stretch that ends at the newest reading. */
  private look(): Stretch {
    const side = this.chosen ?? this.side ?? 'right';
    // Seen now and then only, hands that are simply lowered look like a swing.
    const down = 1 - 0.25 * this.few();
    const now = this.points.at(-1)!;
    let from: Point | null = null;
    let travel = 0;
    let best = 0;
    let steps = 0;
    let tookMs = 1;
    /** Time since a point, each long step counted as no more than a swing. */
    let since = 0;
    let widest = 0;
    let longestMs = 0;
    for (let i = this.points.length - 2; i >= 0; i--) {
      const p = this.points[i]!;
      const step = this.points[i + 1]!.t - p.t;
      since += Math.min(step, this.cfg.swingMs);
      widest = Math.max(widest, step);
      const d = drive(now.x - p.x, now.y - p.y, now.z - p.z, side, down);
      // Waiting before the swing must not make it look slow.
      const value = d - (since / 1000) * 1.2;
      if (value <= best) continue;
      best = value;
      from = p;
      travel = d;
      steps = this.points.length - 1 - i;
      tookMs = since;
      longestMs = widest;
    }
    if (!from) return { speed: 0, travel: 0, from: null, steps: 0, longestMs: 0 };
    return { speed: (travel / tookMs) * 1000, travel, from, steps, longestMs };
  }

  private decide(f: Stretch, t: number): Swing | null {
    const c = this.cfg;
    const live = this.swing;
    if (live && t - this.firedAt <= c.followMs) {
      const peak = Math.max(live.peak, f.speed);
      const power = Math.max(live.power, this.power(peak), this.batPower());
      const hands = t - this.firedAt <= c.strokeMs ? this.handsStroke() : live.hands;
      if (peak > live.peak || power > live.power || hands !== live.hands)
        this.swing = { ...live, peak, power, hands };
      return null;
    }
    // Hands that only went up were perhaps still lifting the bat: the swing itself comes at once.
    const lifted = live?.path === 'up' && f.from !== null && !this.goesUp(f.from);
    if (t - this.firedAt < (lifted ? c.followMs : c.cooldownMs)) return null;
    const done = this.finish();
    if (done) return this.fire(done, done.from, t, t - finishMs);
    const from = f.from;
    if (!from || from.t < this.startT || this.comesBack(from, t)) return null;
    // A bat that rests in view says more than a trembling hand, but not than a full swing.
    if (f.travel < surelyTravel && this.batRests(t)) return null;
    // An uneven camera: this swing fell into its slow moment.
    const few = f.longestMs >= farApartMs ? 1 : this.few();
    if (this.flick(t) && f.travel >= c.flickTravel) return this.fire(f, from, t);
    if (f.travel < c.minTravel + (c.fewTravel - c.minTravel) * few) return null;
    if (f.speed < c.minSpeed + (c.fewSpeed - c.minSpeed) * few) return null;
    // The next reading may come when the swing is long over: then one clear step has to do.
    const patchy = Math.max(...this.gaps.slice(-4)) >= farApartMs && f.travel >= c.minTravel;
    if (f.steps < 2 && t - from.t < c.singleStepMs && !patchy) return null;
    const inside = this.points.filter((p) => p.t >= from.t);
    if (inside.filter((p) => p.apart).length * 2 > inside.length) return null;
    return this.fire(f, from, t);
  }

  private goesUp(from: Point): boolean {
    return pathOf(this.points.at(-1)!, from) === 'up';
  }

  /** From the end of a swing back to where it began: the way to the stance, not a second swing. */
  private comesBack(from: Point, t: number): boolean {
    const home = this.swungFrom;
    if (!home || t - this.firedAt > backMs) return false;
    return length(this.points.at(-1)!, home) < length(from, home);
  }

  /**
   * A slow camera often sees only where the hands wait and where they end: high over the front
   * shoulder. The bat goes up on the other side, so nothing else looks like this.
   */
  private finish(): (Stretch & { readonly from: Point }) | null {
    const side = this.chosen ?? this.side ?? 'right';
    const now = this.points.at(-1)!;
    let widest = 0;
    for (let i = this.points.length - 2; i >= 0; i--) {
      const from = this.points[i]!;
      widest = Math.max(widest, this.points[i + 1]!.t - from.t);
      if (from.t < this.startT) return null;
      if (widest < farApartMs || from.apart) continue;
      const leg = side === 'right' ? from.x - now.x : now.x - from.x;
      const up = now.y - from.y;
      const travel = Math.hypot(leg, up);
      if (leg < 0.28 || up < 0.35 || travel < 0.75) continue;
      // The hands went down and up again: a longer way than from start to end.
      return {
        speed: (travel * 1.5 * 1000) / this.cfg.swingMs,
        travel,
        from,
        steps: 1,
        longestMs: widest,
      };
    }
    return null;
  }

  /** `metAt`: when the bat met the ball, where the way of the hands does not tell. */
  private fire(
    f: Pick<Stretch, 'speed' | 'travel' | 'longestMs'>,
    from: Point,
    t: number,
    metAt = t + Math.min(120, ((this.cfg.contactTravel - f.travel) / f.speed) * 1000),
  ): Swing {
    this.firedAt = t;
    this.startT = t;
    this.swungFrom = from;
    this.farthestOff = 0;
    const now = this.points.at(-1)!;
    this.swing = {
      id: ++this.count,
      side: this.chosen ?? this.side ?? 'right',
      // In a long step the swing was somewhere: the middle is the fairest guess.
      atMs: Math.max(from.t, metAt - Math.max(0, f.longestMs - this.cfg.swingMs) / 2),
      peak: f.speed,
      power: Math.max(this.power(f.speed), this.batPower()),
      path: pathOf(now, from),
      stroke: this.stroke(t),
      hands: this.handsStroke(),
    };
    return this.swing;
  }

  /**
   * Which way the hands went since the swing began, across the picture: the direction one camera sees
   * best. A cut may come back over the body at its end, so its farthest point counts.
   */
  private handsStroke(): SwingStroke {
    const m = (this.chosen ?? this.side ?? 'right') === 'right' ? 1 : -1;
    const from = this.swungFrom!;
    const aside = this.points.filter((p) => p.t >= from.t).map((p) => (p.x - from.x) * m);
    this.farthestOff = Math.max(this.farthestOff, ...aside);
    if (this.farthestOff >= this.cfg.cutAside) return 'cut';
    return aside.at(-1)! <= -this.cfg.pullAside ? 'pull' : 'drive';
  }

  /** The real bat's readings of the last `ms`, x turned to the off side. */
  private batSince(ms: number): BatReading[] {
    const m = (this.chosen ?? this.side ?? 'right') === 'right' ? 1 : -1;
    const { readings } = this.bat.getState(this.lastT);
    return readings.filter((r) => this.lastT - r.t <= ms).map((r) => ({ ...r, x: r.x * m }));
  }

  /** The bat is in view and has pointed the same way for a while: whatever the hands seem to do. */
  private batRests(t: number): boolean {
    const bat = this.batSince(500);
    const now = bat.at(-1);
    return (
      now !== undefined &&
      now.t === t &&
      bat.length >= 3 &&
      bat.every((r) => degreesBetween(r, now) < 15)
    );
  }

  /** The bat came down or round quickly, although the hands stayed where they were. */
  private flick(t: number): boolean {
    const bat = this.batSince(330);
    const now = bat.at(-1);
    if (!now || now.t !== t) return false;
    return bat.some((r) => {
      const turn = degreesBetween(r, now);
      if (turn < this.cfg.flickTurn || (turn / (now.t - r.t)) * 1000 < this.cfg.flickRate)
        return false;
      // From up it comes down; from the ground it goes round to the leg side, or it is only lifted.
      return r.y > 0 ? now.y < 0.3 : now.x < -0.5;
    });
  }

  /** 0 a slow bat .. 1 a full swing, by how fast it turned between two readings. */
  private batPower(): number {
    const bat = this.batSince(480);
    let rate = 0;
    for (let i = 1; i < bat.length; i++) {
      const ms = bat[i]!.t - bat[i - 1]!.t;
      if (ms <= 300)
        rate = Math.max(rate, (degreesBetween(bat[i - 1]!, bat[i]!) / Math.max(60, ms)) * 1000);
    }
    const { softRate, fullRate } = this.cfg;
    return clamp01((rate - softRate) / (fullRate - softRate));
  }

  /** Which stroke the bat plays, from where it points while the swing is seen. */
  private stroke(t: number): SwingStroke | null {
    const slow = Math.max(1, this.paceMs() / 160);
    const bat = this.batSince(320 * slow);
    const now = bat.at(-1);
    if (!now) return null;
    const m = (this.chosen ?? this.side ?? 'right') === 'right' ? 1 : -1;
    const hand = this.points.at(-1)!;
    const before = this.points.filter((p) => t - p.t >= 60 && t - p.t <= 230).at(-1) ?? hand;
    /** How far the hands went round to the leg side just now. */
    const round = (before.x - hand.x) * m;
    const fresh = t - now.t <= 170 * slow;
    if (fresh) {
      if (now.x < -0.55 && now.y < 0.3) return 'pull';
      if (bat.some((r) => r.y < -0.8)) return 'drive';
      if (now.x < -0.55 && now.y < 0.6) return 'pull';
    }
    // The bat is still on the off side, on its way: the hands say where it goes.
    if (now.x > 0.55) return round > 0.12 ? 'pull' : round < -0.08 || now.x > 0.9 ? 'cut' : null;
    return fresh ? 'drive' : null;
  }

  /** 0 with 14 readings a second or more .. 1 with 8 or fewer. */
  private few(): number {
    return clamp01((Math.max(this.every, this.paceMs()) - 70) / 50);
  }

  /** The usual time between two readings, also for a camera that gives only two a second. */
  private paceMs(): number {
    const g = [...this.gaps].sort((a, b) => a - b);
    return g[Math.floor(g.length / 2)] ?? 47;
  }

  /** `windowMs`, or room for two steps of a slow or uneven camera. */
  private windowMs(): number {
    const step = Math.max(this.paceMs(), ...this.gaps.slice(-3));
    return Math.max(this.cfg.windowMs, Math.min(longestWindowMs, step * 2.1));
  }

  private power(speed: number): number {
    const { softSpeed, fullSpeed, fewPeak } = this.cfg;
    const real = speed * (1 + (fewPeak - 1) * this.few());
    return clamp01((real - softSpeed) / (fullSpeed - softSpeed));
  }
}

function pathOf(a: Point, b: Point): Swing['path'] {
  const x = Math.abs(a.x - b.x),
    y = a.y - b.y,
    z = a.z - b.z;
  if (Math.abs(y) > Math.max(x, z)) return y < 0 ? 'down' : 'up';
  return x > z ? 'across' : 'forward';
}
