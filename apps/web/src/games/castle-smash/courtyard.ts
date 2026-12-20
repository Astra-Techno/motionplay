import { loadModel, type Stage } from '@mp/game-kit';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import '@babylonjs/core/Helpers/sceneHelpers';
import hdr from './assets/sky.hdr?url';
import diff from './assets/diff.jpg';
import normal from './assets/nor_gl.jpg';
import arm from './assets/arm.jpg';
import { gates } from './rules';
const props = import.meta.glob<string>('./assets/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
});
export async function courtyard(stage: Stage) {
  const { scene, keyLight } = stage;
  stage.usePerspective();
  stage.camera.minZ = 0.09;
  keyLight.direction.set(-0.58, -0.82, 0.56);
  keyLight.position.set(9, 15, -11);
  keyLight.diffuse.set(1, 0.86, 0.65);
  keyLight.intensity = 2.6;
  stage.shadows.bias = 0.0008;
  stage.shadows.normalBias = 0.022;
  stage.glow.intensity = 0.38;
  scene.ambientColor.set(0.12, 0.14, 0.23);
  scene.fogMode = 3;
  scene.fogStart = 11;
  scene.fogEnd = 48;
  scene.fogColor.set(0.72, 0.82, 0.95);
  const ip = scene.imageProcessingConfiguration;
  ip.toneMappingEnabled = true;
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  ip.exposure = 1.1;
  ip.vignetteEnabled = true;
  ip.vignetteWeight = 1.45;
  const sky = new Promise<void>((resolve, reject) => {
    scene.environmentTexture = new HDRCubeTexture(
      hdr,
      scene,
      128,
      false,
      true,
      false,
      true,
      resolve,
      (_, e) => reject(e),
    );
  });
  scene.environmentIntensity = 0.67;
  const sources = await Promise.all(
    Object.entries(props)
      .filter(([p]) => !p.includes('Knight'))
      .map(
        async ([path, url]) =>
          [path.split('/').pop()!.split('.')[0]!, await loadModel(scene, url)] as const,
      ),
  );
  const models = new Map(sources);
  await sky;
  scene.createDefaultSkybox(scene.environmentTexture!, true, 146, 0.015);
  function prop(
    parent: TransformNode,
    type: string,
    x: number,
    y: number,
    z: number,
    s = 1,
    angle = Math.PI,
  ) {
    const mesh = models.get(type)!.createInstance(type);
    mesh.parent = parent;
    mesh.position.set(x, y, z);
    mesh.scaling.setAll(s);
    mesh.rotation.y = angle;
    mesh.sourceMesh.receiveShadows = true;
    return mesh;
  }
  const paints = new Map<string, PBRMaterial>();
  function material(hex: string, metal = 0, glow = 0) {
    const id = hex + '-' + metal + '-' + glow;
    const found = paints.get(id);
    if (found) return found;
    const m = new PBRMaterial(id, scene);
    m.albedoColor = Color3.FromHexString(hex).toLinearSpace();
    m.roughness = metal ? 0.36 : 0.79;
    m.metallic = metal;
    m.emissiveColor = m.albedoColor.scale(glow);
    paints.set(id, m);
    return m;
  }
  const ground = B.CreateGround('flagstones', { width: 22, height: 22 }, scene);
  const stone = material('#d7d1c9');
  function tile(url: string) {
    const tex = new Texture(url, scene);
    tex.uScale = tex.vScale = 6;
    tex.anisotropicFilteringLevel = 4;
    return tex;
  }
  stone.albedoTexture = tile(diff);
  stone.bumpTexture = tile(normal);
  stone.bumpTexture.level = 0.63;
  stone.metallicTexture = tile(arm);
  stone.useRoughnessFromMetallicTextureGreen = true;
  stone.useRoughnessFromMetallicTextureAlpha = false;
  stone.useAmbientOcclusionFromMetallicTextureRed = true;
  ground.material = stone;
  ground.receiveShadows = true;
  const boxSources = new Map<PBRMaterial, ReturnType<typeof B.CreateBox>>();
  function box(
    parent: TransformNode,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: PBRMaterial,
  ) {
    let base = boxSources.get(m);
    if (!base) {
      base = B.CreateBox('stone', {}, scene);
      base.material = m;
      base.isVisible = false;
      boxSources.set(m, base);
    }
    const b = base.createInstance('masonry');
    b.parent = parent;
    b.scaling.set(w, h, d);
    b.position.set(x, y, z);
    base.receiveShadows = true;
    return b;
  }
  const gold = material('#f5ad42', 0.56),
    slate = material('#454964'),
    ivory = material('#d7c8b5');
  const flames: ReturnType<typeof B.CreateSphere>[] = [];
  const rooms = gates.map((gate, index) => {
    const root = new TransformNode(gate.name, scene);
    root.rotation.y = (index * Math.PI) / 2;
    const accent = material(gate.color, 0.34, 0.5);
    const cloth = material(['#902038', '#154278', '#482866', '#652153'][index]!);
    box(root, 0, 0.018, 4.95, 3.68, 0.032, 6.5, cloth);
    for (const s of [-1, 1]) {
      box(root, s * 1.71, 0.04, 4.95, 0.056, 0.01, 6.47, gold);
      box(root, s * 1.56, 0.04, 4.95, 0.024, 0.01, 6.47, gold);
      for (let j = 0; j < 9; j++)
        box(root, s * 1.63, 0.045, 2 + j * 0.69, 0.09, 0.01, 0.09, gold).rotation.y = 0.785;
      const x = s * 5.6;
      prop(root, 'wall_archedwindow_open', x, 0, 8, 1.26);
      prop(root, 'wall_archedwindow_open', x, 5, 8, 1.26);
      prop(root, 'pillar_decorated', s * 3.18, 0, 7.64, 1.48);

      prop(root, 'wall', s * 7.96, 0, 8, 1.26, Math.PI / 4);
      prop(root, 'torch_lit', s * 3.15, 2.52, 5.93, 1.3);
      prop(root, 'barrier_column', s * 5.67, 0, 5.98, 0.91);
      prop(root, 'barrel_large_decorated', s * 4.54, 0, 4.82, 0.51);

      prop(root, 'rubble_half', s * 5.89, 0, 3.15, 0.31, (s * Math.PI) / 2);
      prop(root, 'stairs_wide', s * 5.52, -0.25, 7.28, 0.5);
      box(root, s * 3.1, 1.08, 5.94, 0.65, 2.16, 0.62, slate);
      for (const y of [0.17, 1.89, 2.16]) box(root, s * 3.1, y, 5.94, 0.79, 0.14, 0.76, gold);
      const fire = B.CreateSphere('torchlight', { diameter: 0.4, segments: 8 }, scene);
      fire.parent = root;
      fire.position.set(s * 3.15, 3.06, 5.93);
      fire.material = material('#ff961d', 0, 4);
      flames.push(fire);
      for (let j = 0; j < 3; j++) {
        const z = 15 + j * 3;
        const tower = B.CreateCylinder(
          'turret',
          { diameter: 4.6, height: 15 + j * 3, tessellation: 10 },
          scene,
        );
        tower.parent = root;
        tower.position.set(s * (4 + j * 4), 1, z);
        tower.material = ivory;
        const roof = B.CreateCylinder(
          'spire',
          { diameterBottom: 5.2, diameterTop: 0.1, height: 6, tessellation: 10 },
          scene,
        );
        roof.parent = root;
        roof.position.set(s * (4 + j * 4), 11.5 + j * 1.5, z);
        roof.material = cloth;
      }
    }
    prop(root, 'wall_arched', 0, 4.9, 8, 1);
    box(root, 0, 0.15, 7.7, 3, 0.3, 1.9, slate);
    box(root, 0, 0.32, 7.7, 3.08, 0.06, 1.95, gold);
    prop(root, 'trunk_large_A', 0, 0.36, 7.7, 1, Math.PI);
    for (const s of [-1, 1]) prop(root, 'banner_patternA_red', s * 3.29, 3.14, 5.85, 0.71, 0);
    box(root, 0, 6.48, 8, 8.92, 0.53, 1.82, slate);
    box(root, 0, 6.2, 7.08, 8.92, 0.086, 0.14, gold);
    for (let j = -3; j <= 3; j++) box(root, j * 1.23, 7.07, 8, 0.76, 0.88, 1.56, slate);
    prop(root, 'sword_shield_gold', 0, 5.68, 7.02, 1.15, Math.PI);
    for (let j = 0; j < 13; j++) {
      const a = ((j + 0.5) * Math.PI) / 13;
      const rock = box(
        root,
        2.48 * Math.cos(a),
        2.58 + 2.48 * Math.sin(a),
        6.84,
        0.55,
        j === 6 ? 0.91 : 0.57,
        0.82,
        j === 6 ? gold : ivory,
      );
      rock.rotation.z = a - Math.PI / 2;
    }
    for (const s of [-1, 1])
      for (let j = 0; j < 4; j++)
        box(root, s * 2.48, 0.33 + j * 0.655, 6.84, 0.57, 0.625, 0.82, ivory);
    prop(root, 'floor_tile_large', 0, 0.035, 8.86, 1);
    box(root, 0, 1.75, 9.68, 5.5, 6.5, 0.55, slate);
    for (let j = -3; j <= 3; j++) box(root, j * 0.62, 2.4, 9.37, 0.08, 4.8, 0.09, accent);
    return root;
  });
  const lights = [-1, 1].map((s) => {
    const l = new PointLight('brazier', new Vector3(s * 3, 3, 5.1), scene);
    l.range = 6;
    l.diffuse.set(1, 0.38, 0.08);
    l.intensity = 12;
    return l;
  });
  function update(time: number, yaw: number) {
    const a = (Math.round(yaw / (Math.PI / 2)) * Math.PI) / 2;
    for (const [i, l] of lights.entries()) {
      const x = i === 0 ? -3 : 3;
      l.position.set(Math.cos(a) * x + Math.sin(a) * 5.1, 3, Math.cos(a) * 5.1 - Math.sin(a) * x);
      l.intensity = 14 + 2 * Math.sin(time * 9 + i);
    }
    flames.forEach((f, i) => {
      f.scaling.y = 1.45 + 0.28 * Math.sin(time * 12 + i);
      f.rotation.z = 0.16 * Math.sin(time * 7 + i);
    });
  }
  return { rooms, material, update };
}
