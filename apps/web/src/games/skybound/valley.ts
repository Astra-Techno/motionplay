import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { MorphTarget } from '@babylonjs/core/Morph/morphTarget';
import { MorphTargetManager } from '@babylonjs/core/Morph/morphTargetManager';
import type { Stage } from '@mp/game-kit';

type Point = [number, number, number];
const tau = Math.PI * 2;
const { sin, cos } = Math;

// The scenery is built once in short sections. Colour gradients bake the skylight,
// cliff shadow and directed sun into the mesh, including both faces of the fronds.
class Section {
  positions: number[] = [];
  indices: number[] = [];
  colours: number[] = [];
  uv: number[] = [];
  // Only the near groves and spray need moving vertices. Bake two quadrature
  // poses once so a travelling wave costs two weights per batch each frame.
  private waves: [number, number, number, number, number][] = [];
  constructor(
    private animated = false,
    private liteCliff = false,
  ) {}

  wave(index: number, phase: number, dx: number, dy: number, dz: number) {
    this.waves.push([index * 3, phase, dx, dy, dz]);
    return index;
  }

  vertex(
    x: number,
    y: number,
    z: number,
    c: number,
    light = 1,
    u = (x - z) * 0.105,
    v = (x + z) * 0.02 + y * 0.134,
  ) {
    this.positions.push(x, y, z);
    this.colours.push(
      (((c >> 16) & 255) * light) / 255,
      (((c >> 8) & 255) * light) / 255,
      ((c & 255) * light) / 255,
      1,
    );
    this.uv.push(u, v);
    return this.positions.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number) {
    this.indices.push(a, b, c, c, d, a);
  }
  // Rings have independent centres, allowing a curved trunk or tilted ledge.
  ring(
    x: number,
    y: number,
    z: number,
    rx: number,
    rz: number,
    n: number,
    colour: number,
    light: number,
    prev?: number,
  ) {
    const base = this.positions.length / 3;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * tau;
      const xx = n === 4 ? Math.sign(cos(a)) : cos(a);
      const zz = n === 4 ? Math.sign(sin(a)) : sin(a);
      const lit = 0.8 + 0.21 * xx - 0.12 * zz + 0.09 * sin(a * 4);
      this.vertex(x + rx * xx, y, z + rz * zz, colour, light * lit);
      if (prev !== undefined) {
        const j = (i + 1) % n;
        this.quad(prev + i, prev + j, base + j, base + i);
      }
    }
    return base;
  }
  ledge(x: number, top: number, z: number, rx: number, rz: number, h: number, c: number, n = 4) {
    let bottom = this.ring(x, top - h, z, rx, rz, n, c, h > 2 ? 0.51 : 0.77);
    if (n > 4 && h > 10) {
      // Vary the angle and depth of the seams between basalt layers.
      const step = this.liteCliff ? 2 : 1;
      for (let i = step; i <= 4; i += step) {
        const dx = 0.7 * sin(z + i * 1.7),
          dy = top - (5 - i) * h * 0.16;
        const size = rx * (1.03 + 0.12 * sin(i * 2 + z));
        bottom = this.ring(x + dx, dy, z, size, rz, n, c, 0.86 + 0.18 * sin(i * 1.42 + x), bottom);
        bottom = this.ring(x + dx, dy + 0.26, z, size * 0.95, rz * 0.94, n, c, 0.58, bottom);
      }
    }
    const shoulder = this.ring(x, top - Math.min(0.14, h * 0.18), z, rx, rz, n, c, 1.07, bottom);
    const end = this.ring(x, top, z, rx * 0.93, rz * 0.93, n, c, 1.32, shoulder);
    for (let i = 2; i < n; i++) this.indices.push(end, end + i - 1, end + i);
  }
  // A folded blade along a central rib. Palms get a split edge and a distinct
  // underside on each leaflet. Shorter ground cover uses a simpler broad blade.
  frond(p: Point, a: number, l: number, h: number, w: number, c: number, palm = false) {
    const [x, y, z] = p;
    const n = palm ? 11 : this.liteCliff ? 2 : 3;
    const height = (t: number) => h * t + 4 * t * (1 - t) * l * (palm ? 0.31 : 0.2);
    const bend = (index: number, t: number) => {
      if (!this.animated) return index;
      const reach = t * t * l;
      const phase = x * 0.39 + z * 0.46 + cos(a) * 0.85 - t * 1.36;
      return this.wave(index, phase, reach * 0.081, reach * (0.05 - 0.055 * cos(a)), reach * 0.038);
    };
    let rib = this.vertex(x, y, z, c, 0.51);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const u = (i - 1) / n;
      const end = bend(
        this.vertex(x + l * t * cos(a), y + height(t), z + l * t * sin(a), c, 0.68 + t * 0.66),
        t,
      );
      for (const s of [-1, 1]) {
        const edge = (v: number, split: number) => {
          const size = w * Math.pow(Math.max(0, sin(v * Math.PI)), 0.62);
          const run = v * l + size * (palm ? 0.57 : 0);
          const width = size * split;
          return bend(
            this.vertex(
              x + run * cos(a) - s * width * sin(a),
              y + height(v) - width * (palm ? 0.86 : 0.46),
              z + run * sin(a) + s * width * cos(a),
              c,
              (0.54 + v * 0.47 + 0.1 * s * cos(a)) * (palm ? 0.89 + 0.12 * sin(i * 2.7) : 1),
            ),
            v,
          );
        };
        // At the two tips the sides meet the rib. Skip collapsed triangles.
        if (i === 1) this.indices.push(rib, edge(t, 1), end);
        else if (i === n) this.indices.push(rib, edge(u, palm ? 0.64 : 1), end);
        else this.quad(rib, edge(u, palm ? 0.64 : 1), edge(t, 1), end);
      }
      rib = end;
    }
  }
  palm(x: number, y: number, z: number, h: number, lean: number) {
    let prev;
    for (let i = 0; i <= 9; i++) {
      const t = i / 9;
      const r = h * (0.04 - 0.021 * t);
      const dx = lean * t * t;
      const dy = y + h * t;
      prev = this.ring(x + dx, dy, z, r, r, 7, 0x96603a, 0.63 + 0.43 * t, prev);
      if (i < 9)
        prev = this.ring(
          x + dx,
          dy + 0.046,
          z,
          r * 1.12,
          r * 1.12,
          7,
          0xdfac62,
          0.82 + t * 0.36,
          prev,
        );
    }
    for (let i = 0; i < 11; i++) {
      const a = 2.4 * i + h;
      const radius = h * (0.47 + 0.13 * sin(7.1 * a));
      this.frond(
        [x + lean, y + h, z],
        a,
        radius,
        h * (0.05 * i - 0.34),
        radius * 0.18,
        [0x127448, 0x299443, 0x64b83d, 0x9bc832][Math.floor(i / 3)]!,
        true,
      );
    }
  }
  plant(x: number, y: number, z: number, size: number, flower = false) {
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4 + x;
      this.frond(
        [x, y, z],
        a,
        size * (0.65 + 0.32 * cos(3 * a)),
        size * (0.38 + 0.36 * sin(a * 5)),
        size * 0.17,
        [0x168058, 0x269947, 0x6dbd36, 0xbace39][k % 4]!,
      );
    }
    if (flower) {
      for (let k = 0; k < 5; k++)
        this.frond(
          [x, y + size * 0.36, z],
          (k * tau) / 5,
          size * 0.25,
          size * 0.29,
          size * 0.084,
          k % 2 ? 0xff9921 : 0xff582c,
        );
    }
  }
  // Blossoms, hanging vines and terraces break the vertical rock strata.
  vine(x: number, y: number, z: number, len: number) {
    let prev;
    for (let i = 0; i <= 7; i++) {
      const a = i * 2.4;
      const dx = x + sin(i * 0.87) * 0.16;
      const dy = y - (len * i) / 7;
      prev = this.ring(dx, dy, z, 0.033, 0.033, 3, 0x23452b, 1, prev);
      this.frond([dx, dy, z], a, 0.38, -0.38, 0.17, i % 2 ? 0x5a9835 : 0x9cc041);
    }
  }
  ruin(x: number, y: number, z: number) {
    const stone = 0xc19863;
    const jade = 0x175a55;
    const gold = 0xffb937;
    this.ledge(x, y, z, 1.35, 1.35, 15, stone);
    this.ledge(x, y + 0.45, z, 1.55, 1.55, 0.48, 0xd9b679);
    this.ledge(x, y + 0.61, z, 1.37, 1.37, 0.17, jade);
    this.ledge(x, y + 4.6, z, 1.15, 1.15, 4, stone);
    this.ledge(x, y + 4.86, z, 1.37, 1.37, 0.28, gold);
    this.ledge(x, y + 5.3, z, 1.6, 1.6, 0.46, jade);
    this.ledge(x, y + 5.63, z, 1.72, 1.72, 0.35, stone);
    this.ledge(x, y + 5.94, z, 1.35, 1.35, 0.32, 0x91af43);
    for (let i = 0; i < 3; i++)
      this.plant(x + 1.14 * cos(i * 2.15), y + 5.89, z + 1.14 * sin(i * 2.15), 1.29);
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4;
      const plate = (w: number, h: number, d: number, c: number) => {
        const base = this.positions.length / 3;
        for (const t of [0, 1, 2, 3]) {
          const u = w * sin((t * tau) / 4);
          this.vertex(
            x + d * cos(a) + u * sin(a),
            y + 2.63 + h * cos((t * tau) / 4),
            z + d * sin(a) - u * cos(a),
            c,
            1.05 + 0.21 * cos((t * tau) / 4),
          );
        }
        this.quad(base, base + 1, base + 2, base + 3);
      };
      plate(1, 2, 1.16, jade);
      plate(0.76, 1.5, 1.19, gold);
      plate(0.56, 1.13, 1.21, 0x0f474d);
      plate(0.37, 0.47, 1.23, gold);
      this.vine(x + 1.5 * cos(a), y + 5.8, z + 1.5 * sin(a), 2.43 + i * 0.66);
    }
  }
  mesh(stage: Stage, name: string, material: StandardMaterial) {
    const mesh = new Mesh(name, stage.scene);
    const data = new VertexData();
    data.positions = this.positions;
    data.indices = this.indices;
    data.colors = this.colours;
    data.uvs = this.uv;
    data.applyToMesh(mesh);
    if (this.waves.length) {
      const manager = new MorphTargetManager(stage.scene);
      manager.useTextureToStoreTargets = false;
      manager.optimizeInfluencers = false;
      for (const wave of [sin, cos]) {
        const pose = new Float32Array(this.positions);
        for (const [k, phase, dx, dy, dz] of this.waves) {
          const strength = wave(phase);
          pose[k] = pose[k]! + dx * strength;
          pose[k + 1] = pose[k + 1]! + dy * strength;
          pose[k + 2] = pose[k + 2]! + dz * strength;
        }
        const target = new MorphTarget(name + wave.name, 0, stage.scene);
        target.setPositions(pose);
        manager.addTarget(target);
      }
      mesh.morphTargetManager = manager;
    }
    mesh.isPickable = false;
    mesh.material = material;
    stage.glow.addExcludedMesh(mesh);
    return mesh;
  }
}

function breeze(mesh: Mesh, phase: number, strength: number) {
  const manager = mesh.morphTargetManager;
  if (!manager) return;
  manager.getTarget(0).influence = cos(phase) * strength;
  manager.getTarget(1).influence = sin(phase) * strength;
}

// Smooth ribbons jut out over the edge of the cliff before accelerating down.
// Long streaks in the UVs simulate the stretching of the water as it descends.
function falls(sheet: Section, s: number, top: number, z: number, width: number, phase: number) {
  const columns = width > 2 ? 24 : 6;
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    for (let j = 0; j <= columns; j++) {
      const u = j / columns;
      const ridge = sin(3.8 * u * width + phase * tau + t * 1.2);
      const x = s * (17.1 - 5.4 * t + 0.21 * sin(u * 8.4) + 0.14 * ridge);
      const y = top + 0.16 - (top + 11) * t * t;
      const foam = i >= 15 || i < 3 || j === 0 || j === columns;
      const k = sheet.vertex(
        x,
        y,
        z + width * (u - 0.5) * (1 + 0.12 * t * t),
        foam ? 0xecffff : 0x8beaff,
        foam ? 1.19 : 1.02 + 0.11 * ridge,
        u * width * 0.16 + phase + 0.012 * sin(u * 16 + t * 7),
        phase - t * (2.15 + 0.42 * phase) + 0.055 * ridge,
      );
      if (i && j) sheet.quad(k - columns - 2, k - columns - 1, k, k - 1);
    }
  }
}

function texture(stage: Stage, flow: boolean) {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  // Repeatable value noise. Displace the sample positions to break up gridded
  // forms and tint sunlit openings in the canopy warmer than deep shade.
  let seed = 92652;
  const values = Float32Array.from(
    { length: size * size },
    () => (seed = (seed * 48271) % 2147483647) / 2147483647,
  );
  function field(u: number, v: number, n: number, rows = n) {
    const x = Math.floor(u),
      y = Math.floor(v);
    const sample = (i: number, j: number) => values[(i & (n - 1)) + size * (j & (rows - 1))]!;
    const a = u - x,
      b = v - y;
    return (
      ((1 - a) * sample(x, y) + a * sample(x + 1, y)) * (1 - b) +
      ((1 - a) * sample(x, y + 1) + a * sample(x + 1, y + 1)) * b
    );
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size;
      const grit = field(128 * u, 128 * v, 128);
      const warp = field(8 * u, 8 * v, 8) + 0.17 * field(32 * u, 32 * v, 32);
      if (flow) {
        const stream = field(16 * u + 0.58 * warp, 4 * v, 16, 4);
        const spray = field(64 * u + 1.7 * warp, 8 * v, 64, 8);
        const white = Math.min(1, Math.max(0, 1.48 * stream + 0.92 * spray + 0.32 * grit - 0.85));
        data.set([67 + 188 * white, 170 + 85 * white, 215 + 40 * white, 255], (x + size * y) * 4);
        continue;
      }
      const broad = field(6 * warp + 16 * u, 16 * v, 16);
      const light = Math.min(1, Math.max(0, 2.5 * warp + 1.32 * broad - 1.48));
      const c = 155 + light * 79 + grit * 18;
      data.set([c, c, Math.min(255, c + 26 * (1 - light)), 255], (x + size * y) * 4);
    }
  const map = RawTexture.CreateRGBATexture(
    data,
    size,
    size,
    stage.scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  map.wrapU = map.wrapV = Texture.WRAP_ADDRESSMODE;
  return map;
}

// A single transparent batch per cascade. Broad, soft spray at the plunge pool
// and smaller glints where the thin stream strikes the outcrop.
function spray(stage: Stage, material: StandardMaterial, side: number) {
  const batch = new Section();
  for (let i = 0; i < 48; i++) {
    const phase = i * 2.4;
    const pool = i < 15;
    const drop = i >= 24;
    const size = pool ? 2.5 : drop ? 0.095 + 0.055 * sin(i) : 1.34;
    const x = side * ((pool ? 11.7 : 12.3) + 0.53 * cos(phase));
    const y = (pool ? -7.1 : -3.52) + (drop ? 1.5 : 0.71) * (1 + sin(phase));
    const z = pool ? 3.4 * sin(i * 0.93) : -3.92 + 1.25 * cos(i * 0.93);
    const base = batch.positions.length / 3;
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ] as const) {
      const k = batch.vertex(
        x + (u - 0.5) * size,
        y + (v - 0.5) * size * 2,
        z - side * (u - 0.5) * size,
        0xeaffff,
        1,
        u,
        v,
      );
      batch.wave(k, phase, -side * 0.42, drop ? 1.05 : 0.62, 0.27);
    }
    batch.quad(base, base + 1, base + 2, base + 3);
  }
  return batch.mesh(stage, 'Mist', material);
}

export async function valley(stage: Stage) {
  const material = (name: string, map: RawTexture) => {
    const m = new StandardMaterial(name, stage.scene);
    m.disableLighting = true;
    m.emissiveColor.setAll(1);
    m.backFaceCulling = false;
    m.diffuseTexture = map;
    return m;
  };
  const terrain = material('Sunlit gorge', texture(stage, false));
  const flow = texture(stage, true);
  const water = material('River current', flow);
  const alpha = new Uint8Array(32 * 32 * 4).fill(255);
  for (let i = 0; i < 1024; i++) {
    const radius = Math.hypot((i % 32) - 15.5, Math.floor(i / 32) - 15.5) / 15.5;
    alpha[i * 4 + 3] = 210 * Math.max(0, 1 - radius) ** 2;
  }
  const haze = RawTexture.CreateRGBATexture(alpha, 32, 32, stage.scene);
  haze.hasAlpha = true;
  const mist = material('Whitewater', haze);
  mist.useAlphaFromDiffuseTexture = true;
  mist.disableDepthWrite = true;
  const sections: {
    shear: Matrix;
    cliff: Mesh;
    green: Mesh;
    falls: Mesh | null;
    spray: Mesh | null;
  }[] = [];
  // Separate the close foliage and the distant cliff wall. The faster foreground
  // parallax comes from perspective, no independent scenery scrolling.
  const length = 16,
    count = 8;
  let seed = 13449;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // On a TV start, bake fewer basalt seams and simpler leaves into the far wall.
  // Keep the foreground groves and waterfalls intact across every tier.
  const lite = stage.getTier() === 'lite';
  for (let i = 0; i < count; i++) {
    const cliff = new Section(false, lite);
    const green = new Section(!stage.reducedMotion);
    const cascade = new Section();
    let plume: Mesh | null = null;
    for (const s of [-1, 1]) {
      const index = i + (s > 0 ? 2 : 0);
      const top = 5 + 8 * sin(2.4 * index) + rnd() * 4;
      const waterfall = index % 3 === 0;
      const river = waterfall || index % 4 === 1;
      const height = waterfall ? 12 + rnd() * 4 : top;
      cliff.ledge(s * 24, height, 0, 7.7, 10, 31, 0x668880, 8);
      cliff.ledge(s * 24, height + 0.6, 0, 8, 9.8, 1.18, 0x6db53f, 8);
      for (let j = 0; j < 6; j++) {
        const z = (j - 2.5) * 3;
        const h = height + 1.8 + rnd() * 5;
        const x = s * (20 + rnd() * 7);
        cliff.ledge(x, h, z, 3.3, 4, 35, 0x5f7574, 7);
        cliff.ledge(x, h + 0.61, z, 3.41, 4.18, 1.04, 0x509236, 7);
        cliff.plant(x, h + 0.6, z, 3);
        if (waterfall && Math.abs(z) < 3.1) continue;
        const base = height - 1.6 - rnd() * 6;
        const shelf = s * (14 + rnd() * 4);
        cliff.ledge(shelf, base, z, 3.18, 2.9, 22, j % 2 ? 0x72675a : 0x93826b, 7);
        cliff.ledge(shelf, base + 0.6, z, 3.28, 3, 1.5, 0x67a541, 7);
        cliff.plant(shelf - s * 2, base + 0.57, z, 2.13);
        if (j % 2 === 1) cliff.vine(shelf - s * 3.1, base + 0.29, z, 3 + rnd() * 5);
      }
      if (waterfall) {
        cliff.ledge(s * 13.6, -3.6, -3.95, 1.85, 1.34, 9, 0x416a66, 7);
        if (!stage.reducedMotion) plume = spray(stage, mist, s);
        falls(cascade, s, height + 0.45, 0, 6.17, rnd());
        falls(cascade, s, height + 0.25, -3.94, 1.14, rnd());
      }
      if ((index + (s > 0 ? 1 : 0)) % 2 === 0) cliff.ruin(s * 11.84, river ? -2.6 : 1.8, 5);
      for (let j = 0; j < 4; j++) {
        const z = (j - 1.5) * 4;
        const level = river ? -6 - rnd() * 3 : -0.45 - rnd() * 2.5;
        const x = s * (9.9 + rnd() * 2.15);
        green.ledge(x, level, z, 3.9, 3.36, 13, 0x536659, 8);
        green.ledge(x, level + 0.51, z, 4.06, 3.51, 0.97, 0x81b63d, 8);
        if (!river || j === 0) {
          for (let k = 0; k < 3; k++)
            green.plant(
              x - s * (2 + rnd() * 1.97),
              level + 0.44,
              z + k - 2,
              1.26 + rnd() * 1.37,
              k === 0,
            );
        }
        if (!river && j % 2 === 0)
          green.palm(x - s * 0.96, level + 0.42, z, 6 + 3.2 * rnd(), s * (rnd() * 3 - 1.5));
        if (river && j === 3) green.palm(x - s * 0.41, level + 0.42, z, 9.5, s * 1.29);
      }
    }
    sections.push({
      shear: Matrix.Identity(),
      cliff: cliff.mesh(stage, 'Verdant terraces', terrain),
      green: green.mesh(stage, 'Palm grove', terrain),
      falls: cascade.positions.length ? cascade.mesh(stage, 'Falls', water) : null,
      spray: plume,
    });
  }
  const channel = new Section();
  for (let j = 0; j <= 6; j++) {
    for (const z of [-16, 110]) {
      const x = (j - 3) * 9;
      const k = channel.vertex(
        x,
        -9,
        z,
        Math.abs(x) > 17 ? 0x155a62 : 0x25b1af,
        1,
        x * 0.12,
        z * 0.28,
      );
      if (j && z === 110) channel.quad(k - 3, k - 2, k, k - 1);
    }
  }
  channel.mesh(stage, 'River', water);
  return {
    update(distance: number, time: number, offset: (z: number) => number) {
      const span = length * count;
      for (let i = 0; i < sections.length; i++) {
        const section = sections[i]!;
        const z = ((i * length + span - (distance % span)) % span) - 16;
        const x = offset(z);
        // The groves stand right next to the track. Shear with the local bend
        // so that ferns and rock faces do not cross into the outside lanes.
        const start = offset(z - length * 0.5),
          end = offset(z + length * 0.5);
        section.shear.setRowFromFloats(2, (end - start) / length, 0, 1, 0);
        section.green.setPreTransformMatrix(section.shear);
        section.green.position.set((start + end) * 0.5, 0, z);
        section.cliff.position.set(x, 0, z);
        section.cliff.setEnabled(z > -12 && z < 99);
        section.falls?.setEnabled(z > -8 && z < 95);
        section.falls?.position.set(x, 0, z);
        section.green.setEnabled(z < 76 && z > -12);
        section.green.position.y = -Math.max(0, z - 55) * 0.44;
        if (section.green.isEnabled()) {
          const gust = 0.75 + 0.25 * sin(time * 1.24 - i);
          breeze(section.green, time * 2.46 + i * 1.34 + 0.39 * sin(time * 4.2 + i), gust);
        }
        if (section.spray) {
          const near = z > 0 && z < 47 && !stage.isLowDetail();
          section.spray.setEnabled(near);
          if (near) {
            section.spray.position.set(x, 0, z);
            breeze(section.spray, time * 3.7 + i, 1);
          }
        }
      }
      flow.vOffset = (time * (stage.reducedMotion ? 0.22 : 1.07)) % 1;
    },
  };
}
