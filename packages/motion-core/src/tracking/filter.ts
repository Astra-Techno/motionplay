/**
 * Per-hand aim smoothing: One Euro filter (see `../oneEuro`) with a dead zone,
 * plus an optional short look-ahead (see `../predict`). Pure; time comes from
 * sample timestamps (monotonic).
 *
 * Dead zone: the published position trails the One Euro output and only moves
 * once the two differ by at least `deadZonePx`, then follows at exactly that
 * distance (no pop). A still hand therefore never creeps.
 */
import type { AimSample, HandId, TimestampMs, Vec2 } from '../types';
import {
  defaultMotionConfig as defaultConfig,
  type AimConfig,
  type OneEuroConfig,
} from '../config';
import { OneEuroFilter2D } from '../oneEuro';
import { predictAhead } from '../predict';

export type AimFilterConfig = Pick<
  AimConfig,
  'oneEuro' | 'deadZonePx' | 'predictMs' | 'predictMaxPx' | 'predictMinSpeedPxPerS'
>;

export interface AimFilterOptions {
  /** Default `config.aim.oneEuro`. */
  readonly oneEuro?: Partial<OneEuroConfig>;
  /** Default `config.aim.deadZonePx`. */
  readonly deadZonePx?: number;
  /** Default `config.aim.predictMs`; 0 disables the `predicted` field. */
  readonly predictMs?: number;
}

export class AimFilter {
  private readonly cfg: AimFilterConfig;
  private readonly euro: OneEuroFilter2D;
  private out: Vec2 | null = null;
  private lastT: TimestampMs = 0;
  private generation: number | null = null;

  constructor(
    readonly handId: HandId,
    options: AimFilterOptions = {},
    aim: AimFilterConfig = defaultConfig.aim,
  ) {
    this.cfg = {
      ...aim,
      oneEuro: { ...aim.oneEuro, ...options.oneEuro },
      deadZonePx: options.deadZonePx ?? aim.deadZonePx,
      predictMs: options.predictMs ?? aim.predictMs,
    };
    this.euro = new OneEuroFilter2D(this.cfg.oneEuro);
  }

  /** Forget everything (tracking loss, pause, calibration). */
  reset(): void {
    this.out = null;
    this.generation = null;
    this.lastT = 0;
    this.euro.reset();
  }

  /** Last smoothed position, or null if none since reset. */
  last(): Vec2 | null {
    return this.out;
  }

  /**
   * Feeds one raw logical position. A new generation (or first sample) snaps
   * to the raw point. Non-increasing timestamps leave the output unchanged.
   */
  update(raw: Vec2, timestampMs: TimestampMs, generation: number): AimSample {
    if (this.out === null || this.generation !== generation) {
      this.euro.reset();
      this.euro.update(raw, timestampMs);
      this.out = { x: raw.x, y: raw.y };
      this.lastT = timestampMs;
      this.generation = generation;
      return this.sample(timestampMs);
    }
    if (!(timestampMs - this.lastT > 0)) return this.sample(Math.max(timestampMs, this.lastT));
    this.lastT = timestampMs;

    const f = this.euro.update(raw, timestampMs);
    const dx = f.x - this.out.x;
    const dy = f.y - this.out.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= this.cfg.deadZonePx) {
      const k = (dist - this.cfg.deadZonePx) / dist;
      this.out = { x: this.out.x + dx * k, y: this.out.y + dy * k };
    }
    return this.sample(timestampMs);
  }

  private sample(timestampMs: TimestampMs): AimSample {
    const o = this.out as Vec2;
    const base = { handId: this.handId, x: o.x, y: o.y, valid: true, timestampMs };
    if (!(this.cfg.predictMs > 0)) return base;
    return { ...base, predicted: predictAhead(o, this.euro.velocity(), this.cfg) };
  }
}
