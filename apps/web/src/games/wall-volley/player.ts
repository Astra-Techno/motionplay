/**
 * The volleyball player: number 7 in orange and blue. Faces the wall (+z); the camera sees the
 * back. Origin at the soles. With a camera it copies the real player's whole body, joint by joint
 * (`copyBody`); with the keyboard it plays each shot by itself.
 */
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { BodyState, Stage } from '@mp/game-kit';
import { playerScale, type Shot } from './rally';
import { Cloth, shirtJoint, shortsJoints } from './cloth';
import { displayFont, whenFontReady } from './font';
import type { PartName, PlayerModel } from './model';
import { mirrored } from './dance';
import { dye, shirts, soloWear, type Wear } from './shirts';
import { person as buildPerson, restingHand, type Person, type PersonData } from './person';
import { castShadow } from './cast';

type Side = 'left' | 'right';
type P3 = { x: number; y: number; z: number };
const down = new Vector3(0, -1, 0);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => clamp01(v) ** 2 * (3 - 2 * clamp01(v));

/** Upper arm and forearm directions in the torso's space, for the right arm (x mirrored for left). */
type ArmPose = readonly [
  upper: readonly [number, number, number],
  fore: readonly [number, number, number],
];
type PoseName =
  | 'ready'
  | Shot
  | 'windup'
  | 'load'
  | 'setFollow'
  | 'bumpFollow'
  | 'smashFollow'
  | 'point'
  | 'slump';
const POSES: Readonly<Record<PoseName, ArmPose>> = {
  load: [
    [0.42, 0.45, 0.65],
    [-0.38, 0.72, 0.45],
  ],
  setFollow: [
    [0.22, 1, 0.18],
    [0.05, 1, 0.25],
  ],
  bumpFollow: [
    [-0.05, -0.3, 0.95],
    [-0.1, -0.18, 0.98],
  ],
  smashFollow: [
    [-0.1, -0.85, 0.5],
    [-0.25, -0.85, 0.3],
  ],
  point: [
    [0.25, 0.75, 0.55],
    [0.05, 0.75, 0.6],
  ],
  slump: [
    [0.15, -1, 0.05],
    [0.05, -1, 0.1],
  ],
  ready: [
    [0.3, -0.85, 0.35],
    [0.05, -0.25, 1],
  ],
  set: [
    [0.5, 0.82, 0.25],
    [-0.3, 0.85, 0.35],
  ],
  bump: [
    [-0.08, -0.62, 0.78],
    [-0.12, -0.42, 0.9],
  ],
  dig: [
    [-0.08, -0.7, 0.7],
    [-0.12, -0.5, 0.85],
  ],
  windup: [
    [0.35, 0.85, -0.35],
    [0.1, 0.9, -0.3],
  ],
  smash: [
    [0.25, -0.15, 1],
    [0.05, -0.55, 0.85],
  ],
};

/** The real-looking person plays like a trained player: arms straight and together under a bump,
 * hands over the forehead for a set, a spike that starts behind the ear and ends across the body. */
const REAL: Readonly<Record<PoseName, ArmPose>> = {
  ready: [
    [0.3, -0.8, 0.45],
    [-0.22, -0.2, 0.95],
  ],
  load: [
    [0.62, 0.2, 0.75],
    [-0.38, 0.9, 0.12],
  ],
  set: [
    [0.5, 0.66, 0.56],
    [-0.34, 0.88, 0.32],
  ],
  setFollow: [
    [0.2, 0.94, 0.3],
    [-0.02, 0.96, 0.3],
  ],
  bump: [
    [-0.27, -0.44, 0.85],
    [-0.31, -0.37, 0.88],
  ],
  bumpFollow: [
    [-0.27, -0.2, 0.94],
    [-0.31, -0.1, 0.95],
  ],
  dig: [
    [-0.27, -0.3, 0.92],
    [-0.31, -0.2, 0.93],
  ],
  windup: [
    [0.72, 0.42, -0.5],
    [-0.05, 0.86, -0.5],
  ],
  smash: [
    [0.16, 0.6, 0.78],
    [0, 0.72, 0.69],
  ],
  smashFollow: [
    [-0.3, -0.62, 0.7],
    [-0.5, -0.82, 0.3],
  ],
  point: [
    [0.2, 0.72, 0.62],
    [0.04, 0.8, 0.58],
  ],
  slump: [
    [0.16, -1, 0.06],
    [0.02, -0.95, 0.24],
  ],
};
/** Right after a spike's contact: the arm swings through in front of him. */
const THROUGH: ArmPose = [
  [-0.02, 0, 1],
  [-0.1, -0.4, 0.9],
];
/** The other arm comes in to the belly while the spike swings through. */
const TUCK: ArmPose = [
  [0.2, -0.78, 0.55],
  [-0.62, -0.12, 0.75],
];
/** Happy: both arms up and wide. */
const ARMS_UP: ArmPose = [
  [0.5, 0.84, 0.12],
  [0.12, 0.97, 0.16],
];

function mat(stage: Stage, name: string, hex: string, glow = 0.06) {
  const m = new StandardMaterial(name, stage.scene);
  m.diffuseColor = Color3.FromHexString(hex);
  m.emissiveColor = Color3.FromHexString(hex).scale(glow);
  m.specularColor.setAll(0.12);
  m.specularPower = 24;
  return m;
}

/** Light on the edges, so the player stands out from the court on every tier. */
function rimLight(): FresnelParameters {
  const rim = new FresnelParameters();
  rim.bias = 0.12;
  rim.power = 2.2;
  rim.leftColor = new Color3(3, 4, 6.5);
  rim.rightColor = Color3.White();
  return rim;
}

/**
 * Builds the player. With `model` (the sculpted player) its parts hang on the rig's joints; without
 * it, or if it fails, the player is made of simple shapes. With `real` he is the real-looking person
 * of `person.ts`. All move the same way.
 */
export function volleyPlayer(
  stage: Stage,
  model: PlayerModel | null = null,
  real: PersonData | null = null,
) {
  const { scene } = stage;
  const skin = mat(stage, 'wv skin', '#b86a43', 0.1);
  skin.specularColor.setAll(0.22);
  skin.specularPower = 32;
  const jersey = mat(stage, 'wv jersey', '#ff6a13', 0.14);
  jersey.specularColor.setAll(0.3);
  jersey.specularPower = 40;
  const shorts = mat(stage, 'wv shorts', '#3a5cff', 0.12);
  const band = mat(stage, 'wv band', '#2ec4ff', 0.35);
  const hair = mat(stage, 'wv hair', '#1a110c', 0.02);
  hair.specularColor.setAll(0.75);
  hair.specularPower = 70;
  const white = mat(stage, 'wv white', '#f4f6ff', 0.15);
  const pad = mat(stage, 'wv pad', '#1d2233', 0.02);
  const sole = mat(stage, 'wv sole', '#39ffb4', 0.5);
  for (const m of [skin, jersey, shorts, hair, white, pad]) {
    m.emissiveFresnelParameters = rimLight();
  }
  const meshes: Mesh[] = [];
  const add = <T extends Mesh>(m: T, parent: TransformNode, material: StandardMaterial): T => {
    m.parent = parent;
    m.material = material;
    meshes.push(m);
    return m;
  };
  const node = (name: string, parent: TransformNode | null, x = 0, y = 0, z = 0) => {
    const n = new TransformNode(name, scene);
    n.parent = parent;
    n.position.set(x, y, z);
    n.rotationQuaternion = Quaternion.Identity();
    return n;
  };
  const root = node('wv player', null);
  root.scaling.setAll(playerScale);
  const hips = node('hips', root, 0, 0.82);
  let hipY = 0.82;
  const pelvis = add(
    B.CreateSphere('shorts', { diameter: 0.4, segments: 12 }, scene),
    hips,
    shorts,
  );
  pelvis.scaling.set(0.95, 0.62, 0.72);
  const torso = node('torso', hips, 0, 0.06);
  const chest = add(
    B.CreateCapsule('jersey', { radius: 0.19, height: 0.56, tessellation: 14 }, scene),
    torso,
    jersey,
  );
  chest.position.y = 0.24;
  chest.scaling.set(1.12, 1, 0.74);
  // The number on the back, facing the camera.
  const numTex = new DynamicTexture('wv number', { width: 128, height: 128 }, scene, true);
  const ctx = numTex.getContext() as unknown as CanvasRenderingContext2D;
  let worn: Wear = soloWear;
  const paintNumber = () => {
    const text = String(worn.number);
    ctx.clearRect(0, 0, 128, 128);
    ctx.font = `${text.length > 1 ? 92 : 116}px ${displayFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#1a2a78';
    ctx.strokeText(text, 64, 68);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 64, 68);
    numTex.update();
  };
  numTex.hasAlpha = true;
  paintNumber();
  whenFontReady(paintNumber);
  const numMat = new StandardMaterial('wv number', scene);
  numMat.diffuseTexture = numTex;
  numMat.emissiveColor = new Color3(0.9, 0.9, 0.9);
  numMat.useAlphaFromDiffuseTexture = true;
  numMat.disableLighting = true;
  const number = add(B.CreatePlane('number', { size: 0.24 }, scene), torso, numMat);
  number.position.set(0, 0.27, -0.145);
  // Blue side panels on the jersey.
  for (const s of [-1, 1]) {
    const panel = add(
      B.CreateBox('panel', { width: 0.03, height: 0.34, depth: 0.2 }, scene),
      torso,
      shorts,
    );
    panel.position.set(0.205 * s, 0.22, 0);
  }
  const head = node('head', torso, 0, 0.63);
  add(B.CreateSphere('head', { diameter: 0.4, segments: 16 }, scene), head, skin);
  // Glossy hair covers the whole back of the head (that is what the camera sees).
  const cap = add(
    B.CreateSphere('hair', { diameter: 0.425, segments: 18, slice: 0.66 }, scene),
    head,
    hair,
  );
  cap.position.set(0, 0.012, -0.008);
  cap.rotation.x = -0.6;
  for (const [cx, cy] of [
    [-0.11, 0.12],
    [0.02, 0.16],
    [0.12, 0.1],
  ] as const) {
    const curl = add(B.CreateSphere('curl', { diameter: 0.13, segments: 10 }, scene), head, hair);
    curl.position.set(cx, cy, -0.12);
  }
  const headband = add(
    B.CreateTorus('headband', { diameter: 0.4, thickness: 0.05, tessellation: 24 }, scene),
    head,
    band,
  );
  headband.position.y = 0.06;
  headband.rotation.x = 0.12;
  const neck = add(B.CreateCylinder('neck', { diameter: 0.12, height: 0.12 }, scene), torso, skin);
  neck.position.y = 0.48;

  interface Arm {
    shoulder: TransformNode;
    elbow: TransformNode;
    sign: number;
  }
  const arm = (side: Side): Arm => {
    const sign = side === 'right' ? 1 : -1;
    const shoulder = node(side + ' shoulder', torso, 0.25 * sign, 0.43);
    const sleeve = add(
      B.CreateSphere('sleeve', { diameter: 0.21, segments: 12 }, scene),
      shoulder,
      jersey,
    );
    sleeve.scaling.y = 1.25;
    sleeve.position.y = -0.05;
    const upper = add(
      B.CreateCapsule('upper arm', { radius: 0.058, height: 0.3, tessellation: 10 }, scene),
      shoulder,
      skin,
    );
    upper.position.y = -0.15;
    const elbow = node(side + ' elbow', shoulder, 0, -0.29);
    const fore = add(
      B.CreateCapsule('forearm', { radius: 0.052, height: 0.28, tessellation: 10 }, scene),
      elbow,
      skin,
    );
    fore.position.y = -0.14;
    const cuff = add(
      B.CreateTorus('wristband', { diameter: 0.11, thickness: 0.04, tessellation: 14 }, scene),
      elbow,
      band,
    );
    cuff.position.y = -0.22;
    const hand = add(B.CreateSphere('hand', { diameter: 0.13, segments: 10 }, scene), elbow, skin);
    hand.position.y = -0.3;
    return { shoulder, elbow, sign };
  };
  interface Leg {
    hip: TransformNode;
    knee: TransformNode;
    ankle: TransformNode;
  }
  const leg = (side: Side): Leg => {
    const sign = side === 'right' ? 1 : -1;
    const hip = node(side + ' hip', hips, 0.11 * sign, -0.06);
    const cuff = add(
      B.CreateCylinder(
        'shorts leg',
        { diameterTop: 0.2, diameterBottom: 0.18, height: 0.2 },
        scene,
      ),
      hip,
      shorts,
    );
    cuff.position.y = -0.08;
    const thigh = add(
      B.CreateCapsule('thigh', { radius: 0.072, height: 0.38, tessellation: 10 }, scene),
      hip,
      skin,
    );
    thigh.position.y = -0.19;
    const knee = node(side + ' knee', hip, 0, -0.38);
    const kneePad = add(
      B.CreateSphere('knee pad', { diameter: 0.15, segments: 10 }, scene),
      knee,
      pad,
    );
    kneePad.position.z = 0.02;
    const shin = add(
      B.CreateCapsule('shin', { radius: 0.064, height: 0.34, tessellation: 10 }, scene),
      knee,
      skin,
    );
    shin.position.y = -0.17;
    const sock = add(
      B.CreateCylinder('sock', { diameter: 0.13, height: 0.12 }, scene),
      knee,
      white,
    );
    sock.position.y = -0.3;
    const ankle = node(side + ' ankle', knee, 0, -0.37);
    const shoe = add(
      B.CreateCapsule('shoe', { radius: 0.07, height: 0.24, tessellation: 10 }, scene),
      ankle,
      white,
    );
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, 0, 0.05);
    const soleMesh = add(
      B.CreateBox('sole', { width: 0.12, height: 0.025, depth: 0.24 }, scene),
      ankle,
      sole,
    );
    soleMesh.position.set(0, -0.055, 0.05);
    return { hip, knee, ankle };
  };
  const arms = { left: arm('left'), right: arm('right') };
  const legs = { left: leg('left'), right: leg('right') };

  let modelled = false;
  /** The parts in the shirt's colours, as sculpted, with each shirt's dye kept. */
  const dyed: { mesh: Mesh; colors: Float32Array; cache: Map<number, Float32Array> }[] = [];
  /** Cloth over the hips and the waist, bent to the pose every frame. */
  const cloths: { mesh: Mesh; cloth: Cloth; over: 'hips' | 'waist' }[] = [];
  /** Lengths of the character's limbs (simple shapes until the model is attached). */
  let size = { thigh: 0.38, shin: 0.37, foot: 0.07, hipDrop: 0.06, hand: 0.3 };

  /** Swaps the simple shapes for the sculpted player: same joints, moved to its proportions. */
  function attach(m: PlayerModel) {
    const joints: Record<PartName, TransformNode> = {
      pelvis: hips,
      torso,
      head,
      upper_r: arms.right.shoulder,
      upper_l: arms.left.shoulder,
      fore_r: arms.right.elbow,
      fore_l: arms.left.elbow,
      thigh_r: legs.right.hip,
      thigh_l: legs.left.hip,
      shin_r: legs.right.knee,
      shin_l: legs.left.knee,
      foot_r: legs.right.ankle,
      foot_l: legs.left.ankle,
    };
    // Every point has its own colour, so one mesh per joint is enough.
    const cloth = mat(stage, 'wv body', '#ffffff', 0.13);
    cloth.specularColor.setAll(0.16);
    cloth.specularPower = 26;
    cloth.emissiveFresnelParameters = rimLight();
    const gloss = mat(stage, 'wv eyes', '#ffffff', 0.25);
    gloss.specularColor.setAll(0.9);
    gloss.specularPower = 90;
    const built: Mesh[] = [];
    const offset = (p: PartName, from: PartName) =>
      [0, 1, 2].map((i) => m.rig[p][i]! - m.rig[from][i]!) as [number, number, number];
    for (const piece of m.pieces) {
      const mesh = new Mesh('wv model ' + piece.part + ' ' + piece.mat, scene);
      const data = new VertexData();
      data.positions = piece.positions;
      data.normals = piece.normals;
      data.indices = piece.indices;
      if (piece.mat === 'number') {
        const uvs = new Float32Array((piece.colors.length / 4) * 2);
        for (let i = 0; i < uvs.length / 2; i++) {
          uvs[i * 2] = piece.colors[i * 4]!;
          uvs[i * 2 + 1] = piece.colors[i * 4 + 1]!;
        }
        data.uvs = uvs;
      } else data.colors = piece.colors;
      const over = piece.part === 'pelvis' ? 'hips' : piece.part === 'torso' ? 'waist' : null;
      const ofShirt = piece.mat === 'body' && /torso|upper/.test(piece.part);
      data.applyToMesh(mesh, over !== null || ofShirt);
      if (ofShirt) dyed.push({ mesh, colors: piece.colors, cache: new Map() });
      if (over) {
        const joint =
          over === 'hips'
            ? shortsJoints(offset('thigh_r', 'pelvis'), offset('thigh_l', 'pelvis'))
            : shirtJoint();
        cloths.push({ mesh, cloth: new Cloth(piece.positions, piece.normals, joint), over });
      }
      mesh.material = piece.mat === 'number' ? numMat : piece.mat === 'gloss' ? gloss : cloth;
      mesh.parent = joints[piece.part];
      built.push(mesh);
    }
    // The model is complete: retire the simple shapes and move the joints to its rest pose.
    for (const old of meshes) old.dispose();
    meshes.length = 0;
    meshes.push(...built);
    const at = (p: PartName) => m.rig[p];
    const rel = (p: PartName, parent: PartName) =>
      [at(p)[0] - at(parent)[0], at(p)[1] - at(parent)[1], at(p)[2] - at(parent)[2]] as const;
    hipY = at('pelvis')[1];
    hips.position.set(0, hipY, 0);
    torso.position.set(...rel('torso', 'pelvis'));
    head.position.set(...rel('head', 'torso'));
    arms.right.shoulder.position.set(...rel('upper_r', 'torso'));
    arms.left.shoulder.position.set(...rel('upper_l', 'torso'));
    arms.right.elbow.position.set(...rel('fore_r', 'upper_r'));
    arms.left.elbow.position.set(...rel('fore_l', 'upper_l'));
    legs.right.hip.position.set(...rel('thigh_r', 'pelvis'));
    legs.left.hip.position.set(...rel('thigh_l', 'pelvis'));
    legs.right.knee.position.set(...rel('shin_r', 'thigh_r'));
    legs.left.knee.position.set(...rel('shin_l', 'thigh_l'));
    legs.right.ankle.position.set(...rel('foot_r', 'shin_r'));
    legs.left.ankle.position.set(...rel('foot_l', 'shin_l'));
    size = {
      thigh: at('thigh_r')[1] - at('shin_r')[1],
      shin: at('shin_r')[1] - at('foot_r')[1],
      foot: at('foot_r')[1],
      hipDrop: at('pelvis')[1] - at('thigh_r')[1],
      hand: at('fore_r')[1] - 0.77,
    };
    modelled = true;
  }
  if (model) {
    try {
      attach(model);
    } catch (err) {
      console.warn('[wall-volley] player model not used:', err);
    }
  }
  /** The real-looking person, turned by the same joints. */
  let human: Person | null = null;
  let ownShadow: ReturnType<typeof castShadow> | null = null;
  if (real) {
    try {
      human = buildPerson(stage, real, root);
      ownShadow = castShadow(stage, human.shade);
      for (const old of meshes) old.dispose();
      meshes.length = 0;
      meshes.push(...human.meshes);
      fitRig(real);
      modelled = true;
    } catch (err) {
      console.warn('[wall-volley] the real-looking player is not used:', err);
      human = null;
    }
  }
  /** Moves the joints to the person's own proportions. */
  function fitRig(p: PersonData) {
    const joint = (name: string) => p.joints[p.bones.findIndex(([n]) => n === name)]!;
    const sum = (...names: string[]) =>
      names.map(joint).reduce((v, w) => [v[0] + w[0], v[1] + w[1], v[2] + w[2]] as const);
    hipY = joint('pelvis')[1];
    hips.position.set(0, hipY, 0);
    torso.position.set(...joint('spine'));
    head.position.set(...sum('chest', 'neck', 'head'));
    for (const [side, s] of [
      ['left', 'L'],
      ['right', 'R'],
    ] as const) {
      arms[side].shoulder.position.set(...sum('chest', 'clavicle' + s, 'arm' + s));
      arms[side].elbow.position.set(...sum('biceps' + s, 'fore' + s));
      legs[side].hip.position.set(...joint('thigh' + s));
      legs[side].knee.position.set(...joint('shin' + s));
      legs[side].ankle.position.set(...joint('foot' + s));
    }
    size = {
      thigh: Math.hypot(...joint('shinR')),
      shin: Math.hypot(...joint('footR')),
      foot: p.ankle,
      hipDrop: -joint('thighR')[1],
      hand: Math.hypot(...sum('cuffR', 'handR', 'gripR')),
    };
  }
  for (const m of meshes) stage.addShadowCaster(m);

  // Soft shadow under the feet.
  const shade = new StandardMaterial('wv player shadow', scene);
  shade.disableLighting = true;
  shade.diffuseColor.setAll(0);
  shade.emissiveColor.setAll(0);
  shade.alpha = 0.35;
  const shadow = B.CreateDisc(
    'wv player shadow',
    { radius: 0.42 * playerScale, tessellation: 24 },
    scene,
  );
  shadow.rotation.x = Math.PI / 2;
  shadow.material = shade;
  shadow.position.y = 0.012;
  if (human) shadow.setEnabled(false);

  /** The arms' poses, and how low he stands ready. */
  const P = human ? REAL : POSES;
  const stance = human ? 0.24 : 0.12;
  const tmpQ = new Quaternion();
  const inv = new Quaternion();
  const dir = new Vector3();
  const dir2 = new Vector3();
  const goalUpper = { left: new Quaternion(), right: new Quaternion() };
  const goalFore = { left: new Quaternion(), right: new Quaternion() };
  let squat = 0,
    stepPhase = 0,
    lastX = 0,
    tilt = 0,
    jumpT = 1;

  /** Aims an arm: directions in torso space. */
  function aimArm(side: Side, upper: Vector3, fore: Vector3) {
    Quaternion.FromUnitVectorsToRef(down, upper.normalize(), goalUpper[side]);
    Quaternion.FromUnitVectorsToRef(down, fore.normalize(), tmpQ);
    Quaternion.InverseToRef(goalUpper[side], inv);
    inv.multiplyToRef(tmpQ, goalFore[side]);
  }
  function preset(side: Side, pose: ArmPose, weight = 1, from?: ArmPose) {
    const s = side === 'right' ? 1 : -1;
    const [u, f] = pose;
    const [u0, f0] = from ?? pose;
    const lerp = (a: number, b: number) => a + (b - a) * weight;
    dir.set(lerp(u0[0], u[0]) * s, lerp(u0[1], u[1]), lerp(u0[2], u[2]));
    dir2.set(lerp(f0[0], f[0]) * s, lerp(f0[1], f[1]), lerp(f0[2], f[2]));
    aimArm(side, dir, dir2);
  }

  /** Arm directions from the camera's joints (in torso lengths), with depth guessed from length. */
  function fromJoints(player: BodyState): boolean {
    const j = player.joints;
    if (!j) return false;
    const ls = j.leftShoulder,
      rs = j.rightShoulder;
    if (!ls.visible || !rs.visible) return false;
    const torso = Math.max(20, Math.abs(ls.x - rs.x) * 1.45);
    let any = false;
    for (const side of ['left', 'right'] as const) {
      const sh = side === 'left' ? ls : rs;
      const el = side === 'left' ? j.leftElbow : j.rightElbow;
      const wr = side === 'left' ? j.leftWrist : j.rightWrist;
      if (!el.visible || !wr.visible) {
        preset(side, P.ready);
        continue;
      }
      any = true;
      const seg = (
        ax: number,
        ay: number,
        bx: number,
        by: number,
        length: number,
        out: Vector3,
      ) => {
        const x = (bx - ax) / torso,
          y = -(by - ay) / torso;
        const z = Math.sqrt(Math.max(0, length * length - x * x - y * y));
        out.set(x, y, z + 0.08);
      };
      seg(sh.x, sh.y, el.x, el.y, 0.6, dir);
      seg(el.x, el.y, wr.x, wr.y, 0.55, dir2);
      aimArm(side, dir, dir2);
    }
    return any;
  }

  /** When in its timeline each shot meets the ball: it starts this much earlier. */
  const contactAt: Readonly<Record<Shot, number>> = {
    set: 0.07,
    bump: 0.08,
    dig: 0.08,
    smash: 0.17,
  };

  /** What the character needs to know each frame. */
  interface Frame {
    dt: number;
    /** Seconds on the game clock (keeps running in slow motion, but slower). */
    clock: number;
    x: number;
    ball: { x: number; y: number; z: number };
    /** The last shot and the seconds since it met the ball; below 0 while the hands go there. */
    last: { shot: Shot | null; age: number };
    held: { set: boolean; bump: boolean; dig: boolean };
    player: BodyState | null;
    /** The next ball's shot and seconds until it arrives (Infinity when none is coming). */
    coming: { shot: Shot | null; in: number };
    /** He faces the room and copies the player like a mirror. */
    facing?: boolean;
    /** Seconds since the last missed ball. */
    missAge: number;
    /** Seconds since something to be happy about: a ring, or ten in a row. */
    cheerAge: number;
    celebrate: boolean;
  }

  /** A shot as poses over time: anticipation, contact, follow-through, recovery. */
  const TIMELINE: Readonly<Record<Shot, readonly (readonly [number, ArmPose])[]>> = {
    set: [
      [0, P.load],
      [0.07, P.set],
      [0.3, P.setFollow],
      [0.55, P.ready],
    ],
    bump: [
      [0, P.bump],
      [0.1, P.bump],
      [0.32, P.bumpFollow],
      [0.55, P.ready],
    ],
    dig: [
      [0, P.dig],
      [0.14, P.dig],
      [0.36, P.bumpFollow],
      [0.6, P.ready],
    ],
    smash: human
      ? [
          [0, P.windup],
          [0.08, P.windup],
          [0.17, P.smash],
          [0.25, THROUGH],
          [0.4, P.smashFollow],
          [0.7, P.ready],
        ]
      : [
          [0, P.windup],
          [0.09, P.windup],
          [0.17, P.smash],
          [0.36, P.smashFollow],
          [0.62, P.ready],
        ],
  };
  function play(side: Side, shot: Shot, sinceContact: number) {
    const age = sinceContact + contactAt[shot];
    const keys = shot === 'smash' && side === 'left' ? SMASH_OFF : TIMELINE[shot];
    for (let k = 1; k < keys.length; k++) {
      const [t1, p1] = keys[k]!;
      const [t0, p0] = keys[k - 1]!;
      if (age <= t1) {
        preset(side, p1, smooth((age - t0) / (t1 - t0)), p0);
        return;
      }
    }
    preset(side, keys[keys.length - 1]![1]);
  }
  /** The free arm during a smash points at the ball, then pulls down for balance. */
  const SMASH_OFF: readonly (readonly [number, ArmPose])[] = [
    [0, P.point],
    [0.12, P.point],
    [0.3, human ? TUCK : P.ready],
    [0.62, P.ready],
  ];
  const prepare: Readonly<Record<Shot, ArmPose>> = {
    set: P.load,
    bump: P.bump,
    dig: P.dig,
    smash: P.load,
  };
  const loadSquat: Readonly<Record<Shot, number>> = {
    set: 0.32,
    bump: 0.42,
    dig: 0.95,
    smash: 0.3,
  };
  const neckQ = new Quaternion();
  let lookYaw = 0,
    lookPitch = 0;

  // ---- Copying the real player.
  const pelvisQ = new Quaternion();
  const bodyQ = new Quaternion();
  const headQ = new Quaternion();
  const footQ = new Quaternion();
  const axisX = new Vector3();
  const axisY = new Vector3();
  const axisZ = new Vector3();
  const thighDir = { left: new Vector3(), right: new Vector3() };
  const shinDir = { left: new Vector3(), right: new Vector3() };
  /** How the player looks at the screen when they just stand there: that counts as straight. */
  let faceYaw = 0,
    facePitch = 0,
    faceKnown = false;

  /** A rotation from two directions: `right` is kept as far as `up` allows. */
  function basis(right: Vector3, up: Vector3, out: Quaternion) {
    axisY.copyFrom(up).normalize();
    Vector3.CrossToRef(right, axisY, axisZ);
    axisZ.normalize();
    Vector3.CrossToRef(axisY, axisZ, axisX);
    Quaternion.RotationQuaternionFromAxisToRef(axisX, axisY, axisZ, out);
  }
  /** Direction from one joint to another; depth is calmed a little, it is only an estimate. */
  const between = (a: P3, b: P3, out: Vector3, depth = 0.85) =>
    out.set(b.x - a.x, b.y - a.y, (b.z - a.z) * depth);

  /**
   * Poses the whole character like the player: hips and shoulders turn, the trunk leans and bends,
   * arms and legs point where theirs do, feet stay on the floor, and it jumps when they jump.
   * Returns false when the camera gives no 3D body (then `update` does what it can).
   */
  function copyBody(p: BodyState, dt: number): boolean {
    const s = p.skeleton;
    if (!s) return false;
    const j = s.joints;
    if (!j.leftShoulder.visible || !j.rightShoulder.visible) return false;
    const soft = 1 - Math.exp(-dt * 16);
    const quick = 1 - Math.exp(-dt * 30);
    // Hips: turn, and a little tilt.
    between(j.leftHip, j.rightHip, dir, 0.7);
    dir.y *= 0.5;
    basis(dir, Vector3.UpReadOnly, tmpQ);
    Quaternion.SlerpToRef(hips.rotationQuaternion!, tmpQ, soft, hips.rotationQuaternion!);
    pelvisQ.copyFrom(hips.rotationQuaternion!);
    // Trunk: from the hips to the shoulders, turned with the shoulders.
    between(j.leftShoulder, j.rightShoulder, dir, 0.8);
    dir2.set(
      (j.leftShoulder.x + j.rightShoulder.x) / 2,
      (j.leftShoulder.y + j.rightShoulder.y) / 2,
      ((j.leftShoulder.z + j.rightShoulder.z) / 2) * 0.85,
    );
    if (dir2.lengthSquared() < 1e-4) return false;
    basis(dir, dir2, bodyQ);
    Quaternion.InverseToRef(pelvisQ, inv);
    inv.multiplyToRef(bodyQ, tmpQ);
    Quaternion.SlerpToRef(torso.rotationQuaternion!, tmpQ, soft, torso.rotationQuaternion!);
    pelvisQ.multiplyToRef(torso.rotationQuaternion!, bodyQ);
    // Head: where the face points, compared with how they usually look at the screen.
    if (s.face) {
      const yaw = Math.atan2(s.face.x, Math.max(0.05, s.face.z));
      const pitch = -Math.asin(Math.max(-1, Math.min(1, s.face.y)));
      const k = faceKnown ? 1 - Math.exp(-dt / 6) : 1;
      faceYaw += (yaw - faceYaw) * k;
      facePitch += (pitch - facePitch) * k;
      faceKnown = true;
      Quaternion.RotationYawPitchRollToRef(
        Math.max(-1.2, Math.min(1.2, yaw - faceYaw)),
        Math.max(-0.7, Math.min(0.7, pitch - facePitch)),
        0,
        headQ,
      );
    } else headQ.copyFrom(bodyQ);
    Quaternion.InverseToRef(bodyQ, inv);
    inv.multiplyToRef(headQ, tmpQ);
    Quaternion.SlerpToRef(head.rotationQuaternion!, tmpQ, soft, head.rotationQuaternion!);
    // Arms, in the trunk's own directions. A hand out of the picture goes on where the arm points.
    for (const side of ['left', 'right'] as const) {
      const sh = j[`${side}Shoulder`],
        el = j[`${side}Elbow`],
        wr = j[`${side}Wrist`];
      if (el.visible || wr.visible) {
        between(sh, el, dir);
        between(el, wr, dir2);
        Quaternion.InverseToRef(bodyQ, inv);
        dir.rotateByQuaternionToRef(inv, dir);
        dir2.rotateByQuaternionToRef(inv, dir2);
        if (dir.lengthSquared() > 1e-4 && dir2.lengthSquared() > 1e-4) aimArm(side, dir, dir2);
      } else preset(side, P.ready);
      const arm = arms[side];
      const { shoulder, elbow } = arm;
      Quaternion.SlerpToRef(
        shoulder.rotationQuaternion!,
        goalUpper[side],
        quick,
        shoulder.rotationQuaternion!,
      );
      Quaternion.SlerpToRef(
        elbow.rotationQuaternion!,
        goalFore[side],
        quick,
        elbow.rotationQuaternion!,
      );
    }
    // Legs. When the picture ends above the knees, they bend as deep as the player has gone down.
    let reachDown = 0;
    const bent = clamp01(p.drop / 0.55);
    for (const side of ['left', 'right'] as const) {
      const sign = side === 'left' ? -1 : 1;
      const thigh = thighDir[side],
        shin = shinDir[side];
      const hip = j[`${side}Hip`],
        knee = j[`${side}Knee`],
        ankle = j[`${side}Ankle`];
      if (knee.visible) between(hip, knee, dir, 0.8).normalize();
      else
        dir
          .set(sign * (0.06 + 0.2 * bent), -Math.cos(1.1 * bent), Math.sin(1.1 * bent))
          .normalize();
      if (knee.visible && ankle.visible) between(knee, ankle, dir2, 0.6).normalize();
      else dir2.set(sign * 0.03, -Math.cos(0.7 * bent), -Math.sin(0.7 * bent)).normalize();
      // Straight legs look a little bent to the camera: small bends are smoothed away.
      const bend = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(dir, dir2))));
      const straight = 1 - smooth((bend - 0.2) / 0.35);
      axisX.copyFrom(dir).addInPlace(dir2).normalize();
      Vector3.LerpToRef(dir, axisX, straight, dir);
      Vector3.LerpToRef(dir2, axisX, straight, dir2);
      if (thigh.lengthSquared() === 0) {
        thigh.copyFrom(dir);
        shin.copyFrom(dir2);
      }
      Vector3.LerpToRef(thigh, dir, quick, thigh);
      Vector3.LerpToRef(shin, dir2, quick, shin);
      thigh.normalize();
      shin.normalize();
      reachDown = Math.max(reachDown, -thigh.y * size.thigh - shin.y * size.shin);
    }
    Quaternion.InverseToRef(pelvisQ, inv);
    for (const side of ['left', 'right'] as const) {
      const leg = legs[side];
      thighDir[side].rotateByQuaternionToRef(inv, dir);
      Quaternion.FromUnitVectorsToRef(down, dir, leg.hip.rotationQuaternion!);
      pelvisQ.multiplyToRef(leg.hip.rotationQuaternion!, tmpQ);
      Quaternion.InverseToRef(tmpQ, footQ);
      shinDir[side].rotateByQuaternionToRef(footQ, dir);
      Quaternion.FromUnitVectorsToRef(down, dir, leg.knee.rotationQuaternion!);
      // The foot on the floor lies flat; a lifted one hangs from the leg.
      const lifted = smooth(
        (reachDown + thighDir[side].y * size.thigh + shinDir[side].y * size.shin - 0.05) / 0.15,
      );
      tmpQ.multiplyToRef(leg.knee.rotationQuaternion!, footQ);
      Quaternion.InverseToRef(footQ, footQ);
      footQ.multiplyToRef(pelvisQ, footQ);
      Quaternion.SlerpToRef(
        footQ,
        Quaternion.Identity(),
        lifted * 0.7,
        leg.ankle.rotationQuaternion!,
      );
    }
    hips.position.y = reachDown + size.foot + size.hipDrop;
    const jump = p.airborne ? Math.max(0, p.rise) * 0.5 : 0;
    jumped += (jump - jumped) * quick;
    return true;
  }
  let jumped = 0;

  // ---- Where the hands are, for the ball.
  const handAt = { left: { x: 0, y: 0, z: 0 }, right: { x: 0, y: 0, z: 0 } };
  const palm = new Vector3();
  let withCamera = false;
  /** The hands in the court, as drawn in the last frame; null with the keyboard. */
  function hands(): { both: P3; lead: P3; left: P3; right: P3 } | null {
    if (!withCamera) return null;
    if (human) for (const side of ['left', 'right'] as const) human.palm(side, handAt[side]);
    else handsOfRig();
    const { left: l, right: r } = handAt;
    return {
      both: { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2, z: (l.z + r.z) / 2 },
      // A smash is hit high and in front: the hand that is more so hits.
      lead: l.y + 0.4 * l.z > r.y + 0.4 * r.z ? l : r,
      left: l,
      right: r,
    };
  }
  function handsOfRig() {
    for (const n of [root, hips, torso]) n.computeWorldMatrix(true);
    for (const side of ['left', 'right'] as const) {
      arms[side].shoulder.computeWorldMatrix(true);
      const m = arms[side].elbow.computeWorldMatrix(true);
      Vector3.TransformCoordinatesFromFloatsToRef(0, -size.hand, 0, m, palm);
      Object.assign(handAt[side], { x: palm.x, y: palm.y, z: palm.z });
    }
  }

  /** Bends the shorts to the thighs and keeps the shirt's hem at the hips. */
  function drape() {
    if (!cloths.length) return;
    const { right, left } = legs;
    Quaternion.InverseToRef(torso.rotationQuaternion!, inv);
    for (const { mesh, cloth, over } of cloths) {
      cloth.bend(
        over === 'hips' ? [right.hip.rotationQuaternion!, left.hip.rotationQuaternion!] : [inv],
      );
      mesh.updateVerticesData(VertexBuffer.PositionKind, cloth.positions);
      mesh.updateVerticesData(VertexBuffer.NormalKind, cloth.normals);
    }
  }

  const gesture = { left: restingHand(), right: restingHand() };
  const reachOf = { left: new Vector3(), right: new Vector3() };
  /** What the hands do follows from where the arms are: open over the head, joined in front. */
  function gestures(f: Frame) {
    for (const side of ['left', 'right'] as const) {
      const { shoulder, elbow } = arms[side];
      const at = reachOf[side].copyFrom(shoulder.position);
      down.rotateByQuaternionToRef(shoulder.rotationQuaternion!, dir);
      at.addInPlace(dir.scaleInPlace(-elbow.position.y));
      shoulder.rotationQuaternion!.multiplyToRef(elbow.rotationQuaternion!, tmpQ);
      down.rotateByQuaternionToRef(tmpQ, dir);
      at.addInPlace(dir.scaleInPlace(size.hand));
    }
    const l = reachOf.left,
      r = reachOf.right;
    const gap = Vector3.Distance(l, r);
    const chest = arms.left.shoulder.position.y;
    const soft = 1 - Math.exp(-f.dt * 16);
    const smash = f.last.shot === 'smash' && f.last.age > -contactAt.smash && f.last.age < 0.35;
    for (const side of ['left', 'right'] as const) {
      const s = side === 'left' ? -1 : 1;
      const at = reachOf[side];
      const g = gesture[side];
      const high = smooth((at.y - chest - 0.12) / 0.25) * smooth((0.85 - gap) / 0.3);
      const joined = smooth((0.42 - gap) / 0.2) * smooth((at.z - 0.18) / 0.2) * (1 - high);
      const hit = smash && side === 'right' ? 1 : 0;
      // Setting: open hands bent back, a window for the ball. Bumping: hands laid together, palms up.
      dir.set(-s * 0.3 * high, 0.45 * high + joined, 0.85 * high + 0.15 * joined);
      dir.x -= s * 0.35 * joined;
      if (hit) dir.set(0, -0.25, 1);
      const firm = Math.max(high, joined, hit);
      g.firm += (firm - g.firm) * soft;
      Vector3.LerpToRef(g.palm, dir, firm > 0.05 ? soft : 0, g.palm);
      g.back += (0.62 * high - 0.12 * joined - 0.1 * hit - g.back) * soft;
      const curl = hit ? 0.04 : 0.3 - 0.2 * high + 0.25 * joined;
      g.curl += (curl - g.curl) * soft;
    }
  }

  function update(f: Frame) {
    pose(f);
    drape();
    if (!human) return;
    gestures(f);
    human.pose({ hips, torso, head, arms, legs }, gesture, f.dt);
    ownShadow!.update(root.position.x, root.position.z, root.position.y, 0.1);
  }

  /** Puts on a player's own shirt. */
  function wear(next: Wear) {
    if (next.shirt === worn.shirt && next.number === worn.number) return;
    const colour = next.shirt !== worn.shirt;
    worn = next;
    if (human) return human.wear(next);
    paintNumber();
    if (!colour) return;
    const shirt = shirts[next.shirt] ?? shirts[0]!;
    jersey.diffuseColor = Color3.FromHexString(shirt.main);
    jersey.emissiveColor = jersey.diffuseColor.scale(0.06);
    // No rebuild on an outfit change: the same meshes, recoloured. Each
    // shirt's colours are worked out once and kept for the next wearer.
    for (const part of dyed) {
      let colours = part.cache.get(next.shirt);
      if (!colours) part.cache.set(next.shirt, (colours = dye(part.colors, shirt)));
      part.mesh.updateVerticesData(VertexBuffer.ColorKind, colours);
    }
  }

  let turned = 0;
  function pose(frame: Frame) {
    // Turning round to dance takes half a second.
    turned = Math.max(0, Math.min(1, turned + (frame.facing ? frame.dt : -frame.dt) * 2));
    const f = frame.facing && frame.player ? { ...frame, player: mirrored(frame.player) } : frame;
    drawPose(f);
    if (turned > 0) {
      Quaternion.RotationYawPitchRollToRef(Math.PI * smooth(turned), 0, 0, tmpQ);
      tmpQ.multiplyToRef(root.rotationQuaternion!, root.rotationQuaternion!);
    }
  }

  function drawPose(f: Frame) {
    withCamera = !!f.player;
    if (f.player && copyBody(f.player, f.dt)) {
      jumpT = 1;
      squat = 0.12;
      lastX = f.x;
      root.position.set(f.x, jumped * playerScale, 0);
      root.rotationQuaternion!.copyFromFloats(0, 0, 0, 1);
      shadow.position.x = f.x;
      shadow.scaling.setAll(1 - jumped);
      shade.alpha = Math.max(0.1, 0.38 - jumped * 0.6);
      return;
    }
    for (const side of ['left', 'right'] as const) thighDir[side].setAll(0);
    Quaternion.SlerpToRef(
      hips.rotationQuaternion!,
      Quaternion.Identity(),
      1 - Math.exp(-f.dt * 14),
      hips.rotationQuaternion!,
    );
    const { dt, x, last, held, player, coming } = f;
    const rate = 1 - Math.exp(-dt * 18);
    const age = last.age;
    const joints = !!player && fromJoints(player);
    const shotLive = last.shot !== null && age < 0.5 && age > -contactAt[last.shot];
    // How far into the wind-up for the next ball (0 far away .. 1 at contact).
    const ready = coming.shot && Number.isFinite(coming.in) ? smooth(1 - coming.in / 0.7) : 0;
    // Arms: a shot plays its timeline; otherwise the camera's arms; else a held key or the
    // wind-up for the coming ball; else the ready stance.
    if (f.celebrate) {
      const wave = Math.sin(f.clock * 7) * 0.15;
      const up = human ? ARMS_UP : P.setFollow;
      preset('left', up, 1);
      preset('right', [[up[0][0] + wave, up[0][1], up[0][2]], up[1]]);
    } else if (shotLive) {
      play('left', last.shot!, age);
      play('right', last.shot!, age);
    } else if (f.missAge < 0.9) {
      preset('left', P.slump);
      preset('right', P.slump);
    } else if (!joints) {
      const pose = held.set
        ? P.set
        : held.bump
          ? P.bump
          : held.dig
            ? P.dig
            : coming.shot && ready > 0
              ? prepare[coming.shot]
              : P.ready;
      const w = held.set || held.bump || held.dig ? 1 : ready > 0 ? ready : 1;
      preset('left', pose, w, P.ready);
      preset('right', pose, w, P.ready);
    }
    // Shots snap faster than idle movement, so contact reads crisply.
    const armRate = shotLive ? 1 - Math.exp(-dt * 32) : rate;
    for (const side of ['left', 'right'] as const) {
      Quaternion.SlerpToRef(
        arms[side].shoulder.rotationQuaternion!,
        goalUpper[side],
        armRate,
        arms[side].shoulder.rotationQuaternion!,
      );
      Quaternion.SlerpToRef(
        arms[side].elbow.rotationQuaternion!,
        goalFore[side],
        armRate,
        arms[side].elbow.rotationQuaternion!,
      );
    }
    // Legs: an athletic stance, the camera's squat, a dig or bump, and loading for the next ball.
    const camDrop = player ? clamp01(player.drop / 0.55) : 0;
    const shotSquat = !shotLive
      ? 0
      : last.shot === 'dig'
        ? 1 - smooth((age - 0.12) / 0.4)
        : last.shot === 'bump'
          ? 0.42 * (1 - smooth((age - 0.05) / 0.3))
          : 0;
    const load = !joints && coming.shot ? loadSquat[coming.shot] * ready : 0;
    const want = Math.max(
      stance,
      camDrop,
      shotSquat,
      load,
      held.dig ? 1 : 0,
      held.bump ? 0.42 : 0,
      f.missAge < 0.9 ? 0.2 : 0,
    );
    squat += (want - squat) * (1 - Math.exp(-dt * 14));
    // A set or smash springs off the floor; the landing gives in the knees.
    if (shotLive && (last.shot === 'set' || last.shot === 'smash') && age < 0.03 && jumpT >= 1)
      jumpT = 0;
    if (f.celebrate && jumpT >= 1) jumpT = 0;
    // A little jump for joy, only while there is time before the next ball.
    if (f.cheerAge < 0.05 && !shotLive && coming.in > 0.9 && jumpT >= 1) jumpT = 0;
    jumpT = Math.min(1, jumpT + dt / 0.5);
    const air = Math.sin(clamp01(jumpT / 0.85) * Math.PI);
    const landing =
      jumpT > 0.85 && jumpT < 1 ? Math.sin(((jumpT - 0.85) / 0.15) * Math.PI) * 0.25 : 0;
    const hop = air * (last.shot === 'smash' ? (human ? 0.32 : 0.26) : 0.18);
    const crouch = Math.min(1, squat + landing);
    const v = dt > 0 ? (x - lastX) / dt : 0;
    lastX = x;
    const moving = Math.min(1, Math.abs(v) / 2.5);
    // Quick side shuffles: feet lift in turn and the body leans into the move.
    stepPhase += dt * 16 * moving;
    tilt += (-v * 0.04 - tilt) * rate;
    const bounce = coming.shot && !moving ? Math.abs(Math.sin(f.clock * 7)) * 0.025 * ready : 0;
    // Standing still the body breathes and shifts its weight a little.
    const calm = shotLive || moving > 0.1 ? 0 : 1 - ready;
    const breath = Math.sin(f.clock * 2.3) * calm;
    const sway = Math.sin(f.clock * 1.15) * calm;
    const bob = Math.abs(Math.sin(stepPhase)) * 0.06 * moving;
    root.position.set(x, (hop + bob + bounce) * playerScale, 0);
    root.rotationQuaternion = Quaternion.RotationYawPitchRollToRef(
      0,
      0,
      Math.max(-0.22, Math.min(0.22, tilt)) + sway * 0.012,
      root.rotationQuaternion!,
    );
    hips.position.y = hipY - 0.3 * crouch - 0.008 * (1 + breath);
    const slump = f.missAge < 0.9 ? Math.sin(clamp01(f.missAge / 0.9) * Math.PI) * 0.3 : 0;
    // The body leans back as the arms go up for a set, forward into a smash.
    const reach =
      shotLive && last.shot === 'set'
        ? -0.12 * Math.sin(clamp01(age / 0.4) * Math.PI)
        : shotLive && last.shot === 'smash'
          ? 0.25 * Math.sin(clamp01((age - 0.08) / 0.45) * Math.PI)
          : 0;
    // A smash comes from the shoulders: they wind up to the right and swing through to the left.
    const swing = age + contactAt.smash;
    const twist =
      shotLive && last.shot === 'smash'
        ? swing < 0.09
          ? 0.4 * smooth(swing / 0.09)
          : 0.4 - 0.85 * smooth((swing - 0.09) / 0.14) + 0.45 * smooth((swing - 0.34) / 0.28)
        : 0;
    Quaternion.RotationYawPitchRollToRef(
      twist,
      0.38 * crouch + slump + reach + 0.014 * breath,
      sway * -0.02,
      torso.rotationQuaternion!,
    );
    for (const side of ['left', 'right'] as const) {
      const s = side === 'left' ? -1 : 1;
      const lift = Math.max(0, Math.sin(stepPhase + (s > 0 ? 0 : Math.PI))) * moving;
      // Thigh forward and outward, shin back: the knees bend and the feet stay under the hips.
      Quaternion.RotationYawPitchRollToRef(
        0,
        -1.15 * crouch - 0.45 * lift + air * 0.25,
        s * (0.14 * crouch + (human ? 0.11 : 0.06) + 0.1 * moving),
        legs[side].hip.rotationQuaternion!,
      );
      Quaternion.RotationYawPitchRollToRef(
        0,
        2.0 * crouch + 0.9 * lift + air * 0.5,
        0,
        legs[side].knee.rotationQuaternion!,
      );
      Quaternion.RotationYawPitchRollToRef(
        0,
        -0.85 * crouch - 0.2 * lift + air * 0.35,
        0,
        legs[side].ankle.rotationQuaternion!,
      );
    }
    // The head follows the ball.
    const hx = f.ball.x - x,
      hy = f.ball.y - (1.55 + hop) * playerScale,
      hz = Math.max(0.3, f.ball.z);
    const yaw = Math.max(-0.9, Math.min(0.9, Math.atan2(hx, hz)));
    const pitch = Math.max(-0.5, Math.min(0.6, -Math.atan2(hy, Math.hypot(hx, hz))));
    lookYaw += (yaw - lookYaw) * rate;
    lookPitch += (pitch - lookPitch - 0.38 * crouch - slump) * rate;
    Quaternion.RotationYawPitchRollToRef(
      lookYaw,
      lookPitch + (f.missAge < 0.9 ? 0.35 : 0),
      0,
      neckQ,
    );
    head.rotationQuaternion!.copyFrom(neckQ);
    shadow.position.x = x;
    shadow.scaling.setAll(1 - hop * 1.8);
    shade.alpha = 0.38 - hop * 0.6;
  }

  return {
    root,
    update,
    hands,
    wear,
    meshes,
    /** The soft disc under the feet, or his own shadow; it lies in the scene, not under `root`. */
    shadow: ownShadow?.mesh ?? shadow,
    /** True when the sculpted player is in use or the real-looking person is in use (false: simple shapes). */
    get modelled() {
      return modelled;
    },
  };
}
