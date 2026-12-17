/** The player as a glowing figure. Joints glide between tracker results. */
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { BODY_JOINTS, type BodyJoint, type BodyMove, type BodyState } from '@mp/motion-core';
import type { Stage } from '../stage/createStage';
import { logicalToWorld } from '../stage/logicalToWorld';
import { AimGlide, type Point } from '../stage/aimGlide';

type Tint = 'left' | 'right' | 'middle';
const COLORS: Record<Tint, Color3> = {
  left: new Color3(0.1, 0.85, 1),
  right: new Color3(1, 0.2, 0.85),
  middle: new Color3(0.75, 0.8, 1),
};
const REST_GLOW = 0.7;

const BONES: readonly (readonly [BodyJoint, BodyJoint, number, Tint])[] = [
  ['leftShoulder', 'rightShoulder', 0.2, 'middle'],
  ['leftHip', 'rightHip', 0.2, 'middle'],
  ['leftShoulder', 'leftHip', 0.2, 'middle'],
  ['rightShoulder', 'rightHip', 0.2, 'middle'],
  ['leftShoulder', 'leftElbow', 0.16, 'left'],
  ['leftElbow', 'leftWrist', 0.14, 'left'],
  ['rightShoulder', 'rightElbow', 0.16, 'right'],
  ['rightElbow', 'rightWrist', 0.14, 'right'],
  ['leftHip', 'leftKnee', 0.18, 'left'],
  ['leftKnee', 'leftAnkle', 0.16, 'left'],
  ['rightHip', 'rightKnee', 0.18, 'right'],
  ['rightKnee', 'rightAnkle', 0.16, 'right'],
];

export interface BodyFigure {
  /** Move or scale this to place the figure; the player's own movement comes on top. */
  readonly root: TransformNode;
  /** Brightens the part that made the move; fades back smoothly. */
  react(move: BodyMove): void;
  /** Drawn middle of the shoulders in world units, or null while no figure shows. */
  getFigure(): Point | null;
  dispose(): void;
}

/** Pass the game: `createBodyFigure(game)`. */
export function createBodyFigure(game: {
  readonly stage: Stage;
  readonly player: BodyState;
}): BodyFigure {
  const { stage } = game;
  const { scene } = stage;
  const matte = (name: string, color: Color3): PBRMaterial => {
    const m = new PBRMaterial(name, scene);
    m.albedoColor = color;
    m.metallic = 0;
    m.roughness = 0.8;
    return m;
  };
  const glow: Record<Tint, number> = { left: REST_GLOW, right: REST_GLOW, middle: REST_GLOW };
  const mats = {} as Record<Tint, PBRMaterial>;
  for (const tint of ['left', 'right', 'middle'] as const) {
    mats[tint] = matte(`body-${tint}`, COLORS[tint].scale(0.4));
  }
  const root = new TransformNode('body-figure', scene);
  const part = (mesh: Mesh, tint: Tint): Mesh => {
    mesh.parent = root;
    mesh.material = mats[tint];
    mesh.setEnabled(false);
    stage.glow.addIncludedOnlyMesh(mesh);
    stage.addShadowCaster(mesh);
    return mesh;
  };
  const bones = BONES.map(([a, b, width, tint]) => {
    const mesh = MeshBuilder.CreateCylinder(
      `${a}-${b}`,
      { height: 1, diameter: width, tessellation: 16 },
      scene,
    );
    mesh.rotationQuaternion = new Quaternion();
    return { a, b, mesh: part(mesh, tint) };
  });
  const ball = (name: string, diameter: number, tint: Tint): Mesh =>
    part(MeshBuilder.CreateSphere(name, { diameter, segments: 20 }, scene), tint);
  const balls: readonly { joint: BodyJoint; mesh: Mesh }[] = [
    { joint: 'nose', mesh: ball('head', 1.05, 'middle') },
    { joint: 'leftWrist', mesh: ball('left-fist', 0.42, 'left') },
    { joint: 'rightWrist', mesh: ball('right-fist', 0.42, 'right') },
    { joint: 'leftAnkle', mesh: ball('left-foot', 0.32, 'left') },
    { joint: 'rightAnkle', mesh: ball('right-foot', 0.32, 'right') },
  ];

  const glides = new Map<BodyJoint, AimGlide>(BODY_JOINTS.map((j) => [j, new AimGlide()]));
  const drawn = new Map<BodyJoint, Point>();
  const up = Vector3.Up();
  const dir = new Vector3();
  let time = 0;

  const off = stage.onFrame((dtMs) => {
    time += dtMs;
    const { joints, timestampMs } = game.player;
    for (const joint of BODY_JOINTS) {
      const glide = glides.get(joint)!;
      const j = joints?.[joint];
      const p = glide.update(j?.visible ? j : null, time, dtMs, timestampMs);
      if (p) drawn.set(joint, logicalToWorld(p.x, p.y));
      else drawn.delete(joint);
    }
    for (const { a, b, mesh } of bones) {
      const p = drawn.get(a);
      const q = drawn.get(b);
      mesh.setEnabled(!!p && !!q);
      if (!p || !q) continue;
      dir.set(q.x - p.x, q.y - p.y, 0);
      const length = Math.max(dir.length(), 0.01);
      mesh.position.set((p.x + q.x) / 2, (p.y + q.y) / 2, 0);
      mesh.scaling.y = length;
      Quaternion.FromUnitVectorsToRef(up, dir.scaleInPlace(1 / length), mesh.rotationQuaternion!);
    }
    for (const { joint, mesh } of balls) {
      const p = drawn.get(joint);
      mesh.setEnabled(!!p);
      if (p) mesh.position.set(p.x, p.y, 0);
    }
    for (const tint of ['left', 'right', 'middle'] as const) {
      glow[tint] += (REST_GLOW - glow[tint]) * (1 - Math.exp(-dtMs / 300));
      mats[tint].emissiveColor = COLORS[tint].scale(glow[tint]);
    }
  });

  return {
    root,
    react(move): void {
      const peak = stage.reducedMotion ? 1 : 1.5;
      if (move.type === 'punch') glow[move.hand] = peak;
      else if (move.type === 'kick') glow[move.leg] = peak;
      else glow.middle = peak;
    },
    getFigure(): Point | null {
      const a = drawn.get('leftShoulder');
      const b = drawn.get('rightShoulder');
      return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null;
    },
    dispose: () => off(),
  };
}
