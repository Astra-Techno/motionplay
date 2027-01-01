/**
 * The place: the yard of a small village school in the morning. Three slates on posts carry the
 * answers, and in front of each lies a kolam to stand on. Everything is drawn from a few merged
 * meshes with painted colours, without shadow maps, so it also runs on a TV.
 *
 * Optimisations (see optimise.ts for the tier table): the far yard, clouds, flowers and soft
 * shadows are vertex-coloured cards with lighting off — the light is baked into the paint, so
 * nothing is re-lit per frame; palms and flowers are flat impostors by construction, and on
 * low tiers the clouds become a true billboard. Static meshes are frozen, the three kolams
 * share one trim-sheet atlas, all six slate legs merge into one mesh, petals are pooled in a
 * single mesh with honest bounds (no always-active exception), and detail counts and painted
 * texture sizes step down by quality tier. The stage's shared sweep adds frustum culling to
 * every mesh and, on low tiers, optimistic occlusion for large frozen ones. Moti is never an
 * impostor: he copies the child, in dance-twin's twin.
 */
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import type { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import {
  Pool,
  applyTrimSheet,
  dequantizeUnit,
  freezeStatic,
  makeBillboard,
  quantizeUnit,
  scatter,
  trimRect,
  type Stage,
} from '@mp/game-kit';
import type { Lane } from './choose';
import { detailForTier, flowerBeds } from './optimise';
import {
  kolamSize,
  paintKolam,
  paintSlate,
  slateSize,
  type SlateFace,
  type SlateLook,
} from './paint';

/** The ground, where Moti stands. */
export const standAt = -3.86;
/** The three places to stand, left to right on the screen. */
export const laneX = [-4.95, 0, 4.95] as const;
const boardZ = 3.2;
/** Seen from the camera, the slates stand right above their kolams. */
const boardX = laneX.map((x) => (x * (12 + boardZ)) / 12);
const boardY = 0.98;
const padZ = 0.25;
const petalColours = ['#ff9f1c', '#ffc93c', '#ff7a1a', '#fff6e5', '#ffb347'];

const hex = (h: string) => Color3.FromHexString(h);
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

export interface BoardNow {
  readonly face: SlateFace;
  readonly look: SlateLook;
  readonly calling: boolean;
}
export interface YardFrame {
  readonly dt: number;
  /** The title and the results: Moti alone in front, the slates further back. */
  readonly front: boolean;
  readonly moti: { readonly x: number; readonly lift: number; readonly size: number };
  readonly lane: Lane | null;
  readonly hold: number;
  readonly boards: readonly BoardNow[];
  /** A new question: the slates turn round once. */
  readonly turning: boolean;
}

interface Point {
  at: readonly [number, number, number];
  colour: Color3;
  alpha?: number;
}
/** Collects flat painted pieces into one mesh. */
class Sheet {
  private readonly points: Point[] = [];
  private readonly indices: number[] = [];
  /** A fan from the first point; good for any shape without dents. */
  piece(points: readonly Point[]): void {
    const first = this.points.length;
    this.points.push(...points);
    for (let i = 1; i + 1 < points.length; i++) this.indices.push(first, first + i, first + i + 1);
  }
  grid(columns: number, rows: number, at: (c: number, r: number) => Point): void {
    const first = this.points.length;
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) this.points.push(at(c, r));
    for (let r = 0; r + 1 < rows; r++)
      for (let c = 0; c + 1 < columns; c++) {
        const i = first + r * columns + c;
        this.indices.push(i, i + 1, i + columns, i + 1, i + columns + 1, i + columns);
      }
  }
  /** A round spot, strongest in the middle, upright or (flat) on the ground. */
  spot(
    at: Point['at'],
    rx: number,
    ry: number,
    colour: Color3,
    alpha: number,
    flat = false,
    rings = 5,
    around = 24,
  ): void {
    this.grid(around + 1, rings + 1, (c, r) => {
      const far = r / rings,
        a = (c / around) * Math.PI * 2;
      const [u, v] = [Math.cos(a) * far * rx, Math.sin(a) * far * ry];
      return {
        at: flat ? [at[0] + u, at[1], at[2] + v] : [at[0] + u, at[1] + v, at[2]],
        colour,
        alpha: alpha * smooth(1 - far),
      };
    });
  }
  build(name: string, scene: Stage['scene']): Mesh {
    const mesh = new Mesh(name, scene);
    const data = new VertexData();
    data.positions = this.points.flatMap((p) => [...p.at]);
    // Baked light, quantized: the painted colours and flat normals are stored
    // at signed 16-bit precision (error under 1/32767, far below a colour
    // step anyone can see). Babylon has no normalized-int16 attribute path,
    // so the upload is still float; the bound is what a future packed
    // upload would rely on, and the textures are what dominate memory here.
    data.colors = dequantizeUnit(
      quantizeUnit(this.points.flatMap((p) => [p.colour.r, p.colour.g, p.colour.b, p.alpha ?? 1])),
    );
    data.normals = dequantizeUnit(quantizeUnit(this.points.flatMap(() => [0, 0, -1])));
    data.indices = this.indices;
    data.applyToMesh(mesh);
    mesh.hasVertexAlpha = this.points.some((p) => p.alpha !== undefined);
    // Static set dressing: no per-frame matrix or bounding-info work. The
    // two meshes that move (clouds on low tiers, Moti's shade) unfreeze
    // themselves where they are made.
    freezeStatic([mesh]);
    return mesh;
  }
}

export function createYard(stage: Stage) {
  const { scene } = stage;
  const low = stage.isLowDetail();
  const detail = detailForTier(stage.getTier());
  stage.usePerspective();
  stage.useGlow(false);
  scene.clearColor.set(0.36, 0.63, 0.74, 1);
  const fill = scene.getLightByName('fill') as HemisphericLight | null;
  if (fill) {
    fill.direction = new Vector3(-0.2, 1, -0.45);
    fill.intensity = 0.72;
    fill.groundColor = new Color3(0.46, 0.36, 0.28);
    fill.specular.setAll(0.15);
  }
  stage.keyLight.direction = new Vector3(-0.5, -0.8, 0.8);
  stage.keyLight.diffuse = new Color3(1, 0.93, 0.78);
  stage.keyLight.intensity = 0.62;

  /** Its own painted colours, whatever the light. */
  const flat = (name: string, mix = false) => {
    const m = new StandardMaterial('bj ' + name, scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.White();
    m.specularColor = Color3.Black();
    m.backFaceCulling = false;
    if (mix) m.disableDepthWrite = true;
    return m;
  };
  const solid = (name: string, colour: string, glow = 0.12, shine = 0.08) => {
    const m = new StandardMaterial('bj ' + name, scene);
    m.diffuseColor = hex(colour);
    m.emissiveColor = m.diffuseColor.scale(glow);
    m.specularColor.setAll(shine);
    return m;
  };
  const painted = flat('painted');

  // ---- Sky, hills, trees and the school: one mesh, painted from far to near.
  {
    const far = new Sheet();
    const [top, mid, low1] = [hex('#3f93b8'), hex('#86c3c6'), hex('#f3d9a4')];
    far.grid(13, 13, (c, r) => {
      const t = r / 12;
      const x = (c / 12 - 0.5) * 150;
      const sun = smooth(1 - Math.hypot((x - 22) / 46, (t - 0.12) / 0.55));
      const sky =
        t < 0.35 ? Color3.Lerp(low1, mid, t / 0.35) : Color3.Lerp(mid, top, (t - 0.35) / 0.65);
      return { at: [x, -4 + t * 46, 62], colour: Color3.Lerp(sky, hex('#ffe3a3'), 0.55 * sun) };
    });
    // More sky above, for a phone held upright.
    far.grid(2, 2, (c, r) => ({ at: [c ? 75 : -75, 42 + r * 80, 62], colour: top }));
    /** A row of hills: a wavy top, darker towards the bottom. */
    const hills = (z: number, base: number, high: number, wave: number, a: string, b: string) => {
      const [crest, foot] = [hex(a), hex(b)];
      const wide = 3 * z + 40;
      far.grid(49, 2, (c, r) => {
        const x = (c / 48 - 0.5) * wide;
        const y =
          base +
          high * (0.55 + 0.3 * Math.sin(x * wave + z) + 0.15 * Math.sin(x * wave * 2.7 + 2 * z));
        return { at: [x, r ? y : standAt - 1, z], colour: r ? crest : foot };
      });
    };
    hills(54, -1, 9, 0.07, '#7fb0a4', '#a8c79c');
    hills(42, -2, 6, 0.1, '#5f9f7c', '#86b67a');
    hills(30, -3.4, 4.2, 0.16, '#4b8f56', '#6fa957');

    // The ground: grass, then the swept earth of the yard.
    const [grass, grassNear] = [hex('#6fa84f'), hex('#8fbb55')];
    far.grid(9, 5, (c, r) => ({
      at: [(c / 8 - 0.5) * 110, standAt - 0.05, 32 - r * 9.6],
      colour: Color3.Lerp(grass, grassNear, r / 4),
    }));
    const [earthFar, earth, earthEdge] = [hex('#dba168'), hex('#cf8a55'), hex('#b9744a')];
    // And more ground in front, for the same phone.
    far.grid(2, 2, (c, r) => ({
      at: [c ? 30 : -30, standAt - 0.05, r ? -11.4 : 0],
      colour: earthEdge,
    }));
    far.grid(33, 9, (c, r) => {
      const a = (c / 32) * Math.PI * 2,
        reach = r / 8;
      const x = Math.cos(a) * reach * 17,
        z = 2.6 + Math.sin(a) * reach * 9.4;
      const colour = Color3.Lerp(earth, earthFar, clamp((z + 2) / 10));
      return { at: [x, standAt - 0.02, z], colour: Color3.Lerp(colour, earthEdge, reach ** 6) };
    });

    // The school: a long veranda under a tiled roof.
    const box = (x0: number, x1: number, y0: number, y1: number, z: number, a: string, b = a) =>
      far.piece([
        { at: [x0, y0, z], colour: hex(b) },
        { at: [x1, y0, z], colour: hex(b) },
        { at: [x1, y1, z], colour: hex(a) },
        { at: [x0, y1, z], colour: hex(a) },
      ]);
    const [left, right, z] = [-15.5, 15.5, 17];
    box(left, right, standAt, 0.7, z, '#f3e2bd', '#e6cda0');
    box(left, right, standAt, standAt + 0.7, z - 0.02, '#b9593b');
    for (let i = 0; i < 6; i++) {
      const x = left + 2.9 + i * 5.1;
      const door = i === 2;
      box(x - 0.95, x + 0.95, door ? standAt : -2.1, -0.35, z - 0.04, '#2f6f73', '#285e63');
      if (!door) box(x - 0.06, x + 0.06, -2.1, -0.35, z - 0.05, '#f3e2bd');
    }
    box(left - 0.6, right + 0.6, standAt, standAt + 0.35, z - 2.6, '#d9b98a', '#c6a273');
    for (let i = 0; i <= 8; i++) {
      const x = left + 0.3 + i * 3.8;
      box(x - 0.2, x + 0.2, standAt, 0.4, z - 2.5, '#fff4dc', '#e8d2a6');
      box(x - 0.27, x + 0.27, standAt, standAt + 0.9, z - 2.52, '#b9593b');
    }
    // Roof with rows of tiles.
    for (let r = 0; r < 5; r++) {
      const [t0, t1] = [r / 5, (r + 1) / 5];
      const at = (t: number) => ({ y: 0.35 + t * 2.1, z: z - 2.9 + t * 3, side: 1.3 - 1.9 * t });
      const [a, b] = [at(t0), at(t1)];
      far.piece([
        { at: [left - a.side, a.y, a.z], colour: hex('#a8482f') },
        { at: [right + a.side, a.y, a.z], colour: hex('#a8482f') },
        { at: [right + b.side, b.y, b.z], colour: hex('#d0663f') },
        { at: [left - b.side, b.y, b.z], colour: hex('#d0663f') },
      ]);
    }

    // Coconut palms.
    const palm = (x: number, z: number, high: number, bend: number) => {
      const steps = 8;
      const spine = (t: number) => [x + bend * t * t, standAt + high * t] as const;
      far.grid(2, steps + 1, (c, r) => {
        const t = r / steps;
        const [px, py] = spine(t);
        const half = 0.34 - 0.18 * t;
        return {
          at: [px + (c ? half : -half), py, z],
          colour: Color3.Lerp(hex(c ? '#8a6442' : '#a97f55'), hex('#6f5137'), t * 0.5),
        };
      });
      const [hx, hy] = spine(1);
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2 + 0.3;
        const [dx, dy] = [Math.cos(a), Math.sin(a) * 0.55 + 0.25];
        const long = 2.9 + 0.4 * (i % 3);
        const colour = Math.sin(a) > 0 ? '#3f8a47' : '#5aa84e';
        far.grid(3, 6, (c, r) => {
          const t = r / 5;
          const width = 0.42 * Math.sin(Math.PI * Math.min(0.96, t + 0.12));
          const px = hx + dx * long * t;
          const py = hy + dy * long * t - 1.9 * t * t;
          return {
            at: [px, py + (c - 1) * width - (c === 1 ? 0 : 0.1), z - 0.03 * i],
            colour: Color3.Lerp(hex(colour), hex(c === 1 ? '#8cc765' : colour), 0.7),
          };
        });
      }
      for (const [ox, oy] of [
        [-0.25, -0.25],
        [0.2, -0.32],
      ] as const)
        far.piece(
          Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2;
            return {
              at: [hx + ox + 0.27 * Math.cos(a), hy + oy + 0.27 * Math.sin(a), z - 0.4] as const,
              colour: hex('#c98f3f'),
            };
          }),
        );
    };
    palm(-23, 20, 11, 2.2);
    palm(-18.6, 15, 9.4, -1.6);
    palm(22.5, 19, 11.4, -2.4);
    palm(17.8, 14, 8.8, 1.3);

    // Paper flags across the yard.
    const rope = (t: number) => [(t - 0.5) * 34, 7.4 - 2.6 * (1 - (2 * t - 1) ** 2)] as const;
    const flags = ['#e8563f', '#ffc93c', '#2fa7a0', '#f58ab0', '#5b8def'];
    for (let i = 0; i < 26; i++) {
      const [a, b] = [rope(i / 26), rope((i + 0.82) / 26)];
      const colour = hex(flags[i % flags.length]!);
      far.piece([
        { at: [a[0], a[1], 9.5], colour },
        { at: [b[0], b[1], 9.5], colour },
        { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 1.15, 9.5], colour: colour.scale(0.84) },
      ]);
    }
    far.build('bj far', scene).material = painted;

    // Clouds are painted around their own origin, so the mesh can billboard.
    const clouds = new Sheet();
    const cloud = (x: number, y: number, w: number) => {
      for (const [ox, oy, r] of [
        [0, 0, 1],
        [-0.85, -0.12, 0.7],
        [0.9, -0.1, 0.75],
        [0.3, 0.25, 0.75],
        [-0.35, 0.2, 0.65],
      ] as const)
        clouds.spot(
          [x + ox * w, y + oy * w, 0],
          r * w,
          r * w * 0.55,
          hex('#fffaf0'),
          0.8,
          false,
          detail.cloudRings,
          detail.cloudAround,
        );
    };
    cloud(-30, 0, 6);
    cloud(8, 4, 5);
    cloud(34, -2, 5.5);
    const sky = clouds.build('bj clouds', scene);
    sky.material = flat('clouds', true);
    sky.alphaIndex = 0;
    sky.position.set(0, 25, 60);
    sky.computeWorldMatrix(true);
    if (low) {
      // A billboard impostor on weak tiers: one flat card that always faces
      // the child, however the phone is held. It moves, so it unfreezes.
      sky.unfreezeWorldMatrix();
      sky.doNotSyncBoundingInfo = false;
      makeBillboard(sky);
    } else sky.freezeWorldMatrix();

    // Marigolds on the grass: seeded procedural placement (the same beds
    // every visit, no placement data), painted as camera-facing cards in
    // one merged, frozen mesh. Fewer of them on weaker tiers.
    const beds = new Sheet();
    for (const bed of flowerBeds(scatter(20270108, 140, 34, 14), detail.flowers)) {
      const [x, z, s] = [bed.x, bed.z, 0.16 * bed.scale];
      const top = standAt + 0.55 * bed.scale;
      beds.piece([
        { at: [x - 0.03, standAt, z], colour: hex('#4b8f3f') },
        { at: [x + 0.03, standAt, z], colour: hex('#4b8f3f') },
        { at: [x + 0.02, top, z], colour: hex('#5aa84e') },
        { at: [x - 0.02, top, z], colour: hex('#5aa84e') },
      ]);
      const colour = hex(petalColours[bed.colour]!);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + bed.x;
        const [px, py] = [x + Math.cos(a) * s, top + Math.sin(a) * s * 0.8];
        beds.piece([
          { at: [x, top, z], colour },
          { at: [px - s * 0.55, py, z], colour },
          { at: [px, py + s * 0.55, z], colour: colour.scale(1.08) },
          { at: [px + s * 0.55, py, z], colour },
        ]);
      }
      beds.piece([
        { at: [x - s * 0.4, top, z - 0.01], colour: hex('#8a5a1f') },
        { at: [x + s * 0.4, top, z - 0.01], colour: hex('#8a5a1f') },
        { at: [x, top + s * 0.45, z - 0.01], colour: hex('#a8742a') },
        { at: [x, top - s * 0.45, z - 0.01], colour: hex('#a8742a') },
      ]);
    }
    beds.build('bj flowers', scene).material = painted;
  }

  // ---- The kolams, and the ring round each that fills while the hand is up.
  // The three kolams are painted once and never repainted, so they share one
  // trim-sheet atlas and one material: one texture upload, one bind. (The
  // slates keep a texture each: they repaint per question, and an atlas
  // would re-upload all three faces for every one that changes.)
  const segments = detail.ringSegments;
  const kolamAtlas = new DynamicTexture(
    'bj kolams',
    { width: detail.kolamPx * 3, height: detail.kolamPx },
    scene,
    true,
  );
  kolamAtlas.hasAlpha = true;
  const kolamCtx = kolamAtlas.getContext() as unknown as CanvasRenderingContext2D;
  ['#c2452f', '#1f8a86', '#c9821a'].forEach((colour, i) => {
    const k = detail.kolamPx / kolamSize;
    kolamCtx.setTransform(k, 0, 0, k, i * detail.kolamPx, 0);
    paintKolam(kolamCtx, colour);
  });
  kolamCtx.setTransform(1, 0, 0, 1, 0, 0);
  kolamAtlas.update();
  const kolamMaterial = flat('kolams', true);
  kolamMaterial.diffuseTexture = kolamAtlas;
  kolamMaterial.useAlphaFromDiffuseTexture = true;
  const pads = laneX.map((x, i) => {
    const mesh = CreatePlane('bj pad ' + i, { size: 3.5 }, scene);
    applyTrimSheet(mesh, trimRect(i, 0, 3, 1));
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, standAt + 0.01, padZ);
    mesh.isPickable = false;
    mesh.material = kolamMaterial;
    mesh.alphaIndex = 1;

    const ring = new Mesh('bj ring ' + i, scene);
    const data = new VertexData();
    const positions: number[] = [],
      indices: number[] = [];
    for (let s = 0; s < segments; s++) {
      // From the back round to both sides, so it fills towards the child.
      const [a, b] = [s, s + 0.9].map((k) => Math.PI / 2 + (k / segments) * Math.PI * 2) as [
        number,
        number,
      ];
      const first = positions.length / 3;
      for (const [angle, r] of [
        [a, 1.8],
        [b, 1.8],
        [b, 2.1],
        [a, 2.1],
      ] as const)
        positions.push(Math.cos(angle) * r, 0, Math.sin(angle) * r);
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
    data.positions = positions;
    data.indices = indices;
    data.normals = positions.map((_, k) => (k % 3 === 1 ? 1 : 0));
    data.colors = new Float32Array(segments * 16).fill(1);
    data.applyToMesh(ring, true);
    ring.position.set(x, standAt + 0.02, padZ);
    ring.isPickable = false;
    ring.hasVertexAlpha = true;
    ring.alphaIndex = 2;
    ring.material = flat('ring ' + i, true);
    return { mesh, ring, colours: new Float32Array(segments * 16), shown: '', size: 1 };
  });

  // ---- The slates: a wooden frame on two legs, and a painted face.
  // On low tiers the legs use baked shading (one flat colour, no light
  // maths); the frames stay lit on every tier, since their glow animates.
  const wood = low
    ? (() => {
        const m = flat('wood baked');
        m.emissiveColor = hex('#9a6136');
        return m;
      })()
    : solid('wood', '#a8683a', 0.16);
  const legParts: Mesh[] = [];
  const boards = boardX.map((x, i) => {
    const root = new TransformNode('bj board ' + i, scene);
    root.position.set(x, boardY, boardZ);
    const [w, h, rim] = [4.75, 3.36, 0.24];
    const parts: Mesh[] = [];
    const bar = (width: number, height: number, px: number, py: number, pz = 0, depth = 0.34) => {
      const mesh = CreateBox('bar', { width, height, depth }, scene);
      mesh.position.set(px, py, pz);
      parts.push(mesh);
    };
    bar(w + rim, rim, 0, h / 2);
    bar(w + rim, rim, 0, -h / 2);
    bar(rim, h, -w / 2, 0);
    bar(rim, h, w / 2, 0);
    bar(w, h, 0, 0, 0.12, 0.06);
    for (const [px, py] of [
      [-w / 2, h / 2],
      [w / 2, h / 2],
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
    ] as const) {
      const knob = CreateCylinder(
        'knob',
        { diameter: 0.46, height: 0.42, tessellation: detail.knobSides },
        scene,
      );
      knob.rotation.x = Math.PI / 2;
      knob.position.set(px, py, 0);
      parts.push(knob);
    }
    const frame = Mesh.MergeMeshes(parts, true)!;
    frame.name = 'bj frame ' + i;
    frame.isPickable = false;
    const material = solid('frame ' + i, '#b97440', 0.16, 0.15);
    frame.material = material;
    frame.parent = root;

    const texture = new DynamicTexture(
      'bj slate ' + i,
      {
        width: Math.round(slateSize.width * detail.slateScale),
        height: Math.round(slateSize.height * detail.slateScale),
      },
      scene,
      true,
    );
    texture.anisotropicFilteringLevel = low ? 2 : 4;
    const chalk = flat('slate ' + i);
    chalk.diffuseTexture = texture;
    const face = CreatePlane('bj face ' + i, { width: w - 0.1, height: h - 0.1 }, scene);
    face.position.z = 0.06;
    face.material = chalk;
    face.isPickable = false;
    face.parent = root;

    // The legs stay on the ground while the slate moves; all six merge
    // into one frozen mesh below (batching: three draws become one).
    const bottom = standAt - boardY;
    for (const px of [-1.5, 1.5]) {
      const leg = CreateBox('leg', { width: 0.24, height: -bottom, depth: 0.24 }, scene);
      leg.position.set(x + px, boardY + bottom / 2, boardZ + 0.32);
      legParts.push(leg);
    }
    return {
      root,
      material,
      texture,
      painted: '',
      now: null as BoardNow | null,
      turn: 0,
      grow: 1,
      glow: 0,
    };
  });
  const legs = Mesh.MergeMeshes(legParts, true)!;
  legs.name = 'bj legs';
  legs.material = wood;
  legs.computeWorldMatrix(true);
  freezeStatic([legs]);
  const [calm, gold, leaf] = [hex('#b97440'), hex('#e8a51f'), hex('#4fb556')];

  // ---- Soft shadows under Moti and the slates.
  const shades = new Sheet();
  boardX.forEach((x) =>
    shades.spot([x - 0.5, standAt + 0.005, boardZ + 0.6], 3, 0.9, hex('#6b3a1e'), 0.45, true),
  );
  const under = shades.build('bj board shade', scene);
  under.material = flat('shade', true);
  under.alphaIndex = 1;
  const spot = new Sheet();
  spot.spot([0, 0, 0], 1, 0.5, hex('#3a1c10'), 0.6, true);
  const shade = spot.build('bj shade', scene);
  shade.unfreezeWorldMatrix();
  // It follows Moti, so its bounds must keep syncing for frustum culling.
  shade.doNotSyncBoundingInfo = false;
  shade.material = under.material;
  shade.alphaIndex = 3;

  // ---- Marigold and jasmine petals: one mesh, its small camera-facing
  // cards turned by hand. The bits are pooled (created lazily up to the
  // tier's count, then reused for every burst), and the mesh carries fixed
  // bounds over the whole yard instead of alwaysSelectAsActiveMesh: the
  // shared sweep can frustum-cull it honestly, and it can never vanish
  // because its live vertices moved away from a stale bounding box.
  const count = detail.petals;
  interface Bit {
    at: Vector3;
    speed: Vector3;
    spin: number;
    angle: number;
    age: number;
  }
  const bitPool = new Pool<Bit>(
    () => ({ at: new Vector3(0, -50, 0), speed: new Vector3(), spin: 0, angle: 0, age: 99 }),
    (b) => {
      b.age = 99;
    },
    count,
  );
  const bits: (Bit | null)[] = Array.from({ length: count }, () => null);
  const places = new Float32Array(count * 12);
  const petals = new Mesh('bj petals', scene);
  {
    const data = new VertexData();
    data.positions = places;
    data.normals = dequantizeUnit(
      quantizeUnit(Array.from({ length: count * 4 }, () => [0, 0, -1]).flat()),
    );
    data.colors = dequantizeUnit(
      quantizeUnit(
        Array.from({ length: count }, (_, i) => {
          const c = hex(petalColours[i % petalColours.length]!);
          return [1, 0.86, 1, 0.94].flatMap((k) => [c.r * k, c.g * k, c.b * k, 1]);
        }).flat(),
      ),
    );
    data.indices = Array.from({ length: count }, (_, i) =>
      [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k),
    ).flat();
    data.applyToMesh(petals, true);
    petals.material = painted;
    petals.isPickable = false;
    petals.setBoundingInfo(
      new BoundingInfo(new Vector3(-10, standAt, -2.5), new Vector3(10, 7, 1)),
    );
    petals.doNotSyncBoundingInfo = true;
    petals.setEnabled(false);
  }
  let seed = 11;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function movePetals(dt: number): void {
    let any = false;
    bits.forEach((b, i) => {
      if (!b) return;
      any = true;
      b.age += dt;
      b.speed.y = Math.max(-2.2, b.speed.y - 6.5 * dt);
      b.speed.x *= Math.exp(-1.2 * dt);
      b.at.addInPlaceFromFloats(
        (b.speed.x + 0.6 * Math.sin(b.age * 3 + i)) * dt,
        b.speed.y * dt,
        b.speed.z * dt,
      );
      b.angle += b.spin * dt;
      const dead = b.age >= 6 || b.at.y < standAt;
      const size = dead ? 0 : 0.13;
      const flip = 0.35 + 0.65 * Math.abs(Math.cos(b.angle * 1.3));
      const [c, s] = [Math.cos(b.angle) * size, Math.sin(b.angle) * size];
      (
        [
          [-1.3, 0],
          [0, -0.8],
          [1.3, 0],
          [0, 0.8],
        ] as const
      ).forEach(([u, v], k) => {
        const o = i * 12 + k * 3;
        places[o] = b.at.x + u * c - v * s * flip;
        places[o + 1] = b.at.y + u * s + v * c * flip;
        places[o + 2] = b.at.z;
      });
      if (dead) {
        bits[i] = null;
        bitPool.release(b);
      }
    });
    petals.setEnabled(any);
    if (any) petals.updateVerticesData(VertexBuffer.PositionKind, places);
  }

  let time = 0;
  let wasTurning = false;
  const tint = new Color3();
  function paintBoard(i: number, now: BoardNow): void {
    const board = boards[i]!;
    const ctx = board.texture.getContext() as unknown as CanvasRenderingContext2D | null;
    // The font can arrive after the game was left, when the board's picture is gone.
    if (!ctx) return;
    const key = JSON.stringify([now.face, now.look]);
    if (board.painted === key) return;
    board.painted = key;
    // The painting is authored at 512 x 360; weaker tiers paint it smaller.
    ctx.setTransform(detail.slateScale, 0, 0, detail.slateScale, 0, 0);
    paintSlate(ctx, now.face, now.look);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    board.texture.update();
  }

  return {
    /** Petals from above the slate at `x`, or from everywhere. */
    petals(x: number, big = false) {
      const amount = big ? count : Math.round(count * 0.55);
      let spawned = 0;
      for (let slot = 0; slot < count && spawned < amount; slot++) {
        if (bits[slot]) continue;
        const b = bitPool.acquire();
        bits[slot] = b;
        spawned++;
        const wide = big ? 15 : 4.2;
        b.at.set((big ? 0 : x) + (chance() - 0.5) * wide, 1.4 + 3.4 * chance(), -0.4 - chance());
        b.speed.set((chance() - 0.5) * 3, 1.5 + 2.5 * chance(), 0);
        b.spin = 2 + 4 * chance();
        b.angle = 0;
        b.age = 0;
      }
    },
    /** The letters have loaded: write the slates again. */
    repaint() {
      for (const [i, b] of boards.entries()) {
        b.painted = '';
        if (b.now) paintBoard(i, b.now);
      }
    },
    update(f: YardFrame) {
      time += f.dt;
      const lively = stage.reducedMotion ? 0.35 : 1;
      if (f.turning && !wasTurning) boards.forEach((b, i) => (b.turn = 1 + 0.18 * i));
      wasTurning = f.turning;
      f.boards.forEach((now, i) => {
        const b = boards[i]!;
        b.now = now;
        // Turning, it is painted while its back is seen.
        b.turn = Math.max(0, b.turn - f.dt * 1.9);
        const turn = Math.min(1, b.turn);
        if (turn < 0.5 || !b.painted) paintBoard(i, now);
        const call = now.calling ? 0.5 + 0.5 * Math.sin(time * 4.2) : 0;
        const goal = now.look === 'chosen' ? 1.07 : now.look === 'right' ? 1.1 : 1;
        b.grow += (goal + 0.05 * call * lively - b.grow) * (1 - Math.exp(-f.dt * 10));
        const glow = now.look === 'chosen' || now.look === 'right' ? 1 : 0.85 * call;
        b.glow += (glow - b.glow) * (1 - Math.exp(-f.dt * 9));
        Color3.LerpToRef(calm, now.look === 'right' ? leaf : gold, b.glow, tint);
        b.material.diffuseColor.copyFrom(tint);
        tint.scaleToRef(0.16 + 0.12 * b.glow, b.material.emissiveColor);
        b.root.scaling.setAll(b.grow);
        const nod = now.look === 'right' ? 0.05 * lively * Math.sin(time * 9) : 0;
        b.root.rotation.set(0, turn > 0 ? smooth(1 - turn) * Math.PI * 2 : 0, nod);
      });
      pads.forEach((p, i) => {
        const here = f.lane !== null && f.lane + 1 === i;
        const call = f.boards[i]!.calling && !f.front;
        const goal = here ? 1.1 : call ? 1.04 + 0.06 * Math.sin(time * 4.2) * lively : 0.94;
        p.size += (goal - p.size) * (1 - Math.exp(-f.dt * 9));
        p.mesh.scaling.setAll(p.size);
        p.ring.scaling.setAll(p.size);
        p.ring.setEnabled(!f.front && (here || call));
        const lit = here ? Math.round(f.hold * segments) : 0;
        const key = `${here}${lit}`;
        if (p.shown === key) return;
        p.shown = key;
        for (let s = 0; s < segments; s++) {
          const on = s < lit / 2 || s >= segments - lit / 2;
          const [r, g, b, a] = on ? [0.45, 0.95, 0.42, 1] : [1, 0.95, 0.78, here ? 0.85 : 0.6];
          for (let k = 0; k < 4; k++) p.colours.set([r!, g!, b!, a!], (s * 4 + k) * 4);
        }
        p.ring.updateVerticesData(VertexBuffer.ColorKind, p.colours);
      });
      const up = 1 + Math.max(0, f.moti.lift) * 0.5;
      shade.position.set(f.moti.x, standAt + 0.03, 0.12);
      shade.scaling.setAll(((f.moti.size / 2.36) * 1.05) / up);
      movePetals(f.dt);
    },
  };
}
