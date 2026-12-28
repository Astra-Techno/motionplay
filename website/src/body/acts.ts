/**
 * The moves the games are played with, as short loops for the drawn player. Built on the same
 * joints the camera sends and the Dance Twin dances with, so one figure shows both. Pure.
 */
import { between } from '@games/dance-twin/twin/follow';
import { mirror, poseOf, steps, type Step } from '@games/dance-twin/twin/steps';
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
  readonly lift?: number;
  readonly x?: number;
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
const legsDeep = [
  [0.75, -0.55, 0.6],
  [-0.1, -1, -0.35],
] as const;
const squat: Step = { ...ready, rightLeg: legsDeep, leftLeg: legsDeep, lean: [0, 0.3] };
const up: Step = {
  right: [
    [0.5, 0.9, 0.1],
    [0.15, 1, 0.1],
  ],
  left: [
    [0.5, 0.9, 0.1],
    [0.15, 1, 0.1],
  ],
  rightLeg: [
    [0.3, -1, 0.35],
    [0.1, -1, -0.6],
  ],
  leftLeg: [
    [0.3, -1, 0.35],
    [0.1, -1, -0.6],
  ],
};
const runA: Step = {
  right: [
    [0.35, -0.7, -0.7],
    [0.2, -0.1, 1],
  ],
  left: [
    [0.35, -0.7, 0.7],
    [-0.1, 0.8, 0.7],
  ],
  rightLeg: [
    [0.14, -0.5, 0.85],
    [0.06, -1, -0.3],
  ],
  leftLeg: [
    [0.12, -1, -0.35],
    [0.05, -0.7, -0.8],
  ],
  lean: [0, 0.16],
};
const raise: Step = {
  right: [
    [0.45, 1, 0.1],
    [0.12, 1, 0.1],
  ],
  head: [0.1, 0],
};
const bump: Step = {
  right: [
    [0, -0.75, 0.75],
    [-0.62, -0.25, 0.9],
  ],
  left: [
    [0, -0.75, 0.75],
    [-0.62, -0.25, 0.9],
  ],
  rightLeg: legsDeep,
  leftLeg: legsDeep,
  lean: [0, 0.2],
};
const smashBack: Step = {
  right: [
    [0.8, 0.55, -0.7],
    [0.3, 1, -0.4],
  ],
  left: [
    [0.5, 0.8, 0.5],
    [0.1, 1, 0.3],
  ],
  twist: -0.5,
};
const smashHit: Step = {
  right: [
    [0.2, 0.5, 0.9],
    [-0.35, -0.6, 0.9],
  ],
  left: [
    [0.6, -0.8, -0.1],
    [0.2, -0.4, 0.7],
  ],
  twist: 0.6,
  lean: [-0.05, 0.22],
};
const batBack: Step = {
  right: [
    [0.7, 0.05, -0.55],
    [0.15, 0.95, -0.2],
  ],
  left: [
    [-0.55, 0.05, 0.65],
    [-0.95, 0.6, -0.1],
  ],
  rightLeg: [
    [0.35, -1, 0.15],
    [0.1, -1, -0.15],
  ],
  leftLeg: [
    [0.42, -1, 0.2],
    [0.15, -1, -0.2],
  ],
  twist: -0.55,
  lean: [0.06, 0.1],
};
const batThrough: Step = {
  right: [
    [-0.75, 0.15, 0.6],
    [-0.6, 0.9, 0.1],
  ],
  left: [
    [0.85, 0.35, 0.2],
    [0.25, 1, -0.2],
  ],
  rightLeg: [
    [0.2, -1, 0.1],
    [0.05, -0.9, -0.4],
  ],
  leftLeg: [
    [0.5, -1, 0.35],
    [0.05, -1, -0.15],
  ],
  twist: 0.75,
  lean: [-0.1, 0.04],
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
  run: {
    long: 5.2,
    keys: [
      { at: 0, step: runA },
      { at: 0.3, step: mirror(runA) },
      { at: 0.6, step: runA },
      { at: 0.9, step: mirror(runA), x: 0.3 },
      { at: 1.2, step: runA, x: 0.32 },
      { at: 1.5, step: mirror(runA), x: 0 },
      { at: 1.75, step: squat },
      { at: 2.1, step: up, lift: 0.42 },
      { at: 2.5, step: squat },
      { at: 2.75, step: runA },
      { at: 3.05, step: mirror(runA) },
      { at: 3.35, step: squat },
      { at: 4.1, step: squat },
      { at: 4.4, step: runA },
      { at: 4.7, step: mirror(runA) },
    ],
  },
  volley: {
    long: 4.2,
    keys: [
      { at: 0, step: ready },
      { at: 0.45, step: up, lift: 0.04 },
      { at: 0.8, step: up },
      { at: 1.3, step: bump },
      { at: 1.8, step: bump },
      { at: 2.3, step: smashBack, lift: 0.1 },
      { at: 2.65, step: smashBack, lift: 0.3 },
      { at: 2.85, step: smashHit, lift: 0.22 },
      { at: 3.2, step: ready },
    ],
  },
  bat: {
    long: 2.8,
    keys: [
      { at: 0, step: batBack },
      { at: 1.1, step: batBack },
      { at: 1.36, step: batThrough },
      { at: 2.1, step: batThrough },
      { at: 2.6, step: batBack },
    ],
  },
  dance: {
    long: 4.2,
    keys: [
      { at: 0, step: steps.groove },
      { at: 0.5, step: mirror(steps.groove) },
      { at: 1, step: steps.disco },
      { at: 1.5, step: mirror(steps.disco) },
      { at: 2, step: steps.disco },
      { at: 2.5, step: steps.kick },
      { at: 3, step: mirror(steps.kick) },
      { at: 3.5, step: steps.star, lift: 0.1 },
      { at: 3.9, step: steps.star },
    ],
  },
  answer: {
    long: 4,
    keys: [
      { at: 0, step: {} },
      { at: 0.6, step: leanTo(1), x: 0.3 },
      { at: 0.9, step: {}, x: 0.34 },
      { at: 1.3, step: raise, x: 0.34 },
      { at: 2.3, step: raise, x: 0.34 },
      { at: 2.7, step: steps.star, x: 0.34, lift: 0.14 },
      { at: 3, step: steps.star, x: 0.34 },
      { at: 3.6, step: {}, x: 0 },
    ],
  },
  jump: {
    long: 1.8,
    keys: [
      { at: 0, step: ready },
      { at: 0.35, step: squat },
      { at: 0.7, step: up, lift: 0.42 },
      { at: 1.05, step: squat },
      { at: 1.3, step: ready },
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
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The figure at this moment (seconds) of an act, going round for ever. */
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
  return {
    pose: between(poseFor(from.step), poseFor(to.step), k),
    lift: mix(from.lift ?? 0, to.lift ?? 0, k),
    x: mix(from.x ?? 0, to.x ?? 0, k),
  };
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
