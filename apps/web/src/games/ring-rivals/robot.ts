/**
 * A robot in the ring: rigid parts that go where `pose.ts` puts them, with paint, lamps and gloves
 * that glow before they come.
 */
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Constants } from '@babylonjs/core/Engines/constants';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Stage } from '@mp/game-kit';
import type { Model, Part } from './model';
import {
  PLACES,
  POSES,
  between,
  mirrored,
  places,
  type Place,
  type Pose,
  type PoseName,
  type V3,
} from './pose';
import type { Side } from './fight';

export function partMesh(stage: Stage, name: string, part: Part): Mesh {
  const mesh = new Mesh(name, stage.scene);
  const v = new VertexData();
  v.positions = part.positions;
  v.normals = part.normals;
  v.uvs = part.uvs;
  v.indices = part.indices;
  v.applyToMesh(mesh);
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  return mesh;
}
/** Paint with the hall in it: its own picture, and a little of what polished paint mirrors. */
export function paint(stage: Stage, name: string, look: Texture, shine: Texture, gloss: number) {
  const m = new StandardMaterial(name, stage.scene);
  m.diffuseTexture = look;
  m.reflectionTexture = shine;
  shine.level = gloss;
  m.emissiveColor.set(0.05, 0.055, 0.075);
  m.specularColor.setAll(0.35);
  m.specularPower = 60;
  return m;
}
export function picture(stage: Stage, url: string) {
  const t = new Texture(url, stage.scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
  t.anisotropicFilteringLevel = stage.isLowDetail() ? 1 : 4;
  t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
  return t;
}
export function shineFrom(stage: Stage, url: string) {
  const t = new Texture(url, stage.scene, false, true);
  t.coordinatesMode = Constants.TEXTURE_SPHERICAL_MODE;
  return t;
}

const hot = Color3.FromHexString('#ff8a1e');
const smooth = (k: number) => k * k * (3 - 2 * k);

export interface Stand {
  /** Where its feet are, and which way it turns (degrees, + its left side back). */
  x: number;
  z: number;
  turn: number;
}

export function robot(stage: Stage, model: Model, look: string, shineUrl: string) {
  const { scene } = stage;
  const shine = shineFrom(stage, shineUrl);
  const body = paint(stage, 'rr robot', picture(stage, look), shine, 0.38);
  const lamps = new StandardMaterial('rr robot lamps', scene);
  lamps.disableLighting = true;
  lamps.diffuseColor.setAll(0);
  lamps.specularColor.setAll(0);
  const lampColour = Color3.FromHexString(model.glow);
  // Each glove can glow, and so can the boots before a sweep.
  const gloves = {
    L: body.clone('rr glove L') as StandardMaterial,
    R: body.clone('rr glove R') as StandardMaterial,
  };
  const boots = {
    L: body.clone('rr boot L') as StandardMaterial,
    R: body.clone('rr boot R') as StandardMaterial,
  };
  const meshes: Mesh[] = [];
  /** What moves: a mesh or its twin on the other side. */
  const moved: { mesh: AbstractMesh; at: number }[] = [];
  for (const part of model.parts) {
    const own = /^glove|^boot/.test(part.name);
    const names = PLACES.filter((p) => p === part.name || p.slice(0, -1) === part.name);
    let first: Mesh | null = null;
    for (const name of names) {
      const at = PLACES.indexOf(name);
      if (first && !own) {
        const twin = first.createInstance('rr ' + name);
        twin.isPickable = false;
        twin.alwaysSelectAsActiveMesh = true;
        moved.push({ mesh: twin, at });
        continue;
      }
      const mesh = partMesh(stage, 'rr ' + name, part);
      const side = name.endsWith('L') ? 'L' : 'R';
      mesh.material = part.lit
        ? lamps
        : name.startsWith('glove')
          ? gloves[side]
          : name.startsWith('boot')
            ? boots[side]
            : body;
      first ??= mesh;
      meshes.push(mesh);
      moved.push({ mesh, at });
    }
  }
  const matrices = PLACES.map(() => new Matrix());

  let from: Pose = POSES.guard,
    to: Pose = POSES.guard,
    now: Pose = POSES.guard;
  let age = 1,
    takes = 1;
  let clock = 0,
    idle = 1,
    dizzy = 0;
  /** 1 on, 0 off. */
  let power = 1,
    powerTo = 1;
  const glow = { L: 0, R: 0, foot: 0 };
  const stand: Stand = { x: 0, z: 0, turn: 0 };
  const last = {} as Record<(typeof PLACES)[number], Place>;

  /** Goes to a pose in `ms`. `side`: the arm that does it; poses are written for its left. */
  function go(name: PoseName, ms: number, side: Side = 'left') {
    from = now;
    to = side === 'left' ? POSES[name] : mirrored(POSES[name]);
    age = 0;
    takes = Math.max(1, ms);
  }

  const out = (place: Place): Place => {
    // Size, then the way it stands, then where.
    const c = Math.cos((stand.turn * Math.PI) / 180),
      s = Math.sin((stand.turn * Math.PI) / 180);
    const t = (v: V3): V3 => [
      model.s * (c * v[0] - s * v[2]),
      model.s * v[1],
      model.s * (s * v[0] + c * v[2]),
    ];
    const at = t(place[3]);
    return [t(place[0]), t(place[1]), t(place[2]), [at[0] + stand.x, at[1], at[2] + stand.z]];
  };

  function draw(ms: number) {
    clock += ms / 1000;
    age += ms;
    const k = smooth(Math.min(1, age / takes));
    now = between(from, to, k);
    // It never stands quite still: it bounces on its toes, and sways when it is off balance.
    const b = idle * (0.5 + 0.5 * Math.sin(clock * 5.6));
    const w = Math.sin(clock * 2.8) * idle;
    const d = dizzy * Math.sin(clock * 6.5);
    const alive: Pose = {
      ...now,
      hip: [now.hip[0] + 0.02 * w + 0.03 * d, now.hip[1] - 0.028 * b, now.hip[2]],
      chest: [now.chest[0] + 2 * b, now.chest[1] + 7 * d, now.chest[2] + 2.5 * w],
      head: [
        now.head[0] + 9 * dizzy * Math.cos(clock * 6.5) - 2 * b,
        now.head[1] + 16 * d - 2 * w,
        0,
      ],
    };
    const all = places(alive, model);
    PLACES.forEach((name, i) => {
      const [x, y, z, at] = (last[name] = out(all[name]));
      Matrix.FromValuesToRef(...x, 0, ...y, 0, ...z, 0, ...at, 1, matrices[i]!);
    });
    for (const m of moved) m.mesh.freezeWorldMatrix(matrices[m.at]);
    power += (powerTo - power) * Math.min(1, ms / 500);
    lamps.emissiveColor.copyFrom(lampColour).scaleInPlace(0.12 + 0.95 * power);
    const warm = (m: StandardMaterial, g: number) => {
      // Its own paint steps back, so that a white glove glows as orange as a dark one.
      m.diffuseColor.set(1 - 0.35 * g, 1 - 0.75 * g, 1 - 0.95 * g);
      m.emissiveColor.set(
        0.05 + hot.r * g * 0.8,
        0.055 + hot.g * g * 0.62,
        0.075 + hot.b * g * 0.3,
      );
    };
    for (const side of ['L', 'R'] as const) {
      warm(gloves[side], glow[side]);
      warm(boots[side], glow.foot);
    }
  }
  /** A place on the robot, in the ring. */
  const spot = (name: (typeof PLACES)[number], up = 0): V3 => {
    const p = last[name];
    return [p[3][0] + p[1][0] * up, p[3][1] + p[1][1] * up, p[3][2] + p[1][2] * up];
  };
  draw(0);
  return {
    meshes,
    stand,
    glow,
    go,
    draw,
    head: () => spot('head', 0.11),
    chest: () => spot('torso', 0.33),
    glove: (side: Side) => spot(side === 'left' ? 'gloveL' : 'gloveR', 0.14),
    foot: (side: Side) => spot(side === 'left' ? 'bootL' : 'bootR', -0.02),
    hips: () => spot('pelvis'),
    set idle(v: number) {
      idle = v;
    },
    set dizzy(v: number) {
      dizzy = v;
    },
    set power(v: number) {
      powerTo = v;
    },
    dispose() {
      for (const m of moved) if (!meshes.includes(m.mesh as Mesh)) m.mesh.dispose();
      for (const m of meshes) m.dispose();
      for (const m of [body, lamps, gloves.L, gloves.R, boots.L, boots.R]) m.dispose();
      body.diffuseTexture?.dispose();
      shine.dispose();
    },
  };
}
export type Robot = ReturnType<typeof robot>;
