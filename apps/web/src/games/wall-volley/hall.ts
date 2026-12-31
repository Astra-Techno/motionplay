/**
 * The hall around the court: maple floor, the painted court, padded and felt walls, light strips,
 * roof, stands, banners and the rebound wall. All its light was worked out once by
 * scripts/wall_volley/hall.py and is part of the pictures and the corner colours, so nothing here
 * needs a lamp and a TV shows the same hall as a fast computer.
 */
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture';
import type { Stage } from '@mp/game-kit';
import { readHall, type HallShapes } from './hallShapes';
import { wallZ } from './rally';
import shapesUrl from './art/hall/hall.bin?url';
import wallsUrl from './art/hall/walls.webp';
import wallsSmallUrl from './art/hall/walls-small.webp';
import woodUrl from './art/hall/wood.webp';
import woodSmallUrl from './art/hall/wood-small.webp';
import paintUrl from './art/hall/paint.webp';
import paintSmallUrl from './art/hall/paint-small.webp';
import lightUrl from './art/hall/light.webp';
import shineUrl from './art/hall/shine.webp';

export interface HallLook {
  readonly shapes: HallShapes;
  readonly walls: Texture;
  readonly wood: Texture;
  readonly paint: Texture;
  readonly light: Texture;
  readonly shine: Texture;
}

/** The part of the floor that light.webp and shine.webp show, metres. */
const lit = { x0: -10, x1: 10, z0: -6, z1: 10.6 };
const court = { x0: -4.7, x1: 4.7, z0: -4, z1: 10 };
/** The wood and paint pictures repeat after this many metres. */
const tile = 2.5;

/** Fetches the hall; null (a plain hall) when that fails. */
export async function loadHall(stage: Stage): Promise<HallLook | null> {
  try {
    const { scene } = stage;
    const low = stage.isLowDetail();
    const response = await fetch(shapesUrl);
    if (!response.ok) throw new Error(String(response.status));
    const shapes = readHall(await response.arrayBuffer());
    const picture = (url: string, sharp: number, repeat = false) =>
      new Promise<Texture>((done, fail) => {
        const map: Texture = new Texture(
          url,
          scene,
          false,
          true,
          Texture.TRILINEAR_SAMPLINGMODE,
          () => done(map),
          (message) => fail(new Error(message ?? url)),
        );
        map.anisotropicFilteringLevel = low ? Math.min(4, sharp) : sharp;
        map.wrapU = map.wrapV = repeat ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE;
      });
    const [walls, wood, paint, light, shine] = await Promise.all([
      picture(low ? wallsSmallUrl : wallsUrl, 4),
      picture(low ? woodSmallUrl : woodUrl, 8, true),
      picture(low ? paintSmallUrl : paintUrl, 8, true),
      picture(lightUrl, 1),
      picture(shineUrl, 2),
    ]);
    return { shapes, walls, wood, paint, light, shine };
  } catch (err) {
    console.warn('[wall-volley] hall not loaded, using a plain one:', err);
    return null;
  }
}

/** Flat pieces of floor, each corner knowing its place in both kinds of picture. */
class Sheet {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly near: number[] = [];
  private readonly far: number[] = [];
  private readonly indices: number[] = [];
  constructor(private readonly y: number) {}
  corner(
    x: number,
    z: number,
    c: readonly [number, number, number],
    u = x / tile,
    v = z / tile,
  ): number {
    this.positions.push(x, this.y, z);
    this.colors.push(...c, 1);
    this.near.push(u, v);
    this.far.push((x - lit.x0) / (lit.x1 - lit.x0), (z - lit.z0) / (lit.z1 - lit.z0));
    return this.positions.length / 3 - 1;
  }
  piece(
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    c: readonly [number, number, number] = [1, 1, 1],
  ): this {
    const a = this.corner(x0, z0, c),
      b = this.corner(x1, z0, c),
      d = this.corner(x1, z1, c),
      e = this.corner(x0, z1, c);
    this.indices.push(a, b, d, a, d, e);
    return this;
  }
  /** A painted line; `line.soft` keeps its edges smooth on a TV without smoothing of its own. */
  line(x0: number, x1: number, z0: number, z1: number, c: readonly [number, number, number]): this {
    const upright = z1 - z0 > x1 - x0;
    const w = line.width / 2 / line.share;
    const put = (x: number, z: number, u: number) => this.corner(x, z, c, u, 0.5);
    const [a, b, d, e] = upright
      ? [put(x0 - w, z0, 0), put(x0 + w, z0, 1), put(x0 + w, z1, 1), put(x0 - w, z1, 0)]
      : [put(x0, z0 - w, 0), put(x1, z0 - w, 0), put(x1, z0 + w, 1), put(x0, z0 + w, 1)];
    this.indices.push(a, b, d, a, d, e);
    return this;
  }
  ring(x: number, z: number, inner: number, outer: number, c: readonly [number, number, number]) {
    const n = 48;
    let last: [number, number] | null = null;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const now: [number, number] = [
        this.corner(x + Math.cos(a) * inner, z + Math.sin(a) * inner, c, 0, 0.5),
        this.corner(x + Math.cos(a) * outer, z + Math.sin(a) * outer, c, 1, 0.5),
      ];
      if (last) this.indices.push(last[0], last[1], now[1], last[0], now[1], now[0]);
      last = now;
    }
    return this;
  }
  mesh(name: string, stage: Stage, material: StandardMaterial): Mesh {
    const mesh = new Mesh(name, stage.scene);
    const data = new VertexData();
    data.positions = this.positions;
    data.colors = this.colors;
    data.uvs = this.near;
    data.uvs2 = this.far;
    data.indices = this.indices;
    data.normals = this.positions.map((_, i) => (i % 3 === 1 ? 1 : 0));
    data.applyToMesh(mesh);
    mesh.material = material;
    mesh.hasVertexAlpha = false;
    material.backFaceCulling = false;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    mesh.doNotSyncBoundingInfo = true;
    return mesh;
  }
}

const line = {
  width: 0.09,
  /** So much of the picture across a line is paint; the rest is its soft edge. */
  share: 0.6,
  soft(stage: Stage): Texture {
    const map = new DynamicTexture('wv line', { width: 64, height: 8 }, stage.scene, true);
    map.hasAlpha = true;
    const ctx = map.getContext();
    const g = ctx.createLinearGradient(0, 0, 64, 0);
    for (const [at, alpha] of [
      [0, 0],
      [0.14, 0],
      [0.26, 1],
      [0.74, 1],
      [0.86, 0],
      [1, 0],
    ] as const)
      g.addColorStop(at, `rgba(255,255,255,${alpha})`);
    ctx.fillStyle = g as never;
    ctx.fillRect(0, 0, 64, 8);
    map.update();
    map.wrapU = map.wrapV = Texture.CLAMP_ADDRESSMODE;
    map.anisotropicFilteringLevel = 4;
    return map;
  },
};
const lineWhite = [0.92, 0.93, 0.95] as const;
const lineRed = [0.86, 0.13, 0.1] as const;

export function hall(stage: Stage, look: HallLook | null) {
  const { scene } = stage;
  /** Colour from pictures and corners only, no lamps. */
  const unlit = (name: string, map: Texture | null, hex = '#ffffff') => {
    const m = new StandardMaterial(name, scene);
    m.disableLighting = true;
    m.diffuseColor.setAll(0);
    m.specularColor.setAll(0);
    m.emissiveColor = Color3.FromHexString(hex);
    if (map) m.diffuseTexture = map;
    return m;
  };

  // ---- Floor: colour of the wood or paint x light on it + what the varnish mirrors.
  const floors: StandardMaterial[] = [];
  const floor = (name: string, map: Texture | null, hex: string) => {
    const m = unlit(name, map, look ? '#000000' : hex);
    if (look) {
      m.emissiveTexture = look.light;
      m.lightmapTexture = look.shine;
    }
    floors.push(m);
    return m;
  };
  if (look) look.light.coordinatesIndex = look.shine.coordinatesIndex = 1;
  const { x0, x1, z0, z1 } = court;
  const wood = new Sheet(0)
    .piece(-10, x0, -9, 10.6)
    .piece(x1, 10, -9, 10.6)
    .piece(x0, x1, -9, z0)
    .piece(x0, x1, z1, 10.6)
    .mesh('wv floor', stage, floor('wv floor', look?.wood ?? null, '#c89a62'));
  const paint = new Sheet(0)
    .piece(x0, x1, z0, z1)
    .mesh('wv court', stage, floor('wv court', look?.paint ?? null, '#2f63d8'));
  const linePaint = floor('wv line', line.soft(stage), '#ffffff');
  linePaint.useAlphaFromDiffuseTexture = true;
  linePaint.disableDepthWrite = true;
  const lines = new Sheet(0.004)
    .line(x0, x0, z0, z1, lineWhite)
    .line(x1, x1, z0, z1, lineWhite)
    .line(x0, x1, z0, z0, lineWhite)
    .ring(0, 3.6, 1.62, 1.76, [0.62, 0.72, 0.95])
    .line(x0, x1, 6.6, 6.6, lineRed)
    .line(x0, x1, 9.85, 9.85, lineRed)
    .mesh('wv line', stage, linePaint);
  if (look)
    for (const m of floors) {
      m.emissiveTexture!.level = 1;
      m.lightmapTexture!.level = 1;
    }

  // ---- Everything that stands: one mesh, one picture.
  const meshes: Mesh[] = [];
  let walls: StandardMaterial | null = null;
  let sign: AbstractMesh;
  let strips: { orange: StandardMaterial; cyan: StandardMaterial };
  if (look) {
    const standing = (walls = unlit('wv hall', look.walls));
    const mesh = (name: string, material: StandardMaterial) => {
      const part = look.shapes[name];
      if (!part) throw new Error('The hall has no ' + name);
      const m = new Mesh('wv ' + name, scene);
      const data = new VertexData();
      data.positions = part.positions;
      data.uvs = part.uvs;
      data.colors = part.colors;
      data.indices = part.indices;
      data.applyToMesh(m);
      m.hasVertexAlpha = false;
      m.material = material;
      // Baked light, never moves: frozen, so the stage sweep can also give
      // these large static meshes occlusion culling on low/lite tiers.
      m.freezeWorldMatrix();
      m.doNotSyncBoundingInfo = true;
      meshes.push(m);
      return m;
    };
    mesh('hall', standing);
    sign = mesh('sign', standing);
    strips = { orange: unlit('wv strip orange', null), cyan: unlit('wv strip cyan', null) };
    mesh('orange', strips.orange).name = 'wv neon orange';
    mesh('cyan', strips.cyan).name = 'wv neon cyan';
  } else {
    // A plain hall of flat colours, if the real one cannot be loaded.
    const upright = (
      name: string,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      hex: string,
    ) => {
      const m = new Mesh(name, scene);
      const data = new VertexData();
      const [a, b] = [w / 2, h / 2];
      data.positions = [-a, -b, 0, a, -b, 0, a, b, 0, -a, b, 0];
      data.indices = [0, 1, 2, 0, 2, 3];
      data.applyToMesh(m);
      m.position.set(x, y, z);
      m.material = unlit(name, null, hex);
      m.material.backFaceCulling = false;
      meshes.push(m);
      return m;
    };
    upright('wv back wall', 0, 5, 10.6, 26, 10, '#141a38');
    for (const s of [-1, 1])
      upright('wv side wall', s * 10, 5, 2, 26, 10, '#10152e').rotation.y = Math.PI / 2;
    upright('wv frame', 0, 3.38, wallZ + 0.06, 10.1, 5.9, '#e0a020');
    upright('wv wall', 0, 3.25, wallZ + 0.01, 9.6, 5.4, '#26307e');
    for (let i = 1; i < 6; i++)
      upright('wv seam', -4.8 + i * 1.6, 3.25, wallZ + 0.004, 0.04, 5.4, '#3fd8ff');
    for (let i = 1; i < 4; i++)
      upright('wv seam', 0, 0.55 + i * 1.35, wallZ + 0.004, 9.6, 0.04, '#3fd8ff');
    sign = upright('wv sign', 0, 6.73, wallZ - 0.05, 4.6, 0.86, '#05060c');
    strips = {
      orange: upright('wv neon', -8.4, 4.2, 10.4, 0.12, 7.7, '#ff6a13')
        .material as StandardMaterial,
      cyan: upright('wv neon', 8.4, 4.2, 10.4, 0.12, 7.7, '#3fd8ff').material as StandardMaterial,
    };
  }

  // The plain hall's pieces are placed by now and never move either.
  for (const m of meshes)
    if (!m.isWorldMatrixFrozen) {
      m.freezeWorldMatrix();
      m.doNotSyncBoundingInfo = true;
    }

  // ---- With power to spare the varnish also mirrors what moves: ball, rings and player.
  let mirror: MirrorTexture | null = null;
  let mirrored: AbstractMesh[] = [];

  return {
    sign,
    meshes: [wood, paint, lines, ...meshes],
    /** What moves and shall show in the floor when `mirror(true)`. */
    set moving(list: AbstractMesh[]) {
      mirrored = list;
      if (mirror) mirror.renderList = list;
    },
    /** The hall's light: 1 as built, less for the dance. The floor goes darker than the walls. */
    dim(level: number) {
      walls?.emissiveColor.setAll(0.4 + 0.6 * level);
      for (const m of floors)
        if (look) {
          m.emissiveTexture!.level = level;
          m.lightmapTexture!.level = 0.45 + 0.55 * level;
        }
    },
    /** The light strips, 1 as built. */
    neon(level: number) {
      const v = Math.min(1, 0.82 * level);
      strips.orange.emissiveColor.setAll(v);
      strips.cyan.emissiveColor.setAll(v);
    },
    mirror(on: boolean) {
      if (on === (mirror !== null)) return;
      if (on) {
        mirror = new MirrorTexture('wv mirror', { ratio: 0.5 }, scene, true);
        mirror.mirrorPlane = new Plane(0, -1, 0, 0);
        mirror.clearColor = new Color4(0, 0, 0, 1);
        mirror.level = 0.3;
        mirror.adaptiveBlurKernel = 14;
        mirror.renderList = mirrored;
        // Every other picture is plenty for a soft mirror.
        mirror.refreshRate = 2;
      }
      for (const m of floors) m.reflectionTexture = on ? mirror : null;
      if (!on) {
        mirror?.dispose();
        mirror = null;
      }
    },
  };
}
export type Hall = ReturnType<typeof hall>;
