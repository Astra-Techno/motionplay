/** The place: an alien planet at dusk that rushes towards the player, with a track through hills. */
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Scene } from '@babylonjs/core/scene';
import { loadModel, type Game } from '@mp/game-kit';
import bush from './assets/bush.glb?url';
import dome from './assets/dome.glb?url';
import grass from './assets/grass.glb?url';
import house from './assets/house.glb?url';
import moon from './assets/moon.glb?url';
import planetCoral from './assets/planet-coral.glb?url';
import planetRing from './assets/planet-ring.glb?url';
import plantLamp from './assets/plant-lamp.glb?url';
import rock from './assets/rock.glb?url';
import rockPeak from './assets/rock-peak.glb?url';
import rockSmall from './assets/rock-small.glb?url';
import rockTall from './assets/rock-tall.glb?url';
import rover from './assets/rover.glb?url';
import treeCloud from './assets/tree-cloud.glb?url';
import treeCoil from './assets/tree-coil.glb?url';
import treeLamp from './assets/tree-lamp.glb?url';
import treeLava from './assets/tree-lava.glb?url';
import treeSwirl from './assets/tree-swirl.glb?url';

export const GROUND_Y = -3;
export const LANE_WIDTH = 3;
const TRACK = LANE_WIDTH * 3 + 0.6;
const HORIZON = new Color3(1, 0.5, 0.42);
/** The hills repeat after this length, so the same ground can move for ever. */
const PERIOD = 60;
const NEAR = -16;
const FAR = 150;
const TILE = 6;

/** What stands beside the track: how many, how far from the middle, and how big. */
const PROPS: readonly (readonly [
  url: string,
  count: number,
  from: number,
  to: number,
  scale: number,
])[] = [
  [treeCloud, 7, 8.5, 22, 1.15],
  [treeCoil, 7, 8, 22, 1.1],
  [treeSwirl, 7, 9, 24, 1.05],
  [treeLamp, 6, 7.5, 16, 1.1],
  [treeLava, 5, 8, 18, 1.2],
  [rockPeak, 5, 16, 34, 1.3],
  [rockTall, 5, 15, 32, 1.3],
  [rock, 6, 8, 16, 0.8],
  [rockSmall, 8, 7, 14, 0.6],
  [bush, 10, 6.6, 14, 0.8],
  [plantLamp, 8, 6.6, 12, 0.8],
  [grass, 26, 6, 14, 0.8],
  [dome, 2, 16, 20, 1.3],
  [house, 2, 14, 18, 1.2],
  [rover, 2, 11, 14, 0.8],
];

export interface World {
  /** Moves everything by this many units towards the player. */
  advance(units: number): void;
  /** Short shake of the view after a hit (none with reduced motion). */
  shake(): void;
}

/** Height of the ground: flat on the track, hills beside it. Repeats every PERIOD along z. */
function hill(x: number, z: number): number {
  const side = Math.max(0, Math.abs(x) - TRACK / 2 - 2);
  const w = (Math.PI * 2) / PERIOD;
  const wave =
    1.6 +
    Math.sin(z * w * 2 + x * 0.21) +
    0.7 * Math.sin(z * w * 3 - x * 0.37 + 2) +
    0.35 * Math.sin(z * w * 7 + x * 0.9);
  return Math.max(0, wave) * Math.min(1, side / 9) * (1 + side * 0.035);
}

function createSky(game: Game): void {
  const { scene } = game;
  const sky = MeshBuilder.CreateSphere(
    'sky',
    { diameter: 600, segments: 24, sideOrientation: 1 },
    scene,
  );
  const paint = new DynamicTexture('sky', { width: 16, height: 1024 }, scene, true);
  const g = paint.getContext();
  const fade = g.createLinearGradient(0, 0, 0, 1024);
  for (const [at, color] of [
    [0, '#120b3a'],
    [0.425, '#1d1152'],
    [0.448, '#4b2188'],
    [0.467, '#a83a96'],
    [0.485, '#f0648a'],
    [0.5, '#ff8f7a'],
    [1, '#ff8f7a'],
  ] as const)
    fade.addColorStop(at, color);
  g.fillStyle = fade;
  g.fillRect(0, 0, 16, 1024);
  paint.update(false); // the sky ball is painted from the bottom up
  const mat = new StandardMaterial('sky', scene);
  mat.emissiveTexture = paint;
  mat.disableLighting = true;
  sky.material = mat;
  sky.applyFog = false;
  sky.isPickable = false;

  const star = MeshBuilder.CreateSphere('star', { diameter: 1, segments: 3 }, scene);
  const starMat = new StandardMaterial('star', scene);
  starMat.emissiveColor = new Color3(1, 0.95, 1);
  starMat.disableLighting = true;
  star.material = starMat;
  star.applyFog = false;
  star.isVisible = false;
  for (let i = 0; i < 130; i++) {
    const s = star.createInstance(`star-${i}`);
    s.position.set((game.random() - 0.5) * 400, 34 + game.random() * 45, 275);
    s.scaling.setAll(0.25 + game.random() ** 3);
  }
}

function createGround(scene: Scene): Mesh {
  const ground = MeshBuilder.CreateGround(
    'ground',
    { width: 110, height: PERIOD * 4, subdivisionsX: 56, subdivisionsY: 120, updatable: true },
    scene,
  );
  const at = ground.getVerticesData(VertexBuffer.PositionKind)!;
  for (let i = 0; i < at.length; i += 3) at[i + 1] = hill(at[i]!, at[i + 2]!);
  ground.setVerticesData(VertexBuffer.PositionKind, at);
  // One colour per face gives the cut-paper look of the models.
  ground.convertToFlatShadedMesh();
  const flat = ground.getVerticesData(VertexBuffer.PositionKind)!;
  const low = new Color3(0.36, 0.13, 0.42).toLinearSpace();
  const high = new Color3(0.95, 0.42, 0.5).toLinearSpace();
  const colors: number[] = [];
  for (let i = 0; i < flat.length; i += 9) {
    const x = (flat[i]! + flat[i + 3]! + flat[i + 6]!) / 3;
    const y = (flat[i + 1]! + flat[i + 4]! + flat[i + 7]!) / 3;
    const z = (flat[i + 2]! + flat[i + 5]! + flat[i + 8]!) / 3;
    const grain = 0.07 * Math.sin(x * 12.9 + Math.round(((z % PERIOD) + PERIOD) % PERIOD) * 78.2);
    const c = Color3.Lerp(low, high, Math.min(1, Math.max(0, y / 5 + 0.12 + grain)));
    for (let n = 0; n < 3; n++) colors.push(c.r, c.g, c.b, 1);
  }
  ground.setVerticesData(VertexBuffer.ColorKind, colors);
  const mat = new PBRMaterial('ground', scene);
  mat.metallic = 0;
  mat.roughness = 0.95;
  ground.material = mat;
  ground.receiveShadows = true;
  ground.position.y = GROUND_Y;
  return ground;
}

/** Dark plates with glowing lines between the lanes. */
function createTrack(scene: Scene): Texture {
  const size = 512;
  const paint = (name: string, draw: (g: CanvasRenderingContext2D) => void): DynamicTexture => {
    const t = new DynamicTexture(name, size, scene, true);
    draw(t.getContext() as unknown as CanvasRenderingContext2D);
    t.update();
    t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
    t.anisotropicFilteringLevel = 16;
    t.vScale = (FAR - NEAR) / TILE;
    return t;
  };
  const lane = size / 3;
  const plates = paint('track', (g) => {
    for (let x = 0; x < 3; x++)
      for (let y = 0; y < 2; y++) {
        g.fillStyle = '#1b1838';
        g.fillRect(x * lane, (y * size) / 2, lane, size / 2);
        g.fillStyle = (x + y) % 2 ? '#3a356b' : '#423c78';
        g.beginPath();
        g.roundRect(x * lane + 5, (y * size) / 2 + 5, lane - 10, size / 2 - 10, 18);
        g.fill();
      }
  });
  const lines = paint('track-lines', (g) => {
    g.fillStyle = '#000000';
    g.fillRect(0, 0, size, size);
    g.fillStyle = '#35e6ff';
    g.fillRect(0, 0, 9, size);
    g.fillRect(size - 9, 0, 9, size);
    for (const x of [lane, lane * 2]) g.fillRect(x - 4, size * 0.2, 8, size * 0.6);
  });
  const track = MeshBuilder.CreateGround('track', { width: TRACK, height: FAR - NEAR }, scene);
  track.position.set(0, GROUND_Y + 0.06, (FAR + NEAR) / 2);
  const mat = new PBRMaterial('track', scene);
  mat.albedoTexture = plates;
  mat.emissiveTexture = lines;
  mat.emissiveColor = new Color3(0.9, 0.9, 0.9);
  mat.metallic = 0;
  mat.roughness = 0.6;
  track.material = mat;
  track.receiveShadows = true;
  return lines;
}

export async function createWorld(game: Game): Promise<World> {
  const { scene, stage } = game;
  stage.usePerspective();
  stage.camera.maxZ = 700;
  stage.camera.position.set(0, 2.6, -11.5);
  stage.camera.setTarget(new Vector3(0, 0.3, 4));

  const look = scene.imageProcessingConfiguration;
  look.contrast = 1.25;
  look.exposure = 1.1;
  look.vignetteEnabled = true;
  look.vignetteWeight = 1.6;
  look.vignetteColor = new Color4(0.06, 0, 0.12, 0);

  scene.clearColor = new Color4(HORIZON.r, HORIZON.g, HORIZON.b, 1);
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogColor = HORIZON;
  scene.fogStart = 45;
  scene.fogEnd = 150;

  // Low warm sun from behind the hills, so every shape gets a bright edge.
  const rim = new DirectionalLight('rim', new Vector3(-0.35, -0.45, -1), scene);
  rim.diffuse = new Color3(1, 0.6, 0.45);
  rim.intensity = 2.2;
  stage.keyLight.diffuse = new Color3(1, 0.93, 0.85);
  stage.keyLight.intensity = 2.4;

  createSky(game);
  const ground = createGround(scene);
  const lines = createTrack(scene);
  const plates = scene.getTextureByName('track') as Texture;

  const models = await Promise.all(PROPS.map(([url]) => loadModel(scene, url)));
  const props: { readonly mesh: InstancedMesh; readonly url: string }[] = [];
  const place = (mesh: InstancedMesh, [, , from, to, scale]: (typeof PROPS)[number]): void => {
    const x = (from + (to - from) * game.random()) * (game.random() < 0.5 ? -1 : 1);
    mesh.position.x = x;
    mesh.scaling.setAll(scale * (0.75 + 0.5 * game.random()));
    mesh.rotation.y = game.random() * Math.PI * 2;
  };
  let offset = 0;
  const settle = (mesh: InstancedMesh): void => {
    // Slightly sunk in, so nothing floats on a slope.
    mesh.position.y = GROUND_Y + hill(mesh.position.x, mesh.position.z + offset) - 0.12;
  };
  for (const [i, prop] of PROPS.entries()) {
    const [url, count] = prop;
    for (let n = 0; n < count; n++) {
      const mesh = models[i]!.createInstance(`prop-${i}-${n}`);
      place(mesh, prop);
      mesh.position.z = NEAR + ((n + game.random() * 0.8) / count) * (FAR - NEAR);
      settle(mesh);
      props.push({ mesh, url });
    }
  }

  const far = async (url: string, x: number, y: number, z: number, scale: number) => {
    const p = await loadModel(scene, url);
    p.isVisible = true;
    p.position.set(x, y, z);
    p.scaling.setAll(scale);
    p.applyFog = false;
    return p;
  };
  const [ring, coral, small] = await Promise.all([
    far(planetRing, 66, 33, 230, 11),
    far(planetCoral, -92, 40, 260, 7),
    far(moon, -28, 47, 250, 3),
  ]);
  ring.rotation.set(0.35, 0.3, 0.4);

  const base = stage.camera.position.clone();
  let shakeMs = 0;
  game.onAnyFrame((dtMs) => {
    if (!stage.reducedMotion) {
      ring.rotation.y += dtMs * 0.00004;
      coral.rotation.y += dtMs * 0.00006;
      small.rotation.y += dtMs * 0.0001;
    }
    if (shakeMs <= 0) return;
    shakeMs = Math.max(0, shakeMs - dtMs);
    const size = (shakeMs / 350) * 0.22;
    stage.camera.position.x = base.x + Math.sin(shakeMs / 18) * size;
    stage.camera.position.y = base.y + Math.cos(shakeMs / 23) * size * 0.6;
    if (shakeMs === 0) stage.camera.position.copyFrom(base);
  });

  const byUrl = new Map(PROPS.map((p) => [p[0], p]));
  const advance = (units: number): void => {
    offset = (offset + units) % PERIOD;
    ground.position.z = PERIOD - offset;
    lines.vOffset = plates.vOffset = (lines.vOffset + units / TILE) % 1;
    for (const { mesh, url } of props) {
      mesh.position.z -= units;
      if (mesh.position.z > NEAR) continue;
      mesh.position.z += FAR - NEAR;
      place(mesh, byUrl.get(url)!);
      settle(mesh);
    }
  };
  advance(0);
  return {
    advance,
    shake(): void {
      if (!stage.reducedMotion) shakeMs = 350;
    },
  };
}
