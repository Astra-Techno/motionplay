/**
 * The toy stage the twin dances on: three big arches that light up one after the other as the guest
 * dances, speakers that bounce with the bass, light beams and confetti. Everything is soft and
 * slow: lights swell with the music, they never flash. Few draws, no textures and no shadow maps,
 * so it also runs on a TV.
 *
 * Optimised for weak TVs (docs/optimisations.md): the light is baked into vertex colours on
 * unlit sheets (the glow cards are camera-facing impostors, batched into one mesh each because
 * the camera axis never moves), repeated props are merged or instanced, static dressing is
 * frozen so the stage sweep can frustum/occlusion-cull it, detail drops on low tiers, and the
 * confetti is pooled. The twin itself is never degraded here.
 */
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
// Instances need this module's side effect; without it createInstance throws.
import '@babylonjs/core/Meshes/instancedMesh';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { addDistanceLOD, freezeStatic, lodTierScale, type Stage } from '@mp/game-kit';
import { Confetti, farLightPlaces } from './procedural';

/** Height of the round platform's top, where the twin stands. */
export const standAt = -3.3;
const floorAt = -3.72;
const middle = 0.4;
const deepBlue = '#1f1748';
const archColours = ['#ff6f61', '#ffc145', '#2fc9bd'] as const;
const confettiColours = ['#ff6f61', '#ffc145', '#2fc9bd', '#8f7bff', '#ff8fc4', '#ffffff'];
const add = 1; // Constants.ALPHA_ADD

const hex = (h: string) => Color3.FromHexString(h);
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

export interface StageFrame {
  readonly dt: number;
  /** Beats of the music so far. */
  readonly beat: number;
  /** How lively the dance is right now, 0 to 1. */
  readonly energy: number;
  /** How far the guest has filled the arches, 0 to 1. */
  readonly power: number;
  /** Where the twin stands and how far it is off the floor. */
  readonly x: number;
  readonly lift: number;
  /** Where the twin's feet are; its platform, or the bottom of the camera's picture. */
  readonly floor?: number;
}

/** A flat mesh from points with their own colours. */
function sheet(
  scene: Scene,
  name: string,
  points: { at: readonly [number, number, number]; colour: Color3; alpha?: number }[],
  indices: number[],
): Mesh {
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  data.positions = points.flatMap((p) => [...p.at]);
  data.colors = points.flatMap((p) => [p.colour.r, p.colour.g, p.colour.b, p.alpha ?? 1]);
  data.normals = points.flatMap(() => [0, 0, -1]);
  data.indices = indices;
  data.applyToMesh(mesh);
  mesh.hasVertexAlpha = points.some((p) => p.alpha !== undefined);
  mesh.isPickable = false;
  return mesh;
}
/** Triangles of a grid of `columns` by `rows` points. */
const grid = (columns: number, rows: number) => {
  const out: number[] = [];
  for (let r = 0; r + 1 < rows; r++)
    for (let c = 0; c + 1 < columns; c++) {
      const i = r * columns + c;
      out.push(i, i + 1, i + columns, i + 1, i + columns + 1, i + columns);
    }
  return out;
};
/** A round spot, strongest in the middle, lying on the floor. */
function spot(
  scene: Scene,
  name: string,
  colour: Color3,
  radius: number,
  alpha: number,
  low = false,
): Mesh {
  const [rings, around] = low ? [4, 20] : [6, 28];
  const points = [];
  for (let r = 0; r <= rings; r++)
    for (let a = 0; a <= around; a++) {
      const far = r / rings,
        angle = (a / around) * Math.PI * 2;
      points.push({
        at: [Math.cos(angle) * far * radius, 0, Math.sin(angle) * far * radius] as const,
        colour,
        alpha: alpha * smooth(1 - far),
      });
    }
  return sheet(scene, name, points, grid(around + 1, rings + 1));
}

/**
 * Many small round lights in one mesh, facing the room: billboard impostors
 * pre-turned to the fixed camera and batched, so a whole set is one draw
 * where per-card billboards would be one draw each.
 */
function glows(
  scene: Scene,
  name: string,
  places: readonly { x: number; y: number; z: number; size?: number }[],
  colour: Color3,
  radius: number,
  alpha: number,
  around = 14,
): Mesh {
  const points: { at: readonly [number, number, number]; colour: Color3; alpha: number }[] = [];
  const indices: number[] = [];
  for (const { x, y, z, size = 1 } of places) {
    const first = points.length;
    points.push({ at: [x, y, z], colour, alpha });
    for (const [far, a] of [
      [0.45, 0.35],
      [1, 0],
    ] as const)
      for (let k = 0; k < around; k++) {
        const angle = (k / around) * Math.PI * 2;
        const r = far * radius * size;
        points.push({
          at: [x + Math.cos(angle) * r, y + Math.sin(angle) * r, z],
          colour,
          alpha: alpha * a,
        });
      }
    for (let k = 0; k < around; k++) {
      const [a, b] = [first + 1 + k, first + 1 + ((k + 1) % around)];
      indices.push(first, a, b, a, a + around, b, b, a + around, b + around);
    }
  }
  return sheet(scene, name, points, indices);
}

export function createDanceStage(stage: Stage) {
  const { scene } = stage;
  const low = stage.isLowDetail();
  stage.usePerspective();
  stage.useGlow(false);
  // Beyond the wall and the floor, on an upright phone: the same evening blue.
  scene.clearColor = hex(deepBlue).toColor4(1);
  const fill = scene.getLightByName('fill') as HemisphericLight | null;
  if (fill) {
    fill.direction = new Vector3(0.1, 1, -0.35);
    fill.intensity = 0.64;
    fill.groundColor = new Color3(0.38, 0.3, 0.44);
    fill.specular.setAll(0.2);
  }
  stage.keyLight.direction = new Vector3(0.55, -0.75, 0.9);
  stage.keyLight.diffuse = new Color3(1, 0.95, 0.86);
  stage.keyLight.intensity = 0.62;

  /** Its own colours, whatever the light. */
  const flat = (name: string, blend?: 'add' | 'mix') => {
    const m = new StandardMaterial('dt ' + name, scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.White();
    m.specularColor = Color3.Black();
    m.backFaceCulling = false;
    if (blend) m.disableDepthWrite = true;
    if (blend === 'add') m.alphaMode = add;
    return m;
  };
  const solid = (name: string, colour: string, glow = 0.12, shine = 0.12) => {
    const m = new StandardMaterial('dt ' + name, scene);
    m.diffuseColor = hex(colour);
    m.emissiveColor = m.diffuseColor.scale(glow);
    m.specularColor.setAll(shine);
    m.specularPower = 40;
    return m;
  };
  // Frozen world matrix and bounds: no per-frame matrix maths, and the stage
  // sweep may occlusion-cull the big pieces on low tiers.
  const still = <T extends Mesh>(mesh: T): T => {
    freezeStatic([mesh]);
    return mesh;
  };

  // ---- The room: a warm glow behind the arches that falls off to a deep evening blue.
  {
    const [deep, mid, warm] = [hex(deepBlue), hex('#5a2f92'), hex('#e0659b')];
    const points = [];
    const [columns, rows] = low ? [17, 11] : [25, 15];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < columns; c++) {
        const x = (c / (columns - 1) - 0.5) * 44,
          y = floorAt + 2 - (1 - r / (rows - 1)) * 2 + (r / (rows - 1)) * 18 - 2;
        const far = Math.hypot(x / 13, (y - 0.5) / 9);
        const glow = smooth(1 - far);
        points.push({
          at: [x, y, 11] as const,
          colour: Color3.Lerp(Color3.Lerp(deep, mid, smooth(1.5 - far)), warm, glow * glow * 0.75),
        });
      }
    still(sheet(scene, 'dt wall', points, grid(columns, rows))).material = flat('wall');
  }
  {
    const [near, far] = [hex('#2c1e63'), hex('#6d3a9e')];
    const points = [];
    const [columns, rows] = low ? [13, 7] : [17, 9];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < columns; c++) {
        const x = (c / (columns - 1) - 0.5) * 44,
          t = r / (rows - 1),
          z = -6 + t * 17;
        points.push({
          at: [x, floorAt, z] as const,
          colour:
            r === 0
              ? hex(deepBlue)
              : Color3.Lerp(near, far, smooth(t) * smooth(1.25 - Math.abs(x) / 17)),
        });
      }
    still(sheet(scene, 'dt floor', points, grid(columns, rows))).material = flat('floor');
  }

  // Far away, out of focus: party lights, placed by seed (procedural.ts).
  // On the lite tier the distance LOD drops them altogether: they are pure
  // backdrop, and their additive overdraw is the first thing to save.
  {
    const places = farLightPlaces(low ? 8 : 12).map((p) => ({ ...p, z: 10.8 }));
    const far = still(
      glows(scene, 'dt far lights', places, hex('#ffb3e0'), 0.95, 0.34, low ? 10 : 14),
    );
    far.material = flat('far lights', 'add');
    far.alphaIndex = 0;
    addDistanceLOD(far, null, 34 * lodTierScale(stage.getTier()));
  }

  // ---- The arches, one for each star.
  const arches = archColours.map((colour, i) => {
    const radius = 7.1 + 1.6 * i;
    // Only the half above the floor.
    const bends = low ? 30 : 44;
    const path = Array.from({ length: bends + 1 }, (_, k) => {
      const angle = (k / bends) * Math.PI;
      return new Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
    });
    const mesh = CreateTube(
      'dt arch ' + i,
      { path, radius: 0.575, tessellation: low ? 10 : 16 },
      scene,
    );
    mesh.position.set(0, floorAt, 6.4 + 0.9 * i);
    const material = solid('arch ' + i, colour);
    mesh.material = material;
    still(mesh);
    return { radius, material, colour: hex(colour), lit: 0 };
  });
  // Bulbs along the arches, in three sets that take turns.
  const bulbSets = arches.flatMap((arch, i) =>
    [0, 1].map((set) => {
      const bulbs: Mesh[] = [];
      const count = 11 + 3 * i;
      for (let k = set; k < count; k += 2) {
        const angle = ((k + 0.5) / count) * Math.PI;
        const bulb = CreateSphere('bulb', { diameter: 0.38, segments: low ? 5 : 8 }, scene);
        bulb.position.set(
          Math.cos(angle) * arch.radius,
          floorAt + Math.sin(angle) * arch.radius,
          6.4 + 0.9 * i - 0.6,
        );
        bulbs.push(bulb);
      }
      const halos = bulbs.map((b) => ({
        x: b.position.x,
        y: b.position.y,
        z: b.position.z - 0.25,
      }));
      const mesh = Mesh.MergeMeshes(bulbs, true)!;
      mesh.name = `dt bulbs ${i} ${set}`;
      const material = flat(mesh.name);
      material.backFaceCulling = true;
      mesh.material = material;
      still(mesh);
      const halo = still(
        glows(scene, 'dt halos ' + i + set, halos, Color3.White(), 0.75, 0.55, low ? 10 : 14),
      );
      halo.alphaIndex = 0;
      // Glow impostors are overdraw: on low/lite the outer arches' halos
      // drop first (their centres are furthest from the fixed camera).
      addDistanceLOD(halo, null, 26 * lodTierScale(stage.getTier()));
      const shine = (halo.material = flat(halo.name, 'add'));
      return { arch, set, material, shine };
    }),
  );

  // ---- The platform: two round steps with a glowing edge.
  const step = (name: string, wide: number, top: number, height: number, colour: string) => {
    const mesh = CreateCylinder(
      'dt ' + name,
      { diameter: 2, height, tessellation: low ? 48 : 72 },
      scene,
    );
    mesh.scaling.set(wide, 1, wide * 0.46);
    mesh.position.set(0, top - height / 2, middle);
    mesh.material = solid(name, colour, 0.2, 0.06);
    return still(mesh);
  };
  step('step', 7.1, standAt - 0.21, 0.21, '#4a35a0');
  step('platform', 6.2, standAt, 0.21, '#7a5cd6');
  const edge = CreateTorus(
    'dt edge',
    { diameter: 2, thickness: 0.014, tessellation: low ? 56 : 80 },
    scene,
  );
  edge.scaling.set(6.2, 6, 6.2 * 0.46);
  edge.position.set(0, standAt - 0.02, middle);
  const edgeLight = (edge.material = flat('edge'));
  still(edge);
  const pool = spot(scene, 'dt pool', hex('#ffd9f0'), 1, 0.5, low);
  pool.position.set(0, standAt + 0.012, middle);
  pool.scaling.set(5.4, 1, 2.4);
  const poolLight = (pool.material = flat('pool', 'add'));
  pool.alphaIndex = 1;

  // ---- The twin's soft shadow.
  const shade = spot(scene, 'dt shade', hex('#1a0f3a'), 1, 0.62, low);
  shade.material = flat('shade', 'mix');
  shade.alphaIndex = 2;

  // ---- Speakers. Cabinets and rims merge into one mesh each; the four
  // bouncing cones share one unit sphere as instances (one draw), each
  // scaled to its size, because they pump around their own centres.
  const cones: { mesh: Mesh | InstancedMesh; diameter: number }[] = [];
  let coneBase: Mesh | null = null;
  {
    const boxes: Mesh[] = [],
      rims: Mesh[] = [];
    for (const side of [-1, 1])
      for (const [y, size, r] of [
        [0, 2.5, 0.88],
        [2.5, 2.1, 0.7],
      ] as const) {
        const [x, z] = [side * 8.6, 3.4];
        const box = CreateBox('box', { width: size, height: size, depth: 1.8 }, scene);
        box.position.set(x, floorAt + y + size / 2, z);
        box.rotation.y = side * 0.34;
        box.computeWorldMatrix(true);
        boxes.push(box);
        const front = Vector3.TransformCoordinates(new Vector3(0, 0, -0.92), box.getWorldMatrix());
        const rim = CreateTorus(
          'rim',
          { diameter: r * 2, thickness: 0.2, tessellation: low ? 20 : 32 },
          scene,
        );
        rim.rotation.set(Math.PI / 2, side * 0.34, 0);
        rim.position.copyFrom(front);
        rims.push(rim);
        const diameter = r * 1.75;
        if (!coneBase)
          coneBase = CreateSphere('dt cone', { diameter: 1, segments: low ? 8 : 12 }, scene);
        const cone = cones.length === 0 ? coneBase : coneBase.createInstance('dt cone');
        cone.scaling.set(diameter, diameter, 0.3 * diameter);
        cone.rotation.y = side * 0.34;
        cone.position.copyFrom(front);
        cone.isPickable = false;
        cones.push({ mesh: cone, diameter });
      }
    const cabinet = Mesh.MergeMeshes(boxes, true)!;
    cabinet.name = 'dt speakers';
    cabinet.material = solid('speakers', '#3b2d86', 0.22);
    const rim = Mesh.MergeMeshes(rims, true)!;
    rim.name = 'dt rims';
    rim.material = solid('rims', '#ffc145', 0.3, 0.3);
    still(cabinet);
    still(rim);
    coneBase!.material = solid('cones', '#ff6f61', 0.18, 0.3);
  }

  // ---- Light beams from above. One shared material: the colour is baked
  // into each beam's vertices and the glow swells for all of them together.
  const beamSkin = flat('beams', 'add');
  const beams = (low ? [-1, 1] : [-1, 1, -0.45, 0.45]).map((place, i) => {
    const colour = hex(['#ff9ad0', '#8fd8ff', '#ffe08a', '#b79bff'][i]!);
    const points = [];
    for (const [t, half] of [
      [0, 0.16],
      [1, 1.75],
    ] as const)
      for (let c = 0; c <= 6; c++) {
        const u = c / 3 - 1;
        points.push({
          at: [u * half, -t * 13, 0] as const,
          colour,
          alpha: (1 - t) * smooth(1 - Math.abs(u)) * 0.5,
        });
      }
    const mesh = sheet(scene, 'dt beam ' + i, points, grid(7, 2));
    mesh.position.set(place * 8, 8.4, 4.6);
    mesh.material = beamSkin;
    mesh.alphaIndex = 3;
    return { mesh, place, i };
  });

  // ---- Confetti: one mesh, its small squares turned by hand. Bits come
  // from a pool (procedural.ts): only live bits are stepped or written, and
  // a landed bit's square shrinks away once instead of being rewritten
  // every frame. Fewer bits on low tiers.
  const count = low ? 70 : 130;
  const confetti = new Confetti(count);
  const places = new Float32Array(count * 12);
  const paper = new Mesh('dt confetti', scene);
  {
    const data = new VertexData();
    data.positions = places;
    data.normals = Array.from({ length: count * 4 }, () => [0, 0, -1]).flat();
    data.colors = Array.from({ length: count }, (_, i) => {
      const c = hex(confettiColours[i % confettiColours.length]!);
      return Array.from({ length: 4 }, () => [c.r, c.g, c.b, 1]).flat();
    }).flat();
    data.indices = Array.from({ length: count }, (_, i) =>
      [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k),
    ).flat();
    data.applyToMesh(paper, true);
    paper.material = flat('confetti');
    paper.isPickable = false;
    // The squares move inside the mesh, so give it honest, generous bounds
    // once: frustum culling can then judge it instead of always drawing it.
    paper.setBoundingInfo(new BoundingInfo(new Vector3(-12, -5, -3), new Vector3(12, 10, 3)));
    paper.doNotSyncBoundingInfo = true;
    paper.setEnabled(false);
  }
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;
  function moveConfetti(dt: number) {
    const freed = confetti.advance(dt, standAt - 0.5);
    for (const slot of freed) places.fill(0, slot * 12, slot * 12 + 12);
    for (const b of confetti.active) {
      const size = 0.11;
      const flip = Math.cos(b.angle * 1.7);
      const [c, s] = [Math.cos(b.angle) * size, Math.sin(b.angle) * size];
      corners.forEach(([u, v], k) => {
        const o = b.slot * 12 + k * 3;
        places[o] = b.x + u * c - v * s * flip;
        places[o + 1] = b.y + u * s + v * c * flip;
        places[o + 2] = b.z;
      });
    }
    const any = confetti.active.length > 0;
    paper.setEnabled(any);
    if (any || freed.length > 0) paper.updateVerticesData(VertexBuffer.PositionKind, places);
  }

  const lights = new Color3();
  /** All of the place itself; the shadow, the glow under the twin and the paper stay. */
  const place = scene.meshes.filter(
    (m) => m.name.startsWith('dt ') && !['dt shade', 'dt pool', 'dt confetti'].includes(m.name),
  );
  return {
    /** Without the place, only the twin and what belongs to it: the camera's picture is behind. */
    showPlace(on: boolean) {
      for (const m of place) m.setEnabled(on);
      pool.setEnabled(on);
    },
    /** Paper from both sides of the twin. */
    confetti(x: number, big = false) {
      confetti.burst(x, standAt + 0.6, Math.round(count * (big ? 0.95 : 0.4)));
    },
    update(f: StageFrame) {
      // The music as a swell: up quickly with the beat, slowly down again; small, never a flash.
      const into = f.beat - Math.floor(f.beat);
      const swell = Math.sin(Math.PI * Math.sqrt(into)) ** 2;
      const calm = stage.reducedMotion ? 0 : 1;
      const ease = 1 - Math.exp(-f.dt * 2.5);
      arches.forEach((arch, i) => {
        const goal = clamp(f.power * 3 - i);
        arch.lit += ((goal >= 1 ? 1 : goal * 0.45) - arch.lit) * ease;
        arch.colour.scaleToRef(0.06 + 0.3 * arch.lit, arch.material.emissiveColor);
        arch.colour.scaleToRef(0.55 + 0.25 * arch.lit, arch.material.diffuseColor);
      });
      for (const { arch, set, material, shine } of bulbSets) {
        const turn = 0.5 + 0.5 * Math.sin((f.beat / 2 + set / 2) * Math.PI * 2);
        const on = 0.4 + 0.5 * arch.lit + 0.1 * calm * turn;
        Color3.LerpToRef(arch.colour, cream, 0.35 + 0.6 * arch.lit, lights);
        lights.scaleToRef(on, material.emissiveColor);
        lights.scaleToRef(arch.lit * (0.55 + 0.45 * calm * turn), shine.emissiveColor);
      }
      cream.scaleToRef(0.82 + 0.12 * calm * swell, edgeLight.emissiveColor);
      const warm = 0.42 + 0.3 * f.energy + 0.06 * calm * swell;
      poolLight.emissiveColor.setAll(warm);
      pool.position.x += (f.x - pool.position.x) * (1 - Math.exp(-f.dt * 5));
      const up = 1 + Math.max(0, f.lift) * 0.35;
      shade.position.set(f.x, (f.floor ?? standAt) + 0.02, 0.05);
      shade.scaling.set(1.75 * up, 1, 0.82 * up);
      shade.visibility = 1 / up ** 2;
      const pump = 1 + 0.07 * calm * swell * (0.4 + 0.6 * f.energy);
      for (const { mesh, diameter } of cones) {
        mesh.scaling.x = mesh.scaling.y = diameter * pump;
        mesh.scaling.z = 0.3 * diameter * pump * pump;
      }
      beamSkin.emissiveColor.setAll(0.3 + 0.35 * f.power + 0.2 * f.energy);
      for (const { mesh, place, i } of beams)
        mesh.rotation.z =
          place * -0.42 + 0.16 * calm * Math.sin((f.beat / 8 + i * 0.3) * Math.PI * 2);
      moveConfetti(f.dt);
    },
  };
}
const cream = hex('#fff0c2');
