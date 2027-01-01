/**
 * The game's scene: the hall (`hall.ts`), a crowd, the ball with its trail, the wall targets, the
 * lamps that light the player and the hit effects. Built once; `draw` places everything for a frame.
 */
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
// Instances need this module's side effect; without it createInstance throws.
import '@babylonjs/core/Meshes/instancedMesh';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import {
  addDistanceLOD,
  freezeStatic,
  lodTierScale,
  makeBillboard,
  scatter,
  type BodyState,
  type Stage,
} from '@mp/game-kit';
import { ballRadius, contactZ, wallZ, type Effect, type Rally, type Shot, type Vec } from './rally';
import { volleyPlayer } from './player';
import type { PoseRead } from './poses';
import type { PersonData } from './person';
import { crowd } from './crowd';
import { ballLook } from './balls';
import { ballTrail } from './trail';
import { hall as buildHall, type HallLook } from './hall';

const HEX = {
  orange: '#ff6a13',
  cyan: '#3fd8ff',
  green: '#39ff6a',
  gold: '#ffc531',
};
/** How much the ball lights itself: bright all round, still a little shaded so it looks round. */
const ballGlow = 0.46;
/** The ball grows out of the wall during this long before a serve. */
const popTime = 0.4;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => clamp01(v) ** 2 * (3 - 2 * clamp01(v));

/** The camera's usual place. The floor's shine was worked out for it (hall.py). */
const eye = { y: 3.3, z: -7 };

type Ctx = CanvasRenderingContext2D;
function canvasTexture(
  stage: Stage,
  name: string,
  width: number,
  height: number,
  paint: (ctx: Ctx, w: number, h: number) => void,
  { alpha = false } = {},
) {
  const tex = new DynamicTexture(name, { width, height }, stage.scene, true);
  tex.hasAlpha = alpha;
  const ctx = tex.getContext() as unknown as Ctx;
  ctx.clearRect(0, 0, width, height);
  paint(ctx, width, height);
  tex.update();
  return tex;
}

function glowMat(stage: Stage, name: string, hex: string, level = 1) {
  const m = new StandardMaterial(name, stage.scene);
  m.diffuseColor.setAll(0);
  m.specularColor.setAll(0);
  m.emissiveColor = Color3.FromHexString(hex).scale(level);
  m.disableLighting = true;
  return m;
}
function solidMat(stage: Stage, name: string, hex: string, emissive = 0.08) {
  const m = new StandardMaterial(name, stage.scene);
  m.diffuseColor = Color3.FromHexString(hex);
  m.emissiveColor = Color3.FromHexString(hex).scale(emissive);
  m.specularColor.setAll(0.05);
  return m;
}

/** The dance after a round. */
export interface DanceView {
  /** Where the dancer stands. */
  readonly x: number;
  /** Beats since the music began. */
  readonly beat: number;
  /** How lively the player dances, 0 to 1. */
  readonly energy: number;
}

/** What `game.ts` loads. Without a part of it a simple one, built in code, takes its place. */
export interface Looks {
  readonly person?: PersonData | null;
  readonly hall?: HallLook | null;
}

export function arena(stage: Stage, looks: Looks = {}) {
  const { scene, camera, keyLight, reducedMotion } = stage;
  const lite = stage.isLowDetail();
  stage.usePerspective();
  scene.clearColor.set(0.012, 0.016, 0.04, 1);
  // The hall's light is in its pictures. These lamps light the player and the ball the same way: warm
  // white panels in the roof, blue thrown back by the court, orange from the left, cyan from the right.
  const fill = scene.getLightByName('fill') as HemisphericLight | null;
  if (fill) {
    fill.direction.set(0, 1, -0.45);
    fill.intensity = 0.72;
    fill.diffuse.set(1, 0.97, 0.92);
    fill.groundColor.set(0.2, 0.25, 0.42);
  }
  const sides = new HemisphericLight('sides', new Vector3(1, 0.1, 0.35), scene);
  sides.intensity = 0.3;
  sides.diffuse.set(0.2, 0.62, 1);
  sides.groundColor.set(1, 0.4, 0.12);
  keyLight.direction.set(0.16, -1, 0.52);
  keyLight.position.set(-2, 12, -6);
  keyLight.intensity = 0.62;
  keyLight.diffuse.set(1, 0.95, 0.87);
  stage.shadows.bias = 0.001;
  // Nothing here needs the kit's glow: halos are part of the pictures, the same on every device.
  stage.useGlow(false);

  const hall = buildHall(stage, looks.hall ?? null);
  /** Soft light with this shape, added to what is behind it. */
  const lightMat = (name: string, map: Texture, hex = '#ffffff', level = 1) => {
    const m = glowMat(stage, name, hex, level);
    m.diffuseTexture = map;
    m.useAlphaFromDiffuseTexture = true;
    m.alphaMode = Constants.ALPHA_ADD;
    m.disableDepthWrite = true;
    return m;
  };
  /** Rings of light, `radii` as shares of half the picture, each with a soft edge around it. */
  const ringTexture = (
    name: string,
    radii: readonly number[],
    thin: number,
    soft: number,
    dot = 0,
  ) =>
    canvasTexture(
      stage,
      name,
      256,
      256,
      (ctx, w) => {
        const c = w / 2;
        ctx.strokeStyle = '#ffffff';
        ctx.shadowColor = '#ffffff';
        for (const [blur, alpha] of [
          [soft * c, 0.5],
          [soft * c * 0.4, 0.6],
          [0, 1],
        ] as const) {
          ctx.shadowBlur = blur;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = thin * c;
          for (const r of radii) {
            ctx.beginPath();
            ctx.arc(c, c, r * c, 0, Math.PI * 2);
            ctx.stroke();
          }
          if (dot > 0) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(c, c, dot * c, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
      },
      { alpha: true },
    );
  /** A single ring that fills 1 / 1.4 of its picture. */
  const oneRing = ringTexture('wv one ring', [1 / 1.4], 0.032, 0.14);

  // A ring of light on the floor where the next ball arrives.
  const markerMat = glowMat(stage, 'wv marker', HEX.cyan, 1);
  markerMat.diffuseTexture = ringTexture('wv marker', [0.68, 0.34], 0.075, 0.2);
  markerMat.useAlphaFromDiffuseTexture = true;
  markerMat.disableDepthWrite = true;
  const marker = B.CreateGround('wv marker', { width: 1.62, height: 1.62 }, scene);
  marker.material = markerMat;
  const markerColors = {
    far: Color3.FromHexString('#8df0ff'),
    near: Color3.FromHexString('#ffd84a'),
  };

  // ---- The rebound wall's size; the wall itself is part of the hall.
  const wallW = 9.6,
    wallH = 5.4,
    wallY = 0.55;
  // One panel, lit from its edges inwards.
  const panelTex = canvasTexture(
    stage,
    'wv panel light',
    128,
    128,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.1, w / 2, h / 2, w * 0.72);
      g.addColorStop(0, 'rgba(255,255,255,0.35)');
      g.addColorStop(1, 'rgba(255,255,255,1)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    { alpha: true },
  );
  // A few wall panels glow softly in the game's colours and breathe slowly.
  const panelGlow = [HEX.orange, HEX.green, '#1e8bff', HEX.gold].map((hex, i) => {
    const m = lightMat('wv panel ' + i, panelTex, hex, 0.22);
    const panel = B.CreatePlane(
      'wv panel',
      { width: wallW / 6 - 0.07, height: wallH / 4 - 0.07 },
      scene,
    );
    const [ci, cj] = (
      [
        [0, 3],
        [5, 0],
        [1, 1],
        [4, 2],
      ] as const
    )[i]!;
    panel.position.set(
      -wallW / 2 + (ci + 0.5) * (wallW / 6),
      wallY + (cj + 0.5) * (wallH / 4),
      wallZ - 0.005,
    );
    panel.material = m;
    return { mesh: panel, m, base: Color3.FromHexString(hex), phase: i * 1.7 };
  });
  // The glowing panels never move, and they are pure decoration: frozen, and
  // level-of-detail hides them on weaker tiers (the wall is about 17.5 m
  // from the camera, so high/medium keep them and low/lite drop them).
  freezeStatic(panelGlow.map((p) => p.mesh));
  for (const p of panelGlow)
    addDistanceLOD(p.mesh, null, 24 * lodTierScale(stage.getTier?.() ?? (lite ? 'lite' : 'high')));
  const people = crowd(stage);

  // ---- Targets on the wall: rings of light in orange, green or gold.
  const ringColors = [HEX.orange, HEX.green, HEX.gold];
  const ringTex = ringTexture('wv target', [0.72, 0.43], 0.1, 0.2, 0.12);
  const ringMats = ringColors.map((hex, i) => {
    const m = glowMat(stage, 'wv ring ' + i, hex, 1);
    m.diffuseTexture = ringTex;
    m.useAlphaFromDiffuseTexture = true;
    m.disableDepthWrite = true;
    return m;
  });
  interface Ring {
    mesh: Mesh;
    id: number;
  }
  const rings: Ring[] = Array.from({ length: 4 }, () => {
    const mesh = B.CreatePlane('wv target', { size: 1.39 }, scene);
    mesh.setEnabled(false);
    return { mesh, id: -1 };
  });
  const colorOf = (id: number, gold: boolean) => (gold ? 2 : id % 2);

  // ---- The ball: a volleyball, or a party ball; with a trail and a floor shadow.
  const { ball: ballTex, party: partyTex, warm } = ballLook(stage);
  let warmed = false;
  const ballMat = new StandardMaterial('wv ball', scene);
  ballMat.diffuseTexture = ballTex;
  ballMat.emissiveColor.setAll(ballGlow);
  ballMat.specularColor.setAll(0.6);
  ballMat.specularPower = 40;
  const ball = B.CreateSphere(
    'wv ball',
    { diameter: ballRadius * 2, segments: lite ? 12 : 20 },
    scene,
  );
  ball.material = ballMat;
  stage.addShadowCaster(ball);
  // The balloon's knot hangs below it.
  const knot = B.CreateCylinder(
    'wv knot',
    { diameterTop: 0.02, diameterBottom: 0.1, height: 0.1, tessellation: lite ? 8 : 10 },
    scene,
  );
  knot.material = solidMat(stage, 'wv knot', '#c4126a', 0.4);
  knot.setEnabled(false);
  const trail = ballTrail(
    scene,
    camera,
    'wv trail',
    canvasTexture(
      stage,
      'wv trail',
      64,
      4,
      (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, 0);
        for (const [at, a] of [
          [0, 0],
          [0.16, 0.5],
          [0.34, 1],
          [0.66, 1],
          [0.84, 0.5],
          [1, 0],
        ] as const)
          g.addColorStop(at, `rgba(255,255,255,${a})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      },
      { alpha: true },
    ),
    // Fewer ribbon points on the lite tier: same trail, half the upload.
    lite ? 24 : 45,
  );
  const trailColors = {
    normal: Color3.FromHexString('#6fdcff'),
    perfect: Color3.FromHexString('#ffd84a'),
    smash: Color3.FromHexString('#ff7a1e'),
    party: Color3.FromHexString('#ff5fc0'),
  };
  // A soft light around the ball lifts it off the bright wall behind it.
  const haloTex = canvasTexture(
    stage,
    'wv halo',
    128,
    128,
    (ctx, w, h) => {
      // Clear in the middle, so the ball itself keeps its colours.
      const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.13, w / 2, h / 2, w * 0.5);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.12, 'rgba(255,255,255,1)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    { alpha: true },
  );
  const haloMat = glowMat(stage, 'wv halo', '#ffffff', 1);
  haloMat.diffuseColor.setAll(1);
  haloMat.diffuseTexture = haloTex;
  haloMat.useAlphaFromDiffuseTexture = true;
  haloMat.alpha = 0.6;
  const halo = B.CreatePlane('wv halo', { size: ballRadius * 6 }, scene);
  halo.material = haloMat;
  // A billboard impostor for the ball's glow: a flat picture, always facing
  // the camera, instead of a lit sphere of haze.
  makeBillboard(halo);
  // The light shines through the player, who stands between the camera and an arriving ball.
  haloMat.depthFunction = Constants.ALWAYS;
  haloMat.disableDepthWrite = true;
  halo.alphaIndex = 1000;
  // A soft round light: on the floor under the ball, and on the wall where a ball lands.
  const softTex = canvasTexture(
    stage,
    'wv soft light',
    64,
    64,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.4, 'rgba(255,255,255,0.4)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    { alpha: true },
  );
  const softLight = (name: string) => {
    const m = lightMat(name, softTex);
    const mesh = B.CreatePlane(name, { size: 1 }, scene);
    mesh.material = m;
    mesh.isPickable = false;
    return { mesh, m };
  };
  const pool = softLight('wv ball light');
  pool.mesh.rotation.x = Math.PI / 2;
  const wallGlow = softLight('wv wall light');
  wallGlow.mesh.setEnabled(false);
  let wallGlowAge = 9,
    wallGlowBig = false;
  let smashSpark = 0;
  ball.rotationQuaternion = Quaternion.Identity();
  const spinQ = new Quaternion();
  const spinAxis = new Vector3();
  let squashAge = 9;
  const ballShadowMat = new StandardMaterial('wv ball shadow', scene);
  ballShadowMat.disableLighting = true;
  ballShadowMat.diffuseColor.setAll(0);
  ballShadowMat.emissiveColor.setAll(0);
  ballShadowMat.diffuseTexture = softTex;
  ballShadowMat.useAlphaFromDiffuseTexture = true;
  ballShadowMat.disableDepthWrite = true;
  ballShadowMat.alpha = 0.4;
  // Wide roof lights make a soft shadow without an edge.
  const ballShadow = B.CreatePlane('wv ball shadow', { size: ballRadius * 3.6 }, scene);
  ballShadow.rotation.x = Math.PI / 2;
  ballShadow.material = ballShadowMat;

  const sparkTex = canvasTexture(
    stage,
    'wv spark',
    64,
    64,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.34, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.3)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    { alpha: true },
  );
  // ---- Effects: a flash ring where the ball meets the wall, and bursts of sparks.
  const flashMat = lightMat('wv flash', oneRing);
  const flash = B.CreatePlane('wv flash', { size: 1.4 }, scene);
  flash.material = flashMat;
  flash.setEnabled(false);
  let flashAge = 9,
    flashBig = false;
  // A power smash: a ring of pressure runs out over the floor, and later over the wall.
  const shockMat = lightMat('wv shock', oneRing, '#ffb066');
  const shock = B.CreateGround('wv shock', { width: 1.4, height: 1.4 }, scene);
  shock.material = shockMat;
  shock.setEnabled(false);
  const ripple = B.CreatePlane('wv ripple', { size: 1.4 }, scene);
  ripple.material = shockMat;
  ripple.setEnabled(false);
  let shockAge = 9,
    rippleAge = 9,
    smashed = false;
  const sparks = [HEX.gold, HEX.cyan, HEX.orange, HEX.green].map((hex, i) => {
    // The camera looks along the hall, so a flat dot of light always faces it.
    const chip = B.CreatePlane('wv spark', { size: 3.4 }, scene);
    chip.material = lightMat('wv spark ' + i, sparkTex, hex);
    chip.isVisible = false;
    return Array.from({ length: lite ? 16 : 40 }, () => ({
      m: chip.createInstance('wv spark'),
      x: 0,
      y: 0,
      z: 0,
      dx: 0,
      dy: 0,
      dz: 0,
      age: 9,
      life: 1,
      size: 1,
    }));
  });
  // Starburst streaks for target hits (the design's spiky flash).
  const streakMat = lightMat('wv streak', softTex, '#fff3b0');
  const streakBase = B.CreatePlane('wv streak', { width: 0.2, height: 1.3 }, scene);
  streakBase.material = streakMat;
  streakBase.isVisible = false;
  const streaks = Array.from({ length: lite ? 8 : 16 }, (_, i) => {
    const m = streakBase.createInstance('wv streak');
    m.isVisible = false;
    return {
      m,
      angle: (i / (lite ? 8 : 16)) * Math.PI * 2 + (i % 2) * 0.2,
      len: 0.8 + (i % 3) * 0.35,
    };
  });
  let streakAge = 9;
  const streakAt = new Vector3();
  // One grid cell lights up where the ball meets the wall.
  const cellMat = lightMat('wv cell', panelTex, HEX.cyan, 0.8);
  const cellColor = cellMat.emissiveColor.clone();
  const cell = B.CreatePlane(
    'wv cell',
    { width: wallW / 6 - 0.06, height: wallH / 4 - 0.06 },
    scene,
  );
  cell.material = cellMat;
  cell.setEnabled(false);
  let cellAge = 9;
  const sparkNext = [0, 0, 0, 0];
  let serial = 0;
  let confettiSerial = 0;
  function burst(group: number, n: number, at: Vec, force: number, towardsCamera = 1, size = 1) {
    if (reducedMotion) n = Math.ceil(n / 3);
    if (lite) n = Math.ceil(n / 2);
    const pool = sparks[group]!;
    for (let i = 0; i < n; i++) {
      const p = pool[sparkNext[group]!]!;
      sparkNext[group] = (sparkNext[group]! + 1) % pool.length;
      const a = serial++ * 2.399;
      const b = (serial * 0.731) % 1;
      p.size = size;
      p.x = at.x;
      p.y = at.y;
      p.z = at.z;
      p.dx = Math.cos(a) * force * (0.4 + b);
      p.dy = Math.sin(a) * force * (0.4 + b) + force * 0.3;
      p.dz = -force * 0.5 * towardsCamera * (0.3 + b);
      p.age = 0;
      p.life = 0.45 + b * 0.4;
    }
  }

  const hero = volleyPlayer(stage, null, looks.person ?? null);
  let punch = 0,
    camY = 0,
    missAt = -10;
  let clock = 0,
    camX = 0,
    shake = 0,
    excite = 0,
    neon = 0,
    joyAt = -10;
  const look = new Vector3();

  function signal(effect: Effect, at?: Vec) {
    // Each flight draws its own trail, from the hands outwards.
    if (effect === 'hit' || effect === 'perfect' || effect === 'smash') trail.clear();
    if (!at) {
      if (effect === 'combo' || effect === 'level') excite = 1;
      if (effect === 'combo') joyAt = clock;
      return;
    }
    switch (effect) {
      case 'wall': {
        flashAge = 0;
        flashBig = false;
        flash.position.set(at.x, at.y, wallZ - 0.06);
        wallGlowAge = 0;
        wallGlowBig = smashed;
        wallGlow.mesh.position.set(at.x, at.y, wallZ - 0.02);
        wallGlow.m.emissiveColor.copyFrom(smashed ? trailColors.smash : trailColors.normal);
        if (smashed) {
          rippleAge = 0;
          ripple.position.set(at.x, at.y, wallZ - 0.05);
          burst(2, 24, at, 5);
          burst(0, 12, at, 3.5);
          shake = reducedMotion ? 0 : 0.17;
          excite = Math.max(excite, 0.7);
        } else burst(1, 8, at, 2.2);
        smashed = false;
        squashAge = 0;
        // Light the grid cell that was hit.
        const cw = wallW / 6,
          ch = wallH / 4;
        const ci = Math.max(0, Math.min(5, Math.floor((at.x + wallW / 2) / cw)));
        const cj = Math.max(0, Math.min(3, Math.floor((at.y - wallY) / ch)));
        cell.position.set(-wallW / 2 + (ci + 0.5) * cw, wallY + (cj + 0.5) * ch, wallZ - 0.01);
        cellMat.emissiveColor.copyFrom(wallGlowBig ? trailColors.smash : cellColor);
        cellAge = 0;
        break;
      }
      case 'coconut':
        burst(2, 26, at, 3.6);
        burst(0, 10, at, 2.6);
        excite = 1;
        break;
      case 'balloon':
        for (const group of [0, 1, 2, 3]) burst(group, 12, at, 3);
        excite = 1;
        break;
      case 'firework':
        // One big flower of sparks over the wall, slowly raining down.
        for (const group of [0, 1, 2, 3]) burst(group, 40, at, 5.5, 1, 2);
        streakAge = 0;
        streakAt.set(at.x, at.y, wallZ - 0.08);
        excite = 1;
        joyAt = clock;
        break;
      case 'target':
      case 'gold':
        flashAge = 0;
        flashBig = true;
        flash.position.set(at.x, at.y, wallZ - 0.06);
        burst(effect === 'gold' ? 0 : 3, 40, at, 5);
        burst(0, 18, at, 3.5);
        streakAge = 0;
        streakAt.set(at.x, at.y, wallZ - 0.08);
        excite = 1;
        joyAt = clock;
        punch = reducedMotion ? 0 : 1;
        break;
      case 'smash':
        burst(2, 22, at, 3.4, -1);
        shake = reducedMotion ? 0 : 0.2;
        smashed = true;
        shockAge = 0;
        punch = reducedMotion ? 0 : 0.7;
        squashAge = 0;
        break;
      case 'perfect':
        burst(0, 16, at, 2.6, -1);
        squashAge = 0;
        excite = Math.max(excite, 0.5);
        break;
      case 'hit':
        burst(1, 8, at, 2, -1);
        break;
      case 'miss':
        shake = reducedMotion ? 0 : 0.06;
        missAt = clock;
        break;
    }
  }

  // ---- The dance: soft coloured pools of light glide over the floor. Nothing blinks: colours and
  // brightness only drift, in time with the music.
  const discoColors = ['#ff3d8b', '#ffc531', '#2ec4ff', '#39ff6a', '#9347ff'].map((h) =>
    Color3.FromHexString(h),
  );
  const disco = discoColors.slice(0, lite ? 3 : 5).map((color, i) => {
    const light = softLight('wv disco ' + i);
    light.mesh.rotation.x = Math.PI / 2;
    light.m.emissiveColor.copyFrom(color);
    light.mesh.setEnabled(false);
    return light;
  });
  /** 0 the game's view .. 1 the dance's: closer, from the front. */
  let floorShow = 0;
  function drawDisco(dance: DanceView | null) {
    const beat = dance?.beat ?? clock * 2;
    // The hall dims, so the coloured lights show.
    hall.dim(1 - 0.6 * ease(floorShow));
    disco.forEach((light, i) => {
      light.mesh.setEnabled(floorShow > 0.01);
      const a = (i / disco.length) * Math.PI * 2 + (reducedMotion ? 0 : beat * 0.2);
      light.mesh.position.set(camX + Math.cos(a) * 2.3, 0.016 + i * 0.001, 0.7 + Math.sin(a) * 1.5);
      light.mesh.scaling.setAll(3.4);
      const swell = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin((beat / 2 + i) * Math.PI);
      light.m.alpha = floorShow * (0.6 + 0.3 * swell);
    });
  }

  function draw(
    r: Rally,
    dt: number,
    pose: PoseRead,
    player: BodyState | null,
    preview = false,
    dance: DanceView | null = null,
  ) {
    clock += dt;
    floorShow = Math.max(0, Math.min(1, floorShow + (dance ? dt : -dt) / 0.8));
    if (dance) excite = Math.max(excite, 0.45 + 0.55 * dance.energy);
    const standX = dance ? dance.x : r.x;
    hall.mirror(spare());
    excite = Math.max(0, excite - dt * 0.5);
    people.draw(clock, Math.max(0.15, excite));
    // Camera behind and above the player; it keeps the whole wall in view on any screen shape.
    const aspect = stage.engine.getAspectRatio(camera);
    if (aspect < 16 / 9) {
      camera.fovMode = Camera.FOVMODE_HORIZONTAL_FIXED;
      camera.fov = 1.2;
    } else {
      camera.fovMode = Camera.FOVMODE_VERTICAL_FIXED;
      camera.fov = 0.75;
    }
    camX += (standX * (dance ? 0.75 : 0.3) - camX) * (1 - Math.exp(-dt * 3));
    // The view drifts up a little with a high ball, so its arc stays on screen.
    const lift = reducedMotion ? 0 : Math.max(0, Math.min(0.8, (r.ball.y - 4.2) * 0.35));
    camY += (lift - camY) * (1 - Math.exp(-dt * 2.5));
    shake = Math.max(0, shake - dt * 0.6);
    punch = Math.max(0, punch - dt * 2.2);
    // Hits are felt: a short tremble in two directions that dies away smoothly.
    const jolt = shake * Math.sin(clock * 70);
    const joltY = shake * 0.7 * Math.cos(clock * 53);
    // Between rounds the card covers the left side, so the player stands to the right of it.
    const aside = preview && aspect > 1.2 ? -2.6 : 0;
    const intro = aside + (preview && !reducedMotion ? Math.sin(clock * 0.25) * 0.5 : 0);
    camera.position.set(camX + intro + jolt, eye.y + camY * 0.4 + joltY, eye.z + punch * 0.5);
    look.set(camX * 0.4 + intro * 0.9, 0.7 + camY, wallZ);
    if (floorShow > 0) {
      const k = ease(floorShow);
      look.set(look.x + (camX - look.x) * k, look.y + (1.12 - look.y) * k, look.z * (1 - k));
      camera.position.set(
        camera.position.x + (camX - camera.position.x) * k,
        camera.position.y + (1.5 - camera.position.y) * k,
        camera.position.z + (-4.7 - camera.position.z) * k,
      );
    }
    camera.setTarget(look);
    drawDisco(dance);
    camera.fov *= 1 - 0.05 * Math.sin(Math.min(1, punch) * Math.PI * 0.5);

    // Ball and trail.
    const showBall = !preview && !dance;
    // The page shows the name itself between rounds; the sign would only repeat it.
    hall.sign.setEnabled(!preview);
    ball.setEnabled(showBall);
    ball.position.set(r.ball.x, r.ball.y, r.ball.z);
    // Spin rolls around the axis across the flight, faster for a smash.
    const v = r.velocity;
    const speed = Math.hypot(v.x, v.y, v.z);
    if (speed > 0.1 && dt > 0) {
      spinAxis.set(v.z, 0, -v.x);
      if (spinAxis.lengthSquared() < 1e-4) spinAxis.set(1, 0, 0);
      spinAxis.normalize();
      const turn = speed * dt * (r.lastShot === 'smash' && r.phase === 'outgoing' ? 4.5 : 2.4);
      Quaternion.RotationAxisToRef(spinAxis, turn, spinQ);
      spinQ.multiplyToRef(ball.rotationQuaternion!, ball.rotationQuaternion!);
    }
    // A quick squash on contact.
    squashAge += dt;
    const sq = squashAge < 0.14 ? Math.sin((squashAge / 0.14) * Math.PI) * 0.22 : 0;
    // Drawn a little larger towards the wall, where a true-size ball is only a dot on a TV.
    // A waiting ball is not left hanging on the wall: its place glows, and it pops out just before
    // it is thrown.
    const out = r.phase === 'serve' ? ease(1 - r.timeToServe / popTime) : 1;
    const size = (1.12 + 0.5 * clamp01(r.ball.z / wallZ)) * Math.max(0.001, out);
    ball.scaling.set(size * (1 + sq * 0.5), size * (1 + sq * 0.5), size * (1 - sq));
    const party = r.party;
    if (!warmed && clock > 0.5) {
      warmed = true;
      warm();
    }
    // A ball whose picture is still on its way looks like the usual one: without it Babylon would
    // not draw the ball at all.
    const own = party && partyTex[party];
    ballMat.diffuseTexture = own?.isReady() ? own : ballTex;
    const floating = party === 'balloon';
    // Party balls are a little larger, to be seen from the sofa.
    if (party) ball.scaling.scaleInPlace(1.18);
    if (floating) {
      // A balloon does not spin, it rocks a little.
      const rock = Math.sin(clock * 3) * 0.18;
      ball.scaling.y *= 1.15;
      Quaternion.RotationYawPitchRollToRef(0, 0, rock, ball.rotationQuaternion!);
      const drop = ballRadius * ball.scaling.y + 0.03 * size;
      knot.position.set(
        r.ball.x + Math.sin(rock) * drop,
        r.ball.y - Math.cos(rock) * drop,
        r.ball.z,
      );
      knot.rotation.z = rock;
      knot.scaling.setAll(size);
    }
    knot.setEnabled(floating && showBall);
    const serving = r.phase === 'serve';
    const smashing = r.phase === 'outgoing' && r.lastShot === 'smash';
    const pulse = 0.5 + 0.5 * Math.sin(clock * 10);
    const glow = serving && !reducedMotion ? ballGlow + 0.3 * pulse : ballGlow;
    if (smashing) ballMat.emissiveColor.set(1, 0.72, 0.4);
    else ballMat.emissiveColor.setAll(glow);
    const color = smashing
      ? trailColors.smash
      : party
        ? trailColors.party
        : r.phase === 'outgoing' && r.lastPerfect
          ? trailColors.perfect
          : trailColors.normal;
    halo.setEnabled(showBall);
    // Just behind the ball as the camera sees it.
    look.copyFrom(ball.position).subtractInPlace(camera.position).normalize();
    halo.position.copyFrom(ball.position).addInPlace(look.scaleInPlace(ballRadius));
    // It turns gold when it is time to play the ball.
    const due = r.phase === 'incoming' && r.timeToContact < 0.45;
    halo.scaling.setAll(
      serving
        ? 0.55 + 0.35 * pulse * (reducedMotion ? 0 : 1) + 0.5 * out
        : size * (smashing ? 1.35 : due ? 1.25 : 1),
    );
    haloMat.emissiveColor.copyFrom(due ? trailColors.perfect : color);
    if (serving || !showBall || r.phase === 'missed') trail.clear();
    else
      trail.draw(dt, r.ball, {
        color,
        // Most flights go straight away from the camera, so only a long trail shows behind the ball.
        life: smashing ? 0.75 : 0.45 + Math.min(0.25, speed * 0.025),
        width: ballRadius * 2 * size * (smashing ? 1.8 : 1.4),
        strength: smashing ? 1 : 0.85,
      });
    // A smash sheds sparks all the way to the wall.
    if ((smashing || (party === 'firework' && !serving)) && showBall && dt > 0) {
      smashSpark += dt;
      if (smashSpark > 0.035) {
        smashSpark = 0;
        burst(smashing ? 2 : 0, 1, r.ball, 0.8);
      }
    }
    ballShadow.position.set(r.ball.x, 0.015, r.ball.z);
    const hgt = Math.max(0, r.ball.y);
    ballShadow.scaling.setAll(1 + hgt * 0.35);
    ballShadowMat.alpha = Math.max(0.08, 0.45 - hgt * 0.06);

    // The glowing ball lights the floor below it, wider and weaker from higher up.
    pool.mesh.setEnabled(showBall);
    pool.mesh.position.set(r.ball.x, 0.014, r.ball.z);
    pool.mesh.scaling.setAll(2 + hgt * 0.5);
    pool.m.emissiveColor.copyFrom(haloMat.emissiveColor);
    pool.m.alpha = Math.max(0.1, 0.5 - hgt * 0.08);
    wallGlowAge += dt;
    const glowLife = wallGlowBig ? 0.6 : 0.35;
    wallGlow.mesh.setEnabled(wallGlowAge < glowLife);
    if (wallGlowAge < glowLife) {
      const k = wallGlowAge / glowLife;
      wallGlow.mesh.scaling.setAll((wallGlowBig ? 5 : 2.4) * (0.7 + 0.5 * k));
      wallGlow.m.alpha = (wallGlowBig ? 0.8 : 0.5) * (1 - k);
    }
    // The light strips brighten with the crowd, slowly enough never to flicker.
    neon += (excite - neon) * (1 - Math.exp(-dt * 4));
    hall.neon(reducedMotion ? 1.05 : 1 + 0.25 * neon);

    // Where the ball will arrive.
    const showMarker = !preview && !dance && (r.phase === 'incoming' || r.phase === 'serve');
    marker.setEnabled(showMarker);
    if (showMarker) {
      const soon = r.phase === 'incoming' ? clamp01(1 - r.timeToContact / 1.6) : 0;
      marker.position.set(r.arrival.x, 0.02, contactZ);
      const pulse = 1 + 0.08 * Math.sin(clock * 9);
      marker.scaling.set(pulse * (1.15 - 0.3 * soon), 1, pulse * (1.15 - 0.3 * soon));
      markerMat.emissiveColor.copyFrom(soon > 0.6 ? markerColors.near : markerColors.far);
    }

    // Targets.
    const live = dance ? [] : r.targets;
    for (const ring of rings) {
      const t = live.find((x) => x.id === ring.id);
      if (!t) ring.id = -1;
    }
    for (const t of live) {
      let ring = rings.find((x) => x.id === t.id);
      if (!ring) {
        ring = rings.find((x) => x.id === -1);
        if (!ring) continue;
        ring.id = t.id;
        ring.mesh.material = ringMats[colorOf(t.id, t.gold)]!;
      }
      ring.mesh.setEnabled(true);
      ring.mesh.position.set(t.x, t.y, wallZ - 0.04);
      const grow = ease(t.age / 0.35);
      const pulse = reducedMotion ? 1 : 1 + 0.06 * Math.sin(clock * 5 + t.id);
      const pop = t.hitAge === null ? 1 : 1 + t.hitAge * 2.5;
      ring.mesh.scaling.setAll(t.r * 2 * grow * pulse * pop);
      ring.mesh.visibility = t.hitAge === null ? 1 : Math.max(0, 1 - t.hitAge / 0.5);
    }
    for (const ring of rings) if (ring.id === -1) ring.mesh.setEnabled(false);

    // Wall flash.
    flashAge += dt;
    const life = flashBig ? 0.55 : 0.3;
    flash.setEnabled(flashAge < life);
    if (flashAge < life) {
      const k = flashAge / life;
      flash.scaling.setAll((flashBig ? 0.6 : 0.3) + k * (flashBig ? 2.4 : 1.2));
      flash.visibility = 1 - k;
    }
    shockAge += dt;
    shock.setEnabled(shockAge < 0.45);
    if (shockAge < 0.45) {
      const k = shockAge / 0.45;
      const s = 0.8 + ease(k) * 4.2;
      shock.position.set(r.x, 0.05, 0);
      shock.scaling.set(s, 1, s);
      shock.visibility = 1 - k;
    }
    rippleAge += dt;
    ripple.setEnabled(rippleAge < 0.6);
    if (rippleAge < 0.6) {
      const k = rippleAge / 0.6;
      ripple.scaling.setAll(0.6 + ease(k) * 4.4);
      ripple.visibility = (1 - k) * 0.9;
    }
    for (const group of sparks)
      for (const p of group) {
        p.age += dt;
        p.m.isVisible = p.age < p.life;
        if (!p.m.isVisible) continue;
        p.m.position.set(
          p.x + p.dx * p.age,
          p.y + p.dy * p.age - 4 * p.age * p.age,
          p.z + p.dz * p.age,
        );
        const s = 0.07 * p.size * (1 - p.age / p.life);
        p.m.scaling.setAll(s);
      }

    streakAge += dt;
    const streakLife = 0.4;
    for (const st of streaks) {
      st.m.isVisible = streakAge < streakLife;
      if (!st.m.isVisible) continue;
      const k = streakAge / streakLife;
      const reach = 0.5 + ease(k) * 1.9 * st.len;
      st.m.position.set(
        streakAt.x + Math.cos(st.angle) * reach,
        streakAt.y + Math.sin(st.angle) * reach,
        streakAt.z,
      );
      st.m.rotation.z = st.angle - Math.PI / 2;
      st.m.scaling.set(1 - k * 0.6, st.len * (1 - k) * 1.4, 1);
    }
    for (const p of panelGlow) {
      const k = reducedMotion ? 0.22 : 0.14 + 0.12 * (0.5 + 0.5 * Math.sin(clock * 0.9 + p.phase));
      p.m.emissiveColor.copyFrom(p.base).scaleInPlace(k);
    }
    cellAge += dt;
    cell.setEnabled(cellAge < 0.45);
    if (cellAge < 0.45) cell.visibility = 1 - cellAge / 0.45;

    const coming: { shot: Shot | null; in: number } =
      r.phase === 'incoming'
        ? { shot: r.cue?.shot ?? null, in: r.timeToContact }
        : { shot: null, in: Infinity };
    hero.update({
      dt,
      clock,
      x: standX,
      ball: r.ball,
      last:
        r.timeToStrike !== null
          ? { shot: r.armed!.shot, age: -r.timeToStrike }
          : { shot: r.lastShot, age: r.time - r.lastShotTime },
      held: pose,
      player,
      facing: !!dance,
      coming,
      missAge: clock - missAt,
      cheerAge: clock - joyAt,
      celebrate: preview && r.phase === 'over',
    });
  }

  // The floor's shine is painted; a live mirror for what moves needs power to spare.
  hall.moving = [ball, ...rings.map((r) => r.mesh), ...hero.meshes];
  const spare = () => stage.hasSparePower?.() ?? false;

  return {
    draw,
    signal,
    hands: hero.hands,
    wear: hero.wear,
    /** Confetti over the dancer, scattered by seed so each shower differs. */
    confetti(x: number, big: boolean) {
      const points = scatter(0xc0ffee + confettiSerial++, big ? 8 : 4, 2.4, 1.2);
      points.forEach((point, i) =>
        burst(i % 4, big ? 15 : 10, { x: x + point.x, y: 2.4, z: 0.3 + point.z }, big ? 4 : 3),
      );
      excite = 1;
    },
    reset() {
      flashAge = wallGlowAge = shockAge = rippleAge = 9;
      smashed = false;
      excite = 0;
      shake = 0;
      trail.clear();
      for (const group of sparks) for (const p of group) p.age = 9;
    },
  };
}
