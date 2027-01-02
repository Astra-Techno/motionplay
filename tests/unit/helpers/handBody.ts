/** A player as the tracking gives them, put together from where the hands are (torso lengths). */
import type { BodyJoint, BodyJointView, BodyState } from '@mp/motion-core';
import { NO_BODY } from '../../../packages/game-kit/src/game/runtime';

const PX = 165;
export type Spot = readonly [x: number, y: number];
export interface Hands {
  /** From the middle of the shoulders, +x to the player's right, +y down. Missing: hanging. */
  readonly left?: Spot | null;
  readonly right?: Spot | null;
  readonly elbowLeft?: Spot;
  readonly elbowRight?: Spot;
  readonly seated?: boolean;
  /** Shoulder width. */
  readonly width?: number;
}
export const HANG = { left: [-0.42, 0.98], right: [0.42, 0.98] } as const;

export function handBody(h: Hands, t: number, more: Partial<BodyState> = {}): BodyState {
  const half = (h.width ?? 0.72) / 2;
  const at = ([x, y]: Spot, visible = true): BodyJointView => ({
    x: 640 + x * PX,
    y: 300 + y * PX,
    visible,
  });
  const left = h.left === undefined ? HANG.left : h.left;
  const right = h.right === undefined ? HANG.right : h.right;
  // The elbow of a hand held up rests near the ribs; a hanging arm goes straight down.
  const elbow = (side: -1 | 1, wrist: Spot | null): Spot =>
    wrist && wrist[1] < 0.5 ? [side * (half + 0.12), 0.5] : [side * (half + 0.04), 0.5];
  const joints: Partial<Record<BodyJoint, BodyJointView>> = {
    nose: at([0, -0.42]),
    leftShoulder: at([-half, 0]),
    rightShoulder: at([half, 0]),
    leftElbow: at(h.elbowLeft ?? elbow(-1, left)),
    rightElbow: at(h.elbowRight ?? elbow(1, right)),
    leftWrist: at(left ?? [0, 0], left !== null),
    rightWrist: at(right ?? [0, 0], right !== null),
    leftHip: at([-0.22, 1]),
    rightHip: at([0.22, 1]),
  };
  const up = (w: Spot | null): boolean => w !== null && w[1] < -0.56;
  return {
    ...NO_BODY,
    timestampMs: t,
    hint: 'ok',
    joints: joints as BodyState['joints'],
    raised: up(right) ? 'right' : up(left) ? 'left' : null,
    bothRaised: up(left) && up(right),
    seated: h.seated === true,
    ...more,
  };
}

/** Small and never the same, but the same in every run. */
export function tremble(seed: number, size: number): number {
  const v = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return (v - Math.floor(v) - 0.5) * 2 * size;
}
