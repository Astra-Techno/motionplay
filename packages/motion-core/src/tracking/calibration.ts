/**
 * Calibration maths (blueprint §7): stable target sampling, per-hand bounds,
 * optional affine fit, and the palm -> logical mapping.
 *
 * Coordinate conventions
 * - Samples taken from tracking are in UNMIRRORED normalized source coords.
 * - Mirroring (x -> 1 - x when `profile.mirror`) is applied exactly once:
 *   `buildHandCalibration` converts reach/target samples to post-mirror space
 *   so bounds and affine are stored post-mirror, and `mapPalmToLogical`
 *   mirrors the live palm once before using them. Nothing else mirrors.
 *
 * Pure TypeScript, no DOM.
 */
import '../zodConfig';
import { z } from 'zod';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../types';
import type { TimestampMs, Vec2 } from '../types';
import type {
  AffineCoefficients,
  CalibrationProfile,
  FrameSourceKind,
  HandBounds,
  HandCalibration,
  HandId,
  HandSample,
} from '../types';
import { defaultMotionConfig as defaultConfig, type CalibrationConfig } from '../config';
import { palmCenter } from './handFeatures';
import { defaultMirrorForSource } from './identity';

// ---------------------------------------------------------------------------
// Local defaults (candidates to promote into config.ts)
// ---------------------------------------------------------------------------

/** A profile is stale if the source aspect ratio differs by more than this fraction. */
export const ASPECT_TOLERANCE = 0.02;
/** Minimum samples inside the window for a median to count. */
export const MIN_SAMPLES_PER_TARGET = 3;

// ---------------------------------------------------------------------------
// Sampling
// ---------------------------------------------------------------------------

export type SamplerStatus =
  | { readonly state: 'collecting'; readonly progress: number }
  | { readonly state: 'rejected'; readonly reason: 'low_confidence' | 'unstable' | 'generation' }
  | { readonly state: 'done'; readonly median: Vec2 };

export type SamplerConfig = Pick<
  CalibrationConfig,
  'sampleWindowMs' | 'minConfidence' | 'maxJitter'
>;

interface Pt {
  readonly t: TimestampMs;
  readonly x: number;
  readonly y: number;
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
}

/**
 * Collects palm-centre samples for ONE hand and ONE target. Feed every sample
 * of that hand; it returns the per-axis median once `sampleWindowMs` of stable
 * samples has accumulated. Low confidence or movement beyond `maxJitter`
 * (normalized, measured against the window's running median) restarts the
 * window; so does a generation change (new hand). Samples for another hand
 * are ignored. Once done, further samples are ignored until `reset()`.
 */
export class TargetSampler {
  private pts: Pt[] = [];
  private generation: number | null = null;
  private result: Vec2 | null = null;

  constructor(
    readonly handId: HandId,
    private readonly cfg: SamplerConfig = defaultConfig.calibration,
  ) {}

  reset(): void {
    this.pts = [];
    this.generation = null;
    this.result = null;
  }

  add(sample: HandSample): SamplerStatus {
    if (this.result) return { state: 'done', median: this.result };
    if (sample.id !== this.handId) return this.collecting();

    const restarted = this.generation !== null && sample.generation !== this.generation;
    if (restarted) this.pts = [];
    this.generation = sample.generation;

    if (!(sample.confidence >= this.cfg.minConfidence)) {
      this.pts = [];
      return { state: 'rejected', reason: 'low_confidence' };
    }

    const p = palmCenter(sample.landmarks);
    if (this.pts.length > 0) {
      const mx = median(this.pts.map((q) => q.x));
      const my = median(this.pts.map((q) => q.y));
      if (Math.hypot(p.x - mx, p.y - my) > this.cfg.maxJitter) {
        this.pts = [];
        this.push(sample);
        return { state: 'rejected', reason: 'unstable' };
      }
    }
    this.push(sample);

    const first = this.pts[0] as Pt;
    const last = this.pts[this.pts.length - 1] as Pt;
    if (last.t - first.t >= this.cfg.sampleWindowMs && this.pts.length >= MIN_SAMPLES_PER_TARGET) {
      this.result = {
        x: median(this.pts.map((q) => q.x)),
        y: median(this.pts.map((q) => q.y)),
      };
      return { state: 'done', median: this.result };
    }
    return restarted ? { state: 'rejected', reason: 'generation' } : this.collecting();
  }

  private push(sample: HandSample): void {
    const p = palmCenter(sample.landmarks);
    this.pts.push({ t: sample.timestampMs, x: p.x, y: p.y });
  }

  private collecting(): SamplerStatus {
    const first = this.pts[0];
    const last = this.pts[this.pts.length - 1];
    const span = first && last ? last.t - first.t : 0;
    return { state: 'collecting', progress: Math.min(1, span / this.cfg.sampleWindowMs) };
  }
}

// ---------------------------------------------------------------------------
// Building a hand calibration
// ---------------------------------------------------------------------------

/** Per-target medians, UNMIRRORED normalized source coordinates. */
export interface CalibrationSamples {
  readonly reach: {
    readonly left: Vec2;
    readonly right: Vec2;
    readonly up: Vec2;
    readonly down: Vec2;
    readonly neutral: Vec2;
  };
  /** Optional; all five needed for the affine fit. */
  readonly targets?: {
    readonly center: Vec2;
    readonly tl: Vec2;
    readonly tr: Vec2;
    readonly bl: Vec2;
    readonly br: Vec2;
  };
}

export type CalibrationFailure = 'range_too_small' | 'invalid_samples';

export type BuildResult =
  | {
      readonly ok: true;
      readonly calibration: HandCalibration;
      /** RMS affine residual in logical px, if a fit was attempted. */
      readonly affineResidualPx?: number;
      /** True if an affine was fitted but dropped (residual too high / degenerate). */
      readonly affineDropped?: boolean;
    }
  | { readonly ok: false; readonly reason: CalibrationFailure };

export interface BuildOptions {
  readonly mirror: boolean;
  readonly config?: Pick<
    CalibrationConfig,
    'minRangeX' | 'minRangeY' | 'affineMaxResidualPx' | 'targets'
  >;
}

function finite(v: Vec2): boolean {
  return Number.isFinite(v.x) && Number.isFinite(v.y);
}

function applyMirror(v: Vec2, mirror: boolean): Vec2 {
  return mirror ? { x: 1 - v.x, y: v.y } : v;
}

/** Targets in config order: centre, tl, tr, br, bl; samples are keyed tl,tr,bl,br. */
function pairTargets(
  t: NonNullable<CalibrationSamples['targets']>,
  logical: readonly Vec2[],
): { palm: Vec2; target: Vec2 }[] | null {
  const palms = [t.center, t.tl, t.tr, t.br, t.bl];
  if (logical.length !== palms.length) return null;
  return palms.map((palm, i) => ({ palm, target: logical[i] as Vec2 }));
}

/** Solves the 3x3 system A x = b by Cramer's rule; null if singular. */
function solve3(A: number[][], b: number[]): [number, number, number] | null {
  const m = (r: number, c: number): number => (A[r] as number[])[c] as number;
  const det3 = (
    a: number,
    bb: number,
    c: number,
    d: number,
    e: number,
    f: number,
    g: number,
    h: number,
    i: number,
  ): number => a * (e * i - f * h) - bb * (d * i - f * g) + c * (d * h - e * g);
  const D = det3(m(0, 0), m(0, 1), m(0, 2), m(1, 0), m(1, 1), m(1, 2), m(2, 0), m(2, 1), m(2, 2));
  if (!Number.isFinite(D) || Math.abs(D) < 1e-12) return null;
  const col = (k: number): number => {
    const M = A.map((row, r) => row.map((v, c) => (c === k ? (b[r] as number) : v)));
    const g = (r: number, c: number): number => (M[r] as number[])[c] as number;
    return (
      det3(g(0, 0), g(0, 1), g(0, 2), g(1, 0), g(1, 1), g(1, 2), g(2, 0), g(2, 1), g(2, 2)) / D
    );
  };
  return [col(0), col(1), col(2)];
}

/**
 * Least-squares affine fit palm -> target. Returns coefficients and the RMS
 * (Euclidean) residual in the target's units, or null if degenerate.
 */
export function fitAffine(
  pairs: readonly { palm: Vec2; target: Vec2 }[],
): { coefficients: AffineCoefficients; rmsResidual: number } | null {
  if (pairs.length < 3) return null;
  let sxx = 0,
    sxy = 0,
    sx = 0,
    syy = 0,
    sy = 0;
  const n = pairs.length;
  let bx0 = 0,
    bx1 = 0,
    bx2 = 0,
    by0 = 0,
    by1 = 0,
    by2 = 0;
  for (const { palm, target } of pairs) {
    sxx += palm.x * palm.x;
    sxy += palm.x * palm.y;
    sx += palm.x;
    syy += palm.y * palm.y;
    sy += palm.y;
    bx0 += palm.x * target.x;
    bx1 += palm.y * target.x;
    bx2 += target.x;
    by0 += palm.x * target.y;
    by1 += palm.y * target.y;
    by2 += target.y;
  }
  const A = [
    [sxx, sxy, sx],
    [sxy, syy, sy],
    [sx, sy, n],
  ];
  const X = solve3(A, [bx0, bx1, bx2]);
  const Y = solve3(A, [by0, by1, by2]);
  if (!X || !Y) return null;
  const coefficients: AffineCoefficients = [X[0], X[1], X[2], Y[0], Y[1], Y[2]];
  let sq = 0;
  for (const { palm, target } of pairs) {
    const p = applyAffine(coefficients, palm);
    sq += (p.x - target.x) ** 2 + (p.y - target.y) ** 2;
  }
  return { coefficients, rmsResidual: Math.sqrt(sq / n) };
}

export function applyAffine(c: AffineCoefficients, p: Vec2): Vec2 {
  return { x: c[0] * p.x + c[1] * p.y + c[2], y: c[3] * p.x + c[4] * p.y + c[5] };
}

/**
 * Builds one hand's calibration from raw (unmirrored) sample medians.
 * Bounds come from the four reach medians; the neutral sample is validated
 * but does not affect bounds. The affine fit is used only if its RMS residual
 * is under `affineMaxResidualPx`, otherwise min/max mapping is kept.
 */
export function buildHandCalibration(
  samples: CalibrationSamples,
  options: BuildOptions,
): BuildResult {
  const cfg = options.config ?? defaultConfig.calibration;
  const { reach, targets } = samples;
  const all = [reach.left, reach.right, reach.up, reach.down, reach.neutral];
  if (targets) all.push(targets.center, targets.tl, targets.tr, targets.bl, targets.br);
  if (!all.every(finite)) return { ok: false, reason: 'invalid_samples' };

  const m = (v: Vec2): Vec2 => applyMirror(v, options.mirror);
  const xs = [m(reach.left).x, m(reach.right).x];
  const ys = [m(reach.up).y, m(reach.down).y];
  const bounds: HandBounds = {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
  if (bounds.maxX - bounds.minX < cfg.minRangeX || bounds.maxY - bounds.minY < cfg.minRangeY) {
    return { ok: false, reason: 'range_too_small' };
  }

  if (!targets) return { ok: true, calibration: { bounds } };
  const pairs = pairTargets(
    {
      center: m(targets.center),
      tl: m(targets.tl),
      tr: m(targets.tr),
      bl: m(targets.bl),
      br: m(targets.br),
    },
    cfg.targets,
  );
  const fit = pairs ? fitAffine(pairs) : null;
  if (!fit) return { ok: true, calibration: { bounds }, affineDropped: true };
  if (fit.rmsResidual > cfg.affineMaxResidualPx) {
    return {
      ok: true,
      calibration: { bounds },
      affineResidualPx: fit.rmsResidual,
      affineDropped: true,
    };
  }
  return {
    ok: true,
    calibration: { bounds, affine: fit.coefficients },
    affineResidualPx: fit.rmsResidual,
  };
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export function createCalibrationProfile(input: {
  readonly sourceId: string;
  readonly sourceAspect: number;
  readonly mirror: boolean;
  readonly hands: Readonly<Record<HandId, HandCalibration | null>>;
}): CalibrationProfile {
  return {
    version: 1,
    sourceId: input.sourceId,
    sourceAspect: input.sourceAspect,
    mirror: input.mirror,
    hands: { left: input.hands.left, right: input.hands.right },
  };
}

/** A source narrower than tall (phone held upright) uses the portrait default reach. */
export const PORTRAIT_ASPECT_MAX = 0.95;

export function isPortraitAspect(aspect: number): boolean {
  return aspect > 0 && aspect < PORTRAIT_ASPECT_MAX;
}

/** Default per-hand reach for a source aspect ratio (orientation-aware). */
export function defaultBoundsFor(
  aspect: number,
  cfg: CalibrationConfig = defaultConfig.calibration,
): Readonly<Record<HandId, HandBounds>> {
  return isPortraitAspect(aspect) ? cfg.defaultBoundsPortrait : cfg.defaultBounds;
}

/**
 * The profile used when a source has no (matching) saved calibration:
 * the orientation-aware default bounds for both hands, min/max mapped, with the
 * default mirror for the source kind. Calibration is optional; this profile is
 * never persisted.
 */
export function createDefaultCalibrationProfile(
  sourceId: string,
  sourceAspect: number,
  kind: FrameSourceKind,
  cfg: CalibrationConfig = defaultConfig.calibration,
): CalibrationProfile {
  const bounds = defaultBoundsFor(sourceAspect, cfg);
  return createCalibrationProfile({
    sourceId,
    sourceAspect,
    mirror: defaultMirrorForSource(kind),
    hands: { left: { bounds: bounds.left }, right: { bounds: bounds.right } },
  });
}

/** False (recalibrate) if the camera source changed or the aspect moved > 2%. */
export function profileMatchesSource(
  profile: CalibrationProfile,
  sourceId: string,
  aspect: number,
): boolean {
  if (profile.sourceId !== sourceId) return false;
  if (!(aspect > 0) || !(profile.sourceAspect > 0)) return false;
  return Math.abs(aspect - profile.sourceAspect) / profile.sourceAspect <= ASPECT_TOLERANCE;
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/**
 * Maps an UNMIRRORED normalized palm centre to logical coordinates.
 * Mirror is applied here, once. Null if the hand is uncalibrated or the input
 * is not finite. `sensitivity` scales displacement from the arena centre.
 */
export function mapPalmToLogical(
  profile: CalibrationProfile,
  handId: HandId,
  palm: Vec2,
  sensitivity: number = defaultConfig.aim.sensitivity,
): Vec2 | null {
  const cal = profile.hands[handId];
  if (!cal || !Number.isFinite(palm.x) || !Number.isFinite(palm.y)) return null;
  const p = applyMirror(palm, profile.mirror);
  let x: number;
  let y: number;
  if (cal.affine) {
    ({ x, y } = applyAffine(cal.affine, p));
  } else {
    const { minX, maxX, minY, maxY } = cal.bounds;
    x = ((p.x - minX) / (maxX - minX)) * LOGICAL_WIDTH;
    y = ((p.y - minY) / (maxY - minY)) * LOGICAL_HEIGHT;
  }
  const cx = LOGICAL_WIDTH / 2;
  const cy = LOGICAL_HEIGHT / 2;
  x = cx + (x - cx) * sensitivity;
  y = cy + (y - cy) * sensitivity;
  return { x: clamp(x, 0, LOGICAL_WIDTH), y: clamp(y, 0, LOGICAL_HEIGHT) };
}

/**
 * Inverse of the min/max mapping: the UNMIRRORED normalized palm position that
 * maps to the logical point. Used by the mock input, which scripts logical
 * positions but must feed calibration helpers raw palm coordinates.
 */
export function unmapLogicalToPalm(
  profile: CalibrationProfile,
  handId: HandId,
  logical: Vec2,
): Vec2 | null {
  const cal = profile.hands[handId];
  if (!cal) return null;
  const { minX, maxX, minY, maxY } = cal.bounds;
  const x = minX + (logical.x / LOGICAL_WIDTH) * (maxX - minX);
  const y = minY + (logical.y / LOGICAL_HEIGHT) * (maxY - minY);
  return { x: profile.mirror ? 1 - x : x, y };
}

// ---------------------------------------------------------------------------
// Persistence schema (storage wiring is T4.2)
// ---------------------------------------------------------------------------

const num = z.number().finite();
const handCalibrationSchema = z.object({
  bounds: z.object({ minX: num, maxX: num, minY: num, maxY: num }),
  affine: z.tuple([num, num, num, num, num, num]).optional(),
});

export const calibrationProfileSchema = z.object({
  version: z.literal(1),
  sourceId: z.string(),
  sourceAspect: num.positive(),
  mirror: z.boolean(),
  hands: z.object({
    left: handCalibrationSchema.nullable(),
    right: handCalibrationSchema.nullable(),
  }),
});

/** Validates untrusted persisted data; null if invalid or degenerate bounds. */
export function parseCalibrationProfile(raw: unknown): CalibrationProfile | null {
  const r = calibrationProfileSchema.safeParse(raw);
  if (!r.success) return null;
  for (const h of [r.data.hands.left, r.data.hands.right]) {
    if (h && (h.bounds.maxX <= h.bounds.minX || h.bounds.maxY <= h.bounds.minY)) return null;
  }
  return r.data as CalibrationProfile;
}
