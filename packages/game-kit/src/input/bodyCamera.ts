/** Body tracking on a real camera (webcam or the paired phone). Video stays on this device. */
import {
  TrackingInitError,
  createBodyTracking,
  defaultMirrorForSource,
  type BodyFrame,
  type BodyState,
  type BodyTracking,
  type DelegateMode,
} from '@mp/motion-core';
import { createFrameProvider, ownsProvider } from './createFrameProvider';
import { EMPTY_HAND, type HandsSnapshot, type TrackingStatsView } from './handInput';
import {
  PHONE_FIRST_FRAME_MS,
  WebcamTrackingError,
  defaultTrackers,
  mapCameraCode,
  waitForLive,
} from './webcamTracking';

const TICK_MS = 100;

export interface BodyCamera {
  /** Rejects with WebcamTrackingError. */
  start(): Promise<void>;
  /** Idempotent; stops tracking and releases a camera this created. */
  stop(): void;
  subscribe(listener: (frame: BodyFrame) => void): () => void;
  getState(): BodyState;
  recentre(): void;
  getVideoElement(): HTMLVideoElement | null;
  /** Camera and tracker numbers in the shape the diagnostics panel reads. */
  getStatsSnapshot(): HandsSnapshot;
}

export function createBodyCamera(
  source: 'webcam' | 'phone',
  options: { delegate?: DelegateMode; trackers?: number } = {},
): BodyCamera {
  // Throws NoPhoneConnectionError for 'phone' without a live pairing (callers handle it).
  const provider = createFrameProvider(source);
  const owned = ownsProvider(source);
  const mirror = defaultMirrorForSource(provider.kind);
  const tracking: BodyTracking = createBodyTracking(provider, {
    motion: { mirror },
    backendOptions: {
      delegateMode: options.delegate ?? 'auto',
      // In the app one body takes ~31 ms on the owner's laptop: 17 results/s alone, 29 with two.
      parallelism: options.trackers ?? defaultTrackers(navigator.hardwareConcurrency),
    },
  });
  let timer: ReturnType<typeof setInterval> | null = null;
  let stopped = false;
  const isStopped = (): boolean => stopped;

  function release(): void {
    if (timer) clearInterval(timer);
    timer = null;
    tracking.stop();
    // A phone provider belongs to the pairing connection; only stop what we created.
    if (owned) provider.stop();
  }

  function stats(): TrackingStatsView {
    const { scheduler: s, fallbackReason } = tracking.getStats();
    if (!s) return { trackingHz: 0, inferenceMs: 0, backend: null };
    const p = provider as { pollingFallback?: boolean; delivery?: 'track' | 'rvfc' | 'polling' };
    return {
      trackingHz: s.trackingHz,
      inferenceMs: s.inferenceAvgMs,
      backend: s.backend,
      diag: {
        scheduler: s,
        fallbackReason,
        pollingFallback: p.pollingFallback ?? false,
        delivery: p.delivery,
        mapping: {
          orientation: s.sourceHeight > s.sourceWidth ? 'portrait' : 'landscape',
          aspect: s.sourceHeight > 0 ? s.sourceWidth / s.sourceHeight : 0,
          sourceKind: provider.kind,
          mirror,
          reach: false,
        },
      },
    };
  }

  return {
    async start(): Promise<void> {
      try {
        try {
          await provider.start();
        } catch (err) {
          const status = provider.getStatus();
          throw status.state === 'error' && status.error
            ? new WebcamTrackingError(mapCameraCode(status.error.code), status.error.message, {
                cause: err,
              })
            : new WebcamTrackingError('unknown', 'The camera could not be started.', {
                cause: err,
              });
        }
        if (!owned) await waitForLive(provider, PHONE_FIRST_FRAME_MS);
        if (isStopped()) return;
        try {
          await tracking.start();
        } catch (err) {
          const asset =
            err instanceof TrackingInitError &&
            (err.code === 'model_load_failed' || err.code === 'wasm_load_failed');
          throw new WebcamTrackingError(
            asset ? 'model_load_failed' : 'tracking_failed',
            'Body tracking could not be started.',
            { cause: err },
          );
        }
        if (!isStopped()) timer = setInterval(() => tracking.tick(performance.now()), TICK_MS);
      } catch (err) {
        if (isStopped()) return; // the page left while starting
        stopped = true;
        release();
        throw err;
      }
    },
    stop(): void {
      if (stopped) return;
      stopped = true;
      release();
    },
    subscribe: (listener) => tracking.subscribe(listener),
    getState: () => tracking.getState(),
    recentre: () => tracking.recentre(),
    getVideoElement: () => provider.getPreviewElement(),
    getStatsSnapshot: () => ({ left: EMPTY_HAND, right: EMPTY_HAND, stats: stats() }),
  };
}
