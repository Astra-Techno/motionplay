import type { Stage } from '@mp/game-kit';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { loadTexture } from './valley';
import woodUrl from './art/wood.webp';

type Tint = readonly [number, number, number];
type Axis = 'x' | 'y' | 'z';
/** One stretch of the road in metres. */
export const spanLength = 6;
/** Where the railing stands, and how high its rails and posts are. */
const edge = 3.62;
export const rails = [
  { y: 0.93, thick: 0.1 },
  { y: 0.52, thick: 0.065 },
] as const;
const posts = [-1.5, 1.5];
const postTop = 1.04;
/** The sun's direction, as in the valley's baked light. */
export const toSun = { x: 0.587, y: 0.643, z: 0.492 } as const;

/** Timber with its grain along the beam. The wood picture holds eight boards, 4 m long. */
class Timber {
  private readonly p: number[] = [];
  private readonly n: number[] = [];
  private readonly uv: number[] = [];
  private readonly uv2: number[] = [];
  private readonly c: number[] = [];
  private readonly i: number[] = [];
  private boards = 0;

  private face(
    corners: readonly (readonly [number, number, number])[],
    normal: readonly [number, number, number],
    uvs: readonly (readonly [number, number])[],
    tint: Tint,
    shade: readonly number[],
  ) {
    const first = this.p.length / 3;
    corners.forEach(([x, y, z], k) => {
      this.p.push(x, y, z);
      this.n.push(...normal);
      this.uv.push(...uvs[k]!);
      // The second set lies over the whole stretch: the railing's painted shade uses it.
      this.uv2.push(normal[1] > 0.5 && y < 0.1 ? x / 8 + 0.5 : 0.002, z / spanLength + 0.5);
      const s = shade[k]!;
      this.c.push(tint[0] * s, tint[1] * s, tint[2] * s, 1);
    });
    const [a, b, c] = corners as unknown as [number[], number[], number[]];
    const u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!],
      v = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    const front =
      (u[1]! * v[2]! - u[2]! * v[1]!) * normal[0] +
      (u[2]! * v[0]! - u[0]! * v[2]!) * normal[1] +
      (u[0]! * v[1]! - u[1]! * v[0]!) * normal[2];
    for (let k = 1; k < corners.length - 1; k++)
      if (front > 0) this.i.push(first, first + k + 1, first + k);
      else this.i.push(first, first + k, first + k + 1);
  }

  /** A sawn beam. `low` darkens its lower edge, `skip` leaves out sides nobody sees. */
  beam(
    [x, y, z]: readonly [number, number, number],
    [w, h, d]: readonly [number, number, number],
    along: Axis,
    tint: Tint,
    low = 1,
    skip = '',
  ) {
    const board = this.boards++ % 8;
    const slide = ((this.boards * 0.377) % 1) * 4;
    const at = { x, y, z },
      size = { x: w, y: h, z: d };
    const sides: [Axis, 1 | -1, string][] = [
      ['x', 1, 'r'],
      ['x', -1, 'l'],
      ['y', 1, 't'],
      ['y', -1, 'b'],
      ['z', 1, 'f'],
      ['z', -1, 'n'],
    ];
    for (const [axis, sign, code] of sides) {
      if (skip.includes(code)) continue;
      const [a, b] = (['x', 'y', 'z'] as Axis[]).filter((k) => k !== axis) as [Axis, Axis];
      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([s, t]) => {
        const q = { ...at };
        q[axis] += (sign * size[axis]) / 2;
        q[a] += (s! * size[a]) / 2;
        q[b] += (t! * size[b]) / 2;
        return q;
      });
      // Cut ends show the same grain, drawn together.
      const uvs = corners.map((q) => {
        const across = a === along ? b : a;
        const run = axis === along ? q[a] - at[a] : q[along];
        const over = (q[across] - at[across]) / size[across];
        return [(run + slide) / 4, (board + 0.5 + over * 0.86) / 8] as const;
      });
      const normal = [0, 0, 0] as [number, number, number];
      normal[axis === 'x' ? 0 : axis === 'y' ? 1 : 2] = sign;
      this.face(
        corners.map((q) => [q.x, q.y, q.z] as const),
        normal,
        uvs,
        tint,
        corners.map((q) => (q.y < y ? low : 1) * (code === 'b' ? 0.45 : 1)),
      );
    }
  }

  /** A floorboard's top, darker where the railing and its beam keep the light out. */
  floor(z: number, depth: number, tint: Tint, height: number, from: number, to: number) {
    const board = this.boards++ % 8;
    const slide = ((this.boards * 0.377) % 1) * 4;
    const cuts = [from, -3.0, 3.0, to];
    const dark = [0.5, 1, 1, 0.5];
    for (let k = 0; k < 3; k++) {
      const a = cuts[k]!,
        b = cuts[k + 1]!;
      this.face(
        [
          [a, height, z - depth / 2],
          [b, height, z - depth / 2],
          [b, height, z + depth / 2],
          [a, height, z + depth / 2],
        ],
        [0, 1, 0],
        [
          [(a + slide) / 4, (board + 0.06) / 8],
          [(b + slide) / 4, (board + 0.06) / 8],
          [(b + slide) / 4, (board + 0.94) / 8],
          [(a + slide) / 4, (board + 0.94) / 8],
        ],
        tint,
        [dark[k]!, dark[k + 1]!, dark[k + 1]!, dark[k]!],
      );
    }
  }

  build(stage: Stage, name: string, material: StandardMaterial) {
    const mesh = new Mesh(name, stage.scene);
    const data = new VertexData();
    data.positions = this.p;
    data.normals = this.n;
    data.uvs = this.uv;
    data.uvs2 = this.uv2;
    data.colors = this.c;
    data.indices = this.i;
    data.applyToMesh(mesh);
    mesh.material = material;
    mesh.isVisible = false;
    mesh.receiveShadows = true;
    return mesh;
  }
}

const oak: Tint = [1, 0.96, 0.9],
  dark: Tint = [0.62, 0.55, 0.48],
  iron: Tint = [0.2, 0.2, 0.22],
  gold: Tint = [1.9, 1.32, 0.42];

/** The lamp on one post of each side, staggered: x, z and the glass's middle height. */
export const lamps = [
  { x: -edge, z: 1.5, y: 1.25 },
  { x: edge, z: -1.5, y: 1.25 },
] as const;

/** `plain`: closed joints, for screens too coarse to draw a gap of a centimetre. */
function stretch(distant: boolean, plain = false) {
  const t = new Timber();
  const count = distant ? 10 : 20;
  const deep = spanLength / count;
  for (let k = 0; k < count; k++) {
    const r = (k * 0.618 + 0.21) % 1,
      s = (k * 0.414 + 0.37) % 1;
    const z = -spanLength / 2 + deep * (k + 0.5);
    const tone = 0.9 + 0.2 * r;
    const tint: Tint = [oak[0] * tone, oak[1] * tone, oak[2] * (tone - 0.03 * s)];
    const flat = distant || plain;
    const lift = flat ? 0 : -0.012 * s;
    t.floor(z, deep - (flat ? 0 : 0.014), tint, lift, -3.72 - 0.05 * r, 3.72 + 0.05 * s);
    if (flat) continue;
    // Front edge and ends: thin lines of light and dark between the boards.
    t.beam([0, lift - 0.031, z], [7.44, 0.06, deep - 0.014], 'x', tint, 0.35, 'tbf');
  }
  // Under the floor: long joists, cross beams and the legs down into the ravine.
  t.beam([0, -0.09, 0], [7.2, 0.05, spanLength], 'z', [0.13, 0.11, 0.1], 1, 'bfn');
  for (const x of [-3.35, 3.35])
    t.beam([x, -0.32, 0], [0.24, 0.42, spanLength], 'z', dark, 0.5, 'fn');
  t.beam([0, -0.68, 0], [7.5, 0.34, 0.36], 'x', dark, 0.5);
  // A dark beam closes the near end: where the road is broken, it marks the far side from afar.
  t.beam([0, -0.4, -spanLength / 2 + 0.05], [7.46, 0.66, 0.1], 'x', [0.17, 0.12, 0.1], 0.5, 'tf');
  for (const s of [-1, 1]) {
    t.beam([s * 3.02, -7.6, 0], [0.42, 13.6, 0.42], 'y', dark, 0.3, 'b');
    t.beam([s * 3.02, -3.4, 0], [0.5, 0.2, 0.5], 'x', iron, 0.6);
  }
  t.beam([0, -3.9, 0], [6.4, 0.28, 0.2], 'x', dark, 0.5);
  for (const s of [-1, 1]) {
    // Brass strips let into the floor mark the three lanes.
    t.beam([s * 1.125, 0.002, 0], [0.13, 0.012, spanLength], 'z', iron, 1, 'bfn');
    t.beam([s * 1.125, 0.007, 0], [0.055, 0.014, spanLength], 'z', gold, 1, 'bfn');
    // The railing: a foot beam, posts with caps, two rails.
    t.beam([s * edge, 0.05, 0], [0.17, 0.13, spanLength], 'z', oak, 0.5, 'bfn');
    for (const { y, thick } of rails)
      t.beam([s * edge, y, 0], [thick, thick * 0.8, spanLength], 'z', oak, 0.62, 'fn');
    for (const z of posts) {
      t.beam([s * edge, postTop / 2, z], [0.15, postTop, 0.15], 'y', oak, 0.6, 'b');
      if (!distant) t.beam([s * edge, postTop + 0.02, z], [0.2, 0.045, 0.2], 'x', oak, 0.6);
    }
  }
  for (const { x, z, y } of lamps) {
    t.beam([x, y - 0.16, z], [0.2, 0.04, 0.2], 'x', iron);
    t.beam([x, y + 0.155, z], [0.24, 0.04, 0.24], 'x', iron);
    t.beam([x, y + 0.2, z], [0.14, 0.06, 0.14], 'x', iron);
    if (distant) continue;
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        t.beam([x + a * 0.082, y, z + b * 0.082], [0.022, 0.3, 0.022], 'y', iron);
  }
  return t;
}

/** How much of the sun a round bar covers: 1 in the middle of its shade, soft at both sides. */
function cover(offset: number, half: number, soft: number) {
  const s = (v: number) => {
    const t = Math.min(1, Math.max(0, v / (2 * soft) + 0.5));
    return t * t * (3 - 2 * t);
  };
  return Math.max(0, s(offset + half) - s(offset - half));
}

/** Sunlight that reaches a spot of the floor past the railing on the right, 0 to 1. */
export function railLight(x: number, z: number): number {
  let light = 1;
  // The farther the bar, the softer its edge: the sun is a disc, not a point.
  const soft = (h: number) => 0.012 + (h / toSun.y) * 0.045;
  for (const { y, thick } of rails) {
    const over = x + (y / toSun.y) * toSun.x;
    light *= 1 - cover(over - edge, thick / 2, soft(y));
  }
  const flat = Math.hypot(toSun.x, toSun.z);
  const ux = toSun.x / flat,
    uz = toSun.z / flat;
  for (let k = -1; k <= 2; k++)
    for (const post of posts) {
      const dx = edge - x,
        dz = post + k * spanLength - z;
      const along = dx * ux + dz * uz;
      if (along < 0) continue;
      const h = (along / flat) * toSun.y;
      const lamp = lamps[1].z === post;
      const top = lamp ? 1.45 : postTop;
      const s = soft(h);
      const end = Math.min(1, Math.max(0, (top - h) / (2 * s) + 0.5));
      const wide = lamp && h > postTop ? 0.1 : 0.075;
      light *= 1 - end * cover(dx * uz - dz * ux, wide, s);
    }
  // The foot beam's own narrow shade.
  if (x > 3.2) light *= 1 - 0.8 * Math.min(1, (x - 3.3) / 0.16 > 0 ? (x - 3.3) / 0.16 : 0);
  return light;
}

function shadeMap(stage: Stage) {
  const w = 256,
    h = 192;
  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const light = railLight(((i + 0.5) / w - 0.5) * 8, ((j + 0.5) / h - 0.5) * spanLength);
      // Shade keeps the blue skylight.
      const k = (j * w + i) * 4;
      const s = i < 2 ? 1 : light;
      data[k] = 255 * (0.52 + 0.48 * s);
      data[k + 1] = 255 * (0.56 + 0.44 * s);
      data[k + 2] = 255 * (0.64 + 0.36 * s);
      data[k + 3] = 255;
    }
  const map = RawTexture.CreateRGBATexture(
    data,
    w,
    h,
    stage.scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  map.coordinatesIndex = 1;
  map.wrapU = Texture.CLAMP_ADDRESSMODE;
  map.wrapV = Texture.WRAP_ADDRESSMODE;
  return map;
}

/** The wooden road: boards, lane strips, railing and lamp frames. One mesh near, a simpler one far. */
export function boardwalk(stage: Stage) {
  const wood = new StandardMaterial('Weathered boards', stage.scene);
  const grain = loadTexture(stage, woodUrl, 8);
  grain.level = 1.3;
  wood.diffuseTexture = grain;
  wood.specularColor.setAll(0.1);
  wood.specularPower = 18;
  const painted = shadeMap(stage);
  wood.lightmapTexture = painted;
  wood.useLightmapAsShadowmap = true;
  return {
    wood,
    near: stretch(false, stage.isLowDetail()).build(stage, 'boardwalk', wood),
    far: stretch(true).build(stage, 'far boardwalk', wood),
    /** Live shadows take the painted shade's place, so that nothing is dark twice. */
    liveShade(on: boolean) {
      wood.lightmapTexture = on ? null : painted;
    },
  };
}
