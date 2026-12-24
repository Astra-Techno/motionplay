/**
 * The training arena: wooden floor with a blue court, the rebound wall with its glowing grid,
 * yellow frame and sign, MotionPlay banners, neon strips, a small crowd, the ball with its trail,
 * the wall targets and the hit effects. Built once; `draw` places everything for a frame.
 */
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { BodyState, Stage } from '@mp/game-kit';
import { ballRadius, contactZ, wallZ, type Effect, type Rally, type Vec } from './rally';
import { volleyPlayer } from './player';
import type { PoseRead } from './poses';

const HEX = {
  navy: '#0c1638',
  orange: '#ff6a13',
  blue: '#1e8bff',
  cyan: '#3fd8ff',
  green: '#39ff6a',
  gold: '#ffc531',
  court: '#2f63ff',
};
const DISPLAY_FONT = "'Lilita One', 'Arial Black', Impact, sans-serif";
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => clamp01(v) ** 2 * (3 - 2 * clamp01(v));

type Ctx = CanvasRenderingContext2D;
function canvasTexture(
  stage: Stage,
  name: string,
  width: number,
  height: number,
  paint: (ctx: Ctx, w: number, h: number) => void,
  alpha = false,
) {
  const tex = new DynamicTexture(name, { width, height }, stage.scene, true);
  tex.hasAlpha = alpha;
  const draw = () => {
    const ctx = tex.getContext() as unknown as Ctx;
    ctx.clearRect(0, 0, width, height);
    paint(ctx, width, height);
    tex.update();
  };
  draw();
  // Text uses the game's display font once the page has it.
  void document.fonts?.ready.then(draw).catch(() => {});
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

export function arena(stage: Stage) {
  const { scene, camera, keyLight, reducedMotion } = stage;
  const lite = stage.isLowDetail();
  stage.usePerspective();
  scene.clearColor.set(0.05, 0.07, 0.17, 1);
  const fill = scene.getLightByName('fill');
  if (fill) {
    fill.intensity = 0.78;
    fill.diffuse.set(0.82, 0.86, 1);
  }
  keyLight.direction.set(0.25, -1, 0.45);
  keyLight.position.set(-3, 12, -6);
  keyLight.intensity = 0.95;
  keyLight.diffuse.set(1, 0.95, 0.88);
  stage.shadows.bias = 0.001;

  // ---- Floor: polished wood with a blue court and lines.
  const wood = canvasTexture(stage, 'wv wood', 512, 512, (ctx, w, h) => {
    const planks = 8;
    for (let i = 0; i < planks; i++) {
      const shade = 150 + ((i * 37) % 5) * 9;
      ctx.fillStyle = `rgb(${shade + 55},${shade - 10},${shade - 70})`;
      ctx.fillRect((i * w) / planks, 0, w / planks, h);
      ctx.fillStyle = 'rgba(80,40,10,0.35)';
      ctx.fillRect((i * w) / planks, 0, 2, h);
      const seam = ((i * 211) % h) | 0;
      ctx.fillRect((i * w) / planks, seam, w / planks, 2);
      for (let g = 0; g < 6; g++) {
        ctx.fillStyle = `rgba(255,230,200,${0.04 + (g % 3) * 0.02})`;
        ctx.fillRect((i * w) / planks + 6 + g * 7, 0, 2, h);
      }
    }
  });
  wood.uScale = 3;
  wood.vScale = 3;
  const floorMat = new StandardMaterial('wv floor', scene);
  floorMat.diffuseTexture = wood;
  floorMat.specularColor.setAll(0.35);
  floorMat.specularPower = 48;
  floorMat.emissiveColor.set(0.12, 0.08, 0.06);
  const floor = B.CreateGround('wv floor', { width: 22, height: 26 }, scene);
  floor.position.z = 3;
  floor.material = floorMat;
  floor.receiveShadows = true;
  const courtMat = solidMat(stage, 'wv court', HEX.court, 0.42);
  courtMat.specularColor.setAll(0.4);
  courtMat.specularPower = 64;
  const court = B.CreateGround('wv court', { width: 9.4, height: 14 }, scene);
  court.position.set(0, 0.006, 3);
  court.material = courtMat;
  court.receiveShadows = true;
  const lineMat = glowMat(stage, 'wv line', '#e8f1ff', 0.95);
  const redLine = glowMat(stage, 'wv red line', '#ff4d4d', 0.95);
  const line = (w: number, d: number, x: number, z: number, m = lineMat) => {
    const l = B.CreateBox('wv line', { width: w, height: 0.01, depth: d }, scene);
    l.position.set(x, 0.012, z);
    l.material = m;
    return l;
  };
  line(0.08, 14, -4.7, 3);
  line(0.08, 14, 4.7, 3);
  line(9.48, 0.08, 0, -4);
  line(9.4, 0.08, 0, 6.6, redLine);
  line(9.4, 0.1, 0, 9.85, redLine);
  // Glowing contact ring where the next ball arrives.
  const markerMat = glowMat(stage, 'wv marker', HEX.cyan, 1.2);
  markerMat.alpha = 0.85;
  const marker = B.CreateTorus(
    'wv marker',
    { diameter: 1.1, thickness: 0.06, tessellation: 40 },
    scene,
  );
  marker.material = markerMat;
  const markerIn = B.CreateTorus(
    'wv marker in',
    { diameter: 0.55, thickness: 0.05, tessellation: 32 },
    scene,
  );
  markerIn.material = markerMat;
  markerIn.parent = marker;

  // ---- The room.
  const roomMat = solidMat(stage, 'wv room', '#262c5a', 0.16);
  const back = B.CreatePlane('wv back wall', { width: 26, height: 14 }, scene);
  back.position.set(0, 7, 10.6);
  back.material = roomMat;
  for (const s of [-1, 1]) {
    const side = B.CreatePlane(
      'wv side wall',
      { width: 26, height: 14, sideOrientation: Mesh.DOUBLESIDE },
      scene,
    );
    side.rotation.y = (s * Math.PI) / 2;
    side.position.set(10 * s, 7, 2);
    side.material = roomMat;
  }
  const ceiling = B.CreatePlane(
    'wv ceiling',
    { width: 22, height: 26, sideOrientation: Mesh.DOUBLESIDE },
    scene,
  );
  ceiling.rotation.x = -Math.PI / 2;
  ceiling.position.set(0, 10.5, 2);
  ceiling.material = solidMat(stage, 'wv ceiling', '#11183a', 0.2);
  // Neon strips: orange on the left, cyan on the right.
  const orangeNeon = glowMat(stage, 'wv neon orange', HEX.orange, 1.1);
  const cyanNeon = glowMat(stage, 'wv neon cyan', HEX.cyan, 1.1);
  const strip = (x: number, z: number, h: number, m: StandardMaterial) => {
    const b = B.CreateBox('wv neon', { width: 0.12, height: h, depth: 0.12 }, scene);
    b.position.set(x, h / 2 + 0.3, z);
    b.material = m;
  };
  for (const [i, x] of [-9.2, -8.4, -7.6].entries()) strip(x, 10.4, 7 + i * 0.7, orangeNeon);
  for (const [i, x] of [7.6, 8.4, 9.2].entries()) strip(x, 10.4, 8.4 - i * 0.7, cyanNeon);
  for (const z of [1, 4.5, 8]) {
    strip(-9.9, z, 8, orangeNeon);
    strip(9.9, z, 8, cyanNeon);
  }
  // Ceiling light bars.
  const lightBar = glowMat(stage, 'wv light bar', '#fff6e0', 1.3);
  for (const z of [-1, 3, 7]) {
    const bar = B.CreateBox('wv ceiling light', { width: 12, height: 0.08, depth: 0.4 }, scene);
    bar.position.set(0, 10.3, z);
    bar.material = lightBar;
  }

  // ---- The rebound wall: glowing grid, yellow frame and the sign.
  const wallW = 9.6,
    wallH = 5.4,
    wallY = 0.55;
  const grid = canvasTexture(stage, 'wv wall grid', 1024, 576, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1b2678');
    g.addColorStop(1, '#2a3393');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Soft sheen in the middle.
    const r = ctx.createRadialGradient(w * 0.42, h * 0.35, 10, w * 0.42, h * 0.35, w * 0.55);
    r.addColorStop(0, 'rgba(140,170,255,0.22)');
    r.addColorStop(1, 'rgba(140,170,255,0)');
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = HEX.cyan;
    ctx.shadowColor = HEX.cyan;
    ctx.shadowBlur = 14;
    ctx.lineWidth = 7;
    for (let i = 0; i <= 6; i++) {
      const x = 4 + (i * (w - 8)) / 6;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let i = 0; i <= 4; i++) {
      const y = 4 + (i * (h - 8)) / 4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  });
  const wallMat = new StandardMaterial('wv wall', scene);
  wallMat.diffuseColor.setAll(0);
  wallMat.specularColor.setAll(0.25);
  wallMat.emissiveTexture = grid;
  const wall = B.CreatePlane('wv wall', { width: wallW, height: wallH }, scene);
  wall.position.set(0, wallY + wallH / 2, wallZ + 0.02);
  wall.material = wallMat;
  const frameMat = glowMat(stage, 'wv frame', HEX.gold, 1.05);
  const bar = (w: number, h: number, x: number, y: number) => {
    const b = B.CreateBox('wv frame', { width: w, height: h, depth: 0.2 }, scene);
    b.position.set(x, y, wallZ + 0.05);
    b.material = frameMat;
  };
  bar(wallW + 0.5, 0.25, 0, wallY + wallH + 0.12);
  bar(0.25, wallH + 0.5, -wallW / 2 - 0.12, wallY + wallH / 2);
  bar(0.25, wallH + 0.5, wallW / 2 + 0.12, wallY + wallH / 2);
  const signTex = canvasTexture(stage, 'wv sign', 1024, 192, (ctx, w, h) => {
    ctx.fillStyle = '#05060c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffe84a';
    ctx.shadowColor = '#ffe84a';
    ctx.shadowBlur = 18;
    ctx.font = `120px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WALL VOLLEY', w / 2, h / 2 + 6);
  });
  const signMat = new StandardMaterial('wv sign', scene);
  signMat.diffuseColor.setAll(0);
  signMat.emissiveTexture = signTex;
  signMat.disableLighting = true;
  const sign = B.CreatePlane('wv sign', { width: 4.6, height: 0.86 }, scene);
  sign.position.set(0, wallY + wallH + 0.78, wallZ - 0.05);
  sign.material = signMat;
  // MotionPlay banners on both sides.
  for (const [s, color] of [
    [-1, HEX.orange],
    [1, HEX.blue],
  ] as const) {
    const tex = canvasTexture(stage, 'wv banner', 192, 1024, (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(10, 0, 6, h);
      ctx.fillRect(w - 16, 0, 6, h);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#ffffff';
      ctx.font = `118px ${DISPLAY_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MOTIONPLAY', 0, 6);
      ctx.restore();
    });
    const m = new StandardMaterial('wv banner', scene);
    m.diffuseColor.setAll(0);
    m.emissiveTexture = tex;
    m.disableLighting = true;
    const banner = B.CreatePlane(
      'wv banner',
      { width: 1.05, height: 5.6, sideOrientation: Mesh.DOUBLESIDE },
      scene,
    );
    banner.position.set(s * 5.75, 0.3 + 2.8, wallZ - 0.4);
    banner.rotation.y = s * 0.12;
    banner.material = m;
  }
  // Bleachers and a small crowd on the right.
  let cheerCrowd: ((t: number, excite: number) => void) | null = null;
  if (!lite) {
    const seats = solidMat(stage, 'wv seats', '#1ab9c9', 0.25);
    for (let i = 0; i < 3; i++) {
      const step = B.CreateBox('wv bleacher', { width: 3.2, height: 0.5, depth: 7 }, scene);
      step.position.set(7.4 + i * 0.9, 0.25 + i * 0.5, 4);
      step.scaling.y = 1 + i;
      step.position.y = (0.5 * (1 + i)) / 2;
      step.material = seats;
    }
    const colors = ['#ffc531', '#ff6a13', '#2ec4ff', '#39ff6a', '#ff3d8b', '#8f7bff'];
    const fans: Mesh[] = colors.map((hex, i) => {
      const fan = B.CreateCapsule('wv fan', { radius: 0.17, height: 0.75, tessellation: 8 }, scene);
      fan.material = solidMat(stage, 'wv fan ' + i, hex, 0.2);
      fan.isVisible = false;
      return fan;
    });
    const heads = B.CreateSphere('wv fan head', { diameter: 0.24, segments: 8 }, scene);
    heads.material = solidMat(stage, 'wv fan skin', '#9a5a38', 0.1);
    heads.isVisible = false;
    const crowd: { body: InstancedMesh; head: InstancedMesh; base: number; seed: number }[] = [];
    let n = 0;
    for (let row = 0; row < 3; row++)
      for (let k = 0; k < 7; k++) {
        const x = 6.7 + row * 0.9;
        const z = 1 + k * 0.95 + (row % 2) * 0.4;
        const y = 0.5 * (row + 1) + 0.37;
        const body = fans[(n * 5) % fans.length]!.createInstance('fan');
        body.position.set(x, y, z);
        const head = heads.createInstance('fan head');
        head.position.set(x, y + 0.5, z);
        crowd.push({ body, head, base: y, seed: n++ });
      }
    cheerCrowd = (t: number, excite: number) => {
      for (const c of crowd) {
        const jump = Math.max(0, Math.sin(t * 9 + c.seed * 1.7)) * 0.18 * excite;
        c.body.position.y = c.base + jump;
        c.head.position.y = c.base + 0.5 + jump;
      }
    };
  }

  // ---- Targets on the wall: rings in orange, green or gold.
  const ringColors = [HEX.orange, HEX.green, HEX.gold];
  const ringMats = ringColors.map((hex, i) => glowMat(stage, 'wv ring ' + i, hex, 1.2));
  const discMats = ringColors.map((hex, i) => {
    const m = glowMat(stage, 'wv ring fill ' + i, hex, 0.45);
    m.alpha = 0.55;
    return m;
  });
  interface Ring {
    root: TransformNode;
    outer: Mesh;
    inner: Mesh;
    disc: Mesh;
    dot: Mesh;
    id: number;
  }
  const rings: Ring[] = Array.from({ length: 4 }, (_, i) => {
    const root = new TransformNode('wv target ' + i, scene);
    const outer = B.CreateTorus(
      'wv ring',
      { diameter: 1, thickness: 0.09, tessellation: 40 },
      scene,
    );
    outer.rotation.x = Math.PI / 2;
    outer.parent = root;
    const inner = B.CreateTorus(
      'wv ring in',
      { diameter: 0.6, thickness: 0.07, tessellation: 32 },
      scene,
    );
    inner.rotation.x = Math.PI / 2;
    inner.parent = root;
    const disc = B.CreateDisc('wv ring disc', { radius: 0.5, tessellation: 32 }, scene);
    disc.parent = root;
    disc.position.z = 0.01;
    const dot = B.CreateDisc('wv ring dot', { radius: 0.09, tessellation: 16 }, scene);
    dot.parent = root;
    dot.position.z = -0.01;
    root.setEnabled(false);
    return { root, outer, inner, disc, dot, id: -1 };
  });
  const colorOf = (id: number, gold: boolean) => (gold ? 2 : id % 2);

  // ---- The ball: a volleyball with blue and yellow panels, a trail and a floor shadow.
  const ballTex = canvasTexture(stage, 'wv ball', 512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    const bands = ['#ffd21a', '#ffffff', '#1e6bff', '#ffffff', '#ffd21a', '#ffffff'];
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = bands[i]!;
      ctx.beginPath();
      const x0 = (i * w) / 6;
      ctx.moveTo(x0, 0);
      ctx.bezierCurveTo(x0 + w / 10, h / 3, x0 - w / 14, (2 * h) / 3, x0 + w / 24, h);
      ctx.lineTo(x0 + w / 6 + w / 24, h);
      ctx.bezierCurveTo(
        x0 + w / 6 - w / 14,
        (2 * h) / 3,
        x0 + w / 6 + w / 10,
        h / 3,
        x0 + w / 6,
        0,
      );
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(30,40,90,0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 6; i++) {
      ctx.beginPath();
      const x0 = (i * w) / 6;
      ctx.moveTo(x0, 0);
      ctx.bezierCurveTo(x0 + w / 10, h / 3, x0 - w / 14, (2 * h) / 3, x0 + w / 24, h);
      ctx.stroke();
    }
  });
  const ballMat = new StandardMaterial('wv ball', scene);
  ballMat.diffuseTexture = ballTex;
  ballMat.emissiveColor.set(0.32, 0.32, 0.34);
  ballMat.specularColor.setAll(0.6);
  ballMat.specularPower = 40;
  const ball = B.CreateSphere('wv ball', { diameter: ballRadius * 2, segments: 20 }, scene);
  ball.material = ballMat;
  stage.addShadowCaster(ball);
  const trailMat = glowMat(stage, 'wv trail', '#bfe9ff', 1);
  trailMat.alpha = 0.32;
  const trailBase = B.CreateSphere('wv trail', { diameter: ballRadius * 2, segments: 8 }, scene);
  trailBase.material = trailMat;
  trailBase.isVisible = false;
  const trailCount = lite ? 5 : 10;
  const trail = Array.from({ length: trailCount }, () => trailBase.createInstance('wv trail'));
  const history: Vector3[] = Array.from({ length: trailCount * 2 }, () => new Vector3(0, -5, 0));
  const ballShadowMat = new StandardMaterial('wv ball shadow', scene);
  ballShadowMat.disableLighting = true;
  ballShadowMat.diffuseColor.setAll(0);
  ballShadowMat.emissiveColor.setAll(0);
  ballShadowMat.alpha = 0.4;
  const ballShadow = B.CreateDisc(
    'wv ball shadow',
    { radius: ballRadius * 1.1, tessellation: 20 },
    scene,
  );
  ballShadow.rotation.x = Math.PI / 2;
  ballShadow.material = ballShadowMat;

  // ---- Effects: a flash ring where the ball meets the wall, and bursts of glowing chips.
  const flashMat = glowMat(stage, 'wv flash', '#ffffff', 1.4);
  const flash = B.CreateTorus(
    'wv flash',
    { diameter: 1, thickness: 0.06, tessellation: 36 },
    scene,
  );
  flash.rotation.x = Math.PI / 2;
  flash.material = flashMat;
  flash.setEnabled(false);
  let flashAge = 9,
    flashBig = false;
  const sparks = [HEX.gold, HEX.cyan, HEX.orange, HEX.green].map((hex, i) => {
    const chip = B.CreatePolyhedron('wv spark', { type: 1, size: 1 }, scene);
    chip.material = glowMat(stage, 'wv spark ' + i, hex, 1.4);
    chip.isVisible = false;
    return Array.from({ length: lite ? 10 : 36 }, () => ({
      m: chip.createInstance('wv spark'),
      x: 0,
      y: 0,
      z: 0,
      dx: 0,
      dy: 0,
      dz: 0,
      age: 9,
      life: 1,
    }));
  });
  const sparkNext = [0, 0, 0, 0];
  let serial = 0;
  function burst(group: number, n: number, at: Vec, force: number, towardsCamera = 1) {
    if (reducedMotion) n = Math.ceil(n / 3);
    if (lite) n = Math.ceil(n / 3);
    const pool = sparks[group]!;
    for (let i = 0; i < n; i++) {
      const p = pool[sparkNext[group]!]!;
      sparkNext[group] = (sparkNext[group]! + 1) % pool.length;
      const a = serial++ * 2.399;
      const b = (serial * 0.731) % 1;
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

  const hero = volleyPlayer(stage);
  let clock = 0,
    camX = 0,
    shake = 0,
    excite = 0;
  const look = new Vector3();

  function signal(effect: Effect, at?: Vec) {
    if (!at) {
      if (effect === 'combo' || effect === 'level') excite = 1;
      return;
    }
    switch (effect) {
      case 'wall':
        flashAge = 0;
        flashBig = false;
        flash.position.set(at.x, at.y, wallZ - 0.06);
        burst(1, 8, at, 2.2);
        break;
      case 'target':
      case 'gold':
        flashAge = 0;
        flashBig = true;
        flash.position.set(at.x, at.y, wallZ - 0.06);
        burst(effect === 'gold' ? 0 : 3, 40, at, 5);
        burst(0, 18, at, 3.5);
        excite = 1;
        break;
      case 'smash':
        burst(2, 22, at, 3.4, -1);
        shake = reducedMotion ? 0 : 0.12;
        break;
      case 'perfect':
        burst(0, 16, at, 2.6, -1);
        break;
      case 'hit':
        burst(1, 8, at, 2, -1);
        break;
      case 'miss':
        shake = reducedMotion ? 0 : 0.06;
        break;
    }
  }

  function draw(r: Rally, dt: number, pose: PoseRead, player: BodyState | null, preview = false) {
    clock += dt;
    excite = Math.max(0, excite - dt * 0.5);
    cheerCrowd?.(clock, Math.max(0.15, excite));
    // Camera behind and above the player; it keeps the whole wall in view on any screen shape.
    const aspect = stage.engine.getAspectRatio(camera);
    if (aspect < 16 / 9) {
      camera.fovMode = Camera.FOVMODE_HORIZONTAL_FIXED;
      camera.fov = 1.2;
    } else {
      camera.fovMode = Camera.FOVMODE_VERTICAL_FIXED;
      camera.fov = 0.75;
    }
    camX += (r.x * 0.3 - camX) * (1 - Math.exp(-dt * 3));
    shake = Math.max(0, shake - dt * 0.6);
    const jolt = shake * Math.sin(clock * 70);
    const intro = preview && !reducedMotion ? Math.sin(clock * 0.25) * 1.2 : 0;
    camera.position.set(camX + intro + jolt, 3.2 + jolt * 0.5, -6.5);
    look.set(camX * 0.4 + intro * 0.3, 1.25, wallZ);
    camera.setTarget(look);

    // Ball and trail.
    const showBall = !preview || r.phase !== 'over';
    ball.setEnabled(showBall);
    ball.position.set(r.ball.x, r.ball.y, r.ball.z);
    ball.rotation.set(r.spin, r.spin * 0.6, 0);
    const serving = r.phase === 'serve';
    const glow = serving ? 0.32 + 0.3 * (0.5 + 0.5 * Math.sin(clock * 10)) : 0.32;
    ballMat.emissiveColor.set(glow, glow, glow + 0.02);
    const oldest = history.pop()!;
    history.unshift(oldest.set(r.ball.x, r.ball.y, r.ball.z));
    const fast = r.phase === 'outgoing' && r.lastShot === 'smash';
    trailMat.emissiveColor = Color3.FromHexString(fast ? '#ffb070' : '#bfe9ff');
    trail.forEach((t, i) => {
      const p = history[(i + 1) * 2 - 1]!;
      const moving = r.phase !== 'serve';
      t.isVisible = moving;
      t.position.copyFrom(p);
      const s = 0.9 * (1 - i / trailCount);
      t.scaling.setAll(s);
    });
    ballShadow.position.set(r.ball.x, 0.015, r.ball.z);
    const hgt = Math.max(0, r.ball.y);
    ballShadow.scaling.setAll(1 + hgt * 0.35);
    ballShadowMat.alpha = Math.max(0.08, 0.45 - hgt * 0.06);

    // Where the ball will arrive.
    const showMarker = r.phase === 'incoming' || r.phase === 'serve';
    marker.setEnabled(showMarker);
    if (showMarker) {
      const soon = r.phase === 'incoming' ? clamp01(1 - r.timeToContact / 1.6) : 0;
      marker.position.set(r.arrival.x, 0.02, contactZ);
      const pulse = 1 + 0.08 * Math.sin(clock * 9);
      marker.scaling.set(pulse * (1.15 - 0.3 * soon), 1, pulse * (1.15 - 0.3 * soon));
      markerMat.emissiveColor = Color3.FromHexString(soon > 0.6 ? HEX.gold : HEX.cyan).scale(1.2);
    }

    // Targets.
    const live = r.targets;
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
        const c = colorOf(t.id, t.gold);
        ring.outer.material = ringMats[c]!;
        ring.inner.material = ringMats[c]!;
        ring.dot.material = ringMats[c]!;
        ring.disc.material = discMats[c]!;
      }
      ring.root.setEnabled(true);
      ring.root.position.set(t.x, t.y, wallZ - 0.04);
      const grow = ease(t.age / 0.35);
      const pulse = reducedMotion ? 1 : 1 + 0.06 * Math.sin(clock * 5 + t.id);
      const pop = t.hitAge === null ? 1 : 1 + t.hitAge * 2.5;
      ring.root.scaling.setAll(t.r * 2 * grow * pulse * pop);
      const fade = t.hitAge === null ? 1 : Math.max(0, 1 - t.hitAge / 0.5);
      ring.root.getChildMeshes().forEach((m) => (m.visibility = fade));
    }
    for (const ring of rings) if (ring.id === -1) ring.root.setEnabled(false);

    // Wall flash.
    flashAge += dt;
    const life = flashBig ? 0.55 : 0.3;
    flash.setEnabled(flashAge < life);
    if (flashAge < life) {
      const k = flashAge / life;
      flash.scaling.setAll((flashBig ? 0.6 : 0.3) + k * (flashBig ? 2.4 : 1.2));
      flash.visibility = 1 - k;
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
        const s = 0.07 * (1 - p.age / p.life);
        p.m.scaling.setAll(s);
        p.m.rotation.set(p.age * 11, p.age * 7, 0);
      }

    hero.update(
      dt,
      r.x,
      { shot: r.lastShot, age: r.time - r.lastShotTime },
      pose,
      player,
      preview && r.phase === 'over',
    );
  }

  return {
    draw,
    signal,
    reset() {
      flashAge = 9;
      excite = 0;
      shake = 0;
      for (const h of history) h.set(0, -5, 0);
      for (const group of sparks) for (const p of group) p.age = 9;
    },
  };
}
