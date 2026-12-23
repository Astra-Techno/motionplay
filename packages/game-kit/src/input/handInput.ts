/**
 * Pure-ish bridge from motion-core `TrackingFrame`s to per-hand game input:
 * calibration (default profile) -> One Euro aim filter + prediction, plus the
 * gesture FSM for fist/open state. No camera, no DOM; time is injected.
 */
import {
  HAND_IDS,
  GestureFSM,
  createAimPipeline,
  defaultMotionConfig,
  toGestureSample,
  type AimPipeline,
  type CalibrationProfile,
  type HandId,
  type HandSample,
  type HandTrackingState,
  type InputEvent,
  type TrackingFrame,
  type TrackingStats,
} from '@mp/motion-core';

export type HandShapeName = 'open' | 'fist' | 'ambiguous' | 'none';
export type GestureStateName = 'LOST' | 'NEUTRAL' | 'READY' | 'CHARGING' | 'FIRED_COOLDOWN';

export interface HandView {
  /** A fresh, tracked hand is visible. */
  readonly present: boolean;
  readonly tracking: HandTrackingState;
  /** Filtered aim in logical 1280x720 coordinates (last valid one while not present). */
  readonly aim: { readonly x: number; readonly y: number } | null;
  readonly predicted: { readonly x: number; readonly y: number } | null;
  /** Capture time of the aim sample (monotonic ms); absent for scripted hands. */
  readonly sampledAt?: number | undefined;
  /** Debounced hand shape (open palm, fist). */
  readonly shape: HandShapeName;
  /** Gesture FSM state. */
  readonly gesture: GestureStateName;
}

/** Extra numbers for the diagnostics HUD (camera/tracker/mapping); absent in mock mode. */
export interface TrackingDiagnostics {
  readonly scheduler: TrackingStats;
  /** Why GPU/worker was not used, if a fallback happened. */
  readonly fallbackReason: string | null;
  /** True once frame delivery fell back from requestVideoFrameCallback to polling. */
  readonly pollingFallback: boolean;
  /** How frames reach the tracker: read from the track, or via the video element. */
  readonly delivery?: 'track' | 'rvfc' | 'polling' | undefined;
  /** Mapping in use: source orientation/aspect, source kind, mirror, whether a saved reach applies. */
  readonly mapping: {
    readonly orientation: 'portrait' | 'landscape';
    readonly aspect: number;
    readonly sourceKind: string;
    readonly mirror: boolean;
    readonly reach: boolean;
  };
}

export interface TrackingStatsView {
  readonly phoneFrame?: { readonly width: number; readonly height: number };
  readonly phoneJitterMs?: number;
  readonly phoneStaleFrames?: number;
  readonly trackingHz: number;
  readonly inferenceMs: number;
  /**
   * Where inference runs; null before tracking started or in mock mode. `phone-direct`: the
   * phone tracks and most results come straight over the WebRTC data channel, not the server.
   */
  readonly backend?: 'worker' | 'main' | 'phone' | 'phone-direct' | 'native' | null;
  /** Inside the Android app: its GPU/CPU choice and camera-to-game delay. */
  readonly native?: {
    readonly delegate: string | null;
    readonly delayP50Ms: number;
    readonly delayP95Ms: number;
    readonly width: number;
    readonly height: number;
  };
  readonly diag?: TrackingDiagnostics;
}

export interface HandsSnapshot {
  readonly left: HandView;
  readonly right: HandView;
  readonly stats: TrackingStatsView;
}

export const EMPTY_HAND: HandView = {
  present: false,
  tracking: 'lost',
  aim: null,
  predicted: null,
  shape: 'none',
  gesture: 'LOST',
};

export interface HandInput {
  /** Feed one inference result. */
  process(frame: TrackingFrame): void;
  /** Detect staleness/loss when frames stop arriving. */
  tick(): void;
  reset(): void;
  /** Swap the calibration profile (aspect change, reach fit); resets the hands. */
  setProfile(profile: CalibrationProfile): void;
  getSnapshot(stats: TrackingStatsView): HandsSnapshot;
}

export function createHandInput(profile: CalibrationProfile, now: () => number): HandInput {
  const aim: AimPipeline = createAimPipeline({ profile, now });
  const fsm = new GestureFSM({
    instanceId: 'playground',
    config: defaultMotionConfig,
  });
  const lastAim: Record<HandId, { x: number; y: number } | null> = { left: null, right: null };
  const lastSampledAt: Record<HandId, number | undefined> = { left: undefined, right: undefined };
  const lastPredicted: Record<HandId, { x: number; y: number } | null> = {
    left: null,
    right: null,
  };

  function apply(events: readonly InputEvent[], frame: TrackingFrame | null): void {
    for (const e of events) {
      if (e.kind === 'tracking') {
        if (e.status.state !== 'tracked') {
          fsm.invalidate(e.status.handId, e.status.state, e.status.timestampMs);
        }
      } else if (e.kind === 'aim') {
        const s = e.sample;
        lastAim[s.handId] = { x: s.x, y: s.y };
        lastSampledAt[s.handId] = s.timestampMs;
        lastPredicted[s.handId] =
          s.valid && s.predicted ? { x: s.predicted.x, y: s.predicted.y } : null;
        if (!s.valid || !frame) continue;
        const hand: HandSample | undefined = frame.hands.find((h) => h.id === s.handId);
        if (hand) fsm.update(toGestureSample(hand, { x: s.x, y: s.y }, true));
      }
    }
  }

  function view(id: HandId): HandView {
    const state = aim.getState(id);
    const present = state === 'tracked';
    const a = lastAim[id];
    if (!a) return EMPTY_HAND;
    const dbg = fsm.getDebugState(id);
    return {
      present,
      tracking: state,
      aim: a,
      predicted: present ? lastPredicted[id] : null,
      sampledAt: lastSampledAt[id],
      shape: present ? (dbg.lastClass ?? 'none') : 'none',
      gesture: dbg.state,
    };
  }

  return {
    process(frame): void {
      apply(aim.process(frame), frame);
      fsm.setStaleAfterMs(aim.getStaleAfterMs());
    },
    tick(): void {
      const t = now();
      apply(aim.tick(t), null);
      fsm.tick(t);
    },
    setProfile(profile): void {
      aim.setProfile(profile);
      fsm.reset(now());
      for (const id of HAND_IDS) {
        lastAim[id] = null;
        lastPredicted[id] = null;
        lastSampledAt[id] = undefined;
      }
    },
    reset(): void {
      aim.reset();
      fsm.reset(now());
      for (const id of HAND_IDS) {
        lastAim[id] = null;
        lastPredicted[id] = null;
        lastSampledAt[id] = undefined;
      }
    },
    getSnapshot(stats): HandsSnapshot {
      return { left: view('left'), right: view('right'), stats };
    },
  };
}
