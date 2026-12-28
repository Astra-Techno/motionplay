/**
 * A man's skeleton put into a pose: from where his hips, chest, eyes, feet and hands should be to
 * the turns of his 21 bones. Pure. The people of this game (`art/bodies.json`) all have the same
 * bones, so batter, bowler, fielders and umpire share this file.
 *
 * Every turn is taken from a soldier's stance (arms and legs straight down), each bone from its
 * parent, in metres and in a frame with x to HIS LEFT, y up and z ahead. The drawn man looks along
 * +z of his node, so in the game's own frame (x to the right) his x is the other way round.
 */
export type Quat = [x: number, y: number, z: number, w: number];
export type Vec = readonly [x: number, y: number, z: number];

// prettier-ignore
export const bones = [
  'pelvis', 'spine', 'chest', 'neck', 'head',
  'clavicleL', 'armL', 'foreL', 'handL', 'thighL', 'shinL', 'footL', 'toeL',
  'clavicleR', 'armR', 'foreR', 'handR', 'thighR', 'shinR', 'footR', 'toeR',
] as const;
export type Bone = (typeof bones)[number];
// prettier-ignore
export const parents = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 0, 9, 10, 11, 2, 13, 14, 15, 0, 17, 18, 19] as const;

/** How a closed hand holds something, in the soldier's stance: the middle of the fist from the wrist,
 * the way of the handle (towards the thumb) and the way the palm looks. */
export interface Grip {
  readonly at: Vec;
  readonly axis: Vec;
  readonly palm: Vec;
}
export interface Build {
  /** Each joint from its parent's. */
  readonly joints: readonly Vec[];
  /** Height of the ankle and of the ball of the foot over the ground. */
  readonly ankle: number;
  readonly ball: number;
  readonly grip?: { readonly L: Grip; readonly R: Grip };
}
export interface Posed {
  /** Each bone from its parent, in the order of `bones`. */
  readonly turns: Quat[];
  /** The hips (between the two hip joints) over the man's own origin on the ground. */
  readonly hips: Vec;
}

// ---- Small sums.
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const soft = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
export const add = (a: Vec, b: Vec, k = 1): Vec => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mix = (a: Vec, b: Vec, t: number): Vec => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const size = (a: Vec) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: Vec): Vec => {
  const k = size(a) || 1;
  return [a[0] / k, a[1] / k, a[2] / k];
};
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
/** Shortest way from a to b; t may lie outside 0 to 1. */
export function between(a: Quat, b: Quat, t: number): Quat {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = d < 0 ? -1 : 1;
  const angle = Math.acos(Math.min(1, d * s));
  const sin = Math.sin(angle);
  const u = sin < 1e-4 ? 1 - t : Math.sin((1 - t) * angle) / sin;
  const v = (sin < 1e-4 ? t : Math.sin(t * angle) / sin) * s;
  const q: Quat = [
    a[0] * u + b[0] * v,
    a[1] * u + b[1] * v,
    a[2] * u + b[2] * v,
    a[3] * u + b[3] * v,
  ];
  const n = Math.hypot(q[0], q[1], q[2], q[3]);
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}
export const still: Quat = [0, 0, 0, 1];
export const about = (axis: Vec, angle: number): Quat => {
  const s = Math.sin(angle / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
};
const rad = Math.PI / 180;
/** Degrees: x bows forward, y looks to his left, z leans to his right. Turned z, then x, then y. */
export const turn = (x: number, y = 0, z = 0): Quat =>
  mul(about([0, 1, 0], y * rad), mul(about([1, 0, 0], x * rad), about([0, 0, 1], z * rad)));
/** The turn whose x, y and z axes are these (square to each other, one long). */
export function axes(x: Vec, y: Vec, z: Vec): Quat {
  const t = x[0] + y[1] + z[2];
  let q: Quat;
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4];
  } else if (x[0] > y[1] && x[0] > z[2]) {
    const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2;
    q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s];
  } else if (y[1] > z[2]) {
    const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2;
    q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s];
  } else {
    const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2;
    q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
  }
  const n = Math.hypot(q[0], q[1], q[2], q[3]);
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}
/** Upright along `up`, looking as nearly as possible along `ahead`. */
export function facing(ahead: Vec, up: Vec = [0, 1, 0]): Quat {
  const y = unit(up);
  const z = unit(add(ahead, y, -dot(ahead, y)));
  return axes(cross(y, z), y, z);
}
/** Hangs along `down`, its front as nearly as possible along `front`: an arm, a leg, a hand. */
function hanging(down: Vec, front: Vec): Quat {
  const y: Vec = [-down[0], -down[1], -down[2]];
  const z = unit(add(front, y, -dot(front, y)));
  return axes(cross(y, z), y, z);
}
/** The shortest turn that brings `a` to `b` (both one long), at most `most` radians of it. */
export function swing(a: Vec, b: Vec, share = 1, most = Math.PI): Quat {
  const c = cross(a, b);
  const s = size(c);
  if (s < 1e-7) return still;
  const angle = Math.atan2(s, dot(a, b)) * share;
  return about([c[0] / s, c[1] / s, c[2] / s], most < Math.PI ? softTo(angle, most) : angle);
}
/** Grows like v at first and never passes `most`. */
const softTo = (v: number, most: number) => most * Math.tanh(v / most);

/** How far somebody turns to something `beside` him (radians): at most about `most`, and not at all to
 * what is right behind his back, so that he never jumps from one shoulder to the other. */
export function turnTo(beside: number, most: number): number {
  const b = Math.atan2(Math.sin(beside), Math.cos(beside));
  return most * Math.tanh(b / most) * (1 - soft((Math.abs(b) - 1.9) / 1.1));
}

// ---- What to reach.

export interface Foot {
  /** The ball of the foot on the ground, and which way the toes point (radians, + to his left). */
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  /** Radians: the heel lifted (+, he stands on the ball) or the toes (-, he stands on the heel). */
  readonly pitch?: number;
  /** The whole foot over the ground, m. */
  readonly up?: number;
}
/** A hand at a place. */
export interface Reach {
  /** Where the middle of the fist is to be (or the wrist, with `wrist`), and the hand's turn. */
  readonly at: Vec;
  readonly wrist?: boolean;
  /** Its turn; without one the hand goes on from the forearm. */
  readonly hand?: Quat;
  /** Where the elbow points. */
  readonly pole: Vec;
}
/** An arm that just swings: turns of collar bone, arm, forearm and hand, each from its parent. */
export type Swung = readonly [Quat, Quat, Quat, Quat];
export type Arm = Reach | Swung;

export interface Targets {
  readonly hips: Vec;
  readonly pelvis: Quat;
  readonly chest: Quat;
  readonly head: Quat;
  readonly feet: { readonly L: Foot; readonly R: Foot };
  /** Where the knees point. */
  readonly knees: { readonly L: Vec; readonly R: Vec };
  readonly arms: { readonly L: Arm; readonly R: Arm };
}

const iL = { clavicle: 5, arm: 6, fore: 7, hand: 8, thigh: 9, shin: 10, foot: 11, toe: 12 };
const iR = { clavicle: 13, arm: 14, fore: 15, hand: 16, thigh: 17, shin: 18, foot: 19, toe: 20 };
const sideOf = { L: iL, R: iR } as const;
export type Side = 'L' | 'R';
const sides: readonly Side[] = ['L', 'R'];

const plainGrip = {
  L: { at: [-0.02, -0.085, 0.01], axis: [0, 0, 1], palm: [-1, 0, 0] },
  R: { at: [0.02, -0.085, 0.01], axis: [0, 0, 1], palm: [1, 0, 0] },
} as const;
export const gripOf = (build: Build, s: Side): Grip => (build.grip ?? plainGrip)[s];

/** A hand closed round a handle: `along` to the thumb's side, the palm looking along `palm`. */
export function holding(build: Build, s: Side, along: Vec, palm: Vec): Quat {
  const g = gripOf(build, s);
  const z = unit(along);
  const x = unit(add(palm, z, -dot(palm, z)));
  const gz = unit(g.axis);
  const gx = unit(add(g.palm, gz, -dot(g.palm, gz)));
  return mul(axes(x, cross(z, x), z), back(axes(gx, cross(gz, gx), gz)));
}

/** Where the shoulders are before an arm pulls at them. */
export function shouldersOf(
  hips: Vec,
  pelvis: Quat,
  chest: Quat,
  build: Build,
): { L: Vec; R: Vec } {
  const j = build.joints;
  const spine = add(hips, carry(pelvis, j[1]!));
  const at = add(spine, carry(between(pelvis, chest, 0.5), j[2]!));
  const one = (s: Side) => add(at, carry(chest, add(j[sideOf[s].clavicle]!, j[sideOf[s].arm]!)));
  return { L: one('L'), R: one('R') };
}

/** A leg or an arm is never quite straight: near its full length the end stays behind softly. */
function within(far: number, full: number, from = 0.965): number {
  const a = full * from,
    room = full * 0.998 - a;
  return far <= a ? far : a + room * (1 - Math.exp(-(far - a) / room));
}

/** Where the ankle is when the foot stands like this, and how the foot and the toes are turned. */
export function standing(build: Build, s: Side, f: Foot): { ankle: Vec; foot: Quat; toe: Quat } {
  const t = build.joints[sideOf[s].toe]!;
  const own = Math.atan2(t[0], t[2]);
  const pitch = f.pitch ?? 0;
  const yaw = about([0, 1, 0], f.yaw - own);
  const foot = mul(yaw, about([1, 0, 0], pitch));
  let ball: Vec = [f.x, build.ball + (f.up ?? 0), f.z];
  if (pitch < 0) {
    // On the heel: it stays where it was, the ball of the foot comes up.
    const heel: Vec = [0, -build.ankle, -0.055];
    const flat = add(carry(yaw, sub(heel, t)), ball);
    ball = add(flat, carry(foot, sub(t, heel)));
  }
  return {
    ankle: sub(ball, carry(foot, t)),
    foot,
    // On the ball of the foot the toes stay on the ground; in the air they follow the foot.
    toe: pitch > 0 ? mul(yaw, about([1, 0, 0], pitch * clamp((f.up ?? 0) / 0.08))) : foot,
  };
}

/** Puts the skeleton where the targets say. */
export function solve(t: Targets, build: Build): Posed {
  const j = build.joints;
  const world: Quat[] = new Array<Quat>(21);
  // The legs first: when a foot is too far away the hips come down to it.
  const stands = { L: standing(build, 'L', t.feet.L), R: standing(build, 'R', t.feet.R) };
  const thigh = -j[iL.shin]![1],
    shin = -j[iL.foot]![1];
  let hips = t.hips;
  for (const s of sides) {
    const socket = add(hips, carry(t.pelvis, j[sideOf[s].thigh]!));
    const way = sub(stands[s].ankle, socket);
    const flat = Math.hypot(way[0], way[2]);
    const most = Math.sqrt(Math.max(0.01, ((thigh + shin) * 0.985) ** 2 - flat * flat));
    const over = -way[1] - most;
    if (over > -0.02) hips = add(hips, [0, -1, 0], over > 0.02 ? over : (over + 0.02) ** 2 / 0.08);
  }
  world[0] = t.pelvis;
  world[1] = between(t.pelvis, t.chest, 0.5);
  world[2] = t.chest;
  world[4] = t.head;
  world[3] = between(t.chest, t.head, 0.45);
  const spineAt = add(hips, carry(world[0], j[1]!));
  const chestAt = add(spineAt, carry(world[1], j[2]!));

  for (const s of sides) {
    const i = sideOf[s];
    const { ankle, foot, toe } = stands[s];
    const socket = add(hips, carry(t.pelvis, j[i.thigh]!));
    const { upper, lower } = limb(socket, ankle, thigh, shin, t.knees[s], 1);
    world[i.thigh] = upper;
    world[i.shin] = lower;
    world[i.foot] = foot;
    world[i.toe] = toe;
  }

  const turns = new Array<Quat>(21);
  for (const s of sides) {
    const i = sideOf[s];
    const arm = t.arms[s];
    if (!('pole' in arm)) {
      [turns[i.clavicle], turns[i.arm], turns[i.fore], turns[i.hand]] = arm as [
        Quat,
        Quat,
        Quat,
        Quat,
      ];
      continue;
    }
    const upperLong = size(j[i.fore]!),
      foreLong = size(j[i.hand]!);
    const collarAt = add(chestAt, carry(t.chest, j[i.clavicle]!));
    let wrist = arm.at;
    if (arm.hand && !arm.wrist) wrist = sub(arm.at, carry(arm.hand, gripOf(build, s).at));
    // The shoulder goes along when the hand is far away or high up.
    const rest = carry(t.chest, j[i.arm]!);
    const toHand = sub(wrist, collarAt);
    const need = soft((size(sub(toHand, rest)) / (upperLong + foreLong) - 0.55) / 0.5);
    const lift = swing(unit(rest), unit(toHand), 0.34 * need, 0.5);
    const collar = mul(lift, t.chest);
    world[i.clavicle] = collar;
    const shoulder = add(collarAt, carry(collar, j[i.arm]!));
    const { upper, lower } = limb(shoulder, wrist, upperLong, foreLong, arm.pole, -1);
    world[i.arm] = upper;
    if (!arm.hand) {
      world[i.fore] = world[i.hand] = lower;
      continue;
    }
    // The forearm takes most of the hand's twist, so that neither elbow nor wrist looks wrung.
    const rel = mul(back(lower), arm.hand);
    const twist = 2 * Math.atan2(rel[1], rel[3]);
    const turned = Math.atan2(Math.sin(twist), Math.cos(twist));
    world[i.fore] = mul(lower, about([0, 1, 0], turned * 0.7));
    world[i.hand] = arm.hand;
  }
  for (let b = 0; b < 21; b++) {
    if (turns[b]) continue;
    const p = parents[b]!;
    turns[b] = p < 0 ? world[b]! : mul(back(world[p]!), world[b]!);
  }
  return { turns, hips };
}

/** Two bones from `from` to `to`, bent towards `pole`. `bend` 1: a knee (the front of both bones is
 * where it points); -1: an elbow (it points away from their front). */
function limb(from: Vec, to: Vec, a: number, b: number, pole: Vec, bend: 1 | -1) {
  const way = sub(to, from);
  const full = size(way) || 1e-6;
  const n: Vec = [way[0] / full, way[1] / full, way[2] / full];
  const far = Math.max(within(full, a + b), Math.abs(a - b) + 0.02);
  const along = clamp((a * a + far * far - b * b) / (2 * a * far), -1, 1);
  const x = a * along;
  const h = Math.sqrt(Math.max(1e-8, a * a - x * x));
  const side = unit(add(pole, n, -dot(pole, n)));
  const mid = add([n[0] * x, n[1] * x, n[2] * x], side, h);
  const end: Vec = [n[0] * far, n[1] * far, n[2] * far];
  const front: Vec = [side[0] * bend, side[1] * bend, side[2] * bend];
  return { upper: hanging(unit(mid), front), lower: hanging(unit(sub(end, mid)), front) };
}

/** Where every joint is and how every bone is turned, on the man's own ground. */
export function placed(p: Posed, build: Build): { at: Vec[]; world: Quat[] } {
  const at: Vec[] = [],
    world: Quat[] = [];
  for (let b = 0; b < 21; b++) {
    const q = parents[b]!;
    world[b] = q < 0 ? p.turns[b]! : mul(world[q]!, p.turns[b]!);
    at[b] = q < 0 ? p.hips : add(at[q]!, carry(world[q]!, build.joints[b]!));
  }
  return { at, world };
}
/** The middle of a closed hand. */
export function fist(p: { at: Vec[]; world: Quat[] }, build: Build, s: Side): Vec {
  const i = sideOf[s].hand;
  return add(p.at[i]!, carry(p.world[i]!, gripOf(build, s).at));
}

/** Left and right changed over: a right-hander's stroke for a left-hander. */
export function mirror(p: Posed): Posed {
  const turns = p.turns.map((_, b): Quat => {
    const other = b < 5 ? b : b < 13 ? b + 8 : b - 8;
    const q = p.turns[other]!;
    return [q[0], -q[1], -q[2], q[3]];
  });
  return { turns, hips: [-p.hips[0], p.hips[1], p.hips[2]] };
}
/** Part of the way from one pose to another. */
export function blendPosed(a: Posed, b: Posed, t: number): Posed {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return {
    turns: a.turns.map((q, i) => between(q, b.turns[i]!, t)),
    hips: mix(a.hips, b.hips, t),
  };
}
