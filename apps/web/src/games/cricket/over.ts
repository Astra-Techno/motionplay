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
/** With less time than this left the bat cannot turn into another stroke any more. */
const turnMs = 40;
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
  /**
   * The way the player swung, for the hand `side`: asked again until the ball is hit, because it
   * shows only during the swing. Without one the timing picks the stroke.
   */
  stroke?(): StrokeName | null;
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
  /** The stroke the player played, when it was seen. */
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
/** With help every swing may be this much farther off (ms), and a touched ball has this much power. */
const helpMs = 90;
const helpPower = 0.3;

export type Phase = 'wait' | 'runup' | 'flight' | 'shot' | 'past' | 'done';

export interface OverEvents {
  release?(): void;
  bounce?(): void;
  /**
   * The player swung. `off` is how far from the right moment, null without a ball; `inMs` when the
   * bat will meet the ball, null when it cannot any more; `stroke` as the player played it. Comes
   * once more when the swing turns out to go another way before the ball is met.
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
  /** Balls in this test; Infinity for practice. */
  readonly balls: number;
  /** See `helpMs`. */
  readonly assist: boolean;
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
  /** The stroke the batter is playing for it. */
  private playing: StrokeName | null = null;
  private meetAt = 0;
  /** The swing nearest to this ball that did not reach it. */
  private wide: (Pick<BallResult, 'path' | 'power' | 'stroke'> & { raw: number }) | null = null;

  constructor(
    options: {
      side?: BodySide;
      pace?: Pace;
      delay?: number;
      balls?: number;
      assist?: boolean;
    } = {},
    private readonly events: OverEvents = {},
  ) {
    this.side = options.side ?? 'right';
    this.pace = options.pace ?? 'medium';
    this.delay = options.delay ?? delayStart;
    this.balls = options.balls ?? ballsInTest;
    this.assist = options.assist ?? false;
  }

  /** The ball being bowled or just decided, 1 to 6. */
  get number(): number {
    const decided = this.phase === 'shot' || this.phase === 'past' || this.phase === 'done';
    return Math.min(this.balls, this.results.length + (decided ? 0 : 1));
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
    const slow = clamp((this.camera.everyMs - quickEveryMs) / 2, 0, forgiveMost);
    return slow + (this.assist ? helpMs : 0);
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
        if (this.age >= cardMs) this.enter(this.results.length >= this.balls ? 'done' : 'runup');
        break;
    }
  }

  /** The game stopped in the middle of a ball: it is bowled again. */
  restart(): void {
    if (this.phase === 'flight' || this.phase === 'runup') this.enter('wait');
  }

  swing(s: SwingIn): void {
    const stroke = this.strokeOf(s);
    if (this.phase !== 'flight') {
      if (this.phase !== 'shot') this.events.swing?.(null, null, stroke);
      // The end of a hit's follow-through, or a swing for fun.
      if (this.phase === 'runup' || this.phase === 'wait') this.spare++;
      else if (this.phase === 'past') this.tooLate(s);
      return;
    }
    if (this.pending) return;
    const raw = s.at - this.arrival;
    if (Math.abs(raw - this.delay) <= contactMs + this.forgiveMs) {
      this.pending = s;
      this.playing = stroke;
      // An early swing waits for its ball.
      this.meetAt = Math.max(this.clock + this.strikeMs, this.arrival + Math.min(0, this.delay));
      this.events.swing?.(this.offOf(raw), this.meetAt - this.clock, stroke);
      return;
    }
    this.events.swing?.(this.offOf(raw), null, stroke);
    if (!this.wide || Math.abs(raw - this.delay) < Math.abs(this.wide.raw - this.delay))
      this.wide = { raw, path: s.path, power: s.power(), stroke };
  }

  /**
   * To the left stays to the left: a swing that was read for the other hand (the stance was not
   * clear yet) is a pull for the one and a cut for the other.
   */
  private strokeOf(s: SwingIn): StrokeName | null {
    const stroke = s.stroke?.() ?? null;
    if (s.side === this.side || stroke === null || stroke === 'drive') return stroke;
    return stroke === 'pull' ? 'cut' : 'pull';
  }

  /** The ball is gone, but it was meant for it: "too late" says more than "no swing". */
  private tooLate(s: SwingIn): void {
    const r = this.results.at(-1)!;
    const raw = s.at - r.arrival;
    if (r.raw !== null || raw - r.delay > tooLateMs) return;
    const [path, stroke] = [s.path, this.strokeOf(s)];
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
      this.follow(this.pending);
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

  /** The swing goes another way than it first looked: so does the batter, while there is time. */
  private follow(s: SwingIn): void {
    const stroke = this.strokeOf(s);
    if (stroke === this.playing) return;
    this.playing = stroke;
    const left = this.meetAt - this.clock;
    if (left >= turnMs) this.events.swing?.(this.offOf(s.at - this.arrival), left, stroke);
  }

  private meet(s: SwingIn): void {
    const raw = s.at - this.arrival;
    const power = Math.max(s.power(), this.assist ? helpPower : 0);
    const from = this.ballIn(0);
    const stroke = this.playing;
    const { verdict, runs, shot } = play(this.offOf(raw), power, from, this.side, stroke);
    this.shot = shot;
    this.hitAt = this.clock;
    this.finish('shot', { verdict, raw, power, path: s.path, stroke, runs });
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

/** Where the player's swing sends the ball, degrees to the off side, whatever the timing. */
const sent: Readonly<Record<StrokeName, number>> = { drive: 0, pull: -36, cut: 36 };

/**
 * What the timing and the power make of a ball. The ball goes where the player swung (`stroke`):
 * left, right or straight, and the timing says how well it was hit and pulls it aside only a little.
 * When the way of the swing is not known, early goes to the leg side and late behind.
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
    ? (sent[stroke] * 1.2 + (early ? -8 - 8 * worse : 8 + 8 * worse)) * m
    : (early ? -22 - 50 * worse : 24 + 90 * worse) * m;
  const runs = worse < 0.6 && power >= 0.3 ? 2 : 1;
  return { verdict, runs, shot: { from, turn, loft: 6, far: runs === 2 ? 26 : 14 } };
}
