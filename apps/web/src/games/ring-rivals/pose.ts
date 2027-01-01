/**
 * How a robot stands, swings and falls. A pose says where its hands and feet should be; arms and
 * legs bend to get there. Pure: metres, x = the robot's left (screen right), y = up, z = away from
 * the player, so it looks along -z. Turns are in degrees.
 */
export type V3 = readonly [x: number, y: number, z: number];
/** Rows: where a part's own x, y and z go, and where it is. */
export type Place = [x: V3, y: V3, z: V3, at: V3];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const long = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => times(a, 1 / (long(a) || 1));

type M3 = readonly [V3, V3, V3];
const turnBy = (m: M3, v: V3): V3 => [
  m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2],
  m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2],
  m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2],
];
/** First `b`, then `a`. */
const after = (a: M3, b: M3): M3 => [turnBy(a, b[0]), turnBy(a, b[1]), turnBy(a, b[2])];
const rad = Math.PI / 180;
/** Bows forward (towards -z). */
const bow = (d: number): M3 => {
  const c = Math.cos(d * rad),
    s = Math.sin(d * rad);
  return [
    [1, 0, 0],
    [0, c, -s],
    [0, s, c],
  ];
};
/** Turns round the upright: its left side goes back. */
const spin = (d: number): M3 => {
  const c = Math.cos(d * rad),
    s = Math.sin(d * rad);
  return [
    [c, 0, s],
    [0, 1, 0],
    [-s, 0, c],
  ];
};
/** Leans to its left. */
const tip = (d: number): M3 => {
  const c = Math.cos(d * rad),
    s = Math.sin(d * rad);
  return [
    [c, -s, 0],
    [s, c, 0],
    [0, 0, 1],
  ];
};

export interface Pose {
  /** The middle of the hips. */
  readonly hip: V3;
  /** The whole body: bowed, tipped, turned. */
  readonly body: V3;
  /** The chest on the hips: bowed, tipped, turned. */
  readonly chest: V3;
  /** Bowed, turned. */
  readonly head: V3;
  /** Hands from the middle of the hips. */
  readonly handL: V3;
  readonly handR: V3;
  /** Where the elbows point. */
  readonly elbowL: V3;
  readonly elbowR: V3;
  /** Where the gloves point; all 0: on from the forearm. */
  readonly fistL: V3;
  readonly fistR: V3;
  /** x, height over the floor, z. */
  readonly footL: V3;
  readonly footR: V3;
  /** Toes turned out, and toes down; the third is not used. */
  readonly toesL: V3;
  readonly toesR: V3;
  readonly kneeL: V3;
  readonly kneeR: V3;
}
const keys = [
  'hip',
  'body',
  'chest',
  'head',
  'handL',
  'handR',
  'elbowL',
  'elbowR',
  'fistL',
  'fistR',
  'footL',
  'footR',
  'toesL',
  'toesR',
  'kneeL',
  'kneeR',
] as const satisfies readonly (keyof Pose)[];

const none: V3 = [0, 0, 0];
const guard: Pose = {
  hip: [0, 0.86, 0],
  body: none,
  chest: [12, 0, -14],
  head: [4, 10, 0],
  handL: [0.24, 0.47, -0.36],
  handR: [-0.2, 0.43, -0.25],
  elbowL: [0.55, -1, 0.25],
  elbowR: [-0.55, -1, 0.25],
  fistL: none,
  fistR: none,
  footL: [0.17, 0, -0.2],
  footR: [-0.19, 0, 0.17],
  toesL: [-12, 0, 0],
  toesR: [-40, 0, 0],
  kneeL: [0.25, 0.1, -1],
  kneeR: [-0.25, 0.1, -1],
};
const with_ = (p: Partial<Pose>, from: Pose = guard): Pose => ({ ...from, ...p });

export const POSES = {
  guard,
  /** Both gloves in front of the face. */
  cover: with_({
    chest: [16, 0, -4],
    head: [14, 0, 0],
    handL: [0.15, 0.53, -0.36],
    handR: [-0.14, 0.51, -0.34],
  }),
  hookBack: with_({
    chest: [14, 6, 34],
    head: [2, -30, 0],
    handL: [0.6, 0.66, -0.06],
    elbowL: [0.6, 0.3, 0.5],
    fistL: [-0.3, 0.12, -0.9],
    handR: [-0.17, 0.44, -0.3],
    footL: [0.24, 0, 0.1],
    footR: [-0.2, 0, -0.18],
    toesL: [-20, 0, 0],
    toesR: [-10, 0, 0],
  }),
  hookThrough: with_({
    hip: [0.02, 0.84, -0.26],
    chest: [18, -8, -42],
    head: [6, 30, 0],
    handL: [-0.2, 0.6, -0.6],
    elbowL: [0.7, 0.4, -0.1],
    fistL: [-1, 0, -0.35],
    handR: [-0.24, 0.42, -0.2],
    footL: [0.18, 0, -0.42],
  }),
  straightBack: with_({
    chest: [6, -4, 30],
    head: [2, -24, 0],
    handL: [0.3, 0.52, 0.12],
    elbowL: [0.3, -0.3, 1],
    fistL: [0, 0.1, -1],
    handR: [-0.16, 0.46, -0.34],
    footL: [0.24, 0, 0.14],
    footR: [-0.2, 0, -0.2],
    toesR: [-8, 0, 0],
  }),
  straightThrough: with_({
    hip: [0.02, 0.83, -0.34],
    chest: [24, 0, -34],
    head: [-8, 28, 0],
    handL: [0.06, 0.58, -0.78],
    elbowL: [0.6, -0.5, 0.2],
    fistL: [-0.05, 0.02, -1],
    handR: [-0.22, 0.42, -0.18],
    footL: [0.16, 0, -0.5],
  }),
  sweepBack: with_({
    hip: [-0.06, 0.8, 0.08],
    chest: [16, -14, 26],
    head: [10, -20, 0],
    handL: [0.36, 0.3, 0.05],
    handR: [-0.3, 0.44, -0.24],
    footL: [0.52, 0.1, 0.2],
    toesL: [-30, 20, 0],
  }),
  sweepThrough: with_({
    hip: [-0.1, 0.72, -0.16],
    body: [-6, -8, -10],
    chest: [20, -10, -20],
    head: [6, 24, 0],
    handL: [0.44, 0.32, 0.1],
    handR: [-0.36, 0.42, -0.16],
    footL: [-0.16, 0.04, -0.84],
    toesL: [30, -30, 0],
    kneeL: [0.8, 0.5, -1],
  }),
  /** Off balance after a miss: nothing covers it. */
  open: with_({
    hip: [0, 0.85, -0.06],
    chest: [10, 5, 10],
    head: [22, 14, 0],
    handL: [0.4, 0.1, -0.12],
    handR: [-0.4, 0.12, -0.04],
    elbowL: [0.6, -0.6, 0.5],
    elbowR: [-0.6, -0.6, 0.5],
    fistL: [0.1, -1, -0.3],
    fistR: [-0.1, -1, -0.3],
    footL: [0.21, 0, -0.14],
    footR: [-0.22, 0, 0.12],
  }),
  hit: with_({
    hip: [0, 0.88, 0.1],
    body: [-6, 0, 0],
    chest: [-14, 4, -16],
    head: [-34, 14, 0],
    handL: [0.56, 0.34, -0.14],
    handR: [-0.54, 0.42, -0.1],
    elbowL: [0.4, -0.6, 0.6],
    elbowR: [-0.4, -0.6, 0.6],
    footL: [0.2, 0.05, -0.2],
    toesL: [6, -14, 0],
    footR: [-0.2, 0, 0.32],
  }),
  /** After a power punch: it flies back a step. */
  reel: with_({
    hip: [0, 0.8, 0.34],
    body: [-12, 0, 0],
    chest: [-20, -6, 20],
    head: [-40, -20, 0],
    handL: [0.58, 0.5, -0.2],
    handR: [-0.58, 0.46, -0.24],
    elbowL: [0.5, -0.5, 0.6],
    elbowR: [-0.5, -0.5, 0.6],
    footL: [0.24, 0.1, -0.06],
    toesL: [10, -30, 0],
    footR: [-0.22, 0, 0.56],
  }),
  /** Switched off, sitting on the floor. */
  sit: with_({
    hip: [0, 0.135, 0.3],
    chest: [-14, 5, 6],
    head: [34, 10, 0],
    handL: [0.5, -0.02, -0.1],
    handR: [-0.44, -0.02, -0.02],
    elbowL: [0.7, 0.3, 0.3],
    elbowR: [-0.7, 0.3, 0.3],
    fistL: [0.3, -0.12, -0.9],
    fistR: [-0.3, -0.12, -0.9],
    footL: [0.3, 0.02, -0.5],
    footR: [-0.2, 0.02, -0.5],
    toesL: [14, -62, 0],
    toesR: [-18, -62, 0],
    kneeL: [0.2, 1, -0.2],
    kneeR: [-0.2, 1, -0.2],
  }),
  /** Its knees give way first. */
  sink: with_({
    hip: [0, 0.5, 0.22],
    body: [-8, 0, 0],
    chest: [4, 6, 10],
    head: [26, 12, 0],
    handL: [0.44, 0.02, -0.14],
    handR: [-0.42, 0.04, -0.1],
    elbowL: [0.6, -0.4, 0.5],
    elbowR: [-0.6, -0.4, 0.5],
    fistL: [0.1, -1, -0.2],
    fistR: [-0.1, -1, -0.2],
    footL: [0.24, 0, -0.24],
    footR: [-0.22, 0, 0.02],
  }),
  proud: with_({
    chest: [-6, 0, 0],
    head: [-8, 0, 0],
    handL: [0.36, 1.02, -0.14],
    handR: [-0.36, 1.02, -0.14],
    elbowL: [0.8, -0.2, 0.1],
    elbowR: [-0.8, -0.2, 0.1],
    fistL: [0, 1, 0],
    fistR: [0, 1, 0],
    footL: [0.2, 0, -0.04],
    footR: [-0.2, 0, 0.04],
    toesR: [-14, 0, 0],
  }),
  /** On the menu: hands low, chest out. */
  stand: with_({
    chest: [2, 0, -10],
    head: [2, 8, 0],
    handL: [0.32, 0.26, -0.24],
    handR: [-0.29, 0.24, -0.22],
    footL: [0.18, 0, -0.1],
    footR: [-0.2, 0, 0.08],
    toesL: [14, 0, 0],
    toesR: [-26, 0, 0],
  }),
} as const satisfies Record<string, Pose>;
export type PoseName = keyof typeof POSES;

const flip = (v: V3): V3 => [-v[0], v[1], v[2]];
const turned = (v: V3): V3 => [v[0], -v[1], -v[2]];
/** The same with left and right changed over. */
export function mirrored(p: Pose): Pose {
  const toes = (v: V3): V3 => [-v[0], v[1], v[2]];
  return {
    hip: flip(p.hip),
    body: turned(p.body),
    chest: turned(p.chest),
    head: [p.head[0], -p.head[1], p.head[2]],
    handL: flip(p.handR),
    handR: flip(p.handL),
    elbowL: flip(p.elbowR),
    elbowR: flip(p.elbowL),
    fistL: flip(p.fistR),
    fistR: flip(p.fistL),
    footL: flip(p.footR),
    footR: flip(p.footL),
    toesL: toes(p.toesR),
    toesR: toes(p.toesL),
    kneeL: flip(p.kneeR),
    kneeR: flip(p.kneeL),
  };
}

export function between(a: Pose, b: Pose, k: number): Pose {
  const out = {} as Record<keyof Pose, V3>;
  for (const key of keys) {
    const p = a[key],
      q = b[key];
    out[key] = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
  }
  return out;
}

/** What differs from robot to robot. */
export interface Build {
  /** Size of the whole robot. */
  readonly s: number;
  /** How wide the shoulders and hips are. */
  readonly w: number;
  /** Height of the neck over the waist. */
  readonly neck: number;
  readonly legs: number;
}
const upperArm = 0.3,
  foreArm = 0.27,
  legPart = 0.41;
/** The ankle's height over the sole. */
const ankle = 0.09;

/** The turn that lays a part's y along `up` and its -z towards `front`. */
function frame(at: V3, up: V3, front: V3): Place {
  const y = unit(up);
  let z = times(sub(front, times(y, dot(front, y))), -1);
  z = long(z) < 1e-4 ? unit(sub([1, 0, 0], times(y, y[0]))) : unit(z);
  return [cross(y, z), y, z, at];
}
/** Where the elbow or knee and the end of the limb are. */
function bend(a: V3, t: V3, l1: number, l2: number, hint: V3): [V3, V3] {
  const d = sub(t, a);
  const far = Math.min(Math.max(long(d), Math.abs(l1 - l2) + 0.02), (l1 + l2) * 0.998);
  const u = unit(d);
  const x = (l1 * l1 - l2 * l2 + far * far) / (2 * far);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const side = unit(sub(hint, times(u, dot(hint, u))));
  return [add(add(a, times(u, x)), times(side, h)), add(a, times(u, far))];
}

export const PLACES = [
  'torso',
  'pelvis',
  'head',
  'shoulderL',
  'shoulderR',
  'uarmL',
  'uarmR',
  'elbowL',
  'elbowR',
  'farmL',
  'farmR',
  'gloveL',
  'gloveR',
  'hipballL',
  'hipballR',
  'thighL',
  'thighR',
  'kneeL',
  'kneeR',
  'capL',
  'capR',
  'shinL',
  'shinR',
  'bootL',
  'bootR',
] as const;
export type PlaceName = (typeof PLACES)[number];

/** Every part's place on a robot that stands at 0, 0. */
export function places(p: Pose, b: Build): Record<PlaceName, Place> {
  const out = {} as Record<PlaceName, Place>;
  const B = after(after(spin(p.body[2]), tip(p.body[1])), bow(p.body[0]));
  const C = after(B, after(after(spin(p.chest[2]), bow(p.chest[0])), tip(p.chest[1])));
  const put = (name: PlaceName, m: M3, at: V3) => void (out[name] = [m[0], m[1], m[2], at]);
  const base = add(p.hip, turnBy(B, [0, 0.06, 0]));
  put('torso', C, base);
  put('pelvis', after(B, spin(p.chest[2] * 0.4)), p.hip);
  put(
    'head',
    after(C, after(spin(p.head[1]), bow(p.head[0] - p.chest[0] * 0.7))),
    add(base, turnBy(C, [0, b.neck, 0])),
  );
  const ahead = turnBy(B, [0, 0, -1]);
  const chestAhead = turnBy(C, [0, 0, -1]);
  for (const side of ['L', 'R'] as const) {
    const k = side === 'L' ? 1 : -1;
    const from = add(base, turnBy(C, [k * 0.262 * b.w, 0.415, 0]));
    const [elbow, hand] = bend(
      from,
      add(p.hip, turnBy(B, p[`hand${side}`])),
      upperArm,
      foreArm,
      turnBy(B, p[`elbow${side}`]),
    );
    const upper = sub(elbow, from),
      fore = sub(hand, elbow);
    const cap = add(times(unit(upper), -0.55), turnBy(C, [k * 0.6, 0.75, 0]));
    out[`shoulder${side}`] = frame(from, cap, chestAhead);
    out[`uarm${side}`] = frame(from, upper, ahead);
    let hinge = cross(upper, fore);
    if (long(hinge) < 1e-3) hinge = [1, 0, 0];
    out[`elbow${side}`] = across(elbow, hinge);
    out[`farm${side}`] = frame(elbow, fore, upper);
    const fist = p[`fist${side}`];
    const way = long(fist) > 0.2 ? turnBy(B, fist) : fore;
    // The palm looks inwards, down and a little back.
    out[`glove${side}`] = frame(hand, way, times(turnBy(B, [-k * 0.55, -0.4, 0.55]), -1));

    const hip = add(p.hip, turnBy(B, [k * 0.095 * b.w, -0.03, 0]));
    const foot = p[`foot${side}`];
    const [knee, end] = bend(
      hip,
      [foot[0], foot[1] + ankle, foot[2]],
      legPart,
      legPart,
      p[`knee${side}`],
    );
    const thigh = sub(knee, hip),
      shin = sub(end, knee);
    out[`hipball${side}`] = [[1, 0, 0], [0, 1, 0], [0, 0, 1], hip];
    out[`thigh${side}`] = frame(hip, thigh, [0, 0, -1]);
    let axis = cross(thigh, shin);
    if (long(axis) < 1e-3) axis = [1, 0, 0];
    out[`knee${side}`] = across(knee, axis);
    let front = sub(knee, times(add(hip, end), 0.5));
    if (long(front) < 0.02) front = [0, 0, -1];
    out[`cap${side}`] = frame(knee, sub(hip, end), front);
    out[`shin${side}`] = frame(knee, shin, front);
    const toes = p[`toes${side}`];
    put(`boot${side}`, after(spin(toes[0]), bow(toes[1])), end);
  }
  return out;
}
/** A hinge: its x lies along the axis. */
function across(at: V3, axis: V3): Place {
  const x = unit(axis);
  let y = sub([0, 1, 0], times(x, x[1]));
  y = long(y) < 1e-3 ? [0, 0, 1] : unit(y);
  return [x, y, cross(x, y), at];
}
