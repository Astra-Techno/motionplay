/**
 * Detections for the paired phone, from whichever source works right now:
 * - 'phone': the phone runs the tracking model itself and sends landmark numbers
 *   (`track` messages). This needs no video and works across networks.
 * - 'video': the phone sends video and this computer runs the model, as before.
 *   Used on phones that cannot track fast enough, and while the phone's model loads.
 *
 * It switches between them by itself, so the body tracker, calibration and the game
 * see one ordinary DetectionPipeline. Framework-free; time and timers are injectable.
 */
import {
  RemoteClock,
  type BodyDetection,
  type DetectionFrame,
  type DetectionPipeline,
  type FrameProvider,
  type HandDetection,
  type Landmark,
  type TrackingStats,
  type Unsubscribe,
} from '@mp/motion-core';
import {
  decodeTrack,
  type TrackMessage,
  type TrackPoint,
  type TrackTask,
} from '../../../shared/src/index';
import type { PhoneTrackingInfo, TrackRoute } from '../transport/session';
import { PHONE_SOURCE_ID } from './frameProvider';

/** How long start() waits for the phone's moves or video. */
export const PHONE_START_TIMEOUT_MS = 10_000;
/** Longer while the phone says its model is still loading (a slow phone, a slow network). */
export const PHONE_MODEL_LOAD_TIMEOUT_MS = 30_000;

/** The phone tracks again for this long: the model on this device is let go. */
export const LOCAL_KEEP_MS = 10_000;
/** A phone that tracked and is gone usually comes back within seconds: wait before loading it. */
export const LOCAL_WAIT_MS = 3000;

const defaultStaleMs = 120;
const routeSampleMs = 250;
const maxRouteDriftMs = 60;

interface DelayedRoute {
  via: TrackRoute;
  firstArrival: number;
  lastArrival: number;
  firstCapture: number;
  samples: number;
}

/** What the pipeline needs from the phone connection (ActiveConnection fits). */
export interface PhonePipelineLink {
  getTracking(): PhoneTrackingInfo;
  subscribeTracking(listener: (info: PhoneTrackingInfo) => void): Unsubscribe;
  /** `via` says whether a message came straight from the phone or through the server. */
  subscribeTrackFrames(
    listener: (message: TrackMessage, arrivalMs: number, via?: TrackRoute) => void,
  ): Unsubscribe;
  requestTracking(task: TrackTask | null): void;
  getProvider(): FrameProvider | null;
  subscribeProvider(listener: (provider: FrameProvider | null) => void): Unsubscribe;
}

export type PhonePipelineMode = 'phone' | 'video' | 'waiting';

export interface PhoneTrackingStats {
  /** Results per second received from the phone (last second). */
  readonly hz: number;
  /** The phone's own model time for the newest result. */
  readonly inferenceMs: number;
  /** Mean extra delay above the fastest recent path, in ms. */
  readonly jitterMs: number;
  /** Share of last second's results that came straight from the phone, not via the server (0..1). */
  readonly directShare: number;
  readonly staleFrames: number;
  readonly frames: number;
  readonly sourceWidth: number;
  readonly sourceHeight: number;
}

export interface PhonePipeline<D> extends DetectionPipeline<D> {
  getMode(): PhonePipelineMode;
  subscribeMode(listener: (mode: PhonePipelineMode) => void): Unsubscribe;
  /** A result this much later than the quickest ones is left out. */
  setStaleMs(ms: number): void;
  /** Numbers for the phone's own tracking (null unless in 'phone' mode). */
  getPhoneStats(): PhoneTrackingStats | null;
  /** The video provider (for the preview), when there is one. */
  getProvider(): FrameProvider | null;
}

export class PhoneNotReadyError extends Error {
  constructor() {
    super('The phone did not send moves or video in time.');
    this.name = 'PhoneNotReadyError';
  }
}

export interface PhonePipelineOptions<D> {
  readonly task: TrackTask;
  /** Turns a received message into detections stamped with `timestampMs` (null: malformed). */
  readonly decode: (message: TrackMessage, timestampMs: number) => readonly D[] | null;
  /** Builds the on-this-computer pipeline for video mode (created only when needed). */
  readonly createLocal: (provider: FrameProvider) => DetectionPipeline<D>;
  readonly now?: () => number;
  readonly setTimer?: (fn: () => void, ms: number) => unknown;
  readonly clearTimer?: (handle: unknown) => void;
  readonly startTimeoutMs?: number;
  readonly staleMs?: number;
  readonly modelLoadTimeoutMs?: number;
}

export function createPhonePipeline<D>(
  link: PhonePipelineLink,
  options: PhonePipelineOptions<D>,
): PhonePipeline<D> {
  const now = options.now ?? (() => performance.now());
  const setTimer = options.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer =
    options.clearTimer ?? ((h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>));
  let maxExtraDelayMs = options.staleMs ?? defaultStaleMs;
  const clock = new RemoteClock();
  const listeners = new Set<(frame: DetectionFrame<D>) => void>();
  const modeListeners = new Set<(mode: PhonePipelineMode) => void>();
  const unsubs: Unsubscribe[] = [];

  let mode: PhonePipelineMode = 'waiting';
  let started = false;
  let stopped = false;
  let local: DetectionPipeline<D> | null = null;
  let localProvider: FrameProvider | null = null;
  const localUnsubs: Unsubscribe[] = [];
  let keepTimer: unknown = null;
  let waitTimer: unknown = null;
  /** The phone has tracked in this game. */
  let phoneTracked = false;
  let provider: FrameProvider | null = link.getProvider();
  let lastSeq = -1;
  let delayed: DelayedRoute | null = null;
  let remoteFrames = 0;
  let staleFrames = 0;
  let lastRemote: TrackMessage | null = null;
  const arrivals: number[] = [];
  const routes: TrackRoute[] = [];
  let starting: Promise<void> | null = null;
  let resolveReady: (() => void) | null = null;

  const phoneRunning = (): boolean => {
    const t = link.getTracking();
    return t.state === 'running' && t.task === options.task;
  };
  const videoLive = (): boolean => provider?.getStatus().state === 'live';

  function emit(frame: DetectionFrame<D>): void {
    for (const l of [...listeners]) l(frame);
  }

  function setMode(next: PhonePipelineMode): void {
    if (next === mode) return;
    if (mode === 'phone') {
      // A rejoined phone may have a new clock and start at sequence zero.
      // Keep cumulative counters, but report only the current route and cadence.
      clock.reset();
      lastSeq = -1;
      lastRemote = null;
      delayed = null;
      arrivals.length = routes.length = 0;
    }
    mode = next;
    for (const l of [...modeListeners]) l(next);
  }

  function dropLocal(): void {
    for (const u of localUnsubs.splice(0)) u();
    local?.stop();
    local = null;
    localProvider = null;
  }

  function ensureLocal(): void {
    if (!provider) return;
    if (local && localProvider === provider) return;
    dropLocal();
    const p = options.createLocal(provider);
    local = p;
    localProvider = provider;
    localUnsubs.push(
      p.subscribe((frame) => {
        // Video frames only count while the phone is not tracking itself.
        if (mode === 'video') emit(frame);
      }),
    );
    p.start().catch(() => {
      // The model could not start here; stats show it, and phone mode still works.
    });
  }

  function clearLocalTimers(): void {
    if (keepTimer !== null) clearTimer(keepTimer);
    if (waitTimer !== null) clearTimer(waitTimer);
    keepTimer = waitTimer = null;
  }

  /** Loads the model here at once, or after a moment when the phone will probably be back. */
  function wantLocal(): void {
    if (keepTimer !== null) clearTimer(keepTimer);
    keepTimer = null;
    if (local || !phoneTracked || link.getTracking().state === 'unavailable') {
      if (waitTimer !== null) clearTimer(waitTimer);
      waitTimer = null;
      ensureLocal();
      return;
    }
    waitTimer ??= setTimer(() => {
      waitTimer = null;
      if (!stopped && mode === 'video') ensureLocal();
    }, LOCAL_WAIT_MS);
  }

  /** Picks the mode from the phone's state. Called on every change. */
  function evaluate(): void {
    if (stopped) return;
    if (phoneRunning()) {
      setMode('phone');
      phoneTracked = true;
      if (waitTimer !== null) clearTimer(waitTimer);
      waitTimer = null;
      if (local) {
        keepTimer ??= setTimer(() => {
          keepTimer = null;
          if (mode === 'phone') dropLocal();
        }, LOCAL_KEEP_MS);
      }
    } else if (provider) {
      setMode('video');
      if (started) wantLocal();
    } else {
      setMode('waiting');
    }
    if (resolveReady && (phoneRunning() || videoLive())) {
      const r = resolveReady;
      resolveReady = null;
      r();
    }
  }

  // On a slower live path, capture and arrival advance at about the same rate.
  // Silence, a burst draining from a queue or another route cannot prove that.
  function steadyRoute(capture: number, arrival: number, via: TrackRoute): boolean {
    if (
      !delayed ||
      via !== delayed.via ||
      arrival - delayed.lastArrival >= routeSampleMs ||
      arrival - delayed.firstArrival > 2 * routeSampleMs
    ) {
      delayed = {
        via,
        firstArrival: arrival,
        lastArrival: arrival,
        firstCapture: capture,
        samples: 1,
      };
      return false;
    }
    delayed.lastArrival = arrival;
    delayed.samples++;
    // Compare progress across the window. An individual late packet followed by
    // an early one is common on Wi-Fi and must not restart the observation.
    const elapsed = arrival - delayed.firstArrival;
    return (
      delayed.samples >= 3 &&
      elapsed >= routeSampleMs &&
      Math.abs(capture - delayed.firstCapture - elapsed) <= maxRouteDriftMs
    );
  }

  function onTrack(message: TrackMessage, arrivalMs: number, via: TrackRoute = 'server'): void {
    if (stopped || !started || message.task !== options.task || !phoneRunning()) return;
    if (message.seq <= lastSeq) return;
    lastSeq = message.seq;
    let timestampMs =
      message.task === 'body'
        ? clock.mapIfFresh(message.t, arrivalMs, maxExtraDelayMs)
        : clock.map(message.t, arrivalMs);
    if (timestampMs === null) {
      if (!steadyRoute(message.t, arrivalMs, via)) {
        staleFrames++;
        return;
      }
      clock.reset();
      timestampMs = clock.map(message.t, arrivalMs);
    }
    delayed = null;
    const detections = options.decode(message, timestampMs);
    if (!detections) return;
    remoteFrames += 1;
    lastRemote = message;
    arrivals.push(arrivalMs);
    routes.push(via);
    while (arrivals.length > 0 && arrivals[0]! < arrivalMs - 1000) {
      arrivals.shift();
      routes.shift();
    }
    if (mode !== 'phone') evaluate();
    if (mode !== 'phone') return;
    emit({
      frameId: message.seq,
      sourceId: PHONE_SOURCE_ID,
      timestampMs,
      arrivedMs: arrivalMs,
      inferenceMs: message.ms,
      detections,
    });
  }

  function watchProviderStatus(p: FrameProvider | null): void {
    if (p) unsubs.push(p.subscribeStatus(() => evaluate()));
  }

  function begin(): Promise<void> {
    started = true;
    provider = link.getProvider(); // it may have appeared since this pipeline was made
    link.requestTracking(options.task);
    unsubs.push(
      link.subscribeTracking(() => evaluate()),
      link.subscribeTrackFrames(onTrack),
      link.subscribeProvider((p) => {
        provider = p;
        watchProviderStatus(p);
        evaluate();
      }),
    );
    watchProviderStatus(provider);
    evaluate();
    if (phoneRunning() || videoLive()) return Promise.resolve();
    return new Promise<void>((resolve, reject) => {
      const t0 = now();
      let timer: unknown = null;
      const finish = (err: Error | null): void => {
        if (timer !== null) clearTimer(timer);
        timer = null;
        resolveReady = null;
        if (err) reject(err);
        else resolve();
      };
      resolveReady = () => finish(null);
      const check = (): void => {
        if (stopped) {
          finish(new Error('tracking was stopped'));
          return;
        }
        const waited = now() - t0;
        const loading = link.getTracking().state === 'starting';
        const limit = loading
          ? (options.modelLoadTimeoutMs ?? PHONE_MODEL_LOAD_TIMEOUT_MS)
          : (options.startTimeoutMs ?? PHONE_START_TIMEOUT_MS);
        if (waited >= limit) {
          finish(new PhoneNotReadyError());
          return;
        }
        timer = setTimer(check, Math.min(1000, limit - waited));
      };
      timer = setTimer(check, Math.min(1000, options.startTimeoutMs ?? PHONE_START_TIMEOUT_MS));
    });
  }

  return {
    start(): Promise<void> {
      if (stopped) return Promise.reject(new Error('tracking was stopped'));
      starting ??= begin();
      return starting;
    },
    stop(): void {
      if (stopped) return;
      stopped = true;
      resolveReady = null;
      for (const u of unsubs.splice(0)) u();
      clearLocalTimers();
      dropLocal();
      listeners.clear();
      modeListeners.clear();
    },
    subscribe(listener): Unsubscribe {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getStats(): { scheduler: TrackingStats | null; fallbackReason: string | null } {
      if (mode === 'video' && local) return local.getStats();
      return { scheduler: null, fallbackReason: null };
    },
    getMode: () => mode,
    subscribeMode(listener): Unsubscribe {
      modeListeners.add(listener);
      return () => {
        modeListeners.delete(listener);
      };
    },
    setStaleMs: (ms) => void (maxExtraDelayMs = ms),
    getPhoneStats(): PhoneTrackingStats | null {
      if (mode !== 'phone' || !lastRemote) return null;
      const cutoff = now() - 1000;
      const recent = routes.filter((_, i) => arrivals[i]! >= cutoff);
      return {
        hz: recent.length,
        directShare:
          recent.length > 0 ? recent.filter((r) => r === 'direct').length / recent.length : 0,
        inferenceMs: lastRemote.ms,
        jitterMs: clock.getJitterMs(),
        staleFrames,
        frames: remoteFrames,
        sourceWidth: lastRemote.w,
        sourceHeight: lastRemote.h,
      };
    },
    getProvider: () => provider,
  };
}

// ---------------------------------------------------------------------------
// Message -> detections
// ---------------------------------------------------------------------------

const toLandmark = (p: TrackPoint): Landmark => ({ x: p.x, y: p.y, z: p.z });
const toBodyLandmark = (p: TrackPoint): BodyDetection['landmarks'][number] => ({
  x: p.x,
  y: p.y,
  z: p.z,
  visibility: p.visibility ?? 0,
});

/** Body detections from a `track` message, in the same shape the local model gives. */
export function bodyDetectionsFromTrack(
  message: TrackMessage,
  timestampMs: number,
): BodyDetection[] | null {
  if (message.task !== 'body') return null;
  const decoded = decodeTrack('body', message);
  if (!decoded || decoded.task !== 'body') return null;
  return decoded.detections.map((d) => {
    const a = d.ap?.map((v) => v / 255);
    const appearance = a
      ? {
          hueBins: a.slice(0, 8),
          chroma: [a[8]!, a[9]!, a[10]!] as const,
          neutralShare: a[11]!,
          neutralLuma: a[12]!,
          samples: 64,
        }
      : null;
    return {
      timestampMs,
      landmarks: d.landmarks.map(toBodyLandmark),
      ...(d.worldLandmarks ? { worldLandmarks: d.worldLandmarks.map(toBodyLandmark) } : {}),
      sourceWidth: message.w,
      sourceHeight: message.h,
      ...(appearance ? { appearance } : {}),
    };
  });
}

/** Hand detections from a `track` message, in the same shape the local model gives. */
export function handDetectionsFromTrack(
  message: TrackMessage,
  timestampMs: number,
): HandDetection[] | null {
  if (message.task !== 'hand') return null;
  const decoded = decodeTrack('hand', message);
  if (!decoded || decoded.task !== 'hand') return null;
  return decoded.detections.map((d) => ({
    timestampMs,
    landmarks: d.landmarks.map(toLandmark) as unknown as HandDetection['landmarks'],
    ...(d.worldLandmarks
      ? {
          worldLandmarks: d.worldLandmarks.map(toLandmark) as unknown as HandDetection['landmarks'],
        }
      : {}),
    handedness: d.handedness,
    confidence: d.confidence,
    sourceWidth: message.w,
    sourceHeight: message.h,
  }));
}
