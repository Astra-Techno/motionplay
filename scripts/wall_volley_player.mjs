// Wall Volley's player: an original, stylised volleyball kid (number 7, orange and blue).
// Sculpted from code: every body part is a set of soft shapes melted together (signed distance
// fields), turned into one smooth coloured mesh per joint of the game's rig.
//
//   node scripts/wall_volley_player.mjs        writes apps/web/src/games/wall-volley/art/player.bin
//
// Axes are the game's: metres, x = the player's right, y = up, z = the way the player faces.
// Origin at the soles, arms and legs hanging straight down.
import { writeFileSync } from 'node:fs';

const OUT = 'apps/web/src/games/wall-volley/art/player.bin';
const SCALE = 20000;

export const RIG = {
  pelvis: [0, 0.875, 0],
  torso: [0, 0.94, 0],
  head: [0, 1.4, 0],
  upper_r: [0.178, 1.3, 0],
  upper_l: [-0.178, 1.3, 0],
  fore_r: [0.178, 1.055, 0],
  fore_l: [-0.178, 1.055, 0],
  thigh_r: [0.088, 0.85, 0],
  thigh_l: [-0.088, 0.85, 0],
  shin_r: [0.088, 0.47, 0],
  shin_l: [-0.088, 0.47, 0],
  foot_r: [0.088, 0.09, 0],
  foot_l: [-0.088, 0.09, 0],
};

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const C = {
  orange: hex('#ff6a13'),
  deep: hex('#e04a06'),
  blue: hex('#1e8bff'),
  navy: hex('#1a2a78'),
  shorts: hex('#2348d8'),
  white: hex('#f6f8ff'),
  skin: hex('#b8734a'),
  blush: hex('#c4694a'),
  hair: hex('#23160f'),
  shine: hex('#4a2d1c'),
  dark: hex('#1b2036'),
  green: hex('#39ffa0'),
  cyan: hex('#2ec4ff'),
  lips: hex('#8a3b32'),
};

// ---------------------------------------------------------------- vectors and shapes
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => a + (b - a) * t;
const smin = (a, b, k) => {
  if (!(k > 0)) return Math.min(a, b);
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return mix(b, a, h) - k * h * (1 - h);
};
const smax = (a, b, k) => -smin(-a, -b, k);

/** Ellipsoid (a good approximation near its surface). */
const ell = (c, r) => (p) => {
  const q = sub(p, c);
  const k0 = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]);
  const k1 = Math.hypot(q[0] / r[0] ** 2, q[1] / r[1] ** 2, q[2] / r[2] ** 2);
  return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};
/** A rod between two points, thicker at one end. */
const rod =
  (a, b, r1, r2 = r1) =>
  (p) => {
    const ab = sub(b, a);
    const t = clamp(dot(sub(p, a), ab) / dot(ab, ab), 0, 1);
    return len(sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t])) - mix(r1, r2, t);
  };
/** Rings of an outline up the body: [y, half width, half depth, forward shift] from low to high. */
const loft =
  (cx, rows, round = 0.012) =>
  (p) => {
    const y = clamp(p[1], rows[0][0], rows[rows.length - 1][0]);
    let i = 1;
    while (i < rows.length - 1 && rows[i][0] < y) i++;
    const a = rows[i - 1],
      b = rows[i];
    const t = (y - a[0]) / (b[0] - a[0]);
    const s = t * t * (3 - 2 * t);
    const rx = mix(a[1], b[1], s),
      rz = mix(a[2], b[2], s),
      z = mix(a[3] ?? 0, b[3] ?? 0, s);
    const x = p[0] - cx,
      d = p[2] - z;
    const k0 = Math.hypot(x / rx, d / rz);
    const k1 = Math.hypot(x / rx ** 2, d / rz ** 2);
    const side = k1 < 1e-9 ? -Math.min(rx, rz) : (k0 * (k0 - 1)) / k1;
    const cap = Math.max(rows[0][0] - p[1], p[1] - rows[rows.length - 1][0]);
    return smax(side, cap, round);
  };
/** A band around the vertical: centre, radii, thickness. */
const band =
  (c, rx, rz, r, tilt = 0) =>
  (p) => {
    const q = sub(p, c);
    const y = q[1] - q[2] * tilt;
    const k = Math.hypot(q[0] / rx, q[2] / rz);
    const side = (k - 1) * Math.min(rx, rz);
    return Math.hypot(side, y * 0.8) - r;
  };
const box = (c, h, r) => (p) => {
  const q = sub(p, c).map((v, i) => Math.abs(v) - h[i] + r);
  return (
    Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) +
    Math.min(Math.max(q[0], q[1], q[2]), 0) -
    r
  );
};

// ---------------------------------------------------------------- the parts
/**
 * A shape list: { d: distance, c: colour or (p) => colour, k: how softly it melts into the ones
 * before it, cut: true to carve it away instead }.
 */
const parts = {};
const part = (name, cell, shapes, gloss = []) => (parts[name] = { cell, shapes, gloss });

// Jersey: a loose shirt over a slim body, blue sides with a white edge, darker shoulders.
const shirt = (p) => {
  const side = Math.abs(p[0]) / Math.hypot(p[0], p[2] * 1.45);
  if (p[1] < 0.842) return C.white;
  if (p[1] > 1.262 + Math.abs(p[0]) * 0.18) return C.deep;
  if (side > 0.93) return C.blue;
  if (side > 0.885) return C.white;
  return C.orange;
};
part('torso', 0.0105, [
  {
    d: loft(0, [
      [0.822, 0.172, 0.138, -0.004],
      [0.92, 0.158, 0.122, 0.0],
      [1.03, 0.16, 0.115, 0.002],
      [1.15, 0.182, 0.126, 0.004],
      [1.245, 0.188, 0.126, 0],
      [1.315, 0.138, 0.095, -0.008],
      [1.36, 0.07, 0.066, -0.006],
    ]),
    c: shirt,
  },
  { d: ell([0.162, 1.29, -0.004], [0.066, 0.056, 0.066]), c: shirt, k: 0.05 },
  { d: ell([-0.162, 1.29, -0.004], [0.066, 0.056, 0.066]), c: shirt, k: 0.05 },
  // Shoulder blades and chest, just enough to catch the light.
  { d: ell([0.075, 1.19, -0.085], [0.06, 0.075, 0.035]), c: shirt, k: 0.05 },
  { d: ell([-0.075, 1.19, -0.085], [0.06, 0.075, 0.035]), c: shirt, k: 0.05 },
  { d: rod([0, 1.3, -0.012], [0, 1.45, 0.004], 0.05, 0.046), c: C.skin, k: 0.006 },
  { d: band([0, 1.352, -0.006], 0.066, 0.062, 0.013), c: C.blue, k: 0.004 },
]);

// The shorts are one piece: the game bends the cloth over the hips (cloth.ts).
const shortsLeg = (s) => ({
  d: loft(s * 0.094, [
    [0.635, 0.077, 0.086, 0.002],
    [0.72, 0.075, 0.086, 0],
    [0.79, 0.074, 0.092, -0.002],
    [0.87, 0.05, 0.078, 0],
  ]),
  c: (p) => {
    const out = (p[0] - s * 0.094) * s;
    if (p[1] < 0.652) return C.white;
    return out > 0 && out / Math.hypot(out, p[2]) > 0.95 ? C.orange : C.shorts;
  },
  k: 0.012,
});
part('pelvis', 0.0105, [
  shortsLeg(1),
  shortsLeg(-1),
  {
    d: loft(0, [
      [0.775, 0.12, 0.095, 0],
      [0.82, 0.15, 0.11, -0.004],
      [0.88, 0.143, 0.106, -0.004],
      [0.955, 0.128, 0.098, 0],
    ]),
    c: C.shorts,
    k: 0.02,
  },
  { d: ell([0.06, 0.82, -0.04], [0.075, 0.07, 0.068]), c: C.shorts, k: 0.04 },
  { d: ell([-0.06, 0.82, -0.04], [0.075, 0.07, 0.068]), c: C.shorts, k: 0.04 },
]);

// Head: round cheeks, a small chin, and thick swept hair that shows over the headband.
const hy = 1.575;
const lock = (x, y, z, tx, ty, tz, r) => ({
  d: rod([x, hy + y, z], [tx, hy + ty, tz], r, 0.007),
  c: (p) => (p[1] > hy + 0.17 ? C.shine : C.hair),
  k: 0.022,
});
const face = (p) => {
  if (p[2] > 0.09) {
    const m = Math.hypot((p[0] / 0.042) * 1, (p[1] - (hy - 0.082 + 9 * p[0] ** 2)) / 0.0085);
    if (m < 1) return C.lips;
    if (Math.hypot(Math.abs(p[0]) - 0.088, (p[1] - (hy - 0.045)) * 1.2) < 0.024) return C.blush;
  }
  return C.skin;
};
part(
  'head',
  0.0078,
  [
    { d: ell([0, hy, 0.004], [0.14, 0.155, 0.148]), c: face },
    { d: ell([0, hy - 0.07, 0.03], [0.108, 0.085, 0.108]), c: face, k: 0.05 },
    { d: ell([0, hy - 0.02, 0.152], [0.017, 0.02, 0.02]), c: C.skin, k: 0.014 },
    { d: ell([0.142, hy - 0.018, -0.004], [0.02, 0.036, 0.028]), c: C.skin, k: 0.01 },
    { d: ell([-0.142, hy - 0.018, -0.004], [0.02, 0.036, 0.028]), c: C.skin, k: 0.01 },
    // Hair: short at the neck, full above.
    { d: ell([0, hy + 0.045, -0.022], [0.15, 0.143, 0.148]), c: C.hair, k: 0.004 },
    { d: ell([0, hy - 0.035, -0.07], [0.118, 0.095, 0.092]), c: C.hair, k: 0.02 },
    lock(-0.06, 0.12, 0.06, -0.1, 0.225, 0.135, 0.05),
    lock(0, 0.13, 0.07, -0.025, 0.25, 0.15, 0.054),
    lock(0.06, 0.12, 0.06, 0.055, 0.232, 0.145, 0.05),
    lock(-0.085, 0.1, -0.01, -0.165, 0.195, 0.02, 0.05),
    lock(-0.03, 0.14, -0.01, -0.075, 0.262, 0.02, 0.055),
    lock(0.04, 0.14, -0.01, 0.02, 0.268, 0.025, 0.055),
    lock(0.09, 0.1, -0.01, 0.13, 0.205, 0.03, 0.05),
    lock(-0.07, 0.11, -0.08, -0.13, 0.215, -0.105, 0.05),
    lock(0.0, 0.13, -0.085, -0.03, 0.25, -0.11, 0.055),
    lock(0.07, 0.11, -0.08, 0.09, 0.218, -0.11, 0.05),
    lock(-0.05, 0.02, -0.13, -0.075, -0.02, -0.196, 0.036),
    lock(0.045, 0.02, -0.13, 0.05, -0.03, -0.2, 0.036),
    lock(0.0, -0.05, -0.125, -0.012, -0.112, -0.17, 0.034),
    lock(-0.075, -0.05, -0.095, -0.092, -0.105, -0.128, 0.03),
    lock(0.075, -0.05, -0.095, 0.085, -0.108, -0.13, 0.03),
    { d: band([0, hy + 0.05, -0.006], 0.153, 0.158, 0.0165, 0.16), c: C.cyan, k: 0.002 },
    // The headband's knot and two tails at the back.
    { d: ell([0.0, hy + 0.024, -0.178], [0.024, 0.02, 0.016]), c: C.cyan, k: 0.004 },
    {
      d: rod([0.005, hy + 0.02, -0.18], [0.05, hy - 0.07, -0.205], 0.012, 0.016),
      c: C.blue,
      k: 0.003,
    },
    {
      d: rod([-0.005, hy + 0.02, -0.18], [-0.03, hy - 0.085, -0.21], 0.012, 0.016),
      c: C.blue,
      k: 0.003,
    },
    // Eyebrows.
    {
      d: rod([0.036, hy + 0.036, 0.142], [0.088, hy + 0.03, 0.118], 0.008, 0.006),
      c: C.hair,
      k: 0.002,
    },
    {
      d: rod([-0.036, hy + 0.036, 0.142], [-0.088, hy + 0.03, 0.118], 0.008, 0.006),
      c: C.hair,
      k: 0.002,
    },
  ],
  [1, -1].flatMap((s) => [
    { c: [s * 0.055, hy - 0.006, 0.124], r: [0.031, 0.036, 0.022], color: C.white },
    { c: [s * 0.053, hy - 0.007, 0.1385], r: [0.019, 0.024, 0.0115], color: hex('#3b2314') },
    { c: [s * 0.053, hy - 0.007, 0.1455], r: [0.011, 0.015, 0.007], color: hex('#0b0a12') },
    { c: [s * 0.053 + 0.007, hy + 0.004, 0.1505], r: [0.005, 0.006, 0.004], color: C.white },
  ]),
);

for (const [s, side] of [
  [1, 'r'],
  [-1, 'l'],
]) {
  // ---- Arm: loose sleeve with a trim, slim arm with a hint of muscle.
  const x = s * 0.178;
  part('upper_' + side, 0.01, [
    { d: rod([x, 1.29, 0], [x, 1.055, 0], 0.044, 0.036), c: C.skin },
    { d: ell([x, 1.19, 0.012], [0.042, 0.075, 0.042]), c: C.skin, k: 0.03 },
    {
      d: loft(x, [
        [1.158, 0.067, 0.068, 0],
        [1.21, 0.063, 0.065, 0],
        [1.28, 0.062, 0.064, 0],
        [1.335, 0.05, 0.052, 0],
      ]),
      c: (p) => (p[1] < 1.176 ? C.white : p[1] < 1.196 ? C.blue : C.deep),
      k: 0.003,
    },
  ]);
  // ---- Forearm: sleeve pad (as volleyball players wear), wristband, an open hand with fingers.
  const palm = 0.785;
  const finger = (dx, z, l, r) => ({
    d: rod([x + dx, palm - 0.03, z], [x + dx * 0.8, palm - 0.03 - l, z * 1.1 + 0.012], r, r * 0.82),
    c: C.skin,
    k: 0.006,
  });
  part('fore_' + side, 0.0085, [
    { d: rod([x, 1.055, 0], [x, 0.845, 0], 0.037, 0.026), c: C.skin },
    { d: ell([x, 1.0, 0.004], [0.041, 0.07, 0.04]), c: C.skin, k: 0.03 },
    {
      d: loft(x, [
        [0.905, 0.036, 0.036, 0],
        [0.96, 0.045, 0.045, 0.002],
        [1.03, 0.045, 0.044, 0.002],
      ]),
      c: (p) => (p[1] > 1.012 || p[1] < 0.92 ? C.white : C.navy),
      k: 0.003,
    },
    { d: band([x, 0.862, 0], 0.03, 0.03, 0.0125), c: C.cyan, k: 0.003 },
    { d: box([x, palm, 0.004], [0.017, 0.043, 0.038], 0.016), c: C.skin, k: 0.016 },
    finger(0, 0.032, 0.06, 0.0112),
    finger(0, 0.0115, 0.069, 0.0118),
    finger(0, -0.0095, 0.064, 0.0115),
    finger(0, -0.029, 0.05, 0.0105),
    {
      d: rod(
        [x - s * 0.006, palm + 0.018, 0.034],
        [x - s * 0.022, palm - 0.024, 0.066],
        0.0145,
        0.0112,
      ),
      c: C.skin,
      k: 0.012,
    },
  ]);
  // ---- Leg: thigh, knee pad, calf, striped sock.
  const lx = s * 0.088;
  part('thigh_' + side, 0.0115, [
    { d: rod([lx, 0.72, 0], [lx, 0.47, 0], 0.058, 0.046), c: C.skin },
    { d: ell([lx, 0.64, 0.01], [0.061, 0.1, 0.061]), c: C.skin, k: 0.04 },
    { d: ell([lx, 0.475, 0], [0.046, 0.05, 0.046]), c: C.skin, k: 0.01 },
  ]);
  part('shin_' + side, 0.0105, [
    { d: rod([lx, 0.46, 0], [lx, 0.09, 0], 0.046, 0.03), c: C.skin },
    { d: ell([lx, 0.345, -0.022], [0.047, 0.095, 0.046]), c: C.skin, k: 0.03 },
    {
      d: loft(lx, [
        [0.41, 0.054, 0.056, 0.002],
        [0.47, 0.063, 0.066, 0.004],
        [0.535, 0.061, 0.062, 0.002],
      ]),
      c: (p) => (p[2] > 0.028 && Math.abs(p[1] - 0.47) < 0.036 ? C.cyan : C.dark),
      k: 0.003,
    },
    {
      d: loft(lx, [
        [0.07, 0.036, 0.04, 0],
        [0.13, 0.036, 0.039, -0.003],
        [0.235, 0.047, 0.051, -0.012],
        [0.262, 0.049, 0.053, -0.013],
      ]),
      c: (p) =>
        p[1] > 0.226 && p[1] < 0.24 ? C.blue : p[1] > 0.2 && p[1] < 0.214 ? C.orange : C.white,
      k: 0.003,
    },
  ]);
  // ---- Court shoe: white with an orange wave and a glowing sole.
  part('foot_' + side, 0.0092, [
    { d: ell([lx, 0.066, -0.012], [0.047, 0.05, 0.066]), c: C.white },
    {
      d: ell([lx + s * 0.004, 0.045, 0.082], [0.05, 0.036, 0.082]),
      c: (p) =>
        p[2] > 0.118 ? C.orange : Math.abs(p[0] - lx) > 0.03 && p[1] < 0.062 ? C.blue : C.white,
      k: 0.035,
    },
    { d: rod([lx, 0.098, 0.012], [lx, 0.066, 0.09], 0.018, 0.016), c: C.orange, k: 0.008 },
    { d: band([lx, 0.108, -0.006], 0.037, 0.04, 0.011), c: C.blue, k: 0.006 },
    {
      d: box([lx + s * 0.003, 0.0135, 0.043], [0.045, 0.0135, 0.11], 0.0125),
      c: C.green,
      k: 0.003,
    },
  ]);
}

// ---------------------------------------------------------------- mesh from the shapes
function field(shapes) {
  return (p) => {
    let d = Infinity;
    for (const s of shapes) d = smin(d, s.d(p), d === Infinity ? 0 : (s.k ?? 0));
    return d;
  };
}
function colourAt(shapes, p) {
  let best = shapes[0],
    d = Infinity;
  for (const s of shapes) {
    const v = s.d(p) - (s.k ? 0.0008 : 0);
    if (v < d) {
      d = v;
      best = s;
    }
  }
  return typeof best.c === 'function' ? best.c(p) : best.c;
}
/** Surface nets: one vertex per cell the surface passes through, moved onto the surface. */
function mesh(name, { cell, shapes }) {
  // Shoes and joints are small, and the back is what the camera sees: they keep more points.
  const keep = /foot|shin|thigh|pelvis/.test(name)
    ? KEEP * 1.7
    : name === 'torso'
      ? KEEP * 1.4
      : KEEP;
  const f = field(shapes);
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  // Bounds by probing coarsely around the joint.
  const c0 = RIG[name];
  for (let x = -0.36; x <= 0.36; x += 0.024)
    for (let y = -0.52; y <= 0.56; y += 0.024)
      for (let z = -0.3; z <= 0.3; z += 0.024) {
        const p = [c0[0] + x, c0[1] + y, c0[2] + z];
        if (f(p) < 0.03)
          for (let i = 0; i < 3; i++) {
            lo[i] = Math.min(lo[i], p[i]);
            hi[i] = Math.max(hi[i], p[i]);
          }
      }
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i] + 0.06) / cell) + 1);
  const o = lo.map((v) => v - 0.03);
  const at = (i, j, k) => i + n[0] * (j + n[1] * k);
  const v = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++)
    for (let j = 0; j < n[1]; j++)
      for (let i = 0; i < n[0]; i++)
        v[at(i, j, k)] = f([o[0] + i * cell, o[1] + j * cell, o[2] + k * cell]);
  const id = new Int32Array(v.length).fill(-1);
  const pos = [];
  const corner = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => [q & 1, (q >> 1) & 1, q >> 2]);
  const edges = [];
  for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) edges.push([a, a | b]);
  const grad = (p) => {
    const e = 0.0015;
    const g = [0, 1, 2].map((i) => {
      const a = [...p],
        b = [...p];
      a[i] += e;
      b[i] -= e;
      return f(a) - f(b);
    });
    const l = len(g) || 1;
    return g.map((q) => q / l);
  };
  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        const vals = corner.map(([a, b, c]) => v[at(i + a, j + b, k + c)]);
        const inside = vals.filter((q) => q < 0).length;
        if (inside === 0 || inside === 8) continue;
        const sum = [0, 0, 0];
        let m = 0;
        for (const [a, b] of edges) {
          if (vals[a] < 0 === vals[b] < 0) continue;
          const t = vals[a] / (vals[a] - vals[b]);
          for (let q = 0; q < 3; q++) sum[q] += mix(corner[a][q], corner[b][q], t);
          m++;
        }
        let p = [i, j, k].map((q, w) => o[w] + (q + sum[w] / m) * cell);
        for (let step = 0; step < 2; step++) {
          const g = grad(p),
            d = clamp(f(p), -cell * 0.5, cell * 0.5);
          p = p.map((q, w) => q - g[w] * d);
        }
        id[at(i, j, k)] = pos.length;
        pos.push(p);
      }
  const index = [];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++) {
        const here = v[at(i, j, k)] < 0;
        if (here !== v[at(i + 1, j, k)] < 0)
          quad(
            id[at(i, j - 1, k - 1)],
            id[at(i, j, k - 1)],
            id[at(i, j, k)],
            id[at(i, j - 1, k)],
            !here,
          );
        if (here !== v[at(i, j + 1, k)] < 0)
          quad(
            id[at(i - 1, j, k - 1)],
            id[at(i - 1, j, k)],
            id[at(i, j, k)],
            id[at(i, j, k - 1)],
            !here,
          );
        if (here !== v[at(i, j, k + 1)] < 0)
          quad(
            id[at(i - 1, j - 1, k)],
            id[at(i, j - 1, k)],
            id[at(i, j, k)],
            id[at(i - 1, j, k)],
            !here,
          );
      }
  const fine = { pos, nor: pos.map(grad), col: pos.map((p) => colourAt(shapes, p)), index };
  return simplify(fine, keep, cell);
}
/** Share of the fine mesh's triangles that stays: many where it curves or changes colour. */
const KEEP = 0.22;
/** Joins neighbouring points where that changes the shape and the colours least. */
function simplify(m, keep, cell) {
  const nv = m.pos.length;
  const Q = Array.from({ length: nv }, () => new Float64Array(10));
  let tris = [];
  for (let t = 0; t < m.index.length; t += 3)
    tris.push([m.index[t], m.index[t + 1], m.index[t + 2]]);
  const normalOf = ([a, b, c]) => {
    const u = sub(m.pos[b], m.pos[a]),
      w = sub(m.pos[c], m.pos[a]);
    return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  };
  for (const t of tris) {
    const g = normalOf(t),
      l = len(g);
    if (l < 1e-14) continue;
    const [a, b, c] = g.map((q) => q / l);
    const d = -dot([a, b, c], m.pos[t[0]]);
    const q = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
    for (const v of t) for (let i = 0; i < 10; i++) Q[v][i] += q[i];
  }
  const error = (q, [x, y, z]) =>
    q[0] * x * x +
    2 * q[1] * x * y +
    2 * q[2] * x * z +
    2 * q[3] * x +
    q[4] * y * y +
    2 * q[5] * y * z +
    2 * q[6] * y +
    q[7] * z * z +
    2 * q[8] * z +
    q[9];
  // Where two colours meet, every point stays: the line between them is as fine as the mesh was.
  const edge = new Uint8Array(nv);
  for (const t of tris)
    for (let e = 0; e < 3; e++) {
      const a = t[e],
        b = t[(e + 1) % 3];
      if (len(sub(m.col[a], m.col[b])) > 0.05) edge[a] = edge[b] = 1;
    }
  const target = Math.round(tris.length * keep);
  for (let pass = 0; pass < 60 && tris.length > target; pass++) {
    const near = Array.from({ length: nv }, () => []);
    tris.forEach((t, i) => t.forEach((v) => near[v].push(i)));
    const seen = new Set(),
      list = [];
    for (const t of tris)
      for (let e = 0; e < 3; e++) {
        const a = t[e],
          b = t[(e + 1) % 3];
        const key = a < b ? a * nv + b : b * nv + a;
        if (seen.has(key)) continue;
        seen.add(key);
        const colour = len(sub(m.col[a], m.col[b]));
        const q = Q[a].map((v, i) => v + Q[b][i]);
        if (edge[a] && edge[b]) continue;
        const ea = edge[b] ? Infinity : error(q, m.pos[a]),
          eb = edge[a] ? Infinity : error(q, m.pos[b]);
        const l = len(sub(m.pos[a], m.pos[b]));
        // [cost, the point that goes, the point that stays]
        const cost = Math.min(ea, eb) + 2e-5 * colour + 2e-3 * l * l * l;
        list.push(ea < eb ? [cost, b, a, q] : [cost, a, b, q]);
      }
    list.sort((a, b) => a[0] - b[0]);
    const touched = new Uint8Array(nv);
    let left = tris.length - target;
    const goes = new Int32Array(nv).map((_, i) => i);
    for (const [, from, to, q] of list) {
      if (left <= 0) break;
      if (touched[from] || touched[to]) continue;
      // Keep every remaining triangle facing the way it did, and no two on top of each other.
      const around = new Set();
      for (const i of near[to]) tris[i].forEach((v) => around.add(v));
      let ok = true;
      const met = new Set();
      for (const i of near[from])
        for (const v of tris[i]) if (v !== from && v !== to && around.has(v)) met.add(v);
      if (met.size !== 2) continue;
      for (const i of near[from]) {
        const t = tris[i];
        // Colours meet in a thin line: no long triangle may run from one colour into another.
        for (const v of t)
          if (
            v !== from &&
            v !== to &&
            len(sub(m.col[to], m.col[v])) > 0.05 &&
            len(sub(m.pos[to], m.pos[v])) > 1.9 * cell
          )
            ok = false;
        if (!ok) break;
        if (t.includes(to)) continue;
        const before = normalOf(t),
          after = normalOf(t.map((v) => (v === from ? to : v)));
        if (dot(before, after) < 0.3 * len(before) * len(after)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      goes[from] = to;
      Q[to] = q;
      for (const i of [...near[from], ...near[to]]) for (const v of tris[i]) touched[v] = 1;
      left -= 2;
    }
    const before = tris.length;
    tris = tris
      .map((t) => t.map((v) => goes[v]))
      .filter(([a, b, c]) => a !== b && b !== c && a !== c);
    if (tris.length === before) break;
  }
  const map = new Map();
  const out = { pos: [], nor: [], col: [], index: [] };
  for (const v of tris.flat()) {
    if (!map.has(v)) {
      map.set(v, out.pos.length);
      out.pos.push(m.pos[v]);
      out.nor.push(m.nor[v]);
      out.col.push(m.col[v]);
    }
    out.index.push(map.get(v));
  }
  return out;
}
/** Small shiny shapes (the eyes) as plain ellipsoids. */
function ball({ c, r, color }, out, seg = 14, ring = 9) {
  const base = out.pos.length;
  for (let j = 0; j <= ring; j++)
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2,
        b = (j / ring) * Math.PI;
      const u = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
      out.pos.push(u.map((q, w) => c[w] + q * r[w]));
      const m = u.map((q, w) => q / r[w]);
      const l = len(m);
      out.nor.push(m.map((q) => q / l));
      out.col.push(color);
    }
  for (let j = 0; j < ring; j++)
    for (let i = 0; i < seg; i++) {
      const a = base + j * (seg + 1) + i;
      out.index.push(a, a + 1, a + seg + 1, a + 1, a + seg + 2, a + seg + 1);
    }
}

// ---------------------------------------------------------------- write
const entries = [],
  blobs = [];
let triangles = 0;
function add(name, mat, m) {
  const j = RIG[name];
  // Babylon's front face: (a - b) x (c - b) points out.
  const idx = [];
  for (let t = 0; t < m.index.length; t += 3) {
    const tri = [m.index[t], m.index[t + 1], m.index[t + 2]];
    const [a, b, c] = tri.map((q) => m.pos[q]);
    const u = sub(a, b),
      w = sub(c, b);
    const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (len(cr) < 1e-12) continue;
    idx.push(
      ...(dot(cr, m.nor[tri[0]]) + dot(cr, m.nor[tri[1]]) + dot(cr, m.nor[tri[2]]) < 0
        ? [tri[0], tri[2], tri[1]]
        : tri),
    );
  }
  const pad = (n) => (n + 3) & ~3;
  const nv = m.pos.length;
  if (nv > 65535) throw new Error(name + ' has too many points');
  const pos = Buffer.alloc(pad(nv * 6)),
    nor = Buffer.alloc(nv * 4),
    col = Buffer.alloc(nv * 4),
    ind = Buffer.alloc(pad(idx.length * 2));
  for (let i = 0; i < nv; i++) {
    for (let q = 0; q < 3; q++) {
      pos.writeInt16LE(Math.round((m.pos[i][q] - j[q]) * SCALE), i * 6 + q * 2);
      nor.writeInt8(clamp(Math.round(m.nor[i][q] * 127), -127, 127), i * 4 + q);
      col.writeUInt8(clamp(Math.round(m.col[i][q] * 255), 0, 255), i * 4 + q);
    }
    col.writeUInt8(255, i * 4 + 3);
  }
  idx.forEach((q, i) => ind.writeUInt16LE(q, i * 2));
  entries.push({ part: name, mat, verts: nv, indices: idx.length });
  blobs.push(pos, nor, col, ind);
  triangles += idx.length / 3;
}
// The number on the back and, smaller, on the chest: patches that follow the shirt; the game paints
// the player's number on them. Their colours carry the picture's coordinates (red = across,
// green = up).
{
  const f = field(parts.torso.shapes);
  const m = { pos: [], nor: [], col: [], index: [] };
  const n = 10;
  for (const [size, bottom, side] of [
    [0.24, 0.985, -1],
    [0.16, 1.045, 1],
  ]) {
    const first = m.pos.length;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const p = [side * size * (0.5 - i / n), bottom + (size * j) / n, 0.3 * side];
        for (let step = 0; step < 60; step++) p[2] -= side * f(p) * 0.8;
        m.pos.push([p[0], p[1], p[2] + 0.004 * side]);
        m.nor.push([0, 0, side]);
        m.col.push([i / n, j / n, 0]);
        if (i < n && j < n) {
          const a = first + j * (n + 1) + i;
          m.index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
        }
      }
  }
  add('torso', 'number', m);
}
for (const [name, p] of Object.entries(parts)) {
  add(name, 'body', mesh(name, p));
  if (p.gloss.length) {
    const m = { pos: [], nor: [], col: [], index: [] };
    for (const g of p.gloss) ball(g, m);
    add(name, 'gloss', m);
  }
}
let header = Buffer.from(JSON.stringify({ version: 3, scale: SCALE, rig: RIG, entries }));
header = Buffer.concat([header, Buffer.alloc((4 - (header.length % 4)) % 4, 0x20)]);
const size = Buffer.alloc(4);
size.writeUInt32LE(header.length);
const file = Buffer.concat([size, header, ...blobs]);
writeFileSync(OUT, file);
console.log(OUT, file.length, 'bytes,', triangles, 'triangles');
for (const e of entries) console.log(e.part, e.mat, e.verts, e.indices / 3);
