/**
 * The "Fit to my reach" session: feeds observations (real tracking frames or the
 * mock hands) into the motion-core ReachCalibrator and publishes its view.
 */
import {
  ReachCalibrator,
  palmCenter,
  unmapLogicalToPalm,
  createDefaultCalibrationProfile,
  type CalibrationConfig,
  type ReachObservation,
  type ReachResult,
  type ReachView,
  type TrackingFrame,
  type Unsubscribe,
} from '@mp/motion-core';
import type { HandsSnapshot } from './handInput';

export type ObservationSource = (listener: (obs: ReachObservation) => void) => Unsubscribe;

/** Raw (unmirrored) palm centres of a tracking frame; time is the caller's clock. */
export function observationFromFrame(frame: TrackingFrame, timestampMs: number): ReachObservation {
  const out: {
    timestampMs: number;
    left?: { x: number; y: number };
    right?: { x: number; y: number };
  } = { timestampMs };
  for (const h of frame.hands) out[h.id] = palmCenter(h.landmarks);
  return out;
}

/**
 * Mock hands script LOGICAL positions; convert them to the raw palm coordinates the default
 * mapping would have produced, so the same calibrator runs unchanged.
 */
export function observationFromMock(
  snap: HandsSnapshot,
  timestampMs: number,
  cfg?: CalibrationConfig,
): ReachObservation {
  const profile = createDefaultCalibrationProfile('mock', 16 / 9, 'mock', cfg);
  const out: {
    timestampMs: number;
    left?: { x: number; y: number };
    right?: { x: number; y: number };
  } = { timestampMs };
  for (const id of ['left', 'right'] as const) {
    const h = snap[id];
    if (!h.present || !h.aim) continue;
    const p = unmapLogicalToPalm(profile, id, h.aim);
    if (p) out[id] = p;
  }
  return out;
}

/** Polls `getSnapshot` at ~30 Hz as an observation source (mock mode). */
export function mockObservationSource(
  getSnapshot: () => HandsSnapshot,
  now: () => number = () => performance.now(),
  intervalMs = 33,
): ObservationSource {
  return (listener) => {
    const id = setInterval(() => listener(observationFromMock(getSnapshot(), now())), intervalMs);
    return () => clearInterval(id);
  };
}

export interface ReachSession {
  /** Starts (or restarts) the two-pose fit. */
  start(): void;
  /** Stops without a result. */
  cancel(): void;
  getView(): ReachView;
  subscribe(listener: (view: ReachView) => void): Unsubscribe;
}

export interface ReachSessionOptions {
  source: ObservationSource;
  mirror: boolean;
  /** Called once with the fitted hands when the fit succeeds. */
  onResult: (result: ReachResult) => void;
  config?: ConstructorParameters<typeof ReachCalibrator>[0]['config'];
  /** Clock of the observations' timestamps (default `performance.now`). */
  now?: () => number;
}

/** No observation for this long: the session feeds an empty one so the countdown keeps running. */
const HEARTBEAT_AFTER_MS = 150;
const HEARTBEAT_MS = 100;

export function createReachSession(options: ReachSessionOptions): ReachSession {
  const calibrator = new ReachCalibrator({
    mirror: options.mirror,
    ...(options.config ? { config: options.config } : {}),
  });
  const listeners = new Set<(v: ReachView) => void>();
  const now = options.now ?? ((): number => performance.now());
  let off: Unsubscribe | null = null;
  let beat: ReturnType<typeof setInterval> | null = null;
  let lastObsAt = -Infinity;
  let view: ReachView = calibrator.getView();

  const publish = (): void => {
    view = calibrator.getView();
    for (const l of [...listeners]) l(view);
  };
  const detach = (): void => {
    off?.();
    off = null;
    if (beat !== null) clearInterval(beat);
    beat = null;
  };
  const feed = (obs: ReachObservation): void => {
    lastObsAt = now();
    const before = calibrator.getView().phase;
    calibrator.process(obs);
    const v = calibrator.getView();
    publish();
    if (v.phase !== before && (v.phase === 'done' || v.phase === 'failed')) {
      detach();
      if (v.phase === 'done' && v.result) options.onResult(v.result);
    }
  };

  return {
    start(): void {
      detach();
      calibrator.restart();
      publish();
      lastObsAt = now();
      off = options.source(feed);
      beat = setInterval(() => {
        if (now() - lastObsAt > HEARTBEAT_AFTER_MS) feed({ timestampMs: now() });
      }, HEARTBEAT_MS);
    },
    cancel: detach,
    getView: () => view,
    subscribe(l): Unsubscribe {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}
