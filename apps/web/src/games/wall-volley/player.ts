/**
 * The volleyball player, built from simple shapes so every joint can follow the real player:
 * orange and blue jersey with number 7, headband, knee pads. Faces the wall (+z); the camera
 * sees the back. Origin at the soles.
 */
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { BodyState, Stage } from '@mp/game-kit';
import type { Shot } from './rally';

type Side = 'left' | 'right';
const down = new Vector3(0, -1, 0);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => clamp01(v) ** 2 * (3 - 2 * clamp01(v));

/** Upper arm and forearm directions in the torso's space, for the right arm (x mirrored for left). */
type ArmPose = readonly [
  upper: readonly [number, number, number],
  fore: readonly [number, number, number],
];
const POSES: Readonly<Record<'ready' | Shot | 'windup', ArmPose>> = {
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

export function volleyPlayer(stage: Stage) {
  const { scene } = stage;
  const skin = mat(stage, 'wv skin', '#b86a43', 0.1);
  const jersey = mat(stage, 'wv jersey', '#ff6a13', 0.14);
  const shorts = mat(stage, 'wv shorts', '#3a5cff', 0.12);
  const band = mat(stage, 'wv band', '#2ec4ff', 0.35);
  const hair = mat(stage, 'wv hair', '#24160f', 0.02);
  const white = mat(stage, 'wv white', '#f4f6ff', 0.15);
  const pad = mat(stage, 'wv pad', '#1d2233', 0.02);
  const sole = mat(stage, 'wv sole', '#39ffb4', 0.5);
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
  const hips = node('hips', root, 0, 0.82);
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
  const cap = add(
    B.CreateSphere('hair', { diameter: 0.42, segments: 16, slice: 0.6 }, scene),
    head,
    hair,
  );
  cap.position.y = 0.01;
  cap.rotation.x = -0.25;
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
      B.CreateSphere('sleeve', { diameter: 0.17, segments: 10 }, scene),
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
  for (const m of meshes) stage.addShadowCaster(m);

  // Soft shadow under the feet.
  const shade = new StandardMaterial('wv player shadow', scene);
  shade.disableLighting = true;
  shade.diffuseColor.setAll(0);
  shade.emissiveColor.setAll(0);
  shade.alpha = 0.35;
  const shadow = B.CreateDisc('wv player shadow', { radius: 0.42, tessellation: 24 }, scene);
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

  /**
   * Draws one frame. `x` is the court position, `shot` the last shot and seconds since it,
   * `held` a pose shown right now (keyboard or camera), `player` the camera body (or null).
   */
  function update(
    dt: number,
    x: number,
    last: { shot: Shot | null; age: number },
    held: { set: boolean; bump: boolean; dig: boolean },
    player: BodyState | null,
    celebrate = false,
  ) {
    const rate = 1 - Math.exp(-dt * 16);
    // Arms: a shot plays its move; otherwise the camera's arms, else a held pose, else ready.
    const age = last.age;
    if (last.shot === 'smash' && age < 0.45) {
      const w = smooth(age / 0.12);
      if (age < 0.12) preset('right', POSES.windup, w, POSES.ready);
      else preset('right', POSES.smash, smooth((age - 0.12) / 0.12), POSES.windup);
      preset('left', POSES.ready);
    } else if (last.shot && age < 0.4) {
      preset('left', POSES[last.shot]);
      preset('right', POSES[last.shot]);
    } else if (celebrate) {
      preset('left', POSES.set);
      preset('right', POSES.set);
    } else if (!(player && fromJoints(player))) {
      const pose = held.set
        ? POSES.set
        : held.bump
          ? POSES.bump
          : held.dig
            ? POSES.dig
            : POSES.ready;
      preset('left', pose);
      preset('right', pose);
    }
    for (const side of ['left', 'right'] as const) {
      Quaternion.SlerpToRef(
        arms[side].shoulder.rotationQuaternion!,
        goalUpper[side],
        rate,
        arms[side].shoulder.rotationQuaternion!,
      );
      Quaternion.SlerpToRef(
        arms[side].elbow.rotationQuaternion!,
        goalFore[side],
        rate,
        arms[side].elbow.rotationQuaternion!,
      );
    }
    // Legs: squat from the camera, a dig or a bump.
    const camDrop = player ? clamp01(player.drop / 0.55) : 0;
    const want = Math.max(
      camDrop,
      held.dig || (last.shot === 'dig' && age < 0.45) ? 1 : 0,
      held.bump || (last.shot === 'bump' && age < 0.35) ? 0.35 : 0,
    );
    squat += (want - squat) * (1 - Math.exp(-dt * 12));
    // A set or smash lifts the player off the ground a little.
    if (last.shot && (last.shot === 'set' || last.shot === 'smash') && age < 0.02) jumpT = 0;
    jumpT = Math.min(1, jumpT + dt / 0.45);
    const hop = Math.sin(jumpT * Math.PI) * 0.18 * (1 - squat);
    const v = dt > 0 ? (x - lastX) / dt : 0;
    lastX = x;
    const moving = Math.min(1, Math.abs(v) / 3);
    stepPhase += dt * 14 * moving;
    tilt += (-v * 0.035 - tilt) * rate;
    const bob = Math.abs(Math.sin(stepPhase)) * 0.05 * moving;
    root.position.set(x, hop + bob, 0);
    root.rotationQuaternion = Quaternion.RotationYawPitchRollToRef(
      0,
      0,
      Math.max(-0.2, Math.min(0.2, tilt)),
      root.rotationQuaternion!,
    );
    hips.position.y = 0.82 - 0.3 * squat;
    Quaternion.RotationYawPitchRollToRef(0, 0.35 * squat, 0, torso.rotationQuaternion!);
    for (const side of ['left', 'right'] as const) {
      const s = side === 'left' ? -1 : 1;
      const swing = Math.sin(stepPhase + (s > 0 ? 0 : Math.PI)) * 0.35 * moving;
      // Thigh forward and outward, shin back: the knees bend and the feet stay under the hips.
      Quaternion.RotationYawPitchRollToRef(
        0,
        -1.15 * squat,
        s * (0.12 * squat + 0.05) + swing * 0.4,
        legs[side].hip.rotationQuaternion!,
      );
      Quaternion.RotationYawPitchRollToRef(0, 2.0 * squat, 0, legs[side].knee.rotationQuaternion!);
    }
    shadow.position.x = x;
    shadow.scaling.setAll(1 - hop * 1.5);
  }

  return { root, update };
}
