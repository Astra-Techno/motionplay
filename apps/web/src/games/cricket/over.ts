/**
 * The swing test: six balls, one after the other. Pure; time comes in as durations.
 *
 * Every ball ends as perfect, early, late or missed, by when the bat met it. The camera, the Wi-Fi
 * and the TV each add a little delay that nobody can see, so the test learns it from the swings:
 * what a player does again and again counts as on time.
 */
import type { BodySide } from '@mp/game-kit';
import type { StrokeName } from './strokes';
import { bounceZ, delivery, shotAt, type Shot, type Vec } from './flight';

export const ballsInTest = 6;
export type Pace = 'slow' | 'medium' | 'fast';
/** From the bowler's hand to the bat. */
export const flightMs: Readonly<Record<Pace, number>> = { slow: 1900, medium: 1500, fast: 1150 };
export const runUpMs = 1700;
/** Before the first ball, and how long the result of a ball stays. */
const firstWaitMs = 1500;
const cardMs = 3000;

/** How far off (ms) still counts as perfect, and as touching the ball at all. */
export const perfectMs = 110;
export const contactMs = 300;
/** Waiting this much longer for a swing that is still on its way from the phone. */
const graceMs = 220;
/** The batter's bat needs this long to come down: a swing seen now meets the ball then. */
export const strikeMs = 110;
/** The same with a slow camera: long enough to be seen coming down from the top. */
export const slowStrikeMs = 220;
/** After the ball by more than this, a swing has nothing to do with it. */
const tooLateMs = 1000;
/** The delay to begin with, until this player's swings show theirs. */
export const delayStart = 90;
const delayMin = -60,
  delayMax = 380;

export type Verdict = 'perfect' | 'early' | 'late' | 'missed';

export interface SwingIn {
  /** On the test's own clock. */
  readonly at: number;
  readonly side: BodySide;
  readonly path: string;
  /** The way the player's real bat came; without one the timing picks the stroke. */
  readonly stroke?: StrokeName | null;
  /** Read again when the ball is hit: it still rises during the swing. */
  power(): number;
}

export interface BallResult {
  readonly n: number;
  readonly verdict: Verdict;
  /** After the ball (+) or before it (-), without the learned delay; null when nobody swung. */
  readonly off: number | null;
  /** The same as measured, delay included. */
  readonly raw: number | null;
  readonly power: number;
  readonly path: string;
  /** The stroke a real bat played, when it was seen. */
  readonly stroke: StrokeName | null;
  readonly runs: number;
  /** When the ball should have been hit, on the test's clock. */
  readonly arrival: number;
  readonly delay: number;
}

export interface CameraPace {
  /** From the moment itself until the game knows it, at worst. */
  readonly ageMs: number;
  /** Between two readings. */
  readonly everyMs: number;
}
/** Readings up to this old and this far apart need no help: the numbers above are made for them. */
const quickAgeMs = 330;
const quickEveryMs = 160;
/** A ball never waits longer than this for a slow camera, and never forgives more. */
const waitMost = 700;
const forgiveMost = 170;

export type Phase = 'wait' | 'runup' | 'flight' | 'shot' | 'past' | 'done';

export interface OverEvents {
  release?(): void;
  bounce?(): void;
  /**
   * The player swung. `off` is how far from the right moment, null without a ball; `inMs` when the
   * bat will meet the ball, null when it cannot any more; `stroke` as the player's bat played it.
   */
  swing?(off: number | null, inMs: number | null, stroke: StrokeName | null): void;
  /** The bat met the ball. */
  hit?(result: BallResult): void;
  /** The ball is decided: hit or missed. */
  result?(result: BallResult): void;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class Over {
  clock = 0;
  phase: Phase = 'wait';
  readonly results: BallResult[] = [];
  /** Swings while no ball was on its way. */
  spare = 0;
  delay: number;
  side: BodySide;
  pace: Pace;
  shot: Shot | null = null;
  /** How old the camera's readings are when they show, and how far apart: 0 for a quick one. */
  camera: CameraPace = { ageMs: 0, everyMs: 0 };
  private waitMs = 0;
  /**
   * The camera is slow: the ball waits for the swing, the batter keeps his bat up for it, and his
   * stroke takes a little longer, because such a phone also draws few pictures a second.
   */
  get waits(): number {
    return this.waitMs;
  }
  private get strikeMs(): number {
    return this.waitMs > 0 ? slowStrikeMs : strikeMs;
  }
  private since = 0;
  private releasedAt = 0;
  private bounced = false;
  private hitAt = 0;
  private pending: SwingIn | null = null;
  private meetAt = 0;
  /** The swing nearest to this ball that did not reach it. */
  private wide: (Pick<BallResult, 'path' | 'power' | 'stroke'> & { raw: number }) | null = null;

  constructor(
    options: { side?: BodySide; pace?: Pace; delay?: number } = {},
    private readonly events: OverEvents = {},
  ) {
    this.side = options.side ?? 'right';
    this.pace = options.pace ?? 'medium';
    this.delay = options.delay ?? delayStart;
  }

  /** The ball being bowled or just decided, 1 to 6. */
  get number(): number {
    const decided = this.phase === 'shot' || this.phase === 'past' || this.phase === 'done';
    return Math.min(ballsInTest, this.results.length + (decided ? 0 : 1));
  }
  get runs(): number {
    return this.results.reduce((sum, r) => sum + r.runs, 0);
  }
  /** When the ball now in the air should be hit. */
  get arrival(): number {
    return this.releasedAt + flightMs[this.pace];
  }
  /** Ms since the run-up began, or since the ball was released. */
  get age(): number {
    return this.clock - this.since;
  }
  /** Seconds since the bat met the ball, as they are shown: a six leaves the bat in slow motion. */
  get shotAge(): number {
    const seconds = (this.clock - this.hitAt) / 1000;
    return this.shot && this.results.at(-1)?.runs === 6 ? slowly(seconds) : seconds;
  }
  /** The ball in the air; null while the bowler has it. */
  get ball(): Vec | null {
    if (this.phase === 'shot' && this.shot) return shotAt(this.shot, this.shotAge);
    if (this.phase === 'flight' || this.phase === 'past') return this.ballIn(0);
    return null;
  }

  /** Where the ball is, or would be without a bat, `inMs` from now. */
  ballIn(inMs: number): Vec {
    return this.delivered(this.clock + inMs - this.arrival);
  }
  private delivered(ms: number): Vec {
    // Also while the slower stroke comes down.
    const waitMs = this.waitMs && this.waitMs + slowStrikeMs - strikeMs;
    return delivery(ms, flightMs[this.pace], this.side, waitMs);
  }
  /** The moment of a swing is only known to about half the time between two readings. */
  private get forgiveMs(): number {
    return clamp((this.camera.everyMs - quickEveryMs) / 2, 0, forgiveMost);
  }

  /** How far off a swing was, as far as this camera can tell. */
  private offOf(raw: number, delay = this.delay): number {
    const off = raw - delay;
    return this.forgiveMs ? Math.sign(off) * Math.max(0, Math.abs(off) - this.forgiveMs) : off;
  }

  advance(ms: number): void {
    this.clock += ms;
    switch (this.phase) {
      case 'wait':
        if (this.age >= firstWaitMs) this.enter('runup');
        break;
      case 'runup':
        if (this.age >= runUpMs) {
          this.enter('flight');
          this.releasedAt = this.clock;
          this.bounced = false;
          this.waitMs = clamp(this.camera.ageMs - quickAgeMs, 0, waitMost);
          this.pending = this.wide = null;
          this.events.release?.();
        }
        break;
      case 'flight':
        this.fly();
        break;
      case 'shot':
      case 'past':
        if (this.age >= cardMs) this.enter(this.results.length >= ballsInTest ? 'done' : 'runup');
        break;
    }
  }

  /** The game stopped in the middle of a ball: it is bowled again. */
  restart(): void {
    if (this.phase === 'flight' || this.phase === 'runup') this.enter('wait');
  }

  swing(s: SwingIn): void {
    if (this.phase !== 'flight') {
      if (this.phase !== 'shot') this.events.swing?.(null, null, s.stroke ?? null);
      // The end of a hit's follow-through, or a swing for fun.
      if (this.phase === 'runup' || this.phase === 'wait') this.spare++;
      else if (this.phase === 'past') this.tooLate(s);
      return;
    }
    if (this.pending) return;
    const raw = s.at - this.arrival;
    if (Math.abs(raw - this.delay) <= contactMs + this.forgiveMs) {
      this.pending = s;
      // An early swing waits for its ball.
      this.meetAt = Math.max(this.clock + this.strikeMs, this.arrival + Math.min(0, this.delay));
      this.events.swing?.(this.offOf(raw), this.meetAt - this.clock, s.stroke ?? null);
      return;
    }
    this.events.swing?.(this.offOf(raw), null, s.stroke ?? null);
    if (!this.wide || Math.abs(raw - this.delay) < Math.abs(this.wide.raw - this.delay))
      this.wide = { raw, path: s.path, power: s.power(), stroke: s.stroke ?? null };
  }

  /** The ball is gone, but it was meant for it: "too late" says more than "no swing". */
  private tooLate(s: SwingIn): void {
    const r = this.results.at(-1)!;
    const raw = s.at - r.arrival;
    if (r.raw !== null || raw - r.delay > tooLateMs) return;
    const { path, stroke = null } = s;
    const now = { ...r, raw, off: this.offOf(raw, r.delay), power: s.power(), path, stroke };
    this.results[this.results.length - 1] = now;
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.since = this.clock;
  }

  private fly(): void {
    const late = this.clock - this.arrival;
    if (!this.bounced && this.delivered(late).z <= bounceZ) {
      this.bounced = true;
      this.events.bounce?.();
    }
    if (this.pending) {
      if (this.clock >= this.meetAt) this.meet(this.pending);
      return;
    }
    if (late <= this.delay + contactMs + graceMs + this.waitMs) return;
    const w = this.wide;
    this.finish('past', {
      verdict: 'missed',
      raw: w?.raw ?? null,
      power: w?.power ?? 0,
      path: w?.path ?? '',
      stroke: w?.stroke ?? null,
      runs: 0,
    });
  }

  private meet(s: SwingIn): void {
    const raw = s.at - this.arrival;
    const power = s.power();
    const from = this.ballIn(0);
    const { verdict, runs, shot } = play(this.offOf(raw), power, from, this.side, s.stroke);
    this.shot = shot;
    this.hitAt = this.clock;
    this.finish('shot', { verdict, raw, power, path: s.path, stroke: s.stroke ?? null, runs });
    this.events.hit?.(this.results.at(-1)!);
  }

  private finish(
    phase: 'shot' | 'past',
    r: Pick<BallResult, 'verdict' | 'raw' | 'power' | 'path' | 'stroke' | 'runs'>,
  ): void {
    const result: BallResult = {
      ...r,
      n: this.results.length + 1,
      off: r.raw === null ? null : this.offOf(r.raw),
      arrival: this.arrival,
      delay: this.delay,
    };
    this.results.push(result);
    this.learn(r.raw);
    this.enter(phase);
    this.events.result?.(result);
  }

  /** A third of the way to this swing; one far off says nothing about the delay. */
  private learn(raw: number | null): void {
    if (raw === null || Math.abs(raw - this.delay) > contactMs * 1.3) return;
    this.delay = clamp(this.delay + 0.35 * (raw - this.delay), delayMin, delayMax);
  }
}

/** The first moments of a six pass at a third of the speed; after that the clock runs on. */
export const slowFor = 0.42;
export const slowPace = 0.36;
export const slowly = (seconds: number): number =>
  seconds < slowFor ? seconds * slowPace : seconds - slowFor * (1 - slowPace);

const pastTheRope = 52;

/** Where a real bat sends the ball, degrees to the off side, whatever the timing. */
const sent: Readonly<Record<StrokeName, number>> = { drive: 0, pull: -36, cut: 36 };

/**
 * What the timing and the power make of a ball: early goes to the leg side, late behind. With a
 * real bat its `stroke` says where the ball goes, and the timing only how well it was hit.
 */
export function play(
  off: number,
  power: number,
  from: Vec,
  side: BodySide,
  stroke: StrokeName | null = null,
): { verdict: Verdict; runs: number; shot: Shot } {
  const m = side === 'right' ? 1 : -1;
  const by = Math.abs(off);
  if (by <= perfectMs) {
    const turn = ((off / perfectMs) * (stroke ? 6 : 16) + (stroke ? sent[stroke] : 0)) * m;
    // A six flies high, between the score and the verdict: it must not vanish behind one.
    const inView = stroke ? 0.4 : 1;
    if (power >= 0.45)
      return {
        verdict: 'perfect',
        runs: 6,
        shot: { from, turn: turn * inView, loft: 36, far: 62 },
      };
    if (power >= 0.12)
      return { verdict: 'perfect', runs: 4, shot: { from, turn, loft: 8, far: pastTheRope } };
    return { verdict: 'perfect', runs: 2, shot: { from, turn, loft: 6, far: 27 } };
  }
  const worse = (by - perfectMs) / (contactMs - perfectMs);
  const early = off < 0;
  const verdict = early ? 'early' : 'late';
  const turn = stroke
    ? (sent[stroke] * 1.3 + (early ? -22 - 14 * worse : 22 + 30 * worse)) * m
    : (early ? -22 - 50 * worse : 24 + 90 * worse) * m;
  const runs = worse < 0.6 && power >= 0.3 ? 2 : 1;
  return { verdict, runs, shot: { from, turn, loft: 6, far: runs === 2 ? 26 : 14 } };
}
