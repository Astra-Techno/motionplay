/**
 * The batter's own cricket: a still stance, the bat lifted as the ball comes, and a drive, a pull
 * or a cut. Pure. The player's swing starts a stroke, and its timing or the player's own bat picks
 * which one; the figure never copies the player's body, because a phone may send only 7 readings a
 * second and copying those looks like dancing. With a real bat in their hands he holds his the same
 * way while he waits (`follow.ts`); the stroke itself is drawn, because a fast bat is a blur.
 *
 * Written for a right-hander, in the man's own metres: x to the off side, y up, z to the bowler,
 * from the middle of the stance on the ground. A left-hander is the mirror image.
 */
import type { BodySide } from '@mp/game-kit';
import {
  about,
  add,
  carry,
  clamp,
  cross,
  facing,
  fist,
  holding,
  mirror,
  mix,
  placed,
  size,
  soft,
  solve,
  sub,
  swing as swingTo,
  mul,
  unit,
  type Build,
  type Foot,
  type Quat,
  type Vec,
} from './body';

export type P = Vec;

/** From the top of the backlift until the bat meets the ball. */
export const downswingMs = 130;
/** A swing for fun, from the stance: the bat has to go up first. */
export const practiceMs = 330;
/** A whole stroke after the ball was met: through, finish, and back to the stance. */
export const recoverMs = 1500;

export type StrokeName = 'drive' | 'pull' | 'cut';

/** Where the ball of a foot stands, where it points (0 to the bowler, PI/2 to the off side) and how
 * far its heel is up (radians). */
type FootAt = readonly [x: number, z: number, yaw: number, heel: number];

export interface Pose {
  /** Middle of the hip joints over the ground. */
  hips: P;
  /** The hips and the chest turned: 0 to the bowler, PI/2 to the off side. */
  waist: number;
  chest: number;
  /** How far the neck is ahead of the hips, for a trunk one metre long. */
  lean: readonly [x: number, z: number];
  front: FootAt;
  back: FootAt;
  /** Between the two hands. */
  grip: P;
  /** From the hands to the bat's toe, and the way its face looks. */
  bat: P;
  face: P;
  /** What his eyes are on. */
  look: P;
  /** Where the elbows of the top and the bottom hand point: to his left, up, ahead of his chest. */
  topElbow: P;
  lowElbow: P;
}

const bowlerFace: P = [0.7, 1.5, 9];
const guard: Pose = {
  hips: [-0.05, 0.85, -0.01],
  waist: 1.42,
  chest: 1.25,
  lean: [0.38, 0.03],
  front: [0.07, 0.25, 1.3, 0],
  back: [0.06, -0.21, 1.6, 0],
  grip: [0.27, 0.8, -0.05],
  bat: [0.0, -0.965, -0.26],
  face: [0.1, 0, 1],
  look: bowlerFace,
  topElbow: [0.9, -0.5, 0.2],
  lowElbow: [-0.6, -0.7, -0.3],
};
const top: Pose = {
  hips: [-0.03, 0.85, -0.04],
  waist: 1.45,
  chest: 1.4,
  lean: [0.29, 0.0],
  front: [0.07, 0.27, 1.25, 0.1],
  back: [0.06, -0.21, 1.6, 0],
  grip: [0.29, 1.07, -0.3],
  bat: [0.3, 0.78, -0.55],
  face: [0.6, -0.45, -0.6],
  look: bowlerFace,
  topElbow: [0.9, -0.15, 0.45],
  lowElbow: [-1, -0.45, 0.1],
};
/** Presses forward just before the ball arrives. */
const stride: Pose = {
  ...top,
  hips: [0.0, 0.83, 0.05],
  front: [0.13, 0.45, 1.05, 0],
  back: [0.06, -0.21, 1.55, 0.12],
  lean: [0.31, 0.08],
};

type Key = readonly [ms: number, pose: Pose];
const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The blade's middle, below the hands: here the bat meets the ball. */
export const sweetSpot = 0.5;

/** The keys of a stroke, 0 = the ball is met. `aim` is where the ball is then. */
function keysOf(stroke: StrokeName, aim: P): Key[] {
  const meet = (bat: P): Pick<Pose, 'bat' | 'grip' | 'look'> => {
    const d = unit(bat);
    return { bat: d, grip: add(aim, d, -sweetSpot), look: add(aim, [-0.15, 0, 0.5]) };
  };
  switch (stroke) {
    case 'drive': {
      const at: Pose = {
        hips: [0.09, 0.83, 0.2],
        waist: 1.1,
        chest: 1.05,
        lean: [0.27, 0.17],
        front: [0.22, 0.56, 0.95, 0],
        back: [0.07, -0.21, 1.35, 0.55],
        face: [-0.1, 0.1, 1],
        topElbow: [0.85, 0.35, 0.3],
        lowElbow: [-0.45, -0.85, -0.1],
        ...meet([0.56, -0.82, 0.08]),
      };
      return [
        [
          -60,
          {
            ...at,
            hips: [0.05, 0.83, 0.13],
            waist: 1.25,
            chest: 1.25,
            grip: [0.26, 1.08, 0.06],
            bat: [0.2, -0.28, -0.94],
            face: [0.3, -0.9, 0.3],
            back: [0.06, -0.21, 1.45, 0.3],
          },
        ],
        [0, at],
        [
          80,
          {
            ...at,
            hips: [0.1, 0.83, 0.23],
            waist: 0.95,
            chest: 0.8,
            grip: [0.43, 1.24, 0.6],
            bat: [0.18, 0.02, 0.98],
            face: [-0.1, 1, 0],
            look: [0.6, 0.8, 1.6],
            topElbow: [0.75, 0.5, 0.45],
          },
        ],
        [
          180,
          {
            ...at,
            hips: [0.11, 0.84, 0.25],
            waist: 0.85,
            chest: 0.6,
            lean: [0.22, 0.2],
            back: [0.07, -0.21, 1.2, 0.75],
            grip: [0.28, 1.5, 0.6],
            bat: [-0.16, 0.96, 0.22],
            face: [0.1, 0.2, -1],
            look: [0.5, 1.4, 6],
            topElbow: [0.7, 0.45, 0.6],
            lowElbow: [-0.35, -0.8, 0.3],
          },
        ],
        [
          330,
          {
            ...at,
            hips: [0.11, 0.85, 0.26],
            waist: 0.8,
            chest: 0.5,
            lean: [0.16, 0.16],
            back: [0.07, -0.21, 1.15, 0.8],
            grip: [0.08, 1.52, 0.55],
            bat: [-0.5, 0.42, -0.76],
            face: [0.2, -0.85, -0.6],
            look: bowlerFace,
            topElbow: [0.6, 0.4, 0.8],
            lowElbow: [-0.3, -0.7, 0.6],
          },
        ],
      ];
    }
    case 'pull': {
      const at: Pose = {
        hips: [-0.03, 0.85, 0.0],
        waist: 0.75,
        chest: 0.8,
        lean: [0.22, 0.1],
        front: [-0.06, 0.27, 0.55, 0.1],
        back: [0.07, -0.22, 1.1, 0.25],
        face: [-0.8, 0.12, 0.58],
        topElbow: [0.8, -0.35, 0.2],
        lowElbow: [-0.5, -0.8, -0.1],
        ...meet([0.6, -0.4, 0.69]),
      };
      return [
        [
          -60,
          {
            ...at,
            waist: 1.1,
            chest: 1.2,
            grip: [0.33, 1.0, 0.02],
            bat: [0.88, 0.12, -0.46],
            face: [0.45, 0.1, 0.9],
            back: [0.07, -0.22, 1.4, 0.1],
          },
        ],
        [0, at],
        [
          80,
          {
            ...at,
            waist: 0.35,
            chest: 0.2,
            back: [0.07, -0.22, 0.8, 0.45],
            grip: [0.1, 1.0, 0.47],
            bat: [-0.5, 0.0, 0.86],
            face: [-0.86, 0.15, -0.5],
            look: [0.0, 0.9, 2],
          },
        ],
        [
          180,
          {
            ...at,
            hips: [-0.05, 0.86, 0.02],
            waist: 0.05,
            chest: -0.3,
            lean: [0.1, 0.08],
            back: [0.07, -0.22, 0.5, 0.6],
            grip: [-0.26, 1.2, 0.34],
            bat: [-0.88, 0.35, -0.3],
            face: [0.2, 0.3, -0.93],
            look: [-3, 1, 6],
            topElbow: [0.8, -0.1, 0.4],
            lowElbow: [-0.3, -0.8, 0.4],
          },
        ],
        [
          330,
          {
            ...at,
            hips: [-0.06, 0.87, 0.02],
            waist: -0.1,
            chest: -0.5,
            lean: [0.06, 0.06],
            back: [0.07, -0.22, 0.4, 0.65],
            grip: [-0.3, 1.42, 0.16],
            bat: [-0.4, 0.38, -0.83],
            face: [0.65, -0.4, -0.5],
            look: [-5, 1.2, 8],
            topElbow: [0.8, 0.1, 0.5],
            lowElbow: [-0.2, -0.5, 0.8],
          },
        ],
      ];
    }
    case 'cut': {
      const at: Pose = {
        hips: [-0.07, 0.81, -0.05],
        waist: 1.5,
        chest: 1.4,
        lean: [0.38, 0.03],
        front: [0.05, 0.27, 1.25, 0.4],
        back: [0.16, -0.2, 1.75, 0],
        face: [0.1, 0.35, 0.93],
        topElbow: [0.75, -0.2, 0.3],
        lowElbow: [-0.5, -0.8, -0.1],
        ...meet([0.86, -0.46, 0.14]),
      };
      return [
        [
          -60,
          {
            ...at,
            chest: 1.65,
            grip: [0.3, 1.12, -0.12],
            bat: [0.62, 0.3, -0.72],
            face: [0.6, 0.35, 0.7],
          },
        ],
        [0, at],
        [
          80,
          {
            ...at,
            chest: 1.2,
            waist: 1.4,
            grip: [0.46, 0.98, 0.32],
            bat: [0.62, -0.12, 0.78],
            face: [-0.45, 0.75, 0.5],
            look: [1.6, 0.7, 0.8],
          },
        ],
        [
          180,
          {
            ...at,
            chest: 0.95,
            waist: 1.25,
            hips: [-0.05, 0.83, -0.02],
            lean: [0.28, 0.06],
            grip: [0.3, 1.2, 0.44],
            bat: [-0.2, 0.55, 0.81],
            face: [-0.4, 0.75, -0.6],
            look: [4, 1, 2],
            lowElbow: [-0.4, -0.7, 0.3],
          },
        ],
        [
          330,
          {
            ...at,
            chest: 0.85,
            waist: 1.2,
            hips: [-0.05, 0.84, 0.0],
            lean: [0.2, 0.05],
            grip: [0.1, 1.38, 0.42],
            bat: [-0.66, 0.68, -0.3],
            face: [0.2, -0.2, -0.95],
            look: [6, 1, 3],
            topElbow: [0.7, 0.2, 0.6],
            lowElbow: [-0.3, -0.7, 0.5],
          },
        ],
      ];
    }
  }
}

/** All the numbers of a pose in a row, and back. */
const flat = (p: Pose): number[] => [
  ...p.hips,
  p.waist,
  p.chest,
  ...p.lean,
  ...p.front,
  ...p.back,
  ...p.grip,
  ...p.bat,
  ...p.face,
  ...p.look,
  ...p.topElbow,
  ...p.lowElbow,
];
function posed(v: readonly number[]): Pose {
  const three = (i: number): P => [v[i]!, v[i + 1]!, v[i + 2]!];
  const four = (i: number): FootAt => [v[i]!, v[i + 1]!, v[i + 2]!, v[i + 3]!];
  const bat = unit(three(18));
  // The face stays square to the blade.
  const face = three(21);
  return {
    hips: three(0),
    waist: v[3]!,
    chest: v[4]!,
    lean: [v[5]!, v[6]!],
    front: four(7),
    back: four(11),
    grip: three(15),
    bat,
    face: unit(add(face, bat, -dot(face, bat))),
    look: three(24),
    topElbow: three(27),
    lowElbow: three(30),
  };
}
const blend = (a: Pose, b: Pose, u: number): Pose => {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const [p, q] = [flat(a), flat(b)];
  return posed(p.map((v, i) => v + (q[i]! - v) * u));
};
/** On the way back from a finish the bat comes down in front of him, not through him. */
const relaxed = (p: Pose): Pose => ({
  ...p,
  chest: 0.9,
  waist: 1.1,
  lean: [0.2, 0.06],
  grip: [0.3, 1.02, 0.24],
  bat: [0.12, 0.35, 0.93],
  face: [-0.3, 0.9, -0.3],
  look: bowlerFace,
  topElbow: [0.8, -0.4, 0.3],
  lowElbow: [-0.6, -0.8, 0],
});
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
  private eyes = 0;
  private watching = false;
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
    this.step = to(this.step, near && toBat < 330 ? 1 : 0, 300);
    if (this.stroke) {
      this.stroke.at += ms;
      if (this.stroke.at >= recoverMs) this.stroke = null;
    }
    if (!this.stroke) this.watching = false;
    this.eyes = to(this.eyes, this.watching ? 1 : 0, 450);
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
    const finish = keys.at(-1)![1];
    keys.push([700, finish], [1080, relaxed(finish)], [recoverMs, guard]);
    this.stroke = { keys, at: -inMs };
    this.watching = false;
  }

  /** The ball he has just hit flies for six: he looks up after it and holds his finish. */
  watch(): void {
    this.watching = this.stroke !== null;
  }

  get playing(): boolean {
    return this.stroke !== null;
  }

  /** The stance that goes with a bat held like this: the higher its tip, the more he is wound up. */
  private asHeld(bat: P): Pose {
    // Towards the leg side his own body is in the way: there the bat goes behind it.
    const inside = soft(-bat[0] * 1.3) * (1 - bat[1] * bat[1]);
    bat = unit([bat[0] * (1 - 0.65 * inside), bat[1], bat[2] - 0.75 * inside]);
    const up = soft((bat[1] + 0.75) / 1.35);
    const body = blend(blend(guard, top, up), stride, soft(this.step) * up);
    // A bat held out to a side takes the hands a little with it.
    const aside = 0.1 * bat[0] * (1 - bat[1] * bat[1]);
    return posed(flat({ ...body, grip: add(body.grip, [aside, 0, 0]), bat }));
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
    let now = through(s.keys, s.at);
    const eyes = soft(this.eyes);
    if (eyes > 0)
      now = {
        ...now,
        look: mix(now.look, [now.look[0], 6, 11], eyes),
        grip: add(now.grip, [0, 0.03 * eyes, 0]),
      };
    // The finish is held a moment, then he goes back into the stance.
    return blend(now, waiting, soft((s.at - 1080) / (recoverMs - 1080)));
  }

  /** How far the front and the back foot are off the ground: a foot that moves is lifted. */
  steps(): readonly [front: number, back: number] {
    const s = this.stroke;
    if (!s) return [0.05 * Math.sin(Math.PI * soft(this.step)), 0];
    const [a, b] = [through(s.keys, s.at - 12), through(s.keys, s.at + 12)];
    const lifted = (p: FootAt, q: FootAt) =>
      0.07 * Math.tanh((0.5 * Math.hypot(p[0] - q[0], p[1] - q[1])) / 0.024);
    return [lifted(a.front, b.front), lifted(a.back, b.back)];
  }
}

// ---- From a pose to the man's bones.

/** Half the way between the two hands on the handle. */
export const handsApart = 0.055;
/** How far a hand may turn round the handle to go with its arm, and how far a wrist bends, radians. */
const [slipMost, bendMost] = [1.1, 0.65];
/** The elbows among the bones (`body.ts`). */
const elbow = { L: 7, R: 15 } as const;
/** How the palms lie round the handle, away from square to the face (radians). */
const palmTurn = { top: 0.55, low: 0.35 } as const;

export interface BatterFigure {
  /** Each bone from its parent (`body.ts`), and the hips over the middle of the stance on the
   * ground; x to HIS left, as in the drawn man. */
  readonly turns: Quat[];
  readonly hips: Vec;
  /** In the game's own directions (x to the right of the picture), from the middle of the stance: the
   * middle between the hands on the handle, from there to the toe, and the way the face looks. */
  readonly bat: { readonly at: P; readonly dir: P; readonly face: P };
}

/** From a right-hander's x (off side) to the man's (his left), and back. */
const own = (p: P): Vec => [-p[0], p[1], p[2]];

export function batterFigure(
  pose: Pose,
  side: BodySide,
  build: Build,
  lifted: readonly [number, number] = [0, 0],
): BatterFigure {
  const trunk = unit([-pose.lean[0], 1, pose.lean[1]]);
  const ahead = (yaw: number): Vec => [-Math.sin(yaw), 0, Math.cos(yaw)];
  const pelvis = facing(ahead(pose.waist), mix([0, 1, 0], trunk, 0.45));
  const chest = facing(ahead(pose.chest), trunk);
  const hips = own(pose.hips);
  const eyes = add(add(hips, [0, 0.12, 0]), trunk, 0.6);
  const head = facing(sub(own(pose.look), eyes), mix([0, 1, 0], trunk, 0.35));
  const [left, up, out] = [
    unit(cross(trunk, ahead(pose.chest))),
    trunk,
    unit(add(ahead(pose.chest), trunk, -dot(ahead(pose.chest), trunk))),
  ];
  const by = (p: P): Vec => add(add(add([0, 0, 0], left, p[0]), up, p[1]), out, p[2]);
  const foot = (f: FootAt, high: number): Foot => ({
    x: -f[0],
    z: f[1],
    yaw: -f[2],
    pitch: f[3] + high * 4,
    up: high,
  });
  const knee = (f: FootAt): Vec =>
    add(add([0, 0.1, 0], ahead(f[2]), 0.75), ahead(pose.waist), 0.25);
  const [bat, face] = [own(pose.bat), own(pose.face)];
  // Both palms round the handle: the top hand's back to the bowler, the other palm behind the bat.
  const across = cross(bat, face);
  const palm = (s: 1 | -1, a: number): Vec =>
    add(add([0, 0, 0], face, s * Math.cos(a)), across, Math.sin(a));
  let grip = own(pose.grip);
  let made: ReturnType<typeof solve>;
  // Where each forearm points; the first time from the shoulder, then from the elbow just found.
  let elbows: Record<'L' | 'R', Vec> | null = null;
  for (let i = 0; ; i++) {
    const hold = (s: 'L' | 'R', k: number, p: Vec, shoulder: Vec) => {
      const at = add(grip, bat, k);
      let hand = holding(build, s, bat, p);
      // The handle lies aslant in the fingers: the hand goes some way with the arm.
      const arm = unit(sub(at, elbows?.[s] ?? shoulder));
      const long = unit([
        -2 * (hand[0] * hand[1] - hand[2] * hand[3]),
        -(1 - 2 * (hand[0] ** 2 + hand[2] ** 2)),
        -2 * (hand[1] * hand[2] + hand[0] * hand[3]),
      ]);
      // First round the handle, as far as a glove may slip unseen, then a bend of the wrist.
      const [u, v] = [long, arm].map((q) => unit(add(q, bat, -dot(q, bat)))) as [Vec, Vec];
      const round = Math.atan2(dot(cross(u, v), bat), dot(u, v));
      const slip = about(bat, clamp(round * 0.85, -slipMost, slipMost));
      const slipped = carry(slip, long);
      const bend = Math.acos(clamp(dot(slipped, arm), -1, 1));
      const share = bend < 1e-3 ? 0 : 1 - (bendMost * Math.tanh(bend / bendMost)) / bend;
      hand = mul(swingTo(slipped, arm, share), mul(slip, hand));
      return { at, hand };
    };
    const neck = add(add(hips, [0, 0.12, 0]), trunk, 0.4);
    const t = hold('L', -handsApart, palm(-1, palmTurn.top), add(neck, left, 0.17));
    const l = hold('R', handsApart, palm(1, palmTurn.low), add(neck, left, -0.17));
    made = solve(
      {
        hips,
        pelvis,
        chest,
        head,
        feet: { L: foot(pose.front, lifted[0]), R: foot(pose.back, lifted[1]) },
        knees: { L: knee(pose.front), R: knee(pose.back) },
        arms: {
          L: { ...t, pole: by(pose.topElbow) },
          R: { ...l, pole: by(pose.lowElbow) },
        },
      },
      build,
    );
    // Both hands must really be on the handle: if one is not, the bat comes a little closer.
    const at = placed(made, build);
    elbows = { L: at.at[elbow.L]!, R: at.at[elbow.R]! };
    const [gapL, gapR] = [sub(fist(at, build, 'L'), t.at), sub(fist(at, build, 'R'), l.at)];
    if (i >= 3 || Math.max(size(gapL), size(gapR)) < 0.004) break;
    grip = add(grip, size(gapL) > size(gapR) ? gapL : gapR, 1.05);
  }
  const done = side === 'right' ? made : mirror(made);
  const m = side === 'right' ? -1 : 1;
  const seen = (p: Vec): P => [p[0] * m, p[1], p[2]];
  return {
    turns: done.turns,
    hips: done.hips,
    bat: { at: seen(grip), dir: seen(bat), face: seen(face) },
  };
}

/** Which stroke a swing plays: early goes round to the leg side, late is cut behind point. */
export function strokeFor(off: number, perfect: number): StrokeName {
  return Math.abs(off) <= perfect ? 'drive' : off < 0 ? 'pull' : 'cut';
}
