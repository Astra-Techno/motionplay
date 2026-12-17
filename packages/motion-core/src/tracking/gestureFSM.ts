/**
 * Per-hand gesture finite-state machine (blueprint §8): decides when a hand
 * starts a charge and when it fires. Pure and clock-injected: time comes from
 * sample timestamps, plus `tick(now)` for staleness when no samples arrive.
 *
 *   LOST --valid fresh sample--> NEUTRAL --stable neutral (rearm)--> READY
 *   READY --stable fist--> CHARGING            (emits charge_start)
 *   CHARGING --stable open, valid fresh aim--> FIRED_COOLDOWN (basic if < min)
 *                                               (emits exactly one release)
 *   CHARGING --ambiguous too long--> NEUTRAL
 *                                               (emits charge_cancel)
 *   FIRED_COOLDOWN --cooldown elapsed + rearm policy--> READY | NEUTRAL
 *   any --stale / lost / new generation / palm teleport / reset--> LOST
 *                                               (charge_cancel if CHARGING)
 *
 * Continuous fire (`autoFireEnabled`, owner request 2026-12-05): in READY a
 * stable open palm with valid aim fires a basic shot (charge_start + release,
 * charge 0) at the current aim every `autoFireIntervalMs`. An appearing hand
 * still needs the reacquire rearm first; a fist stops the stream and charges.
 *
 * Decisions (see docs/architecture.md "Gesture FSM")
 * - All debounces are time based and need an unbroken run of one class.
 * - "Neutral" is any confidently classified non-fist shape (open or relaxed).
 *   A hand that appears as a fist, or as an open palm, never shoots: it must
 *   be neutral for the rearm time, then make a stable fist, then a stable open.
 * - Charge starts at the sample that confirms the stable fist (the same
 *   instant `charge_start` is emitted, which is what the session displays).
 * - Aim and charge are frozen at OPEN ONSET: the first sample of the unbroken
 *   open run that later reaches `stableOpenMs`. The release is emitted at the
 *   confirming sample, which must itself carry valid fresh aim. This keeps the
 *   opening motion and the debounce from dragging the shot.
 * - Short charges: onset - chargeStart < `minChargeMs` fires a basic shot
 *   (charge 0), so a quick close-and-open is a normal bullet (owner request,
 *   2026-12-05; it used to cancel 'too_short', which is no longer emitted).
 *   At or above the minimum the release fires with charge = elapsed /
 *   fullChargeMs.
 * - Rearm after a shot (`rearmPolicy`): 'neutral' (default) needs the cooldown
 *   AND a neutral run of `neutralRearmMs` (it may overlap the cooldown); a fist
 *   closed and held through the cooldown does not arm until it is released.
 *   'fist_allowed' arms on cooldown alone, the stable-fist window then being
 *   measured from the end of the cooldown.
 * - Missing/degenerate landmarks classify as ambiguous and never count as
 *   neutral, fist or open. Nothing is ever inferred from an absent sample.
 */
import { clamp01, makeGestureEventId } from '../types';
import type { TimestampMs, Vec2 } from '../types';
import {
  HAND_IDS,
  type ChargeCancelReason,
  type GestureEvent,
  type HandId,
  type HandSample,
  type ReleaseEvent,
} from '../types';
import {
  defaultMotionConfig as defaultConfig,
  type GestureConfig,
  type TrackingConfig,
} from '../config';
import {
  classifyHandShape,
  computeHandFeatures,
  handScale,
  palmCenter,
  sourceAspect,
  type HandShape,
  type HandShapeFeatures,
} from './handFeatures';

export type GestureState = 'LOST' | 'NEUTRAL' | 'READY' | 'CHARGING' | 'FIRED_COOLDOWN';

export type RearmPolicy = 'neutral' | 'fist_allowed';

/**
 * Tunables that are not in the frozen `config.ts` yet. Promote to
 * `config.gesture` when the config is next opened.
 */
export interface GestureFsmTunables {
  /** How FIRED_COOLDOWN re-arms; see the file header. */
  readonly rearmPolicy: RearmPolicy;
  /** Second-line identity defence: treat an implausible palm jump as a new hand. */
  readonly teleportEnabled: boolean;
  /** Allowed palm jump between two samples, in hand scales: base + speed * dt, capped. */
  readonly teleportBaseScales: number;
  readonly teleportSpeedScalesPerS: number;
  readonly teleportMaxScales: number;
}

export const GESTURE_FSM_DEFAULTS: GestureFsmTunables = Object.freeze({
  rearmPolicy: 'neutral',
  teleportEnabled: true,
  teleportBaseScales: 0.5,
  teleportSpeedScalesPerS: 20,
  teleportMaxScales: 3,
});

export interface GestureFsmConfig {
  readonly gesture: GestureConfig;
  readonly tracking: Pick<TrackingConfig, 'staleAfterMs' | 'reacquireStableMs'>;
}

/** One observation of one hand. */
export interface GestureSample {
  readonly handId: HandId;
  /** Capture time; samples at or before the hand's newest one are ignored. */
  readonly timestampMs: TimestampMs;
  /** `HandSample.generation`; a change is a brand-new hand. */
  readonly generation: number;
  /** Raw shape scores; hysteresis is applied here with the per-hand previous class. */
  readonly shape: HandShapeFeatures;
  /** Valid smoothed aim in logical coordinates, or null when aim is invalid. */
  readonly aim: Vec2 | null;
  /** False if tracking is stale: the hand is dropped (charge cancelled 'stale'). */
  readonly fresh: boolean;
  /** Palm centre in isotropic image heights and hand size, for the teleport check. */
  readonly palm?: Vec2;
  readonly handScale?: number;
}

export interface GestureDebugState {
  readonly handId: HandId;
  readonly state: GestureState;
  /** Charge fraction 0..1 while CHARGING, else 0. */
  readonly charge: number;
  /** Last debounced-input class (after hysteresis), null while LOST. */
  readonly lastClass: HandShape | null;
  readonly timeInStateMs: number;
  readonly generation: number | null;
}

/** Two releases, one per hand, close enough to count as one combined blast. */
export interface ReleasePair {
  readonly first: ReleaseEvent;
  readonly second: ReleaseEvent;
}

/**
 * Extension point for the roadmap combined blast (blueprint §8): pairs two
 * releases from different hands within `windowMs`; each release is consumed
 * at most once. Not used for gameplay in the MVP.
 * TODO(roadmap): emitting a combined event needs a new GestureEvent variant
 * (frozen contract) and a session rule so the pair is not also scored twice.
 */
export class CombinedBlastArbiter {
  private pending: ReleaseEvent | null = null;

  constructor(private readonly windowMs: number) {}

  observe(release: ReleaseEvent): ReleasePair | null {
    const p = this.pending;
    if (
      p &&
      p.handId !== release.handId &&
      Math.abs(release.timestampMs - p.timestampMs) <= this.windowMs
    ) {
      this.pending = null;
      return { first: p, second: release };
    }
    this.pending = release;
    return null;
  }

  reset(): void {
    this.pending = null;
  }
}

export interface GestureFsmOptions {
  /** Prefix of every event id (`<instanceId>:<seq>`); must be unique per instance. */
  readonly instanceId: string;
  /** Defaults to the game config. */
  readonly config?: GestureFsmConfig;
  readonly tunables?: Partial<GestureFsmTunables>;
  /** Called only when `config.gesture.combinedBlastEnabled`; never changes the events. */
  readonly onReleasePair?: (pair: ReleasePair) => void;
}

interface OpenCharge {
  readonly startT: TimestampMs;
  readonly generation: number;
}

interface HandRuntime {
  readonly id: HandId;
  state: GestureState;
  stateSince: TimestampMs;
  generation: number | null;
  /** Newest sample timestamp ever seen for this hand; never goes back. */
  watermarkT: number;
  lastFreshT: TimestampMs;
  /** Hysteresis memory for classifyHandShape; cleared with the track. */
  prevClass: HandShape;
  /** Current unbroken run of one class: class, first sample time and aim at that sample. */
  runClass: HandShape | null;
  runSince: TimestampMs;
  runAim: Vec2 | null;
  /** Start of the current run of confidently non-fist samples. */
  neutralSince: TimestampMs | null;
  /** Start of the current run of non-fist samples of any kind. */
  nonFistSince: TimestampMs | null;
  /** Neutral time needed for NEUTRAL -> READY this time round. */
  rearmNeedMs: number;
  charge: OpenCharge | null;
  /** Survives loss and reset so the cooldown can never be skipped. */
  lastReleaseT: TimestampMs | null;
  palm: Vec2 | null;
  scale: number;
}

function validAim(aim: Vec2 | null): Vec2 | null {
  return aim && Number.isFinite(aim.x) && Number.isFinite(aim.y) ? { x: aim.x, y: aim.y } : null;
}

/** Builds the FSM input for one tracked hand. `aim` is its valid aim or null. */
export function toGestureSample(hand: HandSample, aim: Vec2 | null, fresh: boolean): GestureSample {
  const aspect = sourceAspect(hand);
  const palm = palmCenter(hand.landmarks);
  return {
    handId: hand.id,
    timestampMs: hand.timestampMs,
    generation: hand.generation,
    shape: computeHandFeatures(hand.landmarks, aspect),
    aim,
    fresh,
    palm: { x: palm.x * aspect, y: palm.y },
    handScale: handScale(hand.landmarks, aspect),
  };
}

export class GestureFSM {
  private readonly cfg: GestureFsmConfig;
  private readonly tun: GestureFsmTunables;
  private readonly hands = {} as Record<HandId, HandRuntime>;
  private readonly arbiter: CombinedBlastArbiter | null;
  private staleAfterMs: number;
  private seq = 0;
  /** Newest time seen on any input. */
  private clock = 0;
  private lastEmitT = -Infinity;

  constructor(private readonly options: GestureFsmOptions) {
    this.cfg = options.config ?? defaultConfig;
    this.tun = {
      ...GESTURE_FSM_DEFAULTS,
      // With continuous fire the hand is almost always just after a shot, so a
      // fist made during the cooldown must still arm (and charge) once it ends.
      ...(this.cfg.gesture.autoFireEnabled ? { rearmPolicy: 'fist_allowed' as const } : {}),
      ...options.tunables,
    };
    this.staleAfterMs = this.cfg.tracking.staleAfterMs;
    this.arbiter = this.cfg.gesture.combinedBlastEnabled
      ? new CombinedBlastArbiter(this.cfg.gesture.combinedBlastWindowMs)
      : null;
    for (const id of HAND_IDS) {
      this.hands[id] = {
        id,
        state: 'LOST',
        stateSince: 0,
        generation: null,
        watermarkT: -Infinity,
        lastFreshT: 0,
        prevClass: 'ambiguous',
        runClass: null,
        runSince: 0,
        runAim: null,
        neutralSince: null,
        nonFistSince: null,
        rearmNeedMs: this.cfg.tracking.reacquireStableMs,
        charge: null,
        lastReleaseT: null,
        palm: null,
        scale: 0,
      };
    }
  }

  /** Feed one sample of one hand; returns the gesture events it caused (0..2). */
  update(s: GestureSample): GestureEvent[] {
    const out: GestureEvent[] = [];
    const h = this.hands[s.handId];
    const t = s.timestampMs;
    // Out-of-order, duplicate or unusable timestamps are ignored outright.
    if (!Number.isFinite(t) || t <= h.watermarkT) return out;
    h.watermarkT = t;
    this.clock = Math.max(this.clock, t);

    if (!s.fresh) {
      this.drop(h, 'stale', t, out);
      return out;
    }
    if (h.state !== 'LOST') {
      if (t - h.lastFreshT > this.staleAfterMs) this.drop(h, 'stale', t, out);
      else if (s.generation !== h.generation) this.drop(h, 'lost', t, out);
      else if (this.teleported(h, s, t)) this.drop(h, 'lost', t, out);
    }
    if (h.state === 'LOST') {
      // (Re)acquisition: a brand-new, un-armed hand. Appearing never shoots.
      h.state = 'NEUTRAL';
      h.stateSince = t;
      h.generation = s.generation;
      h.rearmNeedMs = this.cfg.tracking.reacquireStableMs;
    }
    h.lastFreshT = t;
    if (s.palm && Number.isFinite(s.palm.x) && Number.isFinite(s.palm.y)) {
      h.palm = { x: s.palm.x, y: s.palm.y };
      h.scale = s.handScale !== undefined && s.handScale > 0 ? s.handScale : 0;
    } else {
      h.palm = null;
    }

    const known =
      s.shape.valid && Number.isFinite(s.shape.openness) && Number.isFinite(s.shape.fistness);
    const cls: HandShape = known
      ? classifyHandShape(s.shape, this.cfg.gesture, h.prevClass)
      : 'ambiguous';
    h.prevClass = cls;
    const aim = validAim(s.aim);
    if (cls !== h.runClass) {
      h.runClass = cls;
      h.runSince = t;
      h.runAim = aim;
    }
    if (cls === 'fist') {
      h.neutralSince = null;
      h.nonFistSince = null;
    } else {
      h.nonFistSince ??= t;
      if (known) h.neutralSince ??= t;
      else h.neutralSince = null;
    }

    this.step(h, cls, known, aim, t, out);
    return out;
  }

  /** Override the effective stale timeout (used by CameraInputProvider for slow inference). */
  setStaleAfterMs(ms: number): void {
    this.staleAfterMs = Number.isFinite(ms) && ms > 0 ? ms : this.cfg.tracking.staleAfterMs;
  }

  /** Time-only transitions: a hand with no fresh sample for `staleAfterMs` is dropped. */
  tick(now: TimestampMs): GestureEvent[] {
    const out: GestureEvent[] = [];
    if (!Number.isFinite(now)) return out;
    this.clock = Math.max(this.clock, now);
    for (const id of HAND_IDS) {
      const h = this.hands[id];
      if (h.state !== 'LOST' && now - h.lastFreshT > this.staleAfterMs) {
        this.drop(h, 'stale', now, out);
      }
    }
    return out;
  }

  /** The tracking layer says this hand is stale or lost: cancel and un-arm. Idempotent. */
  invalidate(
    handId: HandId,
    reason: 'lost' | 'stale',
    t: TimestampMs = this.clock,
  ): GestureEvent[] {
    const out: GestureEvent[] = [];
    if (Number.isFinite(t)) this.clock = Math.max(this.clock, t);
    this.drop(this.hands[handId], reason, this.clock, out);
    return out;
  }

  /**
   * Pause, resume, reconnect, calibration, stop: cancels open charges (reason
   * 'reset') and returns both hands to LOST, so a new shot needs reacquisition,
   * a stable neutral, a stable fist and a stable open.
   */
  reset(t: TimestampMs = this.clock): GestureEvent[] {
    const out: GestureEvent[] = [];
    if (Number.isFinite(t)) this.clock = Math.max(this.clock, t);
    for (const id of HAND_IDS) this.drop(this.hands[id], 'reset', this.clock, out);
    this.arbiter?.reset();
    return out;
  }

  getState(handId: HandId): GestureState {
    return this.hands[handId].state;
  }

  getDebugState(handId: HandId, now: TimestampMs = this.clock): GestureDebugState {
    const h = this.hands[handId];
    return {
      handId,
      state: h.state,
      charge: h.charge ? clamp01((now - h.charge.startT) / this.cfg.gesture.fullChargeMs) : 0,
      lastClass: h.state === 'LOST' ? null : h.runClass,
      timeInStateMs: Math.max(0, now - h.stateSince),
      generation: h.generation,
    };
  }

  // ---- transitions ---------------------------------------------------------

  private step(
    h: HandRuntime,
    cls: HandShape,
    known: boolean,
    aim: Vec2 | null,
    t: TimestampMs,
    out: GestureEvent[],
  ): void {
    const g = this.cfg.gesture;
    switch (h.state) {
      case 'NEUTRAL': {
        if (
          h.neutralSince !== null &&
          t - h.neutralSince >= h.rearmNeedMs &&
          this.cooldownOver(h, t)
        ) {
          this.enter(h, 'READY', t);
        }
        return;
      }
      case 'READY': {
        // Only time spent in the class since READY was entered counts.
        const runFor = t - Math.max(h.runSince, h.stateSince);
        if (cls === 'fist' && runFor >= g.stableFistMs && this.cooldownOver(h, t)) {
          h.charge = { startT: t, generation: h.generation as number };
          this.enter(h, 'CHARGING', t);
          out.push({
            id: this.nextId(),
            handId: h.id,
            timestampMs: this.stamp(t),
            type: 'charge_start',
            aim,
            charge: 0,
          });
        } else if (
          g.autoFireEnabled &&
          cls === 'open' &&
          t - h.runSince >= g.stableOpenMs &&
          aim !== null &&
          (h.lastReleaseT === null || t - h.lastReleaseT >= g.autoFireIntervalMs) &&
          this.cooldownOver(h, t)
        ) {
          // Continuous fire: a stable open palm shoots a basic shot at the
          // current aim every autoFireIntervalMs. A fist stops it (and charges).
          out.push({
            id: this.nextId(),
            handId: h.id,
            timestampMs: this.stamp(t),
            type: 'charge_start',
            aim,
            charge: 0,
          });
          this.fire(h, aim, 0, t, out);
        } else if (
          g.basicOpenFireEnabled &&
          cls === 'open' &&
          h.runSince > h.stateSince && // the open must begin while armed
          t - h.runSince >= g.stableOpenMs &&
          aim !== null &&
          h.runAim !== null &&
          this.cooldownOver(h, t)
        ) {
          const stamp = this.stamp(t);
          out.push({
            id: this.nextId(),
            handId: h.id,
            timestampMs: stamp,
            type: 'charge_start',
            aim: h.runAim,
            charge: 0,
          });
          this.fire(h, h.runAim, 0, t, out);
        }
        return;
      }
      case 'CHARGING': {
        const charge = h.charge;
        if (!charge || charge.generation !== h.generation) {
          // Unreachable by construction; a charge never outlives its generation.
          this.drop(h, 'lost', t, out);
          return;
        }
        if (cls === 'fist') return;
        const nonFistFor = t - (h.nonFistSince ?? t);
        if (cls === 'open' && t - h.runSince >= g.stableOpenMs) {
          const elapsed = h.runSince - charge.startT; // frozen at open onset
          if (aim === null || h.runAim === null) {
            // Stable open without valid aim at onset and now: never fire blind.
            this.cancel(h, 'lost', elapsed, t, out);
            this.toNeutral(h, true, t);
          } else {
            // A quick close-and-open is a normal (basic, charge 0) shot; holding
            // the fist past minChargeMs charges it up toward the power shot.
            const fraction = elapsed < g.minChargeMs ? 0 : clamp01(elapsed / g.fullChargeMs);
            this.fire(h, h.runAim, fraction, t, out);
          }
          return;
        }
        const ambiguousTooLong = cls === 'ambiguous' && t - h.runSince >= g.ambiguousHoldMs;
        // Bounds open/ambiguous flicker that never settles into a stable open.
        const unsettledTooLong = nonFistFor >= g.ambiguousHoldMs + g.stableOpenMs;
        if (ambiguousTooLong || unsettledTooLong) {
          this.cancel(h, 'ambiguous', t - charge.startT, t, out);
          this.toNeutral(h, known, t);
        }
        return;
      }
      case 'FIRED_COOLDOWN': {
        if (!this.cooldownOver(h, t)) return;
        if (this.tun.rearmPolicy === 'fist_allowed') {
          this.enter(h, 'READY', t);
        } else if (h.neutralSince !== null && t - h.neutralSince >= g.neutralRearmMs) {
          this.enter(h, 'READY', t);
        } else {
          h.rearmNeedMs = g.neutralRearmMs;
          this.enter(h, 'NEUTRAL', t);
        }
        return;
      }
      case 'LOST':
        return;
    }
  }

  private cooldownOver(h: HandRuntime, t: TimestampMs): boolean {
    return h.lastReleaseT === null || t - h.lastReleaseT >= this.cfg.gesture.cooldownMs;
  }

  private enter(h: HandRuntime, state: GestureState, t: TimestampMs): void {
    h.state = state;
    h.stateSince = t;
  }

  /** After a cancel that keeps the hand tracked: un-armed, neutral window restarts now. */
  private toNeutral(h: HandRuntime, neutralNow: boolean, t: TimestampMs): void {
    h.rearmNeedMs = this.cfg.gesture.neutralRearmMs;
    h.neutralSince = neutralNow ? t : null;
    this.enter(h, 'NEUTRAL', t);
  }

  private fire(
    h: HandRuntime,
    aim: Vec2,
    charge: number,
    t: TimestampMs,
    out: GestureEvent[],
  ): void {
    h.charge = null;
    h.lastReleaseT = t;
    this.enter(h, 'FIRED_COOLDOWN', t);
    const release: ReleaseEvent = {
      id: this.nextId(),
      handId: h.id,
      timestampMs: this.stamp(t),
      type: 'release',
      aim: { x: aim.x, y: aim.y },
      charge,
    };
    out.push(release);
    if (this.arbiter && this.options.onReleasePair) {
      const pair = this.arbiter.observe(release);
      if (pair) this.options.onReleasePair(pair);
    }
  }

  private cancel(
    h: HandRuntime,
    reason: ChargeCancelReason,
    elapsedMs: number,
    t: TimestampMs,
    out: GestureEvent[],
  ): void {
    if (!h.charge) return;
    h.charge = null;
    out.push({
      id: this.nextId(),
      handId: h.id,
      timestampMs: this.stamp(t),
      type: 'charge_cancel',
      aim: null,
      charge: clamp01(elapsedMs / this.cfg.gesture.fullChargeMs),
      reason,
    });
  }

  /** Hand gone (or no longer trusted): cancel any charge and forget the track. */
  private drop(
    h: HandRuntime,
    reason: ChargeCancelReason,
    t: TimestampMs,
    out: GestureEvent[],
  ): void {
    if (h.charge) this.cancel(h, reason, t - h.charge.startT, t, out);
    if (h.state === 'LOST') return;
    this.enter(h, 'LOST', t);
    h.generation = null;
    h.prevClass = 'ambiguous';
    h.runClass = null;
    h.runAim = null;
    h.neutralSince = null;
    h.nonFistSince = null;
    h.palm = null;
    h.scale = 0;
  }

  private teleported(h: HandRuntime, s: GestureSample, t: TimestampMs): boolean {
    if (!this.tun.teleportEnabled || !h.palm || !s.palm) return false;
    const scale = Math.max(h.scale, s.handScale ?? 0);
    if (!(scale > 0)) return false;
    const jump = Math.hypot(s.palm.x - h.palm.x, s.palm.y - h.palm.y) / scale;
    if (!Number.isFinite(jump)) return true;
    const dtS = Math.max(0, t - h.lastFreshT) / 1000;
    const limit = Math.min(
      this.tun.teleportMaxScales,
      this.tun.teleportBaseScales + this.tun.teleportSpeedScalesPerS * dtS,
    );
    return jump > limit;
  }

  private nextId(): string {
    return makeGestureEventId(this.options.instanceId, this.seq++);
  }

  /** Event timestamps never go back, even when a tick (clock time) precedes a sample (capture time). */
  private stamp(t: TimestampMs): TimestampMs {
    this.lastEmitT = Math.max(this.lastEmitT, t);
    return this.lastEmitT;
  }
}
