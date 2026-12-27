/**
 * Does this device have power left for live light (soft shadows, mirrors, corner shading)? Pure; fed
 * the mean time of a run of pictures. It never trusts a guess: once the picture runs smoothly at the
 * highest setting it tries the extras, and takes them away for good when pictures or body readings
 * suffer. Weak devices never get as far as the try.
 */
import type { QualityTier } from './quality';

export interface SpareConfig {
  /** Pictures per look. Shorter than the quality window, so the extras go before the setting drops. */
  readonly windowFrames: number;
  /** Smooth enough to try (60 a second is 16.7 ms). */
  readonly tryBelowMs: number;
  /** So many smooth looks in a row come before the try. */
  readonly tryAfter: number;
  /** Slower than this with the extras on: they go. */
  readonly giveUpAboveMs: number;
  /** Pictures left out after switching on, while the graphics chip gets its programs. */
  readonly settleFrames: number;
  /** Body readings may fall to this share of what they were before. */
  readonly keepReadings: number;
  /** Fewer body readings a second than this: the tracker needs all it can get, so no try. */
  readonly minReadings: number;
}

export const DEFAULT_SPARE_CONFIG: SpareConfig = {
  windowFrames: 45,
  tryBelowMs: 18,
  tryAfter: 3,
  giveUpAboveMs: 19.5,
  settleFrames: 40,
  keepReadings: 0.9,
  minReadings: 18,
};

export class SparePower {
  private readonly cfg: SpareConfig;
  private state: 'watch' | 'on' | 'off' = 'watch';
  private sum = 0;
  private count = 0;
  private good = 0;
  private slowBody = 0;
  private settle = 0;
  private readings: number | null = null;
  constructor(
    /** Full detail picked by hand: always on. */
    private readonly wanted = false,
    config: Partial<SpareConfig> = {},
  ) {
    this.cfg = { ...DEFAULT_SPARE_CONFIG, ...config };
    if (wanted) this.state = 'on';
  }
  get on(): boolean {
    return this.state === 'on';
  }
  /** The extras have just come on and the graphics chip is still getting its programs. */
  get settling(): boolean {
    return this.state === 'on' && this.settle > 0;
  }
  /** No extras any more, whatever happens (the body tracker needs the chip). */
  stop(): void {
    this.state = 'off';
  }
  /**
   * One picture took `ms`. `readings`: body readings a second, or null without a camera here.
   * Returns true when the answer changed.
   */
  push(ms: number, tier: QualityTier, readings: number | null): boolean {
    if (this.wanted || this.state === 'off' || !(ms > 0)) return false;
    if (tier !== 'high') {
      this.good = this.sum = this.count = 0;
      if (this.state !== 'on') return false;
      this.state = 'off';
      return true;
    }
    if (this.settle > 0) {
      this.settle--;
      return false;
    }
    this.sum += Math.min(ms, 100);
    if (++this.count < this.cfg.windowFrames) return false;
    const mean = this.sum / this.count;
    this.sum = this.count = 0;
    if (this.state === 'watch') {
      const tracked = readings === null || readings >= this.cfg.minReadings;
      this.good = mean <= this.cfg.tryBelowMs && tracked ? this.good + 1 : 0;
      if (this.good < this.cfg.tryAfter) return false;
      this.state = 'on';
      this.settle = this.cfg.settleFrames;
      this.readings = readings;
      return true;
    }
    // One low count can be chance, two in a row are not.
    const fewer =
      this.readings !== null &&
      readings !== null &&
      readings < this.readings * this.cfg.keepReadings;
    this.slowBody = fewer ? this.slowBody + 1 : 0;
    if (mean <= this.cfg.giveUpAboveMs && this.slowBody < 2) return false;
    this.state = 'off';
    return true;
  }
}
