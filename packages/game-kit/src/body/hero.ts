/**
 * The player as an animated 3D character, seen from behind while playing and from the front between
 * rounds. Legs and body are animated; arms follow the player's own arms; punches, kicks, jumps,
 * ducks and dodges come from the detected moves, so the keyboard looks the same as the camera.
 */
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { BodyJoint, BodyMove, BodySide, BodyState, SessionPhase } from '@mp/motion-core';
import type { Stage } from '../stage/createStage';
import { makeMatte } from '../stage/loadModel';
import frogUrl from '../../assets/hero-frog.glb?url';

export interface HeroOptions {
  /** Own character with the same bone and animation names. Default: the frog astronaut. */
  readonly url?: string;
  /** Height in world units. */
  readonly height?: number;
}

export interface Hero {
  /** Where the hero stands (the feet). Jumps and leaning come on top. */
  readonly root: TransformNode;
  /** Shows a move: pass every move from `game.onAnyMove`. */
  react(move: BodyMove): void;
  /** Stumbles after a hit. */
  stumble(): void;
  /** Running speed of the legs; 1 is normal. */
  setPace(pace: number): void;
  dispose(): void;
}

const MODEL_HEIGHT = 2.35;
const JUMP_HEIGHT = 1.9;
const JUMP_MS = 720;
const PUNCH_MS = 380;
const KICK_MS = 460;
const STUMBLE_MS = 560;
/** Lengths of upper and lower arm, in shoulder-to-hip lengths: what is missing points forward. */
const ARM = [0.6, 0.55] as const;

const POSES = ['Idle', 'Run', 'Duck', 'Jump_Idle', 'HitReact', 'Yes'] as const;
type Pose = (typeof POSES)[number];
/** Only a part of these is used: the held middle of a pose. */
const PART: Partial<Record<Pose, readonly [number, number]>> = { Duck: [0.3, 0.42] };

const SIDES = ['left', 'right'] as const;
const sign = (s: BodySide): number => (s === 'left' ? -1 : 1);
const ease = (dtMs: number, ms: number): number => 1 - Math.exp(-dtMs / ms);
/** 0 -> 1 -> 0: out fast, short hold, back slower. */
const strike = (left: number, total: number): number => {
  const k = 1 - left / total;
  return left <= 0 ? 0 : Math.min(1, k / 0.2, (1 - k) / 0.45);
};

export async function createHero(
  game: { readonly stage: Stage; readonly player: BodyState; readonly phase: SessionPhase },
  options: HeroOptions = {},
): Promise<Hero> {
  const { stage } = game;
  const { scene } = stage;
  const container = await LoadAssetContainerAsync(options.url ?? frogUrl, scene, {
    pluginExtension: '.glb',
  });
  makeMatte(container, 0.55);
  container.addAllToScene();

  const root = new TransformNode('hero', scene);
  const body = new TransformNode('hero-body', scene);
  body.parent = root;
  body.scaling.setAll((options.height ?? 2.6) / MODEL_HEIGHT);
  for (const node of container.rootNodes) (node as TransformNode).parent = body;
  for (const m of container.meshes) {
    if (m.name.includes('Pistol') || m.name.includes('Icosphere')) m.setEnabled(false);
    else if (m instanceof Mesh && m.getTotalVertices() > 0) {
      m.alwaysSelectAsActiveMesh = true; // its box does not follow the bones
      stage.addShadowCaster(m);
    }
  }

  // Soft shadow under the feet: shows the height of a jump, also when real shadows are off.
  const soft = new DynamicTexture('hero-shadow', 64, scene, false);
  const g = soft.getContext();
  const round = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  round.addColorStop(0, 'rgba(0,0,0,0.75)');
  round.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = round;
  g.fillRect(0, 0, 64, 64);
  soft.hasAlpha = true;
  soft.update();
  const shade = MeshBuilder.CreateGround('hero-shadow', { width: 2.4, height: 1.9 }, scene);
  const shadeMat = new StandardMaterial('hero-shadow', scene);
  shadeMat.diffuseColor = shadeMat.specularColor = Color3.Black();
  shadeMat.opacityTexture = soft;
  shadeMat.disableLighting = true;
  shade.material = shadeMat;
  shade.parent = root;
  shade.position.y = 0.11;

  const node = (name: string): TransformNode => {
    const n = container.transformNodes.find((t) => t.name === name);
    if (!n) throw new Error(`hero: bone ${name} is missing`);
    return n;
  };
  const limbs = (s: BodySide) => {
    const tag = s === 'left' ? 'L' : 'R';
    return {
      upperArm: node(`UpperArm.${tag}`),
      lowerArm: node(`LowerArm.${tag}`),
      upperLeg: node(`UpperLeg.${tag}`),
      lowerLeg: node(`LowerLeg.${tag}`),
      legEnd: node(`LowerLeg.${tag}_end`),
      foot: node(`Foot.${tag}`),
    };
  };
  const bones = { left: limbs('left'), right: limbs('right') };

  const groups = {} as Record<Pose, AnimationGroup>;
  for (const g of container.animationGroups) g.stop();
  for (const pose of POSES) {
    const g = container.animationGroups.find((a) => a.name.split('|').at(-1) === pose);
    if (!g) throw new Error(`hero: animation ${pose} is missing`);
    const [a, b] = PART[pose] ?? [0, 1];
    const length = g.to - g.from;
    g.start(true, PART[pose] ? 0.4 : 1, g.from + length * a, g.from + length * b);
    g.setWeightForAllAnimatables(pose === 'Idle' ? 1 : 0);
    groups[pose] = g;
  }
  const weights = Object.fromEntries(POSES.map((p) => [p, p === 'Idle' ? 1 : 0])) as Record<
    Pose,
    number
  >;

  let turn = Math.PI; // facing the camera
  let lean = 0;
  let lastX = 0;
  let jump = 0;
  let stumbleLeft = 0;
  const punches: Record<BodySide, { left: number; to: Vector3 }> = {
    left: { left: 0, to: new Vector3() },
    right: { left: 0, to: new Vector3() },
  };
  const kicks: Record<BodySide, number> = { left: 0, right: 0 };
  const follow: Record<BodySide, { weight: number; upper: Vector3; lower: Vector3 }> = {
    left: { weight: 0, upper: Vector3.Down(), lower: Vector3.Down() },
    right: { weight: 0, upper: Vector3.Down(), lower: Vector3.Down() },
  };

  const pickPose = (): Pose => {
    if (stumbleLeft > 0) return 'HitReact';
    if (jump > 0) return 'Jump_Idle';
    if (game.player.ducking) return 'Duck';
    if (game.phase === 'playing' || game.phase === 'countdown') return 'Run';
    return game.phase === 'finished' ? 'Yes' : 'Idle';
  };

  /** Where the player's own arm points, or no weight while it just hangs down. */
  const readArm = (screenSide: BodySide, dtMs: number, forward: number): void => {
    const f = follow[screenSide];
    const { joints, raised } = game.player;
    let wanted = 0;
    if (joints) {
      const j = (part: 'Shoulder' | 'Elbow' | 'Wrist' | 'Hip') =>
        joints[`${screenSide}${part}` as BodyJoint];
      const [s, e, w, h] = [j('Shoulder'), j('Elbow'), j('Wrist'), j('Hip')];
      const torso = Math.hypot(h.x - s.x, h.y - s.y);
      if (s.visible && e.visible && w.visible && torso > 1) {
        const dir = (a: typeof s, b: typeof s, length: number): Vector3 => {
          const x = (b.x - a.x) / torso;
          const y = -(b.y - a.y) / torso;
          const z = Math.sqrt(Math.max(0, length * length - x * x - y * y));
          return new Vector3(x, y, z * forward).normalize();
        };
        const k = ease(dtMs, 45);
        Vector3.LerpToRef(f.upper, dir(s, e, ARM[0]), k, f.upper);
        Vector3.LerpToRef(f.lower, dir(e, w, ARM[1]), k, f.lower);
        // 0 with the hand at the hip, 1 from chest height.
        wanted = Math.min(1, Math.max(0, ((h.y - w.y) / torso - 0.1) / 0.45));
      }
    } else if (raised === screenSide) {
      f.upper.set(sign(screenSide) * 0.5, 1, 0);
      f.lower.set(sign(screenSide) * 0.1, 1, 0);
      wanted = 1;
    }
    f.weight += (wanted - f.weight) * ease(dtMs, 90);
  };

  const inverse = new Matrix();
  const now = new Vector3();
  const goal = new Vector3();
  const spin = new Quaternion();
  /** Turns a bone so that it points along `direction` (world). Bones lie along their own +y. */
  const aim = (bone: TransformNode, direction: Vector3, weight: number): void => {
    if (weight < 0.01 || !bone.rotationQuaternion) return;
    (bone.parent as TransformNode).computeWorldMatrix(true).invertToRef(inverse);
    Vector3.TransformNormalToRef(direction, inverse, goal);
    Vector3.Up().rotateByQuaternionToRef(bone.rotationQuaternion, now);
    Quaternion.FromUnitVectorsToRef(now.normalize(), goal.normalize(), spin);
    Quaternion.SlerpToRef(
      bone.rotationQuaternion,
      spin.multiply(bone.rotationQuaternion),
      weight,
      bone.rotationQuaternion,
    );
  };

  const offFrame = stage.onFrame((dtMs) => {
    jump = Math.max(0, jump - dtMs);
    stumbleLeft = Math.max(0, stumbleLeft - dtMs);
    const pose = pickPose();
    const k = ease(dtMs, pose === 'Duck' || pose === 'Jump_Idle' ? 45 : 80);
    for (const p of POSES) {
      weights[p] += ((p === pose ? 1 : 0) - weights[p]) * k;
      groups[p].setWeightForAllAnimatables(weights[p]);
    }

    const front = game.phase === 'ready' || game.phase === 'finished' || game.phase === 'paused';
    turn += ((front ? Math.PI : 0) - turn) * ease(dtMs, 160);
    const speed = dtMs > 0 ? (root.position.x - lastX) / dtMs : 0;
    lastX = root.position.x;
    lean += (Math.max(-0.45, Math.min(0.45, -speed * 18)) - lean) * ease(dtMs, 60);
    const t = 1 - jump / JUMP_MS;
    body.position.y = jump > 0 ? 4 * t * (1 - t) * JUMP_HEIGHT : 0;
    shade.scaling.setAll(1 - 0.2 * body.position.y);
    body.rotation.set(0, turn + lean * -0.5, lean);

    const away = Math.cos(turn) > 0;
    for (const s of SIDES) {
      punches[s].left = Math.max(0, punches[s].left - dtMs);
      kicks[s] = Math.max(0, kicks[s] - dtMs);
      readArm(s, dtMs, away ? 1 : -1);
    }
  });

  // After the animations have moved the bones, before they are drawn.
  const observer = scene.onAfterAnimationsObservable.add(() => {
    const away = Math.cos(turn) > 0;
    for (const s of SIDES) {
      // Like a mirror: the player's right is always on the right of the screen.
      const b = bones[away ? s : s === 'left' ? 'right' : 'left'];
      const f = follow[s];
      aim(b.upperArm, f.upper, f.weight);
      aim(b.lowerArm, f.lower, f.weight);
      const p = punches[s];
      const hit = strike(p.left, PUNCH_MS);
      aim(b.upperArm, p.to, hit);
      aim(b.lowerArm, p.to, hit);
      const kick = strike(kicks[s], KICK_MS);
      if (kick > 0.01) {
        const to = new Vector3(sign(s) * 0.95, 0.4, away ? 0.45 : -0.45);
        aim(b.upperLeg, to, kick);
        aim(b.lowerLeg, to, kick);
        // The foot is not attached to the leg in this skeleton.
        const footParent = (b.foot.parent as TransformNode).computeWorldMatrix(true);
        b.lowerLeg.computeWorldMatrix(true);
        b.legEnd.computeWorldMatrix(true);
        footParent.invertToRef(inverse);
        const end = Vector3.TransformCoordinates(b.legEnd.getAbsolutePosition(), inverse);
        Vector3.LerpToRef(b.foot.position, end, kick, b.foot.position);
        aim(b.foot, new Vector3(0, 1, away ? 0.3 : -0.3), kick);
      }
    }
  });

  return {
    root,
    react(move): void {
      if (move.type === 'jump') jump = JUMP_MS;
      else if (move.type === 'kick') kicks[move.leg] = KICK_MS;
      else if (move.type === 'punch') {
        const p = punches[move.hand];
        const z = Math.cos(turn) > 0 ? 1 : -1;
        p.left = PUNCH_MS;
        // Slightly up and out, so it can be seen past the hero's own back.
        if (move.direction === 'up') p.to.set(sign(move.hand) * 0.3, 1, 0.2 * z);
        else if (move.direction === 'side') p.to.set(sign(move.hand), 0.25, 0.3 * z);
        else p.to.set(sign(move.hand) * 0.5, 0.45, z);
        p.to.normalize();
      }
    },
    stumble(): void {
      stumbleLeft = STUMBLE_MS;
    },
    setPace(pace): void {
      groups.Run.speedRatio = pace;
    },
    dispose(): void {
      offFrame();
      scene.onAfterAnimationsObservable.remove(observer);
      container.dispose();
      root.dispose();
    },
  };
}
