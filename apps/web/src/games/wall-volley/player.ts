/**
 * The volleyball player, built from simple shapes so every joint can follow the real player:
 * orange and blue jersey with number 7, headband, knee pads. Faces the wall (+z); the camera
 * sees the back. Origin at the soles.
 */
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { BodyState, Stage } from '@mp/game-kit';
import { playerScale, type Shot } from './rally';
import type { PartName, PlayerModel } from './model';

type Side = 'left' | 'right';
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

function mat(stage: Stage, name: string, hex: string, glow = 0.06) {
  const m = new StandardMaterial(name, stage.scene);
  m.diffuseColor = Color3.FromHexString(hex);
  m.emissiveColor = Color3.FromHexString(hex).scale(glow);
  m.specularColor.setAll(0.12);
  m.specularPower = 24;
  return m;
}

/**
 * Builds the player. With `model` (the Blender player) its parts hang on the rig's joints; without
 * it, or if it fails, the player is made of simple shapes. Both move the same way.
 */
export function volleyPlayer(stage: Stage, model: PlayerModel | null = null) {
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
  // Light catches the edges, so the player stands out from the court on every tier.
  for (const m of [skin, jersey, shorts, hair, white, pad]) {
    const rim = new FresnelParameters();
    rim.bias = 0.12;
    rim.power = 2.2;
    rim.leftColor = new Color3(3, 4, 6.5);
    rim.rightColor = Color3.White();
    m.emissiveFresnelParameters = rim;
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
  // Number 7 on the back, facing the camera.
  const numTex = new DynamicTexture('wv number', { width: 128, height: 128 }, scene, true);
  const ctx = numTex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 104px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('7', 64, 70);
  numTex.hasAlpha = true;
  numTex.update();
  const numMat = new StandardMaterial('wv number', scene);
  numMat.diffuseTexture = numTex;
  numMat.emissiveColor = new Color3(0.9, 0.9, 0.9);
  numMat.useAlphaFromDiffuseTexture = true;
  numMat.disableLighting = true;
  const number = add(B.CreatePlane('number', { size: 0.24 }, scene), torso, numMat);
  number.position.set(0, 0.27, -0.145);
  number.rotation.y = Math.PI;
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
    const shoe = add(
      B.CreateCapsule('shoe', { radius: 0.07, height: 0.24, tessellation: 10 }, scene),
      knee,
      white,
    );
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.37, 0.05);
    const soleMesh = add(
      B.CreateBox('sole', { width: 0.12, height: 0.025, depth: 0.24 }, scene),
      knee,
      sole,
    );
    soleMesh.position.set(0, -0.425, 0.05);
    return { hip, knee };
  };
  const arms = { left: arm('left'), right: arm('right') };
  const legs = { left: leg('left'), right: leg('right') };

  /** Swaps the simple shapes for the Blender player: same joints, moved to its proportions. */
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
    };
    const looks: Record<string, StandardMaterial> = {
      jersey,
      trim: mat(stage, 'wv trim', '#1e8bff', 0.3),
      shorts,
      skin,
      hair,
      pad,
      white,
      sole,
      eye: mat(stage, 'wv eye', '#ffffff', 0.4),
      pupil: mat(stage, 'wv pupil', '#1a1020', 0),
      mouth: mat(stage, 'wv mouth', '#5a1520', 0.05),
    };
    const built: Mesh[] = [];
    for (const piece of m.pieces) {
      const mesh = new Mesh('wv model ' + piece.part + ' ' + piece.mat, scene);
      const data = new VertexData();
      data.positions = piece.positions;
      data.normals = piece.normals;
      data.indices = piece.indices;
      data.applyToMesh(mesh);
      mesh.material = looks[piece.mat] ?? skin;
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
    modelled = true;
  }
  let modelled = false;
  if (model) {
    try {
      attach(model);
    } catch (err) {
      console.warn('[wall-volley] player model not used:', err);
    }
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
        preset(side, POSES.ready);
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

  /** What the character needs to know each frame. */
  interface Frame {
    dt: number;
    /** Seconds on the game clock (keeps running in slow motion, but slower). */
    clock: number;
    x: number;
    ball: { x: number; y: number; z: number };
    last: { shot: Shot | null; age: number };
    held: { set: boolean; bump: boolean; dig: boolean };
    player: BodyState | null;
    /** The next ball's shot and seconds until it arrives (Infinity when none is coming). */
    coming: { shot: Shot | null; in: number };
    /** Seconds since the last missed ball. */
    missAge: number;
    /** Seconds since something to be happy about: a ring, or ten in a row. */
    cheerAge: number;
    celebrate: boolean;
  }

  /** A shot as poses over time: anticipation, contact, follow-through, recovery. */
  const TIMELINE: Readonly<Record<Shot, readonly (readonly [number, ArmPose])[]>> = {
    set: [
      [0, POSES.load],
      [0.07, POSES.set],
      [0.3, POSES.setFollow],
      [0.55, POSES.ready],
    ],
    bump: [
      [0, POSES.bump],
      [0.1, POSES.bump],
      [0.32, POSES.bumpFollow],
      [0.55, POSES.ready],
    ],
    dig: [
      [0, POSES.dig],
      [0.14, POSES.dig],
      [0.36, POSES.bumpFollow],
      [0.6, POSES.ready],
    ],
    smash: [
      [0, POSES.windup],
      [0.09, POSES.windup],
      [0.17, POSES.smash],
      [0.36, POSES.smashFollow],
      [0.62, POSES.ready],
    ],
  };
  function play(side: Side, shot: Shot, age: number) {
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
    [0, POSES.point],
    [0.12, POSES.point],
    [0.3, POSES.ready],
    [0.62, POSES.ready],
  ];
  const prepare: Readonly<Record<Shot, ArmPose>> = {
    set: POSES.load,
    bump: POSES.bump,
    dig: POSES.dig,
    smash: POSES.load,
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

  function update(f: Frame) {
    const { dt, x, last, held, player, coming } = f;
    const rate = 1 - Math.exp(-dt * 18);
    const age = last.age;
    const joints = !!player && fromJoints(player);
    const shotLive = last.shot !== null && age < (last.shot === 'smash' ? 0.62 : 0.58);
    // How far into the wind-up for the next ball (0 far away .. 1 at contact).
    const ready = coming.shot && Number.isFinite(coming.in) ? smooth(1 - coming.in / 0.7) : 0;
    // Arms: a shot plays its timeline; otherwise the camera's arms; else a held key or the
    // wind-up for the coming ball; else the ready stance.
    if (f.celebrate) {
      const wave = Math.sin(f.clock * 7) * 0.15;
      preset('left', POSES.setFollow, 1);
      preset('right', [
        [POSES.setFollow[0][0] + wave, POSES.setFollow[0][1], POSES.setFollow[0][2]],
        POSES.setFollow[1],
      ]);
    } else if (shotLive) {
      play('left', last.shot!, age);
      play('right', last.shot!, age);
    } else if (f.missAge < 0.9) {
      preset('left', POSES.slump);
      preset('right', POSES.slump);
    } else if (!joints) {
      const pose = held.set
        ? POSES.set
        : held.bump
          ? POSES.bump
          : held.dig
            ? POSES.dig
            : coming.shot && ready > 0
              ? prepare[coming.shot]
              : POSES.ready;
      const w = held.set || held.bump || held.dig ? 1 : ready > 0 ? ready : 1;
      preset('left', pose, w, POSES.ready);
      preset('right', pose, w, POSES.ready);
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
      0.12,
      camDrop,
      shotSquat,
      load,
      held.dig ? 1 : 0,
      held.bump ? 0.42 : 0,
      f.missAge < 0.9 ? 0.2 : 0,
    );
    squat += (want - squat) * (1 - Math.exp(-dt * 14));
    // A set or smash springs off the floor; the landing gives in the knees.
    if ((last.shot === 'set' || last.shot === 'smash') && age < 0.03 && jumpT >= 1) jumpT = 0;
    if (f.celebrate && jumpT >= 1) jumpT = 0;
    // A little jump for joy, only while there is time before the next ball.
    if (f.cheerAge < 0.05 && !shotLive && coming.in > 0.9 && jumpT >= 1) jumpT = 0;
    jumpT = Math.min(1, jumpT + dt / 0.5);
    const air = Math.sin(clamp01(jumpT / 0.85) * Math.PI);
    const landing =
      jumpT > 0.85 && jumpT < 1 ? Math.sin(((jumpT - 0.85) / 0.15) * Math.PI) * 0.25 : 0;
    const hop = air * (last.shot === 'smash' ? 0.26 : 0.18);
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
    const twist =
      shotLive && last.shot === 'smash'
        ? age < 0.09
          ? 0.4 * smooth(age / 0.09)
          : 0.4 - 0.85 * smooth((age - 0.09) / 0.14) + 0.45 * smooth((age - 0.34) / 0.28)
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
        s * (0.14 * crouch + 0.06 + 0.1 * moving),
        legs[side].hip.rotationQuaternion!,
      );
      Quaternion.RotationYawPitchRollToRef(
        0,
        2.0 * crouch + 0.9 * lift + air * 0.5,
        0,
        legs[side].knee.rotationQuaternion!,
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
    meshes,
    /** True when the Blender player is in use (false: simple shapes). */
    get modelled() {
      return modelled;
    },
  };
}
