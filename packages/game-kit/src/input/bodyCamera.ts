/** Body tracking on a real camera (webcam or the paired phone). Video stays on this device. */
import {
  TrackingInitError,
  createBodyTracking,
  createDetectionPipeline,
  crowdPlayerLock,
  defaultMirrorForSource,
  defaultMotionConfig,
  type BodyDetection,
  type BodyFrame,
  type BodySide,
  type BodyState,
  type BodyTracking,
  type DelegateMode,
  type FrameProvider,
  type PlayerIdentity,
  type PlayerLockView,
} from '@mp/motion-core';
import { getActiveConnection } from '../transport/activeConnection';
import { NoPhoneConnectionError, createFrameProvider, ownsProvider } from './createFrameProvider';
import { EMPTY_HAND, type HandsSnapshot, type TrackingStatsView } from './handInput';
import {
  createFpsMeter,
  createNativePipeline,
  getNativeLink,
  type NativePipeline,
} from './nativeApp';
import {
  PhoneNotReadyError,
  bodyDetectionsFromTrack,
  createPhonePipeline,
  type PhonePipeline,
} from './phonePipeline';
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
  /** Measures the standing pose again; the player stays the same one. */
  recentre(): void;
  /** Forgets the player: the next person is a new one. */
  changePlayer(): void;
  /** Looks for the locked player anew, wherever they stand now ("Find me again"). */
  findPlayer(): void;
  /** Who the player is, to hand on to the next game's camera. In memory only. */
  exportPlayer(): PlayerIdentity | null;
  restorePlayer(player: PlayerIdentity): void;
  /** Games with `batting`: the hand the player bats with; null lets their stance decide. */
  setBattingSide(side: BodySide | null): void;
  /** Keep following the current player only, so people walking past are ignored. */
  lockPlayer(): void;
  /** This device's own tracker falls behind: from now on it looks for one person only. */
  followOne(): void;
  /** Let someone else become the player again. */
  unlockPlayer(): void;
  getPlayerLock(): PlayerLockView;
  getVideoElement(): HTMLVideoElement | null;
  /** Camera and tracker numbers in the shape the diagnostics panel reads. */
  getStatsSnapshot(): HandsSnapshot;
}

export function createBodyCamera(
  source: 'webcam' | 'phone',
  options: {
    delegate?: DelegateMode;
    trackers?: number;
    positionSteering?: boolean;
    batting?: boolean;
    /** Games with `batting`: also look for a real bat or stick (default true). */
    realBat?: boolean;
    dancing?: boolean;
    crowd?: boolean;
    protectPlayer?: boolean;
    /** Names a new player; without it each camera counts from p1. */
    newPlayerId?: () => string;
  } = {},
): BodyCamera {
  const backendOptions = {
    delegateMode: options.delegate ?? 'auto',
    // In the app one body takes ~31 ms on the owner's laptop: 17 results/s alone, 29 with two.
    parallelism: options.trackers ?? defaultTrackers(navigator.hardwareConcurrency),
    // The shirt's coarse colour, read from the very picture the model saw, in every reading: the
    // live video has moved on by the time the result is here. The pixels go no farther.
    torsoColor: true,
  } as const;
  let phone: PhonePipeline<BodyDetection> | null = null;
  let native: NativePipeline | null = null;
  let fpsMeter: ReturnType<typeof createFpsMeter> | null = null;
  let provider: FrameProvider | null = null;
  // Inside the MotionPlay Android app, "this device's camera" is tracked by the app itself.
  const nativeLink = source === 'webcam' ? getNativeLink() : null;
  if (nativeLink) {
    const meter = createFpsMeter();
    fpsMeter = meter;
    native = createNativePipeline(nativeLink, { fps: () => meter.read() });
  } else if (source === 'phone') {
    // The phone tracks by itself when it can and sends moves; otherwise this computer
    // tracks the phone's video. Throws NoPhoneConnectionError without a pairing.
    const conn = getActiveConnection();
    if (!conn || conn.pairing.getSnapshot().state === 'closed') throw new NoPhoneConnectionError();
    phone = createPhonePipeline<BodyDetection>(conn, {
      task: 'body',
      decode: bodyDetectionsFromTrack,
      createLocal: (p) =>
        createDetectionPipeline<BodyDetection>(p, {
          config: defaultMotionConfig.tracking,
          task: 'body',
          backendOptions,
        }),
    });
  } else {
    provider = createFrameProvider(source, { compactCapture: options.positionSteering === true });
  }
  const owned = ownsProvider(source);
  // The app's camera frames are not mirrored, like a webcam's: mirror once here.
  const mirror = defaultMirrorForSource(native ? 'webcam' : (provider?.kind ?? 'webrtc'));
  const tracking: BodyTracking = createBodyTracking(provider, {
    motion: options.positionSteering
      ? {
          mirror,
          config: {
            asideHoldMaxMs: Infinity,
            jumpEnter: 0.16,
            jumpQuickRise: 0.13,
            duckEnter: 0.35,
          },
        }
      : options.batting
        ? // A batter crouches over the bat for a long time: never measured again because of it.
          { mirror, batting: true, config: { heightHoldMaxMs: Infinity } }
        : options.dancing
          ? { mirror, dancing: true }
          : { mirror },
    playerLock: {
      ...(options.crowd ? crowdPlayerLock : {}),
      ...(options.protectPlayer ? { protectPlayer: true } : {}),
      ...(options.newPlayerId ? { newId: options.newPlayerId } : {}),
    },
    backendOptions,
    ...(phone ? { pipeline: phone } : native ? { pipeline: native } : {}),
  });
  let timer: ReturnType<typeof setInterval> | null = null;
  let stopped = false;
  let one = false;
  const followBat = options.batting === true && options.realBat !== false;
  const isStopped = (): boolean => stopped;

  function release(): void {
    if (native && followBat) nativeLink?.send({ t: 'bat', on: false });
    if (timer) clearInterval(timer);
    timer = null;
    tracking.stop();
    fpsMeter?.stop();
    // A phone provider belongs to the pairing connection; only stop what we created.
    if (owned) provider?.stop();
  }

  function stats(): TrackingStatsView {
    if (native) {
      const n = native.getNativeStats();
      return {
        trackingHz: n?.hz ?? 0,
        inferenceMs: n?.inferenceMs ?? 0,
        backend: n ? 'native' : null,
        ...(n
          ? {
              native: {
                delegate: n.delegate,
                delayP50Ms: n.delayP50Ms,
                delayP95Ms: n.delayP95Ms,
                width: n.sourceWidth,
                height: n.sourceHeight,
              },
            }
          : {}),
      };
    }
    const remote = phone?.getPhoneStats() ?? null;
    if (remote) {
      return {
        trackingHz: remote.hz,
        phoneFrame: { width: remote.sourceWidth, height: remote.sourceHeight },
        phoneJitterMs: remote.jitterMs,
        phoneStaleFrames: remote.staleFrames,
        inferenceMs: remote.inferenceMs,
        backend: remote.directShare >= 0.5 ? 'phone-direct' : 'phone',
      };
    }
    const { scheduler: s, fallbackReason } = tracking.getStats();
    if (!s) return { trackingHz: 0, inferenceMs: 0, backend: null };
    const p = (phone?.getProvider() ?? provider) as {
      pollingFallback?: boolean;
      delivery?: 'track' | 'rvfc' | 'polling';
    };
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
          sourceKind: phone ? 'webrtc' : (provider?.kind ?? 'webrtc'),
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
          if (provider) await provider.start();
        } catch (err) {
          if (!provider) throw err;
          const status = provider.getStatus();
          throw status.state === 'error' && status.error
            ? new WebcamTrackingError(mapCameraCode(status.error.code), status.error.message, {
                cause: err,
              })
            : new WebcamTrackingError('unknown', 'The camera could not be started.', {
                cause: err,
              });
        }
        if (provider && !owned) await waitForLive(provider, PHONE_FIRST_FRAME_MS);
        if (isStopped()) return;
        // The app also looks for a real bat then, on this device or on the phone it uses.
        if (native && followBat) nativeLink?.send({ t: 'bat', on: true });
        try {
          await tracking.start();
        } catch (err) {
          if (err instanceof WebcamTrackingError) throw err; // the app said what failed
          if (err instanceof PhoneNotReadyError) {
            throw new WebcamTrackingError(
              'connection_failed',
              'The phone did not send moves or video in time.',
              { cause: err },
            );
          }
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
    changePlayer: () => tracking.changePlayer(),
    findPlayer: () => tracking.findPlayer(),
    exportPlayer: () => tracking.exportPlayer(),
    restorePlayer: (player) => tracking.restorePlayer(player),
    setBattingSide: (side) => tracking.setBattingSide(side),
    followOne(): void {
      if (one) return;
      one = true;
      if (native) nativeLink?.send({ t: 'people', max: 1 });
    },
    lockPlayer: () => tracking.lockPlayer(),
    unlockPlayer: () => tracking.unlockPlayer(),
    getPlayerLock: () => tracking.getPlayerLock(),
    // In phone mode the phone sends no video while it tracks: no preview then.
    getVideoElement: () => (phone?.getProvider() ?? provider)?.getPreviewElement() ?? null,
    getStatsSnapshot: () => ({ left: EMPTY_HAND, right: EMPTY_HAND, stats: stats() }),
  };
}
