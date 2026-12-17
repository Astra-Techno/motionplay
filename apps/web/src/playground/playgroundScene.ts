/**
 * The Hand Playground scene: two glowing hand orbs, a soft floor and a few
 * Havok balls the orbs can push. Renderer-side only; input arrives as a
 * `HandsSnapshot` getter.
 */
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate';
import {
  PhysicsMotionType,
  PhysicsShapeType,
} from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import type { HandId } from '@mp/motion-core';
import type { HandsSnapshot } from '@mp/game-kit/internal/input/handInput';
import {
  WORLD_HEIGHT,
  WORLD_WIDTH,
  logicalToWorld,
  worldToLogical,
  enableHavokPhysics,
  type Stage,
} from '@mp/game-kit/internal/stage/index';
import { ORB_RADIUS, approach, clampOrbToPlayArea, orbLook } from './orbs';
import { AimGlide } from '@mp/game-kit/internal/stage/aimGlide';

const BALL_COUNT = 8;
const ORB_COLORS: Record<HandId, Color3> = {
  left: new Color3(0.1, 0.85, 1),
  right: new Color3(1, 0.2, 0.85),
};
const BALL_COLORS = [
  new Color3(1, 0.75, 0.2),
  new Color3(0.4, 1, 0.5),
  new Color3(0.6, 0.55, 1),
  new Color3(1, 0.5, 0.45),
];

export interface OrbReport {
  readonly present: boolean;
  /** Logical 1280x720 position of the orb. */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export interface PlaygroundScene {
  getOrbs(): Record<HandId, OrbReport>;
  /** True if Havok loaded and balls are active. */
  hasPhysics(): boolean;
  dispose(): void;
}

interface Orb {
  readonly mesh: Mesh;
  readonly mat: PBRMaterial;
  readonly base: Color3;
  scale: number;
  glow: number;
  physics: PhysicsAggregate | null;
  present: boolean;
}

function makeOrb(stage: Stage, id: HandId): Orb {
  const mesh = MeshBuilder.CreateSphere(
    `orb-${id}`,
    { diameter: ORB_RADIUS * 2, segments: 32 },
    stage.scene,
  );
  const mat = new PBRMaterial(`orb-${id}-mat`, stage.scene);
  const base = ORB_COLORS[id];
  mat.albedoColor = base.scale(0.4);
  mat.emissiveColor = base;
  mat.metallic = 0;
  mat.roughness = 0.25;
  mesh.material = mat;
  // Always drawn over the balls and the floor (own rendering group, depth cleared before it).
  mesh.renderingGroupId = 1;
  stage.glow.addIncludedOnlyMesh(mesh);
  mesh.position.set(id === 'left' ? -3 : 3, 0, 0);
  return { mesh, mat, base, scale: 1, glow: 1, physics: null, present: false };
}

export async function createPlaygroundScene(
  stage: Stage,
  getHands: () => HandsSnapshot,
  options: { physics?: boolean } = {},
): Promise<PlaygroundScene> {
  const { scene } = stage;

  // Soft floor with a back wall, both dark and slightly glossy.
  const floorMat = new PBRMaterial('floor-mat', scene);
  floorMat.albedoColor = new Color3(0.1, 0.13, 0.26);
  floorMat.metallic = 0;
  floorMat.roughness = 0.55;
  const floor = MeshBuilder.CreateBox(
    'floor',
    { width: WORLD_WIDTH * 3, height: 1, depth: 1.2 },
    scene,
  );
  floor.position.set(0, -WORLD_HEIGHT / 2 - 0.5, 0);
  floor.material = floorMat;
  floor.receiveShadows = true;
  const back = MeshBuilder.CreatePlane(
    'back',
    { width: WORLD_WIDTH * 3, height: WORLD_HEIGHT * 3 },
    scene,
  );
  back.position.set(0, 0, 0.6);
  const backMat = new PBRMaterial('back-mat', scene);
  backMat.albedoColor = new Color3(0.07, 0.09, 0.2);
  backMat.metallic = 0;
  backMat.roughness = 1;
  back.material = backMat;
  back.receiveShadows = true;

  const orbs: Record<HandId, Orb> = {
    left: makeOrb(stage, 'left'),
    right: makeOrb(stage, 'right'),
  };

  const balls: Mesh[] = [];
  let physicsOn = false;
  if (options.physics ?? true) {
    const handle = await enableHavokPhysics(scene);
    if (handle) {
      physicsOn = true;
      const kinematic = (mesh: Mesh, shape: PhysicsShapeType): PhysicsAggregate =>
        new PhysicsAggregate(mesh, shape, { mass: 0, restitution: 0.6, friction: 0.4 }, scene);
      new PhysicsAggregate(floor, PhysicsShapeType.BOX, { mass: 0, restitution: 0.7 }, scene);
      // Invisible boundary walls keep the balls inside the play space (thin z slab too).
      const wall = (
        name: string,
        w: number,
        h: number,
        d: number,
        x: number,
        y: number,
        z: number,
      ): void => {
        const m = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
        m.position.set(x, y, z);
        m.isVisible = false;
        new PhysicsAggregate(m, PhysicsShapeType.BOX, { mass: 0, restitution: 0.7 }, scene);
      };
      wall('wall-l', 1, WORLD_HEIGHT * 3, 4, -WORLD_WIDTH / 2 - 0.5, 0, 0);
      wall('wall-r', 1, WORLD_HEIGHT * 3, 4, WORLD_WIDTH / 2 + 0.5, 0, 0);
      wall('ceiling', WORLD_WIDTH * 3, 1, 4, 0, WORLD_HEIGHT / 2 + 3, 0);
      wall('slab-back', WORLD_WIDTH * 3, WORLD_HEIGHT * 3, 1, 0, 0, 0.95);
      wall('slab-front', WORLD_WIDTH * 3, WORLD_HEIGHT * 3, 1, 0, 0, -0.95);

      for (const id of ['left', 'right'] as const) {
        const orb = orbs[id];
        const agg = kinematic(orb.mesh, PhysicsShapeType.SPHERE);
        agg.body.setMotionType(PhysicsMotionType.ANIMATED);
        orb.physics = agg;
      }

      for (let i = 0; i < BALL_COUNT; i++) {
        const r = 0.32 + (i % 3) * 0.06;
        const ball = MeshBuilder.CreateSphere(
          `ball-${i}`,
          { diameter: r * 2, segments: 24 },
          scene,
        );
        const mat = new PBRMaterial(`ball-${i}-mat`, scene);
        const c = BALL_COLORS[i % BALL_COLORS.length] as Color3;
        mat.albedoColor = c;
        mat.emissiveColor = c.scale(0.15);
        mat.metallic = 0.1;
        mat.roughness = 0.35;
        ball.material = mat;
        ball.position.set(-5 + i * 1.4, 1 + (i % 4) * 0.8, 0);
        const agg = new PhysicsAggregate(
          ball,
          PhysicsShapeType.SPHERE,
          { mass: 1, restitution: 0.85, friction: 0.3 },
          scene,
        );
        agg.body.setLinearDamping(0.05);
        agg.body.setAngularDamping(0.3);
        balls.push(ball);
        stage.addShadowCaster(ball);
      }
    }
  }
  for (const id of ['left', 'right'] as const) stage.addShadowCaster(orbs[id].mesh);

  const identity = Quaternion.Identity();
  const glides = { left: new AimGlide(), right: new AimGlide() };
  const target = new Vector3();
  let time = 0;
  const off = stage.onFrame((dtMs) => {
    time += dtMs;
    const hands = getHands();
    for (const id of ['left', 'right'] as const) {
      const hand = hands[id];
      const orb = orbs[id];
      orb.present = hand.present;
      const look = orbLook(hand);
      orb.scale = approach(orb.scale, look.scale, dtMs);
      // Glide between tracker samples (10-30 Hz) so the orb moves every rendered frame.
      if (!hand.present) glides[id].reset();
      const p = hand.present
        ? glides[id].update(hand.predicted ?? hand.aim, time, dtMs, hand.sampledAt)
        : hand.aim;
      if (p) {
        // Clamp inside the play area so the whole orb stays visible, whatever the hand mapping says.
        const c = clampOrbToPlayArea(p.x, p.y, orb.scale);
        const w = logicalToWorld(c.x, c.y);
        target.set(w.x, w.y, 0);
      } else {
        target.copyFrom(orb.mesh.position);
      }
      orb.glow = approach(orb.glow, look.glow, dtMs);
      // Slow, gentle breathing (0.25 Hz, +-4%); off with reduced motion. Never strobes.
      const breathe = stage.reducedMotion ? 1 : 1 + 0.04 * Math.sin((time / 1000) * Math.PI * 0.5);
      orb.mesh.scaling.setAll(orb.scale * breathe);
      orb.mat.emissiveColor = orb.base.scale(orb.glow);
      if (orb.physics) {
        orb.mesh.position.copyFrom(target);
        orb.physics.body.setTargetTransform(target, identity);
      } else {
        orb.mesh.position.copyFrom(target);
      }
    }
  });

  return {
    getOrbs(): Record<HandId, OrbReport> {
      const out = {} as Record<HandId, OrbReport>;
      for (const id of ['left', 'right'] as const) {
        const o = orbs[id];
        const l = worldToLogical(o.mesh.position.x, o.mesh.position.y);
        out[id] = { present: o.present, x: l.x, y: l.y, scale: o.scale };
      }
      return out;
    },
    hasPhysics: () => physicsOn,
    dispose(): void {
      off();
    },
  };
}
