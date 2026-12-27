/** Mist and spray under the falls, and shafts of sun between the trees. */
import '@babylonjs/core/Particles/particleSystemComponent';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Color4, type Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Stage } from '@mp/game-kit';
import type { Land } from './land';

export interface Air {
  place(piece: number, x: number, z: number, slant: number, seen: boolean): void;
  setLight(tint: Color3): void;
  update(time: number): void;
}

/** A soft round puff, uneven like real mist, or `even` for the glow of a lamp. */
export function puff(stage: Stage, even = false) {
  const n = 64;
  const data = new Uint8Array(n * n * 4).fill(255);
  for (let i = 0; i < n * n; i++) {
    const x = ((i % n) - n / 2 + 0.5) / (n / 2),
      y = (Math.floor(i / n) - n / 2 + 0.5) / (n / 2);
    const edge = Math.max(0, 1 - Math.hypot(x, y));
    const lumps =
      0.72 + 0.16 * Math.sin(x * 5.1 + y * 3.3 + 1) + 0.12 * Math.sin(y * 8.7 - x * 6.1 + 2.6);
    data[i * 4 + 3] = 255 * (even ? edge ** 2.4 : edge ** 1.6 * lumps);
  }
  const map = RawTexture.CreateRGBATexture(data, n, n, stage.scene, true);
  map.hasAlpha = true;
  return map;
}

/** Where the falls strike the pool, seen from the road's middle. */
const plunge = 10.4;

export function airOver(stage: Stage, land: Land): Air {
  const { scene, reducedMotion } = stage;
  const map = puff(stage);
  const few = stage.isLowDetail();
  const falls: { piece: number; side: number; base: TransformNode; mist: ParticleSystem }[] = [];
  const at = new Vector3();
  for (const side of [-1, 1]) {
    const kinds = side < 0 ? land.sides.left : land.sides.right;
    kinds.forEach((kind, piece) => {
      if (kind !== 'pool') return;
      // The road runs towards the player, so the mist has to travel with its pool.
      const base = new Mesh('mist', scene);
      base.isVisible = false;
      const mist = new ParticleSystem('mist', few ? 26 : 110, scene);
      mist.particleTexture = map;
      mist.isLocal = true;
      mist.emitter = base;
      mist.minEmitBox = new Vector3(-0.9, 0, -2.2);
      mist.maxEmitBox = new Vector3(0.9, 0.2, 2.2);
      mist.direction1 = new Vector3(-side * 0.2, 0.7, -0.6);
      mist.direction2 = new Vector3(-side * 1.5, 2.4, 0.6);
      mist.minEmitPower = 0.5;
      mist.maxEmitPower = 1.2;
      mist.gravity = new Vector3(-side * 0.12, -0.35, 0);
      mist.minSize = 0.9;
      mist.maxSize = 1.8;
      mist.addSizeGradient(0, 0.5, 0.9);
      mist.addSizeGradient(1, 2.6, 4.2);
      mist.minLifeTime = 1.6;
      mist.maxLifeTime = 3.4;
      mist.emitRate = few ? 9 : 40;
      mist.minInitialRotation = 0;
      mist.maxInitialRotation = 6.3;
      mist.minAngularSpeed = -0.3;
      mist.maxAngularSpeed = 0.3;
      mist.blendMode = ParticleSystem.BLENDMODE_STANDARD;
      mist.preWarmCycles = 90;
      mist.preWarmStepOffset = 2;
      falls.push({ piece, side, base, mist });
    });
  }
  const strength = few ? 0.3 : 0.24;
  function colour(c: Color3) {
    for (const { mist } of falls) {
      const g = mist.getColorGradients();
      if (g) while (g.length) mist.removeColorGradient(g[0]!.gradient);
      const r = 0.93 * c.r,
        gr = 0.97 * c.g,
        b = c.b;
      mist.addColorGradient(0, new Color4(r, gr, b, 0));
      mist.addColorGradient(0.18, new Color4(r, gr, b, strength));
      mist.addColorGradient(1, new Color4(r, gr, b, 0));
    }
  }

  // Shafts: long soft panes along the sun's direction, brighter towards the top.
  const shaft = new StandardMaterial('Sun shafts', scene);
  shaft.disableLighting = true;
  shaft.emissiveColor.set(1, 0.9, 0.66);
  shaft.backFaceCulling = false;
  shaft.disableDepthWrite = true;
  shaft.alphaMode = Constants.ALPHA_ADD;
  shaft.alpha = 0.99;
  shaft.fogEnabled = false;
  const shafts = land.sides.left.map((left, piece) => {
    const right = land.sides.right[piece];
    if (left !== 'grove' && right !== 'grove') return null;
    const p: number[] = [],
      c: number[] = [],
      tris: number[] = [];
    const rays = few ? 2 : 5;
    for (let i = 0; i < rays; i++) {
      const seed = Math.sin(piece * 12.9 + i * 78.2) * 43758.5;
      const u = seed - Math.floor(seed);
      const x0 = 3.6 + 5 * u,
        z0 = -7 + (14 * (i + 0.5)) / rays;
      const wide = 0.5 + 0.7 * u;
      const first = p.length / 3;
      // From the crowns on the sunny side down to the road's far bank.
      for (const t of [0, 0.25, 0.7, 1])
        for (const w of [-1, 0, 1]) {
          p.push(x0 - 9.4 * t + w * wide, 10.5 - 10.3 * t, z0 - 7.9 * t);
          const a = (w ? 0 : 1) * [0, 1, 0.55, 0][[0, 0.25, 0.7, 1].indexOf(t)]!;
          c.push(1, 1, 1, a * (0.13 + 0.09 * u));
        }
      for (let r = 0; r < 3; r++)
        for (let k = 0; k < 2; k++) {
          const a = first + r * 3 + k;
          tris.push(a, a + 1, a + 4, a, a + 4, a + 3);
        }
    }
    const m = new Mesh('sun shafts', scene);
    const data = new VertexData();
    data.positions = p;
    data.colors = c;
    data.indices = tris;
    data.applyToMesh(m);
    m.hasVertexAlpha = true;
    m.material = shaft;
    m.isPickable = false;
    m.setEnabled(false);
    stage.glow.addExcludedMesh(m);
    return m;
  });
  let day = 1;
  return {
    place(piece, x, z, slant, seen) {
      for (const f of falls) {
        if (f.piece !== piece) continue;
        const near = seen && z > -10 && z < 62 && !reducedMotion;
        f.base.position.copyFrom(at.set(x + f.side * plunge, land.pool + 0.1, z));
        if (near && !f.mist.isStarted()) f.mist.start();
        else if (!near && f.mist.isStarted()) {
          f.mist.stop();
          f.mist.reset();
        }
      }
      const m = shafts[piece];
      if (!m) return;
      m.setEnabled(seen && day > 0.05 && z > -6 && z < (few ? 46 : 70));
      m.position.set(x, 0, z);
      m.rotation.y = Math.atan(slant) * 0.6;
    },
    setLight(tint) {
      colour(tint);
      day = Math.max(0, tint.r * 1.6 - 0.6);
      shaft.emissiveColor.set(day, day * (0.5 + 0.46 * tint.g), day * 0.86 * tint.b);
    },
    update(time) {
      if (!reducedMotion) shaft.alpha = 0.94 + 0.05 * Math.sin(time * 0.6);
    },
  };
}
