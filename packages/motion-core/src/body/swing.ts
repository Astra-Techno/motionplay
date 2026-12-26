/**
 * Reads a two-handed swing of an imaginary bat. Pure; time comes from the caller.
 *
 * It looks at the raw pose, not at `BodyMotion`'s front-facing moves, because a batter stands
 * side-on: one shoulder, hip or hand is often hidden behind the body. Only the hands' path in the
 * model's 3D points counts, in arm lengths, so a child and an adult give the same numbers.
 *
 * A swing is the hands going forward (at the bowler, who is at the camera), round to the leg side
 * or down, far and quickly enough. Lifting the bat goes back and up, so it never counts. The angle
 * of the bat is not judged: a phone gives about 20 readings a second, four or five for a swing.
 */
import type { TimestampMs } from '../types';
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
  /** A swing is looked for over this window; it also bridges readings lost to blur. */
  readonly windowMs: number;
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
  singleStepMs: 85,
  contactTravel: 0.8,
  followMs: 300,
  cooldownMs: 650,
  softSpeed: 2.6,
  fullSpeed: 8,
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
}

interface Point {
  readonly t: number;
  /** The player's right, up, and towards the camera, in arm lengths. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly apart: boolean;
}

type P3 = { x: number; y: number; z: number };
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const length = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** How far a movement goes in a swing's direction; 0 or less for the way back. */
function drive(dx: number, dy: number, dz: number, side: BodySide): number {
  const leg = side === 'right' ? -dx : dx;
  const forward = Math.max(0, dz);
  const across = Math.max(0, leg);
  // To the off side only together with going forward (a cut); alone it is the bat going back.
  const off = Math.min(forward, Math.max(0, -leg)) * 0.6;
  const down = Math.max(0, -dy) * 0.75;
  const back = Math.max(0, -dz) * 0.8 + Math.max(0, -leg - forward) * 0.5;
  return Math.hypot(forward, across, off, down) - back;
}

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
  private swing: Swing | null = null;
  private firedAt = -Infinity;
  private startT = -Infinity;
  private lastT = -Infinity;
  private count = 0;
  /** Usual time between two readings, ms; slow to follow. */
  private every = 47;

  constructor(
    private readonly mirror = true,
    config: Partial<SwingConfig> = {},
  ) {
    this.cfg = { ...defaultSwingConfig, ...config };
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
    this.swing = null;
    this.firedAt = this.startT = -Infinity;
  }

  /** One reading; `d` is null when the player was not found. Returns a swing once, as it starts. */
  update(d: BodyDetection | null, t: TimestampMs): Swing | null {
    if (!(t > this.lastT)) return null;
    if (t - this.lastT < 400) this.every += (t - this.lastT - this.every) * 0.12;
    this.lastT = t;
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
    this.points = this.points.filter((p) => t - p.t <= this.cfg.windowMs);
    this.points.push(point);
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
    this.sideScore += (hint - this.sideScore) * (sideOn ? 0.12 : 0.05);
    // Facing the camera only the hands tell, and they rest on the other side after a swing: a
    // batter who was read once changes hands only by standing the other way for a while.
    const enough = this.side === null || sideOn ? 0.15 : 0.35;
    if (this.sideScore > enough) this.side = 'right';
    else if (this.sideScore < -enough) this.side = 'left';
  }

  /** The best stretch that ends at the newest reading. */
  private look(): { speed: number; travel: number; from: Point | null; steps: number } {
    const side = this.chosen ?? this.side ?? 'right';
    const now = this.points.at(-1)!;
    let from: Point | null = null;
    let travel = 0;
    let best = 0;
    let steps = 0;
    for (let i = this.points.length - 2; i >= 0; i--) {
      const p = this.points[i]!;
      const d = drive(now.x - p.x, now.y - p.y, now.z - p.z, side);
      // Waiting before the swing must not make it look slow.
      const value = d - ((now.t - p.t) / 1000) * 1.2;
      if (value <= best) continue;
      best = value;
      from = p;
      travel = d;
      steps = this.points.length - 1 - i;
    }
    if (!from) return { speed: 0, travel: 0, from: null, steps: 0 };
    return { speed: (travel / (now.t - from.t)) * 1000, travel, from, steps };
  }

  private decide(f: ReturnType<SwingReader['look']>, t: number): Swing | null {
    const c = this.cfg;
    const live = this.swing;
    if (live && t - this.firedAt <= c.followMs) {
      if (f.speed > live.peak) {
        const peak = f.speed;
        this.swing = { ...live, peak, power: this.power(peak) };
      }
      return null;
    }
    const from = f.from;
    if (!from || t - this.firedAt < c.cooldownMs || from.t < this.startT) return null;
    const few = this.few();
    if (f.travel < c.minTravel + (c.fewTravel - c.minTravel) * few) return null;
    if (f.speed < c.minSpeed + (c.fewSpeed - c.minSpeed) * few) return null;
    if (f.steps < 2 && t - from.t < c.singleStepMs) return null;
    const inside = this.points.filter((p) => p.t >= from.t);
    if (inside.filter((p) => p.apart).length * 2 > inside.length) return null;
    this.firedAt = t;
    this.startT = t;
    const now = this.points.at(-1)!;
    const ahead = ((c.contactTravel - f.travel) / f.speed) * 1000;
    this.swing = {
      id: ++this.count,
      side: this.chosen ?? this.side ?? 'right',
      atMs: t + Math.max(from.t - t, Math.min(120, ahead)),
      peak: f.speed,
      power: this.power(f.speed),
      path: pathOf(now, from),
    };
    return this.swing;
  }

  /** 0 with 14 readings a second or more .. 1 with 8 or fewer. */
  private few(): number {
    return clamp01((this.every - 70) / 50);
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
