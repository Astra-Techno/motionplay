/**
 * The twin's own dance, for while it waits for a guest: a few easy steps on the beat, given as the
 * same joints a camera would send, so one puppet dances both. Pure.
 */
import type { BodySkeleton } from '@mp/game-kit';
import { between } from './follow';

type P3 = readonly [x: number, y: number, z: number];
/** Directions of the limbs; x is outwards for each side, y up, z forwards. */
export interface Step {
  /** Upper arm and forearm. */
  readonly right?: readonly [P3, P3];
  readonly left?: readonly [P3, P3];
  /** Thigh and shin. */
  readonly rightLeg?: readonly [P3, P3];
  readonly leftLeg?: readonly [P3, P3];
  /** The trunk: to its right, and forwards. */
  readonly lean?: readonly [number, number];
  /** The shoulders turn this far to the left (radians); the hips a third of it. */
  readonly twist?: number;
  /** The head tilts to its right and turns to its right (radians). */
  readonly head?: readonly [number, number];
}
const hang: readonly [P3, P3] = [
  [0.3, -1, 0.05],
  [0.12, -1, 0.25],
];
const stand: readonly [P3, P3] = [
  [0.07, -1, 0.02],
  [0.04, -1, 0],
];
const length = { trunk: 0.5, upper: 0.28, fore: 0.25, thigh: 0.41, shin: 0.4 };

const add = (p: P3, dir: P3, l: number, side: number): P3 => {
  const n = Math.hypot(...dir) || 1;
  return [
    p[0] + (side * dir[0] * l) / n,
    p[1] + (dir[1] * l) / n,
    p[2] + (dir[2] * l) / n,
  ];
};
const turned = ([x, y, z]: P3, angle: number): P3 => [
  x * Math.cos(angle) - z * Math.sin(angle),
  y,
  z * Math.cos(angle) + x * Math.sin(angle),
];

/** The joints of somebody standing in a step, metres from the middle of their hips. */
export function poseOf(step: Step): BodySkeleton {
  const [aside, ahead] = step.lean ?? [0, 0];
  const twist = step.twist ?? 0;
  const mid: P3 = [
    aside * length.trunk,
    length.trunk * Math.sqrt(Math.max(0.2, 1 - aside * aside - ahead * ahead)),
    ahead * length.trunk,
  ];
  const [tilt, look] = step.head ?? [0, 0];
  const joints: Record<string, P3> = {
    nose: [mid[0] + 0.2 * Math.sin(tilt) + 0.09 * Math.sin(look), mid[1] + 0.2, mid[2] + 0.1],
  };
  for (const [side, s] of [
    ['right', 1],
    ['left', -1],
  ] as const) {
    // Shoulders stay square to a leaning trunk.
    const offset = turned([0.17 * s, -0.17 * s * aside, 0], twist);
    const shoulder: P3 = [mid[0] + offset[0], mid[1] + offset[1], mid[2] + offset[2]];
    const [upper, fore] = step[side] ?? hang;
    const elbow = add(shoulder, upper, length.upper, s);
    const hip = turned([0.1 * s, 0, 0], twist / 3);
    const [thigh, shin] = step[`${side}Leg`] ?? stand;
    const knee = add(hip, thigh, length.thigh, s);
    joints[side + 'Shoulder'] = shoulder;
    joints[side + 'Elbow'] = elbow;
    joints[side + 'Wrist'] = add(elbow, fore, length.fore, s);
    joints[side + 'Hip'] = hip;
    joints[side + 'Knee'] = knee;
    joints[side + 'Ankle'] = add(knee, shin, length.shin, s);
  }
  return {
    joints: Object.fromEntries(
      Object.entries(joints).map(([k, [x, y, z]]) => [k, { x, y, z, visible: true }]),
    ) as unknown as BodySkeleton['joints'],
    face: { x: Math.sin(look), y: 0, z: Math.cos(look) },
  };
}

/** The same step to the other side. */
export const mirror = (s: Step): Step => ({
  right: s.left,
  left: s.right,
  rightLeg: s.leftLeg,
  leftLeg: s.rightLeg,
  lean: s.lean && [-s.lean[0], s.lean[1]],
  twist: s.twist === undefined ? undefined : -s.twist,
  head: s.head && [-s.head[0], -s.head[1]],
});

export const steps = {
  stand: {},
  /** One hand waves hello, the weight on one leg. */
  wave: {
    right: [
      [1, 0.25, 0.25],
      [0.25, 1, 0.2],
    ],
    lean: [-0.08, 0],
    head: [0.18, 0],
    rightLeg: [
      [0.16, -1, 0.1],
      [0.05, -1, -0.12],
    ],
  },
  /** Hands on the hips, one hip out. */
  sass: {
    right: [
      [0.85, -0.75, -0.25],
      [-0.75, -0.55, 0.45],
    ],
    left: [
      [0.85, -0.75, -0.25],
      [-0.75, -0.55, 0.45],
    ],
    lean: [0.14, 0],
    head: [-0.2, 0.15],
    leftLeg: [
      [0.3, -1, 0.05],
      [0.2, -1, 0],
    ],
  },
  /** Both arms out and up, a big finish. */
  star: {
    right: [
      [1, 0.75, 0.1],
      [0.8, 1, 0.15],
    ],
    left: [
      [1, 0.75, 0.1],
      [0.8, 1, 0.15],
    ],
    rightLeg: [
      [0.36, -1, 0],
      [0.32, -1, 0],
    ],
    leftLeg: [
      [0.36, -1, 0],
      [0.32, -1, 0],
    ],
    lean: [0, -0.06],
  },
  /** Rolls the arms in front, knees soft. */
  groove: {
    right: [
      [0.6, -0.75, 0.4],
      [-0.55, 0.35, 0.9],
    ],
    left: [
      [0.6, -0.85, 0.2],
      [-0.4, 0.05, 1],
    ],
    lean: [0.1, 0.1],
    twist: 0.35,
    head: [0.15, 0],
    rightLeg: [
      [0.2, -1, 0.5],
      [0.05, -1, -0.45],
    ],
    leftLeg: [
      [0.2, -1, 0.35],
      [0.05, -1, -0.35],
    ],
  },
  /** One arm points up to the side, the other back down: disco. */
  disco: {
    right: [
      [0.85, 0.85, 0.15],
      [0.75, 1, 0.1],
    ],
    left: [
      [0.75, -0.8, -0.1],
      [0.7, -0.8, 0.1],
    ],
    lean: [-0.1, 0],
    twist: -0.2,
    head: [0.12, 0.35],
    leftLeg: [
      [0.4, -1, 0.05],
      [0.3, -1, 0],
    ],
  },
  /** A knee up and the opposite hand forwards. */
  kick: {
    right: [
      [0.7, -0.6, -0.4],
      [0.4, -0.2, 0.9],
    ],
    left: [
      [0.55, -0.1, 0.9],
      [-0.1, 0.65, 0.8],
    ],
    rightLeg: [
      [0.15, -0.45, 0.9],
      [0.1, -1, 0.05],
    ],
    lean: [-0.08, -0.05],
    head: [-0.12, 0],
  },
} satisfies Record<string, Step>;

const routine: readonly Step[] = [
  steps.groove,
  mirror(steps.groove),
  steps.groove,
  mirror(steps.groove),
  steps.wave,
  mirror(steps.wave),
  steps.sass,
  mirror(steps.sass),
  steps.disco,
  mirror(steps.disco),
  steps.disco,
  mirror(steps.disco),
  steps.kick,
  mirror(steps.kick),
  steps.star,
  steps.star,
];
const poses = routine.map(poseOf);

/** The twin's own dance at a beat of the music: a step on every beat, quick in, then held. */
export function ownDance(beat: number): BodySkeleton {
  const at = ((beat % poses.length) + poses.length) % poses.length;
  const i = Math.floor(at);
  const t = Math.min(1, (at - i) / 0.62);
  const eased = t * t * (3 - 2 * t);
  return between(poses[(i + poses.length - 1) % poses.length]!, poses[i]!, eased);
}
