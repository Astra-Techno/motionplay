/// <reference lib="dom" />
/**
 * Contracts for motion-core: hands, frames, calibration and the input stream.
 * Types (plus a few tiny pure helpers) only.
 *
 * Conventions
 * - Space: gameplay uses the logical 1280x720 space (origin top-left, +y down).
 *   CSS/device pixels are never used for gameplay or collision. Camera data is
 *   in normalized source-image coordinates until calibration maps it.
 * - Time: the input pipeline uses monotonic `TimestampMs` (performance.now).
 * - Everything crossing a module boundary is readonly.
 */

/** Width of the logical game space. All gameplay maths uses this space. */
export const LOGICAL_WIDTH = 1280;
/** Height of the logical game space. */
export const LOGICAL_HEIGHT = 720;

/**
 * A point or vector. Unless a field says otherwise it is in logical game
 * coordinates: origin top-left, +x right, +y down, x in [0, 1280], y in [0, 720].
 * CSS pixels and device pixels are never used for gameplay or collision.
 */
export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

// ---------------------------------------------------------------------------
// Normalized camera space
// ---------------------------------------------------------------------------

/**
 * A coordinate normalized to the camera source frame: 0 = left/top edge,
 * 1 = right/bottom edge of the *unmirrored* source image. Values may fall
 * slightly outside [0, 1] when a landmark is extrapolated off-frame.
 */
export type NormalizedCoord = number;

/** A 2D point in normalized camera space. */
export interface NormalizedPoint {
  readonly x: NormalizedCoord;
  readonly y: NormalizedCoord;
}

/**
 * A hand landmark in normalized camera space. `z` is depth relative to the
 * wrist in roughly the same scale as `x` (smaller = closer to the camera);
 * it is noisy and must only be used for tolerant cues.
 */
export interface Landmark extends NormalizedPoint {
  readonly z: number;
}

// ---------------------------------------------------------------------------
// Time
// ---------------------------------------------------------------------------

/**
 * Monotonic timestamp in milliseconds on the `performance.now()` timeline of
 * the desktop page. Never `Date.now()`; never compared across devices.
 * Input-pipeline thresholds (debounce, stale, loss) use this clock.
 */
export type TimestampMs = number;

/** A duration in milliseconds. */
export type DurationMs = number;

// ---------------------------------------------------------------------------
// IDs
// ---------------------------------------------------------------------------

/**
 * Globally unique ID of a discrete input event, used for exactly-once
 * processing. Format: `<providerInstanceId>:<sequence>`.
 */
export type GestureEventId = string;

/** Builds a {@link GestureEventId}. `sequence` must increase by one per event. */
export function makeGestureEventId(providerInstanceId: string, sequence: number): GestureEventId {
  return `${providerInstanceId}:${sequence}`;
}

// ---------------------------------------------------------------------------
// Small pure helpers
// ---------------------------------------------------------------------------

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/** Clamps to [0, 1]; NaN maps to 0. */
export function clamp01(value: number): number {
  return value > 0 ? (value < 1 ? value : 1) : 0;
}

/** Linear interpolation with `t` clamped to [0, 1]. */
export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * clamp01(t);
}

/** Call to stop receiving callbacks. Idempotent. */
export type Unsubscribe = () => void;

// ===========================================================================
// Hands
// ===========================================================================

/**
 * Stable identity of a player hand: the player's *physical* left or right
 * hand, as resolved by `tracking/identity` (model handedness corrected for
 * mirroring, plus nearest-wrist association across frames).
 *
 * Chosen over numeric track IDs because there is one player with at most two
 * hands: calibration, HUD charge indicators and gesture state are all keyed
 * per physical hand and must survive loss/reacquisition, which a track counter
 * does not. Continuity of a *track* is expressed separately by
 * {@link HandSample.generation}.
 */
export type HandId = 'left' | 'right';
export const HAND_IDS: readonly HandId[] = ['left', 'right'];

export const HAND_LANDMARK_COUNT = 21;

/** MediaPipe hand landmark indices. */
export const HAND_LANDMARK = {
  WRIST: 0,
  THUMB_CMC: 1,
  THUMB_MCP: 2,
  THUMB_IP: 3,
  THUMB_TIP: 4,
  INDEX_MCP: 5,
  INDEX_PIP: 6,
  INDEX_DIP: 7,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  MIDDLE_PIP: 10,
  MIDDLE_DIP: 11,
  MIDDLE_TIP: 12,
  RING_MCP: 13,
  RING_PIP: 14,
  RING_DIP: 15,
  RING_TIP: 16,
  PINKY_MCP: 17,
  PINKY_PIP: 18,
  PINKY_DIP: 19,
  PINKY_TIP: 20,
} as const;

/** Landmarks averaged for the palm centre (blueprint §6.4). */
export const PALM_CENTER_LANDMARKS = [0, 5, 9, 13, 17] as const;

/** Exactly 21 landmarks; a tuple so literal indices are non-undefined. */
// prettier-ignore
export type HandLandmarks = readonly [
  Landmark, Landmark, Landmark, Landmark, Landmark, Landmark, Landmark,
  Landmark, Landmark, Landmark, Landmark, Landmark, Landmark, Landmark,
  Landmark, Landmark, Landmark, Landmark, Landmark, Landmark, Landmark,
];

export function isHandLandmarks(value: readonly Landmark[]): value is HandLandmarks {
  return value.length === HAND_LANDMARK_COUNT;
}

/** Handedness label exactly as the model reported it (before mirror correction). */
export type ModelHandedness = 'Left' | 'Right';

/**
 * One detected hand in one frame, before identity assignment. Produced by
 * `tracking/handLandmarker`.
 */
export interface HandDetection {
  /** Capture time of the frame this was inferred from. */
  readonly timestampMs: TimestampMs;
  /**
   * Normalized to the *unmirrored* source image (x right, y down, 0..1).
   * Mirroring is applied exactly once, in calibration mapping — never here.
   */
  readonly landmarks: HandLandmarks;
  /** Metric, wrist-relative landmarks if the model provides them. */
  readonly worldLandmarks?: HandLandmarks;
  /** Raw model label. Do not use as identity; see {@link HandId}. */
  readonly handedness: ModelHandedness;
  /**
   * Score 0..1 of the handedness classification — the only per-hand score the
   * model exposes. There is no per-landmark confidence.
   */
  readonly confidence: number;
  /** Dimensions of the source frame the landmarks are normalized to. */
  readonly sourceWidth: number;
  readonly sourceHeight: number;
}

/**
 * A detection with a resolved identity. Produced by `tracking/identity`,
 * consumed by calibration, aim filter and gesture FSM.
 */
export interface HandSample extends HandDetection {
  readonly id: HandId;
  /**
   * Track generation for this `id`. Increments whenever the track is
   * (re)acquired or identity became ambiguous (crossing/occlusion). Consumers
   * must treat a changed generation as a brand-new hand: reset smoothing and
   * gesture state, never carry charge across.
   */
  readonly generation: number;
}

/** Result of one inference pass. `hands` holds at most one sample per HandId. */
export interface TrackingFrame {
  readonly frameId: number;
  readonly sourceId: string;
  /** Capture time of the frame. */
  readonly timestampMs: TimestampMs;
  /** Inference duration, for the debug overlay. */
  readonly inferenceMs: DurationMs;
  readonly hands: readonly HandSample[];
}

// ===========================================================================
// Frames
// ===========================================================================

export type FrameSourceKind = 'webrtc' | 'webcam' | 'mock';

/** Pixel source usable with `createImageBitmap`/MediaPipe/canvas. */
export type FrameImageSource =
  HTMLVideoElement | HTMLCanvasElement | OffscreenCanvas | ImageBitmap | VideoFrame;

export interface VideoFrameSample {
  /** Strictly increasing per provider instance. */
  readonly frameId: number;
  /** Presentation/capture time on the performance.now timeline. */
  readonly timestampMs: TimestampMs;
  /** Actual pixel dimensions of this frame (may change mid-stream). */
  readonly sourceWidth: number;
  readonly sourceHeight: number;
  /** See {@link FrameProvider.sourceId}. */
  readonly sourceId: string;
  /**
   * Borrowed: valid only during the listener call. Copy synchronously
   * (e.g. `createImageBitmap`) to keep it; never store or close it.
   */
  readonly image: FrameImageSource;
}

export type FrameProviderState = 'idle' | 'starting' | 'live' | 'stalled' | 'ended' | 'error';

export type FrameProviderErrorCode =
  'permission_denied' | 'no_camera' | 'insecure_context' | 'connection_failed' | 'unknown';

export interface FrameProviderStatus {
  readonly state: FrameProviderState;
  /** Set when `state` is 'error'. */
  readonly error?: { readonly code: FrameProviderErrorCode; readonly message: string };
}

/**
 * A source of live video frames (phone over WebRTC, local webcam, or a mock).
 * Implementations own the video element and frame callback
 * (requestVideoFrameCallback, falling back to rAF). Throttling, dropping and
 * the one-inference-in-flight rule belong to `tracking/frameScheduler`.
 */
export interface FrameProvider {
  readonly kind: FrameSourceKind;
  /**
   * Stable identity of the camera/source, used to decide whether a stored
   * calibration still applies. Must be deterministic across sessions for the
   * same physical setup (e.g. `webcam:<deviceId>`, `webrtc:phone`) and change
   * when the camera changes. Empty string until known.
   */
  readonly sourceId: string;
  /** Resolves once frames flow; rejects on failure (status carries the code). */
  start(): Promise<void>;
  /** Releases tracks, elements and callbacks. Idempotent; restartable. */
  stop(): void;
  /** One call per new video frame while 'live'. */
  subscribe(listener: (frame: VideoFrameSample) => void): Unsubscribe;
  getStatus(): FrameProviderStatus;
  subscribeStatus(listener: (status: FrameProviderStatus) => void): Unsubscribe;
  /** For optional preview and the debug overlay; null if none. */
  getPreviewElement(): HTMLVideoElement | null;
}

// ===========================================================================
// Calibration
// ===========================================================================

/** Comfortable reach of one hand's palm centre in normalized source coords. */
export interface HandBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

/**
 * Optional affine fit from normalized (post-mirror) palm position to logical
 * coordinates: x' = a*x + b*y + c, y' = d*x + e*y + f.
 */
export type AffineCoefficients = readonly [
  a: number,
  b: number,
  c: number,
  d: number,
  e: number,
  f: number,
];

export interface HandCalibration {
  readonly bounds: HandBounds;
  /** Used only if its residual passed the check; otherwise min/max mapping. */
  readonly affine?: AffineCoefficients;
}

/** Persisted (versioned, validated on read). Contains no video or landmarks. */
export interface CalibrationProfile {
  readonly version: 1;
  /** Must equal the active {@link FrameProvider.sourceId} to be reused. */
  readonly sourceId: string;
  /** sourceWidth / sourceHeight at calibration time. */
  readonly sourceAspect: number;
  /** True if x is flipped (x -> 1 - x) when mapping to the screen. */
  readonly mirror: boolean;
  readonly hands: Readonly<Record<HandId, HandCalibration | null>>;
}

// ===========================================================================
// Input
// ===========================================================================

/**
 * Smoothed, calibrated aim for one hand in logical coordinates (clamped to
 * the arena). When `valid` is false, x/y hold the last valid position for
 * display only and must never be used to fire.
 */
export interface AimSample {
  readonly handId: HandId;
  readonly x: number;
  readonly y: number;
  readonly valid: boolean;
  readonly timestampMs: TimestampMs;
  /**
   * Short look-ahead of (x, y) (see `predict.ts`), clamped to the arena. Present
   * only on valid samples from the aim pipeline when prediction is enabled.
   * Equals (x, y) for a still hand. Use for reticle/cursor display; x/y stay the
   * un-predicted filtered position.
   */
  readonly predicted?: Vec2;
}

export type GestureEventType = 'charge_start' | 'charge_cancel' | 'release';

export type ChargeCancelReason =
  /** Tracking lost or identity became ambiguous. */
  | 'lost'
  /** No fresh sample within the stale threshold. */
  | 'stale'
  /** Classification stayed ambiguous past the hold window. */
  | 'ambiguous'
  /** Opened before the minimum charge time. */
  | 'too_short'
  /** `InputProvider.reset()` (pause, resume, reconnect, calibration) or stop. */
  | 'reset';

interface GestureEventBase {
  /** Unique across the app's lifetime; consumers dedupe on it. */
  readonly id: GestureEventId;
  readonly handId: HandId;
  readonly timestampMs: TimestampMs;
}

/** Stable fist while READY. Starts charge glow/sound. */
export interface ChargeStartEvent extends GestureEventBase {
  readonly type: 'charge_start';
  /** Aim at the moment charging began, if valid. */
  readonly aim: Vec2 | null;
  readonly charge: 0;
}

/** The open charge ended without a shot. Nothing may fire. */
export interface ChargeCancelEvent extends GestureEventBase {
  readonly type: 'charge_cancel';
  readonly aim: null;
  /** Charge reached when cancelled (informational). */
  readonly charge: number;
  readonly reason: ChargeCancelReason;
}

/** Stable open palm with valid, fresh aim while CHARGING. Fires one shot. */
export interface ReleaseEvent extends GestureEventBase {
  readonly type: 'release';
  /** Aim frozen at release, logical coordinates. Always valid. */
  readonly aim: Vec2;
  /** Charge fraction 0..1 (elapsed / fullChargeMs, clamped). Authoritative for cost and damage. */
  readonly charge: number;
}

/**
 * Discrete, exactly-once input. Per hand the sequence is strictly
 * `charge_start` then exactly one of `release` | `charge_cancel`. A provider
 * never emits `release` without an open `charge_start`, never after loss, and
 * never repeats one while the palm stays open.
 */
export type GestureEvent = ChargeStartEvent | ChargeCancelEvent | ReleaseEvent;

export type HandTrackingState =
  /** Fresh samples are arriving. */
  | 'tracked'
  /** Newest sample is older than the stale threshold; input invalid. */
  | 'stale'
  /** No hand, or identity invalidated. Initial state of every hand. */
  | 'lost';

/** Emitted on every change of a hand's tracking state. */
export interface TrackingStatus {
  readonly handId: HandId;
  readonly state: HandTrackingState;
  readonly timestampMs: TimestampMs;
}

/** The single input stream. Mouse and camera providers emit the same shape. */
export type InputEvent =
  | { readonly kind: 'aim'; readonly sample: AimSample }
  | { readonly kind: 'gesture'; readonly event: GestureEvent }
  | { readonly kind: 'tracking'; readonly status: TrackingStatus };

export type InputListener = (event: InputEvent) => void;

export type InputProviderKind = 'mouse' | 'camera';

/**
 * Produces the input stream. Contract:
 * - Events are delivered synchronously, in non-decreasing timestamp order,
 *   exactly once per subscriber.
 * - For a hand going invalid, the order is `charge_cancel` (if charging),
 *   then `tracking`, then `aim` with `valid: false`.
 * - `stop()` and `reset()` cancel open charges (reason 'reset') before
 *   returning; no event is emitted after `stop()` returns.
 * - A hand that was never tracked emits nothing.
 */
export interface InputProvider {
  readonly kind: InputProviderKind;
  start(): Promise<void>;
  /** Idempotent. Removes all DOM listeners / upstream subscriptions. */
  stop(): void;
  subscribe(listener: InputListener): Unsubscribe;
  /**
   * Cancels any open charge and returns every gesture FSM to its un-armed
   * state, so a new shot needs a fresh neutral -> fist -> open sequence.
   * Call on pause, resume, reconnect and calibration.
   */
  reset(): void;
}
