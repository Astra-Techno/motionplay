/**
 * Body tracking contracts. Raw landmarks are in normalized, unmirrored camera space. Everything
 * after `BodyMotion` is mirrored once (the player's right is screen right) and measured in body
 * units: 1 = the player's torso length (shoulders to hips), so a small child near the camera and
 * an adult far away produce the same numbers.
 */
import type { HeldThing } from './bat';
import type { BodyAppearance } from './appearance';
import type { PlayerCertainty } from './playerIdentity';
import type { Landmark, TimestampMs, Vec2 } from '../types';
import type { BodySkeleton } from './skeleton';
import type { BattingState, SwingStroke } from './swing';

export const BODY_LANDMARK_COUNT = 33;

/** MediaPipe pose landmark indices used here ("left" is the player's own left). */
export const BODY = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

export type BodyJoint = keyof typeof BODY;
export const BODY_JOINTS = Object.keys(BODY) as readonly BodyJoint[];

export interface BodyLandmark extends Landmark {
  /** 0..1 likelihood that the joint is visible. */
  readonly visibility: number;
}

export interface BodyDetection {
  readonly timestampMs: TimestampMs;
  /** 33 points, normalized to the source frame. */
  readonly landmarks: readonly BodyLandmark[];
  /** 33 points in metres around the hips (estimated by the model). */
  readonly worldLandmarks?: readonly BodyLandmark[];
  readonly sourceWidth: number;
  readonly sourceHeight: number;
  /** What this person holds (see `bat.ts`); missing when nobody looked for it. */
  readonly held?: HeldThing;
  /** Optional privacy-safe torso colour signature for crowd disambiguation (in-memory only). */
  readonly appearance?: BodyAppearance;
}

export type BodySide = 'left' | 'right';

/**
 * What the player should do, if anything. `ok` means moves are being detected. `move_to_middle`:
 * somebody is in view, but this game takes its player only from the middle of the picture.
 */
export type BodyHint =
  'no_body' | 'move_to_middle' | 'step_back' | 'come_closer' | 'stand_still' | 'ok';

/**
 * Why the standing pose is still not measured after some seconds: the player or the camera moves,
 * the body keeps leaving the picture, or the camera gives too few readings.
 */
export type BodyTrouble = 'moving' | 'hidden' | 'slow';

export type BodyMove =
  | { readonly type: 'jump' }
  | { readonly type: 'duck' }
  | { readonly type: 'dodge'; readonly side: BodySide }
  | { readonly type: 'kick'; readonly leg: BodySide }
  | {
      readonly type: 'punch';
      readonly hand: BodySide;
      readonly direction: 'forward' | 'up' | 'side';
    }
  | {
      /** A two-handed swing of an imaginary or a real bat; only in games with `batting` (see `swing.ts`). */
      readonly type: 'swing';
      readonly side: BodySide;
      /** When the bat meets a ball, on the same clock as `timestampMs`. */
      readonly atMs: TimestampMs;
      readonly power: number;
      /** The swing in `BattingState.swing`, whose power may still grow. */
      readonly id?: number;
      readonly path?: string;
      /** The stroke a real bat played, when the camera saw one. */
      readonly stroke?: SwingStroke | null;
      /** The stroke by the way the hands went, as far as it shows yet: `BattingState.swing` knows more. */
      readonly hands?: SwingStroke;
    };

/** One discrete move. `sequence` increases by one per event, for exactly-once handling. */
export type BodyEvent = BodyMove & {
  readonly sequence: number;
  readonly timestampMs: TimestampMs;
  /** Time spent running the detector, even when the capture clock belongs to a phone. */
  readonly inferenceMs?: number;
};

export interface BodyJointView extends Vec2 {
  readonly visible: boolean;
}

/**
 * Where the player stands in the camera picture, mirrored like everything after `BodyMotion` (0 = the
 * edge on the player's left, 1 = the edge on their right; 0 = top, 1 = bottom). It lets a game show
 * the player where they are and warn them before they walk out of view.
 */
export interface BodyPlacement {
  /** Middle of the shoulders across the picture. */
  readonly x: number;
  /** The standing spot across the picture; null until the player has been measured. */
  readonly home: number | null;
  /** One torso length (the body unit) as a share of the picture's width; null until measured. */
  readonly unit: number | null;
  /** Free picture beside the outermost shoulder or hip, as a share of the width. Below 0 is cut off. */
  readonly roomLeft: number;
  readonly roomRight: number;
  /** Free picture above the head and below the hips, as a share of the height. Below 0 is cut off. */
  readonly roomTop: number;
  readonly roomBottom: number;
  /** Picture width over height. */
  readonly aspect: number;
}

/** One joint in the camera picture, mirrored (0 = the player's left edge, 0 = top). */
export interface PictureJoint extends Vec2 {
  /** 0..1: how sure the model is that it sees it. */
  readonly sure: number;
}
export type BodyPicture = Readonly<Record<BodyJoint, PictureJoint>>;

export interface BodyState {
  readonly timestampMs: TimestampMs;
  readonly hint: BodyHint;
  /** 0..1 progress of the short stand-still measurement. */
  readonly readyProgress: number;
  /** What keeps the measurement from finishing; null or missing when nothing does. */
  readonly trouble?: BodyTrouble | null;
  /** Upper body offset from the starting spot (body units, + = player's right). */
  readonly sideways: number;
  /** Upper body offset relative to the hips (body units, + = leaning to the player's right). */
  readonly lean: number;
  /** Hip height above standing (body units, + = up). */
  readonly rise: number;
  /** How far the shoulders are below standing height (body units). */
  readonly drop: number;
  /** Arm extension per hand, 0 folded .. 1 straight (null when the arm is not visible). */
  readonly arms: Readonly<Record<BodySide, number | null>>;
  /** How far each foot is above the other one (body units; null when a foot is not visible). */
  readonly legs: Readonly<Record<BodySide, number | null>>;
  readonly dodging: BodySide | null;
  readonly airborne: boolean;
  readonly ducking: boolean;
  /** A hand held above the head: the hands-free "yes" (see `session.ts`). */
  readonly raised: BodySide | null;
  /** The same while the standing pose is still measured (`stand_still`); only the start uses it. */
  readonly raising?: BodySide | null;
  /** Both hands are held above the head. */
  readonly bothRaised?: boolean;
  /** Smoothed joints in logical 1280x720 space, sized by the player's own body. Null until ready. */
  readonly joints: Readonly<Record<BodyJoint, BodyJointView>> | null;
  /**
   * The same joints for drawing only: a little ahead along their own path, to hide part of the
   * camera's and the model's delay. Still joints are where `joints` has them. Never score with it.
   */
  readonly drawn?: Readonly<Record<BodyJoint, BodyJointView>> | null;
  /**
   * The whole body in 3D, to copy the player with a character (see `skeleton.ts`). Null or missing
   * until ready, and when the tracking has no 3D points (then use `joints`).
   */
  readonly skeleton?: BodySkeleton | null;
  /** Where the player is in the camera picture; null while nobody is seen (and with the keyboard). */
  readonly placement: BodyPlacement | null;
  /** The joints in the camera picture, also before the player is measured; null while nobody is seen. */
  readonly picture?: BodyPicture | null;
  /** The player sits (found or chosen): no game should need a jump, a squat or a step from them. */
  readonly seated?: boolean;
  /** How sure the model is of the shoulders, hips and wrists, 0..1; missing before the first reading. */
  readonly confidence?: number;
  /** The bat in the player's hands; only in games with `batting` (see `swing.ts`). */
  readonly batting?: BattingState;
}

export interface BodyFrame {
  readonly state: BodyState;
  readonly events: readonly BodyEvent[];
  /** From the picture to its arrival here, ms, when both times are on one clock. */
  readonly lateMs?: number;
  /** The player of this session (see `playerIdentity.ts`); null before there is one. */
  readonly playerId?: string | null;
  /** Whether this reading surely shows them; missing from `BodyMotion` alone, which cannot know. */
  readonly certainty?: PlayerCertainty;
}
