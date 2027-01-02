/**
 * One Euro filter (Casiez, Roussel & Vogel, "1 euro filter", CHI 2012).
 *
 * An adaptive low-pass filter: the cutoff frequency rises with the (filtered)
 * speed of the signal, so jitter is crushed while the hand is slow or still and
 * lag stays small while it moves fast. Pure; time comes from the caller
 * (monotonic milliseconds), so it handles irregular camera frame spacing.
 */
import type { TimestampMs, Vec2 } from './types';
import type { OneEuroConfig } from './config';

/** Smoothing factor of an exponential filter with the given cutoff at step dt (seconds). */
function alphaFor(cutoffHz: number, dtSeconds: number): number {
  const tau = 1 / (2 * Math.PI * cutoffHz);
  return 1 / (1 + tau / dtSeconds);
}

/** Scalar One Euro filter. */
export class OneEuroFilter {
  private x: number | null = null;
  private dx = 0;
  private lastRaw = 0;
  private lastT: TimestampMs = 0;

  constructor(private readonly params: OneEuroConfig) {}

  reset(): void {
    this.x = null;
    this.dx = 0;
  }

  /** Last filtered value, or null before the first sample. */
  value(): number | null {
    return this.x;
  }

  /** Filtered derivative in units per second (0 before the second sample). */
  velocity(): number {
    return this.dx;
  }

  /**
   * Filters one sample. The first sample (after reset) is returned unchanged.
   * A non-increasing timestamp returns the current value without updating.
   * `trust` (0..1): an unsure value is calmed more while it hardly moves; fast moves stay as fast.
   */
  update(value: number, timestampMs: TimestampMs, trust = 1): number {
    if (this.x === null) {
      this.x = value;
      this.dx = 0;
      this.lastRaw = value;
      this.lastT = timestampMs;
      return value;
    }
    const dt = (timestampMs - this.lastT) / 1000;
    if (!(dt > 0)) return this.x;
    const { minCutoffHz, beta, dCutoffHz } = this.params;
    const rawDx = (value - this.lastRaw) / dt;
    this.dx += (rawDx - this.dx) * alphaFor(dCutoffHz, dt);
    const cutoff = minCutoffHz * trust + beta * Math.abs(this.dx);
    this.x += (value - this.x) * alphaFor(cutoff, dt);
    this.lastRaw = value;
    this.lastT = timestampMs;
    return this.x;
  }
}

/** Independent One Euro filters on x and y. */
export class OneEuroFilter2D {
  private readonly fx: OneEuroFilter;
  private readonly fy: OneEuroFilter;

  constructor(params: OneEuroConfig) {
    this.fx = new OneEuroFilter(params);
    this.fy = new OneEuroFilter(params);
  }

  reset(): void {
    this.fx.reset();
    this.fy.reset();
  }

  value(): Vec2 | null {
    const x = this.fx.value();
    const y = this.fy.value();
    return x === null || y === null ? null : { x, y };
  }

  /** Filtered velocity in units per second. */
  velocity(): Vec2 {
    return { x: this.fx.velocity(), y: this.fy.velocity() };
  }

  update(raw: Vec2, timestampMs: TimestampMs, trust = 1): Vec2 {
    return {
      x: this.fx.update(raw.x, timestampMs, trust),
      y: this.fy.update(raw.y, timestampMs, trust),
    };
  }
}
