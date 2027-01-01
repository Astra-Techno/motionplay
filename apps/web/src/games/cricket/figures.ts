/**
 * The real-looking people and their gear, made by scripts/cricket/people/: loads them, dresses them in
 * their pictures and moves their bones. How they move is worked out in `strokes.ts`, `acting.ts` and
 * `people.ts`; how a man stands on the field is a root (x, z, yaw) and a turn for each bone.
 *
 * One picture per man (a trim sheet: skin, kit and hair in one atlas, shared by his solid and
 * cut-out parts through Babylon's texture cache), one picture for the whole fielding side, and
 * one small picture for bat, stumps and ball together. A weak chip loads the small pictures.
 * The five fielders are clones sharing geometry and material but never a skeleton: each moves
 * by himself, so instancing them would freeze five men into one pose.
 */
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Node } from '@babylonjs/core/node';
import { addDistanceLOD, lodTierScale, type Stage } from '@mp/game-kit';
import { drawn } from './acting';
import { back, bones, mul, parents, type Build, type Posed, type Quat } from './body';
import bodies from './art/bodies.json';
import batterUrl from './art/batter.glb?url';
import batterLook from './art/batter.webp';
import batterSmall from './art/batter-small.webp';
import teamUrl from './art/team.glb?url';
import teamLook from './art/team.webp';
import teamSmall from './art/team-small.webp';
import umpireUrl from './art/umpire.glb?url';
import umpireLook from './art/umpire.webp';
import umpireSmall from './art/umpire-small.webp';
import gearUrl from './art/gear.glb?url';
import gearLook from './art/gear.webp';

export type Who = keyof typeof bodies;
export const buildOf = (who: Who): Build => bodies[who] as unknown as Build;

export interface Root {
  readonly x: number;
  readonly z: number;
  /** Radians round y: 0 looks away from us. */
  readonly yaw: number;
}
export interface Man {
  readonly root: TransformNode;
  readonly build: Build;
  /** A light version of him, for his shadows. */
  readonly shade: Mesh;
  set(pose: Posed, at: Root): void;
}

/** Everybody has the same bones, and a rest that turns the modelled stance into a soldier's. */
function movable(who: Who, root: TransformNode, nodes: readonly Node[], shade: Mesh): Man {
  const rest = bodies[who].rest as unknown as Quat[];
  root.scaling.setAll(drawn);
  const joints = bones.map((name, i) => {
    const node = nodes.find((n) => n.name === name) as TransformNode | undefined;
    if (!node) throw new Error(`cricket: ${who} has no bone ${name}`);
    node.rotationQuaternion = new Quaternion();
    const parent = parents[i]!;
    return { node, before: parent < 0 ? null : back(rest[parent]!), after: rest[i]! };
  });
  return {
    root,
    build: buildOf(who),
    shade,
    set({ turns, hips }, at) {
      joints.forEach(({ node, before, after }, i) => {
        const own = mul(turns[i]!, after);
        const q = before ? mul(before, own) : own;
        node.rotationQuaternion!.set(q[0], q[1], q[2], q[3]);
      });
      joints[0]!.node.position.set(hips[0], hips[1], hips[2]);
      root.position.set(at.x, 0, at.z);
      root.rotation.y = at.yaw;
    },
  };
}

/** Where the files come from: tests read them from the disk. */
export type Loads = (url: string) => string | ArrayBufferView;

export async function figuresIn(stage: Stage, from: Loads = (url) => url) {
  const { scene } = stage;
  const low = stage.isLowDetail();
  const made: { dispose(): void }[] = [];
  const load = async (url: string) => {
    const data = await LoadAssetContainerAsync(from(url), scene, { pluginExtension: '.glb' });
    made.push(data);
    return data;
  };
  const [batterData, teamData, umpireData, gearData] = await Promise.all(
    [batterUrl, teamUrl, umpireUrl, gearUrl].map(load),
  );

  function cloth(name: string, url: string, cut = false) {
    const map = new Texture(url, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
    map.anisotropicFilteringLevel = low ? 1 : 4;
    const m = new StandardMaterial('cr ' + name, scene);
    m.diffuseTexture = map;
    m.specularColor.setAll(0.05);
    m.specularPower = 20;
    map.hasAlpha = cut;
    if (cut) {
      m.useAlphaFromDiffuseTexture = true;
      m.transparencyMode = Material.MATERIAL_ALPHATEST;
      m.alphaCutOff = 0.45;
      m.backFaceCulling = false;
      m.specularColor.setAll(0.12);
    }
    made.push(m, map);
    return m;
  }
  const looks = (name: string, url: string) => ({
    solid: cloth(name, url),
    cutout: cloth(name + ' hair', url, true),
  });
  function wear(meshes: readonly Node[], look: ReturnType<typeof looks>, rigid = false): void {
    for (const m of meshes) {
      if (!(m instanceof Mesh) || !m.getTotalVertices()) continue;
      m.isPickable = false;
      // A skinned man's bounds are his rest pose and do not follow his bones, so frustum
      // culling could cut off a raised arm: he stays always-active. Rigid gear's bounds are
      // true wherever it is carried, so the bat, ball and stumps cull normally.
      m.alwaysSelectAsActiveMesh = !rigid;
      m.hasVertexAlpha = false;
      m.material = /cutout/.test(m.name) ? look.cutout : look.solid;
      if (/shade/.test(m.name)) m.isVisible = false;
    }
  }
  const named = (meshes: readonly Node[], name: string): Mesh => {
    const m = meshes.find((q) => q.name === name && q instanceof Mesh && q.getTotalVertices() > 0);
    if (!m) throw new Error('cricket: no part ' + name);
    return m as Mesh;
  };
  const under = (name: string, roots: readonly Node[]) => {
    const root = new TransformNode('cr ' + name, scene);
    for (const r of roots) r.parent = root;
    return root;
  };
  function single(who: Who, name: string, data: AssetContainer, look: ReturnType<typeof looks>) {
    data.addAllToScene();
    wear(data.meshes, look);
    const shade = named(data.meshes, `${name} shade`);
    return movable(who, under(who, data.rootNodes), data.transformNodes, shade);
  }

  const batter = single(
    'batter',
    'Batter',
    batterData!,
    looks('batter', low ? batterSmall : batterLook),
  );
  const umpire = single(
    'umpire',
    'Umpire',
    umpireData!,
    looks('umpire', low ? umpireSmall : umpireLook),
  );
  // One picture for the whole fielding side: the bowler himself, and five lighter men in caps.
  const kit = looks('team', low ? teamSmall : teamLook);
  const fielders = Array.from({ length: 5 }, (_, i) => {
    const copy = teamData!.instantiateModelsToScene((name) => name, false, {
      doNotInstantiate: true,
      predicate: (n) => !(n instanceof Mesh && /^Bowler/.test(n.name)),
    });
    made.push(copy);
    const all = copy.rootNodes.flatMap((n) => [n, ...n.getDescendants()]);
    wear(all, kit);
    const shade = named(all, 'Fielder shade');
    return movable('bowler', under(`fielder ${i}`, copy.rootNodes), all, shade);
  });
  const bowler = single('bowler', 'Bowler', teamData!, kit);
  for (const m of teamData!.meshes) if (/^Fielder/.test(m.name)) m.setEnabled(false);
  // Level of detail on a weak chip: the bowler and umpire stand some twenty units away, where
  // their cut-out hair is a few pixels of alpha test. Beyond a tier-scaled distance it is not
  // drawn at all (two fewer drawing calls); the batter, who copies the player up close, keeps
  // his at every tier, and nobody's solid body ever drops out.
  if (low) {
    const beyond = 26 * lodTierScale(stage.getTier());
    for (const man of [bowler, umpire])
      for (const m of man.root.getChildMeshes())
        if (/cutout/.test(m.name)) addDistanceLOD(m as Mesh, null, beyond);
  }

  // ---- The bat, the stumps and the ball share one small picture.
  gearData!.addAllToScene();
  const gear = cloth('gear', gearLook);
  gear.specularColor.setAll(0.14);
  gear.specularPower = 34;
  wear(gearData!.meshes, { solid: gear, cutout: gear }, true);
  const alone = (name: string): TransformNode => {
    const root = new TransformNode('cr ' + name.toLowerCase(), scene);
    const part = named(gearData!.meshes, name);
    // The loader turns the whole file round for Babylon; every piece keeps that turn.
    const turn = new TransformNode('cr turned ' + name, scene);
    const file = gearData!.rootNodes[0] as TransformNode;
    turn.rotationQuaternion = file.rotationQuaternion?.clone() ?? null;
    turn.scaling.copyFrom(file.scaling);
    turn.parent = root;
    part.parent = turn;
    return root;
  };
  return {
    batter,
    bowler,
    umpire,
    fielders,
    bat: alone('Bat'),
    stumps: alone('Stumps'),
    ball: alone('Ball'),
    part: (name: 'Bat' | 'Stumps' | 'Ball') => named(gearData!.meshes, name),
    dispose() {
      for (const m of made.reverse()) m.dispose();
    },
  };
}
