/**
 * Pure auto-quality controller. Feed it frame durations (injected, never read
 * from a clock) and the tracker rate; it picks a tier. Steps down quickly when
 * the average frame time over a window is over budget, steps up slowly and
 * only after several consecutive good windows (hysteresis). A step up that is
 * followed by a step down within `regressWindows` doubles the evidence needed
 * for the next step up, so it does not flap. While a round runs, a tier that was
 * already too much is not tried again at all: the picture would keep changing.
 *
 * `lite` is the TV tier: no post-processing pass at all, no glow layer and at
 * most 1280x720 rendered pixels, for the weak graphics chips in smart TVs.
 * A locked controller (a graphics setting picked by hand) never changes tier.
 */
export type QualityTier = 'high' | 'medium' | 'low' | 'lite';
export const QUALITY_TIERS: readonly QualityTier[] = ['high', 'medium', 'low', 'lite'];

export interface QualitySettings {
  /** Multiplier on the base hardware scaling level (>= 1 renders fewer pixels). */
  readonly scaling: number;
  readonly bloom: boolean;
  readonly shadows: boolean;
  readonly fxaa: boolean;
  /** Glow layer (a second render of the glowing meshes plus a blur). */
  readonly glow: boolean;
  /** Post-processing pipeline. Off renders straight to the screen, with no half-float target. */
  readonly post: boolean;
  /** Upper bound on rendered pixels (width x height), whatever the screen; null for none. */
  readonly maxPixels: number | null;
}

/** 1280 x 720: what the TV tier renders at most, scaled up by the TV. */
export const LITE_MAX_PIXELS = 1280 * 720;

export const TIER_SETTINGS: Readonly<Record<QualityTier, QualitySettings>> = {
  high: {
    scaling: 1,
    bloom: true,
    shadows: true,
    fxaa: true,
    glow: true,
    post: true,
    maxPixels: null,
  },
  medium: {
    scaling: 1.25,
    bloom: true,
    shadows: false,
    fxaa: true,
    glow: true,
    post: true,
    maxPixels: null,
  },
  low: {
    scaling: 1.5,
    bloom: false,
    shadows: false,
    fxaa: false,
    glow: true,
    post: true,
    maxPixels: null,
  },
  lite: {
    scaling: 1.5,
    bloom: false,
    shadows: false,
    fxaa: false,
    glow: false,
    post: false,
    maxPixels: LITE_MAX_PIXELS,
  },
};

/** Low and lite: games leave out optional extras (spray, light shafts, far props). */
export function isLowDetail(tier: QualityTier): boolean {
  return tier === 'low' || tier === 'lite';
}

/** Hardware scaling never goes above this (1.75 looked visibly blurry on a 1080p TV). */
export const MAX_SCALING = 1.5;

/**
 * Hardware scaling level for a tier: the tier's multiplier on `base`, and at
 * least enough to keep the rendered size (canvas CSS size / level) under
 * `maxPixels`. `base` is the level for native pixels (1 / devicePixelRatio).
 */
export function scalingLevelFor(
  s: QualitySettings,
  base: number,
  cssWidth: number,
  cssHeight: number,
): number {
  const level = base * Math.min(s.scaling, MAX_SCALING);
  if (s.maxPixels === null || cssWidth <= 0 || cssHeight <= 0) return level;
  return Math.max(level, Math.sqrt((cssWidth * cssHeight) / s.maxPixels));
}

export interface QualityConfig {
  /** Frames per evaluation window. */
  readonly windowFrames: number;
  /** Average frame time above this steps down (24 ms is about 42 fps). */
  readonly downFrameMs: number;
  /** Average frame time below this counts as a good window (20 ms = 50 fps; a steady 60 fps is 16.7 ms). */
  readonly upFrameMs: number;
  /** Consecutive good windows needed to step up. */
  readonly upWindows: number;
  /**
   * Tracker rate below this (but above 0) counts as pressure, but only while frames are also
   * not clearly healthy (average above `upFrameMs`): a slow tracker in a worker is not a render problem.
   */
  readonly minTrackingHz: number;
  /** A single frame is clamped to this so tab stalls do not dominate a window. */
  readonly maxFrameMs: number;
  /** A step down within this many windows of a step up doubles upWindows (max x4). */
  readonly regressWindows: number;
  /** Frame time to ignore after start (shader compilation, first frames), in ms of rendered time. */
  readonly warmupMs: number;
  readonly initial: QualityTier;
  /** Picked by hand: keep `initial` whatever the frame rate. */
  readonly locked: boolean;
}

export const DEFAULT_QUALITY_CONFIG: QualityConfig = {
  windowFrames: 60,
  downFrameMs: 24,
  upFrameMs: 20,
  upWindows: 3,
  minTrackingHz: 25,
  maxFrameMs: 100,
  regressWindows: 4,
  warmupMs: 3000,
  initial: 'high',
  locked: false,
};

export interface QualityChange {
  readonly from: QualityTier;
  readonly to: QualityTier;
  /** Human-readable cause, e.g. "frames avg 31.2 ms > 24 ms". */
  readonly reason: string;
  /** Number of tier changes so far (this one included). */
  readonly count: number;
}

export interface QualityController {
  /** Report one rendered frame's duration. Returns true if the tier changed. */
  pushFrame(frameMs: number): boolean;
  /** Latest tracker rate, or null when there is no tracking, it is stalled or unknown (mock, no camera). */
  setTrackingHz(hz: number | null): void;
  /** Straight to the lightest tier and stay there: the tracker needs the graphics chip more. */
  settle(): boolean;
  /** While true (asset / physics loading) frames are ignored and do not count toward warm-up. */
  setLoading(loading: boolean): void;
  /** A round runs: no step up to a tier that was too much before. */
  setInRound(on: boolean): void;
  /** True once the warm-up period has elapsed and the controller is deciding. */
  isWarm(): boolean;
  /** True when the tier was picked by hand and never changes. */
  isLocked(): boolean;
  /** The most recent tier change and why (null if never changed). */
  getLastChange(): QualityChange | null;
  getTier(): QualityTier;
  getSettings(): QualitySettings;
  /** Average frame time of the last completed window (0 before the first). */
  getLastAverageMs(): number;
}

export function createQualityController(overrides: Partial<QualityConfig> = {}): QualityController {
  const cfg = { ...DEFAULT_QUALITY_CONFIG, ...overrides };
  let tier = cfg.initial;
  let sum = 0;
  let count = 0;
  let trackingHz: number | null = null;
  let goodWindows = 0;
  let upMultiplier = 1;
  let windowsSinceUp = Infinity;
  let lastAvg = 0;
  let loading = false;
  let warmedMs = 0;
  let lastChange: QualityChange | null = null;
  let changes = 0;
  let settled = false;
  let inRound = false;
  /** Tiers that were too much for this device so far. */
  const tooMuch = new Set<QualityTier>();

  const idx = (): number => QUALITY_TIERS.indexOf(tier);

  function evaluate(): boolean {
    const avg = sum / count;
    sum = 0;
    count = 0;
    lastAvg = avg;
    windowsSinceUp++;
    if (cfg.locked || settled) return false;
    const trackingSlow =
      trackingHz !== null &&
      trackingHz > 0 &&
      trackingHz < cfg.minTrackingHz &&
      avg > cfg.upFrameMs;
    const i = idx();
    const f = (n: number): string => n.toFixed(1);
    if (avg > cfg.downFrameMs || trackingSlow) {
      goodWindows = 0;
      if (i < QUALITY_TIERS.length - 1) {
        if (windowsSinceUp <= cfg.regressWindows) upMultiplier = Math.min(upMultiplier * 2, 4);
        const from = tier;
        tooMuch.add(from);
        tier = QUALITY_TIERS[i + 1] as QualityTier;
        lastChange = {
          from,
          to: tier,
          count: ++changes,
          reason:
            avg > cfg.downFrameMs
              ? `frames avg ${f(avg)} ms > ${cfg.downFrameMs} ms`
              : `tracker ${f(trackingHz ?? 0)} Hz < ${cfg.minTrackingHz} Hz with frames avg ${f(avg)} ms`,
        };
        return true;
      }
      return false;
    }
    if (avg < cfg.upFrameMs) {
      goodWindows++;
      if (inRound && i > 0 && tooMuch.has(QUALITY_TIERS[i - 1]!)) return false;
      if (goodWindows >= cfg.upWindows * upMultiplier && i > 0) {
        goodWindows = 0;
        windowsSinceUp = 0;
        const from = tier;
        tier = QUALITY_TIERS[i - 1] as QualityTier;
        lastChange = {
          from,
          to: tier,
          count: ++changes,
          reason: `frames avg ${f(avg)} ms < ${cfg.upFrameMs} ms for ${cfg.upWindows * upMultiplier} windows`,
        };
        return true;
      }
    } else {
      goodWindows = 0; // in the dead band: neither down nor up
    }
    return false;
  }

  return {
    pushFrame(frameMs: number): boolean {
      if (!Number.isFinite(frameMs) || frameMs <= 0) return false;
      if (loading) return false;
      if (warmedMs < cfg.warmupMs) {
        warmedMs += Math.min(frameMs, cfg.maxFrameMs);
        return false;
      }
      sum += Math.min(frameMs, cfg.maxFrameMs);
      count++;
      return count >= cfg.windowFrames ? evaluate() : false;
    },
    setTrackingHz(hz: number | null): void {
      trackingHz = hz;
    },
    settle(): boolean {
      settled = true;
      if (cfg.locked || tier === 'lite') return false;
      const from = tier;
      tier = 'lite';
      lastChange = { from, to: tier, count: ++changes, reason: 'the body tracker needs the chip' };
      return true;
    },
    setLoading(value: boolean): void {
      loading = value;
      if (value) {
        sum = 0;
        count = 0;
      }
    },
    setInRound(on: boolean): void {
      inRound = on;
    },
    isWarm: () => warmedMs >= cfg.warmupMs,
    isLocked: () => cfg.locked,
    getLastChange: () => lastChange,
    getTier: () => tier,
    getSettings: () => TIER_SETTINGS[tier],
    getLastAverageMs: () => lastAvg,
  };
}
