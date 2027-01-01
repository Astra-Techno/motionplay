/**
 * Motion Warriors gesture engine (task plan 1.4). Pure: no DOM, Vue,
 * Babylon or kit imports. The game adapter mirrors the needed BodyState
 * fields into {@link GestureFrame}; this module never imports kit
 * internals, so it can be replay-tested headlessly with injected time.
 *
 * Coordinates are logical 1280x720, y down, mirrored once upstream
 * (the player's left is screen left). `lean` / `sideways` / `drop` are
 * body units (1 = torso length, +lean/sideways = player's right),
 * arm extension is 0 folded .. 1 straight, matching BodyState.
 *
 * Held states vs events:
 * - `isGuarding()` / `isCharging()` reflect the pose on the most recent
 *   tracked frame immediately, so defence/charging can react with no
 *   added latency.
 * - A `guard` event is emitted once per hold after the pose has been
 *   held for {@link GESTURE_THRESHOLDS.guardHoldMs} (a short confirmation
 *   so passing through guard height on the way to charge, or returning
 *   from a punch, does not fire guard). It does not repeat while held.
 * - A `charge` event is emitted once per hold after
 *   {@link GESTURE_THRESHOLDS.chargeHoldMs} with both hands above the head.
 * - Punch / dodge / duck / power are edge events: one per accepted
 *   motion, then recovery until the pose resets (hysteresis) and the
 *   cooldown has elapsed. A held pose never repeats.
 *
 * Conflict resolution is deterministic, at most one event per frame:
 * duck/dodge (defence) > power > guard > charge > punch. Silhouettes
 * do most of the work (guard = both wrists bent at face height, charge
 * = both wrists above the head, power = both wrists driving down/
 * forward fast with arms extending, punch = one wrist driving toward
 * centre/down at shoulder height with the arm extending); the priority
 * order settles the frames where two readings genuinely coincide.
 * A punch/power suppressed by a higher-priority event is discarded,
 * never queued for the next frame. Guard/charge events delayed by a
 * defence event fire on a later frame if the pose is still held.
 *
 * Tracking loss (`tracked: false` or confidence below
 * {@link GESTURE_THRESHOLDS.minConfidence}) emits nothing, clears
 * candidates and held states, and makes the first reacquired frame a
 * baseline-only frame (no events), so a pose held through the loss
 * cannot retrigger and velocity cannot spike across the gap.
 * Cooldowns survive tracking loss; they are wall-clock (frame time).
 */
import type { GestureKind } from './types';

export interface GestureJoint {
  readonly x: number;
  readonly y: number;
  readonly visible: boolean;
}

export interface GestureJoints {
  readonly leftWrist: GestureJoint | null;
  readonly rightWrist: GestureJoint | null;
  readonly leftShoulder: GestureJoint | null;
  readonly rightShoulder: GestureJoint | null;
  readonly leftHip: GestureJoint | null;
  readonly rightHip: GestureJoint | null;
  readonly nose: GestureJoint | null;
}

/** One adapted BodyState frame. See module header for units. */
export interface GestureFrame {
  readonly timestampMs: number;
  readonly joints: GestureJoints;
  /** Arm extension per hand, 0 folded .. 1 straight; null when unseen. */
  readonly arms: {
    readonly left: number | null;
    readonly right: number | null;
  };
  /** Upper-body lean relative to hips, body units, + = player's right. */
  readonly lean: number;
  /** Upper-body offset from the standing spot, body units, + = right. */
  readonly sideways: number;
  /** How far the shoulders are below standing height, body units. */
  readonly drop: number;
  readonly dodging: 'left' | 'right' | null;
  readonly ducking: boolean;
  readonly bothRaised: boolean;
  /** 0..1 tracking confidence. */
  readonly confidence: number;
  readonly tracked: boolean;
}

export interface GestureEvent {
  readonly kind: GestureKind;
  readonly atMs: number;
  /** 0..1, carried from the accepting frame's tracking confidence. */
  readonly confidence: number;
}

export interface Calibration {
  /** Logical px between the shoulders in the calibration pose. */
  readonly shoulderWidth: number;
  /** Logical px from shoulder midpoint to hip midpoint. */
  readonly torsoLength: number;
  /** Logical y of the wrists in the player's guard pose. */
  readonly guardWristY: number;
  /**
   * Adjustable reach multiplier. 1 = standard reach; >1 needs less
   * extension/speed (shorter reach, low-impact), <1 needs more.
   * Clamped to 0.6..2.
   */
  readonly reachScale: number;
  readonly seated: boolean;
}

export interface GestureEngineOptions {
  readonly seated?: boolean;
  readonly reachScale?: number;
  readonly calibration?: Calibration;
}

export interface GestureEngine {
  /** Feed one frame; returns the events accepted on this frame (0 or 1). */
  push(frame: GestureFrame): GestureEvent[];
  /** Guard pose present on the most recent tracked frame. */
  isGuarding(): boolean;
  /** Both-hands-raised pose present on the most recent tracked frame. */
  isCharging(): boolean;
  /** Most recent frame was tracked with usable confidence. */
  isTracked(): boolean;
  readonly calibration: Calibration;
  reset(): void;
}

export const DEFAULT_CALIBRATION: Calibration = {
  shoulderWidth: 160,
  torsoLength: 200,
  guardWristY: 280,
  reachScale: 1,
  seated: false,
};

/**
 * Tunable thresholds, exported so device tuning (plan phase 2) changes
 * data, not logic. Speeds are torso-lengths per second so a child near
 * the camera and an adult far away read the same. Lean/sideways/drop
 * are body units, as delivered by BodyState.
 */
export const GESTURE_THRESHOLDS = {
  minConfidence: 0.35,
  guardHoldMs: 80,
  chargeHoldMs: 400,
  punchCooldownMs: 350,
  dodgeCooldownMs: 600,
  duckCooldownMs: 600,
  powerCooldownMs: 1500,
  /** Punch arm extension required at reachScale 1 (scaled by reach). */
  punchExtension: 0.75,
  punchSpeedTorsoPerSec: 2.0,
  /** Forward punch: arm-extension rate, per second (frame-rate proof). */
  punchExtensionRatePerSec: 2.8,
  powerExtension: 0.68,
  powerDownSpeedTorsoPerSec: 1.5,
  dodgeLean: 0.3,
  dodgeSideways: 0.35,
  duckDrop: 0.35,
  seatedDodgeLean: 0.2,
  seatedDodgeSideways: 0.22,
  seatedDuckDrop: 0.18,
} as const;

const clamp = (value: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, value));

const finiteOr = (value: number, fallback: number): number =>
  Number.isFinite(value) ? value : fallback;

const median = (values: readonly number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
};

const visibleJoint = (joint: GestureJoint | null): GestureJoint | null =>
  joint !== null && joint.visible && Number.isFinite(joint.x) && Number.isFinite(joint.y)
    ? joint
    : null;

const distance = (a: GestureJoint, b: GestureJoint): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

const midpoint = (a: GestureJoint, b: GestureJoint): GestureJoint => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  visible: true,
});

const sanitiseCalibration = (
  input: Partial<Calibration> | undefined,
): Calibration => ({
  shoulderWidth: clamp(
    finiteOr(input?.shoulderWidth ?? DEFAULT_CALIBRATION.shoulderWidth, 160),
    40,
    600,
  ),
  torsoLength: clamp(
    finiteOr(input?.torsoLength ?? DEFAULT_CALIBRATION.torsoLength, 200),
    60,
    500,
  ),
  guardWristY: clamp(
    finiteOr(input?.guardWristY ?? DEFAULT_CALIBRATION.guardWristY, 280),
    0,
    720,
  ),
  reachScale: clamp(finiteOr(input?.reachScale ?? 1, 1), 0.6, 2),
  seated: input?.seated ?? false,
});

/**
 * Measure a calibration from frames of the player standing (or seated)
 * facing the camera, ideally briefly holding guard. Uses medians of the
 * tracked frames so a few noisy readings do not skew it; every field
 * falls back to {@link DEFAULT_CALIBRATION} when it cannot be measured.
 * Guard wrist height is only taken from frames where both wrists are
 * actually near face/shoulder height, so calibrating with arms at the
 * sides derives it from shoulder height instead of recording waist
 * height as "guard".
 */
export const calibrate = (
  frames: readonly GestureFrame[],
  options?: { readonly seated?: boolean; readonly reachScale?: number },
): Calibration => {
  const usable = frames.filter(
    (f) => f.tracked && f.confidence >= GESTURE_THRESHOLDS.minConfidence,
  );
  const shoulderWidths: number[] = [];
  const torsoLengths: number[] = [];
  const shoulderYs: number[] = [];
  const guardWristYs: number[] = [];

  for (const frame of usable) {
    const ls = visibleJoint(frame.joints.leftShoulder);
    const rs = visibleJoint(frame.joints.rightShoulder);
    const lh = visibleJoint(frame.joints.leftHip);
    const rh = visibleJoint(frame.joints.rightHip);
    const lw = visibleJoint(frame.joints.leftWrist);
    const rw = visibleJoint(frame.joints.rightWrist);
    const nose = visibleJoint(frame.joints.nose);
    if (ls && rs) {
      shoulderWidths.push(distance(ls, rs));
      const shoulderMid = midpoint(ls, rs);
      shoulderYs.push(shoulderMid.y);
      if (lh && rh) torsoLengths.push(distance(shoulderMid, midpoint(lh, rh)));
      if (lw && rw) {
        const wristY = (lw.y + rw.y) / 2;
        const torso = torsoLengths[torsoLengths.length - 1] ?? DEFAULT_CALIBRATION.torsoLength;
        const noseY = nose?.y ?? shoulderMid.y - 0.4 * torso;
        if (wristY >= noseY - 0.1 * torso && wristY <= shoulderMid.y + 0.5 * torso) {
          guardWristYs.push(wristY);
        }
      }
    }
  }

  const torsoLength = median(torsoLengths) ?? DEFAULT_CALIBRATION.torsoLength;
  const shoulderY = median(shoulderYs);
  const guardWristY =
    median(guardWristYs) ??
    (shoulderY !== null
      ? shoulderY + 0.1 * torsoLength
      : DEFAULT_CALIBRATION.guardWristY);

  return sanitiseCalibration({
    shoulderWidth: median(shoulderWidths) ?? DEFAULT_CALIBRATION.shoulderWidth,
    torsoLength,
    guardWristY,
    reachScale: options?.reachScale ?? 1,
    seated: options?.seated ?? false,
  });
};

/** Per-gesture state machine phases (plan 1.4). */
type Phase = 'ready' | 'candidate' | 'accepted' | 'recovery' | 'reset';

interface GestureState {
  phase: Phase;
  candidateSinceMs: number | null;
  /** False after acceptance/suppression until the reset pose is seen. */
  armed: boolean;
  /** Guard/charge: event already emitted for the current hold. */
  emittedForHold: boolean;
}

const freshState = (): GestureState => ({
  phase: 'ready',
  candidateSinceMs: null,
  armed: true,
  emittedForHold: false,
});

interface WristMotion {
  /** Torso-lengths per second; +vx = screen right, +vy = down. */
  vx: number;
  vy: number;
  speed: number;
  extensionDelta: number;
  /** Extension change per second, so frame rate cannot fake a snap. */
  extensionRate: number;
}

const STILL: WristMotion = {
  vx: 0,
  vy: 0,
  speed: 0,
  extensionDelta: 0,
  extensionRate: 0,
};

export const createGestureEngine = (
  options?: GestureEngineOptions,
): GestureEngine => {
  const calibration = sanitiseCalibration({
    ...options?.calibration,
    ...(options?.seated !== undefined ? { seated: options.seated } : {}),
    ...(options?.reachScale !== undefined
      ? { reachScale: options.reachScale }
      : {}),
  });
  const seated = calibration.seated;
  // Seated/low-impact play asks for slightly less reach as well as the
  // lower lean/drop thresholds below.
  const reach = calibration.reachScale * (seated ? 1.15 : 1);
  const punchExtension = clamp(
    GESTURE_THRESHOLDS.punchExtension / Math.sqrt(reach),
    0.55,
    0.9,
  );
  const powerExtension = clamp(
    GESTURE_THRESHOLDS.powerExtension / Math.sqrt(reach),
    0.52,
    0.85,
  );
  const punchSpeed = GESTURE_THRESHOLDS.punchSpeedTorsoPerSec / reach;
  const powerDownSpeed = GESTURE_THRESHOLDS.powerDownSpeedTorsoPerSec / reach;
  const dodgeLean = seated
    ? GESTURE_THRESHOLDS.seatedDodgeLean
    : GESTURE_THRESHOLDS.dodgeLean;
  const dodgeSideways = seated
    ? GESTURE_THRESHOLDS.seatedDodgeSideways
    : GESTURE_THRESHOLDS.dodgeSideways;
  const duckDrop = seated
    ? GESTURE_THRESHOLDS.seatedDuckDrop
    : GESTURE_THRESHOLDS.duckDrop;

  const states = new Map<GestureKind, GestureState>();
  const stateFor = (kind: GestureKind): GestureState => {
    let state = states.get(kind);
    if (!state) {
      state = freshState();
      states.set(kind, state);
    }
    return state;
  };

  let prev: GestureFrame | null = null;
  let tracked = false;
  let guarding = false;
  let charging = false;
  let needsBaseline = false;
  let lastPunchMs: number | null = null;
  let lastDodgeMs: number | null = null;
  let lastDuckMs: number | null = null;
  let lastPowerMs: number | null = null;
  let lastChargePoseMs: number | null = null;

  const reset = (): void => {
    states.clear();
    prev = null;
    tracked = false;
    guarding = false;
    charging = false;
    needsBaseline = false;
    lastPunchMs = null;
    lastDodgeMs = null;
    lastDuckMs = null;
    lastPowerMs = null;
    lastChargePoseMs = null;
  };

  const push = (frame: GestureFrame): GestureEvent[] => {
    // Out-of-order frames are ignored rather than rewinding state.
    if (prev !== null && frame.timestampMs < prev.timestampMs) return [];

    const usable =
      frame.tracked &&
      Number.isFinite(frame.confidence) &&
      frame.confidence >= GESTURE_THRESHOLDS.minConfidence;

    if (!usable) {
      tracked = false;
      guarding = false;
      charging = false;
      needsBaseline = true;
      prev = frame;
      for (const state of states.values()) {
        state.phase = 'reset';
        state.candidateSinceMs = null;
        state.emittedForHold = false;
        // Edge gestures stay disarmed until their reset pose is seen
        // after reacquisition (the baseline frame sets this up).
        state.armed = false;
      }
      return [];
    }
    tracked = true;
    const atMs = frame.timestampMs;
    const confidence = clamp(frame.confidence, 0, 1);

    // --- Geometry, falling back to calibration when joints are unseen.
    const ls = visibleJoint(frame.joints.leftShoulder);
    const rs = visibleJoint(frame.joints.rightShoulder);
    const lh = visibleJoint(frame.joints.leftHip);
    const rh = visibleJoint(frame.joints.rightHip);
    const lw = visibleJoint(frame.joints.leftWrist);
    const rw = visibleJoint(frame.joints.rightWrist);
    const nose = visibleJoint(frame.joints.nose);

    const shoulderMid = ls && rs ? midpoint(ls, rs) : null;
    const hipMid = lh && rh ? midpoint(lh, rh) : null;
    const measuredTorso =
      shoulderMid && hipMid ? distance(shoulderMid, hipMid) : null;
    const torso =
      measuredTorso !== null && measuredTorso >= 40
        ? measuredTorso
        : calibration.torsoLength;
    const measuredWidth = ls && rs ? distance(ls, rs) : null;
    const shoulderWidth =
      measuredWidth !== null && measuredWidth >= 20
        ? measuredWidth
        : calibration.shoulderWidth;
    const centreX = shoulderMid?.x ?? 640;
    const shoulderY = shoulderMid?.y ?? calibration.guardWristY - 0.1 * torso;
    const noseY = nose?.y ?? shoulderY - 0.4 * torso;
    const leftShoulderX = ls?.x ?? centreX - shoulderWidth / 2;
    const rightShoulderX = rs?.x ?? centreX + shoulderWidth / 2;

    // --- Wrist motion since the previous tracked frame.
    const dtMs = prev !== null && prev.tracked ? atMs - prev.timestampMs : 0;
    const motionFor = (
      wrist: GestureJoint | null,
      prevWrist: GestureJoint | null,
      extension: number | null,
      prevExtension: number | null,
    ): WristMotion => {
      if (!wrist || !prevWrist || dtMs <= 0 || dtMs > 250) return STILL;
      const scale = 1000 / dtMs / torso;
      const vx = (wrist.x - prevWrist.x) * scale;
      const vy = (wrist.y - prevWrist.y) * scale;
      const extensionDelta =
        extension !== null && prevExtension !== null
          ? extension - prevExtension
          : 0;
      return {
        vx,
        vy,
        speed: Math.hypot(vx, vy),
        extensionDelta,
        extensionRate: (extensionDelta * 1000) / dtMs,
      };
    };
    const prevLw = prev ? visibleJoint(prev.joints.leftWrist) : null;
    const prevRw = prev ? visibleJoint(prev.joints.rightWrist) : null;
    const leftMotion = motionFor(lw, prevLw, frame.arms.left, prev?.arms.left ?? null);
    const rightMotion = motionFor(rw, prevRw, frame.arms.right, prev?.arms.right ?? null);
    const prevAvgWristY =
      prevLw && prevRw ? (prevLw.y + prevRw.y) / 2 : null;

    // --- Poses.
    const inGuardZone = (wrist: GestureJoint, extension: number | null): boolean =>
      wrist.y >= noseY - 0.08 * torso &&
      wrist.y <= shoulderY + 0.5 * torso &&
      wrist.x >= leftShoulderX - 0.45 * shoulderWidth &&
      wrist.x <= rightShoulderX + 0.45 * shoulderWidth &&
      (extension === null || extension <= Math.min(0.68, punchExtension - 0.05));
    const guardPose =
      !frame.bothRaised &&
      lw !== null &&
      rw !== null &&
      inGuardZone(lw, frame.arms.left) &&
      inGuardZone(rw, frame.arms.right);

    const avgVy = (leftMotion.vy + rightMotion.vy) / 2;
    const aboveHead = (wrist: GestureJoint): boolean =>
      wrist.y < noseY - 0.22 * torso;
    const chargePoseRaw =
      lw !== null && rw !== null
        ? aboveHead(lw) && aboveHead(rw)
        : frame.bothRaised;
    // Driving both hands down fast is the power push leaving the
    // charge pose, not a held charge.
    const chargePose = chargePoseRaw && avgVy < powerDownSpeed;

    const drop = finiteOr(frame.drop, 0);
    const duckPose = frame.ducking || drop >= duckDrop;
    const leanScore = finiteOr(frame.lean, 0) / dodgeLean;
    const sidewaysScore = finiteOr(frame.sideways, 0) / dodgeSideways;
    const dodgeScore =
      Math.abs(leanScore) >= Math.abs(sidewaysScore) ? leanScore : sidewaysScore;
    const dodgeSide: 'left' | 'right' | null =
      frame.dodging ??
      (Math.abs(dodgeScore) >= 1 ? (dodgeScore > 0 ? 'right' : 'left') : null);
    const dodgePose = dodgeSide !== null;

    guarding = guardPose;
    charging = chargePose;
    if (chargePose) lastChargePoseMs = atMs;

    // First frame after tracking loss: establish the baseline and the
    // armed/reset state from the pose actually seen, emit nothing.
    if (needsBaseline) {
      needsBaseline = false;
      for (const state of states.values()) {
        state.phase = 'reset';
        state.candidateSinceMs = null;
        state.emittedForHold = false;
        state.armed = true;
      }
      if (duckPose) stateFor('duck').armed = false;
      if (dodgeSide) stateFor(dodgeSide === 'left' ? 'dodge-left' : 'dodge-right').armed = false;
      if (frame.arms.left !== null && frame.arms.left > 0.6) stateFor('punch-left').armed = false;
      if (frame.arms.right !== null && frame.arms.right > 0.6) stateFor('punch-right').armed = false;
      if (guardPose) stateFor('guard').candidateSinceMs = atMs;
      if (chargePose) stateFor('charge').candidateSinceMs = atMs;
      prev = frame;
      return [];
    }

    // --- Rearm (hysteresis): a gesture must see its reset pose before
    // it can fire again, however long the cooldown has been over.
    const rearm = (kind: GestureKind, resetSeen: boolean): void => {
      const state = stateFor(kind);
      if (resetSeen && !state.armed) {
        state.armed = true;
        state.phase = 'ready';
      }
    };
    rearm('duck', !frame.ducking && drop < duckDrop * 0.45);
    rearm(
      'dodge-left',
      frame.dodging === null && Math.abs(dodgeScore) < 0.45,
    );
    rearm(
      'dodge-right',
      frame.dodging === null && Math.abs(dodgeScore) < 0.45,
    );
    rearm('punch-left', frame.arms.left !== null && frame.arms.left <= 0.6);
    rearm('punch-right', frame.arms.right !== null && frame.arms.right <= 0.6);
    rearm(
      'power',
      avgVy < 0.5 ||
        (lw !== null && rw !== null && (lw.y + rw.y) / 2 < shoulderY),
    );

    // --- Held-pose candidates (guard / charge).
    const holdEventDue = (
      kind: 'guard' | 'charge',
      pose: boolean,
      holdMs: number,
    ): boolean => {
      const state = stateFor(kind);
      if (!pose) {
        state.phase = 'ready';
        state.candidateSinceMs = null;
        state.emittedForHold = false;
        return false;
      }
      if (state.candidateSinceMs === null) {
        state.candidateSinceMs = atMs;
        state.phase = 'candidate';
      }
      if (!state.emittedForHold && atMs - state.candidateSinceMs >= holdMs) {
        return true;
      }
      if (state.emittedForHold) state.phase = 'recovery';
      return false;
    };
    const guardDue = holdEventDue('guard', guardPose, GESTURE_THRESHOLDS.guardHoldMs);
    const chargeDue = holdEventDue('charge', chargePose, GESTURE_THRESHOLDS.chargeHoldMs);

    // --- Edge candidates.
    const duckState = stateFor('duck');
    const duckTrigger =
      duckPose &&
      duckState.armed &&
      (lastDuckMs === null || atMs - lastDuckMs >= GESTURE_THRESHOLDS.duckCooldownMs);
    if (duckPose && !duckTrigger) duckState.phase = 'recovery';

    const dodgeKind: GestureKind | null =
      dodgeSide === 'left' ? 'dodge-left' : dodgeSide === 'right' ? 'dodge-right' : null;
    const dodgeState = dodgeKind ? stateFor(dodgeKind) : null;
    const dodgeTrigger =
      dodgePose &&
      dodgeState !== null &&
      dodgeState.armed &&
      (lastDodgeMs === null || atMs - lastDodgeMs >= GESTURE_THRESHOLDS.dodgeCooldownMs);
    if (dodgePose && dodgeState && !dodgeTrigger) dodgeState.phase = 'recovery';

    const recentlyCharged =
      lastChargePoseMs !== null && atMs - lastChargePoseMs <= 800;
    const powerStartHeightOk =
      prevAvgWristY !== null &&
      (prevAvgWristY <= shoulderY + 0.35 * torso ||
        (recentlyCharged && prevAvgWristY <= shoulderY + 0.6 * torso));
    const powerMotion =
      lw !== null &&
      rw !== null &&
      frame.arms.left !== null &&
      frame.arms.right !== null &&
      frame.arms.left >= powerExtension &&
      frame.arms.right >= powerExtension &&
      powerStartHeightOk &&
      ((avgVy >= powerDownSpeed &&
        leftMotion.vy >= 0.8 / reach &&
        rightMotion.vy >= 0.8 / reach) ||
        (leftMotion.extensionRate >= GESTURE_THRESHOLDS.punchExtensionRatePerSec &&
          rightMotion.extensionRate >= GESTURE_THRESHOLDS.punchExtensionRatePerSec &&
          avgVy >= 0.4));
    const powerState = stateFor('power');
    const powerTrigger =
      powerMotion &&
      powerState.armed &&
      (lastPowerMs === null || atMs - lastPowerMs >= GESTURE_THRESHOLDS.powerCooldownMs);
    if (powerMotion && !powerTrigger) powerState.phase = 'recovery';

    const punchCandidate = (
      side: 'left' | 'right',
      wrist: GestureJoint | null,
      motion: WristMotion,
      extension: number | null,
    ): number | null => {
      if (!wrist || extension === null || extension < punchExtension) return null;
      if (wrist.y < shoulderY - 0.6 * torso || wrist.y > shoulderY + 0.6 * torso) {
        return null;
      }
      // Raising a hand to guard/charge travels up; a punch does not.
      if (motion.vy < -1.0) return null;
      const towardCentre = side === 'left' ? motion.vx : -motion.vx;
      const fastDrive =
        motion.speed >= punchSpeed &&
        (towardCentre >= 0.4 || motion.vy >= 0.4 || motion.extensionDelta >= 0.05);
      // Straight at the camera: little 2D travel, arm snaps straight.
      const forwardSnap =
        motion.extensionRate >= GESTURE_THRESHOLDS.punchExtensionRatePerSec &&
        motion.speed >= 0.7 &&
        motion.vy >= -0.5;
      if (!fastDrive && !forwardSnap) return null;
      return motion.speed + motion.extensionDelta * 10;
    };
    // A two-hand power silhouette never reads as a punch, even while
    // power itself is on cooldown.
    const punchSuppressed = guardPose || chargePose || powerMotion;
    const leftPunchScore = punchSuppressed
      ? null
      : punchCandidate('left', lw, leftMotion, frame.arms.left);
    const rightPunchScore = punchSuppressed
      ? null
      : punchCandidate('right', rw, rightMotion, frame.arms.right);
    const punchKind: GestureKind | null =
      leftPunchScore === null && rightPunchScore === null
        ? null
        : (leftPunchScore ?? -1) >= (rightPunchScore ?? -1)
          ? 'punch-left'
          : 'punch-right';
    const punchState = punchKind ? stateFor(punchKind) : null;
    const punchTrigger =
      punchKind !== null &&
      punchState !== null &&
      punchState.armed &&
      (lastPunchMs === null || atMs - lastPunchMs >= GESTURE_THRESHOLDS.punchCooldownMs);
    if (punchKind && punchState && !punchTrigger) punchState.phase = 'recovery';

    // --- Deterministic conflict resolution: one event per frame.
    const suppressEdge = (kind: GestureKind | null): void => {
      if (!kind) return;
      const state = stateFor(kind);
      state.armed = false;
      state.phase = 'recovery';
    };
    const acceptEdge = (kind: GestureKind): GestureEvent => {
      const state = stateFor(kind);
      state.phase = 'accepted';
      state.armed = false;
      return { kind, atMs, confidence };
    };

    let event: GestureEvent | null = null;

    if (duckTrigger || dodgeTrigger) {
      // Between the two defences, the larger threshold exceedance wins;
      // a kit ducking/dodging flag counts as a clear exceedance.
      const duckScore = frame.ducking ? 1.5 : drop / duckDrop;
      const dodgeExceedance = frame.dodging ? 1.5 : Math.abs(dodgeScore);
      if (duckTrigger && (!dodgeTrigger || duckScore >= dodgeExceedance)) {
        event = acceptEdge('duck');
        lastDuckMs = atMs;
        if (dodgeTrigger) suppressEdge(dodgeKind);
      } else if (dodgeTrigger && dodgeKind) {
        event = acceptEdge(dodgeKind);
        lastDodgeMs = atMs;
        if (duckTrigger) suppressEdge('duck');
      }
      // Defence beats punch and power; suppressed motions are dropped.
      if (punchKind) suppressEdge(punchKind);
      if (powerMotion) suppressEdge('power');
    } else if (powerTrigger) {
      // Power beats punch, and ends any charge hold.
      event = acceptEdge('power');
      lastPowerMs = atMs;
      if (punchKind) suppressEdge(punchKind);
      const chargeState = stateFor('charge');
      chargeState.candidateSinceMs = null;
      chargeState.emittedForHold = false;
      chargeState.phase = 'ready';
      charging = false;
    } else if (guardDue) {
      const state = stateFor('guard');
      state.emittedForHold = true;
      state.phase = 'accepted';
      event = { kind: 'guard', atMs, confidence };
      if (punchKind) suppressEdge(punchKind);
    } else if (chargeDue) {
      const state = stateFor('charge');
      state.emittedForHold = true;
      state.phase = 'accepted';
      event = { kind: 'charge', atMs, confidence };
      // Charge cancels punch.
      if (punchKind) suppressEdge(punchKind);
    } else if (punchTrigger && punchKind) {
      event = acceptEdge(punchKind);
      lastPunchMs = atMs;
    } else {
      // Nothing accepted: cooldown-blocked or unarmed motions are
      // discarded so they cannot fire late when the cooldown expires.
      if (punchKind && !punchTrigger) suppressEdge(punchKind);
      if (powerMotion && !powerTrigger) suppressEdge('power');
      if (duckPose && !duckTrigger) suppressEdge('duck');
      if (dodgePose && !dodgeTrigger) suppressEdge(dodgeKind);
    }

    prev = frame;
    return event ? [event] : [];
  };

  return {
    push,
    isGuarding: () => guarding,
    isCharging: () => charging,
    isTracked: () => tracked,
    calibration,
    reset,
  };
};
