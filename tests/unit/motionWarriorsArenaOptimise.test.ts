// @vitest-environment jsdom
/**
 * Motion Warriors arena optimisations, built on Babylon's NullEngine:
 * draw/texture counts per tier, trim-sheet atlases, lite-only LOD drops,
 * thin-instance crowd on low/lite, quantized vertex buffers, and that the
 * stage sweep can frustum/occlusion-cull the dressing. It checks the
 * scene structure and budgets, not how it looks — that needs a real TV.
 */
import { describe, expect, it, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Stage } from '@mp/game-kit';
import { optimiseScene } from '../../packages/game-kit/src/stage/optimise';
import {
  arenaTexturePlan,
  createArena,
  type MotionArena,
} from '../../apps/web/src/games/motion-warriors/arena';
import type { ArenaId } from '../../apps/web/src/games/motion-warriors/types';
import { fakeStage, noCanvas } from './helpers/nullStage';

beforeAll(noCanvas);

type Tier = 'high' | 'low' | 'lite';

function build(arenaId: ArenaId, tier: Tier): { stage: Stage; arena: MotionArena } {
  const lowDetail = tier !== 'high';
  const base = fakeStage(lowDetail);
  const stage = { ...base, getTier: () => tier } as Stage;
  stage.camera.position.set(0, 0, -12); // the real stage camera
  stage.scene.activeCamera = stage.camera;
  const arena = createArena(stage.scene, stage, arenaId, { lowDetail });
  return { stage, arena };
}

/** Meshes that cost a draw call: everything except regular instances. */
const drawMeshes = (stage: Stage): Mesh[] =>
  stage.scene.meshes.filter((m): m is Mesh => !(m instanceof InstancedMesh));

const byName = (stage: Stage, fragment: string): Mesh[] =>
  drawMeshes(stage).filter((m) => m.name.includes(fragment));

describe('draw calls and textures', () => {
  // Before this pass: temple 35 draws high / 34 low, cyber 29 / 25,
  // three textures each. Torch poles/bowls and neon signs merged, crowd
  // thin-instanced on low/lite, paintings atlased.
  it.each([
    ['temple', 'high', 33],
    ['temple', 'lite', 22],
    ['cyber-city', 'high', 24],
    ['cyber-city', 'lite', 17],
  ] as const)('%s on %s draws %i meshes with 2 textures', (arenaId, tier, draws) => {
    const { stage, arena } = build(arenaId, tier);
    expect(drawMeshes(stage)).toHaveLength(draws);
    expect(stage.scene.textures).toHaveLength(2);
    expect(stage.scene.textures).toHaveLength(arenaTexturePlan(arenaId, tier !== 'high').textures);
    arena.update(1000, 16);
    stage.scene.render();
    arena.dispose();
    expect(stage.scene.meshes).toHaveLength(0);
  });

  it('pins the texture memory bill (RGBA = pixels x 4, +1/3 for mips)', () => {
    // Temple high keeps every pixel (atlas only saves an upload); the
    // savings land on low/lite floor tiles and the cyber atlas cells.
    expect(arenaTexturePlan('temple', false).pixels).toBe(512 * 512 + 1024 * 1536);
    expect(arenaTexturePlan('temple', true).pixels).toBe(256 * 256 + 512 * 768);
    expect(arenaTexturePlan('cyber-city', false).pixels).toBe(512 * 512 + 1024 * 512);
    expect(arenaTexturePlan('cyber-city', true).pixels).toBe(256 * 256 + 640 * 256);
    for (const arenaId of ['temple', 'cyber-city'] as const)
      expect(arenaTexturePlan(arenaId, true).pixels).toBeLessThan(
        arenaTexturePlan(arenaId, false).pixels * 0.6,
      );
  });

  it('remaps UVs into trim-sheet cells', () => {
    const uvRange = (mesh: Mesh): { u: [number, number]; v: [number, number] } => {
      // Babylon dequantizes the Int16 UV buffer back to 0..1 floats here.
      const uv = mesh.getVerticesData('uv')!;
      const us: number[] = [];
      const vs: number[] = [];
      for (let i = 0; i < uv.length; i += 2) {
        us.push(uv[i] ?? 0);
        vs.push(uv[i + 1] ?? 0);
      }
      return {
        u: [Math.min(...us), Math.max(...us)],
        v: [Math.min(...vs), Math.max(...vs)],
      };
    };
    const temple = build('temple', 'high');
    const kolam = uvRange(byName(temple.stage, 'kolam ring')[0]!);
    const templeSky = uvRange(byName(temple.stage, 'temple backdrop')[0]!);
    expect(kolam.v[0]).toBeGreaterThan(1 / 3);
    expect(kolam.v[1]).toBeLessThanOrEqual(1);
    expect(templeSky.v[1]).toBeLessThan(1 / 3);
    temple.arena.dispose();

    const cyber = build('cyber-city', 'lite');
    const cyberSky = uvRange(byName(cyber.stage, 'cyber backdrop')[0]!);
    const skyline = uvRange(byName(cyber.stage, 'skyline')[0]!);
    expect(cyberSky.u[1]).toBeLessThan(0.8);
    expect(skyline.u[0]).toBeGreaterThan(0.8);
    expect(skyline.u[1]).toBeLessThanOrEqual(1);
    cyber.arena.dispose();
  });
});

describe('frustum and occlusion culling', () => {
  it('only the floor and backdrop are always-active; the sweep does the rest', () => {
    for (const arenaId of ['temple', 'cyber-city'] as const) {
      const { stage, arena } = build(arenaId, 'lite');
      const always = drawMeshes(stage)
        .filter((m) => m.alwaysSelectAsActiveMesh)
        .map((m) => m.name);
      expect(always).toHaveLength(2);
      expect(always.some((n) => n.includes('floor'))).toBe(true);
      expect(always.some((n) => n.includes('backdrop'))).toBe(true);

      const report = optimiseScene(stage.scene, 'lite');
      expect(report.occlusion).toBeGreaterThan(5);
      for (const mesh of drawMeshes(stage)) {
        if (mesh.alwaysSelectAsActiveMesh) {
          expect(mesh.occlusionType).toBe(AbstractMesh.OCCLUSION_TYPE_NONE);
          continue;
        }
        expect(mesh.cullingStrategy).toBe(
          AbstractMesh.CULLINGSTRATEGY_OPTIMISTIC_INCLUSION_THEN_BSPHERE_ONLY,
        );
        // Large frozen dressing qualifies for occlusion queries; the
        // moving crowd/flames/hologram must never get one.
        const still = mesh.isWorldMatrixFrozen;
        const size = mesh.getBoundingInfo().boundingSphere.radiusWorld * 2;
        if (still && size >= 2.5)
          expect(mesh.occlusionType, mesh.name).toBe(AbstractMesh.OCCLUSION_TYPE_OPTIMISTIC);
        if (!still) expect(mesh.occlusionType, mesh.name).toBe(AbstractMesh.OCCLUSION_TYPE_NONE);
      }
      arena.dispose();
    }
  });
});

describe('level of detail', () => {
  const drops: Record<ArenaId, string[]> = {
    temple: ['pillar bands', 'flame halo', 'lamp flames'],
    'cyber-city': ['roof rims', 'neon signs', 'hologram', 'pylon caps'],
  };
  it.each(['temple', 'cyber-city'] as const)(
    '%s dressing drops on lite only, never on low or high',
    (arenaId) => {
      for (const tier of ['high', 'low', 'lite'] as const) {
        const { stage, arena } = build(arenaId, tier);
        for (const fragment of drops[arenaId]) {
          const meshes = byName(stage, fragment);
          expect(meshes.length, fragment).toBeGreaterThan(0);
          stage.camera.getWorldMatrix(); // settle globalPosition for getLOD
          for (const mesh of meshes) {
            mesh.computeWorldMatrix(true);
            expect(mesh.getLODLevels(), mesh.name).toHaveLength(1);
            const lod = mesh.getLOD(stage.camera);
            if (tier === 'lite') expect(lod, mesh.name).toBeNull();
            else expect(lod, mesh.name).toBe(mesh);
          }
        }
        // Identity pieces never LOD-drop.
        for (const fragment of ['backdrop', 'stands', 'crowd'])
          for (const mesh of byName(stage, fragment))
            expect(mesh.getLODLevels(), mesh.name).toHaveLength(0);
        arena.dispose();
      }
    },
  );
});

describe('crowd batching', () => {
  it('thin-instances the whole crowd into 2 draws on low/lite', () => {
    for (const arenaId of ['temple', 'cyber-city'] as const) {
      const { stage, arena } = build(arenaId, 'lite');
      const bodies = byName(stage, 'crowd bodies')[0]!;
      const heads = byName(stage, 'crowd heads')[0]!;
      expect(bodies.thinInstanceCount).toBe(45);
      expect(heads.thinInstanceCount).toBe(45);
      expect(bodies.isVerticesDataPresent('instanceColor')).toBe(true);
      // Honest bounds over the whole crowd for frustum culling.
      expect(bodies.getBoundingInfo().boundingSphere.radiusWorld).toBeGreaterThan(7);
      // Bounce: a second identical arena, updated, must sit at different
      // heights (thinInstanceGetWorldMatrices caches, so read each once).
      const still = build(arenaId, 'lite');
      const stillY = byName(still.stage, 'crowd bodies')[0]!
        .thinInstanceGetWorldMatrices()
        .map((m) => m.getTranslation().y);
      arena.setCrowdEnergy(1);
      arena.update(2000, 16); // frame 1: half-rate bounce skips
      arena.update(2016, 16); // frame 2: bounce writes the buffers
      const after = bodies.thinInstanceGetWorldMatrices().map((m) => m.getTranslation());
      expect(after.some((p, i) => Math.abs(p.y - (stillY[i] ?? 0)) > 0.001)).toBe(true);
      expect(Math.max(...after.map((p) => Math.abs(p.x)))).toBeGreaterThan(7);
      still.arena.dispose();
      arena.dispose();
    }
  });

  it('keeps per-colour instanced sources on high', () => {
    const { stage, arena } = build('temple', 'high');
    expect(byName(stage, 'crowd bodies')).toHaveLength(0);
    expect(stage.scene.meshes.filter((m) => m instanceof InstancedMesh)).toHaveLength(150);
    arena.dispose();
  });

  it('is deterministic: same seed, same crowd and dressing', () => {
    const a = build('cyber-city', 'lite');
    const b = build('cyber-city', 'lite');
    const places = (stage: Stage) =>
      byName(stage, 'crowd bodies')[0]!
        .thinInstanceGetWorldMatrices()
        .map((m) => m.getTranslation().asArray());
    expect(places(a.stage)).toEqual(places(b.stage));
    a.arena.dispose();
    b.arena.dispose();
  });
});

describe('mesh quantization and baked shade', () => {
  const byteLength = (buffer: VertexBuffer): number => {
    const data = buffer.getData();
    return data && 'byteLength' in data ? data.byteLength : 0;
  };
  it('quantizes normals/UVs/colours, positions stay Float32', () => {
    for (const arenaId of ['temple', 'cyber-city'] as const) {
      const { stage, arena } = build(arenaId, 'high');
      let actual = 0;
      let float32 = 0;
      let shaded = 0;
      for (const mesh of drawMeshes(stage)) {
        const geo = mesh.geometry!;
        const verts = mesh.getTotalVertices();
        expect(geo.getVertexBuffer('position')!.type).toBe(VertexBuffer.FLOAT);
        const normal = geo.getVertexBuffer('normal')!;
        expect(normal.type, mesh.name).toBe(VertexBuffer.BYTE);
        expect(normal.normalized).toBe(true);
        const uv = geo.getVertexBuffer('uv')!;
        expect(uv.type, mesh.name).toBe(VertexBuffer.SHORT);
        expect(uv.normalized).toBe(true);
        actual += byteLength(normal) + byteLength(uv);
        float32 += verts * (3 + 2) * 4;
        const colour = geo.getVertexBuffer('color');
        if (colour) {
          shaded++;
          expect(colour.type, mesh.name).toBe(VertexBuffer.BYTE);
          expect(colour.normalized).toBe(true);
          actual += byteLength(colour);
          float32 += verts * 4 * 4;
        }
      }
      // Vertex-colour baked shade exists (stands, pillars/skyline, crowd).
      expect(shaded).toBeGreaterThanOrEqual(4);
      // 3+4 (+4) bytes/vertex instead of 20 (+16): well under half.
      expect(actual).toBeLessThan(float32 * 0.45);
      arena.dispose();
    }
  });

  it('never uses Math.random: placement is seeded scatter', () => {
    const source = readFileSync(
      resolve(__dirname, '../../apps/web/src/games/motion-warriors/arena.ts'),
      'utf8',
    );
    expect(source).not.toContain('Math.random(');
    expect(source).toContain('scatter(');
  });
});
