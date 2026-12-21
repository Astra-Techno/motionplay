import type { Stage } from '@mp/game-kit';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/instancedMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';

type Point = [number, number, number];
const tau = Math.PI * 2;
const sides = [-1, 1];
const brass = 0xe68c25,
  gilt = 0xffcb59,
  cream = 0xffedaa,
  jade = 0x127473,
  patina = 0x10393b,
  shadow = 0x192532,
  red = 0xbc3427;
const sin = Math.sin,
  cos = Math.cos;

// A repeating mineral texture. Frequencies are integral multiples of the tile size.
function limestone(stage: Stage) {
  const n = 256;
  const pixels = new Uint8Array(n * n * 4);
  let seed = 68527;
  const field = Float32Array.from(
    { length: n * n },
    () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  );
  function noise(x: number, y: number, size: number) {
    const X = Math.floor(x),
      Y = Math.floor(y);
    const at = (i: number, j: number) => field[(i & (size - 1)) + (j & (size - 1)) * n]!;
    const u = x - X,
      v = y - Y;
    return (
      (at(X, Y) * (1 - u) + at(X + 1, Y) * u) * (1 - v) +
      (at(X, Y + 1) * (1 - u) + at(X + 1, Y + 1) * u) * v
    );
  }
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) / n,
      y = Math.floor(i / n) / n;
    const warp = noise(x * 8, y * 8, 8);
    const strata = noise(x * 8, y * 32 + warp * 2, 8);
    const pore = field[i]!;
    const value =
      179 +
      22 * noise(x * 4, y * 4, 4) +
      25 * strata +
      19 * noise(x * 32, y * 32, 32) +
      17 * pore -
      (pore < 0.021 ? 41 : 0);
    pixels.set([value, value, value, 255], 4 * i);
  }
  const tex = RawTexture.CreateRGBATexture(
    pixels,
    n,
    n,
    stage.scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 4;
  return tex;
}

// Hard edges and vertex ambient occlusion are authored per face.
// Each batch becomes one mesh shared by all instances of that object.
class Batch {
  constructor(private distant = false) {}
  private readonly p: number[] = [];
  private readonly uv: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  face(points: Point[], color: number, light = 1, reverse = false) {
    const first = this.p.length / 3;
    for (const [x, y, z] of points) {
      this.p.push(x, y, z);
      this.uv.push((x + 0.53 * y) / 3, (z + 0.76 * y) / 3);
      this.colors.push(
        (((color >> 16) & 255) * light) / 255,
        (((color >> 8) & 255) * light) / 255,
        ((color & 255) * light) / 255,
        1,
      );
    }
    for (let i = 1; i < points.length - 1; i++) {
      if (reverse) this.indices.push(first, first + i + 1, first + i);
      else this.indices.push(first, first + i, first + i + 1);
    }
  }

  // A cut-corner ashlar with a light-catching chamfer at the top.
  block(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    color: number,
    bevel = 0,
  ) {
    const b = this.distant ? 0 : Math.min(bevel, width * 0.23, depth * 0.23, height * 0.42);
    const profile = (inset: number, h: number): Point[] => {
      const w = width / 2 - inset,
        d = depth / 2 - inset,
        c = b * 0.85;
      const ring =
        b > 0
          ? [
              [-w + c, -d],
              [w - c, -d],
              [w, -d + c],
              [w, d - c],
              [w - c, d],
              [-w + c, d],
              [-w, d - c],
              [-w, -d + c],
            ]
          : [
              [-w, -d],
              [w, -d],
              [w, d],
              [-w, d],
            ];
      return ring.map(([X, Z]) => [x + X!, h, z + Z!]);
    };
    const base = profile(0, y - height / 2),
      shoulder = profile(0, y + height / 2 - b),
      top = b ? profile(b, y + height / 2) : shoulder;
    for (let i = 0; i < base.length; i++) {
      const j = (i + 1) % base.length;
      this.face([base[i]!, base[j]!, shoulder[j]!, shoulder[i]!], color, 0.93);
      if (b) this.face([shoulder[i]!, shoulder[j]!, top[j]!, top[i]!], color, 1.09);
    }
    this.face(top, color);
    this.face(base, color, 0.66, true);
  }

  // A raised seal, optionally embossed on both faces for the spinning tokens.
  seal(x: number, y: number, z: number, r: number, depth: number, color: number, count = 12) {
    const circle = (Z: number): Point[] =>
      Array.from({ length: count }, (_, i) => [
        x + cos((tau * i) / count) * r,
        y + sin((tau * i) / count) * r,
        Z,
      ]);
    const front = circle(z - depth / 2),
      back = circle(z + depth / 2);
    this.face(front, color);
    this.face(back, color, 1, true);
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      this.face([front[i]!, back[i]!, back[j]!, front[j]!], color, 0.8);
    }
  }

  diamond(x: number, y: number, z: number, w: number, h: number, c: number) {
    this.face(
      [
        [x - w, y, z],
        [x, y - h, z],
        [x + w, y, z],
        [x, y + h, z],
      ],
      c,
    );
  }

  build(stage: Stage, name: string, material: StandardMaterial) {
    const mesh = new Mesh(name, stage.scene);
    const v = new VertexData();
    v.positions = this.p;
    v.indices = this.indices;
    if (name === 'causeway') {
      // Soil, moss and ambient occlusion darken the stones nearest the coping.
      for (let i = 0; i < this.p.length / 3; i++) {
        const edge = Math.max(0, Math.abs(this.p[i * 3]!) - 2.47);
        if (!edge || this.p[i * 3 + 1]! > 0.04) continue;
        const amount = Math.min(1, edge) * (0.78 + 0.2 * Math.cos((this.p[i * 3 + 2]! * tau) / 3));
        this.colors[i * 4]! *= 1 - 0.56 * amount;
        this.colors[i * 4 + 1]! *= 1 - 0.36 * amount;
        this.colors[i * 4 + 2]! *= 1 - 0.34 * amount;
      }
    }
    v.colors = this.colors;
    v.uvs = this.uv;
    const normals: number[] = [];
    VertexData.ComputeNormals(this.p, this.indices, normals);
    v.normals = normals;
    v.applyToMesh(mesh);
    mesh.material = material;
    mesh.isVisible = false;
    mesh.receiveShadows = !material.disableLighting;
    return mesh;
  }
}

// Raised road edge with a spray of fan leaves curling out over the ravine.
function bromeliad(a: Batch, x: number, y: number, z: number, r: number) {
  for (let i = 0; i < 11; i++) {
    const angle = i * 2.4,
      dx = cos(angle) * r,
      dz = sin(angle) * r;
    const h = r * (0.5 + (i % 4) * 0.28);
    const foot: Point = [x, y, z],
      tip: Point = [x + dx, y + h * 0.8, z + dz];
    const fold: Point = [x + dx * 0.45, y + h * 0.62, z + dz * 0.45];
    for (const s of sides) {
      const side: Point = [
        x + dx * 0.48 + s * dz * 0.153,
        y + h * 0.44,
        z + dz * 0.48 - s * dx * 0.153,
      ];
      const points = [foot, side, tip, fold];
      const c = i % 4 === 0 ? 0xff7022 : i % 3 === 0 ? 0xb6d343 : 0x4a9841;
      a.face(points, c, s < 0 ? 0.8 : 1.11);
      a.face(points, c, 1.13, true);
    }
  }
}

function paving(distant = false) {
  const a = new Batch(distant);
  // Continuous dark mortar backing. Each span ends exactly at z = ±3.
  a.block(0, -0.52, 0, 7.2, 0.94, 6, 0x71523b);
  // Recessed piers anchor the roadway to the gorge below each span.
  a.block(0, -1.12, 0, 6.95, 0.38, 5.88, 0x846348);
  for (const side of sides) {
    a.block(side * 2.48, -1.68, 0, 1.72, 0.95, 3.71, 0x624c3f);
    a.block(side * 2.48, -2.26, 0, 1.84, 0.27, 2.73, patina);
    a.block(side * 2.48, -12.2, 0, 1.48, 20, 2.21, 0x665445);
  }
  const stone = [0xf2ca90, 0xe6bf8d, 0xdaaf79, 0xf4d09d, 0xe7c18a, 0xeabe85, 0xe7bc84];
  for (let row = 0; row < 5; row++) {
    const z = -2.4 + row * 1.2;
    for (let lane = -1; lane <= 1; lane++) {
      const x = 2.25 * lane;
      const c = stone[(row * 5 + lane + 1) % stone.length]!;
      const split = (row + lane + 1) % 3 === 0;
      if (split) {
        a.block(x - 0.42, -0.09, z, 1.29, 0.18, 1.19, c, 0.021);
        a.block(x + 0.65, -0.09, z, 0.828, 0.18, 1.19, stone[(row + 2) % stone.length]!, 0.026);
      } else a.block(x, -0.09, z, 2.13, 0.18, 1.19, c, 0.024);
    }
  }
  for (const s of sides) {
    // Inlaid brass guide lines and a key-stone joint between slabs.
    a.block(s * 1.125, -0.028, 0, 0.116, 0.052, 6, patina);
    a.block(s * 1.125, -0.019, 0, 0.039, 0.038, 6, gilt);
    a.block(s * 3.275, -0.014, 0, 0.08, 0.042, 6, patina);
    a.block(s * 3.275, 0.01, 0, 0.022, 0.009, 6, brass);
    for (const z of [-1.8, 1.8]) {
      const x = s * 1.125;
      a.face(
        [
          [x - 0.087, 0.006, z],
          [x, 0.006, z - 0.14],
          [x + 0.087, 0.006, z],
          [x, 0.006, z + 0.14],
        ],
        brass,
      );
    }
    for (let i = 0; i < 4; i++) {
      const z = -2.25 + 1.5 * i;
      a.block(3.49 * s, 0.01, z, 0.22, 0.39, 1.494, i % 2 ? 0x96714c : 0xac8657, 0.023);
    }
    const corner = s * 1.5;
    a.block(3.49 * s, 0.28, corner, 0.22, 0.28, 0.69, jade, 0.03);
    a.block(3.49 * s, 0.43, corner, 0.22, 0.064, 0.73, brass, 0.012);
    a.block(3.49 * s, 0.487, corner, 0.22, 0.067, 0.63, 0xf3c888, 0.014);
    bromeliad(a, s * 3.57, 0.12, -corner, 0.47);
    if (distant) continue;
    bromeliad(a, s * 3.56, 0.04, -corner + 0.59, 0.35);
    bromeliad(a, s * 3.58, 0.05, corner + 0.54, 0.27);
  }
  return a;
}

// Double chevrons share the same visual vocabulary, with direction as well as colour.
function arrows(a: Batch, x: number, y: number, z: number, up: boolean, r: number) {
  const dy = up ? 1 : -1;
  for (const s of sides) {
    for (const row of [-0.2, 0.16]) {
      const corner = y + (row + 0.15) * dy * r;
      const end = corner - 0.27 * dy * r;
      const X = x + s * 0.45 * r;
      a.face(
        [
          [x, corner, z],
          [X, end, z],
          [X, end + 0.2 * r * dy, z],
          [x, corner + 0.2 * r * dy, z],
        ],
        up ? 0xffed7a : 0xaaffff,
        1.35,
        s * dy < 0,
      );
    }
  }
}

function guardian(a: Batch, light: Batch) {
  // Tall, immovable basalt mask. Its forehead, nose and fangs have real depth.
  a.block(0, 1.62, 0.12, 1.79, 3.1, 1.34, 0x493839, 0.087);
  a.block(0, 0.13, 0, 2.04, 0.26, 1.6, patina, 0.049);
  a.block(0, 0.32, 0, 1.95, 0.12, 1.54, brass, 0.028);
  a.block(0, 0.51, 0, 1.86, 0.31, 1.46, red, 0.05);
  a.block(0, 1.09, -0.57, 1.45, 0.94, 0.17, shadow, 0.02);
  a.block(0, 1.68, -0.45, 1.55, 0.25, 0.59, red, 0.045);
  a.block(0, 2.03, -0.45, 1.74, 0.56, 0.29, shadow, 0.035);
  a.block(0, 2.39, -0.41, 1.92, 0.32, 0.6, red, 0.06);
  a.block(0, 2.72, 0.01, 1.9, 0.46, 1.44, 0x752f25, 0.037);
  a.block(0, 2.99, 0, 2.04, 0.15, 1.6, gilt, 0.035);
  a.block(0, 3.22, 0, 0.6, 0.36, 1.53, 0x9e3327, 0.064);
  for (const s of sides) {
    a.block(0.655 * s, 3.16, 0, 0.65, 0.26, 1.48, 0x9e3327, 0.05);
    a.block(0.655 * s, 3.297, 0, 0.578, 0.038, 1.37, brass, 0.007);
    a.block(0.833 * s, 1.03, -0.42, 0.3, 1.31, 0.61, 0x893524, 0.036);
    a.block(0.84 * s, 1.84, -0.35, 0.27, 0.9, 0.75, brass, 0.047);
    a.seal(0.809 * s, 1.1, -0.73, 0.172, 0.116, gilt);
    a.seal(0.809 * s, 1.1, -0.793, 0.09, 0.012, patina);
    a.seal(0.41 * s, 2.007, -0.63, 0.185, 0.126, brass);
    light.seal(0.41 * s, 2.007, -0.707, 0.113, 0.032, 0xff491a);
    light.seal(0.41 * s, 2.007, -0.733, 0.054, 0.02, 0xffeb81, 8);
    // Engraved ridges point towards the eye sockets.
    a.face(
      [
        [0.15 * s, 2.08, -0.753],
        [0.755 * s, 2.316, -0.754],
        [0.788 * s, 2.414, -0.721],
        [0.15 * s, 2.228, -0.781],
      ],
      gilt,
      1,
      s < 0,
    );
    for (const i of [0, 1, 2]) {
      const x = s * (0.102 + i * 0.191);
      a.block(x, 1.41, -0.67, 0.173, 0.25, 0.188, cream, 0.019);
      a.block(x, 0.708, -0.667, 0.156, 0.166, 0.161, cream, 0.02);
      a.block(s * (0.355 + i * 0.221), 2.733, -0.732, 0.112, 0.227, 0.068, brass, 0.014);
    }
    a.face(
      [
        [s * 0.395, 1.315, -0.749],
        [s * 0.56, 1.315, -0.749],
        [s * 0.464, 0.985, -0.719],
      ],
      cream,
      1.03,
      s > 0,
    );
  }
  a.block(0, 2.02, -0.64, 0.326, 0.684, 0.306, brass, 0.055);
  a.block(0, 1.792, -0.68, 0.42, 0.198, 0.236, gilt, 0.036);
  a.seal(0, 2.775, -0.737, 0.309, 0.113, gilt, 8);
  a.diamond(0, 2.775, -0.796, 0.223, 0.227, red);
  light.diamond(0, 2.775, -0.799, 0.13, 0.13, 0xff8f21);
}

function hurdle(a: Batch, light: Batch) {
  // Thick timber tied down with metal collars. Cross section in the YZ plane.
  const count = 12;
  function timber(x: number, w: number, r: number, c: number) {
    for (let i = 0; i < count; i++) {
      const ang = (i * tau) / count,
        ang2 = ((i + 1) * tau) / count;
      const at = (s: number, t: number): Point => [x + s * w * 0.5, 0.5 + r * cos(t), r * sin(t)];
      a.face([at(-1, ang), at(1, ang), at(1, ang2), at(-1, ang2)], c, i % 2 ? 0.84 : 1);
    }
  }
  timber(0, 7.19, 0.347, 0xa8451d);
  for (const s of sides) {
    for (const x of [0.67, 1.582, 2.918]) {
      timber(x * s, 0.22, 0.377, red);
      timber((x + 0.089) * s, 0.047, 0.394, gilt);
      timber((x - 0.089) * s, 0.047, 0.394, gilt);
    }
    a.block(3.283 * s, 0.5, 0, 0.54, 1, 0.795, 0x793821, 0.058);
    a.block(3.283 * s, 0.847, 0, 0.561, 0.128, 0.8, gilt, 0.024);
    a.block(3.283 * s, 0.14, 0, 0.561, 0.128, 0.8, brass, 0.024);
  }
  for (const x of [-2.25, 0, 2.25]) {
    a.block(x, 0.505, -0.13, 1.057, 0.972, 0.474, brass, 0.061);
    a.block(x, 0.505, -0.211, 0.975, 0.874, 0.343, patina, 0.048);
    arrows(light, x, 0.443, -0.393, true, 0.914);
  }
}

const crownY = 3.6;
function arch(posts: Batch, beam: Batch, light: Batch) {
  for (const s of sides) {
    const x = s * 3.476;
    posts.block(x, 1.8, 0, 0.24, 3.6, 0.987, 0x98724e, 0.035);
    for (const y of [0.18, 0.93, 2.4, 3.34]) {
      posts.block(x, y, 0, 0.246, 0.244, 1.142, jade, 0.024);
      posts.block(x, y + 0.118, 0, 0.246, 0.056, 1.142, gilt, 0.01);
    }
    bromeliad(posts, x, 3.46, 0, 0.35);
  }
  beam.block(0, 2.36 - crownY, 0, 6.93, 2.48, 0.89, patina, 0.1);
  beam.block(0, 1.245 - crownY, 0, 6.94, 0.33, 1.12, jade, 0.04);
  beam.block(0, 1.431 - crownY, 0, 6.94, 0.1, 1.05, gilt, 0.024);
  beam.block(0, 3.45 - crownY, 0, 6.94, 0.3, 1.15, 0xbf965d, 0.044);
  beam.block(0, 3.269 - crownY, 0, 6.94, 0.088, 1.08, brass, 0.015);
  for (const x of [-2.25, 0, 2.25]) {
    beam.seal(x, 2.36 - crownY, -0.463, 0.793, 0.09, brass, 12);
    beam.seal(x, 2.36 - crownY, -0.524, 0.711, 0.064, 0x08323b, 12);
    arrows(light, x, 2.46 - crownY, -0.567, false, 1.232);
    for (const s of sides) {
      beam.block(x + s * 0.906, 2.35 - crownY, -0.461, 0.204, 1.68, 0.151, jade, 0.033);
      for (const h of [1.78, 2.35, 2.92]) {
        beam.diamond(x + s * 0.906, h - crownY, -0.554, 0.085, 0.163, gilt);
      }
    }
  }
}

function sun(a: Batch) {
  a.seal(0, 0, 0, 0.32, 0.079, 0xfba329, 20);
  a.seal(0, 0, 0, 0.265, 0.101, 0xed8011, 16);
  a.seal(0, 0, 0, 0.141, 0.117, gilt, 12);
  for (const s of sides) {
    // The sloped milled rim produces a travelling specular highlight.
    const rim = (k: number, outer: boolean): Point => {
      const r = outer ? 0.32 : 0.263,
        phi = (tau * k) / 20;
      return [cos(phi) * r, sin(phi) * r, s * (outer ? 0.0395 : 0.062)];
    };
    for (let k = 0; k < 20; k++) {
      a.face(
        [rim(k, true), rim(k + 1, true), rim(k + 1, false), rim(k, false)],
        cream,
        1.11,
        s > 0,
      );
    }
    const z = s * 0.06;
    for (let k = 0; k < 8; k++) {
      const t = (tau * k) / 8;
      const at = (r: number, o: number): Point => [r * cos(t + o), r * sin(t + o), z];
      a.face([at(0.131, -0.275), at(0.245, 0), at(0.131, 0.275)], gilt, 1.3, s > 0);
    }
    a.face(
      [
        [-0.079, 0, z],
        [0, -0.096, z],
        [0.079, 0, z],
        [0, 0.096, z],
      ],
      0xffffc9,
      1.3,
      s > 0,
    );
  }
}

// Project soft grounding onto the moving deck, including on the low tier
// where shadow maps are off. The fringe tapers towards the parapets.
function shade(
  stage: Stage,
  ink: StandardMaterial,
  halfWidth: number,
  halfDepth: number,
  strength: number,
) {
  const mesh = new Mesh('ground shade', stage.scene);
  const data = new VertexData();
  const p: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  const xs = [-1, -0.79, 0, 0.79, 1],
    zs = [-1, -0.69, -0.36, 0, 0.36, 0.69, 1];
  for (const z of zs) {
    for (const x of xs) {
      const k = p.length / 3;
      p.push(x * halfWidth, 0.023, z * halfDepth);
      const alpha = (1 - x ** 8) * (1 - z * z) ** 1.4;
      colors.push(0.073, 0.056, 0.105, alpha * strength);
      if (x > -1 && z > -1) indices.push(k - 6, k - 5, k, k - 6, k, k - 1);
    }
  }
  data.indices = indices;
  data.positions = p;
  data.colors = colors;
  data.applyToMesh(mesh);
  mesh.material = ink;
  mesh.hasVertexAlpha = true;
  mesh.isVisible = false;
  return mesh;
}

/** Immutable geometry per prop. Factories allocate transforms and GPU instances for the course pool. */
export async function trackArt(stage: Stage) {
  const stone = new StandardMaterial('travertine', stage.scene);
  stone.diffuseTexture = limestone(stage);
  stone.specularColor.setAll(0.06);
  const metal = new StandardMaterial('gold', stage.scene);
  metal.specularColor.set(1, 0.83, 0.29);
  metal.specularPower = 23;
  metal.emissiveColor.set(0.52, 0.36, 0.026);
  const light = new StandardMaterial('sunfire', stage.scene);
  light.disableLighting = true;
  light.emissiveColor.setAll(1.28);
  const ink = new StandardMaterial('sun occlusion', stage.scene);
  ink.disableLighting = true;
  ink.emissiveColor.setAll(1);
  ink.alpha = 0.9;

  const mask = new Batch(),
    eyes = new Batch(),
    log = new Batch(),
    jump = new Batch();
  const supports = new Batch(),
    crossbar = new Batch(),
    duck = new Batch(),
    token = new Batch();
  guardian(mask, eyes);
  hurdle(log, jump);
  arch(supports, crossbar, duck);
  sun(token);

  const prop = (name: string, body: Batch, signs?: Batch, contact?: Mesh, material = stone) => {
    const base = body.build(stage, name, material);
    const emblem = signs?.build(stage, name + '-mark', light);
    return () => {
      const group = new TransformNode(name, stage.scene);
      base.createInstance(name).parent = group;
      if (emblem) emblem.createInstance(name + '-mark').parent = group;
      if (contact) contact.createInstance('ground shade').parent = group;
      return group;
    };
  };
  const posts = prop('posts', supports, undefined, shade(stage, ink, 3.38, 1.87, 0.41));
  const beam = prop('lintel', crossbar, duck);
  return {
    tile: prop('causeway', paving()),
    distantTile: prop('causeway', paving(true)),
    barrier: prop('mask', mask, eyes, shade(stage, ink, 1.4, 1.57, 0.83)),
    hurdle: prop('jump', log, jump, shade(stage, ink, 3.38, 0.996, 0.7)),
    overhang() {
      const group = posts();
      const header = beam();
      header.position.y = crownY;
      header.parent = group;
      return group;
    },
    coin: prop('sun', token, undefined, undefined, metal),
  };
}
