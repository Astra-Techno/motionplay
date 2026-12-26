// The Dance Twin: an original cartoon kid with a big head, soft hair and chunky headphones, who
// copies the guest's dance. Sculpted from code: soft shapes melted together (signed distance
// fields), turned into smooth meshes that bend with a skeleton, with the soft shading in the
// corners baked into the colours, so it looks round on a TV without any extra light passes.
//
//   node scripts/dance_twin.mjs      writes apps/web/src/games/dance-twin/art/twin.bin
//                                    and face.png, knit.png next to it
//
// Axes are the game's: metres, x = the twin's right, y = up, z = the way it faces. Origin at the
// soles. In the rest pose the arms point down and out, 53 degrees away from the body.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const OUT = 'apps/web/src/games/dance-twin/art/';
const SCALE = 20000;

// ---------------------------------------------------------------- vectors and shapes
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const smin = (a, b, k) => {
  if (!(k > 0)) return Math.min(a, b);
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return mix(b, a, h) - k * h * (1 - h);
};
const smax = (a, b, k) => -smin(-a, -b, k);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

const ell = (c, r) => (p) => {
  const x = p[0] - c[0],
    y = p[1] - c[1],
    z = p[2] - c[2];
  const k0 = Math.hypot(x / r[0], y / r[1], z / r[2]);
  const k1 = Math.hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2);
  return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};
const rod =
  (a, b, r1, r2 = r1) =>
  (p) => {
    const ab0 = b[0] - a[0],
      ab1 = b[1] - a[1],
      ab2 = b[2] - a[2];
    const x = p[0] - a[0],
      y = p[1] - a[1],
      z = p[2] - a[2];
    const t = clamp((x * ab0 + y * ab1 + z * ab2) / (ab0 * ab0 + ab1 * ab1 + ab2 * ab2));
    return Math.hypot(x - ab0 * t, y - ab1 * t, z - ab2 * t) - mix(r1, r2, t);
  };
/** Rings of an outline up the body: [y, half width, half depth, forward shift], low to high. */
const loft =
  (cx, rows, round = 0.012) =>
  (p) => {
    const last = rows.length - 1;
    const y = clamp(p[1], rows[0][0], rows[last][0]);
    let i = 1;
    while (i < last && rows[i][0] < y) i++;
    const a = rows[i - 1],
      b = rows[i];
    const s = smooth((y - a[0]) / (b[0] - a[0]));
    const rx = mix(a[1], b[1], s),
      rz = mix(a[2], b[2], s),
      z = mix(a[3] ?? 0, b[3] ?? 0, s);
    const x = p[0] - cx,
      d = p[2] - z;
    const k0 = Math.hypot(x / rx, d / rz);
    const k1 = Math.hypot(x / rx ** 2, d / rz ** 2);
    const side = k1 < 1e-9 ? -Math.min(rx, rz) : (k0 * (k0 - 1)) / k1;
    return smax(side, Math.max(rows[0][0] - p[1], p[1] - rows[last][0]), round);
  };
/** A sleeve around any axis: [distance along, radius] from low to high. */
const sleeve = (from, dir, rows, round = 0.01) => {
  const last = rows.length - 1;
  return (p) => {
    const q = sub(p, from);
    const s = dot(q, dir);
    const off = len(plus(q, dir, -s));
    const t = clamp(s, rows[0][0], rows[last][0]);
    let i = 1;
    while (i < last && rows[i][0] < t) i++;
    const r = mix(
      rows[i - 1][1],
      rows[i][1],
      smooth((t - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0])),
    );
    return smax(off - r, Math.max(rows[0][0] - s, s - rows[last][0]), round);
  };
};
const ring =
  (c, rx, rz, r, tilt = 0) =>
  (p) => {
    const x = p[0] - c[0],
      z = p[2] - c[2],
      y = p[1] - c[1] - z * tilt;
    return Math.hypot((Math.hypot(x / rx, z / rz) - 1) * Math.min(rx, rz), y) - r;
  };
/** A flat sole: round heel and toe, [z of the heel's middle, z of the toe's], their radii. */
const slab = (c, z1, z2, r1, r2, half) => (p) => {
  const x = p[0] - c[0],
    z = p[2] - c[2];
  const t = clamp((z - z1) / (z2 - z1));
  const a = Math.hypot(x, z - mix(z1, z2, t)) - mix(r1, r2, t) + 0.011,
    b = Math.abs(p[1] - c[1]) - half + 0.011;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.011;
};
/** A flat round disc whose axis is x. */
const disc = (c, r, half, round) => (p) => {
  const a = Math.hypot(p[1] - c[1], p[2] - c[2]) - r + round,
    b = Math.abs(p[0] - c[0]) - half + round;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - round;
};

// ---------------------------------------------------------------- the skeleton
const armDir = (s) => [s * Math.sin(0.92), -Math.cos(0.92), 0];
const shoulder = (s) => [s * 0.098, 0.782, -0.002];
const elbow = (s) => plus(shoulder(s), armDir(s), 0.142);
const wrist = (s) => plus(shoulder(s), armDir(s), 0.272);
const HEAD = [0, 1.0, 0.012];

/** name: [parent, place]. `~` bones turn half as far as the joint: they keep bends round. */
const BONES = {
  pelvis: [null, [0, 0.47, 0]],
  spine: ['pelvis', [0, 0.52, 0]],
  chest: ['spine', [0, 0.64, 0]],
  head: ['chest', [0, 0.845, 0]],
  brows: ['head', [0, HEAD[1] + 0.05, 0.13]],
  hair_b: ['head', [0, HEAD[1] - 0.02, -0.1]],
};
for (const [n, s] of [
  ['r', 1],
  ['l', -1],
]) {
  BONES['hair_' + n] = ['head', [s * 0.13, HEAD[1] - 0.02, -0.01]];
  BONES['upper~' + n] = ['chest', shoulder(s)];
  BONES['upper_' + n] = ['chest', shoulder(s)];
  BONES['fore~' + n] = ['upper_' + n, elbow(s)];
  BONES['fore_' + n] = ['upper_' + n, elbow(s)];
  BONES['hand_' + n] = ['fore_' + n, wrist(s)];
  BONES['thigh~' + n] = ['pelvis', [s * 0.056, 0.435, 0]];
  BONES['thigh_' + n] = ['pelvis', [s * 0.056, 0.435, 0]];
  BONES['shin~' + n] = ['thigh_' + n, [s * 0.066, 0.255, 0.004]];
  BONES['shin_' + n] = ['thigh_' + n, [s * 0.066, 0.255, 0.004]];
  BONES['foot_' + n] = ['shin_' + n, [s * 0.068, 0.07, 0]];
}
const boneNames = Object.keys(BONES);

/** A joint's bend shared by the part before it, the half-way bone and the part after it. */
const bend = (before, half, after, w) =>
  w <= 0
    ? [[before, 1]]
    : w >= 1
      ? [[after, 1]]
      : w < 0.5
        ? [
            [before, 1 - 2 * w],
            [half, 2 * w],
          ]
        : [
            [half, 2 - 2 * w],
            [after, 2 * w - 1],
          ];
/** Two lists of shares, the second one counting `w`. */
const blend = (a, b, w) => [
  ...a.map(([n, v]) => [n, v * (1 - w)]),
  ...b.map(([n, v]) => [n, v * w]),
];

// ---------------------------------------------------------------- the parts
/** name: { mat, cell, keep, shapes: [{ d, k, c }], weights(p), uv?(p, shape) } */
const parts = {};
const white = [1, 1, 1];

// ---- Head: round cheeks, a small chin, a button nose.
const [, hy, hz] = HEAD;
const headShapes = [
  { d: ell([0, hy + 0.024, hz - 0.01], [0.156, 0.152, 0.15]) },
  { d: ell([0.053, hy - 0.044, hz + 0.056], [0.085, 0.07, 0.08]), k: 0.05 },
  { d: ell([-0.053, hy - 0.044, hz + 0.056], [0.085, 0.07, 0.08]), k: 0.05 },
  { d: ell([0, hy - 0.11, hz + 0.066], [0.046, 0.04, 0.05]), k: 0.055 },
  { d: ell([0, hy - 0.034, hz + 0.146], [0.0135, 0.0105, 0.0145]), k: 0.016 },
];
const headField = (p) => {
  let d = Infinity;
  for (const s of headShapes) d = d === Infinity ? s.d(p) : smin(d, s.d(p), s.k);
  return d;
};
const blush = (p) => {
  if (p[2] < 0.05) return white;
  const cheek = Math.hypot((Math.abs(p[0]) - 0.093) / 0.04, (p[1] - (hy - 0.052)) / 0.03);
  const nose = Math.hypot(p[0] / 0.02, (p[1] - (hy - 0.034)) / 0.018);
  const w = Math.max(
    0.85 * Math.exp(-(cheek ** 2)),
    p[2] > 0.14 ? 0.4 * Math.exp(-(nose ** 2)) : 0,
  );
  return mix3(white, [1.02, 0.7, 0.66], w);
};
parts.head = {
  mat: 'skin',
  cell: 0.0074,
  keep: 0.6,
  shapes: [
    ...headShapes.map((s) => ({ ...s, c: blush })),
    { d: rod([0, 0.79, -0.006], [0, 0.91, -0.002], 0.04, 0.043), k: 0.02 },
  ],
  weights: (p) => bend('chest', 'chest', 'head', smooth((p[1] - 0.825) / 0.05)),
};

// ---- Headphones: soft cushions, round cups with a bright ring, a wide band.
const cupX = 0.166;
const bandArc = (r, half, thick) => (p) => {
  const y = p[1] - (hy - 0.005),
    a = Math.hypot(p[0] / 0.99, Math.max(y, 0) / 1.08) - r;
  const d = Math.hypot(
    Math.max(Math.abs(a) - thick + 0.006, 0),
    Math.max(Math.abs(p[2] + 0.01) - half + 0.006, 0),
  );
  return Math.max(d - 0.006, -y - 0.01);
};
parts.phones = {
  mat: 'phones',
  cell: 0.0058,
  keep: 0.36,
  shapes: [
    { d: bandArc(0.191, 0.021, 0.0085), c: white },
    ...[1, -1].flatMap((s) => [
      { d: disc([s * (cupX - 0.012), hy - 0.012, -0.01], 0.05, 0.016, 0.014), c: [0.3, 0.3, 0.36] },
      {
        d: disc([s * (cupX + 0.014), hy - 0.012, -0.01], 0.057, 0.0185, 0.013),
        c: white,
        k: 0.002,
      },
      {
        d: disc([s * (cupX + 0.0305), hy - 0.012, -0.01], 0.034, 0.0065, 0.005),
        c: (p) => {
          const v = mix(
            0.8,
            1.3,
            smooth((Math.hypot(p[1] - hy + 0.012, p[2] + 0.01) - 0.014) / 0.01),
          );
          return [v, v, v];
        },
        k: 0.001,
      },
    ]),
  ],
  weights: () => [['head', 1]],
};

// ---- Jumper: loose, puffed over the ribbed hem and cuffs.
const torsoRows = [
  [0.452, 0.118, 0.103, 0],
  [0.478, 0.134, 0.117, 0],
  [0.56, 0.131, 0.113, 0.003],
  [0.66, 0.118, 0.102, 0.005],
  [0.74, 0.105, 0.09, 0.002],
  [0.795, 0.086, 0.076, -0.002],
  [0.836, 0.052, 0.054, -0.002],
];
const torsoField = loft(0, torsoRows, 0.014);
const sleeveRows = [
  [-0.02, 0.036],
  [0.035, 0.046],
  [0.14, 0.046],
  [0.205, 0.053],
  [0.24, 0.05],
  [0.256, 0.036],
];
const sleeveField = (s) => sleeve(shoulder(s), armDir(s), sleeveRows, 0.012);
const armSide = (p) => (p[0] < 0 ? -1 : 1);
const along = (p, s) => dot(sub(p, shoulder(s)), armDir(s));
const jumperWeights = (p) => {
  const s = armSide(p),
    n = s > 0 ? 'r' : 'l';
  const y = p[1];
  // The hem rides on the thighs: it lifts with a knee and widens with the legs.
  const right = smooth(0.5 + p[0] / 0.17);
  const hem = blend(
    [['pelvis', 1]],
    [
      ['thigh~r', right],
      ['thigh~l', 1 - right],
    ],
    smooth((0.56 - y) / 0.15),
  );
  const trunk = blend(
    hem,
    [
      ['spine', 1 - smooth((y - 0.56) / 0.16)],
      ['chest', smooth((y - 0.56) / 0.16)],
    ],
    smooth((y - 0.43) / 0.11),
  );
  const a = rod(shoulder(s), wrist(s), 0.048)(p),
    t = torsoField(p);
  // How much of the arm's turn a point follows, from the trunk to well down the sleeve.
  const w = smooth(0.5 + (t - a) / 0.12) * smooth((along(p, s) + 0.05) / 0.1);
  if (w <= 0) return trunk;
  const l = along(p, s);
  const arm = bend('upper_' + n, 'fore~' + n, 'fore_' + n, smooth((l - 0.097) / 0.09));
  return w < 0.5
    ? blend(trunk, [['upper~' + n, 1]], 2 * w)
    : blend([['upper~' + n, 1]], arm, 2 * w - 1);
};
/** Knit: stitches run around the body and around each sleeve. */
const jumperUv = (p) => {
  const s = armSide(p);
  if (sleeveField(s)(p) < torsoField(p)) {
    const q = sub(p, shoulder(s)),
      d = armDir(s);
    const across = [d[1] * s, -d[0] * s, 0];
    return [(Math.atan2(dot(q, across), p[2]) / (2 * Math.PI)) * 14, along(p, s) * 38, 14];
  }
  return [(Math.atan2(p[0], p[2]) / (2 * Math.PI)) * 32, p[1] * 38, 32];
};
parts.jumper = {
  mat: 'jumper',
  cell: 0.0082,
  keep: 0.45,
  shapes: [
    { d: torsoField },
    { d: sleeveField(1), k: 0.042 },
    { d: sleeveField(-1), k: 0.042 },
    // A few soft folds where cloth gathers.
    { d: ell([0.06, 0.515, 0.093], [0.045, 0.014, 0.024]), k: 0.03 },
    { d: ell([-0.055, 0.537, 0.094], [0.045, 0.013, 0.024]), k: 0.03 },
    { d: ell([-0.055, 0.508, -0.092], [0.045, 0.014, 0.024]), k: 0.03 },
    { d: ell([0.055, 0.532, -0.093], [0.045, 0.013, 0.024]), k: 0.03 },
  ],
  weights: jumperWeights,
  uv: jumperUv,
};
parts.trim = {
  mat: 'trim',
  cell: 0.0066,
  keep: 0.42,
  shapes: [
    {
      d: loft(
        0,
        [
          [0.392, 0.13, 0.114],
          [0.43, 0.128, 0.112],
          [0.462, 0.1235, 0.108],
        ],
        0.009,
      ),
    },
    { d: ring([0, 0.84, -0.002], 0.056, 0.057, 0.015, 0.12), k: 0 },
    ...[1, -1].map((s) => ({
      d: sleeve(
        shoulder(s),
        armDir(s),
        [
          [0.246, 0.0365],
          [0.28, 0.034],
        ],
        0.007,
      ),
    })),
  ],
  weights: jumperWeights,
  uv: (p) => {
    const s = armSide(p);
    if (Math.abs(p[0]) > 0.17) {
      const q = sub(p, shoulder(s)),
        d = armDir(s);
      return [(Math.atan2(dot(q, [d[1] * s, -d[0] * s, 0]), p[2]) / (2 * Math.PI)) * 12, 0.5, 12];
    }
    return [
      (Math.atan2(p[0], p[2]) / (2 * Math.PI)) * (p[1] > 0.7 ? 14 : 34),
      0.5,
      p[1] > 0.7 ? 14 : 34,
    ];
  },
};

// ---- Joggers: roomy legs, gathered at the ankle.
const legRows = [
  [0.094, 0.046, 0.049, 0],
  [0.128, 0.0575, 0.061, 0.001],
  [0.18, 0.0585, 0.062, 0.003],
  [0.26, 0.057, 0.062, 0.006],
  [0.34, 0.0565, 0.066, 0.002],
  [0.4, 0.049, 0.068, 0],
  [0.44, 0.042, 0.06, 0],
];
const legX = (y) => mix(0.068, 0.055, clamp((y - 0.1) / 0.3));
const legField = (s) => (p) => loft(0, legRows, 0.012)([p[0] - s * legX(p[1]), p[1], p[2]]);
const legWeights = (p) => {
  // Above the crotch both legs share the cloth.
  const right = smooth(0.5 + p[0] / (0.02 + 0.16 * smooth((p[1] - 0.35) / 0.09)));
  const one = (n) => {
    if (p[1] < 0.33)
      return bend('thigh_' + n, 'shin~' + n, 'shin_' + n, 1 - smooth((p[1] - 0.205) / 0.1));
    // Most of the bend is under the jumper's hem.
    return bend('pelvis', 'thigh~' + n, 'thigh_' + n, 1 - smooth((p[1] - 0.32) / 0.13));
  };
  return blend(one('l'), one('r'), right);
};
parts.joggers = {
  mat: 'joggers',
  cell: 0.0084,
  keep: 0.55,
  shapes: [
    { d: legField(1) },
    { d: legField(-1), k: 0.012 },
    { d: ell([0, 0.4, -0.004], [0.107, 0.062, 0.088]), k: 0.03 },
    ...[1, -1].map((s) => ({
      d: loft(
        s * 0.068,
        [
          [0.068, 0.043, 0.046],
          [0.104, 0.0425, 0.0455],
        ],
        0.008,
      ),
      c: [0.84, 0.84, 0.87],
      k: 0.006,
    })),
  ],
  weights: legWeights,
};

for (const [n, s] of [
  ['r', 1],
  ['l', -1],
]) {
  // ---- Hand: small and chubby, relaxed fingers.
  const w = wrist(s),
    d = armDir(s);
  const fwd = [0, 0, 1];
  const out = [-d[1] * s, d[0] * s, 0]; // away from the palm
  const at = (a, f, o = 0) => plus(plus(plus(w, d, a), fwd, f), out, o * s);
  const finger = (f, l, r) => ({
    d: rod(at(0.052, f, 0), at(0.052 + l, f * 1.25, -0.012), r, r * 0.9),
    k: 0.007,
  });
  parts['hand_' + n] = {
    mat: 'skin',
    cell: 0.0052,
    keep: 0.4,
    shapes: [
      { d: rod(at(-0.02, 0), at(0.012, 0), 0.0235, 0.024) },
      { d: ell(at(0.034, 0.0), [0.027, 0.03, 0.033]), k: 0.016 },
      finger(0.025, 0.03, 0.0112),
      finger(0.008, 0.036, 0.0118),
      finger(-0.0075, 0.034, 0.0115),
      finger(-0.0235, 0.024, 0.0105),
      { d: rod(at(0.02, 0.022, 0), at(0.042, 0.046, -0.01), 0.0135, 0.0115), k: 0.012 },
    ],
    c: (p) => mix3(white, [1, 0.83, 0.8], smooth((dot(sub(p, w), d) - 0.045) / 0.05) * 0.6),
    weights: () => [['hand_' + n, 1]],
  };
  // ---- Trainers: a thick bright sole, a round toe, two straps of lace.
  const fx = s * 0.07;
  parts['shoe_' + n] = {
    mat: 'shoes',
    cell: 0.0062,
    keep: 0.4,
    shapes: [
      { d: ell([fx, 0.052, -0.012], [0.044, 0.045, 0.054]) },
      { d: ell([fx + s * 0.004, 0.042, 0.062], [0.047, 0.036, 0.06]), k: 0.03 },
      { d: ring([fx, 0.072, -0.008], 0.03, 0.033, 0.011), c: [0.94, 0.94, 0.97], k: 0.008 },
      {
        d: rod([fx, 0.07, 0.03], [fx, 0.06, 0.062], 0.016, 0.014),
        c: [0.93, 0.93, 0.97],
        k: 0.008,
      },
    ],
    c: (p) => (Math.abs(p[1] - 0.038) < 0.004 ? [0.82, 0.82, 0.88] : [0.97, 0.97, 0.98]),
    weights: () => [['foot_' + n, 1]],
  };
  // Sole, toe and laces are as bright as the headphones.
  parts['sole_' + n] = {
    mat: 'phones',
    cell: 0.0066,
    keep: 0.4,
    shapes: [
      { d: slab([fx + s * 0.002, 0.015, 0], -0.018, 0.068, 0.046, 0.052, 0.015) },
      { d: ell([fx + s * 0.003, 0.034, 0.104], [0.036, 0.017, 0.018]), k: 0.008 },
      ...[0.05, 0.066].map((z, i) => ({
        d: rod([fx - 0.02, 0.078 - i * 0.0075, z], [fx + 0.02, 0.078 - i * 0.0075, z], 0.0056),
        k: 0.001,
      })),
    ],
    weights: () => [['foot_' + n, 1]],
  };
}

// ---- Hair: thick locks melted together; the ends swing.
const curve = (pts, n) => {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)],
      p1 = pts[i],
      p2 = pts[i + 1],
      p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push(
        [0, 1, 2].map(
          (a) =>
            0.5 *
            (2 * p1[a] +
              (p2[a] - p0[a]) * t +
              (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t +
              (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t ** 3),
        ),
      );
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
};
let lockCount = 0;
/** One lock of hair through some points (from the head's middle), fat in the middle, thin at the end. */
const lock = (pts, r, { tip = 0.25, k = 0.0065, root = 0.75 } = {}) => {
  const line = curve(
    pts.map((p) => [p[0], hy + p[1], hz + p[2]]),
    3,
  );
  const m = line.length - 1;
  const radius = (t) =>
    r * (t < 0.35 ? mix(root, 1, t / 0.35) : mix(1, tip, ((t - 0.35) / 0.65) ** 1.7));
  const lo = [0, 1, 2].map((a) => Math.min(...line.map((q) => q[a])) - r),
    hi = [0, 1, 2].map((a) => Math.max(...line.map((q) => q[a])) + r);
  const tone = 0.95 + 0.1 * ((lockCount++ * 0.618) % 1);
  return {
    d: (p) => {
      // Far away the box around the lock is close enough.
      const b = Math.hypot(
        Math.max(lo[0] - p[0], 0, p[0] - hi[0]),
        Math.max(lo[1] - p[1], 0, p[1] - hi[1]),
        Math.max(lo[2] - p[2], 0, p[2] - hi[2]),
      );
      if (b > 0.03) return b;
      let d = Infinity;
      for (let i = 0; i < m; i++) {
        const a = line[i],
          q = line[i + 1];
        const x = q[0] - a[0],
          y = q[1] - a[1],
          z = q[2] - a[2];
        const t = clamp(
          ((p[0] - a[0]) * x + (p[1] - a[1]) * y + (p[2] - a[2]) * z) / (x * x + y * y + z * z),
        );
        const v =
          Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t, p[2] - a[2] - z * t) -
          radius((i + t) / m);
        if (v < d) d = v;
      }
      return d;
    },
    c: () => [tone, tone, tone],
    k,
  };
};
const both = (pts, r, o) =>
  [1, -1].map((s) =>
    lock(
      pts.map(([x, y, z]) => [x * s, y, z]),
      r,
      o,
    ),
  );
/** The close cap of hair with the face left free. */
const cap = (low) => {
  const outer = ell([0, hy + 0.031, hz - 0.018], [0.171, 0.168, 0.166]);
  const faceHole = ell([0, hy - 0.055, hz + 0.17], [0.15, 0.17, 0.16]);
  return {
    d: (p) => smax(smax(outer(p), -faceHole(p), 0.02), low - (p[1] - hy) - p[2] * 0.25, 0.02),
    c: white,
  };
};
const hairWeights = (p) => {
  const y = p[1] - hy;
  const w = 1 - smooth((y + 0.155) / 0.17);
  const side = smooth((Math.abs(p[0]) - 0.03) / 0.09);
  return blend(
    [['head', 1]],
    blend([['hair_b', 1]], [['hair_' + (p[0] > 0 ? 'r' : 'l'), 1]], side),
    w,
  );
};
/** A soft light band around the head, as on brushed hair. */
const hairTone = (p, _n, tone) => {
  const y = p[1] - hy;
  const up = y / Math.hypot(p[0], y, p[2] - hz);
  const halo = Math.exp(-(((up - 0.66) / 0.13) ** 2));
  const tips = smooth((-y - 0.02) / 0.16);
  return tone.map((v, i) => v * (0.92 + 0.42 * halo + 0.16 * tips * [1.25, 0.95, 0.8][i]));
};
const up = (pts) => pts.map(([x, y, z], i) => [x, y + 0.004 * i, z]);
const fringe = [
  lock(
    up([
      [0.035, 0.168, 0.02],
      [0.005, 0.158, 0.105],
      [-0.05, 0.112, 0.152],
      [-0.098, 0.06, 0.142],
      [-0.128, 0.02, 0.112],
    ]),
    0.036,
    { tip: 0.2 },
  ),
  lock(
    up([
      [0.045, 0.165, 0.02],
      [0.03, 0.155, 0.11],
      [-0.008, 0.112, 0.162],
      [-0.055, 0.072, 0.162],
      [-0.09, 0.048, 0.146],
    ]),
    0.032,
    { tip: 0.18 },
  ),
  lock(
    up([
      [0.05, 0.166, 0.01],
      [0.062, 0.15, 0.1],
      [0.075, 0.112, 0.142],
      [0.105, 0.066, 0.13],
      [0.13, 0.022, 0.105],
    ]),
    0.034,
    { tip: 0.2 },
  ),
  lock(
    up([
      [0.05, 0.165, 0.02],
      [0.05, 0.155, 0.108],
      [0.052, 0.118, 0.153],
      [0.075, 0.08, 0.15],
      [0.098, 0.052, 0.134],
    ]),
    0.026,
    { tip: 0.18 },
  ),
];
const crown = [
  ...both(
    [
      [0.02, 0.172, 0.03],
      [0.08, 0.162, 0.02],
      [0.135, 0.115, 0.01],
      [0.16, 0.04, 0.005],
    ],
    0.035,
    { tip: 0.6 },
  ),
  ...both(
    [
      [0.02, 0.175, -0.02],
      [0.09, 0.152, -0.05],
      [0.142, 0.09, -0.06],
      [0.158, 0.0, -0.05],
    ],
    0.038,
    { tip: 0.6 },
  ),
  ...both(
    [
      [0.01, 0.17, -0.05],
      [0.05, 0.14, -0.115],
      [0.085, 0.07, -0.148],
      [0.095, -0.02, -0.14],
    ],
    0.04,
    { tip: 0.6 },
  ),
  lock(
    [
      [0, 0.17, -0.05],
      [0, 0.135, -0.13],
      [0, 0.05, -0.165],
      [0, -0.04, -0.15],
    ],
    0.042,
    { tip: 0.6 },
  ),
];
// Long: soft waves that turn out at the shoulders.
const waves = [
  ...both(
    [
      [0.158, 0.03, 0.05],
      [0.172, -0.06, 0.055],
      [0.15, -0.13, 0.05],
      [0.168, -0.185, 0.045],
      [0.205, -0.205, 0.055],
    ],
    0.032,
  ),
  ...both(
    [
      [0.172, 0.03, -0.045],
      [0.192, -0.06, -0.03],
      [0.176, -0.14, -0.02],
      [0.2, -0.2, -0.015],
      [0.236, -0.2, -0.01],
    ],
    0.041,
  ),
  ...both(
    [
      [0.15, 0.03, -0.08],
      [0.168, -0.06, -0.085],
      [0.148, -0.145, -0.08],
      [0.166, -0.21, -0.085],
      [0.2, -0.222, -0.1],
    ],
    0.044,
  ),
  ...both(
    [
      [0.085, 0.02, -0.13],
      [0.1, -0.07, -0.142],
      [0.082, -0.15, -0.128],
      [0.095, -0.215, -0.135],
      [0.12, -0.232, -0.158],
    ],
    0.044,
  ),
  ...both(
    [
      [0.03, 0.02, -0.15],
      [0.036, -0.08, -0.158],
      [0.026, -0.155, -0.138],
      [0.034, -0.222, -0.142],
      [0.046, -0.24, -0.168],
    ],
    0.042,
  ),
];
parts.hair_waves = {
  mat: 'hair',
  cell: 0.0074,
  keep: 0.27,
  shapes: [cap(-0.1), ...crown, ...fringe, ...waves],
  tone: hairTone,
  weights: hairWeights,
};
// Short: a tousled top, close at the neck.
const tuft = (a, b, c, r) => lock([a, b, c], r, { tip: 0.14, k: 0.008 });
parts.hair_short = {
  mat: 'hair',
  cell: 0.0074,
  keep: 0.3,
  shapes: [
    cap(-0.09),
    ...crown,
    ...both(
      [
        [0.155, 0.045, 0.045],
        [0.163, 0.0, 0.058],
        [0.156, -0.045, 0.066],
      ],
      0.02,
    ),
    ...both(
      [
        [0.06, 0.0, -0.145],
        [0.07, -0.06, -0.14],
        [0.072, -0.115, -0.128],
      ],
      0.032,
      { tip: 0.2 },
    ),
    lock(
      [
        [0, 0, -0.15],
        [0, -0.06, -0.148],
        [0, -0.125, -0.13],
      ],
      0.034,
      { tip: 0.2 },
    ),
    lock(
      [
        [0.09, 0.135, 0.02],
        [0.075, 0.165, 0.09],
        [0.02, 0.142, 0.158],
        [-0.03, 0.1, 0.176],
      ],
      0.04,
      { tip: 0.16 },
    ),
    lock(
      [
        [0.03, 0.15, 0.02],
        [0.01, 0.175, 0.09],
        [-0.045, 0.14, 0.15],
        [-0.092, 0.088, 0.152],
      ],
      0.042,
      { tip: 0.16 },
    ),
    lock(
      [
        [-0.03, 0.15, 0.02],
        [-0.06, 0.165, 0.075],
        [-0.115, 0.12, 0.115],
        [-0.142, 0.06, 0.108],
      ],
      0.038,
      { tip: 0.16 },
    ),
    lock(
      [
        [0.11, 0.11, 0.03],
        [0.12, 0.125, 0.09],
        [0.092, 0.092, 0.14],
        [0.058, 0.066, 0.158],
      ],
      0.034,
      { tip: 0.16 },
    ),
    lock(
      [
        [0.12, 0.09, 0.03],
        [0.142, 0.085, 0.085],
        [0.132, 0.045, 0.115],
      ],
      0.028,
      { tip: 0.18 },
    ),
    tuft([0.03, 0.15, -0.04], [0.045, 0.215, -0.02], [0.085, 0.245, 0.015], 0.04),
    tuft([-0.03, 0.15, -0.03], [-0.03, 0.22, 0.005], [-0.012, 0.25, 0.055], 0.042),
    tuft([-0.06, 0.14, -0.07], [-0.085, 0.2, -0.06], [-0.12, 0.215, -0.03], 0.038),
    tuft([0.02, 0.14, -0.1], [0.02, 0.2, -0.12], [0.05, 0.215, -0.16], 0.038),
  ],
  tone: hairTone,
  weights: hairWeights,
};
// Two buns, high on the head.
const bun = (s) => [
  { d: ell([s * 0.112, hy + 0.196, hz - 0.052], [0.064, 0.06, 0.062]), c: white, k: 0.008 },
  ...[0, 1, 2].map((i) => {
    const turn = (a) => {
      const q = a + (i * Math.PI * 2) / 3;
      return [
        s * (0.112 + 0.052 * Math.cos(q)),
        0.19 + 0.05 * Math.sin(q),
        -0.052 + 0.036 * Math.sin(a * 1.0),
      ];
    };
    return lock([turn(0), turn(0.8), turn(1.6), turn(2.4)], 0.027, { tip: 0.5, k: 0.005 });
  }),
];
parts.hair_buns = {
  mat: 'hair',
  cell: 0.0074,
  keep: 0.27,
  shapes: [
    cap(-0.085),
    ...crown,
    ...fringe,
    ...bun(1),
    ...bun(-1),
    ...both(
      [
        [0.155, 0.04, 0.05],
        [0.166, -0.03, 0.066],
        [0.152, -0.095, 0.066],
        [0.166, -0.135, 0.075],
      ],
      0.018,
      { tip: 0.15 },
    ),
    ...both(
      [
        [0.05, 0.0, -0.15],
        [0.055, -0.06, -0.142],
        [0.05, -0.105, -0.122],
      ],
      0.034,
      { tip: 0.4 },
    ),
  ],
  tone: hairTone,
  weights: hairWeights,
};
// ---- Eyebrows: small and soft, the colour of the hair.
const front = (x, y, lift = 0) => {
  let z = 0.3;
  for (let i = 0; i < 80; i++) z -= headField([x, y, z]) * 0.8;
  return [x, y, z + lift];
};
parts.brows = {
  mat: 'hair',
  cell: 0.0036,
  keep: 0.8,
  shapes: [1, -1].flatMap((s) => [
    {
      d: rod(front(s * 0.043, hy + 0.0555), front(s * 0.067, hy + 0.0605), 0.0048, 0.0064),
      k: 0.004,
    },
    {
      d: rod(front(s * 0.067, hy + 0.0605), front(s * 0.093, hy + 0.0505), 0.0064, 0.0036),
      k: 0.004,
    },
  ]),
  weights: () => [['brows', 1]],
};

// ---------------------------------------------------------------- mesh from the shapes
const fieldOf = (shapes) => (p) => {
  let d = Infinity;
  for (const s of shapes) d = d === Infinity ? s.d(p) : smin(d, s.d(p), s.k ?? 0);
  return d;
};
function nearest(shapes, p) {
  let best = shapes[0],
    d = Infinity;
  for (const s of shapes) {
    const v = s.d(p) - (s.k ? 0.0006 : 0);
    if (v < d) {
      d = v;
      best = s;
    }
  }
  return best;
}
function gradient(f, p, e = 0.0014) {
  return unit([
    f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]),
    f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]),
    f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e]),
  ]);
}
/** Surface nets: one point per cell the surface passes through, moved onto the surface. */
function surface(shapes, cell) {
  const f = fieldOf(shapes);
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  const probe = 0.02;
  for (let x = -0.4; x <= 0.4; x += probe)
    for (let y = -0.02; y <= 1.36; y += probe)
      for (let z = -0.3; z <= 0.3; z += probe)
        if (f([x, y, z]) < 0.02)
          [x, y, z].forEach((v, i) => {
            lo[i] = Math.min(lo[i], v);
            hi[i] = Math.max(hi[i], v);
          });
  const o = lo.map((v) => v - 0.022);
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i] + 0.044) / cell) + 1);
  const at = (i, j, k) => i + n[0] * (j + n[1] * k);
  const v = new Float32Array(n[0] * n[1] * n[2]);
  // Far from the surface whole blocks are skipped: the field says how far away it is.
  const block = 4;
  for (let k0 = 0; k0 < n[2]; k0 += block)
    for (let j0 = 0; j0 < n[1]; j0 += block)
      for (let i0 = 0; i0 < n[0]; i0 += block) {
        const mid = [i0, j0, k0].map((q, a) => o[a] + (q + (block - 1) / 2) * cell);
        const d = f(mid);
        const far = Math.abs(d) > cell * block * 1.6 + 0.012;
        for (let k = k0; k < Math.min(n[2], k0 + block); k++)
          for (let j = j0; j < Math.min(n[1], j0 + block); j++)
            for (let i = i0; i < Math.min(n[0], i0 + block); i++)
              v[at(i, j, k)] = far ? d : f([o[0] + i * cell, o[1] + j * cell, o[2] + k * cell]);
      }
  const id = new Int32Array(v.length).fill(-1);
  const pos = [];
  const corner = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => [q & 1, (q >> 1) & 1, q >> 2]);
  const edges = [];
  for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) edges.push([a, a | b]);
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
        for (let step = 0; step < 2; step++)
          p = plus(p, gradient(f, p), -clamp(f(p), -cell * 0.5, cell * 0.5));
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
  return { f, pos, index };
}
/** Joins neighbouring points where that changes the shape and the colours least. */
function simplify(m, keep) {
  const nv = m.pos.length;
  const Q = new Float64Array(nv * 10);
  let tris = [];
  for (let t = 0; t < m.index.length; t += 3)
    tris.push([m.index[t], m.index[t + 1], m.index[t + 2]]);
  const normalOf = ([a, b, c]) => {
    const u = sub(m.pos[b], m.pos[a]),
      w = sub(m.pos[c], m.pos[a]);
    return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  };
  for (const t of tris) {
    const g = normalOf(t);
    if (len(g) < 1e-14) continue;
    const [a, b, c] = unit(g);
    const d = -dot([a, b, c], m.pos[t[0]]);
    const q = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
    for (const v of t) for (let i = 0; i < 10; i++) Q[v * 10 + i] += q[i];
  }
  const error = (a, b, [x, y, z]) => {
    const q = (i) => Q[a * 10 + i] + Q[b * 10 + i];
    return (
      q(0) * x * x +
      2 * q(1) * x * y +
      2 * q(2) * x * z +
      2 * q(3) * x +
      q(4) * y * y +
      2 * q(5) * y * z +
      2 * q(6) * y +
      q(7) * z * z +
      2 * q(8) * z +
      q(9)
    );
  };
  // Where two colours meet every point stays, so the line between them is fine.
  const edge = new Uint8Array(nv);
  for (const t of tris)
    for (let e = 0; e < 3; e++)
      if (len(sub(m.col[t[e]], m.col[t[(e + 1) % 3]])) > 0.3) edge[t[e]] = edge[t[(e + 1) % 3]] = 1;
  const target = Math.round(tris.length * keep);
  for (let pass = 0; pass < 40 && tris.length > target; pass++) {
    const near = Array.from({ length: nv }, () => []);
    tris.forEach((t, i) => t.forEach((v) => near[v].push(i)));
    const seen = new Set(),
      list = [];
    for (const t of tris)
      for (let e = 0; e < 3; e++) {
        const a = Math.min(t[e], t[(e + 1) % 3]),
          b = Math.max(t[e], t[(e + 1) % 3]);
        const key = a * nv + b;
        if (seen.has(key)) continue;
        seen.add(key);
        if (edge[a] && edge[b]) continue;
        const ea = edge[b] ? Infinity : error(a, b, m.pos[a]),
          eb = edge[a] ? Infinity : error(a, b, m.pos[b]);
        const l = len(sub(m.pos[a], m.pos[b])),
          colour = len(sub(m.col[a], m.col[b]));
        const cost = Math.min(ea, eb) + 4e-7 * colour + 2e-3 * l * l * l;
        list.push(ea < eb ? [cost, b, a] : [cost, a, b]);
      }
    list.sort((a, b) => a[0] - b[0]);
    const touched = new Uint8Array(nv);
    let left = tris.length - target;
    const goes = Int32Array.from({ length: nv }, (_, i) => i);
    for (const [, from, to] of list) {
      if (left <= 0) break;
      if (touched[from] || touched[to]) continue;
      const around = new Set();
      for (const i of near[to]) tris[i].forEach((v) => around.add(v));
      const met = new Set();
      for (const i of near[from])
        for (const v of tris[i]) if (v !== from && v !== to && around.has(v)) met.add(v);
      if (met.size !== 2) continue;
      let ok = true;
      for (const i of near[from]) {
        const t = tris[i];
        if (t.includes(to)) continue;
        const before = normalOf(t),
          after = normalOf(t.map((v) => (v === from ? to : v)));
        if (dot(before, after) < 0.35 * len(before) * len(after)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      goes[from] = to;
      for (let i = 0; i < 10; i++) Q[to * 10 + i] += Q[from * 10 + i];
      for (const i of [...near[from], ...near[to]]) for (const v of tris[i]) touched[v] = 1;
      left -= 2;
    }
    const before = tris.length;
    tris = tris
      .map((t) => t.map((v) => goes[v]))
      .filter(([a, b, c]) => a !== b && b !== c && a !== c);
    if (tris.length === before) break;
  }
  return tris.flat();
}

// ---------------------------------------------------------------- soft shading in the corners
/** Everything that throws soft shade on the rest (one hair style stands for all). */
const shaders = [
  'head',
  'phones',
  'jumper',
  'trim',
  'joggers',
  'hand_r',
  'hand_l',
  'shoe_r',
  'shoe_l',
  'sole_r',
  'sole_l',
].map((n) => parts[n].shapes);
shaders.push([cap(-0.1), ...fringe]);
/** Each with the box around it: a part far away throws no shade and is not asked. */
const shades = shaders.map((shapes) => {
  const field = fieldOf(shapes);
  const lo = [9, 9, 9],
    hi = [-9, -9, -9];
  for (let x = -0.4; x <= 0.4; x += 0.02)
    for (let y = 0; y <= 1.3; y += 0.02)
      for (let z = -0.24; z <= 0.24; z += 0.02)
        if (field([x, y, z]) < 0.012)
          [x, y, z].forEach((v, i) => {
            lo[i] = Math.min(lo[i], v - 0.03);
            hi[i] = Math.max(hi[i], v + 0.03);
          });
  return { field, near: (p, h) => [0, 1, 2].every((i) => p[i] > lo[i] - h && p[i] < hi[i] + h) };
});
/** How open a point is to the light, 0 to 1. */
function openness(p, n, own, wide = 1) {
  let shut = 0;
  let weight = 1;
  const close = shades.filter((s) => s.near(p, 0.08 * wide));
  for (const h of [0.008, 0.02, 0.042, 0.075]) {
    const q = plus(p, n, h * wide);
    let d = own(q);
    for (const s of close) {
      const v = s.field(q);
      if (v < d) d = v;
    }
    shut += weight * clamp((h * wide - d) / (h * wide));
    weight *= 0.72;
  }
  return clamp(1 - 0.42 * shut);
}
/** Shade is never grey: skin goes warm, cloth goes a little cool. */
const shadeTint = {
  skin: [0.8, 0.55, 0.5],
  hair: [0.36, 0.33, 0.36],
  jumper: [0.52, 0.46, 0.56],
  trim: [0.52, 0.46, 0.56],
  joggers: [0.46, 0.45, 0.56],
  shoes: [0.52, 0.5, 0.62],
  phones: [0.5, 0.48, 0.58],
};

// ---------------------------------------------------------------- write
const entries = [],
  blobs = [];
let triangles = 0;
const pad = (n) => (n + 3) & ~3;
/** The head and all on it are sculpted a little small; this makes them their real size. */
const headGrows = 1.2;
const ofHead = /^(head|phones|hair_|brows|eye_|mouth)/;
function grown(name, p) {
  if (!ofHead.test(name)) return p;
  const pivot = [0, 0.845, 0];
  const k = mix(1, headGrows, smooth((p[1] - 0.84) / 0.05));
  // The neck stays as it is.
  return plus(pivot, sub(p, pivot), name === 'head' ? k : headGrows);
}
function write(part, mat, m) {
  const idx = [];
  for (let t = 0; t < m.index.length; t += 3) {
    const tri = [m.index[t], m.index[t + 1], m.index[t + 2]];
    const [a, b, c] = tri.map((q) => m.pos[q]);
    const u = sub(a, b),
      w = sub(c, b);
    const g = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (len(g) < 1e-12) continue;
    const faces = dot(g, m.nor[tri[0]]) + dot(g, m.nor[tri[1]]) + dot(g, m.nor[tri[2]]);
    idx.push(...(faces < 0 ? [tri[0], tri[2], tri[1]] : tri));
  }
  const nv = m.pos.length;
  if (nv > 65535) throw new Error(part + ' has too many points');
  const pos = Buffer.alloc(nv * 8),
    nor = Buffer.alloc(nv * 4),
    col = Buffer.alloc(nv * 4),
    bones = Buffer.alloc(nv * 4),
    share = Buffer.alloc(nv * 4),
    uv = m.uv ? Buffer.alloc(nv * 8) : Buffer.alloc(0),
    ind = Buffer.alloc(pad(idx.length * 2));
  for (let i = 0; i < nv; i++) {
    const place = grown(part, m.pos[i]);
    for (let q = 0; q < 3; q++) {
      pos.writeInt16LE(Math.round(place[q] * SCALE), i * 8 + q * 2);
      nor.writeInt8(clamp(Math.round(m.nor[i][q] * 127), -127, 127), i * 4 + q);
      // Colours up to twice as bright as the material: 128 is 1.
      col.writeUInt8(clamp(Math.round(m.col[i][q] * 127.5), 0, 255), i * 4 + q);
    }
    const sum = new Map();
    for (const [n, w] of m.weights(m.pos[i])) if (w > 0.002) sum.set(n, (sum.get(n) ?? 0) + w);
    const top = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const all = top.reduce((a, [, w]) => a + w, 0);
    let rest = 255;
    top.forEach(([n, w], q) => {
      const v = q === top.length - 1 ? rest : Math.min(rest, Math.round((w / all) * 255));
      rest -= v;
      bones.writeUInt8(boneNames.indexOf(n), i * 4 + q);
      share.writeUInt8(v, i * 4 + q);
    });
    if (m.uv) {
      uv.writeFloatLE(m.uv[i][0], i * 8);
      uv.writeFloatLE(m.uv[i][1], i * 8 + 4);
    }
  }
  idx.forEach((q, i) => ind.writeUInt16LE(q, i * 2));
  entries.push({ part, mat, verts: nv, indices: idx.length, uv: !!m.uv });
  blobs.push(pos, nor, col, bones, share, uv, ind);
  triangles += idx.length / 3;
}
/** Points on the seam of a round picture need a second place in it. */
function splitSeam(m, turns) {
  const extra = new Map();
  for (let t = 0; t < m.index.length; t += 3) {
    const tri = [m.index[t], m.index[t + 1], m.index[t + 2]];
    const top = Math.max(...tri.map((v) => m.uv[v][0]));
    for (let e = 0; e < 3; e++) {
      const v = tri[e];
      const round = turns[v];
      if (!(top - m.uv[v][0] > round / 2)) continue;
      if (!extra.has(v)) {
        extra.set(v, m.pos.length);
        for (const key of ['pos', 'nor', 'col']) m[key].push(m[key][v]);
        m.uv.push([m.uv[v][0] + round, m.uv[v][1]]);
      }
      m.index[t + e] = extra.get(v);
    }
  }
}
const started = Date.now();
const only = process.argv[2]?.split(',');
for (const [name, part] of Object.entries(parts)) {
  if (only && !only.includes(name)) continue;
  const fine = surface(part.shapes, part.cell);
  const { f } = fine;
  const nor = fine.pos.map((p) => gradient(f, p));
  const flat = fine.pos.map((p, i) => {
    const c = nearest(part.shapes, p).c ?? part.c ?? white;
    const tone = typeof c === 'function' ? c(p) : c;
    return part.tone ? part.tone(p, nor[i], tone) : tone;
  });
  const index = simplify({ pos: fine.pos, col: flat, index: fine.index }, part.keep);
  const map = new Map();
  const m = { pos: [], nor: [], col: [], index: [], weights: part.weights };
  for (const v of index) {
    if (!map.has(v)) {
      map.set(v, m.pos.length);
      const open = openness(fine.pos[v], nor[v], f, part.mat === 'hair' ? 0.6 : 1);
      const tint = shadeTint[part.mat];
      m.pos.push(fine.pos[v]);
      m.nor.push(nor[v]);
      m.col.push(flat[v].map((q, i) => q * mix(tint[i], 1, open)));
    }
    m.index.push(map.get(v));
  }
  if (part.uv) {
    const uv = m.pos.map(part.uv);
    m.uv = uv.map(([u, w]) => [u, w]);
    splitSeam(
      m,
      uv.map((q) => q[2]),
    );
  }
  write(name, part.mat, m);
}

// ---------------------------------------------------------------- pictures: the face and the knit
function png(file, w, h, rgba) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  const chunk = (type, data) => {
    const b = Buffer.concat([Buffer.from(type), data]);
    let c = 0xffffffff;
    for (const v of b) c = crcTable[(c ^ v) & 255] ^ (c >>> 8);
    const head = Buffer.alloc(4),
      tail = Buffer.alloc(4);
    head.writeUInt32BE(data.length);
    tail.writeUInt32BE((c ^ 0xffffffff) >>> 0);
    return Buffer.concat([head, b, tail]);
  };
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) {
    // "Up" filter: smooth pictures pack smaller.
    raw[y * (w * 4 + 1)] = 2;
    for (let x = 0; x < w * 4; x++)
      raw[y * (w * 4 + 1) + 1 + x] =
        (rgba[y * w * 4 + x] - (y ? rgba[(y - 1) * w * 4 + x] : 0)) & 255;
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 6, 0, 0, 0], 8);
  writeFileSync(
    OUT + file,
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', head),
      chunk('IDAT', deflateSync(raw, { level: 9 })),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}
/** Paints layers of { d: distance in cell units, c: colour or (x, y) => colour } over each other. */
const CELL = 256;
const SHEET = 4;
const sheet = Buffer.alloc((CELL * SHEET) ** 2 * 4);
const lash = hex('#2a1512');
function paint(column, row, layers, base = lash) {
  const ss = 3,
    px = 2 / CELL;
  for (let y = 0; y < CELL; y++)
    for (let x = 0; x < CELL; x++) {
      const sum = [0, 0, 0, 0];
      for (let a = 0; a < ss * ss; a++) {
        // -1 to 1, y up.
        const u = ((x + ((a % ss) + 0.5) / ss) / CELL) * 2 - 1,
          v = 1 - ((y + (Math.floor(a / ss) + 0.5) / ss) / CELL) * 2;
        let c = base,
          alpha = 0;
        for (const l of layers) {
          const soft = l.soft ?? px;
          let w = clamp(0.5 - l.d(u, v) / soft) * (l.a ?? 1);
          if (l.inside) w *= clamp(0.5 - l.inside(u, v) / px);
          if (w <= 0) continue;
          const colour = typeof l.c === 'function' ? l.c(u, v) : l.c;
          const next = l.inside && l.keep ? alpha : w + alpha * (1 - w);
          c = next > 0 ? mix3(c, colour, alpha === 0 ? 1 : w) : c;
          alpha = next;
        }
        for (let i = 0; i < 3; i++) sum[i] += c[i] * alpha;
        sum[3] += alpha;
      }
      const o = ((row * CELL + y) * CELL * SHEET + column * CELL + x) * 4;
      const all = sum[3];
      for (let i = 0; i < 3; i++)
        sheet[o + i] = Math.round(255 * clamp(all > 0 ? sum[i] / all : base[i]));
      sheet[o + 3] = Math.round((255 * all) / (ss * ss));
    }
}
const oval = (cx, cy, rx, ry) => (x, y) => {
  const a = (x - cx) / rx,
    b = (y - cy) / ry;
  const k0 = Math.hypot(a, b),
    k1 = Math.hypot(a / rx, b / ry);
  return k1 < 1e-9 ? -Math.min(rx, ry) : (k0 * (k0 - 1)) / k1;
};
/** A stroke along points, its width going from r1 to r2. */
const stroke =
  (pts, r1, r2 = r1) =>
  (x, y) => {
    let d = Infinity;
    const m = pts.length - 1;
    for (let i = 0; i < m; i++) {
      const [ax, ay] = pts[i],
        [bx, by] = pts[i + 1];
      const t = clamp(
        ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2),
      );
      d = Math.min(
        d,
        Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t) - mix(r1, r2, (i + t) / m),
      );
    }
    return d;
  };
const arc = (cx, cy, rx, ry, from, to, n = 18) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = mix(from, to, i / n);
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
const P = Math.PI;
/** The right eye (x to its outer side), open by `open`. The left one is its mirror picture. */
function eye(column, row, open) {
  const ry = 0.76 * open;
  const cy = -0.02 - 0.16 * (1 - open);
  const ball = oval(0, cy, 0.67, ry);
  const iris = oval(-0.04, -0.03, 0.51, 0.77);
  paint(column, row, [
    // A soft warm edge below, so the eye sits in the face.
    { d: oval(0, cy - 0.02, 0.7, ry + 0.045), c: hex('#7a3a30'), a: 0.7, soft: 0.06 },
    { d: ball, c: (x, y) => mix3(hex('#fffdfb'), hex('#c9c3d6'), smooth((y - cy) / (ry * 1.05))) },
    {
      d: iris,
      inside: ball,
      keep: true,
      c: (x, y) => mix3(hex('#a8602c'), hex('#2b1310'), smooth((y + 0.6) / 0.72)),
    },
    {
      d: (x, y) => Math.abs(iris(x, y) + 0.02) - 0.035,
      inside: ball,
      keep: true,
      c: hex('#1f0d0c'),
      a: 0.85,
      soft: 0.03,
    },
    { d: oval(-0.04, 0.02, 0.28, 0.44), inside: ball, keep: true, c: hex('#120708'), soft: 0.03 },
    // The lid's shade on the eye.
    {
      d: (x, y) => cy + ry * 0.62 - y + 0.25 * x * x,
      inside: ball,
      keep: true,
      c: hex('#1c0c12'),
      a: 0.4,
      soft: 0.34,
    },
    { d: oval(-0.2, 0.26, 0.15, 0.18), inside: ball, keep: true, c: white },
    { d: oval(0.14, -0.34, 0.075, 0.09), inside: ball, keep: true, c: white, a: 0.85 },
    { d: stroke(arc(0, cy, 0.67, ry + 0.02, P * 0.97, P * 0.03), 0.035, 0.092), c: lash },
    {
      d: stroke(
        [
          [0.62, cy + ry * 0.15],
          [0.76, cy + ry * 0.32],
          [0.93, cy + ry * 0.62],
        ],
        0.085,
        0.014,
      ),
      c: lash,
    },
    {
      d: stroke(
        [
          [0.52, cy + ry * 0.62],
          [0.64, cy + ry * 0.82],
          [0.75, cy + ry * 1.08],
        ],
        0.07,
        0.014,
      ),
      c: lash,
    },
  ]);
}
eye(0, 0, 1);
eye(1, 0, 0.5);
// Shut and happy: an arch.
paint(2, 0, [
  { d: stroke(arc(0, -0.42, 0.62, 0.56, P * 0.95, P * 0.05), 0.06, 0.088), c: lash },
  {
    d: stroke(
      [
        [0.59, -0.33],
        [0.72, -0.26],
        [0.86, -0.1],
      ],
      0.08,
      0.014,
    ),
    c: lash,
  },
]);
// Shut for a blink: a curve downwards.
paint(3, 0, [
  { d: stroke(arc(0, -0.02, 0.62, 0.3, P * 1.05, P * 1.95), 0.055, 0.085), c: lash },
  {
    d: stroke(
      [
        [0.58, -0.13],
        [0.72, -0.16],
        [0.88, -0.08],
      ],
      0.08,
      0.014,
    ),
    c: lash,
  },
]);
// ---- Mouths, twice as wide as high on the face.
const lip = hex('#7a2f2a');
const gum = hex('#5a1420');
const openMouth = (w, h, top) => {
  // Flat above, round below.
  const bowl = oval(0, top, w, h),
    lid = (x, y) => y - top + 0.1 * (1 - (x / w) ** 2);
  return (x, y) => Math.max(bowl(x, y), lid(x, y));
};
paint(0, 1, [
  { d: stroke(arc(0, 0.62, 0.62, 0.86, P * 1.17, P * 1.83), 0.062, 0.062), c: lip },
  { d: stroke(arc(0, 0.62, 0.62, 0.86, P * 1.13, P * 1.2), 0.03, 0.075), c: lip },
  { d: stroke(arc(0, 0.62, 0.62, 0.86, P * 1.8, P * 1.87), 0.075, 0.03), c: lip },
]);
const grin = (column, w, h, top) => {
  const m = openMouth(w, h, top);
  paint(
    column,
    1,
    [
      { d: (x, y) => m(x, y) - 0.05, c: lip },
      { d: m, c: gum },
      {
        d: oval(0, top - h * 0.98, w * 0.62, h * 0.52),
        inside: m,
        keep: true,
        c: (x, y) => mix3(hex('#e8707a'), hex('#c74b5c'), smooth((y - top + h) / (h * 0.5))),
      },
      { d: oval(0, top + 0.05, w * 0.86, h * 0.36), inside: m, keep: true, c: hex('#fffaf4') },
    ],
    lip,
  );
};
grin(1, 0.62, 0.95, 0.42);
grin(2, 0.46, 0.62, 0.3);
paint(3, 1, [
  { d: oval(0, -0.02, 0.3, 0.42), c: lip },
  { d: oval(0, -0.02, 0.24, 0.35), c: gum },
  {
    d: oval(0, -0.3, 0.2, 0.18),
    inside: oval(0, -0.02, 0.24, 0.35),
    keep: true,
    c: hex('#d95f6c'),
  },
]);
// ---- The badge on the chest: a play sign with a smile.
paint(
  0,
  2,
  [
    { d: oval(0, 0, 0.86, 0.86), c: white },
    {
      d: (x, y) => {
        const q = [
          [-0.32, 0.5],
          [0.56, 0],
          [-0.32, -0.5],
        ];
        let d = -Infinity;
        for (let i = 0; i < 3; i++) {
          const [ax, ay] = q[i],
            [bx, by] = q[(i + 1) % 3];
          const l = Math.hypot(bx - ax, by - ay);
          d = Math.max(d, ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / l);
        }
        return d;
      },
      c: hex('#ff5d5d'),
    },
  ],
  white,
);

/** A picture lying on the surface: middle, half width, half height, how far its middle bulges. */
function decal(name, f, { x, y, w, h, from, bulge = 0, bone, n = 12, turn = 0 }) {
  const m = { pos: [], nor: [], col: [], uv: [], index: [], weights: () => [[bone, 1]] };
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1,
        v = (j / n) * 2 - 1;
      const px = x + w * (u * Math.cos(turn) - v * Math.sin(turn)),
        py = y + h * v + w * u * Math.sin(turn);
      let z = from;
      for (let step = 0; step < 90; step++) z -= f([px, py, z]) * 0.8;
      const p = [px, py, z];
      const g = gradient(f, p, 0.004);
      m.pos.push(plus(p, g, 0.0016 + bulge * Math.max(0, 1 - u * u - v * v)));
      m.nor.push(unit(plus(g, [u, v, 0], bulge * 30)));
      m.col.push(white);
      m.uv.push([i / n, j / n]);
      if (i < n && j < n) {
        const a = j * (n + 1) + i;
        m.index.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
      }
    }
  write(name, 'face', m);
}
if (!only || only.includes('face')) {
  const bare = (p) => {
    // Without the nose, so the pictures lie smoothly.
    let d = Infinity;
    for (const s of headShapes.slice(0, 4)) d = d === Infinity ? s.d(p) : smin(d, s.d(p), s.k);
    return d;
  };
  decal('eye_r', bare, {
    x: 0.063,
    y: hy - 0.012,
    w: 0.049,
    h: 0.052,
    from: 0.3,
    bulge: 0.0035,
    bone: 'head',
  });
  decal('eye_l', bare, {
    x: -0.063,
    y: hy - 0.012,
    w: -0.049,
    h: 0.052,
    from: 0.3,
    bulge: 0.0035,
    bone: 'head',
  });
  decal('mouth', bare, { x: 0, y: hy - 0.073, w: 0.036, h: 0.027, from: 0.3, bone: 'head' });
  decal('badge', fieldOf(parts.jumper.shapes), {
    x: -0.05,
    y: 0.695,
    w: -0.024,
    h: 0.024,
    from: 0.3,
    bone: 'chest',
    n: 6,
  });
}
png('face.png', CELL * SHEET, CELL * SHEET, sheet);
// ---- Knit: rows of small V stitches, light and dark only; the jumper's colour comes on top.
{
  const n = 64,
    out = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n,
        v = (y + 0.5) / n;
      // Two legs of a V per tile across; one stitch per tile up.
      const leg = u < 0.5 ? u * 2 : (1 - u) * 2;
      const along = (v + leg * 0.55) % 1;
      const round = Math.sin(P * leg) ** 0.6 * (0.55 + 0.45 * Math.sin(P * along) ** 0.7);
      const c = Math.round(255 * mix(0.7, 1, round));
      out.set([c, c, c, 255], (y * n + x) * 4);
    }
  png('knit.png', n, n, out);
}
if (!only) {
  let header = Buffer.from(
    JSON.stringify({
      version: 1,
      scale: SCALE,
      bones: boneNames.map((n) => ({
        name: n,
        parent: BONES[n][0],
        at: grown(n === 'head' ? '' : n, BONES[n][1]),
      })),
      entries,
    }),
  );
  header = Buffer.concat([header, Buffer.alloc((4 - (header.length % 4)) % 4, 0x20)]);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(header.length);
  const file = Buffer.concat([size, header, ...blobs]);
  writeFileSync(OUT + 'twin.bin', file);
  console.log('twin.bin', file.length, 'bytes');
}
console.log(triangles, 'triangles in', ((Date.now() - started) / 1000).toFixed(1), 's');
for (const e of entries) console.log(' ', e.part, e.mat, e.verts, e.indices / 3);
