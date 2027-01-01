/**
 * The volleyball player as a real-looking person: one skinned body with a jersey of cloth, made by
 * scripts/wall_volley/person. It knows nothing about shots: `player.ts` turns its simple joints and
 * this file turns them into 29 bones, with the twists a real arm has.
 */
import { Bone } from '@babylonjs/core/Bones/bone';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Stage } from '@mp/game-kit';
import { displayFont, whenFontReady } from './font';
import { rgb, shirts, soloWear, type Wear } from './shirts';
import binUrl from './art/person.bin?url';
import lookUrl from './art/person.webp';
import lookSmallUrl from './art/person-small.webp';
import shirtUrl from './art/person-shirt.webp';

type V3 = readonly [x: number, y: number, z: number];
type Q4 = readonly [x: number, y: number, z: number, w: number];
export type Side = 'left' | 'right';
const sides = ['left', 'right'] as const;

export interface PersonPart {
  readonly name: string;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  readonly bones: Float32Array;
  readonly weights: Float32Array;
  /** Corner shade, 1 in the open. */
  readonly colors: Float32Array;
  readonly indices: Uint16Array;
}
/** A place on the shirt's picture, and how far a metre to his right and a metre up lead there. */
interface Spot {
  readonly at: readonly [number, number];
  readonly right: readonly [number, number];
  readonly up: readonly [number, number];
}
export interface PersonData {
  /** Name and parent of every bone. */
  readonly bones: readonly (readonly [name: string, parent: number])[];
  /** Where each bone is in the modelled stance. */
  readonly bind: readonly V3[];
  /** From the modelled stance to a soldier's: arms and legs straight down. */
  readonly rest: readonly Q4[];
  /** Each joint from the one before it, in the soldier's stance. */
  readonly joints: readonly V3[];
  /** Which way the palms face in the soldier's stance. */
  readonly palm: Readonly<Record<'L' | 'R', V3>>;
  /** Heights of the ankle and the ball of the foot over the floor. */
  readonly ankle: number;
  readonly ball: number;
  readonly tall: number;
  readonly number: Readonly<Record<'back' | 'chest', Spot>>;
  readonly parts: readonly PersonPart[];
}

/** Unpacks art/person.bin. Pure. */
export function parsePerson(buffer: ArrayBuffer): PersonData {
  const size = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))) as Omit<
    PersonData,
    'parts'
  > & {
    version: number;
    scale: number;
    parts: { name: string; verts: number; indices: number }[];
  };
  if (head.version !== 1) throw new Error('unknown person file');
  let offset = 4 + size;
  const take = (bytes: number) => {
    const at = offset;
    offset += (bytes + 3) & ~3;
    if (offset > buffer.byteLength) throw new Error('person file is cut short');
    return at;
  };
  const parts = head.parts.map((e): PersonPart => {
    const n = e.verts;
    const p = new Int16Array(buffer, take(n * 8), n * 4);
    const d = new Int8Array(buffer, take(n * 4), n * 4);
    const t = new Uint16Array(buffer, take(n * 4), n * 2);
    const bones = Float32Array.from(new Uint8Array(buffer, take(n * 4), n * 4));
    const weights = Float32Array.from(new Uint8Array(buffer, take(n * 4), n * 4), (v) => v / 255);
    const c = new Uint8Array(buffer, take(n * 4), n * 4);
    const indices = new Uint16Array(buffer.slice(take(e.indices * 2)).slice(0, e.indices * 2));
    const positions = new Float32Array(n * 3),
      normals = new Float32Array(n * 3),
      colors = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        positions[i * 3 + k] = p[i * 4 + k]! / head.scale;
        normals[i * 3 + k] = d[i * 4 + k]! / 127;
        colors[i * 4 + k] = c[i * 4]! / 255 / 0.7;
      }
      colors[i * 4 + 3] = 1;
    }
    return {
      name: e.name,
      positions,
      normals,
      uvs: Float32Array.from(t, (v) => v / 65535),
      bones,
      weights,
      colors,
      indices,
    };
  });
  return { ...head, parts };
}

export async function loadPerson(): Promise<PersonData> {
  const response = await fetch(binUrl);
  if (!response.ok) throw new Error(String(response.status));
  return parsePerson(await response.arrayBuffer());
}

/** The simple joints of `player.ts`: each turned from arms and legs straight down. */
export interface Rig {
  readonly hips: TransformNode;
  readonly torso: TransformNode;
  readonly head: TransformNode;
  readonly arms: Readonly<Record<Side, { shoulder: TransformNode; elbow: TransformNode }>>;
  readonly legs: Readonly<
    Record<Side, { hip: TransformNode; knee: TransformNode; ankle: TransformNode }>
  >;
}
/** What the hands do, beyond where the arms point. */
export interface Hand {
  /** 0 fingers stretched .. 1 a fist. */
  curl: number;
  /** The wrist bent back, radians. */
  back: number;
  /** Which way the palm should face, in the chest's space, and how much that counts (0 to 1). */
  palm: Vector3;
  firm: number;
}
export const restingHand = (): Hand => ({ curl: 0.25, back: 0, palm: new Vector3(), firm: 0 });

const down = new Vector3(0, -1, 0);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (v: number) => clamp(v, 0, 1) ** 2 * (3 - 2 * clamp(v, 0, 1));
const wrap = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

export function person(stage: Stage, data: PersonData, root: TransformNode) {
  const { scene } = stage;
  // ---- Bones: a node each, so that the hands' places can be asked for.
  const skeleton = new Skeleton('wv player', 'wv player', scene);
  const nodes: TransformNode[] = [];
  const made: Bone[] = [];
  const before: Quaternion[] = [];
  const after: Quaternion[] = [];
  data.bones.forEach(([name, parent], i) => {
    const node = new TransformNode('wv bone ' + name, scene);
    node.parent = parent < 0 ? root : nodes[parent]!;
    node.rotationQuaternion = new Quaternion();
    const [x, y, z] = data.bind[i]!;
    const [px, py, pz] = parent < 0 ? [0, 0, 0] : data.bind[parent]!;
    node.position.set(x - px, y - py, z - pz);
    const bone = new Bone(
      name,
      skeleton,
      parent < 0 ? null : made[parent]!,
      Matrix.Translation(x - px, y - py, z - pz),
    );
    bone.linkTransformNode(node);
    nodes.push(node);
    made.push(bone);
    after.push(Quaternion.FromArray([...data.rest[i]!]));
    before.push(
      parent < 0
        ? Quaternion.Identity()
        : Quaternion.Inverse(Quaternion.FromArray([...data.rest[parent]!])),
    );
  });
  const index = (name: string) => {
    const i = data.bones.findIndex(([n]) => n === name);
    if (i < 0) throw new Error('the person has no ' + name);
    return i;
  };
  const tmp = new Quaternion();
  /** Turns a bone, given in the soldier's stance, against its parent. */
  const set = (i: number, turn: Quaternion) => {
    before[i]!.multiplyToRef(turn, tmp);
    tmp.multiplyToRef(after[i]!, nodes[i]!.rotationQuaternion!);
  };

  // ---- Skin, clothes, hair.
  const small = stage.isLowDetail();
  const picture = (alpha: boolean) => {
    const t = new Texture(
      small ? lookSmallUrl : lookUrl,
      scene,
      false,
      true,
      Texture.TRILINEAR_SAMPLINGMODE,
    );
    t.anisotropicFilteringLevel = small ? 1 : 4;
    t.hasAlpha = alpha;
    return t;
  };
  /** A little light from behind along his edges, so that he stands clear of the wall. */
  const edge = () => {
    const f = new FresnelParameters();
    f.bias = 0.2;
    f.power = 3;
    f.leftColor = new Color3(1.9, 2.1, 2.6);
    f.rightColor = Color3.White();
    return f;
  };
  const material = (name: string, map: Texture) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseTexture = map;
    m.diffuseColor.setAll(1);
    m.emissiveColor.set(0.07, 0.07, 0.085);
    m.emissiveFresnelParameters = edge();
    m.specularColor.setAll(0.09);
    m.specularPower = 28;
    return m;
  };
  const body = material('wv person', picture(false));
  const hair = material('wv person hair', picture(true));
  hair.useAlphaFromDiffuseTexture = true;
  hair.transparencyMode = Material.MATERIAL_ALPHATEST;
  hair.alphaCutOff = 0.42;
  hair.backFaceCulling = false;
  hair.specularColor.setAll(0.22);
  const shirt = shirtPicture(stage, data);
  const cloth = material('wv jersey', shirt.map);
  // Bright cloth lit fully would lose its folds: a real shirt throws back about three quarters.
  cloth.diffuseColor.setAll(0.74);
  cloth.emissiveColor.set(0.05, 0.05, 0.06);
  cloth.specularColor.setAll(0.06);
  cloth.specularPower = 16;
  // The shirt hangs over the shorts, also where a lifted knee pushes them out.
  cloth.zOffset = -1.5;
  cloth.zOffsetUnits = -120;

  const meshes: Mesh[] = [];
  let shade: Mesh | null = null;
  for (const part of data.parts) {
    const mesh = new Mesh('wv person ' + part.name, scene);
    const v = new VertexData();
    v.positions = part.positions;
    v.normals = part.normals;
    v.uvs = part.uvs;
    v.colors = part.colors;
    v.matricesIndices = part.bones;
    v.matricesWeights = part.weights;
    v.indices = part.indices;
    v.applyToMesh(mesh);
    mesh.hasVertexAlpha = false;
    mesh.skeleton = skeleton;
    mesh.numBoneInfluencers = 4;
    mesh.parent = root;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    if (part.name === 'shade') {
      mesh.setEnabled(false);
      shade = mesh;
      continue;
    }
    mesh.material = part.name === 'jersey' ? cloth : part.name === 'hair' ? hair : body;
    meshes.push(mesh);
  }
  if (!shade) throw new Error('the person has no shadow shape');

  // ---- From the simple joints to the bones.
  const at = {
    pelvis: index('pelvis'),
    spine: index('spine'),
    chest: index('chest'),
    neck: index('neck'),
    head: index('head'),
  };
  const limb = (s: 'L' | 'R') => ({
    clavicle: index('clavicle' + s),
    arm: index('arm' + s),
    biceps: index('biceps' + s),
    fore: index('fore' + s),
    cuff: index('cuff' + s),
    hand: index('hand' + s),
    grip: index('grip' + s),
    tips: index('tips' + s),
    thigh: index('thigh' + s),
    shin: index('shin' + s),
    foot: index('foot' + s),
    toe: index('toe' + s),
    palm: Vector3.FromArray([...data.palm[s]]),
    /** Bends the fingers towards the palm. */
    fold: Vector3.Cross(down, Vector3.FromArray([...data.palm[s]])).normalize(),
    twist: 0,
  });
  const limbs = { left: limb('L'), right: limb('R') };
  const still = Quaternion.Identity();
  const a = new Quaternion(),
    b = new Quaternion(),
    c = new Quaternion(),
    d = new Quaternion(),
    inv = new Quaternion();
  const u = new Vector3(),
    f = new Vector3(),
    h = new Vector3(),
    n = new Vector3(),
    w = new Vector3(),
    ax = new Vector3(),
    ay = new Vector3(),
    az = new Vector3();
  /** The turn that lays a limb along `along`, its front towards `front`. */
  const frame = (along: Vector3, front: Vector3, out: Quaternion) => {
    ay.copyFrom(along).scaleInPlace(-1);
    Vector3.CrossToRef(ay, front, ax);
    ax.normalize();
    Vector3.CrossToRef(ax, ay, az);
    Quaternion.RotationQuaternionFromAxisToRef(ax, ay, az, out);
  };
  /** The same, with the hinge (the elbow's or the knee's axis) kept. */
  const onHinge = (along: Vector3, hinge: Vector3, out: Quaternion) => {
    ay.copyFrom(along).scaleInPlace(-1);
    Vector3.CrossToRef(hinge, ay, az);
    az.normalize();
    Vector3.CrossToRef(ay, az, ax);
    Quaternion.RotationQuaternionFromAxisToRef(ax, ay, az, out);
  };
  const across = (v: Vector3, along: Vector3) => {
    along.scaleAndAddToRef(-Vector3.Dot(v, along), v);
    return v;
  };
  const hinge = new Vector3();
  /** `world` seen from `parent`, as a bone's own turn. */
  const local = (i: number, parent: Quaternion, world: Quaternion) => {
    Quaternion.InverseToRef(parent, inv);
    inv.multiplyToRef(world, d);
    set(i, d);
  };
  const clavicle = new Quaternion(),
    arm = new Quaternion(),
    fore = new Quaternion(),
    hand = new Quaternion(),
    thigh = new Quaternion(),
    shin = new Quaternion(),
    foot = new Quaternion();
  const sole = { left: 0, right: 0 };
  const spot = new Vector3(),
    part = new Vector3();
  const offset = (i: number) => part.copyFromFloats(...data.joints[i]!);

  function poseArm(rig: Rig, side: Side, hands: Hand, dt: number) {
    const m = limbs[side];
    const s = side === 'left' ? -1 : 1;
    const { shoulder, elbow } = rig.arms[side];
    down.rotateByQuaternionToRef(shoulder.rotationQuaternion!, u);
    shoulder.rotationQuaternion!.multiplyToRef(elbow.rotationQuaternion!, a);
    down.rotateByQuaternionToRef(a, f);
    // The shoulder goes up with the arm and forward with a reach.
    const up = smooth((u.y + 0.45) / 1.35);
    const ahead = clamp(u.z, -0.5, 1) * (1 - 0.5 * up);
    Quaternion.RotationYawPitchRollToRef(-s * 0.22 * ahead, 0, s * (0.52 * up - 0.13), clavicle);
    set(m.clavicle, clavicle);
    // Which way the inside of the elbow faces: where the forearm bends to; for a straight arm, the
    // way it faces on a relaxed person.
    h.copyFrom(f);
    across(h, u);
    const bend = h.length();
    n.set(-0.3 * u.x, u.z + 0.3 * Math.abs(u.x), -u.y + 0.45 * Math.abs(u.x));
    across(n, u).normalize();
    h.addInPlace(w.copyFrom(n).scaleInPlace(0.16));
    if (h.lengthSquared() < 1e-6) h.copyFrom(n);
    h.normalize();
    // The shoulder's own part turns half the way, the rest of the upper arm all the way.
    frame(u, h, arm);
    hinge.copyFrom(ax);
    frame(u, n, b);
    Quaternion.SlerpToRef(b, arm, 0.45, c);
    local(m.arm, clavicle, c);
    local(m.biceps, c, arm);
    onHinge(f, hinge, fore);
    local(m.fore, arm, fore);
    // The palm: towards the body on a hanging arm, to the front on a raised one, up on forearms held
    // out together.
    const high = smooth((f.y + 0.2) / 0.9);
    const out = smooth((f.z - 0.2) / 0.6) * (1 - high);
    w.set(-s * (1 - 0.8 * high), 0.35 * out * bend, 0.9 * high + 0.1);
    Vector3.LerpToRef(w, hands.palm, hands.firm, w);
    Quaternion.InverseToRef(fore, inv);
    w.rotateByQuaternionToRef(inv, w);
    const want = wrap(Math.atan2(w.x, w.z) - Math.atan2(m.palm.x, m.palm.z));
    // Towards the thumb a forearm turns further than away from it.
    const limited = s > 0 ? clamp(want, -1.2, 2.3) : clamp(want, -2.3, 1.2);
    m.twist += (limited - m.twist) * (1 - Math.exp(-dt * 18));
    Quaternion.RotationAxisToRef(Vector3.UpReadOnly, m.twist * 0.55, b);
    set(m.cuff, b);
    Quaternion.RotationAxisToRef(Vector3.UpReadOnly, m.twist * 0.45, b);
    Quaternion.RotationAxisToRef(m.fold, -hands.back, c);
    b.multiplyToRef(c, hand);
    set(m.hand, hand);
    Quaternion.RotationAxisToRef(m.fold, hands.curl * 1.35 - 0.16, b);
    set(m.grip, b);
    Quaternion.RotationAxisToRef(m.fold, hands.curl * 1.7 - 0.12, b);
    set(m.tips, b);
  }

  function poseLeg(rig: Rig, side: Side) {
    const m = limbs[side];
    const { hip, knee, ankle } = rig.legs[side];
    down.rotateByQuaternionToRef(hip.rotationQuaternion!, u);
    hip.rotationQuaternion!.multiplyToRef(knee.rotationQuaternion!, a);
    down.rotateByQuaternionToRef(a, f);
    // A knee bends backwards: its front is opposite to where the shin goes.
    h.copyFrom(f).scaleInPlace(-1);
    across(h, u);
    n.set(0, u.z, -u.y);
    across(n, u).normalize();
    h.addInPlace(n.scaleInPlace(0.3));
    if (h.lengthSquared() < 1e-6) h.set(0, 0, 1);
    h.normalize();
    frame(u, h, thigh);
    hinge.copyFrom(ax);
    set(m.thigh, thigh);
    onHinge(f, hinge, shin);
    local(m.shin, thigh, shin);
    // The foot lies as the simple joint says, its toes turned out a little with the knee.
    a.multiplyToRef(ankle.rotationQuaternion!, foot);
    const toes = clamp(Math.atan2(h.x, Math.max(0.35, h.z)) * 0.7, -0.6, 0.6);
    Quaternion.RotationAxisToRef(Vector3.UpReadOnly, toes + (side === 'left' ? -0.1 : 0.1), b);
    foot.multiplyToRef(b, foot);
    local(m.foot, shin, foot);
    set(m.toe, still);
    // How far the sole is under the hips.
    const pelvis = rig.hips.rotationQuaternion!;
    offset(m.thigh);
    spot.copyFrom(part);
    offset(m.shin);
    spot.addInPlace(part.rotateByQuaternionToRef(thigh, w));
    offset(m.foot);
    spot.addInPlace(part.rotateByQuaternionToRef(shin, w));
    spot.rotateByQuaternionToRef(pelvis, spot);
    pelvis.multiplyToRef(foot, b);
    const under = (x: number, y: number, z: number) =>
      spot.y + part.set(x, y, z).rotateByQuaternionToRef(b, w).y;
    const { ankle: tall } = data;
    sole[side] = Math.min(under(0, -tall, -0.055), under(0, -tall, 0.2));
  }

  /** Copies the simple joints and stands him on the floor: his lower foot is at the root's height. */
  function pose(rig: Rig, hands: Readonly<Record<Side, Hand>>, dt: number) {
    const pelvis = rig.hips.rotationQuaternion!;
    for (const side of sides) poseLeg(rig, side);
    rig.hips.position.y = -Math.min(sole.left, sole.right);
    nodes[at.pelvis]!.position.copyFrom(rig.hips.position);
    set(at.pelvis, pelvis);
    const torso = rig.torso.rotationQuaternion!;
    Quaternion.SlerpToRef(still, torso, 0.42, a);
    set(at.spine, a);
    local(at.chest, a, torso);
    const head = rig.head.rotationQuaternion!;
    Quaternion.SlerpToRef(still, head, 0.4, a);
    set(at.neck, a);
    local(at.head, a, head);
    for (const side of sides) poseArm(rig, side, hands[side], dt);
  }

  const reach = new Vector3();
  /** Where a palm is in the court. */
  function palm(side: Side, out: { x: number; y: number; z: number }) {
    const m = limbs[side];
    let node: TransformNode | null = nodes[m.grip]!;
    const chain: TransformNode[] = [];
    while (node && node !== root) {
      chain.push(node);
      node = node.parent as TransformNode | null;
    }
    root.computeWorldMatrix(true);
    for (const it of chain.reverse()) it.computeWorldMatrix(true);
    reach.copyFrom(nodes[m.grip]!.getAbsolutePosition());
    out.x = reach.x;
    out.y = reach.y;
    out.z = reach.z;
  }

  return { meshes, shade: shade as Mesh, skeleton, nodes, pose, palm, wear: shirt.wear };
}
export type Person = ReturnType<typeof person>;

/** The jersey's picture: the shirt's colours, the number and the light in the folds. */
function shirtPicture(stage: Stage, data: PersonData) {
  const width = 1024,
    height = 512;
  const map = new DynamicTexture('wv jersey', { width, height }, stage.scene, true);
  map.anisotropicFilteringLevel = stage.isLowDetail() ? 1 : 4;
  let worn: Wear = soloWear;
  /** How much of each colour, and how light (see scripts/wall_volley/person/look.py). */
  let plan: Uint8ClampedArray | null = null;
  /** The picture being painted, kept between shirts instead of re-read. */
  let image: ImageData | null = null;
  function paint() {
    const ctx = map.getContext() as unknown as CanvasRenderingContext2D | null;
    if (!ctx) return; // the picture arrived after the game was left
    const colours = shirts[worn.shirt] ?? shirts[0]!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = colours.main;
    ctx.fillRect(0, 0, width, height);
    const [main, deep, trim] = [colours.main, colours.deep, colours.trim].map(rgb) as [V3, V3, V3];
    if (plan) {
      // Changing shirt repaints this one picture; no mesh or texture is
      // rebuilt, and the pixel buffer is reused between changes.
      image ??= ctx.createImageData(width, height);
      const px = image.data;
      if (px.length === plan.length) {
        for (let i = 0; i < px.length; i += 4) {
          const d = plan[i]! / 255,
            t = plan[i + 1]! / 255;
          for (let k = 0; k < 3; k++)
            px[i + k] = 255 * (main[k]! * (1 - d - t) + deep[k]! * d + trim[k]! * t);
          px[i + 3] = 255;
        }
        ctx.putImageData(image, 0, 0);
      }
    }
    const text = String(worn.number);
    for (const [name, size] of [
      ['back', 0.27],
      ['chest', 0.13],
    ] as const) {
      const { at, right, up } = data.number[name];
      // Whoever reads the chest looks the other way.
      const read = name === 'chest' ? -1 : 1;
      ctx.setTransform(
        (read * right[0]) / 1000,
        (read * right[1]) / 1000,
        -up[0] / 1000,
        -up[1] / 1000,
        at[0],
        at[1],
      );
      // From here on, a thousandth of a metre on the cloth is one step.
      ctx.font = `${(size * 1000 * (text.length > 1 ? 0.9 : 1)) | 0}px ${displayFont}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = size * 90;
      ctx.strokeStyle = colours.light ? '#ffffff' : '#141b33';
      ctx.strokeText(text, 0, size * 30);
      ctx.fillStyle = colours.light ? '#141b33' : '#ffffff';
      ctx.fillText(text, 0, size * 30);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (plan) {
      const done = ctx.getImageData(0, 0, width, height);
      const q = done.data;
      if (q.length === plan.length) {
        for (let i = 0; i < q.length; i += 4) {
          const light = plan[i + 2]! / 127.5;
          for (let k = 0; k < 3; k++) q[i + k] = q[i + k]! * light;
        }
        ctx.putImageData(done, 0, 0);
      }
    }
    map.update();
  }
  paint();
  whenFontReady(paint);
  if (typeof Image !== 'undefined') {
    const pic = new Image();
    pic.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(pic, 0, 0);
      plan = ctx.getImageData(0, 0, width, height).data;
      paint();
    };
    pic.src = shirtUrl;
  }
  return {
    map,
    wear(next: Wear) {
      worn = next;
      paint();
    },
  };
}
