/** Body tracking: FrameProvider -> scheduler -> pose model -> `BodyMotion` -> moves and joints. */
import type { FrameProvider, Unsubscribe } from '../types';
import { defaultMotionConfig, type TrackingConfig } from '../config';
import {
  createDetectionPipeline,
  type DetectionPipeline,
  type PipelineOptions,
} from '../tracking/pipeline';
import type { TrackingStats } from '../tracking/frameScheduler';
import { BodyMotion, type BodyMotionOptions } from './bodyMotion';
import { PlayerLock, type PlayerLockConfig, type PlayerLockView } from './playerLock';
import { RoiTracker, unmapDetectionFromRoi } from './roiCrop';
import type { BodyDetection, BodyFrame, BodySide, BodyState } from './types';

export * from './types';
export * from './config';
export * from './appearance';
export * from './roiCrop';
export * from './bodyMotion';
export * from './skeleton';
export * from './standStill';
export * from './swing';
export * from './bat';
export * from './session';
export * from './personMatch';
export * from './playerIdentity';
export * from './playerLock';
export * from './multiPlayerLock';
export { mapPoseResult, DEFAULT_BODY_MODEL_PATH } from './bodyLandmarker';

export interface BodyTrackingOptions extends PipelineOptions<BodyDetection> {
  readonly config?: TrackingConfig;
  readonly motion?: BodyMotionOptions;
  /** Which of several bodies in the picture is the player (see `playerLock.ts`). */
  readonly playerLock?: Partial<PlayerLockConfig>;
  /** Crop tightly around the locked player in local tracking to ignore crowds (default true, false for batting). */
  readonly roiLock?: boolean;
  /**
   * Optional per-frame enrichment run just before `PlayerLock.pick` (e.g. attaching privacy-safe
   * in-memory torso colour signatures from the live video element). Keeps `motion-core` DOM-free.
   */
  readonly enrichDetections?: (
    detections: readonly BodyDetection[],
    timestampMs: number,
  ) => readonly BodyDetection[];
  /**
   * Ready-made results instead of running the model here (e.g. the paired phone tracks and
   * sends landmarks). The frame provider is then not used and may be null.
   */
  readonly pipeline?: DetectionPipeline<BodyDetection>;
}

export interface BodyTracking {
  start(): Promise<void>;
  stop(): void;
  subscribe(listener: (frame: BodyFrame) => void): Unsubscribe;
  /** Measures the standing pose again, and forgets who the player is. */
  recentre(): void;
  /** The hand the player bats with, in games with `batting`; null lets the stance decide. */
  setBattingSide(side: BodySide | null): void;
  /** Follow only the current player from now on: others in the picture are ignored. */
  lockPlayer(): void;
  /** Let another person take over again (by stepping in after the player left, or raising a hand). */
  unlockPlayer(): void;
  getPlayerLock(): PlayerLockView;
  /** Ends moves when results stop arriving; call regularly, on the clock of `arrivedMs`. */
  tick(nowMs: number): BodyState;
  getState(): BodyState;
  getStats(): { readonly scheduler: TrackingStats | null; readonly fallbackReason: string | null };
}

export function createBodyTracking(
  provider: FrameProvider | null,
  options: BodyTrackingOptions = {},
): BodyTracking {
  const motion = new BodyMotion(options.motion);
  const lock = new PlayerLock({
    ...(options.motion?.batting || options.motion?.dancing ? { sideOn: true } : {}),
    ...options.playerLock,
  });
  const roi = new RoiTracker();
  const useRoi = options.roiLock ?? !options.motion?.batting;
  /**
   * How late the newest reading was. Readings carry the time the picture was taken; silence counts
   * from when the last one arrived. Without this, a phone whose readings take 0.4 s to arrive
   * looks gone at every tick, and nobody is ever measured.
   */
  let lateMs = 0;
  const listeners = new Set<(f: BodyFrame) => void>();
  const pipeline = options.pipeline ?? localPipeline(provider, options, useRoi ? roi : null);
  pipeline.subscribe((result) => {
    const arrivedMs = result.arrivedMs ?? result.timestampMs;
    lateMs = Math.max(0, arrivedMs - result.timestampMs);
    const detections = options.enrichDetections
      ? options.enrichDetections(result.detections, arrivedMs)
      : result.detections;
    const pick = lock.pick(detections, result.timestampMs);
    if (pick.switched) motion.reset(); // someone else: measure their standing pose
    roi.update(pick.detection, arrivedMs);
    const sample = motion.update(pick.detection, result.timestampMs);
    const frame: BodyFrame = sample.events.length
      ? {
          state: sample.state,
          lateMs,
          events: sample.events.map((e) => ({ ...e, inferenceMs: result.inferenceMs })),
        }
      : { ...sample, lateMs };
    for (const l of [...listeners]) l(frame);
  });
  return {
    start: () => pipeline.start(),
    stop(): void {
      pipeline.stop();
      listeners.clear();
      motion.reset();
      lock.reset();
      roi.reset();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    recentre(): void {
      motion.reset();
      lock.reset();
      roi.reset();
    },
    setBattingSide: (side) => motion.setBattingSide(side),
    lockPlayer(): void {
      lock.lock();
      roi.setActive(useRoi);
    },
    unlockPlayer(): void {
      lock.unlock();
      roi.setActive(false);
    },
    getPlayerLock: () => lock.getView(),
    tick(nowMs) {
      lock.tick(nowMs - lateMs, motion.lostMs());
      return motion.tick(nowMs - lateMs);
    },
    getState: () => motion.getState(),
    getStats: () => pipeline.getStats(),
  };
}

function localPipeline(
  provider: FrameProvider | null,
  options: BodyTrackingOptions,
  roi: RoiTracker | null,
): DetectionPipeline<BodyDetection> {
  if (!provider) throw new Error('createBodyTracking needs a frame provider or a pipeline');
  const now = options.scheduler?.now ?? (() => performance.now());
  return createDetectionPipeline<BodyDetection>(provider, {
    ...options,
    scheduler: {
      ...options.scheduler,
      ...(roi && !options.scheduler?.roiProvider
        ? {
            roiProvider: () => roi.getRoi(now()),
            unmapRoi: unmapDetectionFromRoi,
          }
        : {}),
    },
    config: options.config ?? defaultMotionConfig.tracking,
    task: 'body',
  });
}
