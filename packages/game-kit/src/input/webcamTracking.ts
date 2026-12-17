/**
 * Webcam hand tracking for the browser: camera -> motion-core landmarker
 * (Web Worker) -> identity -> default calibration -> One Euro aim + prediction
 * and gesture FSM. Video and landmarks stay on this device.
 */
import {
  TrackingInitError,
  createDefaultCalibrationProfile,
  createHandTracking,
  isPortraitAspect,
  profileMatchesSource,
  defaultMirrorForSource,
  type CalibrationProfile,
  type DelegateMode,
  type FrameProvider,
  type FrameProviderErrorCode,
  type HandTracking,
  type ReachResult,
  type TrackingFrame,
} from '@mp/motion-core';
import { applyReach, clearReach, loadReach, reachProfileFrom, saveReach } from './reachProfile';
import {
  EMPTY_HAND,
  createHandInput,
  type HandInput,
  type HandsSnapshot,
  type TrackingStatsView,
} from './handInput';
import { createFrameProvider, ownsProvider } from './createFrameProvider';

export type WebcamTrackingErrorCode =
  | 'permission_denied'
  | 'no_camera'
  | 'insecure_context'
  | 'connection_failed'
  | 'model_load_failed'
  | 'tracking_failed'
  | 'unknown';

/** Typed start failure. `code` is stable for UI messages. */
export class WebcamTrackingError extends Error {
  readonly code: WebcamTrackingErrorCode;
  constructor(code: WebcamTrackingErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'WebcamTrackingError';
    this.code = code;
  }
}

/** Same pipeline whatever the source. */
export const createWebcamTracking = (): WebcamTracking => createCameraTracking('webcam');

export type WebcamTrackingState = 'idle' | 'starting' | 'running' | 'error' | 'stopped';

export interface WebcamTracking {
  start(): Promise<void>;
  /** Idempotent; stops inference and releases the camera. */
  stop(): void;
  getState(): WebcamTrackingState;
  getSnapshot(): HandsSnapshot;
  subscribe(listener: (snapshot: HandsSnapshot) => void): () => void;
  /** Raw tracking frames (for "Fit to my reach"). */
  onFrame(listener: (frame: TrackingFrame) => void): () => void;
  /** The (hidden) video element, so the page can keep it attached and rendered. */
  getVideoElement(): HTMLVideoElement | null;
  /** Mirror used by the mapping (applied once, in calibration). */
  getMirror(): boolean;
  /** Saves the fitted hands for this source and applies them now. */
  applyReach(result: ReachResult): void;
  /** Forgets the saved reach and restores the orientation-aware defaults. */
  resetReach(): void;
  hasReach(): boolean;
}

const TICK_MS = 50;
/** A paired phone provider is already starting; wait this long for its first frame. */
export const PHONE_FIRST_FRAME_MS = 10_000;

/** Resolves when the provider reports 'live' (or after the timeout; callers then use defaults). */
export function waitForLive(provider: FrameProvider, timeoutMs: number): Promise<void> {
  if (provider.getStatus().state === 'live') return Promise.resolve();
  return new Promise<void>((resolve) => {
    const off = provider.subscribeStatus((st) => {
      if (st.state === 'live') done();
    });
    const timer = setTimeout(done, timeoutMs);
    function done(): void {
      clearTimeout(timer);
      off();
      resolve();
    }
  });
}

export function mapCameraCode(code: FrameProviderErrorCode): WebcamTrackingErrorCode {
  switch (code) {
    case 'permission_denied':
    case 'no_camera':
    case 'insecure_context':
      return code;
    case 'connection_failed':
      return 'connection_failed';
    default:
      return 'unknown';
  }
}

/** Two trackers side by side where there are cores to spare; small devices keep one. */
export function defaultTrackers(cores: number | undefined): number {
  return (cores ?? 1) >= 8 ? 2 : 1;
}

/** Parses `?trackers=1..4`; anything else means automatic. */
export function parseTrackers(value: unknown): number | undefined {
  return typeof value === 'string' && /^[1-4]$/.test(value) ? Number(value) : undefined;
}

/** Camera tracking for a real video source ('webcam' or the paired 'phone'). */
export function createCameraTracking(
  source: 'webcam' | 'phone' = 'webcam',
  options: { delegate?: DelegateMode; trackers?: number } = {},
): WebcamTracking {
  // Throws NoPhoneConnectionError for 'phone' without a live pairing (callers handle it).
  const provider = createFrameProvider(source);
  const owned = ownsProvider(source);
  const listeners = new Set<(s: HandsSnapshot) => void>();
  const frameListeners = new Set<(f: TrackingFrame) => void>();
  let aspect = 16 / 9;
  let profile: CalibrationProfile | null = null;
  let reach: CalibrationProfile | null = null;
  let state: WebcamTrackingState = 'idle';
  let tracking: HandTracking | null = null;
  let input: HandInput | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let snapshot: HandsSnapshot = {
    left: EMPTY_HAND,
    right: EMPTY_HAND,
    stats: { trackingHz: 0, inferenceMs: 0 },
  };

  const now = (): number => performance.now();
  // A function so TypeScript does not narrow `state` across awaits.
  const isStopped = (): boolean => state === 'stopped';

  function stats(): TrackingStatsView {
    const s = tracking?.getStats().scheduler;
    return {
      trackingHz: s?.trackingHz ?? 0,
      inferenceMs: s?.inferenceAvgMs ?? 0,
      backend: s?.backend ?? null,
      ...(s && tracking
        ? {
            diag: {
              scheduler: s,
              fallbackReason: tracking.getStats().fallbackReason,
              pollingFallback: (provider as { pollingFallback?: boolean }).pollingFallback ?? false,
              delivery: (provider as { delivery?: 'track' | 'rvfc' | 'polling' }).delivery,
              mapping: {
                orientation: isPortraitAspect(aspect)
                  ? ('portrait' as const)
                  : ('landscape' as const),
                aspect,
                sourceKind: provider.kind,
                mirror: profile?.mirror ?? defaultMirrorForSource(provider.kind),
                reach: reach !== null,
              },
            },
          }
        : {}),
    };
  }

  /** Default bounds for this source's orientation, with any saved reach on top. */
  function buildProfile(): CalibrationProfile {
    reach = loadReach(provider.sourceId, aspect);
    return applyReach(
      createDefaultCalibrationProfile(provider.sourceId, aspect, provider.kind),
      reach,
    );
  }

  /** The video aspect can change mid-stream (phone rotated, camera switched): remap. */
  function checkAspect(): void {
    const video = provider.getPreviewElement();
    if (!video || !(video.videoHeight > 0) || !input || !profile) return;
    const a = video.videoWidth / video.videoHeight;
    if (profileMatchesSource(profile, provider.sourceId, a)) return;
    aspect = a;
    profile = buildProfile();
    input.setProfile(profile);
  }

  function publish(): void {
    if (!input) return;
    snapshot = input.getSnapshot(stats());
    for (const l of [...listeners]) l(snapshot);
  }

  function releaseAll(): void {
    if (timer) clearInterval(timer);
    timer = null;
    tracking?.stop();
    tracking = null;
    // A phone provider belongs to the pairing connection; only stop what we created.
    if (owned) provider.stop();
  }

  return {
    async start(): Promise<void> {
      if (state !== 'idle') return;
      state = 'starting';
      try {
        try {
          await provider.start();
        } catch (err) {
          if (isStopped()) return;
          const status = provider.getStatus();
          if (status.state === 'error' && status.error) {
            throw new WebcamTrackingError(mapCameraCode(status.error.code), status.error.message, {
              cause: err,
            });
          }
          throw new WebcamTrackingError('unknown', 'The camera could not be started.', {
            cause: err,
          });
        }
        if (isStopped()) return;
        if (!owned) await waitForLive(provider, PHONE_FIRST_FRAME_MS);
        if (isStopped()) return;
        const video = provider.getPreviewElement();
        aspect = video && video.videoHeight > 0 ? video.videoWidth / video.videoHeight : 16 / 9;
        // The real source kind: 'webrtc' for the paired phone, 'webcam' for this computer.
        profile = buildProfile();
        input = createHandInput(profile, now);
        tracking = createHandTracking(provider, {
          backendOptions: {
            delegateMode: options.delegate ?? 'auto',
            parallelism: options.trackers ?? defaultTrackers(navigator.hardwareConcurrency),
          },
        });
        tracking.subscribe((frame) => {
          input?.process(frame);
          for (const l of [...frameListeners]) l(frame);
          publish();
        });
        try {
          await tracking.start();
        } catch (err) {
          if (isStopped()) return;
          const modelFail =
            err instanceof TrackingInitError &&
            (err.code === 'model_load_failed' || err.code === 'wasm_load_failed');
          throw new WebcamTrackingError(
            modelFail ? 'model_load_failed' : 'tracking_failed',
            modelFail
              ? 'The hand-tracking model could not be loaded.'
              : 'Hand tracking could not be started.',
            { cause: err },
          );
        }
        if (isStopped()) return;
        timer = setInterval(() => {
          checkAspect();
          input?.tick();
          publish();
        }, TICK_MS);
        state = 'running';
      } catch (err) {
        if (!isStopped()) state = 'error';
        releaseAll();
        throw err;
      }
    },
    stop(): void {
      if (isStopped()) return;
      state = 'stopped';
      releaseAll();
      input?.reset();
      listeners.clear();
      frameListeners.clear();
    },
    getState: () => state,
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onFrame(listener) {
      frameListeners.add(listener);
      return () => frameListeners.delete(listener);
    },
    getVideoElement: () => provider.getPreviewElement(),
    getMirror: () => profile?.mirror ?? defaultMirrorForSource(provider.kind),
    applyReach(result): void {
      const mirror = profile?.mirror ?? defaultMirrorForSource(provider.kind);
      saveReach(reachProfileFrom(provider.sourceId, aspect, mirror, result));
      profile = buildProfile();
      input?.setProfile(profile);
    },
    resetReach(): void {
      clearReach(provider.sourceId);
      profile = buildProfile();
      input?.setProfile(profile);
    },
    hasReach: () => reach !== null,
  };
}
