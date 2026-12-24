/**
 * Volleyball shots from the camera's body picture. Pure: reads one `BodyState`.
 * Joints are in the 1280 x 720 picture (y down), mirrored so the player's right is on the right.
 */
import type { BodyState } from '@mp/game-kit';
import type { Shot } from './rally';

export interface PoseRead {
  /** Both hands above the head. */
  readonly set: boolean;
  /** Forearms together, low and in front. */
  readonly bump: boolean;
  /** Squatting. */
  readonly dig: boolean;
  /** -1..1: leaning left or right, to aim. */
  readonly aim: number;
}

export const NO_POSE: PoseRead = { set: false, bump: false, dig: false, aim: 0 };

/** Limits in torso lengths (shoulders to hips). */
export const POSE = {
  /** Wrists at least this far below the shoulders for a bump... */
  bumpBelow: 0.3,
  /** ...and at most this far below them. */
  bumpLowest: 1.6,
  /** Lean that aims fully to one side. */
  aimLean: 0.3,
} as const;

/** The limits that depend on the player's own body: measured by the body check (`bodyCheck.ts`). */
export interface Fit {
  /** Both wrists this far above the higher shoulder for a set. */
  readonly setAbove: number;
  /** Wrists at most this far apart for a bump. */
  readonly bumpApart: number;
  /** Shoulders this far below standing height count as a squat. */
  readonly digDrop: number;
}
/** For a player who was not measured. */
export const usualFit: Fit = Object.freeze({ setAbove: 0.45, bumpApart: 0.6, digDrop: 0.28 });

/** What the body shows, in torso lengths; null where the joints are not seen. */
export interface Measures {
  /** The lower of the two wrists above the higher shoulder. */
  readonly handsUp: number | null;
  /** Distance between the wrists, while both arms hang low and straight. */
  readonly handsApart: number | null;
  /** Shoulders below standing height. */
  readonly drop: number;
}

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));

export function measure(p: BodyState): Measures {
  const drop = Number.isFinite(p.drop) ? p.drop : 0;
  const unseen: Measures = { handsUp: null, handsApart: null, drop };
  const j = p.joints;
  if (!j) return unseen;
  const ls = j.leftShoulder,
    rs = j.rightShoulder,
    lh = j.leftHip,
    rh = j.rightHip,
    lw = j.leftWrist,
    rw = j.rightWrist;
  if (!ls.visible || !rs.visible || !lw.visible || !rw.visible) return unseen;
  const shoulderY = (ls.y + rs.y) / 2;
  const shoulderX = (ls.x + rs.x) / 2;
  // Torso length from the hips when they show, else from the shoulder width.
  const torso =
    lh.visible && rh.visible
      ? Math.hypot((lh.x + rh.x) / 2 - shoulderX, (lh.y + rh.y) / 2 - shoulderY)
      : Math.abs(ls.x - rs.x) * 1.45;
  if (!(torso > 1)) return unseen;
  const handsUp = (Math.min(ls.y, rs.y) - Math.max(lw.y, rw.y)) / torso;
  const lowL = (lw.y - shoulderY) / torso,
    lowR = (rw.y - shoulderY) / torso;
  const straight = (v: number | null) => v === null || v >= 0.5;
  const low =
    Math.min(lowL, lowR) >= POSE.bumpBelow &&
    Math.max(lowL, lowR) <= POSE.bumpLowest &&
    straight(p.arms.left) &&
    straight(p.arms.right);
  return {
    handsUp,
    handsApart: low ? Math.hypot(lw.x - rw.x, lw.y - rw.y) / torso : null,
    drop,
  };
}

export function readPose(p: BodyState, fit: Fit = usualFit): PoseRead {
  const m = measure(p);
  return {
    set: m.handsUp !== null && m.handsUp >= fit.setAbove,
    bump: m.handsApart !== null && m.handsApart <= fit.bumpApart,
    dig: p.ducking || m.drop >= fit.digDrop,
    aim: Number.isFinite(p.lean) ? clamp1(p.lean / POSE.aimLean) : 0,
  };
}

/** The shots this reading shows, for `Rally.show`. */
export function shotsOf(pose: PoseRead): Shot[] {
  const out: Shot[] = [];
  if (pose.set) out.push('set');
  if (pose.bump) out.push('bump');
  if (pose.dig) out.push('dig');
  return out;
}
