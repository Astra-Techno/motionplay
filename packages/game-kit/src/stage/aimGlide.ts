/**
 * Render-side glide for a tracked point (pure, frame-rate independent).
 *
 * Hand tracking delivers ~10-30 samples per second while the screen draws 60+. Copying each
 * sample straight to the screen makes the orb step; a mouse cursor never does. Between samples
 * the glide (1) extrapolates along the recent velocity for a short, capped time, then
 * (2) eases the drawn position towards that moving target with a short time constant.
 * Results do not arrive evenly (inference time varies, parallel trackers finish in bursts), so
 * motion is timed by when each sample was captured, plus the average delay, not by its arrival.
 * A still hand stays still (velocity decays to zero), and a reappearing hand snaps.
 */

export interface GlideOptions {
  /** Time constant of the easing towards the target (ms). Smaller = snappier. */
  readonly tauMs: number;
  /** Longest time a sample is extrapolated forward (ms); after that the target holds. */
  readonly maxExtrapolateMs: number;
  /** Velocity smoothing between samples (0..1, share of the new estimate). */
  readonly velocityBlend: number;
  /** Speeds above this are clamped (logical px/s). */
  readonly maxSpeedPxPerS: number;
  /** A gap longer than this between samples resets velocity (ms). */
  readonly resetAfterMs: number;
  /** Smoothing of the capture-to-arrival delay (0..1, share of the new measurement). */
  readonly delayBlend: number;
}

export const DEFAULT_GLIDE: GlideOptions = {
  tauMs: 28,
  maxExtrapolateMs: 90,
  velocityBlend: 0.6,
  maxSpeedPxPerS: 5000,
  resetAfterMs: 250,
  delayBlend: 0.1,
};

export interface Point {
  readonly x: number;
  readonly y: number;
}

export class AimGlide {
  private pos: { x: number; y: number } | null = null;
  private sample: Point | null = null;
  /** When the sample was captured (its own clock), and when it counts as shown (render clock). */
  private capturedAt = 0;
  private sampleAt = 0;
  private arrivedAt = 0;
  /** Average of (arrival - capture); also absorbs any offset between the two clocks. */
  private delay = 0;
  private vx = 0;
  private vy = 0;

  constructor(private readonly opts: GlideOptions = DEFAULT_GLIDE) {}

  reset(): void {
    this.pos = null;
    this.sample = null;
    this.vx = 0;
    this.vy = 0;
  }

  /**
   * Advances one rendered frame. `sample` is the latest tracked point (or null when the hand is
   * gone). `capturedAtMs` is its capture time on any steady clock; a new value marks a new sample.
   * Without it, a changed position counts as a new sample captured at `nowMs`.
   */
  update(sample: Point | null, nowMs: number, dtMs: number, capturedAtMs?: number): Point | null {
    if (!sample || !Number.isFinite(sample.x) || !Number.isFinite(sample.y)) {
      this.reset();
      return null;
    }
    const prev = this.sample;
    if (!prev || this.pos === null) {
      this.sample = { x: sample.x, y: sample.y };
      this.capturedAt = capturedAtMs ?? nowMs;
      this.delay = nowMs - this.capturedAt;
      this.sampleAt = nowMs;
      this.arrivedAt = nowMs;
      this.pos = { x: sample.x, y: sample.y };
      this.vx = 0;
      this.vy = 0;
      return { ...this.pos };
    }
    const isNew =
      capturedAtMs === undefined
        ? sample.x !== prev.x || sample.y !== prev.y
        : capturedAtMs !== this.capturedAt;
    if (isNew) {
      const captured = capturedAtMs ?? nowMs;
      const gap = captured - this.capturedAt;
      const delay = nowMs - captured;
      if (gap > 0 && gap <= this.opts.resetAfterMs) {
        const k = this.opts.velocityBlend;
        const nvx = ((sample.x - prev.x) / gap) * 1000;
        const nvy = ((sample.y - prev.y) / gap) * 1000;
        this.vx = this.vx * (1 - k) + nvx * k;
        this.vy = this.vy * (1 - k) + nvy * k;
        const speed = Math.hypot(this.vx, this.vy);
        if (speed > this.opts.maxSpeedPxPerS) {
          const s = this.opts.maxSpeedPxPerS / speed;
          this.vx *= s;
          this.vy *= s;
        }
        this.delay += (delay - this.delay) * this.opts.delayBlend;
      } else {
        this.vx = 0;
        this.vy = 0;
        this.delay = delay;
      }
      this.sample = { x: sample.x, y: sample.y };
      this.capturedAt = captured;
      this.sampleAt = captured + this.delay;
      this.arrivedAt = nowMs;
    } else if (nowMs - this.arrivedAt > this.opts.resetAfterMs) {
      // No new sample for a while: the hand is held still (or tracking paused). Stop drifting.
      this.vx = 0;
      this.vy = 0;
    }
    // Slightly negative when a sample arrives earlier than average: the target stays on its path.
    const limit = this.opts.maxExtrapolateMs;
    const ahead = Math.min(Math.max(nowMs - this.sampleAt, -limit), limit) / 1000;
    const cur = this.sample ?? sample;
    const tx = cur.x + this.vx * ahead;
    const ty = cur.y + this.vy * ahead;
    const a = 1 - Math.exp(-Math.max(dtMs, 0) / this.opts.tauMs);
    this.pos.x += (tx - this.pos.x) * a;
    this.pos.y += (ty - this.pos.y) * a;
    return { ...this.pos };
  }
}
