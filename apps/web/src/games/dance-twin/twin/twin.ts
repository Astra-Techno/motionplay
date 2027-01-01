/**
 * The Dance Twin on the screen: its meshes, colours and face, moved by a `Puppet`. It knows no
 * stage, lights or game, so the same twin can stand on a stage or over a camera picture.
 */
import { Bone } from '@babylonjs/core/Bones/bone';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Space } from '@babylonjs/core/Maths/math.axis';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { trimRect } from '@mp/game-kit';
import { Expression, eyes, mouths, type FaceNow } from './face';
import { hairColours, hairStyles, outfits, skinColours, usualLook, type Look } from './look';
import { MATERIALS, type MaterialName, type TwinModel } from './model';
import { Puppet, type PuppetFrame } from './puppet';

export interface TwinPictures {
  /** The sheet of eyes and mouths. */
  readonly face: BaseTexture;
  readonly knit: BaseTexture;
}
export interface TwinFrame extends PuppetFrame {
  /** 0 calm to 1 beaming; left out, the twin smiles more the more it moves. */
  readonly joy?: number;
  /** While it speaks: how far the mouth is open, 0 to 1. */
  readonly talk?: number;
}

export interface Twin {
  /** Place, turn and size of the whole twin; origin at the soles, it faces +z. */
  readonly root: TransformNode;
  readonly meshes: readonly Mesh[];
  /** How much it moves, 0 to 1. */
  readonly energy: number;
  /** How high its hips are, in its own metres. */
  readonly hipHeight: number;
  update(frame: TwinFrame): void;
  wear(look: Look): void;
  dispose(): void;
}

/** How each surface takes light: glow of its own colour, shine and its width, light on the edge. */
const surfaces: Readonly<
  Record<MaterialName, { glow: number; shine: number; width: number; edge: number }>
> = {
  skin: { glow: 0.16, shine: 0.13, width: 18, edge: 0.34 },
  hair: { glow: 0.1, shine: 0.34, width: 30, edge: 0.42 },
  jumper: { glow: 0.12, shine: 0.03, width: 8, edge: 0.38 },
  trim: { glow: 0.12, shine: 0.03, width: 8, edge: 0.38 },
  joggers: { glow: 0.12, shine: 0.03, width: 8, edge: 0.34 },
  shoes: { glow: 0.14, shine: 0.22, width: 40, edge: 0.25 },
  phones: { glow: 0.16, shine: 0.7, width: 70, edge: 0.4 },
  face: { glow: 0.22, shine: 0.1, width: 60, edge: 0 },
};

export function createTwin(scene: Scene, model: TwinModel, pictures: TwinPictures): Twin {
  const root = new TransformNode('twin', scene);
  const skeleton = new Skeleton('twin', 'twin', scene);
  const bones = new Map<string, { bone: Bone; at: Vector3 }>();
  for (const b of model.bones) {
    const parent = b.parent === null ? null : model.bones.find((o) => o.name === b.parent)!;
    const at = new Vector3(...b.at).subtract(new Vector3(...(parent?.at ?? [0, 0, 0])));
    const bone = new Bone(
      b.name,
      skeleton,
      parent && bones.get(parent.name)!.bone,
      Matrix.Translation(at.x, at.y, at.z),
    );
    bones.set(b.name, { bone, at });
  }

  const paint = Object.fromEntries(
    MATERIALS.map((name) => {
      const { shine, width, edge } = surfaces[name];
      const m = new StandardMaterial('twin ' + name, scene);
      m.specularColor.setAll(shine);
      m.specularPower = width;
      m.maxSimultaneousLights = 4;
      if (edge > 0) {
        const rim = new FresnelParameters();
        rim.bias = 0.1;
        rim.power = 2.6;
        rim.leftColor = Color3.White();
        rim.rightColor = Color3.Black();
        m.emissiveFresnelParameters = rim;
      }
      return [name, m];
    }),
  ) as Record<MaterialName, StandardMaterial>;
  paint.jumper.diffuseTexture = paint.trim.diffuseTexture = pictures.knit;
  paint.face.diffuseTexture = pictures.face;
  pictures.face.hasAlpha = true;
  paint.face.useAlphaFromDiffuseTexture = true;
  paint.face.zOffset = -1;

  const byName = new Map<string, Mesh>();
  for (const part of model.parts) {
    const mesh = new Mesh('twin ' + part.name, scene);
    const data = new VertexData();
    data.positions = part.positions;
    data.normals = part.normals;
    data.colors = part.colors;
    data.indices = part.indices;
    data.matricesIndices = part.bones;
    data.matricesWeights = part.weights;
    if (part.uvs) data.uvs = part.uvs;
    data.applyToMesh(mesh, false);
    if (part.material === 'face')
      mesh.setVerticesData(VertexBuffer.UVKind, part.uvs!.slice(), true);
    mesh.material = paint[part.material];
    mesh.skeleton = skeleton;
    mesh.numBoneInfluencers = 4;
    mesh.parent = root;
    mesh.isPickable = false;
    // The rest pose says little about where a dancing arm is; the twin is
    // always in view and copies the guest, so it is never frustum-culled,
    // LOD-degraded or replaced by an impostor, on any tier.
    mesh.alwaysSelectAsActiveMesh = true;
    byName.set(part.name, mesh);
  }

  // ---- The face: each eye and the mouth show one picture of the sheet.
  // face.png is a 4x4 trim sheet (eyes, mouths, badge); showing a picture is
  // remapping the part's UVs into that cell. The scratch buffer per part is
  // kept and reused, so a blink allocates nothing.
  const shown: Record<string, string> = {};
  const places = new Map(
    model.parts
      .filter((p) => p.material === 'face')
      .map((p) => [p.name, { uvs: p.uvs!, next: new Float32Array(p.uvs!.length) }]),
  );
  function show(part: string, [column, row]: readonly [number, number]) {
    const key = column + ',' + row;
    const place = places.get(part);
    if (!place || shown[part] === key) return;
    shown[part] = key;
    const { uvs, next } = place;
    const cell = trimRect(column, row, 4, 4);
    for (let i = 0; i < uvs.length; i += 2) {
      next[i] = cell.u0 + uvs[i]! * (cell.u1 - cell.u0);
      next[i + 1] = cell.v0 + uvs[i + 1]! * (cell.v1 - cell.v0);
    }
    byName.get(part)!.updateVerticesData(VertexBuffer.UVKind, next);
  }
  function wearFace(now: FaceNow) {
    show('eye_r', eyes[now.eyes]);
    show('eye_l', eyes[now.eyes]);
    show('mouth', mouths[now.mouth]);
  }
  show('badge', [0, 2]);

  function wear(look: Look) {
    const outfit = outfits[look.outfit]!;
    const colours: Record<MaterialName, string> = {
      skin: skinColours[look.skin]!.hex,
      hair: hairColours[look.hair]!.hex,
      jumper: outfit.hex,
      trim: outfit.trim,
      joggers: outfit.joggers,
      shoes: outfit.shoes,
      phones: outfit.phones,
      face: '#ffffff',
    };
    for (const name of MATERIALS) {
      const m = paint[name],
        colour = Color3.FromHexString(colours[name]);
      const { glow, edge } = surfaces[name];
      m.diffuseColor = colour;
      m.emissiveColor = colour.scale(glow);
      if (m.emissiveFresnelParameters) {
        // The edge glows in a light tint of the surface's own colour.
        const e = Color3.Lerp(colour, Color3.White(), 0.35).scale(edge);
        const own = m.emissiveColor;
        m.emissiveColor = Color3.White();
        m.emissiveFresnelParameters.leftColor = own.add(e);
        m.emissiveFresnelParameters.rightColor = own;
      }
    }
    for (const { id } of hairStyles) byName.get('hair_' + id)?.setEnabled(id === look.style);
  }

  /**
   * A raised thigh would stick through the jumper's hem. Counted a few centimetres further from the
   * camera than it is, the hem stays in front. In steps of the depth buffer, which are finer near
   * the camera.
   */
  function tuck() {
    const camera = scene.activeCamera;
    if (!camera) return;
    const far = Vector3.Distance(camera.globalPosition, root.getAbsolutePosition());
    paint.joggers.zOffsetUnits = (0.04 * root.scaling.x * camera.minZ * 2 ** 24) / (far * far);
  }

  const puppet = new Puppet(model.bones);
  const expression = new Expression();
  const brows = bones.get('brows')!;
  const lifted = new Vector3();
  function update(f: TwinFrame) {
    puppet.update(f);
    const face = expression.advance(f.dt, f.joy ?? puppet.energy, f.talk);
    wearFace(face);
    for (const [name, turn] of puppet.turns)
      bones.get(name)!.bone.setRotationQuaternion(turn, Space.LOCAL);
    bones.get('pelvis')!.bone.setPosition(puppet.hips, Space.LOCAL);
    tuck();
    lifted.copyFrom(brows.at);
    lifted.y += face.brows * 0.012;
    brows.bone.setPosition(lifted, Space.LOCAL);
  }
  wear(usualLook);
  wearFace(expression.advance(0, 0));

  return {
    root,
    meshes: [...byName.values()],
    get energy() {
      return puppet.energy;
    },
    get hipHeight() {
      return puppet.hips.y;
    },
    update,
    wear,
    dispose() {
      for (const m of byName.values()) m.dispose();
      for (const name of MATERIALS) paint[name].dispose();
      skeleton.dispose();
      root.dispose();
    },
  };
}
