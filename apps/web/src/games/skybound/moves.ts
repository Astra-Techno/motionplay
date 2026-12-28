/**
 * How the runner moves. Pure: turns for every bone, from what the game says he is doing.
 * The run is a recorded one (art/run.json); standing, jumping, sliding and falling are posed here.
 * All turns are taken from a soldier's stance (arms and legs straight down), each bone from its
 * parent, in a frame with x to his left, y up and z ahead.
 */
export type Quat = [number, number, number, number];
export type Vec = [number, number, number];

// prettier-ignore
export const bones = [
  'pelvis', 'spine', 'chest', 'neck', 'head',
  'clavicleL', 'armL', 'foreL', 'handL', 'thighL', 'shinL', 'footL', 'toeL',
  'clavicleR', 'armR', 'foreR', 'handR', 'thighR', 'shinR', 'footR', 'toeR',
] as const;
export type Bone = (typeof bones)[number];
// prettier-ignore
export const parents = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 0, 9, 10, 11, 2, 13, 14, 15, 0, 17, 18, 19] as const;

export const mul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const back = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];
export function carry(q: Quat, v: Vec): Vec {
  const [x, y, z, w] = q;
  const a = 2 * (y * v[2] - z * v[1]),
    b = 2 * (z * v[0] - x * v[2]),
    c = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a];
}
/** Shortest way from a to b; t may lie outside 0 to 1 to weaken or exaggerate. */
export function between(a: Quat, b: Quat, t: number): Quat {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = dot < 0 ? -1 : 1;
  dot = Math.min(1, dot * s);
  const angle = Math.acos(dot);
  const sin = Math.sin(angle);
  const u = sin < 1e-4 ? 1 - t : Math.sin((1 - t) * angle) / sin;
  const v = (sin < 1e-4 ? t : Math.sin(t * angle) / sin) * s;
  const q: Quat = [0, 1, 2, 3].map((i) => a[i]! * u + b[i]! * v) as Quat;
  const n = Math.hypot(...q);
  return q.map((c) => c / n) as Quat;
}
const still: Quat = [0, 0, 0, 1];
const rad = Math.PI / 180;
/** Degrees: x bows forward, y looks to his left, z leans to his right. Turned z, then x, then y. */
export function turn(x: number, y = 0, z = 0): Quat {
  const q = (a: number, i: number): Quat => {
    const r: Quat = [0, 0, 0, Math.cos((a * rad) / 2)];
    r[i] = Math.sin((a * rad) / 2);
    return r;
  };
  return mul(q(y, 1), mul(q(x, 0), q(z, 2)));
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const tau = 2 * Math.PI;

export interface Recording {
  /** Per picture: four numbers for every bone, as 16-bit whole numbers. */
  readonly run: readonly (readonly number[])[];
}
export interface Doing {
  /** Radians through the stride; 2 pi is a left and a right step. */
  readonly stride: number;
  readonly speed: number;
  /** Sideways, -1 to 1: positive to the right of the picture. */
  readonly lean: number;
  /** 0 on the ground to 1 high in a jump. */
  readonly air: number;
  readonly slide: number;
  readonly crash: number;
  readonly time: number;
}
type Pose = Partial<Record<Bone, Quat>>;

/** Knees up, arms spread for balance: over a log. */
const leap: Pose = {
  pelvis: turn(6),
  spine: turn(6),
  chest: turn(9, 14),
  neck: turn(-8, -6),
  head: turn(-8, -6),
  clavicleL: turn(0, 0, 10),
  armL: turn(38, 0, 42),
  foreL: turn(-62),
  handL: turn(-6),
  clavicleR: turn(0, 0, -10),
  armR: turn(-64, 0, -34),
  foreR: turn(-58),
  handR: turn(-6),
  thighL: turn(-92, 0, 7),
  shinL: turn(82),
  footL: turn(14),
  thighR: turn(16, 0, -5),
  shinR: turn(74),
  footR: turn(38),
  toeR: turn(8),
};
/** Feet first, leaning back on one arm: under a gate. */
const skid: Pose = {
  pelvis: turn(-64, 0, -8),
  spine: turn(8),
  chest: turn(12, -14),
  neck: turn(18, 8),
  head: turn(20, 10),
  clavicleL: turn(0, 0, 6),
  armL: turn(-34, 0, 46),
  foreL: turn(-52),
  handL: turn(-12),
  clavicleR: turn(0, 0, -4),
  armR: turn(56, 0, -36),
  foreR: turn(-30),
  handR: turn(34),
  thighL: turn(-24, 0, 5),
  shinL: turn(6),
  footL: turn(4),
  thighR: turn(-76, 0, -20),
  shinR: turn(122),
  footR: turn(26),
};
/** Thrown back by the hit, on the way down. */
const thrown: Pose = {
  pelvis: turn(-24),
  spine: turn(18),
  chest: turn(16, 10),
  neck: turn(18),
  head: turn(20),
  armL: turn(-78, 0, 30),
  foreL: turn(-34),
  armR: turn(-66, 0, -40),
  foreR: turn(-28),
  thighL: turn(-52, 0, 8),
  shinL: turn(34),
  footL: turn(-6),
  thighR: turn(-34, 0, -10),
  shinR: turn(52),
  footR: turn(8),
};
/** Flat on his back. */
const down: Pose = {
  pelvis: turn(-84),
  spine: turn(3),
  chest: turn(2, 4),
  neck: turn(8, 14),
  head: turn(8, 18),
  armL: turn(4, 0, 58),
  foreL: turn(-24),
  handL: turn(-14),
  armR: turn(-8, 0, -40),
  foreR: turn(-62),
  handR: turn(-10),
  thighL: turn(-6, 0, 10),
  shinL: turn(12),
  footL: turn(30, 24),
  thighR: turn(-44, 0, -12),
  shinR: turn(70),
  footR: turn(22),
};
/** Standing at ease. */
function ease(time: number): Pose {
  const breath = Math.sin(time * 1.9),
    sway = Math.sin(time * 0.62),
    glance = smooth(Math.sin(time * 0.37) * 2 - 0.6) - smooth(-Math.sin(time * 0.37) * 2 - 0.8);
  return {
    pelvis: turn(1, 5, 2.4 + 1.2 * sway),
    spine: turn(-1 + 0.5 * breath, -1, -2.2 - sway),
    chest: turn(-1 + 1.2 * breath, -3, -1),
    neck: turn(4 - breath, 9 * glance, 0.4),
    head: turn(1, 13 * glance, 0.8),
    clavicleL: turn(0, 0, 1.5 * breath),
    armL: turn(5, 0, 11 + breath),
    foreL: turn(-17 - breath),
    clavicleR: turn(0, 0, -1.5 * breath),
    armR: turn(2, 0, -12 - breath),
    foreR: turn(-21 - breath),
    thighL: turn(-7, 6, 4 - 1.2 * sway),
    shinL: turn(11),
    footL: turn(-5, 7, -5),
    thighR: turn(-1, -7, -7.5 - 1.2 * sway),
    shinR: turn(2),
    footR: turn(-2, -6, 4),
  };
}

export interface Posed {
  /** Each bone from its parent. */
  readonly turns: Quat[];
  /** How far the hips stand above the ground, for a man whose legs are `legs` long. */
  readonly hips: Vec;
}

/** Lengths of the runner himself: joints of the soldier's stance, each from its parent. */
export interface Build {
  readonly joints: readonly Vec[];
  /** Under the ankle and the ball of the foot. */
  readonly ankle: number;
  readonly ball: number;
}

/** Lowest part of either shoe under the hips, and of the back. */
function reach(turns: readonly Quat[], build: Build): number {
  const world: Quat[] = [],
    at: Vec[] = [];
  let low = 0;
  for (let i = 0; i < bones.length; i++) {
    const p = parents[i]!;
    world[i] = p < 0 ? turns[i]! : mul(world[p]!, turns[i]!);
    const v = p < 0 ? ([0, 0, 0] as Vec) : carry(world[p]!, build.joints[i]!);
    at[i] = p < 0 ? v : [at[p]![0] + v[0], at[p]![1] + v[1], at[p]![2] + v[2]];
    const name = bones[i]!;
    if (name.startsWith('foot')) {
      low = Math.min(low, at[i]![1] + carry(world[i]!, [0, -build.ankle, -0.055])[1]);
    } else if (name.startsWith('toe')) {
      low = Math.min(low, at[i]![1] + carry(world[i]!, [0, -build.ball, 0.0])[1]);
      low = Math.min(low, at[i]![1] + carry(world[i]!, [0, -build.ball, 0.07])[1]);
    }
  }
  return -low;
}

export function moves(recording: Recording, build: Build) {
  const run = recording.run.map((p) =>
    bones.map((_, b) => p.slice(b * 4, b * 4 + 4).map((v) => v / 32767) as Quat),
  );
  const count = run.length;
  const running = (stride: number): Quat[] => {
    const f = ((((stride / tau) % 1) + 1) % 1) * count;
    const i = Math.floor(f) % count;
    const t = f - Math.floor(f);
    return bones.map((_, b) => between(run[i]![b]!, run[(i + 1) % count]![b]!, t));
  };
  return function pose(d: Doing): Posed {
    const fall = clamp(d.crash);
    const tuck = smooth(d.slide) * (1 - fall);
    const jump = smooth(d.air * 1.35) * (1 - tuck) * (1 - fall);
    const pace = smooth(d.speed / 5);
    const land = smooth((fall - 0.2) / 0.75);
    const hit = smooth(fall / 0.24);
    let turns: Quat[] = pace > 0 ? running(d.stride) : bones.map(() => still);
    const onto = (to: Pose, t: number) => {
      if (t > 0) turns = turns.map((q, b) => between(q, to[bones[b]!] ?? still, t));
    };
    onto(ease(d.time), 1 - pace);
    onto(leap, jump * 0.92);
    onto(skid, tuck);
    onto(thrown, hit);
    onto(down, land);
    const height = reach(turns, build);
    // Changing lanes: the hips lead, the chest stays more upright, the eyes stay on the road.
    const s = d.lean * (1 - tuck) * (1 - fall);
    const add = (b: Bone, q: Quat) => {
      const i = bones.indexOf(b);
      turns[i] = mul(q, turns[i]!);
    };
    add('pelvis', turn(0, -9 * s, 15 * s));
    add('chest', turn(0, -10 * s, 5 * s));
    add('neck', turn(0, 9 * s, -9 * s));
    add('head', turn(0, 9 * s, -9 * s));
    add('armL', turn(0, 0, -s > 0 ? 0 : 14 * s));
    add('armR', turn(0, 0, s > 0 ? 0 : 14 * s));
    // On his back the hips lie on the boards.
    const lying = 0.115;
    const hips = height * (1 - land) + lying * land;
    const bounce = jump > 0 ? 0 : 0.035 * pace * Math.max(0, Math.sin(d.stride * 2)) ** 2;
    return {
      turns,
      hips: [
        0,
        Math.max(tuck > 0.5 || land > 0 ? 0.11 : 0, hips) + bounce * (1 - tuck),
        -0.12 * tuck - 0.4 * land,
      ],
    };
  };
}
