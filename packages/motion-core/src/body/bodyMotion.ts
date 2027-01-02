/**
 * Turns body detections into moves: dodge, jump, duck, punch, kick. Pure; time comes from the caller.
 *
 * 1. The player stands still for a second: their standing spot, height and torso length are measured.
 * 2. Every later frame is compared with that pose, in torso lengths, so distance does not matter.
 * 3. Moves have separate enter and exit levels, so one movement gives exactly one event.
 */
import { OneEuroFilter, OneEuroFilter2D } from '../oneEuro';
import { SkeletonReader } from './skeleton';
import {
  StandStill,
  fitsPose,
  verySlowPaceMs,
  type KeptPose,
  type StandingPose,
  type Torso,
} from './standStill';
import { SwingReader } from './swing';
import type { OneEuroConfig } from '../config';
import type { TimestampMs, Vec2 } from '../types';
import { MAX_DRAW_AHEAD_MS, defaultBodyConfig, type BodyConfig } from './config';
import {
  BODY,
  BODY_JOINTS,
  type BodyDetection,
  type BodyEvent,
  type BodyFrame,
  type BodyHint,
  type BodyJoint,
  type BodyJointView,
  type BodyLandmark,
  type BodyMove,
  type BodyPicture,
  type BodyPlacement,
  type BodySide,
  type BodyState,
} from './types';

/** Values of the last moments, to tell a quick movement from a slow one. */
class RecentValues {
  private items: Array<{ t: number; v: number }> = [];
  constructor(
    private readonly windowMs: number,
    private readonly minSpanMs = 0,
    private readonly maxGapMs = windowMs,
    /** Keep three samples up to this span: a slow camera has the start of a quick move there. */
    private readonly threeMs = 0,
  ) {}
  push(t: number, v: number): void {
    this.items.push({ t, v });
    const kept = this.items.filter((i) => t - i.t <= this.windowMs);
    // On slow cameras (<10 Hz), keep the newest two samples (up to maxGapMs) so slope() stays alive.
    if (kept.length < 2 && this.items.length >= 2) {
      const prev = this.items.at(-2)!;
      if (t - prev.t <= this.maxGapMs) kept.unshift(prev);
    }
    if (kept.length === 2 && this.items.length >= 3) {
      const first = this.items.at(-3)!;
      if (t - first.t <= this.threeMs) kept.unshift(first);
    }
    this.items = kept;
  }
  /** How far the newest value is above the lowest one in the window. */
  gain(): number {
    const last = this.items.at(-1);
    return last ? last.v - Math.min(...this.items.map((i) => i.v)) : 0;
  }
  /** The fastest rise in it, per second, over at least `spanMs`: shorter ones are mostly noise. */
  pace(spanMs: number): number {
    let best = 0;
    for (const [i, a] of this.items.entries())
      for (const b of this.items.slice(i + 1))
        if (b.t - a.t >= spanMs) best = Math.max(best, ((b.v - a.v) / (b.t - a.t)) * 1000);
    return best;
  }
  /** Rate of change per second: a least-squares line over the window (0 if too few/close samples). */
  slope(): number {
    const n = this.items.length;
    if (n < 2) return 0;
    const t0 = this.items[0]!.t;
    const span = this.items[n - 1]!.t - t0;
    if (span < this.minSpanMs) return 0;
    let st = 0;
    let sv = 0;
    for (const i of this.items) {
      st += i.t - t0;
      sv += i.v;
    }
    const mt = st / n;
    const mv = sv / n;
    let num = 0;
    let den = 0;
    for (const i of this.items) {
      const dt = i.t - t0 - mt;
      num += dt * (i.v - mv);
      den += dt * dt;
    }
    return den > 0 ? (num / den) * 1000 : 0;
  }
  clear(): void {
    this.items = [];
  }
}

interface Arm {
  readonly recent: RecentValues;
  /** Extension over the short speed window. */
  readonly speed: RecentValues;
  /** Elbow and wrist height in the picture. */
  readonly elbow: RecentValues;
  readonly wrist: RecentValues;
  /** Light low-latency filter on 3D arm extension. */
  readonly extFilter: OneEuroFilter;
  lastElbow: {
    readonly raw: number;
    readonly rawWrist: number;
    readonly up: number;
    readonly jab: boolean;
  } | null;
  armed: boolean;
  rearmCount: number;
  extension: number | null;
  /** The frame before, when the arm was moving out: a short punch is found as it turns back. */
  last: ArmSample | null;
  /** Extension of the last punch; the arm must fold back from it. */
  peak: number;
}

interface Stance {
  level: number;
  /** Since when the legs differ from it. */
  since: TimestampMs | null;
}

interface ArmSample {
  readonly extension: number;
  /** Extension gained a moment ago; 0 when it came too slowly for a punch. */
  readonly gain: number;
  readonly below: number;
  readonly direction: 'forward' | 'up' | 'side';
}

/**
 * How much of the usual levels this player needs, 0..1: somebody small, careful or seated moves
 * less. 1 is a grown-up who stands.
 */
export interface MoveScale {
  readonly side: number;
  readonly rise: number;
  readonly drop: number;
}
export const FULL_SCALE: MoveScale = Object.freeze({ side: 1, rise: 1, drop: 1 });

/** The levels that go with each part of the scale: enter, exit, early and speed shrink together. */
const SCALED = {
  side: ['dodgeEnter', 'dodgeExit', 'dodgeEarly', 'dodgeSpeed'],
  rise: ['jumpEnter', 'jumpExit', 'jumpQuickRise', 'jumpEarly', 'jumpSpeed'],
  drop: ['duckEnter', 'duckExit', 'duckEarly', 'duckSpeed'],
} as const satisfies Record<keyof MoveScale, readonly (keyof BodyConfig)[]>;

const SCALE_PARTS = ['side', 'rise', 'drop'] as const;

/** Drawn joints look ahead from this speed on, in full from twice it (body units a second). */
const aheadSpeed = 0.6;
const aheadMost = 0.3;
/** The player came nearer or went back for good: measured again quietly, in this time. */
const refitMs = 1200;
const nearer = 1.15;
const farther = 0.87;

const mid = (a: Vec2, b: Vec2): Vec2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const dist3 = (a: BodyLandmark, b: BodyLandmark): number =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** A hand counts as raised from this share of the way it can go above the nose. */
const raiseShare = 0.43;
/** Arms measured for that; the middle one counts. */
const raiseSamples = 24;
/** Less time than this between two readings says more about their errors than about speed. */
const paceSpanMs = 110;
/** However slow the camera, a player who is gone this long is lost. */
const slowLostMs = 1200;
/** A camera that is quick otherwise may be silent this long (a game loads) before it is "slow". */
const hitchMs = 1500;

/** Standing as they are right now, before the pose is measured. */
const standingAt = (t: Torso): StandingPose => ({
  shoulderX: t.shoulders.x,
  shoulderY: t.shoulders.y,
  hipX: t.hips.x,
  hipY: t.hips.y,
  torso: t.length,
});

export interface BodyMotionOptions {
  readonly config?: Partial<BodyConfig>;
  /** Flip x so the player's right is screen right (default true; cameras are unmirrored). */
  readonly mirror?: boolean;
  /**
   * The player bats: two-handed swings are read (`swing.ts`), and one shoulder and one hip in view
   * are enough, because a batter stands side-on. The pose model still places the hidden ones.
   */
  readonly batting?: boolean;
  /**
   * The player dances, and a character copies them (`skeleton`). They may turn side-on, come nearer
   * and never stand still, so one shoulder and one hip in view are enough, the standing pose is
   * never measured again in the middle of a dance, and the 3D body is given before it is measured.
   */
  readonly dancing?: boolean;
}

/** How far to believe joints the model is not sure of: for calming them while they are still. */
function trustOf(d: BodyDetection, joints: readonly BodyJoint[]): number {
  const sure = Math.min(...joints.map((j) => d.landmarks[BODY[j]]?.visibility ?? 0));
  return Math.min(1, Math.max(0.35, (sure - 0.2) / 0.5));
}

/** What a game can't do without, for the confidence number. */
const SURE_OF = [
  'leftShoulder',
  'rightShoulder',
  'leftHip',
  'rightHip',
  'leftWrist',
  'rightWrist',
] as const;

export class BodyMotion {
  private base: BodyConfig;
  /** `base` at this player's scale; one object for good, because `StandStill` reads it too. */
  private readonly cfg: { -readonly [K in keyof BodyConfig]: BodyConfig[K] };
  private scale = FULL_SCALE;
  /** What the filters read, so that a new profile reaches them while they run. */
  private readonly signalSmoothing: { -readonly [K in keyof OneEuroConfig]: number };
  private readonly jointSmoothing: { -readonly [K in keyof OneEuroConfig]: number };
  private readonly mirror: boolean;
  private readonly sideOn: boolean;
  private readonly dancing: boolean;
  private standing: StandingPose | null = null;
  private readonly still: StandStill;
  /** A pose from before (the last round, the last game), tried before measuring. */
  private expected: KeptPose | null = null;
  private lastTorso: Torso | null = null;
  /** Looks whether the player stands nearer or farther than when they were measured. */
  private readonly again: StandStill;
  private width: number | null = null;
  /** Times between the last readings, to know how fast this camera is. */
  private gaps: number[] = [];
  private filters = new Map<BodyJoint, OneEuroFilter2D>();
  /** Where each drawn joint went last, for the look-ahead. */
  private readonly paths = new Map<BodyJoint, { at: Vec2; t: number; v: Vec2 }>();
  private readonly skeleton: SkeletonReader;
  private readonly swings: SwingReader | null;
  private readonly rises: RecentValues;
  /** Light low-latency One Euro filters for scalar control signals. */
  private readonly signalFilters: Record<'sideways' | 'rise' | 'drop', OneEuroFilter>;
  private readonly legFilters: Record<BodySide, OneEuroFilter>;
  /** Short windows for how fast the body is moving right now (early triggers). */
  private readonly speeds: Record<'sideways' | 'rise' | 'drop', RecentValues>;
  private readonly liftSpeeds: Record<BodySide, RecentValues>;
  /** When the player last came down from a jump (a landing crouch is not a duck). */
  private landedAt = -Infinity;
  /** Most recent dodge event, to prevent return-to-center overshoot from firing the opposite side. */
  private lastDodge: { side: BodySide; atMs: TimestampMs } | null = null;
  private readonly arms: Record<BodySide, Arm>;
  private readonly lifts: Record<BodySide, RecentValues>;
  private kicking: BodySide | null = null;
  /** Height difference between the legs in the player's own stance (one leg is often in front). */
  private readonly stance: Record<'feet' | 'knees', Stance | null> = { feet: null, knees: null };
  private dodging: BodySide | null = null;
  private airborne = false;
  private ducking = false;
  private raised: BodySide | null = null;
  private bothRaised = false;
  /** How far this player's hand can go above the nose: small children have short arms, large heads. */
  private readonly reaches: number[] = [];
  private heightSince: TimestampMs | null = null;
  /** Where the hips came to rest away from the standing spot, and since when. */
  private aside: { x: number; t: TimestampMs } | null = null;
  private aspect = 0;
  private lateMs = 0;
  private lastSeen = -Infinity;
  /** The newest reading with anybody in it, also without a whole torso. */
  private lastBody = -Infinity;
  private lastT = -Infinity;
  private sequence = 0;
  private readonly lastMoveAt = new Map<string, number>();
  private state: BodyState;

  constructor(options: BodyMotionOptions = {}) {
    this.dancing = options.dancing === true;
    this.sideOn = this.dancing || options.batting === true;
    this.base = {
      ...defaultBodyConfig,
      ...(this.dancing ? { heightHoldMaxMs: Infinity, asideHoldMaxMs: Infinity } : {}),
      ...options.config,
    };
    this.cfg = { ...this.base };
    this.signalSmoothing = { ...this.cfg.signalSmoothing };
    this.jointSmoothing = { ...this.cfg.smoothing };
    this.mirror = options.mirror ?? true;
    this.still = new StandStill(this.cfg);
    this.again = new StandStill({
      readyMs: refitMs,
      stillTolerance: this.cfg.stillTolerance,
    });
    this.skeleton = new SkeletonReader(this.mirror);
    this.swings = options.batting ? new SwingReader(this.mirror) : null;
    const w = this.cfg.quickWindowMs;
    this.rises = new RecentValues(w);
    this.lifts = { left: new RecentValues(w), right: new RecentValues(w) };
    const sf = this.signalSmoothing;
    this.signalFilters = {
      sideways: new OneEuroFilter(sf),
      rise: new OneEuroFilter(sf),
      drop: new OneEuroFilter(sf),
    };
    this.legFilters = { left: new OneEuroFilter(sf), right: new OneEuroFilter(sf) };
    const sw = this.cfg.speedWindowMs;
    const minSpan = this.cfg.minSlopeSpanMs;
    const maxGap = this.cfg.maxSlopeGapMs;
    this.speeds = {
      sideways: new RecentValues(sw, minSpan, maxGap),
      rise: new RecentValues(sw, minSpan, maxGap),
      drop: new RecentValues(sw, minSpan, maxGap),
    };
    this.liftSpeeds = {
      left: new RecentValues(sw, minSpan, maxGap),
      right: new RecentValues(sw, minSpan, maxGap),
    };
    const values = () => ({
      recent: new RecentValues(w, 0, w, this.cfg.quickSlowMs),
      speed: new RecentValues(sw, minSpan, maxGap),
      elbow: new RecentValues(w),
      wrist: new RecentValues(w),
      extFilter: new OneEuroFilter(sf),
    });
    this.arms = {
      left: {
        ...values(),
        armed: false,
        rearmCount: 0,
        extension: null,
        last: null,
        lastElbow: null,
        peak: 1,
      },
      right: {
        ...values(),
        armed: false,
        rearmCount: 0,
        extension: null,
        last: null,
        lastElbow: null,
        peak: 1,
      },
    };
    this.state = this.idle(0, 'no_body');
  }

  getState(): BodyState {
    return this.state;
  }

  /** Other settings from the next reading on; the player and their pose stay. */
  setConfig(change: Partial<BodyConfig>): void {
    this.base = { ...this.base, ...change };
    this.level();
  }

  /** What this player's own movements need (see `MoveScale`). */
  setScale(scale: MoveScale): void {
    if (SCALE_PARTS.every((part) => this.scale[part] === scale[part])) return;
    this.scale = scale;
    this.level();
  }
  getScale(): MoveScale {
    return this.scale;
  }

  private level(): void {
    Object.assign(this.cfg, this.base);
    for (const part of SCALE_PARTS)
      for (const key of SCALED[part]) this.cfg[key] = this.base[key] * this.scale[part];
    Object.assign(this.signalSmoothing, this.base.signalSmoothing);
    Object.assign(this.jointSmoothing, this.base.smoothing);
  }

  /** The measured pose, for the same player's next game; null before there is one. */
  exportPose(): KeptPose | null {
    const pose = this.standing ?? null;
    return pose ? { pose: { ...pose }, aspect: this.aspect } : this.expected;
  }
  /** The same player from before: when they stand as they stood, nobody measures them again. */
  expectPose(kept: KeptPose | null): void {
    this.expected = kept;
  }

  /** The hand the player bats with; null lets the stance decide. Only with `batting`. */
  setBattingSide(side: BodySide | null): void {
    this.swings?.choose(side);
  }

  /** Measure the standing pose again (new player, or "re-centre"). */
  reset(): void {
    this.standing = null;
    this.expected = null;
    this.lastTorso = null;
    this.width = null;
    this.again.clear();
    this.still.clear();
    this.reaches.length = 0;
    this.endMoves();
    this.skeleton.reset();
    this.swings?.reset();
    this.state = this.idle(Math.max(0, this.lastT), 'no_body');
  }

  /**
   * Feed one result; `detection` is null when nobody was found. `lateMs`: how long ago its picture
   * was taken, for the drawn joints.
   */
  update(detection: BodyDetection | null, timestampMs: TimestampMs, lateMs = 0): BodyFrame {
    if (!(timestampMs > this.lastT)) return { state: this.state, events: [] };
    this.lateMs = lateMs;
    const frame = this.read(detection, timestampMs);
    // Kept through brief dropouts like the rest of the state; gone with the player.
    const placement = detection ? this.place(detection) : null;
    if (placement || this.state.hint === 'no_body') this.state = { ...this.state, placement };
    if (detection)
      this.state = {
        ...this.state,
        confidence: this.confidence(detection),
        picture: this.picture(detection),
      };
    else if (this.state.hint === 'no_body' && this.state.picture)
      this.state = { ...this.state, picture: null };
    if (!this.swings) return { state: this.state, events: frame.events };
    // Read even while the body is only half seen: the play record shows what was missing.
    const events = [...frame.events];
    const swing = this.swings.update(detection, timestampMs);
    if (swing) {
      const { id, side, atMs, power, path, stroke, hands } = swing;
      const move = { type: 'swing', side, atMs, power, id, path, stroke, hands } as const;
      this.emit(events, move, 'swing', timestampMs);
    }
    this.state = { ...this.state, batting: this.swings.getState() };
    return { state: this.state, events };
  }

  private confidence(d: BodyDetection): number {
    let sum = 0;
    for (const j of SURE_OF) sum += d.landmarks[BODY[j]]?.visibility ?? 0;
    return sum / SURE_OF.length;
  }

  private read(detection: BodyDetection | null, timestampMs: TimestampMs): BodyFrame {
    const dt = Number.isFinite(this.lastT) ? timestampMs - this.lastT : 0;
    this.lastT = timestampMs;
    const lostMs = this.lostMs(); // as the camera was until now
    if (dt > 0) this.gaps = [...this.gaps.slice(-4), dt];
    if (detection) {
      this.lastBody = timestampMs;
      this.checkAspect(detection);
    }
    const seen = detection ? this.readTorso(detection) : 'no_body';
    if (typeof seen === 'string' || !detection) {
      if (!this.standing) this.still.miss(timestampMs);
      return this.notSeen(typeof seen === 'string' ? seen : 'no_body', timestampMs, lostMs);
    }
    const gap = timestampMs - this.lastSeen;
    if (gap > lostMs) {
      this.endMoves();
      if (gap > this.cfg.forgetMs) this.forget();
    }
    this.lastSeen = timestampMs;
    if (!this.standing && this.expected && gap <= lostMs) {
      const same = Math.abs(this.expected.aspect / this.aspect - 1) <= 0.02;
      const anySpot = Number.isFinite(this.cfg.asideHoldMaxMs);
      this.standing = (same && fitsPose(this.lastTorso, seen, this.expected.pose, anySpot)) || null;
      if (this.standing) this.still.clear();
    }
    this.lastTorso = seen;
    this.standing ??= this.still.add(seen, timestampMs);
    if (!this.standing) {
      this.state = {
        ...this.idle(timestampMs, 'stand_still'),
        // Nobody has to wait for the measurement: a hand that is up already counts.
        raising: this.findRaised(detection, standingAt(seen)).first,
        readyProgress: this.still.progress,
        trouble: this.still.trouble(timestampMs, this.paceMs()),
        ...(this.dancing ? { skeleton: this.skeleton.update(detection, timestampMs, true) } : {}),
      };
      return { state: this.state, events: [] };
    }
    this.expected = null;
    const events = this.detectMoves(
      this.standing,
      seen,
      detection,
      timestampMs,
      gap > lostMs ? 0 : dt,
    );
    return { state: this.state, events };
  }

  /**
   * Call when no results arrive, so a vanished player does not keep dodging. `nowMs` is on the
   * readings' clock: with readings that arrive late, now less that delay (see `createBodyTracking`).
   */
  tick(nowMs: TimestampMs): BodyState {
    const lostMs = this.lostMs();
    // Somebody too near is still there: their hint stays as long as the camera sees them.
    const heard = Math.max(this.lastSeen, this.lastBody);
    if (this.state.hint !== 'no_body' && nowMs - heard > lostMs) {
      this.notSeen('no_body', nowMs, lostMs);
    }
    // The camera said nothing at all, not even that nobody is there. One hitch is no reason.
    const silentMs = nowMs - this.lastT;
    const silent = Number.isFinite(silentMs) && silentMs > this.silentMs(lostMs);
    if (silent && this.state.hint === 'no_body' && !this.state.trouble) {
      this.state = { ...this.state, trouble: 'slow' };
    }
    return this.state;
  }

  /** The usual time between two readings, ms. */
  private paceMs(): number {
    const g = [...this.gaps].sort((a, b) => a - b);
    return g.length ? g[Math.floor(g.length / 2)]! : 0;
  }

  private silentMs(lostMs: number): number {
    return this.paceMs() > verySlowPaceMs ? lostMs : hitchMs;
  }

  /** Without a body for this long the player is lost; a slow camera gets two readings' time. */
  lostMs(): number {
    return Math.max(this.cfg.lostMs, Math.min(slowLostMs, 2.2 * this.paceMs()));
  }

  // -------------------------------------------------------------------------

  /** The phone was turned or the camera switched: the measured pose no longer fits the picture. */
  private checkAspect(d: BodyDetection): void {
    const aspect = d.sourceHeight > 0 ? d.sourceWidth / d.sourceHeight : 1;
    if (this.aspect > 0 && Math.abs(aspect / this.aspect - 1) > 0.02) this.reset();
    this.aspect = aspect;
  }

  private idle(timestampMs: number, hint: BodyHint): BodyState {
    return {
      timestampMs,
      hint,
      readyProgress: 0,
      sideways: 0,
      lean: 0,
      rise: 0,
      drop: 0,
      arms: { left: null, right: null },
      legs: { left: null, right: null },
      dodging: null,
      airborne: false,
      ducking: false,
      raised: null,
      joints: null,
      placement: null,
    };
  }

  /** Where the torso sits in the picture; null when the shoulders are not seen. */
  private place(d: BodyDetection): BodyPlacement | null {
    if (!this.pairVisible(d, 'leftShoulder', 'rightShoulder')) return null;
    const at = (joint: BodyJoint) => d.landmarks[BODY[joint]]!;
    const across = (x: number) => (this.mirror ? 1 - x : x);
    const torso = (['leftShoulder', 'rightShoulder', 'leftHip', 'rightHip'] as const).map(at);
    // Joints outside the picture are extrapolated past 0..1, so they read as cut off.
    const xs = torso.map((p) => across(p.x));
    const shoulders = (xs[0]! + xs[1]!) / 2;
    const hipsSeen = this.pairVisible(d, 'leftHip', 'rightHip');
    const head = Math.min(at('nose').y, torso[0]!.y, torso[1]!.y);
    const aspect = d.sourceHeight > 0 ? d.sourceWidth / d.sourceHeight : 1;
    const s = this.standing;
    return {
      x: shoulders,
      home: s ? s.shoulderX / aspect : null, // already mirrored
      unit: s ? s.torso / aspect : null,
      roomLeft: Math.min(...xs),
      roomRight: 1 - Math.max(...xs),
      roomTop: head,
      roomBottom: hipsSeen ? 1 - Math.max(torso[2]!.y, torso[3]!.y) : -0.01,
      aspect,
    };
  }

  /** Gone for a while: measured again, unless they come back just as they stood. */
  private forget(): void {
    if (this.standing) this.expected = { pose: this.standing, aspect: this.aspect };
    this.standing = null;
    this.lastTorso = null;
  }

  private picture(d: BodyDetection): BodyPicture {
    const out = {} as Record<BodyJoint, BodyPicture[BodyJoint]>;
    for (const joint of BODY_JOINTS) {
      const p = d.landmarks[BODY[joint]]!;
      out[joint] = { x: this.mirror ? 1 - p.x : p.x, y: p.y, sure: p.visibility };
    }
    return out;
  }

  private endMoves(): void {
    this.dodging = null;
    this.kicking = null;
    this.stance.feet = null;
    this.stance.knees = null;
    this.lifts.left.clear();
    this.lifts.right.clear();
    this.liftSpeeds.left.clear();
    this.liftSpeeds.right.clear();
    for (const v of Object.values(this.speeds)) v.clear();
    for (const f of Object.values(this.signalFilters)) f.reset();
    this.legFilters.left.reset();
    this.legFilters.right.reset();
    this.landedAt = -Infinity;
    this.lastDodge = null;
    this.airborne = false;
    this.ducking = false;
    this.raised = null;
    this.bothRaised = false;
    this.heightSince = null;
    this.aside = null;
    this.rises.clear();
    for (const arm of Object.values(this.arms)) {
      arm.recent.clear();
      arm.speed.clear();
      arm.elbow.clear();
      arm.wrist.clear();
      arm.extFilter.reset();
      arm.lastElbow = null;
      arm.armed = false;
      arm.rearmCount = 0;
      arm.extension = null;
      arm.last = null;
      arm.peak = 1;
    }
    this.filters.clear();
    this.paths.clear();
    this.skeleton.lost();
  }

  private notSeen(hint: BodyHint, t: TimestampMs, lostMs: number): BodyFrame {
    const gone = t - this.lastSeen;
    // A few missed frames are normal (fast moves blur): keep the last state briefly.
    if ((this.standing || this.still.started) && gone <= lostMs)
      return { state: this.state, events: [] };
    this.endMoves();
    if (gone > this.cfg.forgetMs) {
      this.forget();
      this.still.clear();
    }
    this.state = {
      ...this.idle(t, hint),
      ...(this.standing || hint === 'no_body'
        ? {}
        : { trouble: this.still.trouble(t, this.paceMs()) }),
    };
    return { state: this.state, events: [] };
  }

  /** Mirrored and aspect-corrected, so x and y have the same scale. */
  private point(d: BodyDetection, joint: BodyJoint): Vec2 {
    const p = d.landmarks[BODY[joint]]!;
    const aspect = d.sourceHeight > 0 ? d.sourceWidth / d.sourceHeight : 1;
    return { x: (this.mirror ? 1 - p.x : p.x) * aspect, y: p.y };
  }

  private visible(d: BodyDetection, joint: BodyJoint): boolean {
    return (d.landmarks[BODY[joint]]?.visibility ?? 0) >= this.cfg.minVisibility;
  }

  /** Whether joints are crisp enough for aggressive early triggers (blurry frames use full enter). */
  private confident(d: BodyDetection, joints: readonly BodyJoint[]): boolean {
    if (this.sideOn)
      return joints.some(
        (j) => (d.landmarks[BODY[j]]?.visibility ?? 0) >= this.cfg.earlyMinVisibility,
      );
    return joints.every(
      (j) => (d.landmarks[BODY[j]]?.visibility ?? 0) >= this.cfg.earlyMinVisibility,
    );
  }

  /** Both are seen; side-on (batting, dancing) one of them is enough. */
  private pairVisible(d: BodyDetection, a: BodyJoint, b: BodyJoint): boolean {
    return this.sideOn
      ? this.visible(d, a) || this.visible(d, b)
      : this.visible(d, a) && this.visible(d, b);
  }

  private readTorso(d: BodyDetection): Torso | BodyHint {
    if (!this.pairVisible(d, 'leftShoulder', 'rightShoulder')) return 'no_body';
    // Shoulders without hips: the player is too close, or the camera is too high.
    if (!this.pairVisible(d, 'leftHip', 'rightHip')) return 'step_back';
    const shoulders = mid(this.point(d, 'leftShoulder'), this.point(d, 'rightShoulder'));
    const hips = mid(this.point(d, 'leftHip'), this.point(d, 'rightHip'));
    const length = Math.hypot(shoulders.x - hips.x, shoulders.y - hips.y);
    if (!this.standing) {
      if (length > this.cfg.torsoMax) return 'step_back';
      if (length < this.cfg.torsoMin) return 'come_closer';
    }
    return { shoulders, hips, length };
  }

  private detectMoves(
    s: StandingPose,
    torso: Torso,
    d: BodyDetection,
    t: TimestampMs,
    dt: number,
  ): BodyEvent[] {
    const c = this.cfg;
    const events: BodyEvent[] = [];
    const rawSideways = (torso.shoulders.x - s.shoulderX) / s.torso;
    const sure = trustOf(d, ['leftShoulder', 'rightShoulder', 'leftHip', 'rightHip']);
    const sideways = this.signalFilters.sideways.update(rawSideways, t, sure);
    const lean = (torso.shoulders.x - torso.hips.x - (s.shoulderX - s.hipX)) / s.torso;
    const rawRise = (s.hipY - torso.hips.y) / s.torso;
    const rise = this.signalFilters.rise.update(rawRise, t, sure);
    const rawDrop = (torso.shoulders.y - s.shoulderY) / s.torso;
    const drop = this.signalFilters.drop.update(rawDrop, t, sure);

    const early =
      c.earlyTriggers &&
      this.confident(d, ['leftShoulder', 'rightShoulder', 'leftHip', 'rightHip']);
    this.speeds.sideways.push(t, sideways);
    this.speeds.rise.push(t, rise);
    this.speeds.drop.push(t, drop);
    const sideSpeed = this.speeds.sideways.slope();

    // Dodge: a lean or a step, whichever moves the upper body. Early: part way, still moving outward fast.
    if (this.dodging && Math.abs(sideways) < c.dodgeExit) {
      // Lock opposite-side early triggers starting from return-to-neutral, so variable-length
      // holds that snap back past 0 with overshoot never double-fire the opposite dodge.
      this.lastDodge = { side: this.dodging, atMs: t };
      this.dodging = null;
    }
    let side: BodySide | null =
      sideways >= c.dodgeEnter ? 'right' : sideways <= -c.dodgeEnter ? 'left' : null;
    if (!side && early) {
      const oppLock = (cand: BodySide): boolean =>
        this.lastDodge !== null &&
        this.lastDodge.side !== cand &&
        t - this.lastDodge.atMs < c.oppositeDodgeLockMs;
      if (sideways >= c.dodgeEarly && sideSpeed >= c.dodgeSpeed && !oppLock('right'))
        side = 'right';
      else if (sideways <= -c.dodgeEarly && sideSpeed <= -c.dodgeSpeed && !oppLock('left'))
        side = 'left';
    }
    if (side && side !== this.dodging) {
      const before = this.sequence;
      this.emit(events, { type: 'dodge', side }, 'dodge', t);
      if (this.sequence > before) {
        this.dodging = side;
        this.lastDodge = { side, atMs: t };
      }
    }

    // Jump: hips and shoulders both go up, quickly.
    this.rises.push(t, rise);
    if (this.airborne) {
      if (rise < c.jumpExit) {
        this.airborne = false;
        this.landedAt = t;
      }
    } else if (
      -drop >= c.jumpExit &&
      ((rise >= c.jumpEnter && this.rises.gain() >= c.jumpQuickRise) ||
        (early && rise >= c.jumpEarly && this.speeds.rise.slope() >= c.jumpSpeed))
    ) {
      const before = this.sequence;
      this.emit(events, { type: 'jump' }, 'jump', t);
      if (this.sequence > before) this.airborne = true;
    }

    // Duck: the shoulders come down, by squatting or bending. Landing crouches are not ducks.
    if (this.ducking) {
      if (drop < c.duckExit) this.ducking = false;
    } else if (
      t - this.landedAt > c.landingDuckLockMs &&
      (drop >= c.duckEnter ||
        (early &&
          t - this.landedAt > c.quickWindowMs * 2 &&
          drop >= c.duckEarly &&
          this.speeds.drop.slope() >= c.duckSpeed))
    ) {
      const before = this.sequence;
      this.emit(events, { type: 'duck' }, 'duck', t);
      if (this.sequence > before) this.ducking = true;
    }

    for (const hand of ['left', 'right'] as const) this.detectPunch(events, d, hand, s, t);
    const legs = this.detectKick(events, d, s, t, dt);

    const hands = this.findRaised(d, s);
    this.raised = hands.first;
    this.bothRaised = hands.both;
    this.followDrift(s, torso, { sideways, rise, drop }, t, dt);
    this.refit(s, torso, d, t, dt);
    const joints = this.joints(d, s, t);
    this.state = {
      timestampMs: t,
      hint: 'ok',
      readyProgress: 1,
      sideways,
      lean,
      rise,
      drop,
      arms: { left: this.arms.left.extension, right: this.arms.right.extension },
      legs,
      dodging: this.dodging,
      airborne: this.airborne,
      ducking: this.ducking,
      raised: this.raised,
      bothRaised: this.bothRaised,
      joints,
      drawn: this.ahead(joints, t),
      skeleton: this.skeleton.update(
        d,
        t,
        Math.abs(drop) < c.duckExit / 2 && Math.abs(rise) < c.jumpExit && Math.abs(lean) < 0.15,
      ),
      placement: this.state.placement,
    };
    return events;
  }

  /**
   * A punch is an arm that straightens quickly: either until it is nearly straight, or a shorter way
   * before it turns back. Extension uses the model's 3D points, because an arm
   * punching at the camera hardly moves in the picture.
   */
  private detectPunch(
    events: BodyEvent[],
    d: BodyDetection,
    hand: BodySide,
    s: StandingPose,
    t: TimestampMs,
  ): void {
    const c = this.cfg;
    const arm = this.arms[hand];
    const w = d.worldLandmarks;
    const shoulderJoint = hand === 'left' ? 'leftShoulder' : 'rightShoulder';
    const elbowJoint = hand === 'left' ? 'leftElbow' : 'rightElbow';
    const wristJoint = hand === 'left' ? 'leftWrist' : 'rightWrist';
    if (!w || !this.visible(d, wristJoint) || !this.visible(d, elbowJoint)) {
      arm.extension = null; // `recent` stays: a fist often hides the arm in the middle of a punch
      arm.extFilter.reset();
      return;
    }
    const shoulder = w[BODY[shoulderJoint]]!;
    const elbow = w[BODY[elbowJoint]]!;
    const wrist = w[BODY[wristJoint]]!;
    const armLength = dist3(shoulder, elbow) + dist3(elbow, wrist);
    if (!(armLength > 0)) return;
    const rawExtension = dist3(shoulder, wrist) / armLength;
    const extension = arm.extFilter.update(rawExtension, t, trustOf(d, [elbowJoint, wristJoint]));
    arm.extension = extension;
    arm.recent.push(t, extension);
    arm.speed.push(t, extension);
    const dx = Math.abs(wrist.x - shoulder.x);
    const up = shoulder.y - wrist.y;
    const forward = shoulder.z - wrist.z;
    const now: ArmSample = {
      extension,
      gain: arm.recent.pace(paceSpanMs) >= c.punchMinPace ? arm.recent.gain() : 0,
      below: (this.point(d, wristJoint).y - this.point(d, shoulderJoint).y) / s.torso,
      direction: up > dx && up > forward ? 'up' : forward >= dx ? 'forward' : 'side',
    };
    if (this.detectJab(arm, d, s, t, { elbowJoint, wristJoint })) {
      this.emit(events, { type: 'punch', hand, direction: 'forward' }, `punch:${hand}`, t);
      arm.armed = false; // the same punch must not count again by its extension
      arm.rearmCount = 0;
      arm.peak = extension;
      arm.last = now;
      return;
    }
    const last = arm.last;
    arm.last = now;
    if (!arm.armed) {
      arm.peak = Math.max(arm.peak, extension);
      const hardRearm =
        extension <= c.punchFolded - 0.04 || extension <= arm.peak - c.punchHardRearm;
      const softRearm = extension <= c.punchFolded || extension <= arm.peak - c.punchRearm;
      if (hardRearm) {
        arm.armed = true;
        arm.rearmCount = 0;
      } else if (softRearm) {
        arm.rearmCount++;
        if (arm.rearmCount >= c.punchRearmFrames) {
          arm.armed = true;
          arm.rearmCount = 0;
        }
      } else {
        arm.rearmCount = 0;
      }
      if (!arm.armed) return;
      arm.recent.clear(); // the next punch is measured from here
      arm.recent.push(t, extension);
      return;
    }
    const armEarlyOk =
      c.earlyTriggers &&
      Math.min(
        d.landmarks[BODY[shoulderJoint]]?.visibility ?? 0,
        d.landmarks[BODY[elbowJoint]]?.visibility ?? 0,
        d.landmarks[BODY[wristJoint]]?.visibility ?? 0,
      ) >= c.earlyMinVisibility;
    let hit: ArmSample | null = null;
    if (extension >= c.punchExtended) {
      arm.armed = false; // one straightening, one decision
      arm.rearmCount = 0;
      arm.peak = extension;
      if (now.gain >= c.punchQuickGain) hit = now;
    } else if (
      armEarlyOk &&
      !this.airborne &&
      !this.ducking &&
      extension >= c.punchEarly &&
      now.gain >= c.punchShortGain &&
      arm.speed.slope() >= c.punchSpeed
    ) {
      // Still straightening fast: count it now rather than when it stops.
      arm.armed = false;
      arm.rearmCount = 0;
      arm.peak = extension;
      hit = now;
    } else if (last && extension < last.extension && last.gain >= c.punchShortGain) {
      // Arms swing during jumps and ducks: only full punches count then.
      if (this.airborne || this.ducking) return;
      arm.armed = false;
      arm.rearmCount = 0;
      arm.peak = last.extension;
      hit = last;
    }
    if (!hit || hit.below > c.punchMaxBelowShoulder) return;
    // Raising both hands up together (a volleyball SET or "start" gesture) is not a pair of punches.
    if (hit.direction === 'up') {
      const otherHand: BodySide = hand === 'left' ? 'right' : 'left';
      const otherShoulder = otherHand === 'left' ? 'leftShoulder' : 'rightShoulder';
      const otherElbow = otherHand === 'left' ? 'leftElbow' : 'rightElbow';
      const otherWrist = otherHand === 'left' ? 'leftWrist' : 'rightWrist';
      if (
        this.visible(d, otherWrist) &&
        this.visible(d, otherElbow) &&
        this.visible(d, otherShoulder)
      ) {
        const os = w[BODY[otherShoulder]]!;
        const oe = w[BODY[otherElbow]]!;
        const ow = w[BODY[otherWrist]]!;
        const oLen = dist3(os, oe) + dist3(oe, ow);
        const oExt = oLen > 0 ? dist3(os, ow) / oLen : 0;
        const otherAbove = (this.point(d, otherShoulder).y - this.point(d, otherWrist).y) / s.torso;
        if (oExt >= c.punchEarly && otherAbove > 0.15) return;
      }
    }
    arm.elbow.clear(); // the same punch must not count again by its elbow
    this.emit(events, { type: 'punch', hand, direction: hit.direction }, `punch:${hand}`, t);
  }

  /**
   * A short straight punch at the camera: the model sees little of its depth, but in the picture the
   * elbow comes up quickly while the fist stays at about the same height.
   */
  private detectJab(
    arm: Arm,
    d: BodyDetection,
    s: StandingPose,
    t: TimestampMs,
    j: Record<'elbowJoint' | 'wristJoint', BodyJoint>,
  ): boolean {
    const c = this.cfg;
    // Both shoulders and two frames together, so tracking jitter does not look like a rise.
    const shoulder = (this.point(d, 'leftShoulder').y + this.point(d, 'rightShoulder').y) / 2;
    const raw = (shoulder - this.point(d, j.elbowJoint).y) / s.torso;
    const up = (raw + (arm.lastElbow?.raw ?? raw)) / 2;
    const rawWrist = (shoulder - this.point(d, j.wristJoint).y) / s.torso;
    const wristUp = (rawWrist + (arm.lastElbow?.rawWrist ?? rawWrist)) / 2;
    arm.elbow.push(t, up);
    arm.wrist.push(t, wristUp);
    const last = arm.lastElbow;
    const jab =
      arm.elbow.gain() >= c.jabElbowRise &&
      arm.wrist.gain() <= c.jabWristRise &&
      -wristUp <= c.jabMaxBelowShoulder &&
      wristUp >= up;
    arm.lastElbow = { raw, rawWrist, up, jab };
    if (!last?.jab || up >= last.up || this.airborne || this.ducking) return false;
    arm.elbow.clear(); // one rise, one punch
    // The elbow still rises in a punch that counted already by its extension.
    return arm.armed;
  }

  /** A kick is one foot or knee going up quickly while the other stays down. */
  private detectKick(
    events: BodyEvent[],
    d: BodyDetection,
    s: StandingPose,
    t: TimestampMs,
    dt: number,
  ): BodyState['legs'] {
    const c = this.cfg;
    // How far the left one is above the right one; null when they cannot both be seen.
    const leftAbove = (left: BodyJoint, right: BodyJoint): number | null =>
      Math.min(d.landmarks[BODY[left]]!.visibility, d.landmarks[BODY[right]]!.visibility) >=
      c.legMinVisibility
        ? (this.point(d, right).y - this.point(d, left).y) / s.torso
        : null;
    const feet = leftAbove('leftAnkle', 'rightAnkle');
    const knees = leftAbove('leftKnee', 'rightKnee');
    if (feet === null && knees === null) {
      this.legFilters.left.reset();
      this.legFilters.right.reset();
      return { left: null, right: null };
    }
    const a = this.fromStance('feet', feet, t, dt);
    const b = this.fromStance('knees', knees, t, dt) * c.kneeWeight;
    const legs = {
      left: this.legFilters.left.update(Math.max(0, a, b), t),
      right: this.legFilters.right.update(Math.max(0, -a, -b), t),
    };
    const legsEarlyOk =
      c.earlyTriggers &&
      ((feet !== null &&
        Math.min(
          d.landmarks[BODY.leftAnkle]!.visibility,
          d.landmarks[BODY.rightAnkle]!.visibility,
        ) >= c.earlyMinVisibility) ||
        (knees !== null &&
          Math.min(
            d.landmarks[BODY.leftKnee]!.visibility,
            d.landmarks[BODY.rightKnee]!.visibility,
          ) >= c.earlyMinVisibility));
    if (this.kicking && legs[this.kicking] < c.kickExit) this.kicking = null;
    for (const leg of ['left', 'right'] as const) {
      this.lifts[leg].push(t, legs[leg]);
      this.liftSpeeds[leg].push(t, legs[leg]);
      // Jumps and squats bend the knees asymmetrically; never turn them into kicks.
      if (this.airborne || this.ducking || this.kicking === leg) continue;
      const full = legs[leg] >= c.kickEnter && this.lifts[leg].gain() >= c.kickQuickLift;
      const quick =
        legsEarlyOk && legs[leg] >= c.kickEarly && this.liftSpeeds[leg].slope() >= c.kickSpeed;
      if (!full && !quick) continue;
      const before = this.sequence;
      this.emit(events, { type: 'kick', leg }, `kick:${leg}`, t);
      if (this.sequence > before) this.kicking = leg;
    }
    return legs;
  }

  /** Follows small changes slowly, and takes over a new stance once it is held. */
  private fromStance(
    part: 'feet' | 'knees',
    value: number | null,
    t: TimestampMs,
    dt: number,
  ): number {
    if (value === null) return 0;
    const c = this.cfg;
    const st = (this.stance[part] ??= { level: value, since: null });
    const off = value - st.level;
    if (Math.abs(off) < c.kickExit / 2) {
      st.since = null;
      st.level += off * (1 - Math.exp(-dt / c.driftTauMs));
      return off;
    }
    st.since ??= t;
    if (t - st.since <= c.asideHoldMaxMs) return off;
    st.level = value;
    st.since = null;
    return 0;
  }

  /**
   * The levels for a raised hand, lower for a player whose hand cannot get far above the nose. The
   * arm is measured in the model's 3D points, where it does not get shorter as it points at the
   * camera. Never higher than the configured levels, so nothing changes for a grown-up.
   */
  private raiseLevels(d: BodyDetection, s: StandingPose): { enter: number; exit: number } {
    const c = this.cfg;
    const w = d.worldLandmarks;
    if (w && this.visible(d, 'nose')) {
      const at = (joint: BodyJoint) => w[BODY[joint]]!;
      const middle = (a: BodyLandmark, b: BodyLandmark): BodyLandmark => ({
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        z: (a.z + b.z) / 2,
        visibility: 1,
      });
      const torso = dist3(
        middle(at('leftShoulder'), at('rightShoulder')),
        middle(at('leftHip'), at('rightHip')),
      );
      const head = (this.point(d, 'leftShoulder').y + this.point(d, 'rightShoulder').y) / 2;
      const nose = (head - this.point(d, 'nose').y) / s.torso;
      for (const side of ['left', 'right'] as const) {
        const [elbow, wrist] = [`${side}Elbow`, `${side}Wrist`] as const;
        // A phone browser sends no 3D hips.
        const hips = Math.min(at('leftHip').visibility, at('rightHip').visibility);
        if (!this.visible(d, elbow) || !this.visible(d, wrist)) continue;
        if (hips < c.minVisibility || !(torso > 0)) continue;
        const arm = dist3(at(`${side}Shoulder`), at(elbow)) + dist3(at(elbow), at(wrist));
        this.reaches.push(arm / torso - nose);
        if (this.reaches.length > raiseSamples) this.reaches.shift();
      }
    }
    if (this.reaches.length < raiseSamples / 4) return { enter: c.raiseEnter, exit: c.raiseExit };
    const sorted = [...this.reaches].sort((a, b) => a - b);
    const reach = sorted[Math.floor(sorted.length / 2)]!;
    const enter = Math.min(c.raiseEnter, Math.max(c.raiseEnter / 2, reach * raiseShare));
    return { enter, exit: Math.min(c.raiseExit, enter / 2) };
  }

  private findRaised(d: BodyDetection, s: StandingPose): { first: BodySide | null; both: boolean } {
    const c = this.cfg;
    const { enter, exit } = this.raiseLevels(d, s);
    const up = (hand: BodySide): boolean => {
      const shoulder = this.point(d, hand === 'left' ? 'leftShoulder' : 'rightShoulder').y;
      const elbow = hand === 'left' ? 'leftElbow' : 'rightElbow';
      const wrist = hand === 'left' ? 'leftWrist' : 'rightWrist';
      if (!this.visible(d, wrist)) {
        return (
          this.visible(d, elbow) && (shoulder - this.point(d, elbow).y) / s.torso >= c.raiseElbow
        );
      }
      const head = this.visible(d, 'nose') ? this.point(d, 'nose').y : shoulder - 0.5 * s.torso;
      const above = (head - this.point(d, wrist).y) / s.torso;
      return above >= (this.raised === hand || this.bothRaised ? exit : enter);
    };
    const [right, left] = [up('right'), up('left')];
    const both = right && left;
    if (this.raised && (this.raised === 'right' ? right : left))
      return { first: this.raised, both };
    return { first: right ? 'right' : left ? 'left' : null, both };
  }

  private emit(events: BodyEvent[], move: BodyMove, key: string, t: TimestampMs): void {
    const wait = move.type === 'punch' ? this.cfg.punchCooldownMs : this.cfg.moveCooldownMs;
    if (t - (this.lastMoveAt.get(key) ?? -Infinity) < wait) return;
    this.lastMoveAt.set(key, t);
    events.push({ ...move, sequence: ++this.sequence, timestampMs: t });
  }

  /** Follows slow drift while standing normally; recovers if the player moved nearer or further. */
  private followDrift(
    s: StandingPose,
    torso: Torso,
    m: { sideways: number; rise: number; drop: number },
    t: TimestampMs,
    dt: number,
  ): void {
    const c = this.cfg;
    const upright = Math.abs(m.rise) < c.jumpExit && Math.abs(m.drop) < c.duckExit / 2;
    if (upright && Math.abs(m.sideways) < c.dodgeExit / 2) {
      const k = 1 - Math.exp(-dt / c.driftTauMs);
      s.shoulderX += (torso.shoulders.x - s.shoulderX) * k;
      s.shoulderY += (torso.shoulders.y - s.shoulderY) * k;
      s.hipX += (torso.hips.x - s.hipX) * k;
      s.hipY += (torso.hips.y - s.hipY) * k;
    }
    const hipX = torso.hips.x;
    if (Math.abs(m.sideways) < c.dodgeExit / 2) {
      this.aside = null;
    } else if (!this.aside || Math.abs(hipX - this.aside.x) > c.stillTolerance * s.torso) {
      this.aside = { x: hipX, t };
    } else if (t - this.aside.t > c.asideHoldMaxMs) {
      // Moved by the hips, so a held lean keeps its spot.
      s.shoulderX += hipX - s.hipX;
      s.hipX = hipX;
      this.aside = null;
    }
    if (!this.airborne && !this.ducking) {
      this.heightSince = null;
      return;
    }
    this.heightSince ??= t;
    if (t - this.heightSince > c.heightHoldMaxMs) {
      this.standing = null; // measured again from the next frame
      this.endMoves();
    }
  }

  /**
   * The player stepped nearer or farther and stands still there: their numbers no longer fit. Measured
   * again beside the game, which notices nothing. Somebody who bends or turns only looks shorter or
   * narrower, so the shoulders have to tell the same.
   */
  private refit(s: StandingPose, torso: Torso, d: BodyDetection, t: TimestampMs, dt: number): void {
    if (this.sideOn) return;
    const width = Math.abs(this.point(d, 'leftShoulder').x - this.point(d, 'rightShoulder').x);
    // By height alone: somebody who leans to a side is longer, not nearer.
    const size = (torso.hips.y - torso.shoulders.y) / (s.hipY - s.shoulderY);
    const spread = this.width ? width / this.width : 1;
    const moved =
      (size > nearer && spread > nearer - 0.05) || (size < farther && spread < farther + 0.05);
    if (!moved) {
      this.again.clear();
      if (Math.abs(size - 1) < 0.08)
        this.width =
          this.width === null
            ? width
            : this.width + (width - this.width) * (1 - Math.exp(-dt / this.cfg.driftTauMs));
      return;
    }
    const pose = this.again.add(torso, t);
    if (!pose) return;
    // Steering by the place in the picture keeps its middle.
    const keepSpot = !Number.isFinite(this.cfg.asideHoldMaxMs);
    Object.assign(s, pose, keepSpot ? { shoulderX: s.shoulderX, hipX: s.hipX } : {});
    this.width = null;
    this.airborne = false;
    this.ducking = false;
    for (const f of Object.values(this.signalFilters)) f.reset();
    for (const v of Object.values(this.speeds)) v.clear();
  }

  /** The joints a moment on, for drawing (see `BodyState.drawn`). */
  private ahead(
    joints: Readonly<Record<BodyJoint, BodyJointView>>,
    t: TimestampMs,
  ): Readonly<Record<BodyJoint, BodyJointView>> {
    const most = Math.min(MAX_DRAW_AHEAD_MS, this.cfg.drawAheadMs);
    // A reading is shown until the next one comes: half of that time more, on average.
    const ms = Math.min(most, this.lateMs + this.paceMs() / 2);
    if (!(ms > 0)) return joints;
    const unit = this.cfg.pxPerUnit;
    let out: Record<BodyJoint, BodyJointView> | null = null;
    for (const joint of BODY_JOINTS) {
      const at = joints[joint];
      const last = this.paths.get(joint);
      const dt = last ? t - last.t : 0;
      if (!at.visible) {
        this.paths.delete(joint);
        continue;
      }
      if (!last || !(dt > 0) || dt > 400) {
        this.paths.set(joint, { at, t, v: { x: 0, y: 0 } });
        continue;
      }
      // Never on past a turn: an axis that changed its direction starts from nothing.
      const speed = (now: number, before: number, old: number) => {
        const v = ((now - before) / dt) * 1000;
        return v * old < 0 ? 0 : (v + old) / 2;
      };
      const v = { x: speed(at.x, last.at.x, last.v.x), y: speed(at.y, last.at.y, last.v.y) };
      this.paths.set(joint, { at, t, v });
      const fast = Math.hypot(v.x, v.y) / unit;
      if (fast <= aheadSpeed) continue;
      const ramp = Math.min(1, fast / aheadSpeed - 1);
      const way = Math.min(aheadMost, (fast * ms) / 1000) * ramp;
      const k = (way * unit) / (fast * unit);
      out ??= { ...joints };
      out[joint] = { x: at.x + v.x * k, y: at.y + v.y * k, visible: true };
    }
    return out ?? joints;
  }

  private joints(
    d: BodyDetection,
    s: StandingPose,
    t: TimestampMs,
  ): Readonly<Record<BodyJoint, BodyJointView>> {
    const c = this.cfg;
    const out = {} as Record<BodyJoint, BodyJointView>;
    for (const joint of BODY_JOINTS) {
      const p = this.point(d, joint);
      const raw = { x: (p.x - s.hipX) / s.torso, y: (p.y - s.hipY) / s.torso };
      let f = this.filters.get(joint);
      if (!f) this.filters.set(joint, (f = new OneEuroFilter2D(this.jointSmoothing)));
      const visible = this.visible(d, joint);
      if (!visible) f.reset(); // snap when it comes back, instead of sliding across the body
      const q = visible ? f.update(raw, t, trustOf(d, [joint])) : raw;
      out[joint] = { x: c.hipX + q.x * c.pxPerUnit, y: c.hipY + q.y * c.pxPerUnit, visible };
    }
    return out;
  }
}
