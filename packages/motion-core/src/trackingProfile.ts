/**
 * Four ways to follow the player, and the rule that picks one by itself. The numbers were chosen
 * with made-up movements on a computer (`test/replay`), not on real cameras. Pure.
 */
import { defaultMotionConfig, type TrackingConfig } from './config';
import { defaultBodyConfig, type BodyConfig } from './body/config';

export const TRACKING_PROFILES = [
  'balanced',
  'low_latency',
  'high_accuracy',
  'low_device',
] as const;
export type TrackingProfile = (typeof TRACKING_PROFILES)[number];
export const isTrackingProfile = (v: unknown): v is TrackingProfile =>
  TRACKING_PROFILES.some((p) => p === v);

export interface ProfileOptions {
  /** For the model that reads the pictures, where this page runs it. */
  readonly tracking: TrackingConfig;
  readonly targetHz: number;
  /** For what this page makes of the readings. Goes under a game's own settings. */
  readonly body: Partial<BodyConfig>;
  /** A reading this much later than usual is left out, ms. */
  readonly staleMs: number;
}

const tracking = defaultMotionConfig.tracking;
const usual: ProfileOptions = {
  tracking,
  targetHz: tracking.inferenceHz.max,
  body: {
    signalSmoothing: defaultBodyConfig.signalSmoothing,
    smoothing: defaultBodyConfig.smoothing,
    earlyTriggers: defaultBodyConfig.earlyTriggers,
    drawAheadMs: defaultBodyConfig.drawAheadMs,
  },
  staleMs: 160,
};

const PROFILES: Readonly<Record<TrackingProfile, ProfileOptions>> = {
  balanced: usual,
  low_latency: {
    ...usual,
    tracking: { ...tracking, maxFrameAgeMs: 150 },
    body: {
      signalSmoothing: { minCutoffHz: 5, beta: 12, dCutoffHz: 2 },
      smoothing: { minCutoffHz: 2.5, beta: 5, dCutoffHz: 1.5 },
      earlyTriggers: true,
      drawAheadMs: 60,
    },
    staleMs: 110,
  },
  high_accuracy: {
    ...usual,
    tracking: {
      ...tracking,
      minDetectionConfidence: 0.5,
      minPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    },
    body: {
      signalSmoothing: { minCutoffHz: 2, beta: 6, dCutoffHz: 1.5 },
      smoothing: { minCutoffHz: 1.2, beta: 2.5, dCutoffHz: 1 },
      earlyTriggers: false,
      drawAheadMs: 0,
    },
    staleMs: 220,
  },
  low_device: {
    ...usual,
    tracking: {
      ...tracking,
      inferenceWidth: 480,
      inferenceHeight: 270,
      inferenceHz: { min: 10, max: 15 },
    },
    targetHz: 15,
    // Few readings: each one counts for more, and the drawn joints bridge the longer gaps.
    body: {
      signalSmoothing: { minCutoffHz: 4, beta: 12, dCutoffHz: 2 },
      smoothing: { minCutoffHz: 2, beta: 4, dCutoffHz: 1.5 },
      earlyTriggers: true,
      drawAheadMs: 60,
    },
    staleMs: 250,
  },
};

export const profileOptions = (profile: TrackingProfile): ProfileOptions => PROFILES[profile];

const SLOW_HZ = 11;
const SLOW_MODEL_MS = 70;
const QUICK_HZ = 13;
const QUICK_MODEL_MS = 45;
const DOWN_AFTER_MS = 6000;
const UP_AFTER_MS = 30_000;
/** Without readings for this long nothing is known: a pause, or a lost camera. */
const QUIET_MS = 1000;

/**
 * "Automatic": balanced, and the light one while this device's model is too slow. Few readings from
 * a quick model come from the camera (a dark room), and a lighter model would not help there.
 */
export class ProfilePicker {
  private since: number | null = null;
  private last = -Infinity;

  constructor(private current: 'balanced' | 'low_device' = 'balanced') {}

  get profile(): TrackingProfile {
    return this.current;
  }

  update(
    speed: { readonly readingsPerSecond: number; readonly modelMs: number },
    nowMs: number,
  ): TrackingProfile {
    const { readingsPerSecond: hz, modelMs } = speed;
    if (!(hz > 0) || nowMs - this.last > QUIET_MS) this.since = null;
    this.last = nowMs;
    if (!(hz > 0)) return this.current;
    const low = this.current === 'low_device';
    const change = low
      ? hz >= QUICK_HZ && modelMs > 0 && modelMs <= QUICK_MODEL_MS
      : hz < SLOW_HZ && modelMs >= SLOW_MODEL_MS;
    if (!change) {
      this.since = null;
      return this.current;
    }
    this.since ??= nowMs;
    if (nowMs - this.since >= (low ? UP_AFTER_MS : DOWN_AFTER_MS)) {
      this.current = low ? 'balanced' : 'low_device';
      this.since = null;
    }
    return this.current;
  }
}
