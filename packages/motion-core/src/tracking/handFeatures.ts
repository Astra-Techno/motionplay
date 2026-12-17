/**
 * Hand-shape features (blueprint §6.4). Pure functions on the 21 normalized
 * landmarks of one hand; no state, no DOM, no clock.
 *
 * Geometry is done in an *isotropic* space so that distances and angles do not
 * depend on the frame's aspect ratio: (x * aspect, y, z * aspect), in units of
 * image heights, with aspect = sourceWidth / sourceHeight. (`z` is reported
 * "in roughly the same scale as x", so it gets the same factor.) That space is
 * right-handed: x right, y down, z away from the camera (smaller z = closer).
 *
 * Nothing here compares raw y coordinates, so every feature is invariant to
 * in-plane rotation, position and size of the hand.
 *
 * The numeric constants in {@link HAND_FEATURE_DEFAULTS} were chosen against
 * real MediaPipe output on the official sample images (open hands: PIP+DIP
 * flexion 2-30 deg, reach ratio 1.6-2.3; fist/curled fingers: flexion
 * 140-210 deg, reach ratio 0.7-0.9). They are candidates for promotion to
 * `config.ts` once tuned on real players (G3).
 */
import type { Landmark } from '../types';
import { HAND_LANDMARK, PALM_CENTER_LANDMARKS, type HandId, type HandLandmarks } from '../types';
import type { GestureConfig } from '../config';

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export const HAND_FEATURE_DEFAULTS = Object.freeze({
  /** PIP+DIP flexion (deg) at or below which a finger counts as fully straight. */
  flexionStraightDeg: 40,
  /** PIP+DIP flexion (deg) at or above which a finger counts as fully curled. */
  flexionCurledDeg: 130,
  /** |tip-wrist| / |MCP-wrist| at or below which a finger counts as fully curled. */
  reachCurled: 1.0,
  /** |tip-wrist| / |MCP-wrist| at or above which a finger counts as fully extended. */
  reachExtended: 1.6,
  /** Weight of the joint-angle cue in a finger's extension (the rest is reach). */
  angleWeight: 0.25,
  /** Typical (wrist -> middle MCP) / (index MCP -> pinky MCP); measured 1.2-1.4. */
  palmLengthToWidth: 1.3,
  /**
   * openness = (1-k)*mean + k*min over the four fingers, fistness uses max the
   * same way, so one stray finger keeps the hand out of 'open'/'fist'.
   */
  worstFingerWeight: 0.5,
});
export type HandFeatureParams = typeof HAND_FEATURE_DEFAULTS;

export const FINGER_NAMES = ['index', 'middle', 'ring', 'pinky'] as const;
export type FingerName = (typeof FINGER_NAMES)[number];

const FINGER_MCP: Readonly<Record<FingerName, number>> = {
  index: HAND_LANDMARK.INDEX_MCP,
  middle: HAND_LANDMARK.MIDDLE_MCP,
  ring: HAND_LANDMARK.RING_MCP,
  pinky: HAND_LANDMARK.PINKY_MCP,
};

export interface FingerFeature {
  /** Flexion at PIP plus DIP in degrees: ~0 straight, ~180+ fully curled. */
  readonly flexionDeg: number;
  /** |tip - wrist| / |MCP - wrist|: ~2 extended, <1 curled into the palm. */
  readonly reachRatio: number;
  /** Combined score, 0 = fully curled .. 1 = fully extended. */
  readonly extension: number;
}

export interface HandShapeFeatures {
  /** False if the landmarks are degenerate (non-finite or zero-size hand). */
  readonly valid: boolean;
  readonly fingers: Readonly<Record<FingerName, FingerFeature>>;
  /** Informational only; never used for open/fist. */
  readonly thumbExtension: number;
  /** Mean extension of the four non-thumb fingers, 0..1. */
  readonly extension: number;
  /** 0..1, high only when *all four* fingers are extended. Compare with openEnter/openExit. */
  readonly openness: number;
  /** 0..1, high only when *all four* fingers are curled. `1 - fistness` compares with fistEnter/fistExit. */
  readonly fistness: number;
}

export type HandShape = 'open' | 'fist' | 'ambiguous';
export type HandShapeThresholds = Pick<
  GestureConfig,
  'openEnter' | 'openExit' | 'fistEnter' | 'fistExit'
>;

// ---------------------------------------------------------------------------
// Vector helpers
// ---------------------------------------------------------------------------

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}
function length(a: Vec3): number {
  return Math.hypot(a.x, a.y, a.z);
}
function cross(a: Vec3, b: Vec3): Vec3 {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}
/** Interior angle at `b` in degrees (180 = straight). */
function angleDeg(a: Vec3, b: Vec3, c: Vec3): number {
  const u = sub(a, b);
  const v = sub(c, b);
  const d = length(u) * length(v);
  if (!(d > 0)) return 180;
  const cos = (u.x * v.x + u.y * v.y + u.z * v.z) / d;
  return (Math.acos(cos < -1 ? -1 : cos > 1 ? 1 : cos) * 180) / Math.PI;
}

/** sourceWidth / sourceHeight, or 1 if the dimensions are unusable. */
export function sourceAspect(source: {
  readonly sourceWidth: number;
  readonly sourceHeight: number;
}): number {
  const a = source.sourceWidth / source.sourceHeight;
  return Number.isFinite(a) && a > 0 ? a : 1;
}

/** Normalized landmark -> isotropic space (units of image heights). */
export function toIsotropic(p: Landmark, aspect: number): Vec3 {
  return { x: p.x * aspect, y: p.y, z: p.z * aspect };
}

function iso(landmarks: HandLandmarks, aspect: number): Vec3[] {
  return landmarks.map((p) => toIsotropic(p, aspect));
}

/** Indexed access that satisfies noUncheckedIndexedAccess; indices are always 0..20. */
function at(points: readonly Vec3[], i: number): Vec3 {
  return points[i] as Vec3;
}

// ---------------------------------------------------------------------------
// Palm centre and scale
// ---------------------------------------------------------------------------

/**
 * Average of landmarks 0, 5, 9, 13, 17 in *normalized source coordinates*
 * (unmirrored; this is what calibration maps to the screen).
 */
export function palmCenter(landmarks: HandLandmarks): Landmark {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const i of PALM_CENTER_LANDMARKS) {
    const p = landmarks[i];
    x += p.x;
    y += p.y;
    z += p.z;
  }
  const n = PALM_CENTER_LANDMARKS.length;
  return { x: x / n, y: y / n, z: z / n };
}

/**
 * Size of the hand in image heights, robust to out-of-plane rotation:
 * max(wrist -> middle MCP, palmLengthToWidth * index MCP -> pinky MCP), both
 * measured in the image plane (z is too noisy for a scale reference). Pitching
 * the hand foreshortens the first, yawing it foreshortens the second, so the
 * larger one stays close to the true size. Independent of finger pose.
 */
export function handScale(
  landmarks: HandLandmarks,
  aspect: number,
  params: HandFeatureParams = HAND_FEATURE_DEFAULTS,
): number {
  const w = landmarks[HAND_LANDMARK.WRIST];
  const m = landmarks[HAND_LANDMARK.MIDDLE_MCP];
  const i = landmarks[HAND_LANDMARK.INDEX_MCP];
  const p = landmarks[HAND_LANDMARK.PINKY_MCP];
  const len = Math.hypot((m.x - w.x) * aspect, m.y - w.y);
  const width = Math.hypot((i.x - p.x) * aspect, i.y - p.y);
  return Math.max(len, params.palmLengthToWidth * width);
}

// ---------------------------------------------------------------------------
// Finger extension, openness, fistness
// ---------------------------------------------------------------------------

function fingerFeature(
  pts: readonly Vec3[],
  mcpIndex: number,
  params: HandFeatureParams,
): FingerFeature {
  const wrist = at(pts, HAND_LANDMARK.WRIST);
  const mcp = at(pts, mcpIndex);
  const pip = at(pts, mcpIndex + 1);
  const dip = at(pts, mcpIndex + 2);
  const tip = at(pts, mcpIndex + 3);

  const flexionDeg = 180 - angleDeg(mcp, pip, dip) + (180 - angleDeg(pip, dip, tip));
  const base = length(sub(mcp, wrist));
  const reachRatio = base > 0 ? length(sub(tip, wrist)) / base : 0;

  const angleScore = clamp01(
    (params.flexionCurledDeg - flexionDeg) / (params.flexionCurledDeg - params.flexionStraightDeg),
  );
  const reachScore = clamp01(
    (reachRatio - params.reachCurled) / (params.reachExtended - params.reachCurled),
  );
  const extension = params.angleWeight * angleScore + (1 - params.angleWeight) * reachScore;
  return { flexionDeg, reachRatio, extension };
}

const NEUTRAL_FINGER: FingerFeature = { flexionDeg: 90, reachRatio: 1.3, extension: 0.5 };

/**
 * Per-finger extension from joint angles (MCP-PIP-DIP and PIP-DIP-TIP bend)
 * and normalized reach (tip-to-wrist over MCP-to-wrist), in 3D isotropic
 * space, plus the aggregate scores. The thumb is reported but never used.
 */
export function computeHandFeatures(
  landmarks: HandLandmarks,
  aspect: number,
  params: HandFeatureParams = HAND_FEATURE_DEFAULTS,
): HandShapeFeatures {
  const valid =
    landmarks.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)) &&
    handScale(landmarks, aspect, params) > 1e-6;
  if (!valid) {
    return {
      valid: false,
      fingers: {
        index: NEUTRAL_FINGER,
        middle: NEUTRAL_FINGER,
        ring: NEUTRAL_FINGER,
        pinky: NEUTRAL_FINGER,
      },
      thumbExtension: 0.5,
      extension: 0.5,
      openness: 0,
      fistness: 0,
    };
  }
  const pts = iso(landmarks, aspect);
  const fingers = {
    index: fingerFeature(pts, FINGER_MCP.index, params),
    middle: fingerFeature(pts, FINGER_MCP.middle, params),
    ring: fingerFeature(pts, FINGER_MCP.ring, params),
    pinky: fingerFeature(pts, FINGER_MCP.pinky, params),
  };
  const ext = FINGER_NAMES.map((f) => fingers[f].extension);
  const mean = ext.reduce((a, b) => a + b, 0) / ext.length;
  const k = params.worstFingerWeight;
  const openness = (1 - k) * mean + k * Math.min(...ext);
  const fistness = 1 - ((1 - k) * mean + k * Math.max(...ext));

  const thumbFlexion =
    180 -
    angleDeg(
      at(pts, HAND_LANDMARK.THUMB_CMC),
      at(pts, HAND_LANDMARK.THUMB_MCP),
      at(pts, HAND_LANDMARK.THUMB_IP),
    ) +
    (180 -
      angleDeg(
        at(pts, HAND_LANDMARK.THUMB_MCP),
        at(pts, HAND_LANDMARK.THUMB_IP),
        at(pts, HAND_LANDMARK.THUMB_TIP),
      ));
  const thumbExtension = clamp01(1 - thumbFlexion / 90);

  return { valid: true, fingers, thumbExtension, extension: mean, openness, fistness };
}

/**
 * Stateless open/fist/ambiguous decision. `previous` is the class returned for
 * the previous sample of the same track: staying in a class uses the looser
 * exit threshold, entering it the stricter enter threshold. Time debouncing
 * (stable fist/open ms) is the gesture FSM's job, as is forgetting `previous`
 * when `HandSample.generation` changes.
 *
 * Mapping to `config.gesture` (all on the 0 = curled .. 1 = extended scale):
 *   open  <=> openness       >= openEnter (openExit while already open)
 *   fist  <=> 1 - fistness   <= fistEnter (fistExit while already fist)
 */
export function classifyHandShape(
  features: HandShapeFeatures,
  thresholds: HandShapeThresholds,
  previous: HandShape = 'ambiguous',
): HandShape {
  if (!features.valid) return 'ambiguous';
  const openAt = previous === 'open' ? thresholds.openExit : thresholds.openEnter;
  const fistAt = previous === 'fist' ? thresholds.fistExit : thresholds.fistEnter;
  if (features.openness >= openAt) return 'open';
  if (1 - features.fistness <= fistAt) return 'fist';
  return 'ambiguous';
}

// ---------------------------------------------------------------------------
// Palm orientation
// ---------------------------------------------------------------------------

export interface PalmFacing {
  /**
   * Unit vector pointing *out of the palm* (palmar side) in isotropic space
   * (x right, y down, z away from the camera).
   */
  readonly normal: Vec3;
  /** -1 = back of the hand squarely to the camera .. +1 = palm squarely to the camera. */
  readonly facing: number;
  /** Same cue as a 0..1 score: (facing + 1) / 2. Tolerant gate only. */
  readonly facingCamera: number;
}

/**
 * Raw unit normal n = (indexMCP - wrist) x (pinkyMCP - wrist) in isotropic
 * space, or null if degenerate. Its sense depends on which hand it is; use
 * {@link palmFacing} for a palm-relative answer.
 */
export function palmNormal(landmarks: HandLandmarks, aspect: number): Vec3 | null {
  const w = toIsotropic(landmarks[HAND_LANDMARK.WRIST], aspect);
  const a = sub(toIsotropic(landmarks[HAND_LANDMARK.INDEX_MCP], aspect), w);
  const b = sub(toIsotropic(landmarks[HAND_LANDMARK.PINKY_MCP], aspect), w);
  const n = cross(a, b);
  const len = length(n);
  if (!(len > 1e-12) || !Number.isFinite(len)) return null;
  return { x: n.x / len, y: n.y / len, z: n.z / len };
}

/**
 * Palm orientation relative to the camera.
 *
 * Sign convention (fixtures for both hands; also checked against real model
 * output): the space is right-handed and for a RIGHT hand the raw normal n
 * points out of the palm, for a LEFT hand (its mirror image) out of the back
 * of the hand. The camera looks along +z, so "towards the camera" is -z:
 *   right hand: palm faces camera <=> n.z < 0
 *   left hand:  palm faces camera <=> n.z > 0
 * The sign of n.z depends only on the image-plane winding wrist -> index MCP
 * -> pinky MCP, so it is robust; the *magnitude* depends on the noisy z and is
 * only a tolerant cue. `handId` must be the physical hand: a wrong identity
 * flips the answer.
 */
export function palmFacing(landmarks: HandLandmarks, handId: HandId, aspect: number): PalmFacing {
  const n = palmNormal(landmarks, aspect);
  if (!n) return { normal: { x: 0, y: 0, z: 0 }, facing: 0, facingCamera: 0.5 };
  const s = handId === 'right' ? 1 : -1;
  const normal = { x: n.x * s, y: n.y * s, z: n.z * s };
  const facing = -normal.z;
  return { normal, facing, facingCamera: (facing + 1) / 2 };
}
