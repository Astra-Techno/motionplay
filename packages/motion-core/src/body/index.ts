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
import {
  CalibrationReader,
  type CalibrationReport,
  type CameraConditions,
  type PlayerCalibration,
  type PostureChoice,
} from './calibrationReport';
import { ComfortLearner, type ComfortRange } from './comfort';
import type { BodyConfig } from './config';
import type { PlayerIdentity } from './playerIdentity';
import { PlayerLock, type PlayerLockConfig, type PlayerLockView } from './playerLock';
import { RoiTracker, unmapDetectionFromRoi, type RoiRect } from './roiCrop';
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
export * from './recording';
export * from './light';
export * from './comfort';
export * from './calibrationReport';
export * from './personMatch';
export * from './playerIdentity';
export * from './playerLock';
export * from './multiPlayerLock';
export * from './pairScore';
export * from './pairMeter';
export * from './twoPlayers';
export { mapPoseResult, DEFAULT_BODY_MODEL_PATH } from './bodyLandmarker';

export interface BodyTrackingOptions extends PipelineOptions<BodyDetection> {
  readonly config?: TrackingConfig;
  readonly motion?: BodyMotionOptions;
  /** Which of several bodies in the picture is the player (see `playerLock.ts`). */
  readonly playerLock?: Partial<PlayerLockConfig>;
  /** Crop tightly around the locked player in local tracking to ignore crowds (default true, false for batting). */
  readonly roiLock?: boolean;
  /**
   * Ready-made results instead of running the model here (e.g. the paired phone tracks and
   * sends landmarks). The frame provider is then not used and may be null.
   */
  readonly pipeline?: DetectionPipeline<BodyDetection>;
  /** Every body of every reading, before one player is chosen; for two players (`twoPlayers.ts`). */
  readonly onBodies?: (
    bodies: readonly BodyDetection[],
    timestampMs: number,
    arrivedMs: number,
  ) => void;
}

export interface BodyTracking {
  start(): Promise<void>;
  stop(): void;
  subscribe(listener: (frame: BodyFrame) => void): Unsubscribe;
  /** Measures the standing pose again. The player stays known, wherever they stand now. */
  recentre(): void;
  /** Forgets who the player is: the next person is a new one. */
  changePlayer(): void;
  /** "Find me again" during a round (see `PlayerLock.findPlayer`). */
  findPlayer(): void;
  /** The player as far as a body tells, for the next game's tracking; in memory only. */
  exportPlayer(): PlayerIdentity | null;
  restorePlayer(player: PlayerIdentity): void;
  /** What was measured and learned about them, for the same use; null while nobody is measured. */
  exportCalibration(): PlayerCalibration | null;
  /** Used as soon as the lock follows that very player; forgotten when it is somebody else. */
  restoreCalibration(before: PlayerCalibration): void;
  getCalibration(conditions?: CameraConditions): CalibrationReport;
  /** From a warm-up: how far the player moves with ease. */
  teachRange(range: ComfortRange): void;
  /** Standing or seated: found out, or chosen. */
  choosePosture(posture: PostureChoice): void;
  /** Other settings for what is made of the readings, without a new start. */
  setBodyConfig(change: Partial<BodyConfig>): void;
  /** The hand the player bats with, in games with `batting`; null lets the stance decide. */
  setBattingSide(side: BodySide | null): void;
  /** Follow only the current player from now on: others in the picture are ignored. */
  lockPlayer(): void;
  /** Let another person take over again (by stepping in after the player left, or raising a hand). */
  unlockPlayer(): void;
  getPlayerLock(): PlayerLockView;
  /**
   * The part of the picture with the player in it, for a `pipeline` made outside that runs the model
   * here after all (the paired phone's video); null where the whole picture is needed.
   */
  getCrop(nowMs: number): RoiRect | null;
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
  const reader = new CalibrationReader();
  const comfort = new ComfortLearner();
  let kept: PlayerCalibration | null = null;
  /** Whose numbers `reader` and `comfort` hold. */
  let measuredPlayer: string | null = null;
  /** Called with every reading: a new player's numbers, or the same player's from before. */
  function meet(playerId: string | null): void {
    if (playerId === null || playerId === measuredPlayer) return;
    measuredPlayer = playerId;
    reader.clear();
    comfort.clear();
    const known = kept?.playerId === playerId ? kept : null;
    if (known) {
      motion.expectPose(known.pose);
      reader.restore(known);
      comfort.teach(known.range);
    }
    motion.setScale(comfort.scale(reader.seated));
  }
  function forgetCalibration(): void {
    kept = null;
    measuredPlayer = null;
    reader.clear();
    comfort.clear();
    motion.setScale(comfort.scale(reader.seated));
  }
  const useRoi = options.roiLock ?? !options.motion?.batting;
  /**
   * How late the newest reading was. Readings carry the time the picture was taken; silence counts
   * from when the last one arrived. Without this, a phone whose readings take 0.4 s to arrive
   * looks gone at every tick, and nobody is ever measured.
   */
  let lateMs = 0;
  const listeners = new Set<(f: BodyFrame) => void>();
  /** Somebody beside the middle is in view: they must not read that nobody is. */
  const told = (state: BodyState): BodyState => {
    const offCentre = state.hint === 'no_body' && lock.getView().offCentre;
    if (!offCentre && !reader.seated) return state;
    return {
      ...state,
      ...(offCentre ? { hint: 'move_to_middle' } : {}),
      ...(reader.seated ? { seated: true } : {}),
    };
  };
  const pipeline = options.pipeline ?? localPipeline(provider, options, useRoi ? roi : null);
  pipeline.subscribe((result) => {
    const arrivedMs = result.arrivedMs ?? result.timestampMs;
    lateMs = Math.max(0, arrivedMs - result.timestampMs);
    options.onBodies?.(result.detections, result.timestampMs, arrivedMs);
    const pick = lock.pick(result.detections, result.timestampMs);
    // Someone else, or the player at another place: measure their standing pose.
    if (pick.switched || pick.remeasure) motion.reset();
    const { playerId, certainty } = lock.getView();
    meet(playerId);
    roi.update(pick.detection, arrivedMs);
    const sample = motion.update(pick.detection, result.timestampMs, lateMs);
    reader.note(told(sample.state));
    if (pick.detection) comfort.note(sample.state);
    motion.setScale(comfort.scale(reader.seated));
    const frame: BodyFrame = {
      state: told(sample.state),
      lateMs,
      playerId,
      certainty,
      events: sample.events.length
        ? sample.events.map((e) => ({ ...e, inferenceMs: result.inferenceMs }))
        : sample.events,
    };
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
      forgetCalibration();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    recentre(): void {
      motion.reset();
      lock.release();
      roi.reset();
      if (kept) kept = { ...kept, pose: null };
    },
    changePlayer(): void {
      motion.reset();
      lock.reset();
      roi.reset();
      forgetCalibration();
    },
    findPlayer(): void {
      lock.findPlayer();
      // They may stand anywhere now: look at the whole picture.
      roi.reset();
      roi.setActive(useRoi && lock.getView().locked);
    },
    exportPlayer: () => lock.exportIdentity(),
    restorePlayer: (player) => lock.restoreIdentity(player),
    exportCalibration(): PlayerCalibration | null {
      const pose = motion.exportPose();
      if (measuredPlayer === null) return kept;
      return {
        playerId: measuredPlayer,
        pose,
        range: comfort.range(),
        seated: reader.seated,
        arms: reader.armLength,
      };
    },
    restoreCalibration(before): void {
      kept = before;
    },
    getCalibration: (conditions) => {
      reader.note(told(motion.getState()));
      return reader.report(conditions, comfort.range());
    },
    teachRange(range): void {
      comfort.teach(range);
      motion.setScale(comfort.scale(reader.seated));
    },
    choosePosture(posture): void {
      reader.choosePosture(posture);
      motion.setScale(comfort.scale(reader.seated));
    },
    setBodyConfig: (change) => motion.setConfig(change),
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
    getCrop: (nowMs) => (useRoi ? roi.getRoi(nowMs) : null),
    tick(nowMs) {
      lock.tick(nowMs - lateMs, motion.lostMs());
      return told(motion.tick(nowMs - lateMs));
    },
    getState: () => told(motion.getState()),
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
