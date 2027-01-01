/**
 * The obstacles and the coins. The stone guardian, the log and the gate are light meshes that share
 * one picture (a trim sheet: every part's UVs land in its own region of props.webp, so one
 * material and one texture serve the whole set); their stone, wood, paint and light were
 * worked out ahead (scripts/skybound/props.py),
 * so they need no lamp here. Shadows on the bridge are small painted sheets, for devices without
 * live ones. Only the coins, which turn, are lit in the game.
 */
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { addDistanceLOD, freezeStatic, lodTierScale, type Stage } from '@mp/game-kit';
import { loadTexture } from './valley';
import url from './art/props.glb?url';
import look from './art/props.webp';
import lookSmall from './art/props-small.webp';
import shadeUrl from './art/props-shade.webp';
import coinUrl from './art/coin.webp';
import reliefUrl from './art/coin-relief.webp';
import giltUrl from './art/gilt.webp';

export async function props(stage: Stage) {
  const { scene } = stage;
  const data = await LoadAssetContainerAsync(url, scene, { pluginExtension: '.glb' });
  data.addAllToScene();
  const worn = new StandardMaterial('Stone and wood', scene);
  worn.disableLighting = true;
  worn.specularColor.setAll(0);
  worn.diffuseTexture = loadTexture(stage, stage.isLowDetail() ? lookSmall : look, 4);
  // The backs were left out, so the sun has to see the fronts from behind as well.
  worn.backFaceCulling = false;
  const shade = new StandardMaterial('Shade of the blocks', scene);
  shade.disableLighting = true;
  shade.emissiveColor.set(0.035, 0.04, 0.075);
  shade.specularColor.setAll(0);
  shade.disableDepthWrite = true;
  shade.backFaceCulling = false;
  const dark = loadTexture(stage, shadeUrl);
  dark.getAlphaFromRGB = true;
  dark.wrapU = dark.wrapV = Texture.CLAMP_ADDRESSMODE;
  shade.opacityTexture = dark;
  const parts = new Map<string, Mesh>();
  for (const m of data.meshes) {
    if (!(m instanceof Mesh) || !m.getTotalVertices()) continue;
    m.parent = null;
    m.material = m.name.startsWith('shade') ? shade : worn;
    m.isPickable = false;
    m.isVisible = false;
    parts.set(m.name, m);
  }
  const gold = new StandardMaterial('Gold', scene);
  gold.diffuseTexture = loadTexture(stage, coinUrl, 4);
  if (!stage.isLowDetail()) gold.bumpTexture = loadTexture(stage, reliefUrl, 4);
  const sky = loadTexture(stage, giltUrl);
  sky.coordinatesMode = Texture.SPHERICAL_MODE;
  gold.reflectionTexture = sky;
  // Without the relief the mirror would wash the sun off the coin.
  sky.level = stage.isLowDetail() ? 0.22 : 0.55;
  gold.specularColor.set(1, 0.83, 0.42);
  gold.specularPower = 40;
  const coin = coinMesh(stage);
  coin.material = gold;
  // Level of detail, tier-scaled: painted shade sheets and coins drop out
  // once fog and size make them invisible (past the draw window on high,
  // so only weaker tiers change). Obstacle bodies and their arrows are
  // gameplay cues and never LOD out. LOD is per instance, so each copy
  // decides by its own distance.
  const scale = lodTierScale(stage.getTier());
  addDistanceLOD(coin, null, 112 * scale);
  for (const [name, mesh] of parts)
    if (name.startsWith('shade')) addDistanceLOD(mesh, null, 92 * scale);
  // The sources never move (their instances do): freeze them so nothing
  // recomputes their matrices or bounding info per frame.
  freezeStatic([...parts.values(), coin]);
  return {
    part(name: string) {
      const mesh = parts.get(name);
      if (!mesh) throw new Error('Missing obstacle part ' + name);
      return mesh;
    },
    coin,
    /** The colour of the day on everything, how strong the sun's shadows are, and night, 0 to 1. */
    setLight(tint: Color3, sun: number, night: number) {
      // At night the lanterns warm what stands on the bridge, so it stays as easy to see.
      worn.emissiveColor.set(
        tint.r * 1.25 + 0.44 * night,
        tint.g * 1.25 + 0.2 * night,
        tint.b * 1.25 - 0.12 * night,
      );
      shade.alpha = 0.92 * sun;
      gold.emissiveColor.setAll((stage.isLowDetail() ? 0.62 : 0.4) + 0.18 * night);
    },
  };
}

/** A thick round piece with a raised rim, the same picture on both faces. */
function coinMesh(stage: Stage) {
  const radius = 0.32,
    count = stage.isLowDetail() ? 20 : 28;
  // Radius and half thickness, from the middle to the edge; the last one is the rim's belt.
  const rings = [
    [0, 0.034, 0, 1],
    [0.262, 0.032, 0, 1],
    [0.282, 0.043, 0, 1],
    [0.305, 0.043, 0.35, 0.94],
    [0.32, 0.03, 1, 0.25],
  ] as const;
  const positions: number[] = [],
    normals: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  for (const side of [-1, 1]) {
    const first = positions.length / 3;
    for (const [r, z, out, face] of rings)
      for (let i = 0; i <= count; i++) {
        const a = (i / count) * Math.PI * 2;
        const c = Math.cos(a),
          s = Math.sin(a);
        const n = Math.hypot(out, face);
        positions.push(c * r, s * r, side * z);
        normals.push((c * out) / n, (s * out) / n, (side * face) / n);
        uvs.push(0.5 - (side * c * r) / radius / 2.03, 0.5 + (s * r) / radius / 2.03);
      }
    const row = count + 1;
    for (let k = 0; k < rings.length - 1; k++)
      for (let i = 0; i < count; i++) {
        const a = first + k * row + i,
          b = a + 1,
          c = a + row,
          d = c + 1;
        if (side < 0) indices.push(a, c, d, a, d, b);
        else indices.push(a, d, c, a, b, d);
      }
  }
  const row = count + 1;
  const front = (rings.length - 1) * row,
    rear = positions.length / 3 - row;
  for (let i = 0; i < count; i++)
    indices.push(front + i, rear + i, rear + i + 1, front + i, rear + i + 1, front + i + 1);
  const mesh = new Mesh('sun coin', stage.scene);
  const data = new VertexData();
  data.positions = positions;
  data.normals = normals;
  data.uvs = uvs;
  data.indices = indices;
  data.applyToMesh(mesh);
  mesh.isVisible = false;
  mesh.isPickable = false;
  return mesh;
}
