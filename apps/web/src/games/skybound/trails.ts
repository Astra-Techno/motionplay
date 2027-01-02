import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { freezeStatic, type Stage } from '@mp/game-kit';
import type { Run, Entity, Effect } from './run';
import { lights, type LightId } from './missions';

/** Small pieces of dust, sunfire and stone, integrated in course space. */
export function trails(stage: Stage) {
  const { scene, reducedMotion } = stage;
  // Fewer chips on the low and TV tiers (decided once, when the run is built).
  const few = reducedMotion || stage.isLowDetail();
  const materials: StandardMaterial[] = [];
  const fragments = ['#ffbe23', '#d1945a', '#e4fdff'].map((hex, i) => {
    const stone = B.CreatePolyhedron('chip', { type: 1, size: 1 }, scene);
    const m = new StandardMaterial('dust ' + i, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.emissiveColor = m.diffuseColor.scale(i === 1 ? 0.26 : 1.28);
    stone.material = m;
    materials.push(m);
    stone.isVisible = false;
    freezeStatic([stone]);
    return Array.from({ length: few ? 8 : 42 }, () => ({
      m: stone.createInstance('chip'),
      x: 0,
      z: 0,
      y: 0,
      dx: 0,
      dy: 0,
      dz: 0,
      age: 2,
      life: 1,
      size: 0,
    }));
  });
  let serial = 0,
    nextDust = 0;
  const index = [0, 0, 0];
  function scatter(group: number, n: number, x: number, y: number, z: number, force: number) {
    const batch = fragments[group]!;
    for (let j = 0; j < (few ? Math.ceil(n * 0.24) : n); j++) {
      const k = index[group]!;
      const p = batch[k]!;
      index[group] = (k + 1) % batch.length;
      const a = serial++ * 2.399;
      p.x = x;
      p.y = y;
      p.z = z;
      p.dx = force * Math.sin(a);
      p.dy = force * (0.58 + 0.68 * Math.sin(a * 3));
      p.dz = force * Math.cos(a) - 1;
      p.age = 0;
      p.life = 0.23 + (0.26 * (serial % 8)) / 8;
      p.size = group === 1 ? 0.012 + 0.006 * force : 0.008 + 0.004 * force;
    }
  }
  return {
    /** The colour of the light around the runner during a rush. */
    setLight(id: LightId) {
      const m = materials[2]!;
      m.diffuseColor.copyFrom(Color3.FromHexString(lights.find((l) => l.id === id)!.hex));
      m.diffuseColor.scaleToRef(1.28, m.emissiveColor);
    },
    burst(s: Effect, r: Run, o?: Entity) {
      if (s === 'impact') {
        scatter(1, 28, r.x, 0.67, r.distance + 0.2, 5);
        scatter(0, 11, r.x, 1.1, r.distance + 0.1, 4);
      }
      if (s === 'coin' && o) scatter(0, 6, r.x, r.y + 1.1, r.distance + 0.7, 2.5);
      if (s === 'rush') scatter(2, 26, r.x, 1, r.distance, 4);
      if (s === 'land' || s === 'slide') scatter(1, 10, r.x, 0.16, r.distance, 2.6);
    },
    update(r: Run, dt: number, offset: (z: number) => number, preview: boolean) {
      if (!preview && !r.hit && !reducedMotion && r.time >= nextDust) {
        nextDust = r.time + 0.048;
        if (!r.y) scatter(1, r.slide ? 3 : 1, r.x, 0.08, r.distance - 0.23, 1.38);
        if (r.rush > 0) scatter(2, 4, r.x, r.y + 0.58, r.distance, 2.18);
      }
      for (const batch of fragments)
        for (const p of batch) {
          p.age += dt;
          p.m.isVisible = p.age < p.life;
          if (!p.m.isVisible) continue;
          const z = p.z + p.dz * p.age - r.distance;
          const y = p.y + p.dy * p.age - 6 * p.age * p.age;
          p.m.position.set(p.x + p.dx * p.age + offset(z), Math.max(0.05, y), z);
          const size = p.size * (1 - p.age / p.life);
          p.m.scaling.set(size, size * 1.3, size * 1.84);
          p.m.rotation.set(p.age * 13, p.x + z * 0.2, p.age * 17);
        }
    },
    reset() {
      nextDust = serial = 0;
      for (const batch of fragments) for (const p of batch) p.age = 2;
    },
  };
}
