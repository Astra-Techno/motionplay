// @vitest-environment jsdom
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { optimiseScene } from '@mp/game-kit';
import { describe, expect, it } from 'vitest';
import {
  effectsDetail,
  createEffects,
  sparkJitter,
} from '../../apps/web/src/games/motion-warriors/effects';
import { createFighter, fighterDetail } from '../../apps/web/src/games/motion-warriors/fighters';
import { FIGHTERS, fighterById } from '../../apps/web/src/games/motion-warriors/types';

function makeScene(): Scene {
  return new Scene(new NullEngine());
}

function fighterMeshes(scene: Scene, id: string): Mesh[] {
  return scene.meshes.filter((m) => m.name.startsWith(`mw ${id} `)) as Mesh[];
}

describe('motion warriors fighter/effects optimisations', () => {
  it('keeps high detail exactly as shipped and cuts only low detail', () => {
    expect(fighterDetail(false)).toEqual({
      seg: 15,
      segSmall: 11,
      auraSeg: 15,
      auraRingTess: 32,
      shadowTess: 28,
      bakeVertexColours: false,
      auraBillboard: false,
    });
    const lowFighter = fighterDetail(true);
    expect(lowFighter.seg).toBeLessThan(15);
    expect(lowFighter.bakeVertexColours).toBe(true);
    expect(lowFighter.auraBillboard).toBe(true);

    expect(effectsDetail(false)).toEqual({
      burstCapacity: 90,
      ringTess: 44,
      ringDiscTess: 36,
      waveSeg: 16,
      waveRingTess: 34,
      spikeTess: 7,
      haloBillboard: false,
    });
    const lowEffects = effectsDetail(true);
    expect(lowEffects.burstCapacity).toBeLessThan(90);
    expect(lowEffects.ringTess).toBeLessThan(44);
    expect(lowEffects.haloBillboard).toBe(true);
  });

  it('varies sparks by seeded scatter, the same way every time', () => {
    const table = sparkJitter(20270101, 64);
    expect(table).toHaveLength(64);
    expect(sparkJitter(20270101, 64)).toEqual(table);
    expect(sparkJitter(7, 64)).not.toEqual(table);
    for (const j of table) {
      expect(j.power).toBeGreaterThanOrEqual(0.85);
      expect(j.power).toBeLessThanOrEqual(1.15);
      expect(j.size).toBeGreaterThanOrEqual(0.85);
      expect(j.size).toBeLessThanOrEqual(1.15);
      expect(Math.abs(j.offsetX)).toBeLessThanOrEqual(0.06);
      expect(Math.abs(j.offsetY)).toBeLessThanOrEqual(0.06);
    }
  });

  it('batches low-detail fighters into vertex-colour joints, high unchanged', () => {
    // Mesh counts before this pass (high == low for Agni/Titan, Cyber
    // already dropped glow details on low): agni 39, cyber 40/34,
    // titan 41. High must stay there; low bakes per joint.
    const expectedHigh: Record<string, number> = { agni: 39, cyber: 40, titan: 41 };
    const expectedLow: Record<string, number> = { agni: 16, cyber: 17, titan: 17 };
    for (const definition of FIGHTERS) {
      const highScene = makeScene();
      const high = createFighter(highScene, definition, { facing: 1, lowDetail: false });
      const highMeshes = fighterMeshes(highScene, definition.id);
      expect(highMeshes).toHaveLength(expectedHigh[definition.id]!);
      const highVertices = highMeshes.reduce((n, m) => n + m.getTotalVertices(), 0);
      high.dispose();
      highScene.dispose();

      const lowScene = makeScene();
      const low = createFighter(lowScene, definition, { facing: -1, lowDetail: true });
      const lowMeshes = fighterMeshes(lowScene, definition.id);
      expect(lowMeshes).toHaveLength(expectedLow[definition.id]!);
      const lowVertices = lowMeshes.reduce((n, m) => n + m.getTotalVertices(), 0);
      expect(lowVertices).toBeLessThan(highVertices * 0.6);

      // Baked joint meshes carry real vertex colours (more than one
      // colour in the head proves parts really merged across materials),
      // and no fighter mesh keeps a UV attribute.
      const baked = lowMeshes.filter((m) => m.isVerticesDataPresent('color'));
      expect(baked.length).toBeGreaterThanOrEqual(10);
      const head = baked.find((m) => m.name.endsWith('head'))!;
      const colours = head.getVerticesData('color')!;
      const distinct = new Set<string>();
      for (let i = 0; i < colours.length; i += 4)
        distinct.add(`${colours[i]},${colours[i + 1]},${colours[i + 2]}`);
      expect(distinct.size).toBeGreaterThan(2);
      // Every textureless mesh shed its UVs; only the aura card keeps
      // them, because it samples the glow texture.
      for (const mesh of lowMeshes)
        if (!mesh.name.endsWith('aura')) expect(mesh.isVerticesDataPresent('uv')).toBe(false);

      // Aura is a billboard card on low, never the hero himself.
      const aura = lowMeshes.find((m) => m.name.endsWith('aura'))!;
      expect(aura.billboardMode).toBe(AbstractMesh.BILLBOARDMODE_ALL);
      low.dispose();
      lowScene.dispose();
    }
  });

  it('frustum-culls fighters honestly and never occlusion-culls them', () => {
    const scene = makeScene();
    const rig = createFighter(scene, fighterById('titan'), { facing: 1, lowDetail: true });
    rig.setAction('charge', 0);
    rig.update(300, 16);
    const meshes = fighterMeshes(scene, 'titan');
    for (const mesh of meshes) {
      expect(mesh.alwaysSelectAsActiveMesh).toBe(false);
      expect(mesh.occlusionType).toBe(AbstractMesh.OCCLUSION_TYPE_NONE);
      // Exact local bounds: every mesh has a real bounding sphere.
      expect(mesh.getBoundingInfo().boundingSphere.radius).toBeGreaterThan(0);
    }
    // The stage sweep can now apply its cheap strategy, and its
    // occlusion pass (large frozen meshes only) leaves fighters alone.
    optimiseScene(scene, 'lite');
    for (const mesh of meshes) {
      expect(mesh.cullingStrategy).toBe(
        AbstractMesh.CULLINGSTRATEGY_OPTIMISTIC_INCLUSION_THEN_BSPHERE_ONLY,
      );
      expect(mesh.occlusionType).toBe(AbstractMesh.OCCLUSION_TYPE_NONE);
    }
    rig.dispose();
    scene.dispose();
  });

  it('merges effect parts, billboards the low halo and idles pooled items off', () => {
    for (const lowDetail of [false, true]) {
      const scene = makeScene();
      const effects = createEffects(scene, { lowDetail, reducedFlash: false });
      effects.update(0, 16);
      effects.burst({ x: 0, y: 1.5, z: 0 }, '#ff6a00', 1);
      effects.ringPulse({ x: 0, y: 0, z: 0 }, '#ff6a00');
      effects.powerWave({ x: -2, y: 1.6, z: 0 }, { x: 2, y: 1.6, z: 0 }, 'fire');

      const ringMeshes = scene.meshes.filter((m) => m.name === 'mw ring');
      expect(ringMeshes).toHaveLength(1); // torus + disc merged (was 2)
      const waveMeshes = scene.meshes.filter((m) => m.name.startsWith('mw wave '));
      expect(waveMeshes).toHaveLength(4); // core, halo, merged rings/spikes, shard (was 9)
      for (const mesh of [...ringMeshes, ...waveMeshes]) {
        expect(mesh.alwaysSelectAsActiveMesh).toBe(false);
        expect(mesh.occlusionType).toBe(AbstractMesh.OCCLUSION_TYPE_NONE);
      }
      const halo = waveMeshes.find((m) => m.name === 'mw wave halo')!;
      expect(halo.billboardMode).toBe(
        lowDetail ? AbstractMesh.BILLBOARDMODE_ALL : AbstractMesh.BILLBOARDMODE_NONE,
      );
      const burstSystems = scene.particleSystems.filter((s) => s.name === 'mw burst');
      expect(burstSystems.some((s) => s.isStarted())).toBe(true);

      // Run past every lifetime: pooled items go idle — roots disabled,
      // particle systems stopped, and reuse builds no new meshes.
      for (let t = 100; t <= 3000; t += 100) effects.update(t, 100);
      const meshCount = scene.meshes.length;
      for (const node of scene.transformNodes)
        if (node.name === 'mw ring pulse' || node.name === 'mw power wave')
          expect(node.isEnabled()).toBe(false);
      // Burst systems are stopped on retirement (Babylon clears
      // isStarted only when a render drains them, which NullEngine
      // never does) — prove the pool restarts and reuses them instead:
      // a second round builds no new meshes and no new systems.
      const systemCount = scene.particleSystems.length;
      effects.update(3100, 16);
      effects.burst({ x: 0, y: 1.5, z: 0 }, '#00e5ff', 1);
      effects.ringPulse({ x: 0, y: 0, z: 0 }, '#00e5ff');
      effects.powerWave({ x: -2, y: 1.6, z: 0 }, { x: 2, y: 1.6, z: 0 }, 'plasma');
      expect(scene.meshes.length).toBe(meshCount);
      expect(scene.particleSystems.length).toBe(systemCount);
      effects.dispose();
      scene.dispose();
    }
  });
});
