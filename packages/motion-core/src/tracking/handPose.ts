/**
 * Hand pose for the gauntlet visuals: per-finger curl and palm roll.
 *
 * This is a PRESENTATION channel. It never enters the deterministic sim, the
 * snapshot or the frozen engine types: an input provider exposes
 * {@link HandPoseSource.getHandPose} and the renderer reads it every frame.
 * Pure functions plus a small stateful filter; no DOM, no clock (time comes
 * from sample timestamps).
 *
 * Pose math
 * - Four fingers: curl = 1 - extension, where `extension` is the existing
 *   {@link computeHandFeatures} score (PIP+DIP flexion and tip reach), so the
 *   gauntlet agrees with what the fist/open detector sees.
 * - Thumb: curl = 1 - thumbExtension (IP and MCP flexion over 90 deg).
 * - Palm roll: in-plane tilt of the wrist -> middle MCP axis from screen-up,
 *   radians, positive = clockwise as seen on screen. The source image is
 *   unmirrored, so a mirrored profile flips the sign (the single place this
 *   channel mirrors; calibration still owns aim mirroring).
 */
import type { TimestampMs } from '../types';
import { HAND_LANDMARK, type HandId, type HandLandmarks } from '../types';
import {
  FINGER_NAMES,
  computeHandFeatures,
  sourceAspect,
  toIsotropic,
  type HandShapeFeatures,
} from './handFeatures';

/** Thumb, index, middle, ring, pinky. */
export const FINGER_COUNT = 5;

export interface HandPose {
  /** 0 = straight, 1 = fully curled; thumb first. Length {@link FINGER_COUNT}. */
  readonly fingerCurl: number[];
  /** Palm roll in radians, positive clockwise on screen, already mirrored. */
  roll: number;
}

export function createHandPose(): HandPose {
  return { fingerCurl: new Array<number>(FINGER_COUNT).fill(0), roll: 0 };
}

/** Where the renderer reads the live pose. Implemented by the input providers. */
export interface HandPoseSource {
  /**
   * Writes the latest target pose of `handId` into `out` and returns true, or
   * returns false (leaving `out` untouched) when there is none. No allocation.
   */
  getHandPose(handId: HandId, out: HandPose): boolean;
}

export function isHandPoseSource(x: unknown): x is HandPoseSource {
  return (
    typeof x === 'object' &&
    x !== null &&
    typeof (x as { getHandPose?: unknown }).getHandPose === 'function'
  );
}

/** Relaxed, slightly curled hand shown when tracking is lost or stale. */
export const RELAXED_CURL: readonly number[] = Object.freeze([0.3, 0.22, 0.28, 0.34, 0.4]);

/** Time constant of the tracking-side smoothing (ms): 60-100 ms is light but kills jitter. */
export const HAND_POSE_TAU_MS = 70;

/** A relaxed open thumb already reads ~0.25 curled; a fist tops out ~0.95. Rescale to 0..1. */
const THUMB_REST_CURL = 0.25;
const THUMB_SLACK = 0.05;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * Per-finger curl (thumb first) from one hand's landmarks into `out`.
 * Returns false (and leaves `out` alone) for degenerate landmarks.
 */
export function computeFingerCurls(
  landmarks: HandLandmarks,
  aspect: number,
  out: number[],
  features: HandShapeFeatures = computeHandFeatures(landmarks, aspect),
): boolean {
  if (!features.valid) return false;
  out[0] = clamp01(
    (1 - features.thumbExtension - THUMB_REST_CURL) / (1 - THUMB_REST_CURL - THUMB_SLACK),
  );
  for (let i = 0; i < FINGER_NAMES.length; i++) {
    out[i + 1] = clamp01(
      1 - features.fingers[FINGER_NAMES[i] as (typeof FINGER_NAMES)[number]].extension,
    );
  }
  return true;
}

/**
 * In-plane palm roll (radians, positive clockwise on screen) from the
 * wrist -> middle MCP axis; 0 when the fingers point straight up.
 * `mirror` must be the calibration profile's mirror flag.
 */
export function computePalmRoll(landmarks: HandLandmarks, aspect: number, mirror: boolean): number {
  const w = toIsotropic(landmarks[HAND_LANDMARK.WRIST], aspect);
  const m = toIsotropic(landmarks[HAND_LANDMARK.MIDDLE_MCP], aspect);
  const dx = m.x - w.x;
  const dy = m.y - w.y;
  if (!(Math.hypot(dx, dy) > 1e-9)) return 0;
  const roll = Math.atan2(dx, -dy);
  return mirror ? -roll : roll;
}

/** Convenience for tests and tools: curls and roll from a raw landmark set. */
export function computeHandPose(
  landmarks: HandLandmarks,
  source: { readonly sourceWidth: number; readonly sourceHeight: number },
  mirror: boolean,
  out: HandPose,
): boolean {
  const aspect = sourceAspect(source);
  if (!computeFingerCurls(landmarks, aspect, out.fingerCurl)) return false;
  out.roll = computePalmRoll(landmarks, aspect, mirror);
  return true;
}

/** Mouse mode has no landmarks: button down = fist, up = open. */
export function mousePoseTarget(down: boolean, out: HandPose): void {
  const v = down ? 1 : 0;
  for (let i = 0; i < FINGER_COUNT; i++) out.fingerCurl[i] = v;
  out.roll = 0;
}

/**
 * Time-based EMA of one hand's pose (alpha = 1 - exp(-dt / tau)), stamped with
 * sample timestamps. The first sample, and the first after `reset()`, snaps.
 * Roll is smoothed on the shortest arc.
 */
export class HandPoseFilter {
  private readonly pose = createHandPose();
  private has = false;
  private lastT = 0;

  constructor(private readonly tauMs: number = HAND_POSE_TAU_MS) {}

  get hasPose(): boolean {
    return this.has;
  }

  reset(): void {
    this.has = false;
  }

  /** Feeds a raw sample (`curls` length 5). Out-of-order timestamps are ignored. */
  update(curls: readonly number[], roll: number, t: TimestampMs): void {
    if (!this.has) {
      for (let i = 0; i < FINGER_COUNT; i++) this.pose.fingerCurl[i] = curls[i] ?? 0;
      this.pose.roll = roll;
      this.has = true;
      this.lastT = t;
      return;
    }
    const dt = t - this.lastT;
    if (!(dt > 0)) return;
    this.lastT = t;
    const a = 1 - Math.exp(-dt / this.tauMs);
    for (let i = 0; i < FINGER_COUNT; i++) {
      const c = this.pose.fingerCurl[i] as number;
      this.pose.fingerCurl[i] = c + ((curls[i] ?? c) - c) * a;
    }
    let d = roll - this.pose.roll;
    if (d > Math.PI) d -= 2 * Math.PI;
    else if (d < -Math.PI) d += 2 * Math.PI;
    this.pose.roll += d * a;
  }

  /** Copies the smoothed pose into `out`; false when there is none. */
  read(out: HandPose): boolean {
    if (!this.has) return false;
    for (let i = 0; i < FINGER_COUNT; i++) out.fingerCurl[i] = this.pose.fingerCurl[i] as number;
    out.roll = this.pose.roll;
    return true;
  }
}
