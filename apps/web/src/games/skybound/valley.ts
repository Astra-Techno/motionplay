import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Material } from '@babylonjs/core/Materials/material';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { addDistanceLOD, lodTierScale, type Stage } from '@mp/game-kit';
import landUrl from './art/land.bin?url';
import rockUrl from './art/rock.webp';
import mossUrl from './art/moss.webp';
import barkUrl from './art/bark.webp';
import leavesUrl from './art/leaves.webp';
import waterUrl from './art/water.webp';
import fallUrl from './art/fall.webp';
import { readLand, type LandKind, type LandPart } from './land';
import { Breeze, MossyRock, Threads, RunningWater } from './surfaces';
import { airOver, type Air } from './air';

/** How far away (metres) the full pieces take over from the simple ones. */
const fullFrom = { high: 58, medium: 42, low: 26, lite: 22 } as const;
/** Pictures and light were made for each other at half brightness; this undoes the half. */
const bright = 3;

export function loadTexture(stage: Stage, url: string, sharp = 1) {
  const map = new Texture(url, stage.scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
  map.anisotropicFilteringLevel = stage.isLowDetail() ? 1 : sharp;
  return map;
}

export async function valley(stage: Stage, sky: Texture) {
  const { scene } = stage;
  const land = readLand(await (await fetch(landUrl)).arrayBuffer());
  // The light of the day is already in the corner colours, so nothing here needs a lamp.
  const unlit = (name: string, map: Texture) => {
    const m = new StandardMaterial(name, scene);
    m.disableLighting = true;
    m.emissiveColor.setAll(1);
    m.specularColor.setAll(0);
    m.diffuseTexture = map;
    return m;
  };
  const rock = unlit('Cracked rock', loadTexture(stage, rockUrl, 4));
  rock.diffuseTexture!.level = bright;
  const moss = loadTexture(stage, mossUrl, 4);
  new MossyRock(rock, moss);
  const bark = unlit('Bark', loadTexture(stage, barkUrl, 2));
  bark.diffuseTexture!.level = bright;
  const leaf = unlit('Leaves', loadTexture(stage, leavesUrl, 2));
  leaf.diffuseTexture!.level = bright;
  leaf.diffuseTexture!.hasAlpha = true;
  leaf.useAlphaFromDiffuseTexture = true;
  leaf.transparencyMode = Material.MATERIAL_ALPHATEST;
  leaf.alphaCutOff = 0.42;
  leaf.backFaceCulling = false;
  const wind = [new Breeze(leaf), new Breeze(bark)];
  for (const w of wind) w.strength = stage.reducedMotion ? 0 : 0.32;
  const pool = unlit('Water', loadTexture(stage, waterUrl, 4));
  pool.backFaceCulling = false;
  const water = new RunningWater(pool, sky);
  const fall = unlit('Falling water', loadTexture(stage, fallUrl, 2));
  fall.diffuseTexture!.hasAlpha = true;
  fall.useAlphaFromDiffuseTexture = true;
  fall.backFaceCulling = false;
  fall.disableDepthWrite = true;
  new Threads(fall);
  const materials: Record<LandKind, StandardMaterial> = {
    land: rock,
    wood: bark,
    leaves: leaf,
    water: pool,
    falls: fall,
  };
  function mesh(part: LandPart) {
    const m = new Mesh(`${part.kind} ${part.level} ${part.piece}`, scene);
    const data = new VertexData();
    data.positions = part.positions;
    data.uvs = part.uvs;
    data.colors = part.colors;
    data.indices = part.indices;
    data.applyToMesh(m);
    m.hasVertexAlpha = part.kind === 'falls';
    // Formal LOD on top of the near/far swap: far trees and falls drop out
    // entirely once fog has them, sooner on weaker tiers. Land and water
    // stay, so the gorge never opens a hole. On high the distance is past
    // the furthest section, so the picture is unchanged.
    if (part.level === 'far' && part.kind !== 'land' && part.kind !== 'water')
      addDistanceLOD(m, null, 140 * lodTierScale(stage.getTier()));
    m.material = materials[part.kind];
    m.isPickable = false;
    m.setEnabled(false);
    stage.glow.addExcludedMesh(m);
    return m;
  }
  const sections = Array.from({ length: land.pieces }, (_, piece) => {
    const pick = (level: 'near' | 'far') =>
      land.parts.filter((p) => p.piece === piece && p.level === level).map(mesh);
    return { shear: Matrix.Identity(), near: pick('near'), far: pick('far') };
  });
  const air: Air = airOver(stage, land);
  const length = land.span,
    count = land.pieces;
  return {
    water,
    pool: land.pool,
    /** Everything a mirror should show: all but the still water itself. */
    meshes: sections.flatMap((s) => [...s.near, ...s.far]).filter((m) => m.material !== pool),
    /** What shades the road: the near trees. */
    shady: sections
      .flatMap((s) => s.near)
      .filter((m) => m.material === leaf || m.material === bark),
    air,
    /** Day, sunset or moon: the colour every baked surface is tinted with. */
    setLight(tint: Color3) {
      for (const m of [rock, bark, leaf, fall]) m.emissiveColor.copyFrom(tint);
      water.light[0] = tint.r;
      water.light[1] = tint.g;
      water.light[2] = tint.b;
      air.setLight(tint);
    },
    update(distance: number, time: number, offset: (z: number) => number) {
      const span = length * count;
      const reach = fullFrom[stage.getTier()];
      for (let i = 0; i < sections.length; i++) {
        const section = sections[i]!;
        const z = ((i * length + span - (distance % span)) % span) - 16;
        // Neighbouring pieces share an edge, so both follow the bend with the same slant there.
        const start = offset(z - length * 0.5),
          end = offset(z + length * 0.5);
        section.shear.setRowFromFloats(2, (end - start) / length, 0, 1, 0);
        const seen = z > -14 && z < 104;
        const full = z < reach;
        for (const m of section.near) {
          m.setEnabled(seen && full);
          if (!seen || !full) continue;
          m.position.set((start + end) * 0.5, 0, z);
          m.setPreTransformMatrix(section.shear);
        }
        for (const m of section.far) {
          m.setEnabled(seen && !full);
          if (!seen || full) continue;
          m.position.set((start + end) * 0.5, 0, z);
          m.setPreTransformMatrix(section.shear);
        }
        air.place(i, (start + end) * 0.5, z, (end - start) / length, seen);
      }
      const slow = stage.reducedMotion ? 0.3 : 1;
      for (const w of wind) w.time = time;
      water.time = time * slow;
      (fall.diffuseTexture as Texture).vOffset = (time * 0.62 * slow) % 1;
      air.update(time);
    },
  };
}
