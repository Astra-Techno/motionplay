/**
 * The numbers of the tracking test view, in the order a picture travels: camera, model, network,
 * page, screen. Pure. What this device cannot measure is null, never a guess; the one estimate is
 * called an estimate.
 */
import type { CameraHealth } from './cameraHealth';
import type { DiagnosticsView } from './diagnostics';

export interface TrackingNumbers {
  /** Pictures a second from the camera; null when nobody reports it. */
  readonly cameraFps: number | null;
  readonly modelMs: number | null;
  readonly readingsPerSecond: number;
  readonly drawnFps: number;
  /** Wi-Fi round trip to a phone; null when there is none, or it cannot be measured. */
  readonly networkMs: number | null;
  /** 0..100: how sure the model is of the shoulders, hips and wrists. */
  readonly confidence: number | null;
  /** How old the newest reading is right now: since its picture was taken. */
  readonly readingAgeMs: number | null;
  /** Camera to picture on the screen, without the screen's own delay. An estimate. */
  readonly endToEndMs: number | null;
}

export function trackingNumbers(input: {
  readonly diag: DiagnosticsView;
  /** 0..1 */
  readonly confidence: number | null;
  readonly health: CameraHealth | null;
  /** The newest reading's capture time, on the clock of nowMs; null before the first. */
  readonly captureMs: number | null;
  /** Median time from the camera to this page, ms; null when the clocks can't be compared. */
  readonly arrivalMs: number | null;
  readonly nowMs: number;
}): TrackingNumbers {
  const { diag, health, captureMs, arrivalMs, nowMs } = input;
  const frame = diag.fps > 0 ? 1000 / diag.fps : null;
  return {
    cameraFps: health?.cameraFps ?? (diag.cameraHz > 0 ? diag.cameraHz : null),
    modelMs: diag.inferenceMs > 0 ? diag.inferenceMs : null,
    readingsPerSecond: diag.processedHz,
    drawnFps: diag.fps,
    networkMs: health?.roundTripMs ?? null,
    confidence: input.confidence === null ? null : Math.round(100 * input.confidence),
    readingAgeMs:
      captureMs === null || arrivalMs === null ? null : Math.max(0, Math.round(nowMs - captureMs)),
    // Waits half a frame on average to be drawn, and one more to be shown.
    endToEndMs: arrivalMs === null || frame === null ? null : Math.round(arrivalMs + 1.5 * frame),
  };
}

const say = (v: number | null, unit: string): string =>
  v === null ? 'not measured' : `${v}${unit}`;

/** Label and value, one line each. */
export function describeNumbers(n: TrackingNumbers): readonly (readonly [string, string])[] {
  return [
    ['Camera', say(n.cameraFps, ' pictures/s')],
    ['Body model', say(n.modelMs, ' ms')],
    ['Tracking', `${n.readingsPerSecond} readings/s`],
    ['Drawing', `${n.drawnFps} fps`],
    ['Wi-Fi round trip', say(n.networkMs, ' ms')],
    ['Confidence', say(n.confidence, ' %')],
    ['Newest reading', n.readingAgeMs === null ? 'not measured' : `${n.readingAgeMs} ms old`],
    [
      'Camera to screen (estimate)',
      n.endToEndMs === null ? 'not measured' : `about ${n.endToEndMs} ms`,
    ],
  ];
}
