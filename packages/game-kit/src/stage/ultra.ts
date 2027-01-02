/**
 * Ultra: the picture above the highest setting, for computers with a strong graphics chip. Every dot
 * of a large screen, smoother edges (each dot looked at four times) and finer shadows; nothing of the
 * game itself is different. Pure; fed the time of every picture.
 *
 *   picked    "Full detail" was chosen by hand: on from the start, and gone when the picture stays
 *             under 42 a second; what Full detail was before is then left
 *   measured  Automatic, on a computer that looks strong: tried when everything has run smoothly for
 *             a while, and gone for good as soon as pictures or body readings suffer
 *   never     a TV, a phone, the Android app, and every weaker computer
 *
 * A screen of 60 pictures a second hides how much a chip has left, so there is no number to trust:
 * the only true answer is to try it and to look again.
 */
import type { QualityTier } from './quality';

/** What the numbers on the screen call it. Games ask for the `QualityTier`, which stays 'high'. */
export type PictureTier = QualityTier | 'ultra';
export type UltraMode = 'picked' | 'measured' | 'never';

/** What it changes; the highest setting beside it for comparison. */
export const ULTRA = {
  /** Dots at most: a 1440p screen with the body tracker on the same chip, a 4K one without. */
  maxPixels: { tracking: 2560 * 1440, free: 3840 * 2160 },
  /** Times each dot is looked at, for the edges. */
  samples: 4,
  shadowMap: 2048,
} as const;
export const HIGH = {
  maxPixels: { tracking: 1600 * 900 },
  samples: 1,
  shadowMap: 1024,
} as const;

/** Chips that have shown they can, by the name the browser gives. Made for games or large screens. */
const STRONG =
  /\b(geforce (rtx|gtx 1[06]\d\d)|rtx \d{4}|radeon (rx [5-9]\d{3}|pro)|intel(\(r\))? arc|apple m\d)/i;
const NO_CHIP = /swiftshader|llvmpipe|software|basic render/i;

export interface Computer {
  readonly engine: 'webgpu' | 'webgl2';
  /** The graphics chip's name, '' when the browser does not say. */
  readonly chip: string;
  /** GB, as far as the browser tells (never more than 8). */
  readonly memory: number | null;
  readonly cores: number;
  /** A TV's browser, a phone or the Android app. */
  readonly small: boolean;
}

/** Whether Automatic may try it here at all. */
export function looksStrong(c: Computer): boolean {
  if (c.small || NO_CHIP.test(c.chip)) return false;
  if (STRONG.test(c.chip)) return true;
  // WebGPU alone says little (simple laptops have it too): with much memory and many cores it does.
  return c.engine === 'webgpu' && (c.memory ?? 0) >= 8 && c.cores >= 8;
}

export interface UltraConfig {
  /** Pictures, or ms, per look: whichever is over first. */
  readonly windowFrames: number;
  readonly windowMs: number;
  /** Measured: so many smooth looks in a row come before the try. */
  readonly tryAfter: number;
  readonly tryBelowMs: number;
  readonly giveUpAboveMs: number;
  /** Picked by hand: under 42 a second for so many looks in a row. */
  readonly pickedGiveUpAboveMs: number;
  readonly pickedLooks: number;
  /** Pictures left out after a change, while the chip gets its programs. */
  readonly settleFrames: number;
  /** Body readings may fall to this share of what they were before. */
  readonly keepReadings: number;
}
export const DEFAULT_ULTRA_CONFIG: UltraConfig = {
  windowFrames: 45,
  windowMs: 2000,
  tryAfter: 6,
  tryBelowMs: 17.5,
  giveUpAboveMs: 19.5,
  pickedGiveUpAboveMs: 24,
  pickedLooks: 3,
  settleFrames: 40,
  keepReadings: 0.9,
};

export class Ultra {
  private readonly cfg: UltraConfig;
  private state: 'watch' | 'on' | 'off';
  private sum = 0;
  private count = 0;
  private good = 0;
  private bad = 0;
  private settle: number;
  private readings: number | null = null;

  constructor(
    private readonly mode: UltraMode,
    config: Partial<UltraConfig> = {},
  ) {
    this.cfg = { ...DEFAULT_ULTRA_CONFIG, ...config };
    this.state = mode === 'picked' ? 'on' : mode === 'measured' ? 'watch' : 'off';
    this.settle = this.cfg.settleFrames;
  }
  get on(): boolean {
    return this.state === 'on';
  }
  /** It was too much for this computer. */
  get gaveUp(): boolean {
    return this.state === 'off' && this.mode !== 'never';
  }
  stop(): void {
    this.state = 'off';
  }
  /**
   * One picture took `ms`. `ready`: the highest setting and its extras run and have settled.
   * `readings`: body readings a second, null without a camera here. True: the answer changed.
   */
  push(ms: number, ready: boolean, readings: number | null): boolean {
    if (this.state === 'off' || !(ms > 0)) return false;
    if (this.state === 'watch' && !ready) {
      this.good = this.sum = this.count = 0;
      return false;
    }
    if (this.state === 'on' && this.settle > 0) {
      this.settle--;
      return false;
    }
    this.sum += Math.min(ms, 250);
    if (++this.count < this.cfg.windowFrames && this.sum < this.cfg.windowMs) return false;
    const mean = this.sum / this.count;
    this.sum = this.count = 0;
    if (this.state === 'watch') {
      this.good = mean <= this.cfg.tryBelowMs ? this.good + 1 : 0;
      if (this.good < this.cfg.tryAfter) return false;
      this.state = 'on';
      this.readings = readings;
      return true;
    }
    const picked = this.mode === 'picked';
    const fewer =
      this.readings !== null &&
      readings !== null &&
      readings < this.readings * this.cfg.keepReadings;
    const slow = mean > (picked ? this.cfg.pickedGiveUpAboveMs : this.cfg.giveUpAboveMs);
    this.bad = slow || fewer ? this.bad + 1 : 0;
    // Slow pictures end a try at once; one low count of readings can be chance, two are not.
    if (this.bad < (picked ? this.cfg.pickedLooks : slow ? 1 : 2)) return false;
    this.state = 'off';
    return true;
  }
}
