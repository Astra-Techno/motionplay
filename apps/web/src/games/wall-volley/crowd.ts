/**
 * The people on the stands: pictures of sixteen invented spectators, each watching, clapping and
 * cheering (scripts/wall_volley/crowd.py), on upright cards that face the camera's usual place. All
 * of them are one mesh and one drawing call; each frame only their places in the picture and their
 * little jumps are written.
 */
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Stage } from '@mp/game-kit';
import { stands } from './stands';
import crowdUrl from './art/crowd.webp';
import crowdSmallUrl from './art/crowd-small.webp';

/** The picture: this many people in three moments each, eight to a line, in cells of this many metres. */
const people = 16;
const columns = 8;
const cell = { width: 1.5, height: 2, /** Where the hips are across the cell. */ hips: 0.66 };
/** Cells fill 6 x 341 of 2048 lines. */
const cellV = 341 / 2048;
/** The camera's usual place. */
const eye = { x: 0, y: 3.3, z: -7 };
/** People sit closer than the seats are wide: families. */
const seat = 0.76;
/** The cards stand this much nearer to the camera, and are that much smaller, so the steps never cut
 * through a leg. */
const forward = 0.95;
/** A moment is held at least this long, so nobody flickers. */
const hold = 0.45;

export type Mood = 0 | 1 | 2;
/** 0 watching, 1 clapping, 2 cheering; `own` (0 to 1) says how easily this person gets up. Pure. */
export function moodOf(excite: number, own: number, clock: number): Mood {
  // Everybody's interest comes and goes a little by itself.
  const wave = 0.12 * Math.sin(clock * (0.35 + 0.3 * own) + own * 40);
  const level = excite * (0.75 + 0.5 * own) + wave;
  return level > 0.62 ? 2 : level > 0.3 ? 1 : 0;
}

interface Fan {
  person: number;
  own: number;
  seed: number;
  y: number;
  tall: number;
  mirror: boolean;
  mood: Mood;
  since: number;
}

export function crowd(stage: Stage): { draw(clock: number, excite: number): void } {
  const { scene } = stage;
  const fans: Fan[] = [];
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let n = 0;
  for (const side of [-1, 1])
    // The last row first: cards nearer to the camera are drawn over those behind them.
    for (let row = stands.rows - 1; row >= 0; row--) {
      const count = Math.floor((stands.to - stands.from - 0.7) / seat);
      for (let k = count; k >= 0; k--) {
        const seed = n++;
        const own = (seed * 0.618034 + 0.13) % 1;
        if ((seed * 7) % 11 === 3) continue; // a few empty seats
        const seatX = side * stands.x(row);
        const seatZ = stands.from + 0.35 + k * seat + (row % 2) * 0.3 + (own - 0.5) * 0.16;
        const away = Math.hypot(seatX - eye.x, seatZ - eye.z);
        const toX = (eye.x - seatX) / away,
          toZ = (eye.z - seatZ) / away;
        const x = seatX + toX * forward,
          z = seatZ + toZ * forward;
        // Along the card, to the right as the camera sees it. Across the court people look the
        // other way, so their picture is turned round.
        const rx = -toZ,
          rz = toX;
        const mirror = side < 0;
        const size = 1 - forward / away;
        const left = -(mirror ? 1 - cell.hips : cell.hips) * cell.width;
        const y = eye.y + (stands.y(row) - 0.56 - eye.y) * size;
        const at = fans.length * 4;
        for (const [u, v] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ] as const) {
          const along = (left + u * cell.width) * size;
          positions.push(x + rx * along, y + v * cell.height * size, z + rz * along);
        }
        // The far rows get a little less light.
        const light = (0.9 + 0.14 * ((seed * 0.37) % 1)) * (1 - 0.05 * row);
        for (let i = 0; i < 4; i++) colors.push(light, light, light, 1);
        indices.push(at, at + 1, at + 2, at, at + 2, at + 3);
        fans.push({
          person: (seed * 5 + row * 3 + (side > 0 ? 7 : 0)) % people,
          own,
          seed,
          y,
          tall: cell.height * size,
          mirror,
          mood: 0,
          since: 9,
        });
      }
    }

  const mesh = new Mesh('wv crowd', scene);
  const place = new Float32Array(positions);
  const uvs = new Float32Array(fans.length * 8);
  const data = new VertexData();
  data.positions = place;
  data.normals = place.map((_, i) => (i % 3 === 2 ? -1 : 0));
  data.colors = colors;
  data.uvs = uvs;
  data.indices = indices;
  data.applyToMesh(mesh, true);
  mesh.hasVertexAlpha = false;
  mesh.isPickable = false;
  // One merged mesh of impostor cards, so frustum culling is one sphere
  // test (the stage sweep sets the cheap strategy); the bounce stays well
  // inside the bounds worked out here, so they need no per-frame sync.
  mesh.doNotSyncBoundingInfo = true;

  const map = new Texture(
    stage.isLowDetail() ? crowdSmallUrl : crowdUrl,
    scene,
    false,
    true,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  map.hasAlpha = true;
  map.wrapU = map.wrapV = Texture.CLAMP_ADDRESSMODE;
  // Their light is already in the picture.
  const look = new StandardMaterial('wv crowd', scene);
  look.disableLighting = true;
  look.emissiveColor.setAll(1);
  look.specularColor.setAll(0);
  look.diffuseTexture = map;
  look.useAlphaFromDiffuseTexture = true;
  look.transparencyMode = Material.MATERIAL_ALPHATEST;
  look.alphaCutOff = 0.45;
  look.backFaceCulling = false;
  mesh.material = look;
  // People do not glow (a test's stage has no such layer).
  (stage.glow as Stage['glow'] | undefined)?.addExcludedMesh(mesh);

  function show(i: number, fan: Fan) {
    const number = fan.person * 3 + fan.mood;
    const edge = 0.01;
    let u0 = ((number % columns) + edge) / columns,
      u1 = ((number % columns) + 1 - edge) / columns;
    if (fan.mirror) [u0, u1] = [u1, u0];
    const v1 = 1 - (Math.floor(number / columns) + edge) * cellV,
      v0 = 1 - (Math.floor(number / columns) + 1 - edge) * cellV;
    uvs.set([u0, v0, u1, v0, u1, v1, u0, v1], i * 8);
  }
  fans.forEach((fan, i) => show(i, fan));
  mesh.updateVerticesData(VertexBuffer.UVKind, uvs);

  let last = 0;
  // Animation LOD: on the lite tier the crowd moves at half rate — the same
  // people in the same seats, half the vertex uploads. The mood hold below
  // still sees the full elapsed time, so nobody flickers.
  const step = stage.getTier?.() === 'lite' ? 1 / 30 : 0;
  return {
    /** `clock` in seconds; `excite` 0 to 1, as the game's big moments make it. */
    draw(clock, excite) {
      if (step > 0 && clock - last < step) return;
      const dt = Math.max(0, clock - last);
      last = clock;
      let turned = false;
      fans.forEach((fan, i) => {
        fan.since += dt;
        const mood = moodOf(excite, fan.own, clock);
        if (mood !== fan.mood && fan.since > hold) {
          fan.mood = mood;
          fan.since = 0;
          show(i, fan);
          turned = true;
        }
        // Cheering people bounce on their seats, clapping ones sway to it.
        const beat = clock * (5.5 + fan.own * 3) + fan.seed * 1.7;
        const up = stage.reducedMotion
          ? 0
          : fan.mood === 2
            ? Math.abs(Math.sin(beat)) * 0.14 * Math.min(1, excite)
            : fan.mood === 1
              ? (0.5 + 0.5 * Math.sin(beat * 1.4)) * 0.018
              : 0;
        const y = fan.y + up;
        place[i * 12 + 1] = place[i * 12 + 4] = y;
        place[i * 12 + 7] = place[i * 12 + 10] = y + fan.tall;
      });
      mesh.updateVerticesData(VertexBuffer.PositionKind, place);
      if (turned) mesh.updateVerticesData(VertexBuffer.UVKind, uvs);
    },
  };
}
