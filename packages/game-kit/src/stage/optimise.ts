/**
 * Shared rendering optimisations for every game (see docs/optimisations.md).
 *
 * The stage runs `optimiseScene` on a slow sweep, so a game gets frustum
 * culling with a cheap strategy, tier-gated occlusion culling for large
 * static meshes and frozen bounding info without asking. The helpers below
 * (pool, LOD, billboard impostors, trim-sheet UVs, quantization, procedural
 * scatter) are for games to use where they fit; each one is wired into at
 * least one game, never added just to tick a box.
 *
 * Pure helpers (Pool, trimRect, quantizeUnit, scatter, lodTierScale) take no
 * Babylon or DOM dependency and are unit-tested directly.
 */
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
// Registers the occlusion-query accessors on AbstractMesh (Babylon 9 split).
import '@babylonjs/core/Engines/AbstractEngine/abstractEngine.query';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { isLowDetail, type QualityTier } from './quality';

// ---------------------------------------------------------------- object pool

/** A bounded pool: acquire reuses a released item before creating a new one. */
export class Pool<T> {
  private readonly free: T[] = [];
  private made = 0;

  constructor(
    private readonly create: () => T,
    private readonly reset?: (item: T) => void,
    private readonly maxFree = 64,
  ) {}

  acquire(): T {
    const item = this.free.pop();
    if (item !== undefined) return item;
    this.made++;
    return this.create();
  }

  release(item: T): void {
    this.reset?.(item);
    if (this.free.length < this.maxFree) this.free.push(item);
  }

  /** Items created so far (proof a pool is actually reusing). */
  get created(): number {
    return this.made;
  }

  get freeCount(): number {
    return this.free.length;
  }
}

// ------------------------------------------------------------ trim sheets

export interface TrimRect {
  readonly u0: number;
  readonly v0: number;
  readonly u1: number;
  readonly v1: number;
}

/**
 * The UV rectangle of one cell of a trim sheet / texture atlas.
 * Row 0 is the top row of the picture; Babylon UV v=0 is the bottom.
 * A half-texel inset keeps neighbouring cells from bleeding at mip levels.
 */
export function trimRect(
  col: number,
  row: number,
  cols: number,
  rows: number,
  inset = 0.002,
): TrimRect {
  const u0 = col / cols + inset;
  const u1 = (col + 1) / cols - inset;
  const v1 = 1 - row / rows - inset;
  const v0 = 1 - (row + 1) / rows + inset;
  return { u0, v0, u1, v1 };
}

/** Remap a mesh's UVs (0..1 across its own picture) into one trim-sheet cell. */
export function applyTrimSheet(mesh: Mesh, rect: TrimRect): void {
  const uv = mesh.getVerticesData('uv');
  if (!uv) return;
  const out = new Float32Array(uv.length);
  for (let i = 0; i < uv.length; i += 2) {
    out[i] = rect.u0 + (uv[i] ?? 0) * (rect.u1 - rect.u0);
    out[i + 1] = rect.v0 + (uv[i + 1] ?? 0) * (rect.v1 - rect.v0);
  }
  mesh.setVerticesData('uv', out, false);
}

// ------------------------------------------------------------ quantization

/** Quantize unit-range values (normals, colours, UVs) to signed 16-bit. */
export function quantizeUnit(values: ArrayLike<number>): Int16Array {
  const out = new Int16Array(values.length);
  for (let i = 0; i < values.length; i++) {
    const v = Math.max(-1, Math.min(1, values[i] ?? 0));
    out[i] = Math.round(v * 32767);
  }
  return out;
}

export function dequantizeUnit(values: ArrayLike<number>): Float32Array {
  const out = new Float32Array(values.length);
  for (let i = 0; i < values.length; i++) out[i] = (values[i] ?? 0) / 32767;
  return out;
}

/**
 * Quantize positions to 16-bit with a scale/offset pair (the same idea the
 * .bin art formats and scripts/quantize-glb.mjs use). Error is at most
 * half a step: range / 65534.
 */
export function quantizePositions(values: ArrayLike<number>): {
  data: Int16Array;
  scale: number;
  offset: number;
} {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < values.length; i++) {
    const v = values[i] ?? 0;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (!Number.isFinite(min)) return { data: new Int16Array(0), scale: 1, offset: 0 };
  const scale = max > min ? (max - min) / 65534 : 1;
  const offset = (min + max) / 2;
  const data = new Int16Array(values.length);
  for (let i = 0; i < values.length; i++) {
    data[i] = Math.round(((values[i] ?? 0) - offset) / scale);
  }
  return { data, scale, offset };
}

// ------------------------------------------------------- procedural scatter

export interface ScatterPoint {
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  readonly turn: number;
}

/**
 * Deterministic procedural placement (mulberry32, same family as the kit's
 * seededRandom): the same seed always lays out the same props, so a scene
 * built from code needs no placement data and tests can pin it down.
 */
export function scatter(seed: number, count: number, width: number, depth: number): ScatterPoint[] {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out: ScatterPoint[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      x: (next() - 0.5) * width,
      z: (next() - 0.5) * depth,
      scale: 0.7 + next() * 0.6,
      turn: next() * Math.PI * 2,
    });
  }
  return out;
}

// --------------------------------------------------------------------- LOD

/**
 * How much nearer a detail switch happens on weaker tiers: on the TV tier a
 * mesh drops to its low level (or hides) at half the high-tier distance.
 */
export function lodTierScale(tier: QualityTier): number {
  return tier === 'lite' ? 0.5 : tier === 'low' ? 0.7 : tier === 'medium' ? 0.85 : 1;
}

/**
 * Level of detail: `low` (or nothing, when null) takes over beyond
 * `distance` world units from the camera. Babylon checks this inside its
 * own frustum pass, so it costs no extra per-frame game code.
 */
export function addDistanceLOD(mesh: Mesh, low: Mesh | null, distance: number): void {
  mesh.addLODLevel(distance, low);
  if (low) low.isPickable = false;
}

// ------------------------------------------------------- billboard impostors

/**
 * A flat impostor that always faces the camera: right for distant props,
 * glows and crowd cards, wrong for a hero character who copies the player.
 * Its bounding box is the flat quad, so frustum culling stays honest.
 */
export function makeBillboard(mesh: Mesh): Mesh {
  mesh.billboardMode = AbstractMesh.BILLBOARDMODE_ALL;
  mesh.isPickable = false;
  return mesh;
}

// ------------------------------------------------- frustum + occlusion sweep

export interface OptimiseReport {
  readonly meshes: number;
  readonly frustumCheap: number;
  readonly occlusion: number;
  readonly frozenBounds: number;
}

/** A mesh at least this wide (world units) may pay for an occlusion query. */
export const OCCLUSION_MIN_SIZE = 2.5;

/**
 * One sweep over the scene, run by the stage every few seconds and on every
 * tier change (games build meshes after the stage exists, so a one-off pass
 * at creation would miss most of the scene):
 *
 * - Frustum culling: every mesh that is not deliberately always-active gets
 *   the optimistic-inclusion strategy (exact on high/medium, bounding-sphere
 *   only on low/lite — the fastest test, at worst drawing a mesh whose
 *   sphere clips the edge of the screen).
 * - Occlusion culling: only on low/lite, only large static meshes, optimistic
 *   type with a conservative algorithm and retries, so a mesh is drawn while
 *   its query is undecided and can never vanish wrongly for more than a
 *   frame or two. On high/medium queries are off: the scenes are single
 *   rooms and a good GPU loses more to queries than it saves.
 * - Static meshes with a frozen world matrix stop syncing bounding info.
 */
export function optimiseScene(scene: Scene, tier: QualityTier): OptimiseReport {
  const low = isLowDetail(tier);
  let frustumCheap = 0;
  let occlusion = 0;
  let frozenBounds = 0;
  for (const mesh of scene.meshes) {
    if (mesh.alwaysSelectAsActiveMesh) continue;
    mesh.cullingStrategy = low
      ? AbstractMesh.CULLINGSTRATEGY_OPTIMISTIC_INCLUSION_THEN_BSPHERE_ONLY
      : AbstractMesh.CULLINGSTRATEGY_OPTIMISTIC_INCLUSION;
    frustumCheap++;
    const info = mesh.getBoundingInfo?.();
    const size = info ? info.boundingSphere.radiusWorld * 2 : 0;
    const still = mesh.isWorldMatrixFrozen;
    if (low && still && size >= OCCLUSION_MIN_SIZE && !mesh.hasInstances) {
      if (mesh.occlusionType !== AbstractMesh.OCCLUSION_TYPE_OPTIMISTIC) {
        mesh.occlusionType = AbstractMesh.OCCLUSION_TYPE_OPTIMISTIC;
        mesh.occlusionQueryAlgorithmType = AbstractMesh.OCCLUSION_ALGORITHM_TYPE_CONSERVATIVE;
        mesh.occlusionRetryCount = 3;
      }
      occlusion++;
    } else if (mesh.occlusionType !== AbstractMesh.OCCLUSION_TYPE_NONE) {
      mesh.occlusionType = AbstractMesh.OCCLUSION_TYPE_NONE;
    }
    if (still && !mesh.doNotSyncBoundingInfo) {
      mesh.doNotSyncBoundingInfo = true;
      frozenBounds++;
    }
  }
  return { meshes: scene.meshes.length, frustumCheap, occlusion, frozenBounds };
}

/**
 * Light baking's cheap half for static set dressing: freeze the world matrix
 * (no per-frame matrix maths, no bounding-info sync) and mark the mesh
 * unpickable. The baked light itself lives in vertex colours / lightmaps,
 * which each game authors; this makes sure nothing re-lights it per frame.
 */
export function freezeStatic(meshes: Iterable<Mesh>): number {
  let n = 0;
  for (const mesh of meshes) {
    mesh.freezeWorldMatrix();
    mesh.doNotSyncBoundingInfo = true;
    mesh.isPickable = false;
    n++;
  }
  return n;
}
