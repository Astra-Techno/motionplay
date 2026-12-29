/** Where the player's figure of light stands on the canvas: its hands are where the brushes are. Pure. */
import type { BodyState } from '@mp/game-kit';
import type { ReachBox } from './hands';

/** Lines of the figure: x1, y1, x2, y2 of each. */
export const PARTS = 8;
/** Half the thickness of each, in body units (see core/hands.ts): head, neck, shoulders, trunk, arms. */
export const thickness: readonly number[] = [
  0.108, 0.036, 0.055, 0.115, 0.046, 0.046, 0.034, 0.034,
];
const TRUNK = 0.68;
/** Where the trunk shrinks to, below the middle, in body units. */
const LOWER = 0.3;

type Place = readonly [x: number, y: number];

/**
 * Writes the lines in units of the stage; false when nobody can be seen well enough. `px`: pixels
 * of one body unit in the tracking picture.
 */
export function figureOf(
  body: BodyState,
  box: ReachBox,
  sensitivity: number,
  size: { readonly x: number; readonly y: number },
  px: number,
  out: Float32Array,
): boolean {
  const j = body.hint === 'ok' ? body.joints : null;
  if (!j || !j.leftShoulder.visible || !j.rightShoulder.visible) return false;
  const cx = (j.leftShoulder.x + j.rightShoulder.x) / 2;
  const cy = (j.leftShoulder.y + j.rightShoulder.y) / 2;
  const middle = (box.top + box.bottom) / 2;
  const kx = (size.x * sensitivity) / box.halfWidth;
  const ky = (size.y * sensitivity) / ((box.bottom - box.top) / 2);
  // `k`: the hands go as far as the brushes, the trunk stands a little farther back.
  const at = (p: { readonly x: number; readonly y: number }, k = TRUNK, lean = 0): Place => [
    ((p.x - cx) / px - lean) * kx * k,
    (middle - (p.y - cy) / px) * ky * k - LOWER * ky * (1 - k),
  ];
  const [left, right] = [at(j.leftShoulder), at(j.rightShoulder)];
  const neck: Place = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2];
  const head = j.nose.visible ? at(j.nose) : ([neck[0], neck[1] + 0.42 * ky * TRUNK] as const);
  const hipsSeen = j.leftHip.visible && j.rightHip.visible;
  const [a, b] = [at(j.leftHip), at(j.rightHip)];
  const hips: Place = hipsSeen
    ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    : [neck[0], neck[1] - ky * TRUNK * 1.1];
  const { lean } = box;
  const arm = (side: 'left' | 'right', from: Place): readonly [Place, Place] => {
    const sign = side === 'left' ? -1 : 1;
    const [elbow, wrist] = [j[`${side}Elbow`], j[`${side}Wrist`]];
    // An arm that is not seen hangs down, where it is dark.
    const hand = wrist.visible ? at(wrist, 1, sign * lean) : ([from[0], from[1] - ky] as const);
    const bend = elbow.visible
      ? at(elbow, (1 + TRUNK) / 2, (sign * lean) / 2)
      : ([(from[0] + hand[0]) / 2, (from[1] + hand[1]) / 2] as const);
    return [bend, hand];
  };
  const [le, lw] = arm('left', left);
  const [re, rw] = arm('right', right);
  const lines: readonly (readonly [Place, Place])[] = [
    [head, [head[0], head[1] + 0.05 * ky]],
    [neck, head],
    [left, right],
    [[neck[0], neck[1] - 0.15 * ky], hips],
    [left, le],
    [right, re],
    [le, lw],
    [re, rw],
  ];
  lines.forEach(([p, q], i) => out.set([p[0], p[1], q[0], q[1]], i * 4));
  return true;
}
