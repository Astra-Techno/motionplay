/**
 * The two Motion Warriors arenas, built procedurally: painted canvas
 * textures (kolam ring, temple skyline, neon grid, lit windows), merged
 * static set dressing frozen in place, and an instanced crowd that
 * bounces with the match energy. No external art.
 *
 * The floor's top surface is at y = FLOOR_Y; fighters stand there.
 * The arena owns the stage lighting while it exists (warm temple dusk
 * or cool cyber night) and removes its extra light on dispose.
 *
 * Optimisations (docs/optimisations.md, arena slice): the stage sweep
 * frustum/occlusion-culls everything here except the floor and backdrop
 * (always in frame; queries on them could only cost). Dressing is merged
 * or instanced to one draw per material — on low/lite the crowd becomes
 * two thin-instanced meshes with per-instance colour, and small dressing
 * (pillar bands, lamp flames, roof rims, neon signs, hologram, torch
 * halos, pylon caps) distance-LOD-drops on lite only, so high/medium/low
 * keep the shipped look. Light is baked where it can be: unlit painted
 * backdrops, emissive neon/flames, vertex-colour shade gradients on the
 * still dressing, all frozen. Painted textures share one trim-sheet atlas
 * per arena (the tiled floor texture stays separate: it wraps). Vertex
 * normals/UVs/colours are quantized to normalized Int8/Int16/Int8 buffers
 * (positions stay Float32, as in the quantized GLBs). Placement is seeded
 * scatter throughout; nothing here allocates per frame, so there is
 * nothing to pool — the crowd's thin-instance matrix buffers are reused.
 */
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Constants } from '@babylonjs/core/Engines/constants';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
// Instances need these modules' side effects; without them
// createInstance / thinInstanceSetBuffer throw.
import '@babylonjs/core/Meshes/instancedMesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Scene } from '@babylonjs/core/scene';
import {
  addDistanceLOD,
  applyTrimSheet,
  freezeStatic,
  lodTierScale,
  makeBillboard,
  quantizeUnit,
  scatter,
  trimRect,
  type Stage,
  type TrimRect,
} from '@mp/game-kit';
import type { ArenaId } from './types';

/** Top of the fighting floor; place fighter roots at this height. */
export const FLOOR_Y = -3.05;

export interface MotionArena {
  readonly root: TransformNode;
  update(nowMs: number, dtMs: number): void;
  /** 0 calm .. 1 roaring; drives crowd bounce and flame/neon life. */
  setCrowdEnergy(energy: number): void;
  dispose(): void;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

// ---- painted-texture layout ---------------------------------------------
// Each arena uploads two textures: the wrapping floor tile (stone / neon
// grid, repeated, so it cannot live in an atlas) and one trim-sheet atlas
// holding the backdrop painting plus the kolam (temple) or the lit-windows
// painting (cyber). Sizes live here so the builder and the tests agree on
// the memory bill; RGBA bytes are pixels * 4, plus a third again for mips.

/** Floor tile edge; halved on low/lite, where it repeats 7x5 / 8x6 anyway. */
const floorTexSize = (lowDetail: boolean): number => (lowDetail ? 256 : 512);
/** Temple atlas: kolam square on top of the sky painting (half as tall). */
const templeAtlas = (lowDetail: boolean): { w: number; h: number; kolam: number } => {
  const kolam = lowDetail ? 512 : 1024;
  return { w: kolam, h: kolam + kolam / 2, kolam };
};
/**
 * Cyber atlas: sky painting left, windows right. On high the sky cell is
 * 768 wide (painted at 1024 and squeezed; the backdrop is a soft gradient
 * and silhouette), on low the windows cell is 128 wide (painted at 256).
 */
const cyberAtlas = (lowDetail: boolean): { w: number; h: number; skyW: number } =>
  lowDetail ? { w: 640, h: 256, skyW: 512 } : { w: 1024, h: 512, skyW: 768 };

export interface ArenaTexturePlan {
  readonly textures: number;
  readonly pixels: number;
}

/** Texture count and total pixels an arena uploads, per tier. */
export function arenaTexturePlan(arenaId: ArenaId, lowDetail: boolean): ArenaTexturePlan {
  const floor = floorTexSize(lowDetail);
  const atlas = arenaId === 'temple' ? templeAtlas(lowDetail) : cyberAtlas(lowDetail);
  return { textures: 2, pixels: floor * floor + atlas.w * atlas.h };
}

/** Deterministic pseudo-random for painted detail (never Math.random). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Ctx = CanvasRenderingContext2D;

export function createArena(
  scene: Scene,
  stage: Stage,
  arenaId: ArenaId,
  opts: { lowDetail: boolean },
): MotionArena {
  const { lowDetail } = opts;
  const temple = arenaId === 'temple';
  const prefix = `mw arena ${arenaId}`;
  stage.usePerspective();
  stage.useGlow(false);

  const root = new TransformNode(prefix, scene);
  const materials: StandardMaterial[] = [];
  const textures: DynamicTexture[] = [];
  const statics: Mesh[] = [];
  /** Every mesh this arena owns (never the fighters'), for quantization. */
  const ownMeshes: Mesh[] = [];
  const extraLights: PointLight[] = [];
  const tierScale = lodTierScale(stage.getTier());
  /**
   * Distance LOD for small dressing: distances are calibrated against the
   * fixed stage camera (z = -12) so the mesh stays on high/medium/low and
   * only drops on lite (tierScale 0.5). Identity pieces — kolam, rings,
   * garlands, crowd, skyline, backdrop — never drop.
   */
  const lodDrop = (mesh: Mesh, distance: number): void =>
    addDistanceLOD(mesh, null, distance * tierScale);

  const mat = (name: string, hex: string, glow = 0.1, shine = 0.06): StandardMaterial => {
    const m = new StandardMaterial(`${prefix} ${name}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.emissiveColor = m.diffuseColor.scale(glow);
    m.specularColor.setAll(shine);
    materials.push(m);
    return m;
  };
  /** Unlit painted surface: the light is baked into the picture. */
  const paintedMat = (name: string, tex: DynamicTexture, alpha = false): StandardMaterial => {
    const m = new StandardMaterial(`${prefix} ${name}`, scene);
    m.disableLighting = true;
    m.diffuseTexture = tex;
    m.emissiveTexture = tex;
    m.emissiveColor = Color3.White();
    m.specularColor = Color3.Black();
    m.backFaceCulling = false;
    if (alpha) {
      m.useAlphaFromDiffuseTexture = true;
      m.disableDepthWrite = true;
    }
    materials.push(m);
    return m;
  };
  const makeCanvas = (
    name: string,
    width: number,
    height: number,
    alpha = false,
  ): { tex: DynamicTexture; ctx: Ctx } => {
    const tex = new DynamicTexture(`${prefix} ${name}`, { width, height }, scene, true);
    tex.hasAlpha = alpha;
    tex.anisotropicFilteringLevel = lowDetail ? 2 : 4;
    const ctx = tex.getContext() as unknown as Ctx;
    ctx.clearRect(0, 0, width, height);
    textures.push(tex);
    return { tex, ctx };
  };
  const canvas = (
    name: string,
    width: number,
    height: number,
    paint: (ctx: Ctx, w: number, h: number) => void,
    alpha = false,
  ): DynamicTexture => {
    const { tex, ctx } = makeCanvas(name, width, height, alpha);
    paint(ctx, width, height);
    tex.update();
    return tex;
  };
  /**
   * Paint one trim-sheet cell: the painter still thinks in its own
   * paintW x paintH space and is scaled into the atlas cell, so a cell
   * narrower than the painting simply stores it at lower resolution.
   */
  const paintCell = (
    ctx: Ctx,
    x: number,
    y: number,
    w: number,
    h: number,
    paintW: number,
    paintH: number,
    paint: (ctx: Ctx, w: number, h: number) => void,
  ): void => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.translate(x, y);
    ctx.scale(w / paintW, h / paintH);
    paint(ctx, paintW, paintH);
    ctx.restore();
  };
  const put = (mesh: Mesh, material: StandardMaterial, x = 0, y = 0, z = 0): Mesh => {
    mesh.material = material;
    mesh.position.set(x, y, z);
    mesh.isPickable = false;
    mesh.parent = root;
    ownMeshes.push(mesh);
    return mesh;
  };
  /** Merge a pile of same-material primitives into one frozen mesh. */
  const mergeStatic = (parts: Mesh[], material: StandardMaterial, name: string): Mesh => {
    const mesh = parts.length === 1 ? parts[0]! : Mesh.MergeMeshes(parts, true)!;
    mesh.name = `${prefix} ${name}`;
    mesh.material = material;
    mesh.isPickable = false;
    mesh.parent = root;
    statics.push(mesh);
    ownMeshes.push(mesh);
    return mesh;
  };
  /**
   * Baked light for still dressing: a vertex-colour shade gradient, dark
   * at y0 rising to full colour at y1 (ambient occlusion under the crowd,
   * dusk falloff up the pillars). Multiplies the material colour and any
   * diffuse texture; emissive paintings (lit windows) are untouched.
   * Every part of one merge must be shaded, or the merge drops colours.
   */
  const bakeShade = (parts: Mesh[], y0: number, y1: number, dark = 0.8): void => {
    for (const part of parts) {
      const pos = part.getVerticesData('position');
      if (!pos) continue;
      const colours = new Float32Array((pos.length / 3) * 4);
      for (let i = 0, v = 0; i < pos.length; i += 3, v += 4) {
        const t = clamp01((part.position.y + (pos[i + 1] ?? 0) - y0) / (y1 - y0));
        const shade = dark + (1 - dark) * t;
        colours[v] = shade;
        colours[v + 1] = shade;
        colours[v + 2] = shade;
        colours[v + 3] = 1;
      }
      part.setVerticesData('color', colours, false);
    }
  };
  /**
   * Mesh quantization for procedural geometry: normals and colours become
   * normalized Int8, UVs normalized Int16 (via the kit's quantizeUnit),
   * replacing Float32 buffers — 36 bytes/vertex down to 12 (WebGPU pads
   * the 3-byte normal stride to 4). Positions stay Float32: dequantizing
   * them needs a scale/offset transform the merged statics do not have,
   * the same call scripts/quantize-glb.mjs makes. Babylon reads these
   * through VertexBuffer's type/normalized path, as it does for the
   * quantized GLBs. Run last: getVerticesData returns raw integers after.
   */
  const quantizeGeometry = (mesh: Mesh): void => {
    const geo = mesh.geometry;
    if (!geo) return;
    const engine = scene.getEngine();
    const replace = (
      kind: string,
      stride: number,
      type: number,
      convert: (values: Float32Array) => Int8Array | Int16Array,
    ): void => {
      const data = mesh.getVerticesData(kind);
      if (!data) return;
      geo.setVerticesBuffer(
        new VertexBuffer(
          engine,
          convert(data as Float32Array),
          kind,
          false,
          false,
          stride,
          false,
          0,
          stride,
          type,
          true,
        ),
      );
    };
    const toInt8 = (values: Float32Array): Int8Array => {
      const q16 = quantizeUnit(values);
      const out = new Int8Array(q16.length);
      for (let i = 0; i < q16.length; i++)
        out[i] = Math.max(-127, Math.min(127, Math.round((q16[i] ?? 0) / 257)));
      return out;
    };
    replace('normal', 3, VertexBuffer.BYTE, toInt8);
    replace('uv', 2, VertexBuffer.SHORT, (values) => quantizeUnit(values));
    replace('color', 4, VertexBuffer.BYTE, toInt8);
  };

  // ---- lighting ---------------------------------------------------------
  const fill = scene.getLightByName('fill') as HemisphericLight | null;
  if (temple) {
    scene.clearColor.set(0.16, 0.08, 0.14, 1);
    if (fill) {
      fill.direction.set(-0.25, 1, -0.5);
      fill.intensity = 0.78;
      fill.diffuse.set(1, 0.86, 0.68);
      fill.groundColor.set(0.42, 0.24, 0.16);
    }
    stage.keyLight.direction.set(-0.45, -0.85, 0.55);
    stage.keyLight.diffuse.set(1, 0.82, 0.6);
    stage.keyLight.intensity = 1.05;
    if (!lowDetail) {
      const torchGlow = new PointLight(`${prefix} torch glow`, new Vector3(0, 0.4, -1.6), scene);
      torchGlow.diffuse.set(1, 0.55, 0.22);
      torchGlow.intensity = 2.5;
      torchGlow.range = 17;
      extraLights.push(torchGlow);
    }
  } else {
    scene.clearColor.set(0.015, 0.02, 0.07, 1);
    if (fill) {
      fill.direction.set(0.2, 1, -0.5);
      fill.intensity = 0.66;
      fill.diffuse.set(0.62, 0.78, 1);
      fill.groundColor.set(0.16, 0.08, 0.3);
    }
    stage.keyLight.direction.set(0.4, -0.85, 0.55);
    stage.keyLight.diffuse.set(0.75, 0.9, 1);
    stage.keyLight.intensity = 1.0;
    if (!lowDetail) {
      const neonGlow = new PointLight(`${prefix} neon glow`, new Vector3(0, 0.6, -1.8), scene);
      neonGlow.diffuse.set(0.9, 0.25, 0.95);
      neonGlow.intensity = 2.5;
      neonGlow.range = 17;
      extraLights.push(neonGlow);
    }
  }

  // ---- crowd (shared by both arenas) ------------------------------------
  // High/medium: one instanced source per shirt/skin colour (each instance
  // frustum-culls on its own bounds). Low/lite: two thin-instanced meshes
  // total, colours carried per instance — 12/9 crowd draws down to 2, at
  // the cost of the per-colour emissive tint (instance colour multiplies
  // diffuse only), which is why this is tier-gated. Either way the crowd
  // is never LOD-dropped or billboarded: it is the arena's identity, and
  // a flat card would lose the head/skin contrast. Bounce is half-rate on
  // low detail and writes into preallocated buffers: no per-frame garbage.
  interface CrowdMember {
    body: AbstractMesh | null;
    head: AbstractMesh | null;
    x: number;
    z: number;
    baseY: number;
    phase: number;
    scale: number;
  }
  const crowd: CrowdMember[] = [];
  /** Thin-instance crowd (low/lite only); matrices are reused every frame. */
  let thinBodies: Mesh | null = null;
  let thinHeads: Mesh | null = null;
  let bodyMatrices: Float32Array | null = null;
  let headMatrices: Float32Array | null = null;
  /** Write one crowd member's matrix (uniform scale, sway about z, place). */
  const writeCrowdMatrix = (
    out: Float32Array,
    index: number,
    x: number,
    y: number,
    z: number,
    scale: number,
    sway: number,
  ): void => {
    const o = index * 16;
    const cos = Math.cos(sway) * scale;
    const sin = Math.sin(sway) * scale;
    out[o] = cos;
    out[o + 1] = sin;
    out[o + 2] = 0;
    out[o + 3] = 0;
    out[o + 4] = -sin;
    out[o + 5] = cos;
    out[o + 6] = 0;
    out[o + 7] = 0;
    out[o + 8] = 0;
    out[o + 9] = 0;
    out[o + 10] = scale;
    out[o + 11] = 0;
    out[o + 12] = x;
    out[o + 13] = y;
    out[o + 14] = z;
    out[o + 15] = 1;
  };
  const buildCrowd = (palette: readonly string[], skins: readonly string[], seed: number): void => {
    const perRow = lowDetail ? 15 : 27;
    const rows = [
      { z: 5.4, y: FLOOR_Y + 0.55 },
      { z: 6.7, y: FLOOR_Y + 1.45 },
      { z: 8.0, y: FLOOR_Y + 2.35 },
    ];
    const bodySources = new Map<string, Mesh>();
    const headSources = new Map<string, Mesh>();
    const jitter = scatter(seed, perRow * rows.length, 1, 1);
    const count = perRow * rows.length;
    const bodyColours = lowDetail ? new Float32Array(count * 4) : null;
    const headColours = lowDetail ? new Float32Array(count * 4) : null;
    if (lowDetail) {
      bodyMatrices = new Float32Array(count * 16);
      headMatrices = new Float32Array(count * 16);
    }
    const setColour = (out: Float32Array, index: number, hex: string): void => {
      const c = Color3.FromHexString(hex);
      out[index * 4] = c.r;
      out[index * 4 + 1] = c.g;
      out[index * 4 + 2] = c.b;
      out[index * 4 + 3] = 1;
    };
    let n = 0;
    for (const row of rows) {
      for (let i = 0; i < perRow; i++, n++) {
        const x = -7.6 + (i / (perRow - 1)) * 15.2 + (jitter[n]?.x ?? 0) * 0.24;
        const scale = 0.88 + ((jitter[n]?.scale ?? 1) - 0.7) * 0.35;
        const colour = palette[n % palette.length]!;
        const skinColour = skins[(n * 7) % skins.length]!;
        const member: CrowdMember = {
          body: null,
          head: null,
          x,
          z: row.z,
          baseY: row.y,
          phase: (jitter[n]?.turn ?? 0) * 2,
          scale,
        };
        if (lowDetail) {
          setColour(bodyColours!, n, colour);
          setColour(headColours!, n, skinColour);
          writeCrowdMatrix(bodyMatrices!, n, x, row.y + 0.34 * scale, row.z, scale, 0);
          writeCrowdMatrix(headMatrices!, n, x, row.y + 0.86 * scale, row.z, scale, 0);
        } else {
          const bodySource = bodySources.get(colour);
          if (!bodySource) {
            const source = CreateCapsule(
              `${prefix} crowd body`,
              { radius: 0.23, height: 0.66, tessellation: 10 },
              scene,
            );
            bakeShade([source], -0.33, 0.33, 0.85);
            source.material = mat(`crowd ${colour}`, colour, temple ? 0.16 : 0.1);
            source.isPickable = false;
            source.parent = root;
            bodySources.set(colour, source);
            ownMeshes.push(source);
            member.body = source;
          } else {
            member.body = bodySource.createInstance(`${prefix} crowd body`);
            member.body.isPickable = false;
            member.body.parent = root;
          }
          const headSource = headSources.get(skinColour);
          if (!headSource) {
            const source = CreateSphere(
              `${prefix} crowd head`,
              { diameter: 0.37, segments: 10 },
              scene,
            );
            bakeShade([source], -0.185, 0.185, 0.9);
            source.material = mat(`crowd skin ${skinColour}`, skinColour, 0.12);
            source.isPickable = false;
            source.parent = root;
            headSources.set(skinColour, source);
            ownMeshes.push(source);
            member.head = source;
          } else {
            member.head = headSource.createInstance(`${prefix} crowd head`);
            member.head.isPickable = false;
            member.head.parent = root;
          }
          member.body.position.set(x, row.y + 0.34 * scale, row.z);
          member.body.scaling.setAll(scale);
          member.head.position.set(x, row.y + 0.86 * scale, row.z);
          member.head.scaling.setAll(scale);
        }
        crowd.push(member);
      }
    }
    if (lowDetail) {
      // White diffuse so the instance colour is the shirt/skin colour; a
      // whisper of neutral emissive stands in for the per-colour tint.
      thinBodies = CreateCapsule(
        `${prefix} crowd bodies`,
        { radius: 0.23, height: 0.66, tessellation: 7 },
        scene,
      );
      bakeShade([thinBodies], -0.33, 0.33, 0.85);
      thinBodies.material = mat('crowd bodies', '#ffffff', 0.05);
      thinHeads = CreateSphere(`${prefix} crowd heads`, { diameter: 0.37, segments: 7 }, scene);
      bakeShade([thinHeads], -0.185, 0.185, 0.9);
      thinHeads.material = mat('crowd heads', '#ffffff', 0.05);
      for (const [mesh, matrices, colours] of [
        [thinBodies, bodyMatrices!, bodyColours!],
        [thinHeads, headMatrices!, headColours!],
      ] as const) {
        mesh.isPickable = false;
        mesh.parent = root;
        mesh.thinInstanceSetBuffer('matrix', matrices, 16, false);
        mesh.thinInstanceSetBuffer('color', colours, 4, true);
        // Honest bounds over the whole crowd, then stop syncing them: the
        // bounce stays inside. Not frozen, so the stage sweep never puts
        // an occlusion query on the crowd.
        mesh.thinInstanceRefreshBoundingInfo();
        mesh.doNotSyncBoundingInfo = true;
        ownMeshes.push(mesh);
      }
    }
    // Stepped stands under the rows.
    const standMat = mat('stands', temple ? '#5d4232' : '#141a33', 0.08);
    const steps: Mesh[] = [];
    rows.forEach((row, i) => {
      const step = CreateBox('step', { width: 17.5, height: 0.95 + i * 0.9, depth: 1.5 }, scene);
      step.position.set(0, FLOOR_Y + (0.95 + i * 0.9) / 2 - 0.42, row.z + 0.25);
      steps.push(step);
    });
    bakeShade(steps, FLOOR_Y - 0.42, FLOOR_Y + 2.3, 0.72);
    mergeStatic(steps, standMat, 'stands');
  };

  // Animated bits, filled by each arena builder.
  const flames: { mesh: Mesh; halo: Mesh; phase: number; baseY: number }[] = [];
  const neonMats: { m: StandardMaterial; base: Color3; phase: number }[] = [];
  let hologram: Mesh | null = null;

  if (temple) {
    // ---- stone floor with a painted kolam ring --------------------------
    const stoneSize = floorTexSize(lowDetail);
    const stoneTex = canvas('stone floor', stoneSize, stoneSize, (ctx, w, h) => {
      const rnd = seeded(20270101);
      ctx.fillStyle = '#8a6a4e';
      ctx.fillRect(0, 0, w, h);
      const tile = w / 4;
      for (let ty = 0; ty < 4; ty++)
        for (let tx = 0; tx < 4; tx++) {
          const tone = 0.88 + rnd() * 0.24;
          ctx.fillStyle = `rgb(${Math.round(150 * tone)},${Math.round(114 * tone)},${Math.round(82 * tone)})`;
          ctx.fillRect(tx * tile + 3, ty * tile + 3, tile - 6, tile - 6);
        }
      ctx.fillStyle = 'rgba(60,40,24,0.5)';
      for (let i = 0; i < 900 * (w / 512) ** 2; i++) ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
      ctx.strokeStyle = 'rgba(52,34,20,0.85)';
      ctx.lineWidth = 5 * (w / 512);
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(i * tile, 0);
        ctx.lineTo(i * tile, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * tile);
        ctx.lineTo(w, i * tile);
        ctx.stroke();
      }
    });
    stoneTex.uScale = 7;
    stoneTex.vScale = 5;
    const floorMat = new StandardMaterial(`${prefix} floor`, scene);
    floorMat.diffuseTexture = stoneTex;
    floorMat.emissiveColor = new Color3(0.32, 0.24, 0.17);
    floorMat.specularColor.setAll(0.04);
    materials.push(floorMat);
    const floor = put(
      CreatePlane('floor', { width: 34, height: 22 }, scene),
      floorMat, 0, FLOOR_Y, 3.5,
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadows = true;
    // Always in frame and wrapping the camera's view: frustum tests and
    // occlusion queries on the floor/backdrop could only cost, so the
    // stage sweep leaves them alone. Everything else culls normally.
    floor.alwaysSelectAsActiveMesh = true;
    statics.push(floor);

    // The kolam: rice-flour loops around a dot grid, turmeric and kumkum.
    const paintKolam = (ctx: Ctx, w: number): void => {
      const c = w / 2;
      const rnd = seeded(777);
      ctx.translate(c, c);
      const ring = (r: number, colour: string, width: number) => {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = colour;
        ctx.lineWidth = width;
        ctx.stroke();
      };
      ring(c * 0.97, '#f7ead2', w * 0.012);
      ring(c * 0.9, '#e8a020', w * 0.02);
      ring(c * 0.84, '#b02a30', w * 0.01);
      // Petal loops between the rings.
      const petals = 16;
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(c * 0.56, 0);
        ctx.bezierCurveTo(c * 0.66, -c * 0.13, c * 0.8, -c * 0.1, c * 0.82, 0);
        ctx.bezierCurveTo(c * 0.8, c * 0.1, c * 0.66, c * 0.13, c * 0.56, 0);
        ctx.strokeStyle = i % 2 ? '#f7ead2' : '#f2b63c';
        ctx.lineWidth = w * 0.011;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(c * 0.7, 0, w * 0.012, 0, Math.PI * 2);
        ctx.fillStyle = '#b02a30';
        ctx.fill();
        ctx.restore();
      }
      // Inner eight-point star of straight kolam lines.
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? c * 0.3 : c * 0.52;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#f7ead2';
      ctx.lineWidth = w * 0.012;
      ctx.stroke();
      ring(c * 0.24, '#3f7d3a', w * 0.014);
      // Dot grid, the bones of every kolam.
      ctx.fillStyle = '#fff6e0';
      const step = c * 0.145;
      for (let gy = -3; gy <= 3; gy++)
        for (let gx = -3; gx <= 3; gx++) {
          if (Math.hypot(gx, gy) > 3.4) continue;
          ctx.beginPath();
          ctx.arc(gx * step, gy * step, w * 0.008, 0, Math.PI * 2);
          ctx.fill();
        }
      // Centre lotus.
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i / 8) * Math.PI * 2);
        ctx.beginPath();
        ctx.moveTo(0, -c * 0.05);
        ctx.quadraticCurveTo(c * 0.07, -c * 0.16, 0, -c * 0.22);
        ctx.quadraticCurveTo(-c * 0.07, -c * 0.16, 0, -c * 0.05);
        ctx.fillStyle = i % 2 ? '#e87a9a' : '#f2b63c';
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, c * 0.055, 0, Math.PI * 2);
      ctx.fillStyle = '#b02a30';
      ctx.fill();
      // A little worn flour dust.
      ctx.fillStyle = 'rgba(247,234,210,0.35)';
      for (let i = 0; i < 260; i++) {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * c * 0.95;
        ctx.fillRect(Math.cos(a) * r, Math.sin(a) * r, 2.5, 2.5);
      }
    };

    // ---- backdrop: dusk sky and temple silhouette -----------------------
    const paintTempleSky = (ctx: Ctx, w: number, h: number): void => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#2c1e4f');
      grad.addColorStop(0.45, '#8a3b5e');
      grad.addColorStop(0.75, '#e07a3f');
      grad.addColorStop(1, '#f6b95c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      // Low sun behind the tower.
      const sun = ctx.createRadialGradient(w / 2, h * 0.72, 8, w / 2, h * 0.72, h * 0.42);
      sun.addColorStop(0, 'rgba(255,236,180,0.95)');
      sun.addColorStop(0.35, 'rgba(255,190,100,0.55)');
      sun.addColorStop(1, 'rgba(255,160,80,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffe9b0';
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.72, h * 0.09, 0, Math.PI * 2);
      ctx.fill();
      const silhouette = '#3a2138';
      const gopuram = (cx: number, base: number, width: number, height: number) => {
        ctx.fillStyle = silhouette;
        const tiers = 7;
        for (let i = 0; i < tiers; i++) {
          const tw = width * (1 - i / (tiers + 1.5));
          const th = height / tiers;
          ctx.fillRect(cx - tw / 2, base - (i + 1) * th, tw, th + 1);
          // Little statue bumps along each tier.
          const bumps = Math.max(3, Math.round(tw / (w * 0.02)));
          for (let b = 0; b < bumps; b++) {
            const bx = cx - tw / 2 + ((b + 0.5) / bumps) * tw;
            ctx.beginPath();
            ctx.arc(bx, base - (i + 1) * th, w * 0.006, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.beginPath();
        ctx.moveTo(cx - width * 0.07, base - height);
        ctx.lineTo(cx, base - height * 1.12);
        ctx.lineTo(cx + width * 0.07, base - height);
        ctx.closePath();
        ctx.fill();
        // Lit doorway.
        ctx.fillStyle = '#ffb84d';
        ctx.fillRect(cx - width * 0.045, base - height * 0.16, width * 0.09, height * 0.16);
      };
      gopuram(w * 0.5, h, w * 0.3, h * 0.82);
      gopuram(w * 0.16, h, w * 0.17, h * 0.52);
      gopuram(w * 0.85, h, w * 0.19, h * 0.58);
      // Palm silhouettes.
      ctx.strokeStyle = silhouette;
      ctx.lineWidth = w * 0.008;
      for (const [px, ph] of [
        [0.05, 0.5],
        [0.3, 0.38],
        [0.7, 0.42],
        [0.96, 0.54],
      ] as const) {
        const x = w * px;
        const top = h * (1 - ph);
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.quadraticCurveTo(x + w * 0.015, h * (1 - ph / 2), x + w * 0.03, top);
        ctx.stroke();
        for (let f = 0; f < 7; f++) {
          const a = Math.PI * (0.08 + f * 0.14);
          ctx.beginPath();
          ctx.moveTo(x + w * 0.03, top);
          ctx.quadraticCurveTo(
            x + w * 0.03 + Math.cos(a) * w * 0.07,
            top - Math.sin(a) * h * 0.09,
            x + w * 0.03 + Math.cos(a) * w * 0.11,
            top - Math.sin(a) * h * 0.04 + h * 0.05,
          );
          ctx.stroke();
        }
      }
      // Birds heading home.
      ctx.strokeStyle = 'rgba(40,20,40,0.8)';
      ctx.lineWidth = 2.5;
      const rnd = seeded(42);
      for (let i = 0; i < 14; i++) {
        const bx = w * (0.08 + rnd() * 0.84);
        const by = h * (0.1 + rnd() * 0.3);
        const s = 6 + rnd() * 8;
        ctx.beginPath();
        ctx.moveTo(bx - s, by);
        ctx.quadraticCurveTo(bx - s / 2, by - s / 2, bx, by);
        ctx.quadraticCurveTo(bx + s / 2, by - s / 2, bx + s, by);
        ctx.stroke();
      }
    };
    // One trim-sheet atlas for both paintings: kolam square over the sky.
    // Same pixels as two textures on high, one upload/bind fewer; the
    // kolam's transparent corners sit away from the sky cell, and the trim
    // inset keeps mip bleeding off the disc rim.
    const atlas = templeAtlas(lowDetail);
    const { tex: atlasTex, ctx: atlasCtx } = makeCanvas('kolam sky atlas', atlas.w, atlas.h, true);
    paintCell(atlasCtx, 0, 0, atlas.kolam, atlas.kolam, atlas.kolam, atlas.kolam, (ctx, w) =>
      paintKolam(ctx, w),
    );
    paintCell(
      atlasCtx,
      0,
      atlas.kolam,
      atlas.w,
      atlas.h - atlas.kolam,
      atlas.w,
      atlas.h - atlas.kolam,
      paintTempleSky,
    );
    atlasTex.update();
    const kolam = put(
      CreateDisc('kolam ring', { radius: 4.55, tessellation: lowDetail ? 36 : 56 }, scene),
      paintedMat('kolam', atlasTex, true),
      0,
      FLOOR_Y + 0.02,
      0.25,
    );
    // Kolam cell: top two thirds of the atlas (v grows upwards).
    const kolamRect: TrimRect = { u0: 0.002, v0: 1 / 3 + 0.002, u1: 0.998, v1: 0.998 };
    applyTrimSheet(kolam, kolamRect);
    kolam.rotation.x = -Math.PI / 2;
    statics.push(kolam);
    const sky = put(
      CreatePlane('temple backdrop', { width: 40, height: 17 }, scene),
      paintedMat('temple sky', atlasTex),
      0,
      3.6,
      14.5,
    );
    applyTrimSheet(sky, trimRect(0, 2, 1, 3));
    sky.alwaysSelectAsActiveMesh = true;
    statics.push(sky);

    // ---- pillars, torches, garlands -------------------------------------
    const stoneMat = mat('pillar stone', '#9a7a5c', 0.14);
    const stoneDark = mat('pillar shade', '#6e5138', 0.1);
    const pillarParts: Mesh[] = [];
    const bandParts: Mesh[] = [];
    const pillarTops: { x: number; y: number; z: number }[] = [];
    for (const [px, pz, ph] of [
      [-6.7, 1.6, 6.4],
      [6.7, 1.6, 6.4],
      [-8.6, 5.6, 7.6],
      [8.6, 5.6, 7.6],
    ] as const) {
      const base = CreateBox('pillar base', { width: 1.15, height: 0.7, depth: 1.15 }, scene);
      base.position.set(px, FLOOR_Y + 0.35, pz);
      pillarParts.push(base);
      const shaft = CreateCylinder(
        'pillar shaft',
        { diameter: 0.78, height: ph, tessellation: lowDetail ? 9 : 14 },
        scene,
      );
      shaft.position.set(px, FLOOR_Y + 0.7 + ph / 2, pz);
      pillarParts.push(shaft);
      const capital = CreateBox(
        'pillar capital',
        { width: 1.25, height: 0.55, depth: 1.25 },
        scene,
      );
      capital.position.set(px, FLOOR_Y + 0.95 + ph, pz);
      pillarParts.push(capital);
      const finial = CreateCylinder(
        'pillar finial',
        { diameterTop: 0.05, diameterBottom: 0.55, height: 0.8, tessellation: lowDetail ? 8 : 12 },
        scene,
      );
      finial.position.set(px, FLOOR_Y + 1.6 + ph, pz);
      pillarParts.push(finial);
      for (const fy of [0.25, 0.55, 0.85]) {
        const band = CreateTorus(
          'pillar band',
          { diameter: 0.84, thickness: 0.09, tessellation: lowDetail ? 12 : 20 },
          scene,
        );
        band.position.set(px, FLOOR_Y + 0.7 + ph * fy, pz);
        bandParts.push(band);
      }
      pillarTops.push({ x: px, y: FLOOR_Y + 0.9 + ph, z: pz });
    }
    bakeShade(pillarParts, FLOOR_Y, FLOOR_Y + 7.5, 0.8);
    bakeShade(bandParts, FLOOR_Y, FLOOR_Y + 7.5, 0.8);
    // The merged pillars cast, not the pre-merge shafts (disposed by the
    // merge, so the old caster registration pointed at dead meshes).
    stage.addShadowCaster(mergeStatic(pillarParts, stoneMat, 'pillars'));
    lodDrop(mergeStatic(bandParts, stoneDark, 'pillar bands'), 27);

    // Marigold garlands: catenary swags of merged flower spheres.
    const garlandColours = ['#ff8c1a', '#ffc21c', '#e84a7a', '#fff3d6'];
    const garlandParts = new Map<string, Mesh[]>();
    const leafParts: Mesh[] = [];
    const swag = (
      a: { x: number; y: number; z: number },
      b: { x: number; y: number; z: number },
      sag: number,
    ) => {
      const steps = lowDetail ? 14 : 26;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag;
        const z = a.z + (b.z - a.z) * t;
        const colour = garlandColours[i % garlandColours.length]!;
        const flower = CreateSphere(
          'marigold',
          { diameter: 0.17, segments: lowDetail ? 5 : 7 },
          scene,
        );
        flower.position.set(x, y, z);
        const list = garlandParts.get(colour);
        if (list) list.push(flower);
        else garlandParts.set(colour, [flower]);
        if (i % 2 === 0 && !lowDetail) {
          const leaf = CreateSphere('leaf', { diameter: 0.13, segments: 5 }, scene);
          leaf.position.set(x + 0.07, y - 0.1, z);
          leaf.scaling.set(1.3, 0.55, 0.8);
          leafParts.push(leaf);
        }
      }
    };
    swag(pillarTops[0]!, pillarTops[1]!, 1.15);
    swag(pillarTops[2]!, pillarTops[0]!, 0.7);
    swag(pillarTops[1]!, pillarTops[3]!, 0.7);
    swag({ x: -8.6, y: FLOOR_Y + 8.2, z: 5.6 }, { x: 8.6, y: FLOOR_Y + 8.2, z: 5.6 }, 1.5);
    for (const [colour, parts] of garlandParts)
      mergeStatic(parts, mat(`marigold ${colour}`, colour, 0.42), 'garland');
    if (leafParts.length) mergeStatic(leafParts, mat('garland leaf', '#3f7d3a', 0.2), 'garland leaves');

    // Torches flanking the ring: pole, bowl, layered flame, halo.
    const woodMat = mat('torch wood', '#5d3d22', 0.06);
    const bronzeMat = mat('torch bronze', '#a8722c', 0.25, 0.4);
    const flameOuter = mat('flame outer', '#ff6a00', 1.6);
    flameOuter.disableLighting = true;
    const flameInner = mat('flame inner', '#ffd23c', 1.9);
    flameInner.disableLighting = true;
    const haloMat = new StandardMaterial(`${prefix} flame halo`, scene);
    haloMat.disableLighting = true;
    haloMat.diffuseColor.setAll(0);
    haloMat.emissiveColor.set(1, 0.5, 0.12);
    haloMat.alpha = 0.16;
    haloMat.alphaMode = Constants.ALPHA_ADD;
    haloMat.disableDepthWrite = true;
    haloMat.backFaceCulling = false;
    materials.push(haloMat);
    // Poles and bowls merge across both torches (4 draws down to 2); the
    // flames and their billboard halos stay separate because they move.
    const poleParts: Mesh[] = [];
    const bowlParts: Mesh[] = [];
    for (const s of [-1, 1]) {
      const tx = s * 5.3;
      const tz = 0.7;
      const pole = CreateCylinder(
        'torch pole',
        { diameter: 0.14, height: 2.3, tessellation: 9 },
        scene,
      );
      pole.position.set(tx, FLOOR_Y + 1.15, tz);
      poleParts.push(pole);
      const bowl = CreateCylinder(
        'torch bowl',
        { diameterTop: 0.62, diameterBottom: 0.2, height: 0.34, tessellation: 12 },
        scene,
      );
      bowl.position.set(tx, FLOOR_Y + 2.42, tz);
      bowlParts.push(bowl);
      const flame = put(
        CreateCylinder(
          'flame',
          {
            diameterTop: 0.03,
            diameterBottom: 0.44,
            height: 1.05,
            tessellation: lowDetail ? 8 : 12,
          },
          scene,
        ),
        flameOuter, tx, FLOOR_Y + 3.05, tz,
      );
      const core = put(
        CreateCylinder(
          'flame core',
          {
            diameterTop: 0.02,
            diameterBottom: 0.24,
            height: 0.72,
            tessellation: lowDetail ? 7 : 10,
          },
          scene,
        ),
        flameInner, tx, FLOOR_Y + 2.92, tz - 0.03,
      );
      core.parent = flame;
      core.position.set(0, -0.14, -0.03);
      const halo = put(
        CreatePlane('flame halo', { size: 2.1 }, scene),
        haloMat, tx, FLOOR_Y + 3.0, tz - 0.15,
      );
      makeBillboard(halo);
      lodDrop(halo, 23);
      flames.push({ mesh: flame, halo, phase: s * 1.7, baseY: FLOOR_Y + 3.05 });
    }
    mergeStatic(poleParts, woodMat, 'torch poles');
    mergeStatic(bowlParts, bronzeMat, 'torch bowls');

    // Flower piles and oil lamps around the ring (seeded scatter).
    const lampParts: Mesh[] = [];
    const lampFlames: Mesh[] = [];
    for (const p of scatter(20270102, lowDetail ? 10 : 22, 11.5, 1)) {
      if (Math.abs(p.x) < 4.9) continue;
      const lamp = CreateCylinder(
        'oil lamp',
        { diameterTop: 0.3, diameterBottom: 0.16, height: 0.14, tessellation: 9 },
        scene,
      );
      lamp.position.set(p.x, FLOOR_Y + 0.07, -1.9 + p.z * 0.4);
      lampParts.push(lamp);
      const glow = CreateSphere('lamp flame', { diameter: 0.13, segments: 7 }, scene);
      glow.position.set(p.x, FLOOR_Y + 0.22, -1.9 + p.z * 0.4);
      glow.scaling.set(0.8, 1.5, 0.8);
      lampFlames.push(glow);
    }
    if (lampParts.length) mergeStatic(lampParts, mat('clay lamp', '#9a4a28', 0.12), 'oil lamps');
    // Lamp flames are merged emissive spheres, one draw: per-lamp billboard
    // cards would cost a draw each to save a 7-segment sphere.
    if (lampFlames.length) lodDrop(mergeStatic(lampFlames, flameInner, 'lamp flames'), 18);

    buildCrowd(
      ['#c1272d', '#e8a020', '#2e7d6b', '#7a3b8f', '#2456a6', '#e84a7a', '#f4e3c1', '#3f7d3a'],
      ['#8a5a3b', '#6e452a', '#a06a42', '#7c4f30'],
      20270103,
    );
  } else {
    // ---- neon rooftop -----------------------------------------------------
    const gridSize = floorTexSize(lowDetail);
    const gridTex = canvas('rooftop grid', gridSize, gridSize, (ctx, w, h) => {
      ctx.fillStyle = '#0d1226';
      ctx.fillRect(0, 0, w, h);
      const rnd = seeded(99);
      ctx.fillStyle = 'rgba(70,90,160,0.25)';
      for (let i = 0; i < 500 * (w / 512) ** 2; i++) ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
      const step = w / 4;
      ctx.lineWidth = 7 * (w / 512);
      ctx.strokeStyle = 'rgba(0,229,255,0.16)';
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(i * step, 0);
        ctx.lineTo(i * step, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * step);
        ctx.lineTo(w, i * step);
        ctx.stroke();
      }
      ctx.lineWidth = 2.5 * (w / 512);
      ctx.strokeStyle = '#00e5ff';
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(i * step, 0);
        ctx.lineTo(i * step, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * step);
        ctx.lineTo(w, i * step);
        ctx.stroke();
      }
    });
    gridTex.uScale = 8;
    gridTex.vScale = 6;
    const floorMat = new StandardMaterial(`${prefix} floor`, scene);
    floorMat.diffuseTexture = gridTex;
    floorMat.emissiveTexture = gridTex;
    floorMat.emissiveColor = new Color3(0.55, 0.55, 0.6);
    floorMat.specularColor.setAll(0.25);
    materials.push(floorMat);
    const floor = put(
      CreatePlane('floor', { width: 36, height: 24 }, scene),
      floorMat,
      0,
      FLOOR_Y,
      4,
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadows = true;
    floor.alwaysSelectAsActiveMesh = true; // always in frame; see temple floor
    statics.push(floor);

    // The fighting ring: two neon circles lying on the roof.
    const ringMat = (name: string, hex: string) => {
      const m = mat(name, hex, 1.7);
      m.disableLighting = true;
      neonMats.push({ m, base: m.emissiveColor.clone(), phase: neonMats.length * 1.3 });
      return m;
    };
    const ringOuter = put(
      CreateTorus(
        'ring outer',
        { diameter: 9.1, thickness: 0.09, tessellation: lowDetail ? 40 : 64 },
        scene,
      ),
      ringMat('ring cyan', '#00e5ff'),
      0, FLOOR_Y + 0.04, 0.25,
    );
    const ringInner = put(
      CreateTorus(
        'ring inner',
        { diameter: 7.6, thickness: 0.05, tessellation: lowDetail ? 36 : 56 },
        scene,
      ),
      ringMat('ring magenta', '#ff2ec4'),
      0, FLOOR_Y + 0.04, 0.25,
    );
    statics.push(ringOuter, ringInner);
    // Corner pylons with glowing caps.
    const pylonMat = mat('pylon', '#1d2440', 0.15, 0.3);
    const pylonParts: Mesh[] = [];
    const capParts: Mesh[] = [];
    for (const [px, pz] of [
      [-5.6, -1.6],
      [5.6, -1.6],
      [-5.6, 3.4],
      [5.6, 3.4],
    ] as const) {
      const pylon = CreateBox('pylon', { width: 0.42, height: 1.7, depth: 0.42 }, scene);
      pylon.position.set(px, FLOOR_Y + 0.85, pz);
      pylonParts.push(pylon);
      const cap = CreateSphere('pylon cap', { diameter: 0.34, segments: 10 }, scene);
      cap.position.set(px, FLOOR_Y + 1.85, pz);
      capParts.push(cap);
    }
    bakeShade(pylonParts, FLOOR_Y, FLOOR_Y + 1.7, 0.78);
    mergeStatic(pylonParts, pylonMat, 'pylons');
    lodDrop(mergeStatic(capParts, ringMat('pylon glow', '#00e5ff'), 'pylon caps'), 24);

    // ---- skyline ----------------------------------------------------------
    const paintCyberSky = (ctx: Ctx, w: number, h: number): void => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#05071c');
      grad.addColorStop(0.55, '#101a45');
      grad.addColorStop(0.85, '#3a1c5e');
      grad.addColorStop(1, '#6e2458');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      const rnd = seeded(31337);
      for (let i = 0; i < (lowDetail ? 120 : 300); i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.75})`;
        const s = rnd() < 0.08 ? 3 : 1.6;
        ctx.fillRect(rnd() * w, rnd() * h * 0.72, s, s);
      }
      // A big pale moon with a neon rim.
      ctx.beginPath();
      ctx.arc(w * 0.8, h * 0.24, h * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = '#dfe9ff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(w * 0.8, h * 0.24, h * 0.145, Math.PI * 0.15, Math.PI * 0.85);
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(150,170,220,0.5)';
      for (const [mx, my, mr] of [
        [0.77, 0.2, 0.025],
        [0.83, 0.29, 0.018],
        [0.79, 0.31, 0.013],
      ] as const) {
        ctx.beginPath();
        ctx.arc(w * mx, h * my, h * mr, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Buildings: merged boxes wearing a painted window texture.
    const paintWindows = (ctx: Ctx, w: number, h: number): void => {
      ctx.fillStyle = '#11172e';
      ctx.fillRect(0, 0, w, h);
      const rnd = seeded(4242);
      const cols = 8;
      const rows = 22;
      const lit = ['#ffd98a', '#9be8ff', '#ff9ad5', '#c9ffe8', '#fff3c9'];
      for (let r = 0; r < rows; r++)
        for (let cix = 0; cix < cols; cix++) {
          if (rnd() < 0.42) continue;
          ctx.fillStyle = lit[Math.floor(rnd() * lit.length)]!;
          ctx.globalAlpha = 0.55 + rnd() * 0.45;
          ctx.fillRect(
            10 + cix * ((w - 16) / cols),
            10 + r * ((h - 16) / rows),
            (w - 16) / cols - 9,
            (h - 16) / rows - 8,
          );
        }
      ctx.globalAlpha = 1;
    };
    // One trim-sheet atlas: sky painting left, lit windows right.
    const atlas = cyberAtlas(lowDetail);
    const { tex: atlasTex, ctx: atlasCtx } = makeCanvas('sky windows atlas', atlas.w, atlas.h);
    paintCell(atlasCtx, 0, 0, atlas.skyW, atlas.h, lowDetail ? 512 : 1024, atlas.h, paintCyberSky);
    paintCell(atlasCtx, atlas.skyW, 0, atlas.w - atlas.skyW, atlas.h, 256, 512, paintWindows);
    atlasTex.update();
    const sky = put(
      CreatePlane('cyber backdrop', { width: 44, height: 18 }, scene),
      paintedMat('cyber sky', atlasTex),
      0,
      4,
      16,
    );
    const skyRect: TrimRect = {
      u0: 0.002,
      v0: 0.002,
      u1: atlas.skyW / atlas.w - 0.002,
      v1: 0.998,
    };
    applyTrimSheet(sky, skyRect);
    sky.alwaysSelectAsActiveMesh = true;
    statics.push(sky);
    const buildingMat = new StandardMaterial(`${prefix} buildings`, scene);
    buildingMat.diffuseTexture = atlasTex;
    buildingMat.emissiveTexture = atlasTex;
    buildingMat.emissiveColor = new Color3(0.85, 0.85, 0.9);
    buildingMat.specularColor.setAll(0.05);
    materials.push(buildingMat);
    const buildingParts: Mesh[] = [];
    const roofParts: Mesh[] = [];
    const signSpots: { x: number; y: number; z: number; w: number; h: number }[] = [];
    const rnd = seeded(20270104);
    const tower = (x: number, z: number, w: number, h: number) => {
      const box = CreateBox('tower', { width: w, height: h, depth: w * 0.8 }, scene);
      box.position.set(x, FLOOR_Y + h / 2 - 0.4, z);
      buildingParts.push(box);
      const roof = CreateBox('roof rim', { width: w * 1.04, height: 0.16, depth: w * 0.84 }, scene);
      roof.position.set(x, FLOOR_Y + h - 0.32, z);
      roofParts.push(roof);
      if (rnd() < 0.75)
        signSpots.push({
          x,
          y: FLOOR_Y + h * (0.45 + rnd() * 0.4),
          z: z - w * 0.42,
          w: w * 0.55,
          h: 0.5 + rnd() * 0.9,
        });
    };
    for (let x = -15; x <= 15; x += 2.6 + rnd() * 1.6)
      tower(x + rnd(), 11.5 + rnd() * 2.5, 2 + rnd() * 1.8, 5.5 + rnd() * 6.5);
    tower(-9.6, 5.2, 2.6, 8.5);
    tower(9.8, 5.6, 3, 9.5);
    tower(-11.5, 2.2, 2.2, 6.5);
    tower(11.8, 2.6, 2.4, 7.2);
    // Baked shade darkens facades towards the street; the emissive window
    // painting is not multiplied, so lit windows keep their glow.
    bakeShade(buildingParts, FLOOR_Y, FLOOR_Y + 9, 0.68);
    const skyline = mergeStatic(buildingParts, buildingMat, 'skyline');
    applyTrimSheet(skyline, lowDetail ? trimRect(4, 0, 5, 1) : trimRect(3, 0, 4, 1));
    lodDrop(mergeStatic(roofParts, mat('roof rim', '#232c52', 0.2), 'roof rims'), 36);

    // Neon signs: glowing shapes only, no words and no brands. Merged by
    // colour into one draw each (10 signs / 5 colours on high), pulsing
    // per colour instead of per sign; they LOD-drop on lite, where the
    // lit windows and neon rings carry the city.
    const signColours = ['#ff2ec4', '#00e5ff', '#ffe93c', '#39ff8e', '#ff7a1a'];
    const signParts = new Map<string, Mesh[]>();
    signSpots.slice(0, lowDetail ? 6 : 12).forEach((spot, i) => {
      const colour = signColours[i % signColours.length]!;
      let sign: Mesh;
      if (i % 3 === 0) {
        sign = CreateTorus(
          'neon ring sign',
          { diameter: spot.h * 1.5, thickness: 0.07, tessellation: 28 },
          scene,
        );
        sign.rotation.x = Math.PI / 2;
      } else if (i % 3 === 1) {
        sign = CreatePlane('neon bar sign', { width: spot.w, height: spot.h * 0.32 }, scene);
      } else {
        sign = CreateCylinder(
          'neon diamond sign',
          { diameterTop: 0.02, diameterBottom: spot.h, height: spot.h * 1.5, tessellation: 4 },
          scene,
        );
        sign.rotation.y = Math.PI / 4;
        sign.scaling.z = 0.22;
      }
      sign.position.set(spot.x, spot.y, spot.z);
      const list = signParts.get(colour);
      if (list) list.push(sign);
      else signParts.set(colour, [sign]);
    });
    for (const [colour, parts] of signParts) {
      const signMat = ringMat(`sign ${colour}`, colour);
      signMat.backFaceCulling = false; // bar signs are flat planes
      lodDrop(mergeStatic(parts, signMat, `neon signs ${colour}`), 40);
    }

    // Slow-turning hologram ring over the arena centre.
    const holoMat = new StandardMaterial(`${prefix} hologram`, scene);
    holoMat.disableLighting = true;
    holoMat.diffuseColor.setAll(0);
    holoMat.emissiveColor.set(0, 0.9, 1);
    holoMat.alpha = 0.4;
    holoMat.alphaMode = Constants.ALPHA_ADD;
    holoMat.disableDepthWrite = true;
    materials.push(holoMat);
    hologram = put(
      CreateTorus(
        'hologram',
        { diameter: 3.4, thickness: 0.05, tessellation: lowDetail ? 32 : 48 },
        scene,
      ),
      holoMat,
      0,
      2.9,
      2.2,
    );
    hologram.rotation.x = Math.PI / 2.6;
    lodDrop(hologram, 25);

    buildCrowd(
      ['#1d2a52', '#3a1c5e', '#0f3a4a', '#4a1030', '#123524', '#2a2a72'],
      ['#7c8aa0', '#5d6b82', '#93a5ba'],
      20270105,
    );
  }

  // Everything still is frozen: no per-frame matrix or bounds work, and
  // the stage sweep can occlusion-cull the big pieces on weak tiers
  // (frozen, at least 2.5 units across, not instanced — pillars, garlands,
  // stands, skyline, signs and the rest all qualify; the floor/backdrop
  // are exempt above, the moving crowd/flames/hologram never freeze).
  freezeStatic(statics);
  // Quantize last, after trim-sheet UV remaps: raw integer buffers after.
  for (const mesh of ownMeshes) quantizeGeometry(mesh);

  let energy = 0.25;
  let energyTarget = 0.25;
  let frame = 0;

  return {
    root,
    setCrowdEnergy(value: number): void {
      energyTarget = clamp01(value);
    },
    update(nowMs: number, dtMs: number): void {
      frame++;
      const t = nowMs / 1000;
      energy += (energyTarget - energy) * (1 - Math.exp(-Math.max(0, dtMs) / 420));
      // Crowd bounce: half rate on low detail, amplitude follows energy.
      if (!lowDetail || frame % 2 === 0) {
        const amp = 0.025 + energy * 0.2;
        const speed = 2.2 + energy * 3.4;
        for (let i = 0; i < crowd.length; i++) {
          const member = crowd[i]!;
          const hop = Math.abs(Math.sin(t * speed + member.phase)) * amp;
          const sway = Math.sin(t * speed * 0.5 + member.phase) * (0.03 + energy * 0.09);
          if (member.body && member.head) {
            member.body.position.y = member.baseY + 0.34 * member.scale + hop;
            member.head.position.y = member.baseY + 0.86 * member.scale + hop * 1.12;
            member.body.rotation.z = sway;
          } else if (bodyMatrices && headMatrices) {
            writeCrowdMatrix(
              bodyMatrices,
              i,
              member.x,
              member.baseY + 0.34 * member.scale + hop,
              member.z,
              member.scale,
              sway,
            );
            writeCrowdMatrix(
              headMatrices,
              i,
              member.x,
              member.baseY + 0.86 * member.scale + hop * 1.12,
              member.z,
              member.scale,
              0,
            );
          }
        }
        if (thinBodies && thinHeads) {
          thinBodies.thinInstanceBufferUpdated('matrix');
          thinHeads.thinInstanceBufferUpdated('matrix');
        }
      }
      // Torch flames breathe and lean; a smooth flicker, never a strobe.
      for (const flame of flames) {
        const flicker =
          0.88 +
          0.1 * Math.sin(t * 7.3 + flame.phase) +
          0.06 * Math.sin(t * 12.7 + flame.phase * 2) +
          energy * 0.12;
        flame.mesh.scaling.set(2 - flicker, flicker, 2 - flicker);
        flame.mesh.rotation.z = Math.sin(t * 3.1 + flame.phase) * 0.09;
        flame.mesh.position.y = flame.baseY + (flicker - 1) * 0.3;
        const haloScale = 0.92 + flicker * 0.16;
        flame.halo.scaling.set(haloScale, haloScale, 1);
      }
      // Neon signs and rings pulse slowly, out of step with each other.
      for (const neon of neonMats) {
        const k = 0.82 + 0.18 * Math.sin(t * 1.7 + neon.phase) + energy * 0.15;
        neon.m.emissiveColor.copyFrom(neon.base).scaleInPlace(k);
      }
      if (hologram) {
        hologram.rotation.z = t * 0.35;
        hologram.position.y = 2.9 + Math.sin(t * 0.9) * 0.14;
      }
      for (const light of extraLights)
        light.intensity = 2.5 * (0.92 + 0.08 * Math.sin(t * 6.1) + energy * 0.18);
    },
    dispose(): void {
      for (const light of extraLights) light.dispose();
      root.dispose(false, false);
      for (const m of materials) m.dispose();
      for (const tex of textures) tex.dispose();
    },
  };
}
