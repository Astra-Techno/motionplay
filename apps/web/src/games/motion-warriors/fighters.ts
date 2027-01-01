/**
 * Procedural cartoon fighters: no models, no textures, only primitives
 * merged per joint and material, posed by a small keyframe system.
 *
 * The rig's root sits at the feet (y = 0) and the fighter is about 3.3
 * world units tall before the caller places it. `facing` says which way
 * the opponent is: +1 punches towards +x, -1 towards -x. Poses are
 * authored in "facing space" (+x towards the opponent, face turned to
 * the camera) and mirrored at apply time, so no negative scaling ever
 * flips the lighting.
 *
 * Animation: every action is a target pose plus an envelope (fast rise,
 * short hold, recover). The live pose damps towards the enveloped pose
 * every frame, so interrupting one action with another never snaps.
 * Guard, charge, victory and defeat are held states: they stay until
 * the next `setAction`. Everything else lasts 350-700 ms and returns
 * to idle by itself.
 *
 * Optimisations (docs/optimisations.md): joint-parented merged geometry
 * has exact local bounds — unlike a skinned hero, a pose only moves the
 * parent nodes — so nothing here is `alwaysSelectAsActiveMesh` and the
 * stage sweep can frustum-cull cheaply; fighters move, so they never
 * qualify for the sweep's occlusion queries (explicitly none, below).
 * High detail is the shipped look, one merged mesh per material per
 * joint. Low detail bakes every non-glow part of a joint into one
 * vertex-colour mesh (light baking + batching; the glow parts stay
 * separate so they can pulse), turns the aura sphere into a billboard
 * glow card, and drops tessellation. Textureless meshes shed their UV
 * attribute (8 bytes/vertex) and unlit ones their normals too.
 */
import { Constants } from '@babylonjs/core/Engines/constants';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreatePolyhedron } from '@babylonjs/core/Meshes/Builders/polyhedronBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { dequantizeUnit, makeBillboard, quantizeUnit } from '@mp/game-kit';
import type { FighterAction, FighterDefinition } from './types';

export interface FighterRig {
  /** Feet at local y = 0; place this where the fighter stands. */
  readonly root: TransformNode;
  setAction(action: FighterAction, nowMs: number): void;
  update(nowMs: number, dtMs: number): void;
  /** 0..1; a hurt fighter droops, breathes harder and glows less. */
  setHealthFraction(f: number): void;
  dispose(): void;
}

/**
 * Detail by tier. High is exactly the shipped look; low/lite (the TV
 * tiers) cut tessellation, bake joint parts into vertex-colour meshes
 * and swap the aura sphere for a billboard card. The hero himself is
 * never LOD-dropped or impostored at any tier — only his glow is.
 * There is no distance LOD: the camera framing is fixed, so a distance
 * switch would either never fire or fire mid-fight.
 */
export interface FighterDetail {
  readonly seg: number;
  readonly segSmall: number;
  /** Aura sphere segments; 0 when the aura is a billboard card. */
  readonly auraSeg: number;
  readonly auraRingTess: number;
  readonly shadowTess: number;
  readonly bakeVertexColours: boolean;
  readonly auraBillboard: boolean;
}

export function fighterDetail(lowDetail: boolean): FighterDetail {
  return lowDetail
    ? { seg: 9, segSmall: 7, auraSeg: 0, auraRingTess: 16, shadowTess: 14,
        bakeVertexColours: true, auraBillboard: true }
    : { seg: 15, segSmall: 11, auraSeg: 15, auraRingTess: 32, shadowTess: 28,
        bakeVertexColours: false, auraBillboard: false };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (v: number) => 1 - (1 - clamp01(v)) ** 3;
const easeInOut = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

/** One whole-body pose. Angles in radians, authored in facing space. */
interface Pose {
  rootX: number;
  rootY: number;
  /** Whole-body lean around the feet (+ falls away from the opponent). */
  bodyRz: number;
  hipsY: number;
  torsoRz: number;
  torsoRy: number;
  torsoRx: number;
  headRz: number;
  headRy: number;
  headRx: number;
  /** Lead arm (opponent side) and rear arm: shoulder/elbow z and x. */
  shLeadZ: number;
  shLeadX: number;
  elLeadZ: number;
  elLeadX: number;
  shRearZ: number;
  shRearX: number;
  elRearZ: number;
  elRearX: number;
  hipLeadZ: number;
  kneeLeadZ: number;
  hipRearZ: number;
  kneeRearZ: number;
  /** Elemental aura strength 0..1. */
  aura: number;
}

const IDLE: Pose = {
  rootX: 0,
  rootY: 0,
  bodyRz: 0,
  hipsY: 1.4,
  torsoRz: -0.06,
  torsoRy: -0.18,
  torsoRx: 0,
  headRz: 0.04,
  headRy: 0.1,
  headRx: 0,
  shLeadZ: 0.5,
  shLeadX: 0.35,
  elLeadZ: -2.15,
  elLeadX: 0.25,
  shRearZ: -0.42,
  shRearX: 0.3,
  elRearZ: 2.05,
  elRearX: 0.25,
  hipLeadZ: 0.2,
  kneeLeadZ: -0.16,
  hipRearZ: -0.24,
  kneeRearZ: 0.14,
  aura: 0,
};

const pose = (patch: Partial<Pose>): Pose => ({ ...IDLE, ...patch });

const GUARD = pose({
  hipsY: 1.3,
  torsoRz: 0.08,
  torsoRy: -0.3,
  headRx: -0.12,
  shLeadZ: 0.75,
  shLeadX: 0.65,
  elLeadZ: -2.5,
  elLeadX: 0.35,
  shRearZ: -0.05,
  shRearX: 0.6,
  elRearZ: 2.45,
  elRearX: 0.35,
  hipLeadZ: 0.26,
  kneeLeadZ: -0.3,
  hipRearZ: -0.3,
  kneeRearZ: 0.24,
});

/** Punch with the lead arm: a fast jab, body twisted into it. */
const PUNCH_LEAD = pose({
  rootX: 0.34,
  hipsY: 1.36,
  torsoRz: -0.22,
  torsoRy: 0.55,
  headRy: 0.3,
  shLeadZ: 1.52,
  shLeadX: 0.08,
  elLeadZ: -0.04,
  elLeadX: 0,
  shRearZ: -0.55,
  shRearX: 0.45,
  elRearZ: 2.3,
  hipLeadZ: 0.34,
  kneeLeadZ: -0.42,
  hipRearZ: -0.42,
  kneeRearZ: 0.1,
});

/** Punch with the rear arm: a bigger cross, more twist and reach. */
const PUNCH_REAR = pose({
  rootX: 0.46,
  hipsY: 1.34,
  torsoRz: -0.28,
  torsoRy: -0.7,
  headRy: -0.25,
  shLeadZ: 0.25,
  shLeadX: 0.55,
  elLeadZ: -2.35,
  shRearZ: 1.48,
  shRearX: 0.05,
  elRearZ: 0.05,
  elRearX: 0,
  hipLeadZ: 0.4,
  kneeLeadZ: -0.5,
  hipRearZ: -0.5,
  kneeRearZ: 0.06,
});

interface ActionSpec {
  readonly target: Pose;
  /** Total length; Infinity for held states. */
  readonly durationMs: number;
  readonly riseMs: number;
  /** When recovery to idle begins (timed actions only). */
  readonly recoverMs: number;
}

/** Screen-left/right actions are resolved against `facing` by the caller. */
function specFor(action: FighterAction, facing: 1 | -1): ActionSpec {
  switch (action) {
    case 'punch-left':
    case 'punch-right': {
      // The named hand is the one on that side of the screen. For the
      // fighter on the left (facing +1) the screen-left arm is the rear
      // arm; for the rival it is the lead arm.
      const rear = (action === 'punch-left') === (facing === 1);
      return {
        target: rear ? PUNCH_REAR : PUNCH_LEAD,
        durationMs: rear ? 500 : 420,
        riseMs: rear ? 110 : 85,
        recoverMs: rear ? 260 : 210,
      };
    }
    case 'guard':
      return { target: GUARD, durationMs: Infinity, riseMs: 140, recoverMs: Infinity };
    case 'dodge-left':
    case 'dodge-right': {
      const screen = action === 'dodge-left' ? -1 : 1;
      const dir = screen * facing; // into facing space
      return {
        target: pose({
          rootX: dir * 0.72,
          rootY: 0.06,
          bodyRz: -dir * 0.3,
          hipsY: 1.34,
          torsoRz: -dir * 0.22,
          headRz: dir * 0.18,
          shLeadZ: 1.15,
          shLeadX: 0.2,
          elLeadZ: -0.7,
          shRearZ: -1.05,
          shRearX: 0.2,
          elRearZ: 0.8,
          hipLeadZ: 0.42,
          kneeLeadZ: -0.3,
          hipRearZ: -0.12,
          kneeRearZ: 0.3,
        }),
        durationMs: 520,
        riseMs: 130,
        recoverMs: 300,
      };
    }
    case 'duck':
      return {
        target: pose({
          rootX: 0.08,
          hipsY: 0.86,
          torsoRx: -0.42,
          torsoRz: -0.12,
          headRx: 0.3,
          shLeadZ: 0.65,
          shLeadX: 0.55,
          elLeadZ: -2.4,
          shRearZ: -0.2,
          shRearX: 0.55,
          elRearZ: 2.35,
          hipLeadZ: 0.85,
          kneeLeadZ: -1.15,
          hipRearZ: -0.7,
          kneeRearZ: 1.0,
        }),
        durationMs: 560,
        riseMs: 150,
        recoverMs: 340,
      };
    case 'charge':
      return {
        target: pose({
          hipsY: 1.26,
          torsoRx: 0.14,
          headRx: -0.28,
          shLeadZ: 2.55,
          shLeadX: 0.3,
          elLeadZ: -0.85,
          shRearZ: -2.55,
          shRearX: 0.3,
          elRearZ: 0.85,
          hipLeadZ: 0.32,
          kneeLeadZ: -0.44,
          hipRearZ: -0.36,
          kneeRearZ: 0.34,
          aura: 1,
        }),
        durationMs: Infinity,
        riseMs: 260,
        recoverMs: Infinity,
      };
    case 'power':
      return {
        target: pose({
          rootX: 0.62,
          hipsY: 1.3,
          torsoRz: -0.34,
          torsoRy: 0.15,
          headRy: 0.2,
          shLeadZ: 1.5,
          shLeadX: 0.18,
          elLeadZ: -0.05,
          elLeadX: 0,
          shRearZ: 1.28,
          shRearX: -0.12,
          elRearZ: -0.08,
          elRearX: 0,
          hipLeadZ: 0.46,
          kneeLeadZ: -0.58,
          hipRearZ: -0.58,
          kneeRearZ: 0.08,
          aura: 0.85,
        }),
        durationMs: 700,
        riseMs: 150,
        recoverMs: 420,
      };
    case 'hit':
      return {
        target: pose({
          rootX: -0.4,
          hipsY: 1.44,
          torsoRz: 0.42,
          torsoRy: 0.35,
          torsoRx: 0.18,
          headRz: 0.4,
          headRx: 0.3,
          shLeadZ: 1.25,
          shLeadX: -0.25,
          elLeadZ: -0.55,
          shRearZ: -1.2,
          shRearX: -0.25,
          elRearZ: 0.6,
          hipLeadZ: 0.08,
          kneeLeadZ: -0.08,
          hipRearZ: -0.38,
          kneeRearZ: 0.2,
        }),
        durationMs: 480,
        riseMs: 70,
        recoverMs: 220,
      };
    case 'blocked':
      return {
        target: { ...GUARD, rootX: -0.16, hipsY: 1.27, torsoRz: 0.16 },
        durationMs: 380,
        riseMs: 70,
        recoverMs: 200,
      };
    case 'victory':
      return {
        target: pose({
          hipsY: 1.46,
          torsoRx: 0.1,
          headRx: -0.22,
          shLeadZ: 2.9,
          shLeadX: 0.15,
          elLeadZ: -0.25,
          shRearZ: -2.9,
          shRearX: 0.15,
          elRearZ: 0.25,
          hipLeadZ: 0.16,
          kneeLeadZ: -0.1,
          hipRearZ: -0.16,
          kneeRearZ: 0.1,
          aura: 0.35,
        }),
        durationMs: Infinity,
        riseMs: 300,
        recoverMs: Infinity,
      };
    case 'defeat':
      return {
        target: pose({
          rootX: -0.25,
          rootY: 0.12,
          bodyRz: 1.38,
          hipsY: 1.42,
          torsoRz: 0.1,
          headRz: 0.3,
          shLeadZ: 2.2,
          shLeadX: -0.4,
          elLeadZ: -0.3,
          shRearZ: -0.5,
          shRearX: -0.4,
          elRearZ: 0.4,
          hipLeadZ: 0.1,
          kneeLeadZ: -0.12,
          hipRearZ: -0.06,
          kneeRearZ: 0.08,
        }),
        durationMs: Infinity,
        riseMs: 680,
        recoverMs: Infinity,
      };
    case 'idle':
      return { target: IDLE, durationMs: Infinity, riseMs: 200, recoverMs: Infinity };
  }
}

const POSE_KEYS = Object.keys(IDLE) as (keyof Pose)[];

/**
 * Collects primitives per material so each joint is a few merged meshes.
 * On low detail (`bakeMaterial` set) every non-glow part of the joint
 * merges into ONE vertex-colour mesh instead: the diffuse colours are
 * baked per vertex (light baking — one lit material, no per-part
 * emissive/specular nuance, which is the low-tier trade) and the draw
 * count per joint drops to one, plus one for the glow parts that must
 * keep pulsing on their own material. Parts of different joints never
 * merge: they move against each other.
 */
class PartBag {
  private readonly byMaterial = new Map<StandardMaterial, Mesh[]>();

  constructor(
    private readonly bakeMaterial: StandardMaterial | null,
    private readonly glowMaterial: StandardMaterial,
  ) {}

  add(
    mesh: Mesh,
    material: StandardMaterial,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ): void {
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.scaling.set(sx, sy, sz);
    const list = this.byMaterial.get(material);
    if (list) list.push(mesh);
    else this.byMaterial.set(material, [mesh]);
  }

  build(parent: TransformNode, name: string): void {
    const finish = (mesh: Mesh, material: StandardMaterial): void => {
      mesh.name = name;
      mesh.material = material;
      mesh.isPickable = false;
      // Frustum culling stays honest: the merged geometry lives in joint
      // space and poses only transform the parent nodes, so these bounds
      // are exact in every pose (no alwaysSelectAsActiveMesh needed).
      // Occlusion queries are for large frozen set dressing; a moving
      // fighter must never qualify, so say so explicitly.
      mesh.alwaysSelectAsActiveMesh = false;
      mesh.occlusionType = Mesh.OCCLUSION_TYPE_NONE;
      // No fighter material samples a texture: the UV attribute is dead
      // weight (8 bytes/vertex) on every merged part.
      mesh.removeVerticesData('uv');
      mesh.refreshBoundingInfo();
      mesh.parent = parent;
    };
    const merge = (parts: Mesh[]): Mesh =>
      parts.length === 1 ? parts[0]! : Mesh.MergeMeshes(parts, true)!;

    if (this.bakeMaterial) {
      const baked: Mesh[] = [];
      let bakedMaterial: StandardMaterial | null = null;
      for (const [material, parts] of this.byMaterial) {
        if (material === this.glowMaterial) continue;
        bakedMaterial = material;
        for (const part of parts) {
          const positions = part.getVerticesData('position')!;
          const colours = new Float32Array((positions.length / 3) * 4);
          const { r, g, b } = material.diffuseColor;
          for (let i = 0; i < colours.length; i += 4) {
            colours[i] = r;
            colours[i + 1] = g;
            colours[i + 2] = b;
            colours[i + 3] = 1;
          }
          // Baked colours stored at signed 16-bit precision (error under
          // 1/32767). Honest limit, as in Brain Jump: Babylon has no
          // normalized-int16 attribute path here, so the GPU upload is
          // still Float32 — the memory win on this tier is the dropped
          // UVs and the lower tessellation, not the quantization.
          part.setVerticesData('color', dequantizeUnit(quantizeUnit(colours)), false, 4);
          baked.push(part);
        }
      }
      if (baked.length === 1 && bakedMaterial) {
        // One part: keep its own material and look; nothing to batch.
        baked[0]!.removeVerticesData('color');
        finish(baked[0]!, bakedMaterial);
      } else if (baked.length > 1) {
        const mesh = merge(baked);
        mesh.useVertexColors = true;
        mesh.hasVertexAlpha = false;
        finish(mesh, this.bakeMaterial);
      }
      const glow = this.byMaterial.get(this.glowMaterial);
      if (glow) finish(merge(glow), this.glowMaterial);
    } else {
      for (const [material, parts] of this.byMaterial) finish(merge(parts), material);
    }
    this.byMaterial.clear();
  }
}

interface Build {
  readonly bulk: number;
  readonly limb: number;
  readonly head: number;
  readonly scale: number;
}

const BUILDS: Record<FighterDefinition['id'], Build> = {
  agni: { bulk: 1, limb: 1, head: 1, scale: 1 },
  cyber: { bulk: 0.86, limb: 0.82, head: 0.94, scale: 0.98 },
  titan: { bulk: 1.32, limb: 1.38, head: 1.04, scale: 1.1 },
};

export function createFighter(
  scene: Scene,
  definition: FighterDefinition,
  opts: { facing: 1 | -1; lowDetail: boolean },
): FighterRig {
  const { facing, lowDetail } = opts;
  const c = definition.colours;
  const build = BUILDS[definition.id];
  const detail = fighterDetail(lowDetail);
  const seg = detail.seg;
  const segSmall = detail.segSmall;
  const prefix = `mw ${definition.id} ${facing > 0 ? 'L' : 'R'}`;

  // One shared material set per fighter; emissive bases are kept so the
  // hit flash and charge pulse can be layered on without allocating.
  const materials: StandardMaterial[] = [];
  const baseEmissive = new Map<StandardMaterial, Color3>();
  const mat = (name: string, hex: string, glow = 0.1, shine = 0.08): StandardMaterial => {
    const m = new StandardMaterial(`${prefix} ${name}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.emissiveColor = m.diffuseColor.scale(glow);
    m.specularColor.setAll(shine);
    materials.push(m);
    baseEmissive.set(m, m.emissiveColor.clone());
    return m;
  };
  const skin = mat('skin', c.skin, 0.08, definition.id === 'cyber' ? 0.45 : 0.1);
  const primary = mat('primary', c.primary, 0.12, definition.id === 'cyber' ? 0.4 : 0.12);
  const secondary = mat('secondary', c.secondary, 0.12);
  const accent = mat('accent', c.accent, 0.3);
  const glowMat = mat('glow', c.glow, 1.5, 0);
  glowMat.diffuseColor = Color3.FromHexString(c.glow).scale(0.35);
  glowMat.backFaceCulling = false; // chest discs face the camera
  const dark = mat('dark', '#221a16', 0.03, 0.25);
  const white = mat('white', '#ffffff', 0.25);
  const hair =
    definition.id === 'agni'
      ? mat('hair', '#1c1210', 0.04, 0.35)
      : definition.id === 'titan'
        ? mat('moss', '#4c6440', 0.08)
        : primary;
  const stone = mat('stone', '#7d7a6e', 0.06);
  const wood = mat('wood', '#6e4525', 0.05);
  // Low detail only: the one lit material every baked vertex-colour joint
  // mesh shares (white diffuse, colours live in the vertices; registered
  // like the others so the hit flash still layers over it). Materials
  // here cannot be frozen: emissive/alpha animate every frame.
  const bakeMat = detail.bakeVertexColours ? mat('baked', '#ffffff', 0, 0.08) : null;
  const newBag = () => new PartBag(bakeMat, glowMat);

  const node = (name: string, parent: TransformNode | null, x = 0, y = 0, z = 0) => {
    const n = new TransformNode(`${prefix} ${name}`, scene);
    n.parent = parent;
    n.position.set(x, y, z);
    return n;
  };

  const root = node('root', null);
  const body = node('body', root);
  body.scaling.setAll(build.scale);

  // Soft blob shadow: grounds the fighter even where shadow maps are off.
  const shadowMat = new StandardMaterial(`${prefix} shadow`, scene);
  shadowMat.disableLighting = true;
  shadowMat.diffuseColor.setAll(0);
  shadowMat.emissiveColor.setAll(0);
  shadowMat.alpha = 0.32;
  materials.push(shadowMat);
  const shadow = CreateDisc(
    `${prefix} shadow`,
    { radius: 0.85 * build.bulk, tessellation: detail.shadowTess },
    scene,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scaling.set(1.25, 0.62, 1);
  shadow.position.y = 0.015;
  shadow.material = shadowMat;
  shadow.isPickable = false;
  shadow.occlusionType = Mesh.OCCLUSION_TYPE_NONE;
  // Unlit and textureless: normals and UVs are dead weight.
  shadow.removeVerticesData('normal');
  shadow.removeVerticesData('uv');
  shadow.refreshBoundingInfo();
  shadow.parent = root;

  // Elemental aura, shown while charging / powering up / celebrating.
  // High detail: a translucent sphere. Low detail: a billboard impostor
  // card with a soft radial falloff (one 64x64 Uint8 texture — already
  // quantized — instead of a sphere's worth of additive overdraw); the
  // ground ring keeps its own material so the card's texture and tint
  // never leak into it. There are no other fighter textures to atlas:
  // the trim-sheet equivalent here is the vertex-colour bake above.
  const auraMat = new StandardMaterial(`${prefix} aura`, scene);
  auraMat.disableLighting = true;
  auraMat.diffuseColor.setAll(0);
  auraMat.emissiveColor = Color3.FromHexString(c.glow);
  auraMat.specularColor.setAll(0);
  auraMat.alpha = 0;
  auraMat.alphaMode = Constants.ALPHA_ADD;
  auraMat.disableDepthWrite = true;
  auraMat.backFaceCulling = false;
  materials.push(auraMat);
  const auraRingMat = auraMat.clone(`${prefix} aura ring`);
  materials.push(auraRingMat);
  let auraTexture: RawTexture | null = null;
  let aura: Mesh;
  if (detail.auraBillboard) {
    const size = 64;
    const data = new Uint8Array(size * size * 4).fill(255);
    for (let i = 0; i < size * size; i++) {
      const x = ((i % size) - size / 2 + 0.5) / (size / 2);
      const y = (Math.floor(i / size) - size / 2 + 0.5) / (size / 2);
      data[i * 4 + 3] = Math.round(255 * Math.max(0, 1 - Math.hypot(x, y)) ** 1.6);
    }
    auraTexture = RawTexture.CreateRGBATexture(data, size, size, scene, true);
    auraTexture.hasAlpha = true;
    // Tint through diffuse x texture; emissive would add flat colour
    // outside the falloff.
    auraMat.diffuseColor = Color3.FromHexString(c.glow);
    auraMat.emissiveColor.setAll(0);
    auraMat.diffuseTexture = auraTexture;
    auraMat.useAlphaFromDiffuseTexture = true;
    aura = CreatePlane(`${prefix} aura`, { width: 2, height: 2 }, scene);
    aura.removeVerticesData('normal');
    makeBillboard(aura);
  } else {
    aura = CreateSphere(`${prefix} aura`, { diameter: 2, segments: detail.auraSeg }, scene);
    aura.removeVerticesData('normal');
    aura.removeVerticesData('uv');
  }
  aura.position.y = 1.62;
  aura.scaling.set(0.95 * build.bulk, 1.55, 0.95 * build.bulk);
  aura.material = auraMat;
  aura.isPickable = false;
  aura.occlusionType = Mesh.OCCLUSION_TYPE_NONE;
  aura.refreshBoundingInfo();
  aura.setEnabled(false);
  aura.parent = body;
  const auraRing = CreateDisc(
    `${prefix} aura ring`,
    { radius: 1.05 * build.bulk, tessellation: detail.auraRingTess },
    scene,
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.03;
  auraRing.material = auraRingMat;
  auraRing.isPickable = false;
  auraRing.occlusionType = Mesh.OCCLUSION_TYPE_NONE;
  auraRing.removeVerticesData('normal');
  auraRing.removeVerticesData('uv');
  auraRing.refreshBoundingInfo();
  auraRing.setEnabled(false);
  auraRing.parent = root;

  // ---- legs -------------------------------------------------------------
  const makeLeg = (side: 1 | -1) => {
    // side +1 is the lead leg (towards the opponent in facing space).
    const hip = node(side > 0 ? 'hip lead' : 'hip rear', body, side * facing * 0.24 * build.bulk, IDLE.hipsY);
    const bag = newBag();
    const r = 0.15 * build.limb;
    // Trouser / armour thigh, skin shin, boot with the toe to the opponent.
    bag.add(
      CreateCapsule('thigh', { radius: r * 1.18, height: 0.72, tessellation: segSmall }, scene),
      definition.id === 'titan' ? skin : primary,
      0, -0.34, 0,
    );
    bag.add(
      CreateTorus('knee band', { diameter: r * 2.1, thickness: 0.045, tessellation: segSmall }, scene),
      accent, 0, -0.66, 0,
    );
    bag.build(hip, `${prefix} thigh`);
    const knee = node('knee', hip, 0, -0.72);
    const shin = newBag();
    shin.add(
      CreateCapsule('shin', { radius: r, height: 0.68, tessellation: segSmall }, scene),
      definition.id === 'cyber' ? secondary : skin,
      0, -0.32, 0,
    );
    if (definition.id === 'cyber' && !lowDetail)
      shin.add(CreateSphere('shin light', { diameter: 0.09, segments: segSmall }, scene), glowMat, 0, -0.3, -r);
    shin.add(
      CreateBox('boot', { width: 0.42, height: 0.16, depth: 0.26 * build.limb }, scene),
      definition.id === 'agni' ? secondary : primary,
      facing * 0.08, -0.64, 0,
    );
    shin.add(
      CreateSphere('toe', { diameter: 0.24 * build.limb, segments: segSmall }, scene),
      accent, facing * 0.27, -0.66, 0, 0, 0, 0, 1, 0.62, 1,
    );
    shin.build(knee, `${prefix} shin`);
    return { hip, knee };
  };
  const legLead = makeLeg(1);
  const legRear = makeLeg(-1);

  // ---- hips and torso ---------------------------------------------------
  const hips = node('hips', body, 0, IDLE.hipsY);
  {
    const bag = newBag();
    bag.add(
      CreateSphere('pelvis', { diameter: 0.78, segments: seg }, scene),
      primary, 0, 0.02, 0, 0, 0, 0, 1.02 * build.bulk, 0.72, 0.78,
    );
    bag.add(
      CreateCylinder('belt', { diameter: 0.82 * build.bulk, height: 0.17, tessellation: seg }, scene),
      accent, 0, 0.2, 0, 0, 0, 0, 1, 1, 0.8,
    );
    bag.add(CreateSphere('buckle', { diameter: 0.2, segments: segSmall }, scene), glowMat, 0, 0.2, -0.34 * build.bulk, 0, 0, 0, 1, 1, 0.45);
    // Skirt of cloth / armour plates over the hips.
    for (const s of [-1, 0, 1])
      bag.add(
        CreateBox('skirt', { width: 0.34 * build.bulk, height: 0.42, depth: 0.07 }, scene),
        secondary, s * 0.3 * build.bulk, -0.22, s === 0 ? -0.3 : -0.22, 0.18, s * -0.35, s * 0.12,
      );
    bag.build(hips, `${prefix} pelvis`);
  }

  const torso = node('torso', hips, 0, 0.14);
  {
    const bag = newBag();
    bag.add(
      CreateCapsule('chest', { radius: 0.4 * build.bulk, height: 0.86, tessellation: seg }, scene),
      definition.id === 'titan' ? skin : primary,
      0, 0.44, 0, 0, 0, 0, 1.18, 1, 0.8,
    );
    if (definition.id === 'agni') {
      // Open vest panels over a bare chest.
      for (const s of [-1, 1])
        bag.add(
          CreateBox('vest', { width: 0.3, height: 0.72, depth: 0.09 }, scene),
          secondary, s * 0.3, 0.46, -0.27, 0.05, s * 0.28, s * 0.1,
        );
      bag.add(CreateSphere('chest skin', { diameter: 0.52, segments: seg }, scene), skin, 0, 0.48, -0.2, 0, 0, 0, 0.85, 1.15, 0.6);
    }
    if (definition.id === 'cyber') {
      // Glowing plasma core and chest plating.
      bag.add(CreateDisc('core', { radius: 0.17, tessellation: seg }, scene), glowMat, 0, 0.52, -0.34);
      bag.add(
        CreateTorus('core ring', { diameter: 0.42, thickness: 0.05, tessellation: seg }, scene),
        secondary, 0, 0.52, -0.33, Math.PI / 2,
      );
      for (const s of [-1, 1])
        bag.add(
          CreateBox('plate', { width: 0.34, height: 0.5, depth: 0.08 }, scene),
          secondary, s * 0.34, 0.42, -0.24, 0, s * 0.4, s * 0.08,
        );
    }
    if (definition.id === 'titan') {
      // Mossy chest markings and a stone pendant.
      bag.add(CreateSphere('moss patch', { diameter: 0.44, segments: segSmall }, scene), hair, -0.3 * facing, 0.62, -0.3, 0, 0, 0, 1, 0.8, 0.4);
      bag.add(CreatePolyhedron('pendant', { type: 1, size: 0.14 }, scene), glowMat, 0, 0.34, -0.42, 0.4, 0.3, 0);
    }
    bag.build(torso, `${prefix} chest`);
  }

  // ---- arms -------------------------------------------------------------
  const makeArm = (side: 1 | -1) => {
    const shoulder = node(
      side > 0 ? 'shoulder lead' : 'shoulder rear',
      torso,
      side * facing * 0.52 * build.bulk,
      0.74,
    );
    const bag = newBag();
    const r = 0.135 * build.limb;
    if (definition.id === 'titan') {
      // Stone shoulder pad: a flattened boulder with smaller rocks.
      bag.add(CreateSphere('pad', { diameter: 0.62, segments: segSmall }, scene), stone, side * facing * 0.08, 0.1, 0, 0, 0, side * facing * -0.25, 1.15, 0.72, 1.05);
      bag.add(CreatePolyhedron('pad rock', { type: 2, size: 0.2 }, scene), stone, side * facing * 0.3, 0.26, -0.12, 0.5, 0.4, 0);
      bag.add(CreateSphere('pad moss', { diameter: 0.3, segments: segSmall }, scene), hair, side * facing * 0.02, 0.3, 0.08, 0, 0, 0, 1.2, 0.45, 1);
    } else if (definition.id === 'cyber') {
      bag.add(CreateSphere('pad', { diameter: 0.42, segments: segSmall }, scene), secondary, side * facing * 0.05, 0.08, 0, 0, 0, 0, 1.1, 0.8, 1.1);
      if (!lowDetail)
        bag.add(CreateSphere('pad light', { diameter: 0.1, segments: segSmall }, scene), glowMat, side * facing * 0.16, 0.16, -0.16);
    } else {
      bag.add(CreateSphere('sleeve', { diameter: 0.4, segments: segSmall }, scene), primary, 0, 0.02, 0, 0, 0, 0, 1, 1.2, 1);
    }
    bag.add(
      CreateCapsule('upper arm', { radius: r, height: 0.52, tessellation: segSmall }, scene),
      skin, 0, -0.26, 0,
    );
    bag.add(
      CreateSphere('bicep', { diameter: r * 2.5, segments: segSmall }, scene),
      skin, 0, -0.18, 0, 0, 0, 0, 1, 1.25, 1,
    );
    bag.build(shoulder, `${prefix} upper arm`);

    const elbow = node('elbow', shoulder, 0, -0.52);
    const fore = newBag();
    fore.add(
      CreateCapsule('forearm', { radius: r * 0.92, height: 0.48, tessellation: segSmall }, scene),
      definition.id === 'cyber' ? secondary : skin,
      0, -0.23, 0,
    );
    fore.add(
      CreateTorus('wrist band', { diameter: r * 2.05, thickness: 0.05, tessellation: segSmall }, scene),
      accent, 0, -0.42, 0,
    );
    if (definition.id === 'agni') {
      // Big boxing glove with a thumb and a pale cuff.
      fore.add(CreateSphere('glove', { diameter: 0.46, segments: seg }, scene), primary, 0, -0.62, 0, 0, 0, 0, 0.95, 1.12, 1.05);
      fore.add(CreateSphere('glove thumb', { diameter: 0.2, segments: segSmall }, scene), primary, -side * facing * 0.16, -0.55, -0.1);
      fore.add(CreateCylinder('glove cuff', { diameter: 0.34, height: 0.16, tessellation: segSmall }, scene), secondary, 0, -0.42, 0);
    } else if (definition.id === 'cyber') {
      // Boxy robot fist with glowing knuckles.
      fore.add(CreateBox('fist', { width: 0.34, height: 0.38, depth: 0.36 }, scene), primary, 0, -0.62, 0);
      if (!lowDetail)
        for (const k of [-0.11, 0, 0.11])
          fore.add(CreateSphere('knuckle', { diameter: 0.09, segments: segSmall }, scene), glowMat, k, -0.8, -0.08);
    } else {
      // Titan's stone fist.
      fore.add(CreatePolyhedron('fist', { type: 2, size: 0.34 }, scene), stone, 0, -0.64, 0, 0.4, side * 0.5, 0.2);
      fore.add(CreateSphere('fist moss', { diameter: 0.22, segments: segSmall }, scene), hair, 0.1 * facing, -0.5, -0.14, 0, 0, 0, 1.2, 0.5, 1);
    }
    // Titan carries his staff in the rear hand; it swings with the arm.
    if (definition.id === 'titan' && side < 0) {
      fore.add(CreateCylinder('staff', { diameter: 0.09, height: 2.5, tessellation: segSmall }, scene), wood, 0, -0.62, 0.1);
      fore.add(CreatePolyhedron('staff crystal', { type: 1, size: 0.24 }, scene), glowMat, 0, -1.98, 0.1, 0.3, 0.5, 0);
      fore.add(CreateTorus('staff ring', { diameter: 0.34, thickness: 0.045, tessellation: segSmall }, scene), accent, 0, -1.82, 0.1, Math.PI / 2);
      fore.add(CreateCylinder('staff foot', { diameterTop: 0.02, diameterBottom: 0.09, height: 0.24, tessellation: segSmall }, scene), stone, 0, 0.72, 0.1, Math.PI);
    }
    fore.build(elbow, `${prefix} forearm`);
    return { shoulder, elbow };
  };
  const armLead = makeArm(1);
  const armRear = makeArm(-1);

  // ---- head -------------------------------------------------------------
  const head = node('head', torso, 0, 1.02);
  {
    const bag = newBag();
    const hs = build.head;
    bag.add(CreateCylinder('neck', { diameter: 0.26 * build.limb, height: 0.24, tessellation: segSmall }, scene), skin, 0, -0.22, 0);
    bag.add(
      CreateSphere('skull', { diameter: 0.82 * hs, segments: seg }, scene),
      skin, 0, 0.08, 0, 0, 0, 0, 0.94, 1.04, 0.92,
    );
    // Jaw and nose give the profile some fight.
    bag.add(CreateSphere('jaw', { diameter: 0.5 * hs, segments: segSmall }, scene), skin, facing * 0.08, -0.2, -0.12, 0, 0, 0, 1, 0.72, 0.9);
    bag.add(CreateSphere('nose', { diameter: 0.17 * hs, segments: segSmall }, scene), skin, facing * 0.1, -0.02, -0.4 * hs, 0, 0, 0, 0.8, 1.1, 0.9);
    for (const s of [-1, 1])
      bag.add(CreateSphere('ear', { diameter: 0.18 * hs, segments: segSmall }, scene), skin, s * 0.4 * hs, 0.02, 0, 0, 0, 0, 0.45, 1, 0.8);

    if (definition.id === 'cyber') {
      // Helmet shell, glowing visor instead of eyes, antenna with a beacon.
      bag.add(CreateSphere('helmet', { diameter: 0.9 * hs, segments: seg }, scene), primary, 0, 0.18, 0.06, -0.35, 0, 0, 0.98, 0.92, 0.98);
      bag.add(CreateSphere('visor', { diameter: 0.72 * hs, segments: seg }, scene), glowMat, facing * 0.04, 0.1, -0.24, 0, 0, 0, 1.02, 0.42, 0.72);
      bag.add(CreateBox('mouth grille', { width: 0.3, height: 0.12, depth: 0.06 }, scene), secondary, facing * 0.06, -0.24, -0.36 * hs);
      for (const s of [-1, 1])
        bag.add(CreateCylinder('ear disc', { diameter: 0.26, height: 0.08, tessellation: segSmall }, scene), secondary, s * 0.42 * hs, 0.04, 0, 0, 0, Math.PI / 2);
      bag.add(CreateCylinder('antenna', { diameter: 0.045, height: 0.55, tessellation: segSmall }, scene), secondary, -facing * 0.3, 0.72, 0.05, 0, 0, facing * 0.22);
      bag.add(CreateSphere('beacon', { diameter: 0.15, segments: segSmall }, scene), glowMat, -facing * 0.36, 1.0, 0.05);
    } else {
      // Eyes looking towards the opponent, determined brows, grin.
      for (const s of [-1, 1]) {
        bag.add(CreateSphere('eye white', { diameter: 0.19 * hs, segments: segSmall }, scene), white, s * 0.17 * hs + facing * 0.05, 0.12, -0.36 * hs, 0, 0, 0, 1, 1.18, 0.55);
        bag.add(CreateSphere('pupil', { diameter: 0.09 * hs, segments: segSmall }, scene), dark, s * 0.17 * hs + facing * 0.1, 0.12, -0.44 * hs, 0, 0, 0, 1, 1.2, 0.5);
        bag.add(
          CreateBox('brow', { width: 0.24 * hs, height: 0.055, depth: 0.05 }, scene),
          dark, s * 0.18 * hs + facing * 0.04, 0.3, -0.38 * hs, 0, 0, s * facing * -0.38,
        );
      }
      bag.add(CreateBox('mouth', { width: 0.26 * hs, height: 0.07, depth: 0.05 }, scene), dark, facing * 0.08, -0.27, -0.37 * hs, 0, 0, facing * 0.1);
      bag.add(CreateBox('teeth', { width: 0.2 * hs, height: 0.045, depth: 0.055 }, scene), white, facing * 0.08, -0.245, -0.375 * hs, 0, 0, facing * 0.1);
    }

    if (definition.id === 'agni') {
      // Hair, headband with tails, and a crest of flame.
      bag.add(CreateSphere('hair', { diameter: 0.88 * hs, segments: seg }, scene), hair, 0, 0.22, 0.08, -0.5, 0, 0, 0.97, 0.9, 0.97);
      bag.add(CreateTorus('headband', { diameter: 0.8 * hs, thickness: 0.11, tessellation: seg }, scene), primary, 0, 0.28, -0.02, 0.22, 0, facing * -0.06);
      bag.add(CreateSphere('headband knot', { diameter: 0.18, segments: segSmall }, scene), accent, -facing * 0.42, 0.3, 0.05);
      for (const t of [0, 1])
        bag.add(
          CreateBox('headband tail', { width: 0.13, height: 0.52, depth: 0.04 }, scene),
          primary, -facing * (0.52 + t * 0.12), 0.02 - t * 0.08, 0.1, 0, 0, facing * (0.35 + t * 0.25),
        );
      const flames: [number, number, number][] = lowDetail
        ? [[0, 0.78, 0.5]]
        : [[-0.2, 0.66, 0.38], [0.02, 0.86, 0.56], [0.24, 0.64, 0.34]];
      for (const [fx, fy, fh] of flames)
        bag.add(
          CreateCylinder('flame crest', { diameterTop: 0.02, diameterBottom: 0.24, height: fh, tessellation: segSmall }, scene),
          glowMat, facing * fx, fy, 0.04, 0.15, 0, facing * -0.18,
        );
      bag.add(CreateSphere('flame heart', { diameter: 0.2, segments: segSmall }, scene), accent, 0, 0.62, -0.05);
    }
    if (definition.id === 'titan') {
      // Horns, mossy hair and a leafy beard.
      for (const s of [-1, 1])
        bag.add(
          CreateCylinder('horn', { diameterTop: 0.02, diameterBottom: 0.2, height: 0.62, tessellation: segSmall }, scene),
          accent, s * 0.42 * hs, 0.48, 0.02, 0, 0, s * -0.75,
        );
      bag.add(CreateSphere('moss hair', { diameter: 0.86 * hs, segments: seg }, scene), hair, 0, 0.3, 0.1, -0.55, 0, 0, 0.98, 0.82, 0.98);
      bag.add(CreateCylinder('beard', { diameterTop: 0.52 * hs, diameterBottom: 0.1, height: 0.62, tessellation: segSmall }, scene), hair, facing * 0.06, -0.52, -0.2, 0.22, 0, 0, 1, 1, 0.72);
      if (!lowDetail)
        bag.add(CreateSphere('beard flower', { diameter: 0.13, segments: segSmall }, scene), accent, -facing * 0.2, -0.42, -0.36);
    }
    bag.build(head, `${prefix} head`);
  }

  // ---- animation state --------------------------------------------------
  let action: FighterAction = 'idle';
  let spec = specFor('idle', facing);
  let actionStartMs = 0;
  let health = 1;
  let flash = 0;
  let shake = 0;
  let auraShown = false;
  let lastGlowScale = Number.NaN;
  let lastFlash = Number.NaN;
  const current: Pose = { ...IDLE };
  const phase = definition.id === 'cyber' ? 2.1 : definition.id === 'titan' ? 4.2 : 0;
  const bounceHz = 1.35 + definition.speed * 0.16;
  const bounceAmp = definition.id === 'titan' ? 0.025 : 0.045;

  const envelope = (nowMs: number): number => {
    const t = nowMs - actionStartMs;
    if (t <= 0) return 0;
    if (t < spec.riseMs) {
      // Defeat accelerates as he falls; everything else snaps out fast.
      const v = t / spec.riseMs;
      return action === 'defeat' ? v * v : easeOut(v);
    }
    if (t < spec.recoverMs) return 1;
    if (t < spec.durationMs)
      return 1 - easeInOut((t - spec.recoverMs) / (spec.durationMs - spec.recoverMs));
    return 0;
  };

  const applyPose = (p: Pose, nowMs: number): void => {
    const t = nowMs / 1000;
    const droop = clamp01((0.4 - health) / 0.4);
    const idleish = action === 'idle' || action === 'guard';
    const breath = Math.sin(t * bounceHz * Math.PI * 2 + phase);
    const bounce = idleish ? Math.abs(Math.sin(t * bounceHz * Math.PI + phase)) * bounceAmp : 0;
    const victoryBounce =
      action === 'victory' ? Math.abs(Math.sin(t * 5.2 + phase)) * 0.24 : 0;
    const chargeShake = action === 'charge' ? Math.sin(t * 26 + phase) * 0.012 : 0;
    const shakeX = shake > 0.001 ? Math.sin(t * 55) * 0.05 * shake : 0;

    body.position.set(
      facing * (p.rootX + chargeShake) + shakeX,
      p.rootY + bounce + victoryBounce,
      0,
    );
    body.rotation.z = facing * p.bodyRz;
    const hipsY = p.hipsY - droop * 0.14 + (idleish ? breath * 0.015 : 0);
    hips.position.y = hipsY;
    legLead.hip.position.y = hipsY;
    legRear.hip.position.y = hipsY;
    torso.rotation.set(
      p.torsoRx - droop * 0.3 + (idleish ? breath * 0.02 : 0),
      facing * p.torsoRy,
      facing * (p.torsoRz + droop * 0.1),
    );
    head.rotation.set(
      p.headRx - droop * 0.35,
      facing * p.headRy,
      facing * p.headRz,
    );
    armLead.shoulder.rotation.set(p.shLeadX, 0, facing * p.shLeadZ);
    armLead.elbow.rotation.set(p.elLeadX, 0, facing * p.elLeadZ);
    armRear.shoulder.rotation.set(p.shRearX, 0, facing * p.shRearZ);
    armRear.elbow.rotation.set(p.elRearX, 0, facing * p.elRearZ);
    // A hurt fighter's knees buckle so the droop does not sink his feet.
    legLead.hip.rotation.z = facing * (p.hipLeadZ + droop * 0.3);
    legLead.knee.rotation.z = facing * (p.kneeLeadZ - droop * 0.62);
    legRear.hip.rotation.z = facing * (p.hipRearZ - droop * 0.3);
    legRear.knee.rotation.z = facing * (p.kneeRearZ + droop * 0.62);

    // Aura and glow: a slow pulse while charging, never a strobe.
    const pulse = action === 'charge' ? 0.75 + 0.25 * Math.sin(t * 6 + phase) : 1;
    const auraLevel = clamp01(p.aura) * pulse;
    const showAura = auraLevel > 0.02;
    // Visibility toggles only on change: an idle aura costs nothing.
    if (showAura !== auraShown) {
      auraShown = showAura;
      aura.setEnabled(showAura);
      auraRing.setEnabled(showAura);
    }
    if (showAura) {
      const s = 0.9 + auraLevel * 0.35;
      aura.scaling.set(0.95 * build.bulk * s, 1.55 * (0.92 + auraLevel * 0.18), 0.95 * build.bulk * s);
      auraRing.scaling.set(s, s, 1);
      auraMat.alpha = 0.16 * auraLevel;
      auraRingMat.alpha = 0.16 * auraLevel;
    }
    // Emissive writes only when flash/glow actually moved (idle frames
    // allocate nothing and dirty no material).
    const glowScale = (0.55 + health * 0.45) * (1 + auraLevel * 0.9);
    if (glowScale !== lastGlowScale || flash !== lastFlash) {
      lastGlowScale = glowScale;
      lastFlash = flash;
      for (const m of materials) {
        const base = baseEmissive.get(m);
        if (!base) continue;
        const k = m === glowMat ? glowScale : 1;
        m.emissiveColor.set(
          base.r * k + flash * 0.85,
          base.g * k + flash * 0.8,
          base.b * k + flash * 0.72,
        );
      }
    }
    // The blob shadow shrinks as he leaves the ground.
    const lift = clamp01((p.rootY + victoryBounce) / 0.5);
    shadow.scaling.set(1.25 * (1 - lift * 0.35), 0.62 * (1 - lift * 0.35), 1);
    shadowMat.alpha = 0.32 * (1 - lift * 0.45);
  };

  applyPose(current, 0);

  return {
    root,
    setAction(next: FighterAction, nowMs: number): void {
      // Held states re-sent every frame must not restart their envelope.
      if (next === action && spec.durationMs === Infinity) return;
      action = next;
      spec = specFor(next, facing);
      actionStartMs = nowMs;
      if (next === 'hit') flash = 1;
      if (next === 'blocked') shake = 1;
    },
    update(nowMs: number, dtMs: number): void {
      if (action !== 'idle' && nowMs - actionStartMs >= spec.durationMs) {
        action = 'idle';
        spec = specFor('idle', facing);
        actionStartMs = nowMs;
      }
      const k = envelope(nowMs);
      const tau = action === 'idle' ? 95 : 48;
      const damp = 1 - Math.exp(-Math.max(0, dtMs) / tau);
      for (const key of POSE_KEYS) {
        const target = IDLE[key] + (spec.target[key] - IDLE[key]) * k;
        current[key] += (target - current[key]) * damp;
      }
      flash = Math.max(0, flash - dtMs / 190);
      shake = Math.max(0, shake - dtMs / 260);
      applyPose(current, nowMs);
    },
    setHealthFraction(f: number): void {
      health = clamp01(f);
    },
    dispose(): void {
      root.dispose(false, false);
      for (const m of materials) m.dispose();
      auraTexture?.dispose();
    },
  };
}
