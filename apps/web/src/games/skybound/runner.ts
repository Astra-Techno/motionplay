import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Stage } from '@mp/game-kit';
import { back, bones, moves, mul, parents, type Build, type Doing, type Quat } from './moves';
import { loadTexture } from './valley';
import { Breeze } from './surfaces';
import recorded from './art/run.json';
import url from './art/runner.glb?url';
import look from './art/runner.webp';
import lookSmall from './art/runner-small.webp';

/** A person: one skinned mesh in two parts (solid, and cut-out hair). Local +Z follows the route,
 * origin at the soles. Made by scripts/skybound/person.py. */
export async function runner(stage: Stage) {
  const { scene } = stage;
  const data = await LoadAssetContainerAsync(url, scene, { pluginExtension: '.glb' });
  data.addAllToScene();
  const root = new TransformNode('skybound runner', scene);
  for (const node of data.rootNodes) (node as TransformNode).parent = root;
  const map = loadTexture(stage, stage.isLowDetail() ? lookSmall : look, 4);
  map.hasAlpha = false;
  const solid = new StandardMaterial('Runner', scene);
  solid.diffuseTexture = map;
  solid.diffuseColor.setAll(1.65);
  solid.emissiveColor.set(0.27, 0.23, 0.2); // light thrown back by the sunny boards
  solid.specularColor.setAll(0.07);
  solid.specularPower = 22;
  const cutout = solid.clone('Runner hair');
  const hairMap = loadTexture(stage, stage.isLowDetail() ? lookSmall : look, 4);
  hairMap.hasAlpha = true;
  cutout.diffuseTexture = hairMap;
  cutout.useAlphaFromDiffuseTexture = true;
  cutout.transparencyMode = Material.MATERIAL_ALPHATEST;
  cutout.alphaCutOff = 0.45;
  cutout.backFaceCulling = false;
  cutout.specularColor.setAll(0.16);
  // The hem of the shirt flutters while he moves.
  const cloth = new Breeze(solid);
  cloth.strength = 0;
  let shade: Mesh | null = null;
  for (const m of data.meshes) {
    if (!(m instanceof Mesh) || !m.getTotalVertices()) continue;
    m.alwaysSelectAsActiveMesh = true;
    m.isPickable = false;
    if (m.name === 'Runner shade') {
      shade = m;
      m.setEnabled(false);
      continue;
    }
    m.hasVertexAlpha = false;
    m.material = m.name === 'Runner cutout' ? cutout : solid;
    stage.addShadowCaster(m);
  }
  if (!shade) throw new Error('The runner has no shadow shape');

  // The modelled stance has arms and legs apart; the moves start from a soldier's stance.
  const rest = recorded.rest as unknown as Quat[];
  const nodes = bones.map((name, i) => {
    const node = data.transformNodes.find((it) => it.name === name);
    if (!node) throw new Error('Missing runner bone ' + name);
    node.rotationQuaternion = new Quaternion();
    const parent = parents[i]!;
    return { node, before: parent < 0 ? null : back(rest[parent]!), after: rest[i]! };
  });
  const pose = moves(recorded, recorded as unknown as Build);
  function move(doing: Doing) {
    cloth.time = doing.time * 6.5;
    cloth.strength = stage.reducedMotion ? 0 : 0.002 + 0.014 * Math.min(1, doing.speed / 10);
    const { turns, hips } = pose(doing);
    nodes.forEach(({ node, before, after }, i) => {
      const own = mul(turns[i]!, after);
      const q = before ? mul(before, own) : own;
      node.rotationQuaternion!.set(q[0], q[1], q[2], q[3]);
    });
    nodes[0]!.node.position.set(...hips);
  }
  move({ stride: 0, speed: 0, lean: 0, air: 0, slide: 0, crash: 0, time: 0 });
  return { root, move, shade };
}
