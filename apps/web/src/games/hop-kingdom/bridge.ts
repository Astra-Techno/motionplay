import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Stage } from '@mp/game-kit';
import landscape from './art/valley.png';
import stoneMap from '../castle-smash/assets/diff.jpg';
import normals from '../castle-smash/assets/nor_gl.jpg';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import world from './art/world.glb?url';
type Model =
  | 'wind-arch'
  | 'arrow'
  | 'star'
  | 'crown-coin'
  | 'jade-pipe'
  | 'star-cube'
  | 'victory-bell'
  | 'star-berry'
  | 'pin'
  | 'causeway'
  | 'lantern'
  | 'arch'
  | 'turret'
  | 'grove'
  | 'cloud';
export async function bridge(stage: Stage) {
  const { scene, camera, keyLight } = stage;
  stage.usePerspective();
  camera.position.set(0, 3.59, -6.9);
  camera.setTarget(new Vector3(0, 1.87, 3.85));
  camera.fov = 0.824;
  scene.clearColor.set(0.4, 0.81, 1, 1);
  scene.fogMode = 3;
  scene.fogStart = 20;
  scene.fogEnd = 76;
  scene.fogColor.set(0.54, 0.8, 1);
  keyLight.direction.set(-0.64, -0.91, 0.42);
  keyLight.position.set(8, 12, -4);
  keyLight.diffuse.set(1, 0.88, 0.76);
  keyLight.intensity = 1.06;
  stage.shadows.bias = 0.0009;
  stage.shadows.normalBias = 0.016;
  stage.glow.intensity = 0.38;
  function paint(name: string, color: string, glow = 0) {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromHexString(color);
    m.specularColor.setAll(0.105);
    m.emissiveColor = m.diffuseColor.scale(glow);
    return m;
  }
  const sky = B.CreatePlane('clouds', { width: 118, height: 73 }, scene);
  sky.position.set(0, -6, 62);
  sky.applyFog = false;
  const blue = paint('sky', '#ffffff');
  blue.disableLighting = true;
  blue.diffuseColor.setAll(0);
  blue.specularColor.setAll(0);
  const tex = new Texture(landscape, scene);
  blue.emissiveTexture = tex;
  blue.emissiveColor.setAll(0);
  sky.material = blue;

  const data = await LoadAssetContainerAsync(world, scene, { pluginExtension: '.glb' });
  data.addAllToScene();
  const signal = paint('enchanted', '#ffffff');
  signal.emissiveColor.set(0.28, 0.52, 0.31);
  const vapor = paint('vapor', '#ffffff');
  vapor.emissiveColor.setAll(0.33);
  const sources = new Map<string, Mesh>();
  const stone = paint('masonry', '#ffffff');
  const paving = new Texture(stoneMap, scene);
  paving.uScale = paving.vScale = 0.42;
  paving.level = 1.68;
  stone.diffuseTexture = paving;
  const bump = new Texture(normals, scene);
  bump.uScale = bump.vScale = 0.42;
  bump.level = 0.1;
  stone.bumpTexture = bump;
  const enamel = paint('polished', '#ffffff');
  enamel.specularColor.setAll(0.58);
  enamel.specularPower = 43;
  const nature = paint('hills', '#91c9af');
  nature.specularColor.setAll(0.012);
  const treasure = paint('treasure', '#ffffff');
  treasure.specularColor.setAll(0.82);
  treasure.specularPower = 32;
  treasure.emissiveColor.set(0.19, 0.075, 0.003);
  for (const m of data.meshes) {
    if (!(m instanceof Mesh) || !m.getTotalVertices()) continue;
    m.parent = null;
    m.rotationQuaternion = null;
    m.isVisible = false;
    m.hasVertexAlpha = false;
    m.material =
      m.name === 'cloud'
        ? vapor
        : ['wind-arch', 'arrow', 'star'].includes(m.name)
          ? signal
          : ['arch', 'causeway', 'turret'].includes(m.name)
            ? stone
            : m.name === 'grove'
              ? nature
              : ['victory-bell', 'crown-coin', 'star-cube'].includes(m.name)
                ? treasure
                : enamel;
    const colors = m.getVerticesData(VertexBuffer.ColorKind);
    if (!colors) throw Error('Missing palette on ' + m.name);
    // GLB stores linear RGB. The kit's StandardMaterial consumes display-space colors.
    for (let j = 0; j < colors.length; j++)
      if (j % 4 !== 3) colors[j] = Math.pow(colors[j]!, 1 / 2.2);
    m.setVerticesData(VertexBuffer.ColorKind, colors);
    m.receiveShadows = m.name === 'causeway';
    sources.set(m.name, m);
  }
  function create(
    name: Model,
    parent: TransformNode | null = null,
    x = 0,
    y = 0,
    z = 0,
    scale = 1,
  ) {
    const mesh = sources.get(name);
    if (!mesh) throw Error('Missing Hop Kingdom asset ' + name);
    const instance = mesh.createInstance(name);
    instance.parent = parent;
    instance.position.set(x, y, z);
    instance.scaling.setAll(scale);
    return instance;
  }
  const gate = new TransformNode('castle', scene);
  create('arch', gate);
  for (const s of [-1, 1]) {
    create('turret', gate, s * 6.4, -0.35, 1.75, 1.14);
    create('turret', gate, s * 11.43, -2.4, 4.3, 0.99);
  }
  const rows = Array.from({ length: 8 }, (_, i) => {
    const row = create('causeway');
    if (i % 2 === 0)
      for (const side of [-1, 1]) {
        const post = create('lantern', row, side * 4.41, 1.24, 0.667, 0.84);
        if (side < 0) post.rotation.y = Math.PI;
      }
    return row;
  });
  const groves = Array.from({ length: 6 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const grove = create(
      'grove',
      null,
      side * (13 + (i % 3) * 1.4),
      -7.7 - (i % 4) * 0.62,
      0,
      0.75 + (i % 3) * 0.08,
    );
    grove.rotation.y = i * 2.21;
    return grove;
  });
  const forts = [-1, 1].map((s) => create('turret', null, s * 13, -6, 0, 0.8));
  function update(t: number, finish: number, road: number, shake: number, fov: number) {
    sky.scaling.x = Math.max(1, scene.getEngine().getAspectRatio(camera) * 0.57);
    rows.forEach((row, i) => (row.position.z = ((i * 8 + 64 - ((road * 7) % 64)) % 64) - 11));
    groves.forEach((g, i) => (g.position.z = ((i * 10 + 60 - ((road * 3.2) % 60)) % 60) - 10));
    forts.forEach((f, i) => (f.position.z = ((i * 27 + 54 - ((road * 4.1) % 54)) % 54) - 9));
    gate.position.z = 22 + Math.max(0, 1 - t / 70) * 10 - finish * 19;
    const approach = stage.reducedMotion ? 0 : finish;
    // Only retain the distant skyline during the final approach.
    for (const f of forts) f.setEnabled(finish === 0);

    camera.fov = 0.824 + fov;
    camera.position.x = shake;
    camera.position.y = shake * 0.63 + 3.59 - 0.68 * approach;
    camera.setTarget(new Vector3(0, 1.87 + 0.38 * approach, 3.85));
  }
  return { update, paint, gate, create };
}
