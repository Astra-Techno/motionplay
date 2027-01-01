/** Sparks and paper: small flying quads, all in one mesh and one draw call. */
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Scene } from '@babylonjs/core/scene';
import type { V3 } from './pose';

interface Bit {
  p: [number, number, number];
  v: [number, number, number];
  age: number;
  life: number;
  size: number;
  paper: boolean;
  spin: number;
  colour: Color3;
}

export function bits(scene: Scene, most: number, random: () => number) {
  const mesh = new Mesh('rr bits', scene);
  const positions = new Float32Array(most * 12);
  const colours = new Float32Array(most * 16);
  const indices: number[] = [];
  for (let i = 0; i < most; i++) indices.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
  const data = new VertexData();
  data.positions = positions;
  data.colors = colours;
  data.indices = indices;
  data.applyToMesh(mesh, true);
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  const m = new StandardMaterial('rr bits', scene);
  m.disableLighting = true;
  m.diffuseColor.setAll(1);
  m.emissiveColor.setAll(1);
  m.specularColor.setAll(0);
  m.backFaceCulling = false;
  mesh.material = m;
  mesh.setEnabled(false);
  const all: Bit[] = [];
  const add = (b: Bit) => {
    if (all.length >= most) all.shift();
    all.push(b);
  };
  const some = () => random() * 2 - 1;

  return {
    /** A burst of sparks from a hit. */
    sparks(at: V3, count: number, speed: number, hex: readonly string[]) {
      for (let i = 0; i < count; i++) {
        const v: [number, number, number] = [some(), some() * 0.8 + 0.35, some() * 0.7 - 0.25];
        const k = (speed * (0.35 + random())) / Math.hypot(...v);
        add({
          p: [...at],
          v: [v[0] * k, v[1] * k, v[2] * k],
          age: 0,
          life: 0.28 + 0.34 * random(),
          size: 0.006 + 0.007 * random(),
          paper: false,
          spin: 0,
          colour: Color3.FromHexString(hex[Math.floor(random() * hex.length)]!),
        });
      }
    },
    /** Paper that falls over the ring. */
    paper(count: number, hex: readonly string[]) {
      for (let i = 0; i < count; i++)
        add({
          p: [some() * 2.6, 2.3 + 1.6 * random(), some() * 1.8 + 0.4],
          v: [some() * 0.3, -0.55 - 0.4 * random(), some() * 0.2],
          age: 0,
          life: 5,
          size: 0.02 + 0.014 * random(),
          paper: true,
          spin: random() * 6,
          colour: Color3.FromHexString(hex[Math.floor(random() * hex.length)]!),
        });
    },
    clear() {
      all.length = 0;
    },
    draw(ms: number) {
      const dt = Math.min(0.05, ms / 1000);
      for (const b of all) {
        b.age += dt;
        if (!b.paper) b.v[1] -= 5.5 * dt;
        for (let k = 0; k < 3; k++) b.p[k]! += b.v[k]! * dt;
        if (b.paper) b.p[0] += 0.25 * Math.sin(b.spin + b.age * 2.4) * dt;
      }
      for (let i = all.length - 1; i >= 0; i--)
        if (all[i]!.age >= all[i]!.life || all[i]!.p[1] < 0) all.splice(i, 1);
      mesh.setEnabled(all.length > 0);
      if (!all.length) return;
      positions.fill(0);
      all.forEach((b, i) => {
        // Seen along z: a spark is a short line along its way, paper turns over as it falls.
        const [x, y, z] = b.p;
        const fade = b.paper ? 1 : 1 - b.age / b.life;
        let ax: number, ay: number, bx: number, by: number;
        if (b.paper) {
          const a = b.spin + b.age * 3;
          const flat = Math.cos(b.spin * 3 + b.age * 7);
          ax = Math.cos(a) * b.size;
          ay = Math.sin(a) * b.size;
          bx = -Math.sin(a) * b.size * 1.5 * flat;
          by = Math.cos(a) * b.size * 1.5 * flat;
        } else {
          const l = Math.hypot(b.v[0], b.v[1]) || 1;
          const long = 0.02 + 0.03 * l * fade;
          ax = (b.v[0] / l) * long;
          ay = (b.v[1] / l) * long;
          bx = (-b.v[1] / l) * b.size * fade;
          by = (b.v[0] / l) * b.size * fade;
        }
        positions.set(
          [
            x - ax - bx,
            y - ay - by,
            z,
            x + ax - bx,
            y + ay - by,
            z,
            x + ax + bx,
            y + ay + by,
            z,
            x - ax + bx,
            y - ay + by,
            z,
          ],
          i * 12,
        );
        const light = b.paper ? 0.65 + 0.35 * Math.abs(Math.cos(b.spin * 3 + b.age * 7)) : 1;
        for (let k = 0; k < 4; k++)
          colours.set(
            [b.colour.r * light, b.colour.g * light, b.colour.b * light, 1],
            i * 16 + k * 4,
          );
      });
      mesh.updateVerticesData(VertexBuffer.PositionKind, positions);
      mesh.updateVerticesData(VertexBuffer.ColorKind, colours);
    },
  };
}
