/**
 * The gestures of the gesture navigation as short loops for the drawn figure. Built on the same
 * joints the camera sends, so one figure shows both the instruction and the visitor. Pure.
 */
import { between } from '@games/dance-twin/twin/follow';
import { poseOf, type Step } from '@games/dance-twin/twin/steps';
import type { BodySkeleton } from '@mp/game-kit';

export type Pose = BodySkeleton;
export interface ActNow {
  readonly pose: Pose;
  /** Metres off the floor, and to the player's right. */
  readonly lift: number;
  readonly x: number;
}
interface Key {
  readonly at: number;
  readonly step: Step;
}
interface Act {
  /** Seconds until it starts again. */
  readonly long: number;
  readonly keys: readonly Key[];
}

const ready: Step = {
  right: [
    [0.55, -0.85, 0.2],
    [0.1, 0.1, 1],
  ],
  left: [
    [0.55, -0.85, 0.2],
    [0.1, 0.1, 1],
  ],
  rightLeg: [
    [0.25, -1, 0.25],
    [0.08, -1, -0.25],
  ],
  leftLeg: [
    [0.25, -1, 0.25],
    [0.08, -1, -0.25],
  ],
};
const raise: Step = {
  right: [
    [0.45, 1, 0.1],
    [0.12, 1, 0.1],
  ],
  head: [0.1, 0],
};
const raiseBoth: Step = {
  right: raise.right!,
  left: raise.right!,
};
const leanTo = (side: 1 | -1): Step => ({
  ...ready,
  lean: [0.34 * side, 0.04],
  head: [0.18 * side, 0],
});

export const acts = {
  stand: {
    long: 3,
    keys: [
      { at: 0, step: {} },
      { at: 1.5, step: { lean: [0.03, 0] } },
    ],
  },
  raise: {
    long: 2.6,
    keys: [
      { at: 0, step: {} },
      { at: 0.5, step: raise },
      { at: 1.8, step: raise },
      { at: 2.3, step: {} },
    ],
  },
  lean: {
    long: 3.2,
    keys: [
      { at: 0, step: ready },
      { at: 0.5, step: leanTo(-1) },
      { at: 1.2, step: leanTo(-1) },
      { at: 1.6, step: ready },
      { at: 2.1, step: leanTo(1) },
      { at: 2.8, step: leanTo(1) },
    ],
  },
  both: {
    long: 2.6,
    keys: [
      { at: 0, step: {} },
      { at: 0.5, step: raiseBoth },
      { at: 1.8, step: raiseBoth },
      { at: 2.3, step: {} },
    ],
  },
} satisfies Record<string, Act>;
export type ActName = keyof typeof acts;

const poses = new Map<Step, Pose>();
const poseFor = (s: Step): Pose => {
  let p = poses.get(s);
  if (!p) poses.set(s, (p = poseOf(s)));
  return p;
};
const ease = (t: number) => t * t * (3 - 2 * t);

/** The figure at this moment (seconds) of an act, again and again. */
export function actAt(name: ActName, seconds: number): ActNow {
  const act: Act = acts[name];
  const t = ((seconds % act.long) + act.long) % act.long;
  let i = act.keys.length - 1;
  while (i > 0 && act.keys[i]!.at > t) i--;
  const from = act.keys[i]!;
  const next = act.keys[i + 1];
  const to = next ?? act.keys[0]!;
  const end = next?.at ?? act.long;
  const k = ease(Math.min(1, Math.max(0, (t - from.at) / Math.max(0.001, end - from.at))));
  return { pose: between(poseFor(from.step), poseFor(to.step), k), lift: 0, x: 0 };
}

export interface Limb {
  readonly side: 'left' | 'right' | 'middle';
  readonly points: readonly (readonly [x: number, y: number])[];
}
export interface Drawing {
  readonly limbs: readonly Limb[];
  readonly head: readonly [x: number, y: number];
}
/** Metres from the soles to the hips of somebody standing: where a live player's floor is. */
const standing = 0.81;

/**
 * The figure on paper: metres, x to the right as seen from behind (as in a mirror), y down from the
 * floor. `grounded` puts the lower foot on the floor; a live player keeps their own height.
 */
export function drawing(now: ActNow, grounded = true): Drawing {
  const j = now.pose.joints;
  const lowest = Math.min(j.leftAnkle.y, j.rightAnkle.y);
  const floor = grounded || lowest < -0.95 ? lowest : -standing;
  const at = (p: { x: number; y: number }): [number, number] => [
    p.x + now.x,
    -(p.y - floor + now.lift),
  ];
  const neck = at({
    x: (j.leftShoulder.x + j.rightShoulder.x) / 2,
    y: (j.leftShoulder.y + j.rightShoulder.y) / 2,
  });
  const middle = at({ x: (j.leftHip.x + j.rightHip.x) / 2, y: (j.leftHip.y + j.rightHip.y) / 2 });
  return {
    limbs: [
      { side: 'middle', points: [neck, middle] },
      { side: 'left', points: [neck, at(j.leftShoulder), at(j.leftElbow), at(j.leftWrist)] },
      { side: 'right', points: [neck, at(j.rightShoulder), at(j.rightElbow), at(j.rightWrist)] },
      { side: 'left', points: [middle, at(j.leftHip), at(j.leftKnee), at(j.leftAnkle)] },
      { side: 'right', points: [middle, at(j.rightHip), at(j.rightKnee), at(j.rightAnkle)] },
    ],
    head: at({ x: j.nose.x, y: j.nose.y + 0.05 }),
  };
}
