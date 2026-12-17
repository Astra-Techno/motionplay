/**
 * "Fit to my reach": a quick two-pose calibration (hands high and wide, then
 * low and wide) that sets per-hand bounds from the ranges the palms actually
 * covered. Pure TypeScript, time comes from the observations.
 *
 * It reuses `buildHandCalibration` (mirroring applied once, minimum-range
 * validation), feeding it the observed extremes trimmed by a comfort margin so
 * a relaxed reach, not a full stretch, hits the screen edges.
 */
import type { HandBounds, HandId, TimestampMs, Vec2 } from '../types';
import { HAND_IDS } from '../types';
import { defaultMotionConfig as defaultConfig, type CalibrationConfig } from '../config';
import { buildHandCalibration } from '../tracking/calibration';

export type ReachPhase = 'get_ready_high' | 'high' | 'get_ready_low' | 'low' | 'done' | 'failed';

/** UNMIRRORED normalized palm centres seen in one frame (absent hand: undefined). */
export interface ReachObservation {
  readonly timestampMs: TimestampMs;
  readonly left?: Vec2 | null;
  readonly right?: Vec2 | null;
}

/** `hands_not_seen`: both hands were not visible long enough; `range_too_small`: seen, but barely moved. */
export type ReachFailure = 'hands_not_seen' | 'range_too_small';

export interface ReachResult {
  /** Fitted bounds (post-mirror); null for a hand that was not seen enough or had too small a range. */
  readonly hands: Readonly<Record<HandId, HandBounds | null>>;
}

export interface ReachView {
  readonly phase: ReachPhase;
  /** 0..1 of the current pose's hold time (both hands visible); 0 during get-ready. */
  readonly progress: number;
  /** Whole seconds left in a get-ready lead-in (3, 2, 1); 0 outside get-ready. */
  readonly countdown: number;
  /** Both hands visible in the latest observation. */
  readonly bothSeen: boolean;
  /** Which hands were visible in the latest observation. */
  readonly seen: Readonly<Record<HandId, boolean>>;
  readonly result: ReachResult | null;
  readonly reason: ReachFailure | null;
}

export interface ReachCalibratorOptions {
  readonly mirror: boolean;
  readonly config?: Pick<
    CalibrationConfig,
    | 'reachMargin'
    | 'reachPhaseMs'
    | 'reachLeadInMs'
    | 'reachCaptureMaxMs'
    | 'minRangeX'
    | 'minRangeY'
    | 'affineMaxResidualPx'
    | 'targets'
  >;
}

/** Samples a hand needs across both poses to be fitted. */
export const MIN_REACH_SAMPLES = 6;
/** Gaps longer than this between observations do not count as "both hands visible" time. */
const MAX_DT_MS = 200;
/** How far past the body centre a hand reaches, as a share of its outer distance. */
const CROSS_OVER = 0.5;
/** Share of samples trimmed at each end (robust to a stray landmark). */
const TRIM = 0.05;

function percentile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return NaN;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))));
  return sorted[idx] as number;
}

interface HandAcc {
  xs: number[];
  highYs: number[];
  lowYs: number[];
}

export class ReachCalibrator {
  private readonly cfg: NonNullable<ReachCalibratorOptions['config']>;
  private readonly mirror: boolean;
  private phase: ReachPhase = 'get_ready_high';
  private heldMs = 0;
  /** Timestamp at which the current phase began (set by the first observation in it). */
  private phaseStartT: number | null = null;
  private lastT: number | null = null;
  private seen: Record<HandId, boolean> = { left: false, right: false };
  private acc: Record<HandId, HandAcc> = ReachCalibrator.emptyAcc();
  private result: ReachResult | null = null;
  private reason: ReachFailure | null = null;

  constructor(options: ReachCalibratorOptions) {
    this.cfg = options.config ?? defaultConfig.calibration;
    this.mirror = options.mirror;
  }

  private static emptyAcc(): Record<HandId, HandAcc> {
    return {
      left: { xs: [], highYs: [], lowYs: [] },
      right: { xs: [], highYs: [], lowYs: [] },
    };
  }

  restart(): void {
    this.phase = 'get_ready_high';
    this.heldMs = 0;
    this.phaseStartT = null;
    this.lastT = null;
    this.seen = { left: false, right: false };
    this.acc = ReachCalibrator.emptyAcc();
    this.result = null;
    this.reason = null;
  }

  private leadInLeft(t: number): number {
    const start = this.phaseStartT ?? t;
    return Math.max(0, this.cfg.reachLeadInMs - (t - start));
  }

  getView(): ReachView {
    const getReady = this.phase === 'get_ready_high' || this.phase === 'get_ready_low';
    const left = getReady ? this.leadInLeft(this.lastT ?? 0) : 0;
    return {
      phase: this.phase,
      progress: getReady ? 0 : Math.min(1, this.heldMs / this.cfg.reachPhaseMs),
      countdown: getReady ? Math.max(1, Math.ceil(left / 1000)) : 0,
      bothSeen: this.seen.left && this.seen.right,
      seen: { ...this.seen },
      result: this.result,
      reason: this.reason,
    };
  }

  private enter(phase: ReachPhase, t: number): void {
    this.phase = phase;
    this.phaseStartT = t;
    this.heldMs = 0;
  }

  /**
   * Feed one observation (an empty one is fine and keeps the clock running). Samples during a
   * get-ready lead-in are ignored; during a pose, time and samples only count while BOTH hands
   * are visible.
   */
  process(obs: ReachObservation): void {
    if (this.phase === 'done' || this.phase === 'failed') return;
    const t = obs.timestampMs;
    const dt = this.lastT === null ? 0 : Math.min(MAX_DT_MS, Math.max(0, t - this.lastT));
    this.lastT = t;
    this.phaseStartT ??= t;
    const pts: Partial<Record<HandId, Vec2>> = {};
    for (const id of HAND_IDS) {
      const p = obs[id];
      const ok = !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
      this.seen[id] = ok;
      if (ok && p) pts[id] = p;
    }
    if (this.phase === 'get_ready_high' || this.phase === 'get_ready_low') {
      if (this.leadInLeft(t) <= 0) this.enter(this.phase === 'get_ready_high' ? 'high' : 'low', t);
      return;
    }
    const both = !!pts.left && !!pts.right;
    if (both) {
      for (const id of HAND_IDS) {
        const p = pts[id] as Vec2;
        const a = this.acc[id];
        a.xs.push(p.x);
        (this.phase === 'high' ? a.highYs : a.lowYs).push(p.y);
      }
      this.heldMs += dt;
    }
    if (this.heldMs >= this.cfg.reachPhaseMs) {
      if (this.phase === 'high') this.enter('get_ready_low', t);
      else this.finish();
      return;
    }
    if (t - (this.phaseStartT ?? t) >= this.cfg.reachCaptureMaxMs) {
      this.phase = 'failed';
      this.reason = 'hands_not_seen';
    }
  }

  /** Trimmed observed extremes of one hand in MIRRORED space, or null if it was seen too little. */
  private observe(id: HandId): { xMin: number; xMax: number; yMin: number; yMax: number } | null {
    const a = this.acc[id];
    if (a.xs.length < MIN_REACH_SAMPLES || a.highYs.length < 2 || a.lowYs.length < 2) return null;
    const xs = a.xs.map((x) => this.mir(x)).sort((p, q) => p - q);
    const top = [...a.highYs].sort((p, q) => p - q);
    const bottom = [...a.lowYs].sort((p, q) => p - q);
    return {
      xMin: percentile(xs, TRIM),
      xMax: percentile(xs, 1 - TRIM),
      yMin: percentile(top, TRIM),
      yMax: percentile(bottom, 1 - TRIM),
    };
  }

  private mir(x: number): number {
    return this.mirror ? 1 - x : x;
  }

  /**
   * Each hand is only seen stretched towards ITS OWN side ("wide"), so its inner end is the
   * body centre plus a cross-over (about half the outer distance) on the other side.
   */
  private fit(): Record<HandId, HandBounds | null> {
    const obs = { left: this.observe('left'), right: this.observe('right') };
    const lo = obs.left?.xMin;
    const ro = obs.right?.xMax;
    const centre = lo !== undefined && ro !== undefined ? (lo + ro) / 2 : 0.5;
    const out: Record<HandId, HandBounds | null> = { left: null, right: null };
    for (const id of HAND_IDS) {
      const o = obs[id];
      if (!o) continue;
      const my = (o.yMax - o.yMin) * this.cfg.reachMargin;
      const yMin = o.yMin + my;
      const yMax = o.yMax - my;
      let xMin: number;
      let xMax: number;
      if (id === 'left') {
        const outer = o.xMin + (o.xMax - o.xMin) * this.cfg.reachMargin * 0.5;
        xMin = outer;
        xMax = Math.max(o.xMax, centre + (centre - outer) * CROSS_OVER);
      } else {
        const outer = o.xMax - (o.xMax - o.xMin) * this.cfg.reachMargin * 0.5;
        xMax = outer;
        xMin = Math.min(o.xMin, centre - (outer - centre) * CROSS_OVER);
      }
      // Reuse the shared build (mirror applied once, minimum-range validation).
      const built = buildHandCalibration(
        {
          reach: {
            left: { x: this.mir(xMin), y: 0.5 },
            right: { x: this.mir(xMax), y: 0.5 },
            up: { x: 0.5, y: yMin },
            down: { x: 0.5, y: yMax },
            neutral: { x: 0.5, y: (yMin + yMax) / 2 },
          },
        },
        { mirror: this.mirror, config: this.cfg },
      );
      out[id] = built.ok ? built.calibration.bounds : null;
    }
    return out;
  }

  private finish(): void {
    const hands = this.fit();
    if (!hands.left && !hands.right) {
      this.phase = 'failed';
      this.reason = 'range_too_small';
      return;
    }
    this.result = { hands };
    this.phase = 'done';
  }
}
