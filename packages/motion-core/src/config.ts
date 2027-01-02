/**
 * motion-core tunables, in one place. Every tracking/calibration/aim/gesture
 * module takes its config by parameter and defaults to `defaultMotionConfig`.
 * Values are carried over from the proven ironman (Energy Defender) config;
 * "spec" values come from its blueprint, "initial"/"tuned" ones are playtest
 * starting points.
 *
 * Units: distances in logical pixels (1280x720 space), speeds in logical
 * px/s, durations in milliseconds unless the name says Seconds.
 */
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './types';
import type { HandBounds, HandId, Vec2 } from './types';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Range {
  readonly min: number;
  readonly max: number;
}

export interface Rect {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

export interface TrackingConfig {
  readonly numHands: number;
  /**
   * Bodies the pose model looks for at once. More than one lets the game keep following the
   * player while someone else is in the picture (see `body/playerLock.ts`); each extra one costs
   * model time, and while fewer people are in view the model keeps searching for them.
   */
  readonly numPoses: number;
  readonly minDetectionConfidence: number;
  readonly minPresenceConfidence: number;
  readonly minTrackingConfidence: number;
  readonly inferenceWidth: number;
  readonly inferenceHeight: number;
  /** The rate wanted (`max`) and the least worth asking for; a slow machine still goes down to 10. */
  readonly inferenceHz: Range;
  /** Frames older than this (measured from their arrival) when inference could start are dropped. */
  readonly maxFrameAgeMs: number;
  /** A detect that has not settled after this long is abandoned (stall guard). */
  readonly detectTimeoutMs: number;
  /** Same, for the very first detect (GPU shader compilation can take many seconds). */
  readonly firstDetectTimeoutMs: number;
  /** This many consecutive timeouts/errors restart the tracking backend. */
  readonly maxConsecutiveFailures: number;
  /** Newest sample older than this => hand 'stale', input invalid. */
  readonly staleAfterMs: number;
  /** No valid sample for this long => hand 'lost'. */
  readonly lostAfterMs: number;
  /** Every active hand lost for this long => session pauses. */
  readonly pauseAfterAllLostMs: number;
  /** Stable neutral hand required before input is accepted after loss. */
  readonly reacquireStableMs: number;
}

export interface CalibrationConfig {
  /** Stable sampling window per target; medians are taken over it. */
  readonly sampleWindowMs: number;
  readonly minConfidence: number;
  /** Max palm movement (normalized) within the window to count as stable. */
  readonly maxJitter: number;
  /** Reject a hand whose reach spans less than this (normalized). */
  readonly minRangeX: number;
  readonly minRangeY: number;
  /** Affine fit is used only if its RMS residual is below this. */
  readonly affineMaxResidualPx: number;
  /** Centre then four corners, in logical coordinates. */
  readonly targets: readonly Vec2[];
  /**
   * Reach used when the source has no saved calibration (calibration is
   * optional). Per hand, in mirrored normalized source coordinates (0..1,
   * after x -> 1 - x), mapped min/max onto the arena. Landscape (aspect >= 0.95) framing.
   */
  readonly defaultBounds: Readonly<Record<HandId, HandBounds>>;
  /** Same for a portrait (tall) source, e.g. a phone held upright. */
  readonly defaultBoundsPortrait: Readonly<Record<HandId, HandBounds>>;
  /** "Fit to my reach": share of the observed range trimmed off each end so edges are comfortable. */
  readonly reachMargin: number;
  /** "Fit to my reach": how long each of the two poses is held (ms of visible hands). */
  readonly reachPhaseMs: number;
  /** "Fit to my reach": get-ready countdown before each pose (samples are ignored meanwhile). */
  readonly reachLeadInMs: number;
  /** "Fit to my reach": a pose gives up (hands_not_seen) after this long without enough both-hands time. */
  readonly reachCaptureMaxMs: number;
}

/**
 * One Euro filter parameters (Casiez, Roussel, Vogel 2012). Cutoff frequency
 * fc = minCutoffHz + beta * |filtered speed|: low cutoff removes jitter when the
 * hand is slow, the speed term opens the filter up (less lag) when it moves fast.
 */
export interface OneEuroConfig {
  /** Cutoff (Hz) at zero speed. Lower = smoother and laggier when still. */
  readonly minCutoffHz: number;
  /** Speed coefficient, in Hz per (logical px/s). Higher = less lag when moving fast. */
  readonly beta: number;
  /** Cutoff (Hz) for the speed (derivative) estimate. */
  readonly dCutoffHz: number;
}

export interface AimConfig {
  /** One Euro smoothing of the mapped aim position. */
  readonly oneEuro: OneEuroConfig;
  /** Aim moves smaller than this are ignored. */
  readonly deadZonePx: number;
  /** Multiplier on mapped displacement from the arena centre. */
  readonly sensitivity: number;
  /** Look-ahead applied to the filtered position to hide pipeline latency (ms). 0 disables. */
  readonly predictMs: number;
  /** The prediction offset is never longer than this (logical px). */
  readonly predictMaxPx: number;
  /** Prediction is off below this filtered speed (logical px/s), so a still hand never drifts. */
  readonly predictMinSpeedPxPerS: number;
}

export interface GestureConfig {
  readonly stableFistMs: number;
  readonly stableOpenMs: number;
  /** A release earlier than this fires a basic (charge 0) shot; later ones charge up. */
  readonly minChargeMs: number;
  /** Charge fraction = clamp(elapsed / fullChargeMs, 0, 1). */
  readonly fullChargeMs: number;
  readonly cooldownMs: number;
  /** Stable neutral required before READY (initially and after cooldown). */
  readonly neutralRearmMs: number;
  /** Ambiguous classification is held this long, then the charge cancels. */
  readonly ambiguousHoldMs: number;
  /**
   * Finger-extension score thresholds (0 = fully curled, 1 = fully extended,
   * averaged over the four non-thumb fingers). Separate enter/exit values
   * give hysteresis.
   */
  readonly openEnter: number;
  readonly openExit: number;
  readonly fistEnter: number;
  readonly fistExit: number;
  /** Optional "open after neutral fires a basic shot" mode. */
  readonly basicOpenFireEnabled: boolean;
  /**
   * Continuous fire: an armed, stable open palm fires a basic shot every
   * `autoFireIntervalMs`; a fist stops it (and charges a power shot).
   */
  readonly autoFireEnabled: boolean;
  readonly autoFireIntervalMs: number;
  /** Roadmap slot: window for arbitrating a two-hand combined blast. */
  readonly combinedBlastWindowMs: number;
  readonly combinedBlastEnabled: boolean;
}

export interface MotionConfig {
  readonly tracking: TrackingConfig;
  readonly calibration: CalibrationConfig;
  readonly aim: AimConfig;
  readonly gesture: GestureConfig;
}

// ---------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/** Corner calibration targets sit this far inside the arena edge. */
const CALIBRATION_INSET_X = LOGICAL_WIDTH * 0.1;
const CALIBRATION_INSET_Y = LOGICAL_HEIGHT * 0.1;

export const defaultMotionConfig: MotionConfig = deepFreeze<MotionConfig>({
  tracking: {
    numHands: 2, // spec
    numPoses: 2, // owner request 2026-12-20: the player plus one passer-by, so focus stays on the player
    minDetectionConfidence: 0.3, // lowered from spec 0.6 — phone WebRTC in low light needs it
    minPresenceConfidence: 0.3, // lowered from spec 0.6
    minTrackingConfidence: 0.3, // lowered from spec 0.6
    inferenceWidth: 640, // spec
    inferenceHeight: 360, // spec; 4:3 sources fit inside, never upscaled
    inferenceHz: { min: 15, max: 30 }, // owner request 2026-12-05 (spec max 25): match a 30 fps camera for faster response
    maxFrameAgeMs: 250, // drop frames already stale before inference
    detectTimeoutMs: 1500, // stall guard: abandon a detect that never settles
    firstDetectTimeoutMs: 8000, // first detect may compile GPU shaders
    maxConsecutiveFailures: 3, // then restart the backend (worker -> new worker -> main thread)
    staleAfterMs: 250, // spec
    lostAfterMs: 500, // spec
    pauseAfterAllLostMs: 500, // spec
    reacquireStableMs: 300, // spec
  },

  calibration: {
    sampleWindowMs: 500, // spec
    minConfidence: 0.6, // initial
    maxJitter: 0.02, // initial
    minRangeX: 0.15, // initial
    minRangeY: 0.1, // initial
    affineMaxResidualPx: 40, // initial
    targets: [
      { x: LOGICAL_WIDTH / 2, y: LOGICAL_HEIGHT / 2 },
      { x: CALIBRATION_INSET_X, y: CALIBRATION_INSET_Y },
      { x: LOGICAL_WIDTH - CALIBRATION_INSET_X, y: CALIBRATION_INSET_Y },
      { x: LOGICAL_WIDTH - CALIBRATION_INSET_X, y: LOGICAL_HEIGHT - CALIBRATION_INSET_Y },
      { x: CALIBRATION_INSET_X, y: LOGICAL_HEIGHT - CALIBRATION_INSET_Y },
    ],
    // Natural reach of a centred player 1.5-2.5 m from the camera: each hand covers its own side
    // plus a comfortable cross-over, from about head height down to the waist.
    defaultBounds: {
      // minY 0.12 -> 0.22: the top of the arena needed a hand above the head (owner test 2026-12-05).
      left: { minX: 0.1, maxX: 0.7, minY: 0.22, maxY: 0.72 }, // tuned
      right: { minX: 0.3, maxX: 0.9, minY: 0.22, maxY: 0.72 }, // tuned
    },
    // Portrait phone at 1.5-2.5 m: the frame is narrow (arms cover most of the width) and shows the
    // whole body, so the chest sits near y 0.4. Range centred on 0.39 puts a relaxed chest-height hand
    // near the vertical middle (owner test 2026-12-14: orb stuck at the bottom with the landscape range).
    defaultBoundsPortrait: {
      // Owner test 2026-12-14 (upright phone): hands sat at y ~0.55 of the frame and mapped to the
      // bottom fifth of the screen; the left hand often hit the outer edge. Centred on y 0.52.
      left: { minX: 0.04, maxX: 0.6, minY: 0.27, maxY: 0.77 }, // tuned
      right: { minX: 0.4, maxX: 0.96, minY: 0.27, maxY: 0.77 }, // tuned
    },
    reachMargin: 0.1, // initial
    reachPhaseMs: 1500, // initial
    reachLeadInMs: 3000, // owner test 2: children need time to get into the pose
    reachCaptureMaxMs: 4000, // 1.5 s of both-hands time must happen within this
  },

  aim: {
    // Tuned with test/oneEuro.test.ts for 1280x720 px at 15-30 Hz input: on 2 px of white
    // noise, still-hand variance drops to ~10-19% of the input; a steady 800 px/s sweep
    // lags ~7.5 px (the old 60 ms EMA: 26-36 px). beta 0.007 gives 19 px lag.
    oneEuro: { minCutoffHz: 1.0, beta: 0.02, dCutoffHz: 1.0 },
    deadZonePx: 5, // spec
    sensitivity: 1, // spec
    predictMs: 35, // initial
    predictMaxPx: 40, // initial
    predictMinSpeedPxPerS: 60, // initial: hand jitter after filtering stays below this
  },

  gesture: {
    stableFistMs: 100, // owner request 2026-12-05 (spec 180): quick close-and-open registers
    stableOpenMs: 80, // owner request (spec 120): faster response
    minChargeMs: 150, // owner request (spec 250): quick punches fire
    fullChargeMs: 2000, // spec
    cooldownMs: 250, // owner request (spec 350): faster repeat shots
    neutralRearmMs: 150, // spec
    ambiguousHoldMs: 280, // tolerates brief transition frames without cancelling valid releases
    openEnter: 0.6, // tuned: 0.75 rejected most real open hands at TV distance
    openExit: 0.45, // tuned with openEnter
    fistEnter: 0.375, // tuned: 0.25 rejected slightly loose real fists (exact binary fraction)
    fistExit: 0.4375, // tuned with fistEnter (<= openExit, exact binary fraction)
    basicOpenFireEnabled: false, // spec (off by default)
    autoFireEnabled: true, // owner request 2026-12-05: open palm fires continuously, fist stops
    autoFireIntervalMs: 400, // 2.5 shots/s; sustainable with energyRegenPerSecond
    combinedBlastWindowMs: 150, // spec (roadmap)
    combinedBlastEnabled: false, // spec (roadmap)
  },
});
