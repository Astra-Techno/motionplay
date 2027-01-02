/** Tunables for body tracking. Distances are in body units (1 = torso length), see `types.ts`. */
import type { OneEuroConfig } from '../config';

export interface BodyConfig {
  /** Joints below this visibility are not used. */
  readonly minVisibility: number;
  /** Torso length as a share of the frame height: outside this range the player must move. */
  readonly torsoMin: number;
  readonly torsoMax: number;
  /** The player stands still this long while the standing pose is measured. */
  readonly readyMs: number;
  /** Largest movement that still counts as standing still during the measurement. */
  readonly stillTolerance: number;
  /** The standing pose follows slow drift with this time constant, only near neutral. */
  readonly driftTauMs: number;
  /** No body for this long: the moves in progress end. */
  readonly lostMs: number;
  /** No body for this long: the next player is measured again. */
  readonly forgetMs: number;
  /** "Quick" movements are judged over this window. */
  readonly quickWindowMs: number;
  readonly dodgeEnter: number;
  readonly dodgeExit: number;
  readonly jumpEnter: number;
  readonly jumpExit: number;
  /** Rise needed within the quick window (a slow tiptoe is not a jump). */
  readonly jumpQuickRise: number;
  readonly duckEnter: number;
  readonly duckExit: number;
  /** A jump or duck held longer than this means the player changed place: measure height again. */
  readonly heightHoldMaxMs: number;
  /** Standing still beside the spot longer than this makes it the new standing spot. */
  readonly asideHoldMaxMs: number;
  /** Arm extension (0 folded .. 1 straight). */
  readonly punchExtended: number;
  readonly punchFolded: number;
  /** Extension gained within the quick window. */
  readonly punchQuickGain: number;
  /** Gain of a short punch, which stops and turns back before the arm is nearly straight. */
  readonly punchShortGain: number;
  /** And it came at least this fast, per second: reaching for something is not a punch. */
  readonly punchMinPace: number;
  /** A camera with few readings: three of them within this time show a punch too, ms. */
  readonly quickSlowMs: number;
  /** The arm must fold back this much after a punch before the next one. */
  readonly punchRearm: number;
  /** A punch ends no lower than this far below the shoulder (arms dropping are not punches). */
  readonly punchMaxBelowShoulder: number;
  /** Short straight punch: the elbow rises this much while the fist rises less than that. */
  readonly jabElbowRise: number;
  readonly jabWristRise: number;
  readonly jabMaxBelowShoulder: number;
  /** Feet and knees are used from this visibility (they are often near the edge or blurred). */
  readonly legMinVisibility: number;
  /** A lifted knee counts this much more than a lifted foot: it travels less. */
  readonly kneeWeight: number;
  /** One foot this far above the other is a kick (a walking step stays below). */
  readonly kickEnter: number;
  readonly kickExit: number;
  /** Lift gained within the quick window. */
  readonly kickQuickLift: number;
  /**
   * Early triggers: a move also counts as soon as it is past its early level AND still moving
   * that way fast, so a quick move fires before it finishes. Speeds are in body units (or
   * extension) per second, measured as a line fit over `speedWindowMs`. The early dodge, jump, duck
   * and kick levels sit above their exit levels, so a move cannot end and fire again on its way
   * to the full level. First values from the synthetic-skeleton simulation, not from real players.
   */
  readonly earlyTriggers: boolean;
  readonly speedWindowMs: number;
  /** Minimum elapsed span (ms) before slope() returns non-zero (blocks burst/clamp spikes). */
  readonly minSlopeSpanMs: number;
  /** Keep the last two samples up to this gap (ms), so <10 Hz cameras still get early triggers. */
  readonly maxSlopeGapMs: number;
  /** Minimum landmark visibility required for aggressive early triggers (else use full enter). */
  readonly earlyMinVisibility: number;
  readonly dodgeEarly: number;
  readonly dodgeSpeed: number;
  readonly jumpEarly: number;
  readonly jumpSpeed: number;
  readonly duckEarly: number;
  readonly duckSpeed: number;
  readonly punchEarly: number;
  readonly punchSpeed: number;
  readonly kickEarly: number;
  readonly kickSpeed: number;
  readonly moveCooldownMs: number;
  /** Blocks opposite-side early-trigger dodge right after a dodge (stops return overshoot). */
  readonly oppositeDodgeLockMs: number;
  /** Blocks landing-crouch ducks right after touching down from a jump (early AND full). */
  readonly landingDuckLockMs: number;
  /** Per hand: extension and elbow may report the same punch a moment apart. */
  readonly punchCooldownMs: number;
  /** Consecutive folded samples needed for soft punch re-arm (stops z-depth flicker doubles). */
  readonly punchRearmFrames: number;
  /** Clear single-frame recoil drop from peak that re-arms immediately (keeps fast doubles crisp). */
  readonly punchHardRearm: number;
  /** High-cutoff One Euro smoothing applied to scalar control signals before threshold/slope checks. */
  readonly signalSmoothing: OneEuroConfig;
  /** A raised hand: the wrist this far above the nose (stays raised down to the exit level). */
  readonly raiseEnter: number;
  readonly raiseExit: number;
  /** The hand left the top of the picture: the elbow this far above the shoulder counts instead. */
  readonly raiseElbow: number;
  readonly smoothing: OneEuroConfig;
  /** Joints for drawing look ahead at most this long (never more than `MAX_DRAW_AHEAD_MS`); 0: off. */
  readonly drawAheadMs: number;
  /** Logical pixels per body unit, and where the standing hips are drawn. */
  readonly pxPerUnit: number;
  readonly hipX: number;
  readonly hipY: number;
}

/** However late the readings are, drawn joints look ahead no longer than this. */
export const MAX_DRAW_AHEAD_MS = 60;

/** First values from body proportions and synthetic tests; retune after the first real-player test. */
export const defaultBodyConfig: BodyConfig = Object.freeze({
  minVisibility: 0.5,
  torsoMin: 0.08,
  torsoMax: 0.42,
  readyMs: 700,
  stillTolerance: 0.19,
  driftTauMs: 3000,
  lostMs: 400,
  forgetMs: 3000,
  quickWindowMs: 250,
  dodgeEnter: 0.4,
  dodgeExit: 0.25,
  jumpEnter: 0.2,
  jumpExit: 0.1,
  jumpQuickRise: 0.15,
  duckEnter: 0.45,
  duckExit: 0.28,
  heightHoldMaxMs: 5000,
  asideHoldMaxMs: 3000,
  punchExtended: 0.82,
  punchFolded: 0.76,
  punchQuickGain: 0.15,
  punchShortGain: 0.15,
  punchMinPace: 1,
  quickSlowMs: 340,
  punchRearm: 0.08,
  punchMaxBelowShoulder: 0.55,
  jabElbowRise: 0.12,
  jabWristRise: 0.2,
  jabMaxBelowShoulder: 0.45,
  legMinVisibility: 0.3,
  kneeWeight: 1.3,
  kickEnter: 0.4,
  kickExit: 0.2,
  kickQuickLift: 0.25,
  earlyTriggers: true,
  speedWindowMs: 100,
  minSlopeSpanMs: 25,
  maxSlopeGapMs: 250,
  earlyMinVisibility: 0.6,
  dodgeEarly: 0.26,
  dodgeSpeed: 1.5,
  jumpEarly: 0.12,
  jumpSpeed: 1.2,
  duckEarly: 0.3,
  duckSpeed: 1.2,
  punchEarly: 0.68,
  punchSpeed: 2.5,
  kickEarly: 0.25,
  kickSpeed: 2,
  moveCooldownMs: 200,
  oppositeDodgeLockMs: 320,
  landingDuckLockMs: 350,
  punchCooldownMs: 300,
  punchRearmFrames: 2,
  punchHardRearm: 0.15,
  signalSmoothing: { minCutoffHz: 3.0, beta: 8.0, dCutoffHz: 1.5 },
  raiseEnter: 0.3,
  raiseExit: 0.15,
  raiseElbow: 0.2,
  smoothing: { minCutoffHz: 1.5, beta: 3, dCutoffHz: 1 },
  drawAheadMs: 45,
  pxPerUnit: 165,
  hipX: 640,
  hipY: 410,
});
