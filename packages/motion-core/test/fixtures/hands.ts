/**
 * SYNTHETIC hand fixtures.
 *
 * A parametric 21-point hand (kinematic finger chains on a flat palm) rendered
 * through an orthographic camera into MediaPipe-style normalized landmarks.
 * It exists to exercise geometry (rotation/scale/aspect invariance, sign
 * conventions) and identity logic deterministically. It is NOT real inference:
 * passing these tests says nothing about how the actual model behaves on a
 * real player. Real-device behaviour is verified at gate G3. (A few real model
 * outputs live in `realHands.ts` as a sanity anchor for the thresholds.)
 *
 * Conventions match production: coordinates are normalized to the UNMIRRORED
 * source image (x right, y down), z is wrist-relative in the scale of x with
 * smaller = closer to the camera, and handedness labels name the subject's own
 * hand (see `DEFAULT_HANDEDNESS_INVERTED` in tracking/identity).
 */
import { createRng, type Rng } from './rng';
import type { HandDetection, HandId, HandLandmarks, ModelHandedness } from '../../src/types';
import type { DetectionFrame } from '../../src/tracking/frameScheduler';
import { DEFAULT_HANDEDNESS_INVERTED } from '../../src/tracking/identity';

type P3 = [number, number, number];
export type FingerName = 'index' | 'middle' | 'ring' | 'pinky';
export const FINGERS: readonly FingerName[] = ['index', 'middle', 'ring', 'pinky'];

/**
 * Canonical RIGHT hand, palm towards the camera, fingers up. Local frame:
 * x image-right, y image-down, z away from the camera; unit = wrist -> middle
 * MCP. (Palm towards the camera puts the thumb on the image's right.)
 * Proportions follow real model output (palm length/width ~1.3, extended
 * fingertip ~2 units from the wrist).
 */
const MCP: Record<FingerName, [number, number]> = {
  index: [0.32, -0.93],
  middle: [0.03, -1.0],
  ring: [-0.22, -0.93],
  pinky: [-0.42, -0.78],
};
const SPLAY_DEG: Record<FingerName, number> = { index: 8, middle: 0, ring: -8, pinky: -18 };
const SEGMENTS: Record<FingerName, [number, number, number]> = {
  index: [0.42, 0.26, 0.2],
  middle: [0.47, 0.29, 0.21],
  ring: [0.43, 0.27, 0.2],
  pinky: [0.33, 0.2, 0.18],
};
/** Flexion at MCP, PIP, DIP for curl = 1 (a tight fist). */
const FULL_FLEX_DEG: [number, number, number] = [80, 100, 70];
const THUMB_OPEN: P3[] = [
  [0.28, -0.22, -0.02],
  [0.55, -0.45, -0.05],
  [0.74, -0.68, -0.06],
  [0.86, -0.9, -0.06],
];
const THUMB_TUCKED: P3[] = [
  [0.25, -0.25, -0.08],
  [0.38, -0.52, -0.2],
  [0.2, -0.68, -0.3],
  [0.02, -0.72, -0.32],
];

const rad = (deg: number): number => (deg * Math.PI) / 180;

export type Curl = number | Partial<Record<FingerName, number>>;

export interface HandPose {
  /** The player's physical hand. */
  hand: HandId;
  /** Palm centre (mean of landmarks 0,5,9,13,17) in normalized image coords. */
  center?: { x: number; y: number };
  /** Wrist -> middle MCP length in image heights. */
  scale?: number;
  /** In-plane rotation, degrees clockwise on screen; 0 = fingers up. */
  rotationDeg?: number;
  /** Out-of-plane rotation about the hand's long axis. */
  yawDeg?: number;
  /** Out-of-plane rotation about the hand's lateral axis (+ tips towards camera). */
  pitchDeg?: number;
  /** Which side of the hand the camera sees. */
  facing?: 'palm' | 'back';
  /** 0 = extended .. 1 = fist; one value or per finger (missing fingers = 0). */
  curl?: Curl;
  /** 0 = thumb out .. 1 = tucked. Defaults to the mean finger curl. */
  thumbCurl?: number;
  /** Constant added to every z (features must not depend on it). */
  zOffset?: number;
  sourceWidth?: number;
  sourceHeight?: number;
  /** Gaussian noise sigma per coordinate, in image heights. Needs `rng`. */
  jitter?: number;
  rng?: Rng;
}

/** Standard normal via Box-Muller on a seeded uniform source. */
export function gaussian(rng: Rng): number {
  const u = Math.max(rng.next(), 1e-12);
  const v = rng.next();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function seededRng(seed: number): Rng {
  return createRng(seed);
}

function curlOf(curl: Curl | undefined, finger: FingerName): number {
  if (curl === undefined) return 0;
  return typeof curl === 'number' ? curl : (curl[finger] ?? 0);
}

function localRightHand(pose: HandPose): P3[] {
  const pts: P3[] = [[0, 0, 0]];
  const curls = FINGERS.map((f) => curlOf(pose.curl, f));
  const thumbCurl = pose.thumbCurl ?? curls.reduce((a, b) => a + b, 0) / curls.length;
  for (let i = 0; i < 4; i++) {
    const a = THUMB_OPEN[i] as P3;
    const b = THUMB_TUCKED[i] as P3;
    pts.push([
      a[0] + (b[0] - a[0]) * thumbCurl,
      a[1] + (b[1] - a[1]) * thumbCurl,
      a[2] + (b[2] - a[2]) * thumbCurl,
    ]);
  }
  for (const finger of FINGERS) {
    const [mx, my] = MCP[finger];
    const theta = rad(SPLAY_DEG[finger]);
    const d0: P3 = [Math.sin(theta), -Math.cos(theta), 0];
    const curl = curlOf(pose.curl, finger);
    let p: P3 = [mx, my, 0];
    pts.push(p);
    let flex = 0;
    for (let j = 0; j < 3; j++) {
      flex += rad((FULL_FLEX_DEG[j] as number) * curl);
      const len = SEGMENTS[finger][j] as number;
      // Fingers curl towards the palm side, which faces the camera (-z).
      p = [
        p[0] + len * Math.cos(flex) * d0[0],
        p[1] + len * Math.cos(flex) * d0[1],
        p[2] - len * Math.sin(flex),
      ];
      pts.push(p);
    }
  }
  return pts;
}

/** 21 landmarks for the given pose. Pure and deterministic for a given rng state. */
export function makeHandLandmarks(pose: HandPose): HandLandmarks {
  const sourceWidth = pose.sourceWidth ?? 1280;
  const sourceHeight = pose.sourceHeight ?? 720;
  const aspect = sourceWidth / sourceHeight;
  const scale = pose.scale ?? 0.07;
  const center = pose.center ?? { x: 0.5, y: 0.5 };

  let pts = localRightHand(pose);
  // A left hand is the mirror image of a right hand (palm still to the camera).
  if (pose.hand === 'left') pts = pts.map(([x, y, z]) => [-x, y, z]);
  const yaw = rad((pose.yawDeg ?? 0) + (pose.facing === 'back' ? 180 : 0));
  const pitch = rad(pose.pitchDeg ?? 0);
  const roll = rad(pose.rotationDeg ?? 0);
  pts = pts.map(([x, y, z]) => {
    // yaw about the hand's long (y) axis
    const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
    const z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
    // pitch about the lateral (x) axis
    const y2 = y * Math.cos(pitch) - z1 * Math.sin(pitch);
    const z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch);
    // in-plane rotation about the optical (z) axis
    const x3 = x1 * Math.cos(roll) - y2 * Math.sin(roll);
    const y3 = x1 * Math.sin(roll) + y2 * Math.cos(roll);
    return [x3 * scale, y3 * scale, z2 * scale];
  });

  const palm = [0, 5, 9, 13, 17].map((i) => pts[i] as P3);
  const cx = palm.reduce((a, p) => a + p[0], 0) / palm.length;
  const cy = palm.reduce((a, p) => a + p[1], 0) / palm.length;
  const sigma = pose.rng ? (pose.jitter ?? 0) : 0;
  const noise = (): number => (sigma > 0 && pose.rng ? gaussian(pose.rng) * sigma : 0);
  const out = pts.map(([x, y, z]) => ({
    x: center.x + (x - cx + noise()) / aspect,
    y: center.y + (y - cy + noise()),
    z: (z + noise()) / aspect + (pose.zOffset ?? 0),
  }));
  return out as unknown as HandLandmarks;
}

/** Label a model following our derived convention reports for a physical hand. */
export function modelLabelFor(
  hand: HandId,
  inverted: boolean = DEFAULT_HANDEDNESS_INVERTED,
): ModelHandedness {
  const asSubject: ModelHandedness = hand === 'left' ? 'Left' : 'Right';
  if (!inverted) return asSubject;
  return asSubject === 'Left' ? 'Right' : 'Left';
}

const truth = new WeakMap<object, HandId>();

/** Ground-truth physical hand of a fixture detection/sample (by landmark identity). */
export function truthOf(d: { readonly landmarks: HandLandmarks }): HandId {
  const t = truth.get(d.landmarks);
  if (!t) throw new Error('not a fixture detection');
  return t;
}

export interface DetectionSpec extends HandPose {
  /** Report the wrong handedness label for this detection. */
  labelFlip?: boolean;
  /** Handedness score (default 0.95). */
  confidence?: number;
  /** Label convention of the simulated model (default: production default). */
  labelInverted?: boolean;
}

export function makeDetection(spec: DetectionSpec, timestampMs = 0): HandDetection {
  const landmarks = makeHandLandmarks(spec);
  truth.set(landmarks, spec.hand);
  const label = modelLabelFor(spec.hand, spec.labelInverted);
  return {
    timestampMs,
    landmarks,
    handedness: spec.labelFlip ? (label === 'Left' ? 'Right' : 'Left') : label,
    confidence: spec.confidence ?? 0.95,
    sourceWidth: spec.sourceWidth ?? 1280,
    sourceHeight: spec.sourceHeight ?? 720,
  };
}

// ---------------------------------------------------------------------------
// Sequences
// ---------------------------------------------------------------------------

/**
 * Resting positions for a player facing an unmirrored camera: the player's
 * right hand is on the image's left.
 */
export const REST: Record<HandId, { x: number; y: number }> = {
  right: { x: 0.3, y: 0.5 },
  left: { x: 0.7, y: 0.5 },
};

export interface SequenceOptions {
  frames: number;
  /** Inference rate (default 20 Hz). */
  hz?: number;
  startMs?: number;
  seed?: number;
  /** Jitter sigma in image heights (default 0.001). */
  jitter?: number;
  sourceWidth?: number;
  sourceHeight?: number;
  sourceId?: string;
  scale?: number;
}

export interface FrameContext {
  /** Frame index, 0-based. */
  i: number;
  /** 0 at the first frame .. 1 at the last. */
  u: number;
  timestampMs: number;
}

/** Hands to emit for one frame; `null`/omitted entries are not detected. */
export type FrameScript = (ctx: FrameContext) => readonly (DetectionSpec | null)[];

export function buildSequence(opts: SequenceOptions, script: FrameScript): DetectionFrame[] {
  const hz = opts.hz ?? 20;
  const start = opts.startMs ?? 1000;
  const rng = seededRng(opts.seed ?? 1);
  const out: DetectionFrame[] = [];
  for (let i = 0; i < opts.frames; i++) {
    const timestampMs = start + (i * 1000) / hz;
    const u = opts.frames > 1 ? i / (opts.frames - 1) : 0;
    const detections = script({ i, u, timestampMs })
      .filter((s): s is DetectionSpec => s !== null)
      .map((s) =>
        makeDetection(
          {
            scale: opts.scale ?? 0.07,
            jitter: opts.jitter ?? 0.001,
            rng,
            ...(opts.sourceWidth ? { sourceWidth: opts.sourceWidth } : {}),
            ...(opts.sourceHeight ? { sourceHeight: opts.sourceHeight } : {}),
            ...s,
          },
          timestampMs,
        ),
      );
    out.push({
      frameId: i + 1,
      sourceId: opts.sourceId ?? 'mock:fixture',
      timestampMs,
      inferenceMs: 12,
      detections,
    });
  }
  return out;
}

const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;

/** Hands held still at their rest positions. */
export function steadySequence(
  opts: SequenceOptions & { hands?: readonly HandId[] },
): DetectionFrame[] {
  const hands = opts.hands ?? ['left', 'right'];
  return buildSequence(opts, () => hands.map((hand) => ({ hand, center: REST[hand] })));
}

/** Both hands sweep around their own half of the frame without meeting. */
export function movingSequence(opts: SequenceOptions): DetectionFrame[] {
  return buildSequence(opts, ({ u }) => [
    {
      hand: 'right',
      center: { x: 0.28 + 0.1 * Math.sin(u * 4 * Math.PI), y: lerp(0.3, 0.7, u) },
      rotationDeg: 20 * Math.sin(u * 6),
      curl: 0.5 + 0.5 * Math.sin(u * 9),
    },
    {
      hand: 'left',
      center: { x: 0.72 + 0.08 * Math.cos(u * 5 * Math.PI), y: lerp(0.7, 0.35, u) },
      rotationDeg: -15 * Math.sin(u * 4),
    },
  ]);
}

export interface CrossingOptions extends SequenceOptions {
  /** Vertical offset between the two paths in image heights (0 = pass through each other). */
  yGap?: number;
  /** Labels reported wrongly: (frame, hand) => flip? */
  flip?: (ctx: FrameContext, hand: HandId) => boolean;
  /**
   * Simulates the detector losing the rear hand: this hand is not detected
   * while the palm centres are closer than `hideWithin` hand scales.
   */
  hide?: HandId;
  hideWithin?: number;
}

/** The hands swap sides: right goes image-left -> image-right, left the other way. */
export function crossingSequence(opts: CrossingOptions): DetectionFrame[] {
  const aspect = (opts.sourceWidth ?? 1280) / (opts.sourceHeight ?? 720);
  const scale = opts.scale ?? 0.07;
  const gap = opts.yGap ?? 0;
  return buildSequence(opts, (ctx) => {
    const rx = lerp(REST.right.x, REST.left.x, ctx.u);
    const lx = lerp(REST.left.x, REST.right.x, ctx.u);
    const separation = Math.hypot((rx - lx) * aspect, gap) / scale;
    const hidden = (hand: HandId): boolean =>
      opts.hide === hand && separation < (opts.hideWithin ?? 1.2);
    return (['right', 'left'] as const).map((hand) =>
      hidden(hand)
        ? null
        : {
            hand,
            center: {
              x: hand === 'right' ? rx : lx,
              y: 0.5 + (hand === 'right' ? -gap / 2 : gap / 2),
            },
            labelFlip: opts.flip?.(ctx, hand) ?? false,
          },
    );
  });
}

/** Steady hands; `hand` is undetected for frames with gapStart <= i < gapEnd. */
export function occlusionSequence(
  opts: SequenceOptions & {
    hand: HandId;
    gapStart: number;
    gapEnd: number;
    hands?: readonly HandId[];
  },
): DetectionFrame[] {
  const hands = opts.hands ?? ['left', 'right'];
  return buildSequence(opts, ({ i }) =>
    hands.map((hand) =>
      hand === opts.hand && i >= opts.gapStart && i < opts.gapEnd
        ? null
        : { hand, center: REST[hand] },
    ),
  );
}

/** Steady hands whose labels are reported wrongly whenever `flip` says so. */
export function labelFlickerSequence(
  opts: SequenceOptions & {
    flip: (ctx: FrameContext, hand: HandId) => boolean;
    hands?: readonly HandId[];
    centers?: Partial<Record<HandId, { x: number; y: number }>>;
  },
): DetectionFrame[] {
  const hands = opts.hands ?? ['left', 'right'];
  return buildSequence(opts, (ctx) =>
    hands.map((hand) => ({
      hand,
      center: opts.centers?.[hand] ?? REST[hand],
      labelFlip: opts.flip(ctx, hand),
    })),
  );
}

/** Steady hands; from frame `at` on, `hand` is suddenly at `to`. */
export function teleportSequence(
  opts: SequenceOptions & {
    hand: HandId;
    at: number;
    to: { x: number; y: number };
    hands?: readonly HandId[];
  },
): DetectionFrame[] {
  const hands = opts.hands ?? ['left', 'right'];
  return buildSequence(opts, ({ i }) =>
    hands.map((hand) => ({
      hand,
      center: hand === opts.hand && i >= opts.at ? opts.to : REST[hand],
    })),
  );
}
