/** Body tracking on a real camera (webcam or the paired phone). Video stays on your own devices. */
import {
  TrackingInitError,
  createBodyTracking,
  createDetectionPipeline,
  crowdPlayerLock,
  defaultMirrorForSource,
  profileOptions,
  unmapDetectionFromRoi,
  type BodyDetection,
  type BodyFrame,
  type BodySide,
  type BodyState,
  type BodyTracking,
  type CalibrationReport,
  type ComfortRange,
  type DelegateMode,
  type FrameProvider,
  type FrameProviderStatus,
  type PlayerCalibration,
  type PlayerIdentity,
  type PlayerLockView,
  type PostureChoice,
  type TrackingProfile,
} from '@mp/motion-core';
import { getActiveConnection } from '../transport/activeConnection';
import { CameraRecovery, type CameraStatus } from './cameraRecovery';
import { knownDelegate, rememberDelegate } from './delegateMemory';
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
/** The app's own camera: silent for this long counts as stopped (its model may load again). */
const NATIVE_QUIET_MS = 4000;
const NATIVE_RESTART_MS = 6000;

/** The same few numbers for every camera, for the diagnostics panel; null where not known. */
export interface CameraLinkStats {
  /** Pictures a second the camera gives. */
  readonly cameraFps: number | null;
  /** To the paired phone and back, ms. */
  readonly roundTripMs: number | null;
  readonly route: 'direct' | 'server' | null;
  /** How often the camera, or the link to the phone, was lost. */
  readonly interruptions: number;
  /** ms since the newest reading arrived; Infinity before the first. */
  readonly readingAgeMs: number;
  /** Uneven arrival of a phone's readings, ms. */
  readonly jitterMs: number | null;
  /** Readings left out because they came too late. */
  readonly staleReadings: number | null;
  /** How bright the picture is, 0..1, where this page sees it. */
  readonly light: number | null;
}

export interface BodyCamera {
  /** Rejects with WebcamTrackingError. */
  start(): Promise<void>;
  /** Idempotent; stops tracking and releases a camera this created. */
  stop(): void;
  subscribe(listener: (frame: BodyFrame) => void): () => void;
  getState(): BodyState;
  /**
   * The camera after it has started: `lost` when it ends, falls silent or fails, with tries of its
   * own to get it back. The player, the lock and everything subscribed stay. A paired phone has the
   * pairing for this, so there it is always `ok`.
   */
  getCameraStatus(): CameraStatus;
  subscribeCameraStatus(listener: (status: CameraStatus) => void): () => void;
  /** "Try again" while the camera is lost. */
  retryCamera(): void;
  /** Measures the standing pose again; the player stays the same one. */
  recentre(): void;
  /** Forgets the player: the next person is a new one. */
  changePlayer(): void;
  /** Looks for the locked player anew, wherever they stand now ("Find me again"). */
  findPlayer(): void;
  /** Who the player is, to hand on to the next game's camera. In memory only. */
  exportPlayer(): PlayerIdentity | null;
  restorePlayer(player: PlayerIdentity): void;
  /** What was measured about them, for the same use. */
  exportCalibration(): PlayerCalibration | null;
  restoreCalibration(before: PlayerCalibration): void;
  /** What the camera makes of the player now. `dark`: the app says so. */
  getCalibration(dark?: boolean): CalibrationReport;
  /** From the warm-up. */
  teachRange(range: ComfortRange): void;
  choosePosture(posture: PostureChoice): void;
  /** Other settings while it runs; what the model itself needs counts from the next camera start. */
  setProfile(profile: TrackingProfile): void;
  getProfile(): TrackingProfile;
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
  linkStats(): CameraLinkStats;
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
    /** How the tracking is set up (default balanced). */
    profile?: TrackingProfile;
    posture?: PostureChoice;
    /** Nobody is there to press "Try again": a lost camera is looked for without end. */
    unattended?: boolean;
    /** Every body of every reading, before one player is chosen (two players, `lab/`). */
    onBodies?: (bodies: readonly BodyDetection[], timestampMs: number, arrivedMs: number) => void;
    /** How many people this page's own model looks for (2). The Android app finds two at most. */
    people?: number;
  } = {},
): BodyCamera {
  const delegateMode = options.delegate ?? 'auto';
  // In the app one body takes ~31 ms on the owner's laptop: 17 results/s alone, 29 with two.
  const parallelism = options.trackers ?? defaultTrackers(navigator.hardwareConcurrency);
  const model = `body ${parallelism}`;
  let profile = options.profile ?? 'balanced';
  const chosen = profileOptions(profile);
  const settings = options.people
    ? { ...chosen, tracking: { ...chosen.tracking, numPoses: options.people } }
    : chosen;
  const scheduler = { targetHz: settings.targetHz };
  let light: number | null = null;
  const backendOptions = {
    delegateMode,
    parallelism,
    // Measured in an earlier game of this visit: no second test in the first seconds of play.
    ...(delegateMode === 'auto' ? knownDelegate(model) : {}),
    // The shirt's coarse colour, read from the very picture the model saw, in every reading: the
    // live video has moved on by the time the result is here. The pixels go no farther.
    torsoColor: true,
    onLight: (v: number) => void (light = v),
  } as const;
  let phone: PhonePipeline<BodyDetection> | null = null;
  let native: NativePipeline | null = null;
  let fpsMeter: ReturnType<typeof createFpsMeter> | null = null;
  let provider: FrameProvider | null = null;
  // Inside the MoveNWow Android app, "this device's camera" is tracked by the app itself.
  const nativeLink = source === 'webcam' ? getNativeLink() : null;
  if (nativeLink) {
    const meter = createFpsMeter();
    fpsMeter = meter;
    native = createNativePipeline(nativeLink, { fps: () => meter.read() });
    native.setStaleMs(settings.staleMs);
  } else if (source === 'phone') {
    // The phone tracks by itself when it can and sends moves; otherwise this computer
    // tracks the phone's video. Throws NoPhoneConnectionError without a pairing.
    const conn = getActiveConnection();
    if (!conn || conn.pairing.getSnapshot().state === 'closed') throw new NoPhoneConnectionError();
    conn.setTrackingProfile?.(profile);
    phone = createPhonePipeline<BodyDetection>(conn, {
      task: 'body',
      decode: bodyDetectionsFromTrack,
      staleMs: settings.staleMs,
      createLocal: (p) =>
        createDetectionPipeline<BodyDetection>(p, {
          config: settings.tracking,
          task: 'body',
          // Round the player during a round, as for a camera of this computer's own.
          scheduler: {
            ...scheduler,
            roiProvider: () => tracking.getCrop(performance.now()),
            unmapRoi: unmapDetectionFromRoi,
          },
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
    config: settings.tracking,
    scheduler,
    motion: {
      mirror,
      ...(options.batting ? { batting: true } : options.dancing ? { dancing: true } : {}),
      // The profile's part, and over it what the kind of game needs.
      config: {
        ...settings.body,
        ...(options.positionSteering
          ? { asideHoldMaxMs: Infinity, jumpEnter: 0.16, jumpQuickRise: 0.13, duckEnter: 0.35 }
          : // A batter crouches over the bat for a long time: never measured again because of it.
            options.batting
            ? { heightHoldMaxMs: Infinity }
            : {}),
      },
    },
    playerLock: {
      ...(options.crowd ? crowdPlayerLock : {}),
      ...(options.protectPlayer ? { protectPlayer: true } : {}),
      ...(options.newPlayerId ? { newId: options.newPlayerId } : {}),
    },
    backendOptions,
    ...(options.onBodies ? { onBodies: options.onBodies } : {}),
    ...(phone ? { pipeline: phone } : native ? { pipeline: native } : {}),
  });
  if (options.posture && options.posture !== 'auto') tracking.choosePosture(options.posture);
  let timer: ReturnType<typeof setInterval> | null = null;
  let stopped = false;
  let one = false;
  const followBat = options.batting === true && options.realBat !== false;
  const isStopped = (): boolean => stopped;
  const hidden = (): boolean => typeof document !== 'undefined' && document.hidden;

  const recovery = new CameraRecovery({
    restart: () => (native ? native.restart() : reopen()),
    codeOf: (err) => (err instanceof WebcamTrackingError ? err.code : 'unknown'),
    forever: () => options.unattended === true,
    hidden,
  });
  const watched: (() => void)[] = [];

  /** The same provider with a new camera stream: the model and the player lock just wait. */
  async function reopen(): Promise<void> {
    provider?.stop();
    try {
      await provider?.start();
    } catch (err) {
      throw providerError(err);
    }
  }

  function providerError(cause: unknown): WebcamTrackingError {
    const status = provider?.getStatus();
    return status?.state === 'error' && status.error
      ? new WebcamTrackingError(mapCameraCode(status.error.code), status.error.message, { cause })
      : new WebcamTrackingError('unknown', 'The camera could not be started.', { cause });
  }

  /** From the first picture on: what the camera says later. */
  function watchCamera(): void {
    if (native) {
      watched.push(
        native.subscribeTrouble((err) =>
          err ? recovery.lost('error', err.code) : recovery.back(),
        ),
      );
    } else if (owned && provider) {
      const look = (s: FrameProviderStatus): void => {
        if (s.state === 'live') recovery.back();
        else if (s.state === 'ended') recovery.lost('ended');
        else if (s.state === 'stalled' && !hidden()) recovery.lost('stalled');
        else if (s.state === 'error')
          recovery.lost('error', s.error ? mapCameraCode(s.error.code) : 'unknown');
      };
      watched.push(provider.subscribeStatus(look));
      // It may have gone while the model was loading, and says so only once.
      look(provider.getStatus());
      // The plug is back in: no need to wait for the next try.
      const devices = navigator.mediaDevices as MediaDevices | undefined;
      const plugged = (): void => recovery.retry();
      devices?.addEventListener?.('devicechange', plugged);
      watched.push(() => devices?.removeEventListener?.('devicechange', plugged));
    }
  }

  let hiddenAt = -Infinity;
  /** What nobody reports: a camera that fell silent while the page was hidden, or in the app. */
  function watchSilence(now: number): void {
    if (hidden()) hiddenAt = now;
    if (now - hiddenAt < NATIVE_QUIET_MS) return; // pictures start again by themselves
    if (owned && provider?.getStatus().state === 'stalled') recovery.lost('stalled');
    if (!native) return;
    // The app's poses come for every picture, also without a body in it.
    if (native.quietMs() <= NATIVE_QUIET_MS) {
      if (recovery.getStatus().reason === 'stalled') recovery.back();
    } else if (native.getNativeStats()?.delegate !== 'phone') {
      recovery.lost('stalled', null, NATIVE_RESTART_MS);
    }
  }

  let readingAt = -Infinity;
  const offReadings = tracking.subscribe(() => (readingAt = performance.now()));
  function linkStats(): CameraLinkStats {
    const remote = phone ? (getActiveConnection()?.linkStats() ?? null) : null;
    const local = tracking.getStats().scheduler;
    return {
      cameraFps: local?.inputHz ?? remote?.cameraFps ?? null,
      roundTripMs: remote?.roundTripMs ?? null,
      route: remote?.route ?? null,
      interruptions: remote?.interruptions ?? recovery.getStatus().interruptions,
      readingAgeMs: performance.now() - readingAt,
      jitterMs: phone?.getPhoneStats()?.jitterMs ?? null,
      staleReadings:
        phone?.getPhoneStats()?.staleFrames ?? native?.getNativeStats()?.staleFrames ?? null,
      light,
    };
  }

  function release(): void {
    recovery.stop();
    offReadings();
    for (const u of watched.splice(0)) u();
    if (delegateMode === 'auto') rememberDelegate(model, tracking.getStats().scheduler);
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
          throw providerError(err);
        }
        if (provider && !owned) await waitForLive(provider, PHONE_FIRST_FRAME_MS);
        if (isStopped()) return;
        // The app keeps its tracker between games: one that had to look for one person only on a
        // slow spell finds both again from here.
        if (native) nativeLink?.send({ t: 'people', max: 2 });
        if (native) nativeLink?.send({ t: 'profile', name: profile });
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
        if (isStopped()) return;
        watchCamera();
        timer = setInterval(() => {
          tracking.tick(performance.now());
          watchSilence(performance.now());
        }, TICK_MS);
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
    getCameraStatus: () => recovery.getStatus(),
    subscribeCameraStatus: (listener) => recovery.subscribe(listener),
    retryCamera: () => recovery.retry(),
    recentre: () => tracking.recentre(),
    changePlayer: () => tracking.changePlayer(),
    findPlayer: () => tracking.findPlayer(),
    exportPlayer: () => tracking.exportPlayer(),
    restorePlayer: (player) => tracking.restorePlayer(player),
    exportCalibration: () => tracking.exportCalibration(),
    restoreCalibration: (before) => tracking.restoreCalibration(before),
    getCalibration(dark = false): CalibrationReport {
      const s = linkStats();
      return tracking.getCalibration({
        light: s.light,
        dark,
        readingsPerSecond: stats().trackingHz,
        roundTripMs: s.roundTripMs,
        jitterMs: s.jitterMs,
        readingAgeMs: Number.isFinite(s.readingAgeMs) ? s.readingAgeMs : null,
        remote: source === 'phone' || native?.getNativeStats()?.delegate === 'phone',
      });
    },
    teachRange: (range) => tracking.teachRange(range),
    choosePosture: (posture) => tracking.choosePosture(posture),
    setProfile(next): void {
      if (next === profile || stopped) return;
      profile = next;
      const s = profileOptions(next);
      tracking.setBodyConfig(s.body);
      native?.setStaleMs(s.staleMs);
      phone?.setStaleMs(s.staleMs);
    },
    getProfile: () => profile,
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
    linkStats,
    getStatsSnapshot: () => ({ left: EMPTY_HAND, right: EMPTY_HAND, stats: stats() }),
  };
}
