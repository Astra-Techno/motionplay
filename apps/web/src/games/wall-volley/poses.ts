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
  /** Wrists this far above the higher shoulder for a set. */
  setAbove: 0.45,
  /** Wrists at most this far apart for a bump. */
  bumpApart: 0.6,
  /** Wrists at least this far below the shoulders for a bump... */
  bumpBelow: 0.3,
  /** ...and at most this far below them. */
  bumpLowest: 1.6,
  /** Shoulders this far below standing height count as a squat. */
  digDrop: 0.28,
  /** Lean that aims fully to one side. */
  aimLean: 0.3,
} as const;

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));

export function readPose(p: BodyState): PoseRead {
  const dig = p.ducking || p.drop >= POSE.digDrop;
  const aim = Number.isFinite(p.lean) ? clamp1(p.lean / POSE.aimLean) : 0;
  const j = p.joints;
  if (!j) return { set: false, bump: false, dig, aim };
  const ls = j.leftShoulder,
    rs = j.rightShoulder,
    lh = j.leftHip,
    rh = j.rightHip,
    lw = j.leftWrist,
    rw = j.rightWrist;
  if (!ls.visible || !rs.visible) return { set: false, bump: false, dig, aim };
  const shoulderY = (ls.y + rs.y) / 2;
  const shoulderX = (ls.x + rs.x) / 2;
  // Torso length from the hips when they show, else from the shoulder width.
  const torso =
    lh.visible && rh.visible
      ? Math.hypot((lh.x + rh.x) / 2 - shoulderX, (lh.y + rh.y) / 2 - shoulderY)
      : Math.abs(ls.x - rs.x) * 1.45;
  if (!(torso > 1)) return { set: false, bump: false, dig, aim };
  if (!lw.visible || !rw.visible) return { set: false, bump: false, dig, aim };
  const top = Math.min(ls.y, rs.y);
  const set = (top - lw.y) / torso >= POSE.setAbove && (top - rw.y) / torso >= POSE.setAbove;
  const apart = Math.hypot(lw.x - rw.x, lw.y - rw.y) / torso;
  const lowL = (lw.y - shoulderY) / torso,
    lowR = (rw.y - shoulderY) / torso;
  const straight = (v: number | null) => v === null || v >= 0.5;
  const bump =
    apart <= POSE.bumpApart &&
    lowL >= POSE.bumpBelow &&
    lowR >= POSE.bumpBelow &&
    lowL <= POSE.bumpLowest &&
    lowR <= POSE.bumpLowest &&
    straight(p.arms.left) &&
    straight(p.arms.right);
  return { set, bump, dig, aim };
}

/** The shots this reading shows, for `Rally.show`. */
export function shotsOf(pose: PoseRead): Shot[] {
  const out: Shot[] = [];
  if (pose.set) out.push('set');
  if (pose.bump) out.push('bump');
  if (pose.dig) out.push('dig');
  return out;
}
