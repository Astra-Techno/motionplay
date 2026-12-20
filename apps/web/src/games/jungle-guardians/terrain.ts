import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import type { Scene } from '@babylonjs/core/scene';
import { bend, heightAt } from './runner';

type Point = [number, number, number];
const tau = Math.PI * 2;
// A seamless canopy shadow mask, layered over finer grit. World-space UVs
// keep the dappled sunlight attached to the passing stones and undergrowth.
export function canopyLight(scene: Scene) {
  const size = 512,
    texels = new Uint8Array(size * size * 4);
  let seed = 4963;
  const noise = Float32Array.from({ length: 65536 }, () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  });
  function sample(u: number, v: number, n: number) {
    const x = u * n,
      y = v * n,
      i = Math.floor(x),
      j = Math.floor(y),
      a = x - i,
      b = y - j;
    const at = (p: number, q: number) => noise[(p % n) + 256 * (q % n)]!;
    return (
      (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) +
      (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
    );
  }
  for (let k = 0; k < size * size; k++) {
    const u = (k % size) / size,
      v = Math.floor(k / size) / size;
    const value =
      0.37 * sample(u, v, 4) +
      0.26 * sample(u, v, 8) +
      0.15 * sample(u, v, 16) +
      0.08 * sample(u, v, 32) +
      0.1 * sample(u, v, 64) +
      0.04 * sample(u, v, 128);
    const shade = Math.min(1, Math.max(0, (value - 0.44) * 12));
    const grain = 12 * sample(u, v, 128) + 14 * sample(u, v, 256);
    texels.set(
      [136 + 92 * shade + grain, 161 + 68 * shade + grain, 183 + 34 * shade + grain, 255],
      4 * k,
    );
  }
  return RawTexture.CreateRGBATexture(texels, size, size, scene);
}
// One vertex-coloured mesh per scenery layer. Bake AO and highlights into the vertices.

// A second UV set keeps leaf ribs aligned with the bent blades as they sway.
export function leafPattern(scene: Scene) {
  const n = 256,
    rgba = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = (i / n) * 2 - 1,
        t = j / n,
        w = Math.abs(u);
      const rib = (t - 0.2 * w - 0.04 * w * w) * 12;
      const veins = Math.pow(0.5 + 0.5 * Math.cos(tau * rib), 16);
      const pleats = Math.sin(tau * rib) * 0.07 + 0.026 * Math.sin(tau * rib * 5);
      const spine = Math.exp(-w * 52);
      const edge = Math.pow(w, 9);
      const gloss = Math.exp(-((w - 0.48) ** 2) * 14) * Math.sin(t * Math.PI);
      const c = Math.min(
        255,
        178 + pleats * 200 + 35 * veins + 60 * spine + 25 * edge + 40 * gloss,
      );
      rgba.set(
        [Math.min(255, c + spine * 27 + edge * 12), c, Math.min(255, c + gloss * 20), 255],
        4 * (i + j * n),
      );
    }
  return RawTexture.CreateRGBATexture(rgba, n, n, scene);
}
export class Landscape {
  private p: number[] = [];
  private indices: number[] = [];
  private blades: number[] = [];
  private colors: number[] = [];
  private v(x: number, y: number, z: number, c: number, light: number) {
    this.blades.push(0.24, 0.45);
    this.p.push(x + bend(z), y + heightAt(z), z);
    this.colors.push(
      (((c >> 16) & 255) * light) / 255,
      (((c >> 8) & 255) * light) / 255,
      ((c & 255) * light) / 255,
      1,
    );
  }
  private quad(a: number, b: number, c: number, d: number) {
    this.indices.push(a, b, c, b, d, c);
  }
  // A tapered column with a bevel and an irregular crown.
  pillar(
    x: number,
    z: number,
    y: number,
    w: number,
    h: number,
    d: number,
    color: number,
    top = 1,
    lean = 0,
    sides = 8,
    cut = 0.085,
  ) {
    const start = this.p.length / 3;
    for (let j = 0; j < 4; j++) {
      const t = [0, 0.12, 0.88, 1][j]!;
      const r = (1 + (top - 1) * t) * (j === 0 || j === 3 ? 1 - cut : 1);
      for (let k = 0; k < sides; k++) {
        const a = (tau * (k + 0.5)) / sides;
        const u = sides === 4 ? Math.sign(Math.cos(a)) : Math.cos(a);
        const v = sides === 4 ? Math.sign(Math.sin(a)) : Math.sin(a);
        this.v(
          x + lean * t + u * w * r,
          y + h * t,
          z + v * d * r,
          color,
          (0.6 + 0.44 * t) * (0.92 + 0.18 * u - 0.09 * v),
        );
        if (j) {
          const i = start + (j - 1) * sides + k,
            b = start + (j - 1) * sides + ((k + 1) % sides);
          this.quad(i, b, i + sides, b + sides);
        }
      }
    }
    const a = start + 3 * sides;
    for (let k = 1; k < sides - 1; k++) this.indices.push(a, a + k, a + k + 1);
  }
  // Curved, folded tropical leaf with a pale ridge.
  leaf(
    x: number,
    y: number,
    z: number,
    angle: number,
    len: number,
    rise: number,
    width: number,
    color: number,
  ) {
    const dx = Math.sin(angle),
      dz = Math.cos(angle);
    const start = this.p.length / 3;
    for (let j = 0; j <= 5; j++) {
      const t = j / 5,
        arc = Math.sin(t * Math.PI),
        w = width * Math.pow(arc, 0.74);
      for (const q of [-1, 0, 1]) {
        this.v(
          x + dx * t * len + q * dz * w,
          y + t * rise + arc * (len * 0.32 + (q ? 0 : width * 0.46)),
          z + dz * t * len - q * dx * w,
          color,
          (0.39 + 0.76 * t + 0.19 * arc) * (q === 0 ? 1.23 : q < 0 ? 0.82 : 1),
        );
        this.blades[this.blades.length - 2] = 0.5 + q * 0.49;
        this.blades[this.blades.length - 1] = 0.01 + 0.98 * t;
      }
      const i = start + j * 3;
      if (j) {
        this.quad(i - 3, i - 2, i, i + 1);
        this.quad(i - 2, i - 1, i + 1, i + 2);
      }
    }
  }
  ribbon(a: Point, b: Point, w: number, color: number) {
    const i = this.p.length / 3;
    for (const [x, y, z] of [a, b]) {
      this.v(x - w, y, z, color, 0.72);
      this.v(x + w, y, z, color, 1.12);
    }
    this.quad(i, i + 1, i + 2, i + 3);
  }
  path(z: number, rng: () => number) {
    const row = Math.floor(z / 1.5);
    for (let i = -3; i <= 3; i++) {
      let x = i * 1.45 + (row % 2 ? 0.64 : 0);
      const from = Math.max(-3.96, x - 0.725),
        to = Math.min(3.96, x + 0.725);
      if (to <= from) continue;
      x = (from + to) / 2;
      const hw = (to - from) * 0.5;
      const color = [0xefba75, 0xd99957, 0xffce8b, 0xfab16b, 0xffbc70][Math.floor(rng() * 5)]!;
      const index = this.p.length / 3;
      for (let j = 0; j <= 4; j++) {
        for (let k = 0; k <= 4; k++) {
          const xx = x + ((k - 2) * hw) / 2,
            zz = z + j * 0.375;
          const edge = j === 0 || k === 0 || j === 4 || k === 4;
          const light =
            0.95 +
            0.06 * Math.cos(zz * 1.44 + xx * 0.94) +
            0.045 * Math.sin(xx * 4 + zz * 3) -
            0.077 * Math.abs(xx) -
            0.15 * Math.max(0, Math.abs(xx) - 2.89);
          this.v(xx, (edge ? -0.041 : 0) + rng() * 0.008, zz, color, light * (edge ? 0.74 : 1));
          const p = index + j * 5 + k;
          if (j && k) this.quad(p - 6, p - 5, p - 1, p);
        }
      }
    }
    for (const s of [-1, 1]) {
      this.pillar(s * 1.225, z + 0.75, -0.05, 0.067, 0.064, 0.23, 0x97602a, 1, 0, 4);
      this.pillar(s * 1.225, z + 0.75, 0.014, 0.046, 0.006, 0.19, 0xffe598, 1, 0, 4);
      this.pillar(s * 4.08, z + 0.75, -0.5, 0.24, 0.68, 0.74, 0x9b8755, 1, 0, 4);
      for (let i = 0; i < 5; i++) {
        const xx = s * (3.58 - rng() * 0.45);
        this.pillar(xx, z + rng() * 1.5, 0, 0.025 + rng() * 0.06, 0.018, 0.043, 0xb27b43, 1, 0, 5);
      }
    }
  }
  build(scene: Scene, name: string, light: RawTexture, foliage = false) {
    const mesh = new Mesh(name, scene);
    const data = new VertexData();
    data.positions = this.p;
    data.indices = this.indices;
    data.colors = this.colors;
    const uv = [];
    for (let i = 0; i < this.p.length; i += 3)
      uv.push(this.p[i]! / 12 + this.p[i + 1]! * 0.08, this.p[i + 2]! / 12 + this.p[i + 1]! * 0.12);
    data.uvs = foliage ? this.blades : uv;
    const normals: number[] = [];
    VertexData.ComputeNormals(this.p, this.indices, normals);
    data.normals = normals;
    data.applyToMesh(mesh);
    const material = new StandardMaterial(name, scene);
    material.disableLighting = true;
    material.emissiveColor = Color3.White();
    material.diffuseTexture = light;
    material.backFaceCulling = false;
    mesh.material = material;
    mesh.isPickable = false;
    return mesh;
  }
}

export function stretch(scene: Scene, start: number, mask: RawTexture, leaf: RawTexture) {
  let seed = start + 49;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const base = new Landscape(),
    plants = new Landscape(),
    gems = new Landscape(),
    shore = new Landscape(),
    forest = new Landscape();
  for (let i = 0; i < 8; i++) base.path(start + i * 1.5, rng);
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const z = start + j * 2;
      base.pillar(0, z + 1, -0.7, 4, 0.63, 1.15, 0x865834, 1, 0, 4, 0);
      const x = sign * (5.45 + rng() * 1.1);
      forest.pillar(x, z, -2, 2.4, 2.14, 1.76, 0x478041, 0.9);
      forest.pillar(x, z, -0.4, 1.1, 0.68 + rng() * 0.93, 1.2, 0x4f7360, 0.64);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        plants.leaf(
          sign * (4.42 + rng() * 0.51),
          0.09,
          z,
          a,
          0.48 + rng() * 0.86,
          0.19 + rng() * 0.93,
          0.16 + rng() * 0.17,
          [0x63bc36, 0x27935b, 0x92cb30, 0x159777][i % 4]!,
        );
      }
      if (j % 2 === 0) {
        const x = sign * (4.36 + rng() * 0.48);
        for (let i = 0; i < 6; i++)
          plants.leaf(x, 0.86, z, (i * tau) / 6, 0.34, 0.09, 0.126, i % 2 ? 0xff6042 : 0xff274a);
        plants.pillar(x, z, 0.85, 0.145, 0.23, 0.145, 0xffd243, 0.48);
      }
      const h = 3.5 + rng() * 5;
      shore.pillar(sign * 15, z, -5, 4, 9 + rng() * 12, 4.6, 0x147564, 0.45);
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4;
        plants.leaf(
          sign * 6.3,
          0.25,
          z,
          a,
          1.12 + rng() * 1.78,
          1.15 + rng() * 2.46,
          0.46,
          [0x12826c, 0x228447, 0x75bd36][k % 3]!,
        );
      }
      for (let k = 0; k < 8; k++)
        plants.leaf(
          sign * 4.14,
          0.14,
          z + 0.14 * k,
          k * 2.3,
          0.26,
          0.19 + rng() * 0.44,
          0.064,
          0xadde32,
        );
      shore.pillar(sign * 9, z, -3, 2.6, h, 2.3, 0x335e60, 0.75);
      shore.pillar(sign * 9, z, h - 3.36, 2.62, 0.62, 2.21, 0x64a531, 0.91);
      for (let n = 0; n < 3; n++) {
        gems.pillar(
          sign * (4.6 + rng() * 2.8),
          z + rng(),
          -0.85,
          0.45,
          1 + rng() * 5,
          0.55,
          n % 2 ? 0x805be1 : 0xbd82ff,
          0.06,
          sign * (rng() - 0.5),
          5,
        );
      }
    }
    for (let i = 0; i < 4; i++) {
      const z = start + i * 3 + 1,
        x = sign * (5.52 + rng() * 3.8),
        h = 5.4 + rng() * 5.2,
        l = -sign * (0.42 + rng() * 2.2);
      forest.pillar(x, z, -0.34, 1.03, 2, 1.02, 0x644332, 0.55, l * 0.17);
      forest.pillar(x, z, 0, 0.59, h, 0.64, 0x885233, 0.56, l);
      for (let k = 0; k < 10; k++) {
        const a = (k * tau) / 10;
        forest.leaf(
          x + l,
          h,
          z,
          a,
          2.2 + rng() * 1.75,
          (k % 3) - 1.79,
          0.62 + rng() * 0.28,
          [0x228048, 0x3b9b38, 0x71ad2a][k % 3]!,
        );
      }
      for (let k = 0; k < 3; k++) {
        const tx = x + sign * 3 + l;
        forest.pillar(tx, z, 5 + k * 1.3, 2.9, 3, 3.8, 0x155841 + k * 0x081200, 0.61);
        for (let j = 0; j < 5; j++)
          forest.leaf(
            tx - sign * 1.95,
            5 + k * 0.48,
            z + j * 0.51,
            sign * (-1.6 + j * 0.2),
            2.73,
            -0.8 - rng() * 1.22,
            0.45,
            0x379435 + k * 0x122200,
          );
      }
      if (i % 2 === 0)
        for (let k = 0; k < 3; k++) {
          const sx = x + l - sign * k * 0.5;
          forest.ribbon([sx, h, z], [sx - 0.19, h - 1.8 - k * 0.54, z], 0.045, 0x285424);
          for (let j = 1; j < 6; j++)
            forest.leaf(sx - 0.1, h - j * 0.36, z, j * 2.4, 0.29, -0.38, 0.14, 0x56a638);
        }
    }
  }
  return {
    base: base.build(scene, 'trail', mask),
    plants: plants.build(scene, 'bromeliads', leaf, true),
    shore: shore.build(scene, 'cliffs', mask),
    forest: forest.build(scene, 'canopy', mask),
    gems: gems.build(scene, 'cavern', mask),
  };
}
