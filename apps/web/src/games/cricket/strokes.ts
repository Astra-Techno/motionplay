/**
 * The batter's own cricket: a still stance, the bat lifted as the ball comes, and a drive, a pull
 * or a cut. Pure. The player's swing starts a stroke, and its timing or the player's own bat picks
 * which one; the figure never copies the player's body, because a phone may send only 7 readings a
 * second and copying those looks like dancing. With a real bat in their hands he holds his the same
 * way while he waits (`follow.ts`); the stroke itself is drawn, because a fast bat is a blur.
 *
 * Written for a right-hander, in metres on the figure's own scale: x to the off side, y up, z to
 * the bowler, from the middle of the stance on the ground. A left-hander is the mirror image.
 */
import type { BodySide, BodySkeleton } from '@mp/game-kit';

export type P = readonly [x: number, y: number, z: number];

/** From the top of the backlift until the bat meets the ball. */
export const downswingMs = 130;
/** A swing for fun, from the stance: the bat has to go up first. */
export const practiceMs = 330;
/** A whole stroke after the ball was met: through, finish, and back to the stance. */
export const recoverMs = 1500;

export type StrokeName = 'drive' | 'pull' | 'cut';

export interface Pose {
  /** Middle of the hips over the ground. */
  hips: P;
  /** The chest (and the hips) turned: 0 to the bowler, PI/2 to the off side. */
  chest: number;
  waist: number;
  /** How far the head is ahead of the hips, for a trunk one metre long. */
  lean: readonly [x: number, z: number];
  front: readonly [x: number, z: number];
  back: readonly [x: number, z: number];
  /** Between the two hands. */
  grip: P;
  /** From the hands to the bat's toe, and the way its face looks. */
  bat: P;
  face: P;
}

const guard: Pose = {
  hips: [0, 0.81, 0],
  chest: 1.35,
  waist: 1.4,
  lean: [0.3, 0.04],
  front: [0.03, 0.22],
  back: [0, -0.2],
  grip: [0.26, 0.85, 0.04],
  bat: [0.02, -0.98, -0.16],
  face: [0.1, 0, 1],
};
const top: Pose = {
  hips: [0.01, 0.8, -0.02],
  chest: 1.5,
  waist: 1.42,
  lean: [0.22, 0.0],
  front: [0.04, 0.26],
  back: [0, -0.2],
  grip: [0.18, 1.1, -0.15],
  bat: [0.12, 0.76, -0.64],
  face: [0.6, -0.55, -0.5],
};
/** Steps into the ball just before it arrives. */
const stride: Pose = {
  ...top,
  hips: [0.05, 0.785, 0.09],
  front: [0.12, 0.4],
  lean: [0.24, 0.08],
};

type Key = readonly [ms: number, pose: Pose];
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const size = (a: P) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: P): P => {
  const k = size(a) || 1;
  return [a[0] / k, a[1] / k, a[2] / k];
};
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const soft = (v: number) => clamp01(v) ** 2 * (3 - 2 * clamp01(v));

/** The blade's middle, below the hands: here the bat meets the ball. */
export const sweetSpot = 0.5;

/** The keys of a stroke, 0 = the ball is met. `aim` is where the ball is then. */
function keysOf(stroke: StrokeName, aim: P): Key[] {
  const meet = (bat: P): Pick<Pose, 'bat' | 'grip'> => {
    const d = unit(bat);
    return { bat: d, grip: add(aim, d, -sweetSpot) };
  };
  switch (stroke) {
    case 'drive': {
      const at: Pose = {
        hips: [0.1, 0.77, 0.2],
        chest: 1.0,
        waist: 0.95,
        lean: [0.24, 0.2],
        front: [0.16, 0.44],
        back: [0, -0.2],
        face: [-0.1, 0.5, 0.85],
        ...meet([0.24, -0.8, 0.5]),
      };
      return [
        [
          -62,
          {
            ...at,
            hips: [0.07, 0.78, 0.13],
            chest: 1.3,
            waist: 1.2,
            grip: [0.27, 1.0, 0.0],
            bat: [0.12, -0.3, -0.94],
            face: [0.25, -0.95, 0.25],
          },
        ],
        [0, at],
        [
          80,
          {
            ...at,
            hips: [0.11, 0.78, 0.23],
            chest: 0.7,
            waist: 0.7,
            grip: [0.36, 1.22, 0.58],
            bat: [0.12, 0.3, 0.95],
            face: [0, 0.95, -0.3],
          },
        ],
        [
          180,
          {
            ...at,
            hips: [0.12, 0.8, 0.25],
            chest: 0.42,
            waist: 0.5,
            lean: [0.1, 0.1],
            grip: [0.12, 1.44, 0.5],
            bat: [-0.4, 0.85, 0.3],
            face: [0.1, 0.35, -0.93],
          },
        ],
        [
          320,
          {
            ...at,
            hips: [0.12, 0.8, 0.25],
            chest: 0.3,
            waist: 0.45,
            lean: [0.05, 0.06],
            grip: [-0.08, 1.46, 0.3],
            bat: [-0.72, 0.36, -0.6],
            face: [0.5, -0.3, -0.8],
          },
        ],
      ];
    }
    case 'pull': {
      const at: Pose = {
        hips: [0.0, 0.79, 0.04],
        chest: 0.85,
        waist: 0.8,
        lean: [0.16, 0.12],
        front: [-0.06, 0.3],
        back: [0.03, -0.2],
        face: [-0.6, 0.1, 0.8],
        ...meet([0.66, -0.42, 0.62]),
      };
      return [
        [
          -62,
          {
            ...at,
            chest: 1.25,
            waist: 1.1,
            grip: [0.26, 1.06, 0.02],
            bat: [0.75, 0.05, -0.66],
            face: [0.6, 0.1, 0.75],
          },
        ],
        [0, at],
        [
          75,
          {
            ...at,
            chest: 0.35,
            waist: 0.4,
            grip: [0.02, 1.02, 0.44],
            bat: [-0.35, -0.02, 0.94],
            face: [-0.94, 0.1, -0.35],
          },
        ],
        [
          170,
          {
            ...at,
            chest: -0.1,
            waist: 0.05,
            lean: [0.06, 0.06],
            grip: [-0.26, 1.18, 0.28],
            bat: [-0.93, 0.25, 0.1],
            face: [-0.1, 0.2, -0.95],
          },
        ],
        [
          320,
          {
            ...at,
            chest: -0.3,
            waist: -0.05,
            lean: [0.03, 0.04],
            grip: [-0.28, 1.36, 0.08],
            bat: [-0.6, 0.35, -0.72],
            face: [0.65, 0.1, -0.7],
          },
        ],
      ];
    }
    case 'cut': {
      const at: Pose = {
        hips: [0.05, 0.78, -0.03],
        chest: 1.35,
        waist: 1.3,
        lean: [0.32, 0.02],
        front: [0.05, 0.26],
        back: [0.14, -0.2],
        face: [0.3, 0.45, 0.8],
        ...meet([0.8, -0.55, 0.16]),
      };
      return [
        [
          -62,
          {
            ...at,
            chest: 1.5,
            grip: [0.3, 1.1, -0.08],
            bat: [0.6, 0.15, -0.78],
            face: [0.7, 0.3, 0.6],
          },
        ],
        [0, at],
        [
          80,
          {
            ...at,
            chest: 1.1,
            waist: 1.15,
            grip: [0.42, 0.98, 0.3],
            bat: [0.72, -0.05, 0.69],
            face: [-0.6, 0.45, 0.65],
          },
        ],
        [
          180,
          {
            ...at,
            chest: 0.85,
            waist: 1.0,
            lean: [0.2, 0.06],
            grip: [0.26, 1.18, 0.38],
            bat: [0.1, 0.55, 0.83],
            face: [-0.6, 0.7, -0.35],
          },
        ],
        [
          320,
          {
            ...at,
            chest: 0.75,
            waist: 0.95,
            lean: [0.14, 0.05],
            grip: [0.08, 1.38, 0.28],
            bat: [-0.4, 0.88, 0.05],
            face: [-0.3, -0.1, -0.95],
          },
        ],
      ];
    }
  }
}

/** All the numbers of a pose in a row, and back. */
const flat = (p: Pose): number[] => [
  ...p.hips,
  p.chest,
  p.waist,
  ...p.lean,
  ...p.front,
  ...p.back,
  ...p.grip,
  ...p.bat,
  ...p.face,
];
function posed(v: readonly number[]): Pose {
  const three = (i: number): P => [v[i]!, v[i + 1]!, v[i + 2]!];
  const bat = unit(three(14));
  // The face stays square to the blade.
  const face = three(17);
  return {
    hips: three(0),
    chest: v[3]!,
    waist: v[4]!,
    lean: [v[5]!, v[6]!],
    front: [v[7]!, v[8]!],
    back: [v[9]!, v[10]!],
    grip: three(11),
    bat,
    face: unit(add(face, bat, -dot(face, bat))),
  };
}
const blend = (a: Pose, b: Pose, u: number): Pose => {
  const [p, q] = [flat(a), flat(b)];
  return posed(p.map((v, i) => v + (q[i]! - v) * u));
};
/** Through all the keys without stopping at any: the bat is fastest where it meets the ball. */
function through(keys: readonly Key[], ms: number): Pose {
  if (ms <= keys[0]![0]) return keys[0]![1];
  if (ms >= keys.at(-1)![0]) return keys.at(-1)![1];
  const i = keys.findIndex(([t]) => t > ms) - 1;
  const [t0, a] = keys[i]!,
    [t1, b] = keys[i + 1]!;
  const before = keys[i - 1],
    after = keys[i + 2];
  const [p, q] = [flat(a), flat(b)];
  const [o, r] = [before && flat(before[1]), after && flat(after[1])];
  const h = t1 - t0;
  const u = (ms - t0) / h;
  return posed(
    p.map((v, k) => {
      const w = q[k]!;
      // Speeds at both ends, from the neighbours; the first and the last key are at rest.
      const m0 = o ? ((w - o[k]!) / (t1 - before![0])) * h : 0;
      const m1 = r ? ((r[k]! - v) / (after![0] - t0)) * h : 0;
      const [u2, u3] = [u * u, u * u * u];
      return (
        (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * w + (u3 - u2) * m1
      );
    }),
  );
}

/** Where bat and ball meet when there is no ball: beside the front pad. */
const inTheAir: P = [0.5, 0.62, 0.62];
const reachable = (p: P): P => [
  Math.min(0.72, Math.max(0.3, p[0])),
  Math.min(1.05, Math.max(0.35, p[1])),
  Math.min(0.8, Math.max(-0.05, p[2])),
];

/** The batter's body from one moment to the next: every change starts where he is now. */
export class Batsman {
  private lift = 0;
  private step = 0;
  private clock = 0;
  private held: { direction: P; weight: number } | null = null;
  private stroke: { keys: readonly Key[]; at: number } | null = null;

  /**
   * `toBat`: ms until the ball now in the air should be hit; Infinity without one. The bat stays up
   * `waitMs` longer for a swing that is seen late.
   */
  advance(ms: number, toBat = Infinity, waitMs = 0): void {
    this.clock += ms;
    const near = toBat < 1100 && toBat > -420 - waitMs;
    const to = (now: number, want: number, each: number) =>
      now + Math.max(-ms / each, Math.min(ms / each, want - now));
    this.lift = to(this.lift, near ? 1 : 0, 520);
    this.step = to(this.step, near && toBat < 240 ? 1 : 0, 260);
    if (!this.stroke) return;
    this.stroke.at += ms;
    if (this.stroke.at >= recoverMs) this.stroke = null;
  }

  /** Where the player's own bat points, and how much that counts (0..1). */
  hold(direction: P, weight: number): void {
    this.held = weight > 0 ? { direction, weight } : null;
  }

  /** Plays a stroke that meets the ball at `aim` in `inMs`; without a ball the bat goes up first. */
  play(name: StrokeName, inMs = practiceMs, aim: P = inTheAir): void {
    const from = this.pose();
    const keys: Key[] = [[-inMs, from]];
    if (inMs > downswingMs + 60) keys.push([-downswingMs, stride]);
    keys.push(...keysOf(name, reachable(aim)).filter(([t]) => t > -inMs + 25));
    this.stroke = { keys, at: -inMs };
  }

  get playing(): boolean {
    return this.stroke !== null;
  }

  /** The stance that goes with a bat held like this: the higher its tip, the more he is wound up. */
  private asHeld(bat: P): Pose {
    const up = soft((bat[1] + 0.75) / 1.35);
    const body = blend(blend(guard, top, up), stride, soft(this.step) * up);
    return posed(flat({ ...body, bat }));
  }

  pose(): Pose {
    const own = blend(blend(guard, top, soft(this.lift)), stride, soft(this.step));
    const calm = this.held
      ? blend(own, this.asHeld(this.held.direction), soft(this.held.weight))
      : own;
    // Breathing, and nothing else: a batter waits with a still head.
    const breath = 0.004 * Math.sin(this.clock * 0.0021);
    const waiting: Pose = { ...calm, grip: add(calm.grip, [0, 1, 0], breath) };
    const s = this.stroke;
    if (!s) return waiting;
    // The finish is held a moment, then he goes back into the stance.
    return blend(through(s.keys, s.at), waiting, soft((s.at - 750) / (recoverMs - 750)));
  }
}

// ---- From a pose to the figure's joints.

/** Lengths of the sculpted player (its rig, in metres). */
const rig = {
  upper: 0.245,
  fore: 0.285,
  shoulders: 0.178,
  chest: 0.36,
  waist: 0.065,
  hips: 0.088,
  thigh: 0.38,
  shin: 0.38,
  hipDrop: 0.025,
  ankle: 0.09,
} as const;
/** Half the way between the two hands on the handle. */
const handsApart = 0.055;

/** Where a limb of two bones bends; `to` is pulled in when it is out of reach. */
function bendOf(from: P, to: P, a: number, b: number, pole: P): { mid: P; end: P } {
  const way = sub(to, from);
  const far = Math.min(size(way), (a + b) * 0.998);
  const n = unit(way);
  const x = (a * a - b * b + far * far) / (2 * far);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  const side = unit(sub(pole, add([0, 0, 0], n, dot(pole, n))));
  return { mid: add(add(from, n, x), side, h), end: add(from, n, far) };
}

export interface Figure {
  /** The joints as a camera would give them: only directions count, `player.ts` keeps the lengths. */
  readonly skeleton: BodySkeleton;
  /** The hips over the ground: the figure is put there, so that its feet stay where they are. */
  readonly x: number;
  readonly z: number;
  /** Where the hands have to be, on the same scale. */
  readonly grip: P;
  readonly bat: P;
  readonly face: P;
}

/** `player.ts` calms a real camera's depth by these shares; here depth is exact, so undo it. */
const calm = { hips: 0.7, shoulders: 0.8, trunk: 0.85, arm: 0.85, thigh: 0.8, shin: 0.6 } as const;

export function figureOf(pose: Pose, side: BodySide): Figure {
  const right = (yaw: number): P => [Math.cos(yaw), 0, -Math.sin(yaw)];
  const hips = pose.hips;
  const trunk = unit([pose.lean[0], 1, pose.lean[1]]);
  const across = right(pose.chest);
  const chestLine = unit(sub(across, add([0, 0, 0], trunk, dot(across, trunk))));
  const neck = add(add(hips, [0, rig.waist, 0]), trunk, rig.chest);
  const shoulder = {
    front: add(neck, chestLine, -rig.shoulders),
    back: add(neck, chestLine, rig.shoulders),
  };
  // Both hands must reach the handle: if not, the bat comes a little closer.
  let grip = pose.grip;
  const reach = (rig.upper + rig.fore) * 0.985;
  for (let i = 0; i < 12; i++)
    for (const [s, k] of [
      [shoulder.front, -handsApart],
      [shoulder.back, handsApart],
    ] as const) {
      const way = sub(add(grip, pose.bat, k), s);
      const over = size(way) - reach;
      if (over > 0) grip = add(grip, unit(way), -over);
    }
  const chestOut: P = [Math.sin(pose.chest), 0, Math.cos(pose.chest)];
  const arm = {
    // The top hand's elbow points at the bowler, the other one stays by the body.
    front: bendOf(
      shoulder.front,
      add(grip, pose.bat, -handsApart),
      rig.upper,
      rig.fore,
      add(add([0, -0.7, 0], chestLine, -0.9), chestOut, 0.2),
    ),
    back: bendOf(
      shoulder.back,
      add(grip, pose.bat, handsApart),
      rig.upper,
      rig.fore,
      add(add([0, -1, 0], chestLine, 0.55), chestOut, -0.1),
    ),
  };
  const hipLine = right(pose.waist);
  const socket = (k: number): P => add(add(hips, [0, -rig.hipDrop, 0]), hipLine, k * rig.hips);
  const knees: P = [Math.sin(pose.waist), 0.15, Math.cos(pose.waist)];
  const leg = {
    front: bendOf(
      socket(-1),
      [pose.front[0], rig.ankle, pose.front[1]],
      rig.thigh,
      rig.shin,
      add(knees, [0, 0, 0.5]),
    ),
    back: bendOf(socket(1), [pose.back[0], rig.ankle, pose.back[1]], rig.thigh, rig.shin, knees),
  };

  const m = side === 'right' ? 1 : -1;
  const joints: Record<string, { x: number; y: number; z: number; visible: boolean }> = {};
  const put = (name: string, p: P): P => {
    joints[name] = { x: p[0] * m, y: p[1], z: p[2], visible: true };
    return p;
  };
  const deep = (v: P, k: number): P => [v[0], v[1], v[2] / k];
  const [f, b] = side === 'right' ? (['left', 'right'] as const) : (['right', 'left'] as const);
  const mid = deep(trunk, calm.trunk);
  for (const [name, at, k] of [
    [f, 'front', -1],
    [b, 'back', 1],
  ] as const) {
    const sh = put(`${name}Shoulder`, add(mid, deep(chestLine, calm.shoulders), k * rig.shoulders));
    const { mid: elbow, end: hand } = arm[at];
    const el = put(`${name}Elbow`, add(sh, deep(sub(elbow, shoulder[at]), calm.arm)));
    put(`${name}Wrist`, add(el, deep(sub(hand, elbow), calm.arm)));
    const hip = put(`${name}Hip`, add([0, 0, 0], deep(hipLine, calm.hips), k * rig.hips));
    const { mid: knee, end: foot } = leg[at];
    const kn = put(`${name}Knee`, add(hip, deep(sub(knee, socket(k)), calm.thigh)));
    put(`${name}Ankle`, add(kn, deep(sub(foot, knee), calm.shin)));
  }
  put('nose', [0, 0.75, 0.1]);
  const turn = (p: P): P => [p[0] * m, p[1], p[2]];
  return {
    skeleton: {
      joints: joints as unknown as BodySkeleton['joints'],
      face: { x: 0, y: 0, z: 1 }, // his eyes stay on the bowler
    },
    x: hips[0] * m,
    z: hips[2],
    grip: turn(grip),
    bat: turn(pose.bat),
    face: turn(pose.face),
  };
}

/** Which stroke a swing plays: early goes round to the leg side, late is cut behind point. */
export function strokeFor(off: number, perfect: number): StrokeName {
  return Math.abs(off) <= perfect ? 'drive' : off < 0 ? 'pull' : 'cut';
}
