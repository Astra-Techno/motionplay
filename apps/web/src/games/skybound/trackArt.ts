import { addDistanceLOD, freezeStatic, lodTierScale, type Stage } from '@mp/game-kit';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/instancedMesh';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { Constants } from '@babylonjs/core/Engines/constants';
import { puff } from './air';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { boardwalk, lamps } from './boardwalk';
import { props } from './props';
import { laneWidth } from './run';

type Point = [number, number, number];
const tau = Math.PI * 2;
const sides = [-1, 1];
const sin = Math.sin,
  cos = Math.cos;

// Hard edges and vertex ambient occlusion are authored per face.
// Each batch becomes one mesh shared by all instances of that object.
class Batch {
  private readonly p: number[] = [];
  private readonly uv: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  face(points: Point[], color: number, light = 1, reverse = false) {
    const first = this.p.length / 3;
    for (const [x, y, z] of points) {
      this.p.push(x, y, z);
      this.uv.push((x + 0.53 * y) / 3, (z + 0.76 * y) / 3);
      this.colors.push(
        (((color >> 16) & 255) * light) / 255,
        (((color >> 8) & 255) * light) / 255,
        ((color & 255) * light) / 255,
        1,
      );
    }
    for (let i = 1; i < points.length - 1; i++) {
      if (reverse) this.indices.push(first, first + i + 1, first + i);
      else this.indices.push(first, first + i, first + i + 1);
    }
  }

  // A cut-corner ashlar with a light-catching chamfer at the top.
  block(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    color: number,
    bevel = 0,
  ) {
    const b = Math.min(bevel, width * 0.23, depth * 0.23, height * 0.42);
    const profile = (inset: number, h: number): Point[] => {
      const w = width / 2 - inset,
        d = depth / 2 - inset,
        c = b * 0.85;
      const ring =
        b > 0
          ? [
              [-w + c, -d],
              [w - c, -d],
              [w, -d + c],
              [w, d - c],
              [w - c, d],
              [-w + c, d],
              [-w, d - c],
              [-w, -d + c],
            ]
          : [
              [-w, -d],
              [w, -d],
              [w, d],
              [-w, d],
            ];
      return ring.map(([X, Z]) => [x + X!, h, z + Z!]);
    };
    const base = profile(0, y - height / 2),
      shoulder = profile(0, y + height / 2 - b),
      top = b ? profile(b, y + height / 2) : shoulder;
    for (let i = 0; i < base.length; i++) {
      const j = (i + 1) % base.length;
      this.face([base[i]!, base[j]!, shoulder[j]!, shoulder[i]!], color, 0.93);
      if (b) this.face([shoulder[i]!, shoulder[j]!, top[j]!, top[i]!], color, 1.09);
    }
    this.face(top, color);
    this.face(base, color, 0.66, true);
  }

  // A raised seal, optionally embossed on both faces for the spinning tokens.
  seal(x: number, y: number, z: number, r: number, depth: number, color: number, count = 12) {
    const circle = (Z: number): Point[] =>
      Array.from({ length: count }, (_, i) => [
        x + cos((tau * i) / count) * r,
        y + sin((tau * i) / count) * r,
        Z,
      ]);
    const front = circle(z - depth / 2),
      back = circle(z + depth / 2);
    this.face(front, color);
    this.face(back, color, 1, true);
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      this.face([front[i]!, back[i]!, back[j]!, front[j]!], color, 0.8);
    }
  }

  diamond(x: number, y: number, z: number, w: number, h: number, c: number) {
    this.face(
      [
        [x - w, y, z],
        [x, y - h, z],
        [x + w, y, z],
        [x, y + h, z],
      ],
      c,
    );
  }

  build(stage: Stage, name: string, material: StandardMaterial) {
    const mesh = new Mesh(name, stage.scene);
    const v = new VertexData();
    v.positions = this.p;
    v.indices = this.indices;
    v.colors = this.colors;
    v.uvs = this.uv;
    const normals: number[] = [];
    VertexData.ComputeNormals(this.p, this.indices, normals);
    v.normals = normals;
    v.applyToMesh(mesh);
    mesh.material = material;
    mesh.isVisible = false;
    mesh.receiveShadows = !material.disableLighting;
    return mesh;
  }
}

// Double chevrons share the same visual vocabulary, with direction as well as colour.
function arrows(a: Batch, x: number, y: number, z: number, up: boolean, r: number) {
  const dy = up ? 1 : -1;
  for (const s of sides) {
    for (const row of [-0.2, 0.16]) {
      const corner = y + (row + 0.15) * dy * r;
      const end = corner - 0.27 * dy * r;
      const X = x + s * 0.45 * r;
      a.face(
        [
          [x, corner, z],
          [X, end, z],
          [X, end + 0.2 * r * dy, z],
          [x, corner + 0.2 * r * dy, z],
        ],
        up ? 0xffed7a : 0xaaffff,
        1.35,
        s * dy < 0,
      );
    }
  }
}

const crownY = 3.6;

/** A soft halo round every lamp and its warm patch on the boards. Added to the picture, no lamps
 * for the renderer to count. */
function lampLight(stage: Stage) {
  const light = new StandardMaterial('lamp halo', stage.scene);
  light.disableLighting = true;
  light.emissiveColor.set(1, 0.62, 0.26);
  light.opacityTexture = puff(stage, true);
  light.alphaMode = Constants.ALPHA_ADD;
  light.disableDepthWrite = true;
  light.backFaceCulling = false;
  light.alpha = 0.2;
  const p: number[] = [],
    uv: number[] = [],
    c: number[] = [],
    tris: number[] = [];
  const quad = (corners: Point[], strength: number) => {
    const k = p.length / 3;
    for (const q of corners) p.push(...q);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let i = 0; i < 4; i++) c.push(1, 1, 1, strength);
    tris.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  for (const { x, y, z } of lamps) {
    const r = 0.85;
    quad(
      [
        [x - r, y - r, z - 0.14],
        [x + r, y - r, z - 0.14],
        [x + r, y + r, z - 0.14],
        [x - r, y + r, z - 0.14],
      ],
      1,
    );
    const m = x - Math.sign(x) * 0.95;
    quad(
      [
        [m - 1.5, 0.03, z - 1.9],
        [m + 1.5, 0.03, z - 1.9],
        [m + 1.5, 0.03, z + 1.9],
        [m - 1.5, 0.03, z + 1.9],
      ],
      0.62,
    );
  }
  const halo = new Mesh('lamp halo', stage.scene);
  const data = new VertexData();
  data.positions = p;
  data.uvs = uv;
  data.colors = c;
  data.indices = tris;
  data.applyToMesh(halo);
  halo.hasVertexAlpha = true;
  halo.material = light;
  halo.isVisible = false;
  return { halo, light };
}

/** Immutable geometry per prop. Factories allocate transforms and GPU instances for the course pool. */
export async function trackArt(stage: Stage) {
  const block = await props(stage);
  const light = new StandardMaterial('sunfire', stage.scene);
  light.disableLighting = true;
  light.emissiveColor.setAll(1.28);
  // What glows on the blocks: the guardian's eyes and gem, and the arrows that say what to do.
  const eyes = new Batch(),
    jump = new Batch(),
    duck = new Batch();
  for (const s of sides) {
    eyes.seal(0.41 * s, 1.99, -0.685, 0.118, 0.07, 0xff491a, 16);
    eyes.seal(0.41 * s, 1.99, -0.722, 0.056, 0.02, 0xffeb81, 12);
  }
  eyes.diamond(0, 2.775, -0.803, 0.115, 0.115, 0xff8f21);
  for (const x of [-2.25, 0, 2.25]) {
    arrows(jump, x, 0.443, -0.422, true, 0.86);
    arrows(duck, x, 2.43 - crownY, -0.532, false, 1.16);
  }

  /** Every copy of a solid prop, for shadows and mirrors: they have to be told of each. */
  const copies: InstancedMesh[] = [];
  const shades: InstancedMesh[] = [];
  const put = (group: TransformNode, mesh: Mesh, solid = true) => {
    const copy = mesh.createInstance(mesh.name);
    copy.parent = group;
    if (solid) copies.push(copy);
    return copy;
  };
  const lay = (group: TransformNode, name: string) => {
    const sheet = put(group, block.part('shade ' + name), false);
    shades.push(sheet);
    return sheet;
  };
  const watch = eyes.build(stage, 'guardian eyes', light),
    up = jump.build(stage, 'jump arrows', light),
    down = duck.build(stage, 'duck arrows', light);
  const road = boardwalk(stage);
  const glass = new Batch();
  for (const { x, y, z } of lamps) glass.block(x, y, z, 0.13, 0.25, 0.13, 0xffc56b, 0.02);
  const glow = new StandardMaterial('lamplight', stage.scene);
  glow.disableLighting = true;
  glow.emissiveColor.setAll(1);
  const flame = glass.build(stage, 'lamp glass', glow);
  const { halo, light: shine } = lampLight(stage);
  // Lamp glass and its halo impostor LOD out in the fog, sooner on weaker
  // tiers (past the tile window on high). The guardian's eyes and the
  // jump/duck arrows stay: they are cues, not decoration.
  const lampReach = 100 * lodTierScale(stage.getTier());
  addDistanceLOD(flame, null, lampReach);
  addDistanceLOD(halo, null, lampReach);
  // Static sources (instances carry the motion): freeze their matrices.
  freezeStatic([watch, up, down, flame, halo, road.near, road.far]);
  const halos: InstancedMesh[] = [];
  const stretch = (floor: Mesh) => () => {
    const group = new TransformNode('road', stage.scene);
    const boards = floor.createInstance('road');
    boards.parent = group;
    copies.push(boards);
    flame.createInstance('lamp glass').parent = group;
    const round = halo.createInstance('lamp halo');
    round.parent = group;
    halos.push(round);
    return group;
  };
  return {
    road,
    copies,
    /** The lamps come up as the day goes: 0 by day, 1 at night. */
    lamps(dusk: number) {
      glow.emissiveColor.set(1, 0.78 + 0.14 * dusk, 0.5 + 0.16 * dusk);
      shine.alpha = 0.16 + 0.8 * dusk;
      // No halo worth drawing in full sun.
      for (const h of halos) h.isVisible = dusk > 0.02 || !stage.isLowDetail();
    },
    tile: stretch(road.near),
    distantTile: stretch(road.far),
    /** The colour of the day, how strong the sun's shadows are (0 with live ones), and night. */
    setLight: block.setLight,
    /** The guardian and its shade for each lane, since no shade falls beside the bridge. */
    barrier() {
      const group = new TransformNode('guardian', stage.scene);
      put(group, block.part('guardian'));
      put(group, watch, false);
      const lanes = [-1, 0, 1].map((lane) => lay(group, 'guardian ' + lane));
      group.metadata = {
        lane(x: number) {
          const at = Math.round(x / laneWidth) + 1;
          lanes.forEach((sheet, i) => sheet.setEnabled(i === at));
        },
      };
      return group;
    },
    hurdle() {
      const group = new TransformNode('log', stage.scene);
      put(group, block.part('log'));
      put(group, up, false);
      lay(group, 'log 0');
      return group;
    },
    overhang() {
      const group = new TransformNode('gate', stage.scene);
      for (const s of sides) {
        const post = put(group, block.part('post'));
        post.position.x = 3.476 * s;
        post.scaling.x = s;
      }
      lay(group, 'gate 0');
      const header = new TransformNode('lintel', stage.scene);
      put(header, block.part('beam'));
      put(header, down, false);
      header.position.y = crownY;
      header.parent = group;
      return group;
    },
    coin: () =>
      put(new TransformNode('coin', stage.scene), block.coin, false).parent as TransformNode,
  };
}
