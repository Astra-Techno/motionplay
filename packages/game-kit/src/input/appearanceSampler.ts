/**
 * Lightweight, privacy-safe live torso appearance sampler for webcam / WebRTC video frames.
 *
 * Draws the current `<video>` frame onto a tiny offscreen canvas (long side <= 160 px, aspect
 * preserved) and runs `@mp/motion-core`'s pure `extractTorsoAppearance()` so `PlayerLock` can
 * distinguish similarly sized people by shirt colour during crossings and crowd recovery.
 *
 * Performance:
 * - 0 bodies: skipped completely.
 * - 1 body: sampled at most once per `soloIntervalMs` (default 500 ms) to keep the player's
 *   signature fresh against lighting changes at near-zero CPU cost.
 * - 2+ bodies: sampled on every frame so disambiguation is immediate.
 *
 * Privacy: pixels stay strictly in a single reused in-memory buffer for the duration of the call;
 * nothing is saved, logged, or sent over the network.
 */
import { extractTorsoAppearance, type BodyDetection, type PixelFrame } from '@mp/motion-core';

export interface AppearanceSamplerOptions {
  /** Maximum width or height of the downsampled offscreen canvas (default 160 px). */
  readonly maxSide?: number;
  /** Minimum interval (ms) between samples when only 1 body is visible (default 500 ms). */
  readonly soloIntervalMs?: number;
  /** Optional custom frame reader for deterministic unit tests. */
  readonly readFrame?: (video: HTMLVideoElement, maxSide: number) => PixelFrame | null;
}

function createCanvasReader(): (video: HTMLVideoElement, maxSide: number) => PixelFrame | null {
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;

  return (video, maxSide) => {
    if (typeof document === 'undefined' || video.readyState < 2) return null;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!(vw > 0 && vh > 0)) return null;
    const scale = Math.min(1, maxSide / Math.max(vw, vh));
    const w = Math.max(16, Math.round(vw * scale));
    const h = Math.max(16, Math.round(vh * scale));
    try {
      if (!canvas) {
        canvas = document.createElement('canvas');
        ctx = canvas.getContext('2d', { willReadFrequently: true });
      }
      if (!ctx) return null;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.drawImage(video, 0, 0, w, h);
      const image = ctx.getImageData(0, 0, w, h);
      return { data: image.data, width: w, height: h };
    } catch {
      return null;
    }
  };
}

export class TorsoAppearanceSampler {
  private readonly maxSide: number;
  private readonly soloIntervalMs: number;
  private readonly readFrame: (video: HTMLVideoElement, maxSide: number) => PixelFrame | null;
  private lastSampleAt = -Infinity;
  private disposed = false;

  constructor(options: AppearanceSamplerOptions = {}) {
    this.maxSide = options.maxSide ?? 160;
    this.soloIntervalMs = options.soloIntervalMs ?? 500;
    this.readFrame = options.readFrame ?? createCanvasReader();
  }

  /**
   * Attaches in-memory `appearance` signatures to detections when a live video element is
   * available and sampling is due. Always returns safely without throwing.
   */
  enrich(
    detections: readonly BodyDetection[],
    video: HTMLVideoElement | null,
    nowMs: number,
  ): readonly BodyDetection[] {
    if (this.disposed || !video || detections.length === 0) return detections;
    const crowded = detections.length >= 2;
    if (!crowded && nowMs - this.lastSampleAt < this.soloIntervalMs) return detections;
    const frame = this.readFrame(video, this.maxSide);
    if (!frame) return detections;
    this.lastSampleAt = nowMs;
    return detections.map((d) => {
      if (d.appearance) return d;
      const appearance = extractTorsoAppearance(frame, d);
      return appearance ? { ...d, appearance } : d;
    });
  }

  reset(): void {
    this.lastSampleAt = -Infinity;
  }

  dispose(): void {
    this.disposed = true;
    this.lastSampleAt = -Infinity;
  }
}
