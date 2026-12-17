/**
 * Hand-tracking pipeline entry point: FrameProvider -> FrameScheduler ->
 * TrackingBackend -> HandIdentityTracker -> TrackingFrame.
 *
 * Used by apps (debug overlay, camera input provider). Landmarks stay in
 * unmirrored source coordinates; see `identity.ts` for the conventions.
 */
import type { FrameProvider, HandDetection, TrackingFrame, Unsubscribe } from '../types';
import { defaultMotionConfig as defaultConfig, type TrackingConfig } from '../config';
import type { TrackingStats } from './frameScheduler';
import { HandIdentityTracker, type IdentityConfig, type IdentityStats } from './identity';
import { createDetectionPipeline, type PipelineOptions } from './pipeline';

export * from './handFeatures';
export * from './identity';
export * from './delegateSelect';
export * from './parallelBackend';
export type { DetectionFrame, TrackingStats } from './frameScheduler';

export interface HandTrackingOptions extends PipelineOptions<HandDetection> {
  /** Defaults to `config.tracking`. */
  config?: TrackingConfig;
  /** Identity overrides, e.g. `{ handednessInverted: true }`. */
  identity?: Partial<IdentityConfig>;
}

export interface HandTrackingStats {
  /** Null until start() has resolved. */
  readonly scheduler: TrackingStats | null;
  readonly identity: IdentityStats;
  /** Why GPU/worker was not used, if a fallback happened. */
  readonly fallbackReason: string | null;
}

export interface HandTracking {
  /** Initialises the backend (if not supplied) and starts consuming frames. Rejects with TrackingInitError. */
  start(): Promise<void>;
  /** Idempotent; closes the backend the scheduler owns and drops listeners. Not restartable. */
  stop(): void;
  subscribe(listener: (frame: TrackingFrame) => void): Unsubscribe;
  /** Drops all tracks so the next samples start new generations (pause, reconnect, calibration). */
  reset(): void;
  getStats(): HandTrackingStats;
}

export function createHandTracking(
  frameProvider: FrameProvider,
  options: HandTrackingOptions = {},
): HandTracking {
  const tracker = new HandIdentityTracker(options.identity);
  const listeners = new Set<(frame: TrackingFrame) => void>();
  const pipeline = createDetectionPipeline<HandDetection>(frameProvider, {
    ...options,
    config: options.config ?? defaultConfig.tracking,
    task: 'hand',
  });
  pipeline.subscribe((detections) => {
    const frame = tracker.update(detections);
    for (const l of [...listeners]) l(frame);
  });

  return {
    start: () => pipeline.start(),
    stop(): void {
      pipeline.stop();
      listeners.clear();
      tracker.reset();
    },
    subscribe(listener): Unsubscribe {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    reset(): void {
      tracker.reset();
    },
    getStats(): HandTrackingStats {
      return { ...pipeline.getStats(), identity: tracker.getStats() };
    },
  };
}
