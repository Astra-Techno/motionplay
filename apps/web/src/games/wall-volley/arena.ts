/**
 * The training arena: wooden floor with a blue court, the rebound wall with its glowing grid,
 * yellow frame and sign, MotionPlay banners, neon strips, a small crowd, the ball with its trail,
 * the wall targets and the hit effects. Built once; `draw` places everything for a frame.
 */
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import { Constants } from '@babylonjs/core/Engines/constants';
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
// Instances need this module's side effect; without it createInstance throws.
import '@babylonjs/core/Meshes/instancedMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { BodyState, Stage } from '@mp/game-kit';
import { ballRadius, contactZ, wallZ, type Effect, type Rally, type Shot, type Vec } from './rally';
import { volleyPlayer } from './player';
import type { PoseRead } from './poses';
import type { PlayerModel } from './model';
import { ballTrail } from './trail';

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
/** How much the ball lights itself: bright all round, still a little shaded so it looks round. */
const ballGlow = 0.62;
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

export function arena(stage: Stage, model: PlayerModel | null = null) {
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
  const courtMat = solidMat(stage, 'wv court', '#ffffff', 0.42);
  // Painted court: a lighter middle where the lights fall, and faint panel seams.
  courtMat.diffuseTexture = canvasTexture(stage, 'wv court paint', 256, 512, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h * 0.62, 10, w / 2, h * 0.55, h * 0.7);
    g.addColorStop(0, '#4f86ff');
    g.addColorStop(1, '#2353e6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 1; i < 6; i++) ctx.fillRect((i * w) / 6, 0, 1.5, h);
  });
  courtMat.emissiveColor.set(0.16, 0.2, 0.42);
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
  // A few wall panels glow softly in the game's colours and breathe slowly.
  const panelGlow = [HEX.orange, HEX.green, HEX.blue, HEX.gold].map((hex, i) => {
    const m = glowMat(stage, 'wv panel ' + i, hex, 0.22);
    m.alphaMode = Constants.ALPHA_ADD;
    const panel = B.CreatePlane(
      'wv panel',
      { width: wallW / 6 - 0.1, height: wallH / 4 - 0.1 },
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
    return { m, base: Color3.FromHexString(hex), phase: i * 1.7 };
  });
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
  // Stands on both sides with a crowd that bounces, waves and cheers on big moments.
  // Instances keep it to a few draw calls; the low and TV tiers get one smaller stand without arms.
  let cheerCrowd: ((t: number, excite: number) => void) | null = null;
  {
    const sides = lite ? [1] : [-1, 1];
    const rows = lite ? 2 : 3;
    const perRow = lite ? 6 : 8;
    const seatMats = [
      solidMat(stage, 'wv seats right', '#1ab9c9', 0.25),
      solidMat(stage, 'wv seats left', '#7a4dff', 0.22),
    ];
    const trim = glowMat(stage, 'wv stand trim', HEX.orange, 0.9);
    for (const side of sides) {
      for (let i = 0; i < rows; i++) {
        const step = B.CreateBox(
          'wv bleacher',
          { width: 1, height: 0.5 * (1 + i), depth: 8.4 },
          scene,
        );
        step.position.set(side * (6.7 + i * 0.95), (0.5 * (1 + i)) / 2, 4.2);
        step.material = seatMats[side > 0 ? 0 : 1]!;
        step.receiveShadows = true;
      }
      const lip = B.CreateBox('wv stand lip', { width: 0.06, height: 0.08, depth: 8.4 }, scene);
      lip.position.set(side * 6.2, 0.52, 4.2);
      lip.material = trim;
    }
    const colors = ['#ffc531', '#ff6a13', '#2ec4ff', '#39ff6a', '#ff3d8b', '#8f7bff'];
    const fanMats = colors.map((hex, i) => solidMat(stage, 'wv fan ' + i, hex, 0.22));
    const bodies: Mesh[] = fanMats.map((m) => {
      const fan = B.CreateCapsule('wv fan', { radius: 0.17, height: 0.75, tessellation: 8 }, scene);
      fan.material = m;
      fan.isVisible = false;
      return fan;
    });
    const armBases: Mesh[] = fanMats.map((m) => {
      const arm = B.CreateCapsule(
        'wv fan arm',
        { radius: 0.05, height: 0.42, tessellation: 6 },
        scene,
      );
      arm.material = m;
      arm.isVisible = false;
      // Pivot at the shoulder.
      arm.setPivotPoint(new Vector3(0, -0.18, 0));
      return arm;
    });
    const skins = ['#9a5a38', '#c98a63', '#6e3f25'].map((hex, i) => {
      const head = B.CreateSphere('wv fan head', { diameter: 0.25, segments: 8 }, scene);
      head.material = solidMat(stage, 'wv fan skin ' + i, hex, 0.1);
      head.isVisible = false;
      return head;
    });
    interface Fan {
      body: InstancedMesh;
      head: InstancedMesh;
      arms: InstancedMesh[];
      base: number;
      seed: number;
      side: number;
    }
    const crowd: Fan[] = [];
    let n = 0;
    for (const side of sides)
      for (let row = 0; row < rows; row++)
        for (let k = 0; k < perRow; k++) {
          if ((n * 7) % 11 === 3) {
            n++;
            continue; // a few empty seats
          }
          const x = side * (6.7 + row * 0.95);
          const z = 0.6 + k * 0.95 + (row % 2) * 0.4;
          const y = 0.5 * (row + 1) + 0.37;
          const c = (n * 5 + row) % colors.length;
          const body = bodies[c]!.createInstance('fan');
          body.position.set(x, y, z);
          const head = skins[n % skins.length]!.createInstance('fan head');
          head.position.set(x, y + 0.5, z);
          const arms: InstancedMesh[] = [];
          if (!lite)
            for (const a of [-1, 1]) {
              const arm = armBases[c]!.createInstance('fan arm');
              arm.position.set(x - side * 0.02, y + 0.42, z + a * 0.2);
              arms.push(arm);
            }
          crowd.push({ body, head, arms, base: y, seed: n++, side });
        }
    cheerCrowd = (t: number, excite: number) => {
      for (const c of crowd) {
        const own = 0.5 + 0.5 * Math.sin(c.seed * 12.9898);
        const jump = Math.max(0, Math.sin(t * (7 + own * 4) + c.seed * 1.7)) * 0.2 * excite;
        c.body.position.y = c.base + jump;
        c.head.position.y = c.base + 0.5 + jump;
        // Arms go up as the crowd gets excited, waving side to side.
        const up = Math.min(1, excite * 1.4 + (own > 0.8 ? 0.4 : 0));
        c.arms.forEach((arm, i) => {
          const s = i === 0 ? -1 : 1;
          arm.position.y = c.base + 0.42 + jump;
          arm.rotation.x = s * (0.35 + up * 2.4 + Math.sin(t * 8 + c.seed + i) * 0.35 * up);
        });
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
  ballMat.emissiveColor.setAll(ballGlow);
  ballMat.specularColor.setAll(0.6);
  ballMat.specularPower = 40;
  const ball = B.CreateSphere('wv ball', { diameter: ballRadius * 2, segments: 20 }, scene);
  ball.material = ballMat;
  stage.addShadowCaster(ball);
  const trail = ballTrail(scene, camera);
  const trailColors = {
    normal: Color3.FromHexString('#6fdcff'),
    perfect: Color3.FromHexString('#ffd84a'),
    smash: Color3.FromHexString('#ff7a1e'),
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
    true,
  );
  const haloMat = glowMat(stage, 'wv halo', '#ffffff', 1);
  haloMat.diffuseColor.setAll(1);
  haloMat.diffuseTexture = haloTex;
  haloMat.useAlphaFromDiffuseTexture = true;
  haloMat.alpha = 0.75;
  const halo = B.CreatePlane('wv halo', { size: ballRadius * 6 }, scene);
  halo.material = haloMat;
  halo.billboardMode = Mesh.BILLBOARDMODE_ALL;
  halo.isPickable = false;
  // The light shines through the player, who stands between the camera and an arriving ball.
  haloMat.depthFunction = Constants.ALWAYS;
  haloMat.disableDepthWrite = true;
  halo.alphaIndex = 1000;
  let smashSpark = 0;
  ball.rotationQuaternion = Quaternion.Identity();
  const spinQ = new Quaternion();
  const spinAxis = new Vector3();
  let squashAge = 9;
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
  // Starburst streaks for target hits (the design's spiky flash).
  const streakMat = glowMat(stage, 'wv streak', '#fff3b0', 1.6);
  streakMat.alphaMode = Constants.ALPHA_ADD;
  const streakBase = B.CreatePlane('wv streak', { width: 0.05, height: 1 }, scene);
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
  const cellMat = glowMat(stage, 'wv cell', HEX.cyan, 0.9);
  cellMat.alphaMode = Constants.ALPHA_ADD;
  const cell = B.CreatePlane(
    'wv cell',
    { width: wallW / 6 - 0.06, height: wallH / 4 - 0.06 },
    scene,
  );
  cell.material = cellMat;
  cell.setEnabled(false);
  let cellAge = 9;
  // Soft beams from the ceiling lights (Full detail only).
  if (!lite) {
    const beamMat = glowMat(stage, 'wv beam', '#bcd4ff', 0.16);
    beamMat.alphaMode = Constants.ALPHA_ADD;
    beamMat.backFaceCulling = false;
    for (const [bx, bz] of [
      [-3.2, 6.5],
      [3.2, 6.5],
      [0, 2.5],
    ] as const) {
      const beam = B.CreateCylinder(
        'wv beam',
        { diameterTop: 0.5, diameterBottom: 3.2, height: 9.6, tessellation: 20, cap: Mesh.NO_CAP },
        scene,
      );
      beam.position.set(bx, 5.4, bz);
      beam.material = beamMat;
      beam.isPickable = false;
    }
  }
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

  const hero = volleyPlayer(stage, model);
  let punch = 0,
    camY = 0,
    missAt = -10;
  let clock = 0,
    camX = 0,
    shake = 0,
    excite = 0;
  const look = new Vector3();

  function signal(effect: Effect, at?: Vec) {
    // Each flight draws its own trail, from the hands outwards.
    if (effect === 'hit' || effect === 'perfect' || effect === 'smash') trail.clear();
    if (!at) {
      if (effect === 'combo' || effect === 'level') excite = 1;
      return;
    }
    switch (effect) {
      case 'wall': {
        flashAge = 0;
        flashBig = false;
        flash.position.set(at.x, at.y, wallZ - 0.06);
        burst(1, 8, at, 2.2);
        squashAge = 0;
        // Light the grid cell that was hit.
        const cw = wallW / 6,
          ch = wallH / 4;
        const ci = Math.max(0, Math.min(5, Math.floor((at.x + wallW / 2) / cw)));
        const cj = Math.max(0, Math.min(3, Math.floor((at.y - wallY) / ch)));
        cell.position.set(-wallW / 2 + (ci + 0.5) * cw, wallY + (cj + 0.5) * ch, wallZ - 0.01);
        cellAge = 0;
        break;
      }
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
        punch = reducedMotion ? 0 : 1;
        break;
      case 'smash':
        burst(2, 22, at, 3.4, -1);
        shake = reducedMotion ? 0 : 0.12;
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

  function draw(r: Rally, dt: number, pose: PoseRead, player: BodyState | null, preview = false) {
    clock += dt;
    reflect(stage.getTier() === 'high');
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
    // The view drifts up a little with a high ball, so its arc stays on screen.
    const lift = reducedMotion ? 0 : Math.max(0, Math.min(0.8, (r.ball.y - 4.2) * 0.35));
    camY += (lift - camY) * (1 - Math.exp(-dt * 2.5));
    shake = Math.max(0, shake - dt * 0.6);
    punch = Math.max(0, punch - dt * 2.2);
    const jolt = shake * Math.sin(clock * 70);
    // Between rounds the card covers the left side, so the player stands to the right of it.
    const aside = preview && aspect > 1.2 ? -2.6 : 0;
    const intro = aside + (preview && !reducedMotion ? Math.sin(clock * 0.25) * 0.5 : 0);
    camera.position.set(camX + intro + jolt, 3.3 + camY * 0.4 + jolt * 0.5, -7 + punch * 0.5);
    look.set(camX * 0.4 + intro * 0.9, 0.7 + camY, wallZ);
    camera.setTarget(look);
    camera.fov *= 1 - 0.05 * Math.sin(Math.min(1, punch) * Math.PI * 0.5);

    // Ball and trail.
    const showBall = !preview || r.phase !== 'over';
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
    const size = 1.12 + 0.5 * clamp01(r.ball.z / wallZ);
    ball.scaling.set(size * (1 + sq * 0.5), size * (1 + sq * 0.5), size * (1 - sq));
    const serving = r.phase === 'serve';
    const smashing = r.phase === 'outgoing' && r.lastShot === 'smash';
    const pulse = 0.5 + 0.5 * Math.sin(clock * 10);
    const glow = serving && !reducedMotion ? ballGlow + 0.3 * pulse : ballGlow;
    if (smashing) ballMat.emissiveColor.set(1, 0.72, 0.4);
    else ballMat.emissiveColor.setAll(glow);
    const color = smashing
      ? trailColors.smash
      : r.phase === 'outgoing' && r.lastPerfect
        ? trailColors.perfect
        : trailColors.normal;
    halo.setEnabled(showBall);
    // Just behind the ball as the camera sees it.
    look.copyFrom(ball.position).subtractInPlace(camera.position).normalize();
    halo.position.copyFrom(ball.position).addInPlace(look.scaleInPlace(ballRadius));
    // It turns gold when it is time to play the ball.
    const due = r.phase === 'incoming' && r.timeToContact < 0.45;
    halo.scaling.setAll(size * (smashing ? 1.35 : due ? 1.25 : 1));
    haloMat.emissiveColor.copyFrom(due ? trailColors.perfect : color);
    if (serving || !showBall || r.phase === 'missed') trail.clear();
    else
      trail.draw(dt, r.ball, {
        color,
        // Most flights go straight away from the camera, so only a long trail shows behind the ball.
        life: smashing ? 0.75 : 0.45 + Math.min(0.25, speed * 0.025),
        width: ballRadius * 2 * size * (smashing ? 1.5 : 1.1),
        strength: smashing ? 1 : 0.85,
      });
    // A smash sheds sparks all the way to the wall.
    if (smashing && dt > 0) {
      smashSpark += dt;
      if (smashSpark > 0.035) {
        smashSpark = 0;
        burst(2, 1, r.ball, 0.8);
      }
    }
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
      x: r.x,
      ball: r.ball,
      last: { shot: r.lastShot, age: r.time - r.lastShotTime },
      held: pose,
      player,
      coming,
      missAge: clock - missAt,
      celebrate: preview && r.phase === 'over',
    });
  }

  // Glossy floor: the court and wood reflect the wall, banners, rings, ball and player
  // (top quality tier only, so it gives way first when frames get slow).
  const mirror = new MirrorTexture('wv mirror', { ratio: 0.4 }, scene, true);
  // Every other frame is plenty for a soft reflection and halves its cost.
  mirror.refreshRate = 2;
  mirror.mirrorPlane = new Plane(0, -1, 0, 0);
  mirror.level = 0.42;
  mirror.renderList = [
    wall,
    sign,
    ball,
    ...scene.meshes.filter((m) => /^wv (frame|banner|ring|neon|light bar|target)/.test(m.name)),
    ...rings.flatMap((r) => r.root.getChildMeshes()),
    ...hero.meshes,
  ];
  let reflecting = false;
  function reflect(on: boolean) {
    if (on === reflecting) return;
    reflecting = on;
    courtMat.reflectionTexture = on ? mirror : null;
    floorMat.reflectionTexture = on ? mirror : null;
  }
  reflect(stage.getTier() === 'high');

  return {
    draw,
    signal,
    reset() {
      flashAge = 9;
      excite = 0;
      shake = 0;
      trail.clear();
      for (const group of sparks) for (const p of group) p.age = 9;
    },
  };
}
