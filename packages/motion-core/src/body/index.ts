/** Body tracking: FrameProvider -> scheduler -> pose model -> `BodyMotion` -> moves and joints. */
import type { FrameProvider, Unsubscribe } from '../types';
import { defaultMotionConfig, type TrackingConfig } from '../config';
import { createDetectionPipeline, type PipelineOptions } from '../tracking/pipeline';
import type { TrackingStats } from '../tracking/frameScheduler';
import { BodyMotion, type BodyMotionOptions } from './bodyMotion';
import type { BodyDetection, BodyFrame, BodyState } from './types';

export * from './types';
export * from './config';
export * from './bodyMotion';
export * from './session';
export { mapPoseResult, DEFAULT_BODY_MODEL_PATH } from './bodyLandmarker';

export interface BodyTrackingOptions extends PipelineOptions<BodyDetection> {
  readonly config?: TrackingConfig;
  readonly motion?: BodyMotionOptions;
}

export interface BodyTracking {
  start(): Promise<void>;
  stop(): void;
  subscribe(listener: (frame: BodyFrame) => void): Unsubscribe;
  /** Measures the standing pose again. */
  recentre(): void;
  /** Ends moves when results stop arriving; call regularly. */
  tick(nowMs: number): BodyState;
  getState(): BodyState;
  getStats(): { readonly scheduler: TrackingStats | null; readonly fallbackReason: string | null };
}

export function createBodyTracking(
  provider: FrameProvider,
  options: BodyTrackingOptions = {},
): BodyTracking {
  const motion = new BodyMotion(options.motion);
  const listeners = new Set<(f: BodyFrame) => void>();
  const pipeline = createDetectionPipeline<BodyDetection>(provider, {
    ...options,
    config: options.config ?? defaultMotionConfig.tracking,
    task: 'body',
  });
  pipeline.subscribe((result) => {
    const frame = motion.update(result.detections[0] ?? null, result.timestampMs);
    for (const l of [...listeners]) l(frame);
  });
  return {
    start: () => pipeline.start(),
    stop(): void {
      pipeline.stop();
      listeners.clear();
      motion.reset();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    recentre: () => motion.reset(),
    tick: (nowMs) => motion.tick(nowMs),
    getState: () => motion.getState(),
    getStats: () => pipeline.getStats(),
  };
}
