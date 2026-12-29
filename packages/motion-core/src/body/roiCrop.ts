/**
 * Dynamic Region-of-Interest (ROI) cropping for locked single-player tracking.
 *
 * Cropping tightly (with movement margin) around the locked player does two things at once:
 * 1. Bystanders outside the player's zone literally vanish from the model's input — crowd-proof.
 * 2. MediaPipe receives higher effective pixel density on the player and can run faster (`numPoses: 1`).
 *
 * When the player is temporarily lost, the crop expands smoothly back to the full frame so they
 * can never get trapped outside the crop. Pure; time comes from the caller.
 */
import type { TimestampMs } from '../types';
import { BODY, type BodyDetection } from './types';

/** Normalized crop rectangle in full-frame [0..1] coordinates. */
export interface RoiRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export const FULL_ROI: RoiRect = Object.freeze({ x: 0, y: 0, w: 1, h: 1 });

export interface RoiConfig {
  /** Minimum crop width/height as a share of the full frame (never zoom in too tightly). */
  readonly minWidth: number;
  readonly minHeight: number;
  /** Margin around the player's torso, in torso lengths. */
  readonly marginX: number;
  readonly marginTop: number;
  readonly marginBottom: number;
  /** Smoothing factor for crop movement (0..1 per update). */
  readonly followAlpha: number;
  /** Wait this long without seeing the player before widening back toward the full frame. */
  readonly expandAfterMs: number;
  /** Reach FULL_ROI after being lost this long. */
  readonly fullAfterMs: number;
}

export const defaultRoiConfig: RoiConfig = Object.freeze({
  minWidth: 0.35,
  minHeight: 0.55,
  marginX: 1.65, // leaves room for fast sidesteps and wide punches
  marginTop: 1.4, // leaves room for jumps and raised hands
  marginBottom: 2.3, // keeps knees and ankles inside for kicks and squats
  followAlpha: 0.25,
  expandAfterMs: 250,
  fullAfterMs: 900,
});

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export function isFullRoi(roi: RoiRect | null | undefined): boolean {
  if (!roi) return true;
  return roi.x <= 0.005 && roi.y <= 0.005 && roi.w >= 0.99 && roi.h >= 0.99;
}

/** Computes a safe ROI around a single detected player in full-frame [0..1] space. */
export function computePlayerRoi(
  detection: BodyDetection,
  cfg: Partial<RoiConfig> = {},
): RoiRect | null {
  const c = { ...defaultRoiConfig, ...cfg };
  const ls = detection.landmarks[BODY.leftShoulder];
  const rs = detection.landmarks[BODY.rightShoulder];
  const lh = detection.landmarks[BODY.leftHip];
  const rh = detection.landmarks[BODY.rightHip];
  if (!ls || !rs || Math.min(ls.visibility, rs.visibility) < 0.4) return null;

  const sx = (ls.x + rs.x) / 2;
  const sy = (ls.y + rs.y) / 2;
  const hasHips = lh && rh && Math.min(lh.visibility, rh.visibility) >= 0.4;
  const hx = hasHips ? (lh.x + rh.x) / 2 : sx;
  const hy = hasHips ? (lh.y + rh.y) / 2 : sy + Math.abs(ls.x - rs.x) * 1.4;
  const aspect =
    detection.sourceHeight > 0 && detection.sourceWidth > 0
      ? detection.sourceWidth / detection.sourceHeight
      : 16 / 9;
  const torsoH = Math.hypot((sx - hx) * aspect, sy - hy);
  if (!(torsoH > 0.03)) return null;
  const torsoW = torsoH / aspect;

  const cx = (sx + hx) / 2;
  const left = cx - c.marginX * torsoW;
  const right = cx + c.marginX * torsoW;
  const top = sy - c.marginTop * torsoH;
  const bottom = hy + c.marginBottom * torsoH;

  const w = Math.min(1, Math.max(c.minWidth, right - left));
  const h = Math.min(1, Math.max(c.minHeight, bottom - top));
  const x = Math.min(1 - w, Math.max(0, cx - w / 2));
  const y = Math.min(1 - h, Math.max(0, (top + bottom) / 2 - h / 2));
  return { x, y, w, h };
}

/** Maps a detection produced on a cropped ROI frame back into full-frame [0..1] coordinates. */
export function unmapDetectionFromRoi(detection: BodyDetection, roi: RoiRect): BodyDetection {
  if (isFullRoi(roi)) return detection;
  const landmarks = detection.landmarks.map((p) => ({
    x: clamp01(roi.x + p.x * roi.w),
    y: clamp01(roi.y + p.y * roi.h),
    z: p.z * roi.w,
    visibility: p.visibility,
  }));
  return {
    ...detection,
    landmarks,
  };
}

/** Stateful ROI controller that tracks a locked player and widens back out when lost. */
export class RoiTracker {
  private readonly cfg: RoiConfig;
  private roi: RoiRect = FULL_ROI;
  private lastSeenAt = -Infinity;
  private active = false;

  constructor(cfg: Partial<RoiConfig> = {}) {
    this.cfg = { ...defaultRoiConfig, ...cfg };
  }

  /** Enable ROI cropping (typically when the round locks onto the player). */
  setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.roi = FULL_ROI;
      this.lastSeenAt = -Infinity;
    }
  }

  reset(): void {
    this.roi = FULL_ROI;
    this.lastSeenAt = -Infinity;
    this.active = false;
  }

  /** Feed the locked player's detection (or null if missing in this frame). */
  update(detection: BodyDetection | null, nowMs: TimestampMs): RoiRect {
    if (!this.active) return FULL_ROI;
    const target = detection ? computePlayerRoi(detection, this.cfg) : null;
    if (target) {
      if (isFullRoi(this.roi) || this.lastSeenAt === -Infinity) {
        this.roi = target;
      } else {
        const k = this.cfg.followAlpha;
        const x = this.roi.x + (target.x - this.roi.x) * k;
        const y = this.roi.y + (target.y - this.roi.y) * k;
        const w = this.roi.w + (target.w - this.roi.w) * k;
        const h = this.roi.h + (target.h - this.roi.h) * k;
        this.roi = {
          x: Math.min(1 - w, Math.max(0, x)),
          y: Math.min(1 - h, Math.max(0, y)),
          w: Math.min(1, w),
          h: Math.min(1, h),
        };
      }
      this.lastSeenAt = nowMs;
      return this.roi;
    }
    return this.getRoi(nowMs);
  }

  /** Current ROI, smoothly widened toward FULL_ROI if the player has been missing. */
  getRoi(nowMs: TimestampMs): RoiRect {
    if (!this.active || this.lastSeenAt === -Infinity) return FULL_ROI;
    const gone = nowMs - this.lastSeenAt;
    if (gone <= this.cfg.expandAfterMs) return this.roi;
    const span = Math.max(1, this.cfg.fullAfterMs - this.cfg.expandAfterMs);
    const t = Math.min(1, (gone - this.cfg.expandAfterMs) / span);
    if (t >= 1) return FULL_ROI;
    return {
      x: this.roi.x * (1 - t),
      y: this.roi.y * (1 - t),
      w: this.roi.w + (1 - this.roi.w) * t,
      h: this.roi.h + (1 - this.roi.h) * t,
    };
  }
}
