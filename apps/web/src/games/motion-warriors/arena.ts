/**
 * The two Motion Warriors arenas, built procedurally: painted canvas
 * textures (kolam ring, temple skyline, neon grid, lit windows), merged
 * static set dressing frozen in place, and an instanced crowd that
 * bounces with the match energy. No external art.
 *
 * The floor's top surface is at y = FLOOR_Y; fighters stand there.
 * The arena owns the stage lighting while it exists (warm temple dusk
 * or cool cyber night) and removes its extra light on dispose.
 */
import { Constants } from '@babylonjs/core/Engines/constants';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
// Instances need this module's side effect; without it createInstance throws.
import '@babylonjs/core/Meshes/instancedMesh';
import type { Scene } from '@babylonjs/core/scene';
import { freezeStatic, makeBillboard, scatter, type Stage } from '@mp/game-kit';
import type { ArenaId } from './types';

/** Top of the fighting floor; place fighter roots at this height. */
export const FLOOR_Y = -3.05;

export interface MotionArena {
  readonly root: TransformNode;
  update(nowMs: number, dtMs: number): void;
  /** 0 calm .. 1 roaring; drives crowd bounce and flame/neon life. */
  setCrowdEnergy(energy: number): void;
  dispose(): void;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Deterministic pseudo-random for painted detail (never Math.random). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Ctx = CanvasRenderingContext2D;

export function createArena(
  scene: Scene,
  stage: Stage,
  arenaId: ArenaId,
  opts: { lowDetail: boolean },
): MotionArena {
  const { lowDetail } = opts;
  const temple = arenaId === 'temple';
  const prefix = `mw arena ${arenaId}`;
  stage.usePerspective();
  stage.useGlow(false);

  const root = new TransformNode(prefix, scene);
  const materials: StandardMaterial[] = [];
  const textures: DynamicTexture[] = [];
  const statics: Mesh[] = [];
  const extraLights: PointLight[] = [];

  const mat = (name: string, hex: string, glow = 0.1, shine = 0.06): StandardMaterial => {
    const m = new StandardMaterial(`${prefix} ${name}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.emissiveColor = m.diffuseColor.scale(glow);
    m.specularColor.setAll(shine);
    materials.push(m);
    return m;
  };
  /** Unlit painted surface: the light is baked into the picture. */
  const paintedMat = (name: string, tex: DynamicTexture, alpha = false): StandardMaterial => {
    const m = new StandardMaterial(`${prefix} ${name}`, scene);
    m.disableLighting = true;
    m.diffuseTexture = tex;
    m.emissiveTexture = tex;
    m.emissiveColor = Color3.White();
    m.specularColor = Color3.Black();
    m.backFaceCulling = false;
    if (alpha) {
      m.useAlphaFromDiffuseTexture = true;
      m.disableDepthWrite = true;
    }
    materials.push(m);
    return m;
  };
  const canvas = (
    name: string,
    width: number,
    height: number,
    paint: (ctx: Ctx, w: number, h: number) => void,
    alpha = false,
  ): DynamicTexture => {
    const tex = new DynamicTexture(`${prefix} ${name}`, { width, height }, scene, true);
    tex.hasAlpha = alpha;
    tex.anisotropicFilteringLevel = lowDetail ? 2 : 4;
    const ctx = tex.getContext() as unknown as Ctx;
    ctx.clearRect(0, 0, width, height);
    paint(ctx, width, height);
    tex.update();
    textures.push(tex);
    return tex;
  };
  const put = (mesh: Mesh, material: StandardMaterial, x = 0, y = 0, z = 0): Mesh => {
    mesh.material = material;
    mesh.position.set(x, y, z);
    mesh.isPickable = false;
    mesh.parent = root;
    return mesh;
  };
  /** Merge a pile of same-material primitives into one frozen mesh. */
  const mergeStatic = (parts: Mesh[], material: StandardMaterial, name: string): Mesh => {
    const mesh = parts.length === 1 ? parts[0]! : Mesh.MergeMeshes(parts, true)!;
    mesh.name = `${prefix} ${name}`;
    mesh.material = material;
    mesh.isPickable = false;
    mesh.parent = root;
    statics.push(mesh);
    return mesh;
  };

  // ---- lighting ---------------------------------------------------------
  const fill = scene.getLightByName('fill') as HemisphericLight | null;
  if (temple) {
    scene.clearColor.set(0.16, 0.08, 0.14, 1);
    if (fill) {
      fill.direction.set(-0.25, 1, -0.5);
      fill.intensity = 0.78;
      fill.diffuse.set(1, 0.86, 0.68);
      fill.groundColor.set(0.42, 0.24, 0.16);
    }
    stage.keyLight.direction.set(-0.45, -0.85, 0.55);
    stage.keyLight.diffuse.set(1, 0.82, 0.6);
    stage.keyLight.intensity = 1.05;
    if (!lowDetail) {
      const torchGlow = new PointLight(`${prefix} torch glow`, new Vector3(0, 0.4, -1.6), scene);
      torchGlow.diffuse.set(1, 0.55, 0.22);
      torchGlow.intensity = 2.5;
      torchGlow.range = 17;
      extraLights.push(torchGlow);
    }
  } else {
    scene.clearColor.set(0.015, 0.02, 0.07, 1);
    if (fill) {
      fill.direction.set(0.2, 1, -0.5);
      fill.intensity = 0.66;
      fill.diffuse.set(0.62, 0.78, 1);
      fill.groundColor.set(0.16, 0.08, 0.3);
    }
    stage.keyLight.direction.set(0.4, -0.85, 0.55);
    stage.keyLight.diffuse.set(0.75, 0.9, 1);
    stage.keyLight.intensity = 1.0;
    if (!lowDetail) {
      const neonGlow = new PointLight(`${prefix} neon glow`, new Vector3(0, 0.6, -1.8), scene);
      neonGlow.diffuse.set(0.9, 0.25, 0.95);
      neonGlow.intensity = 2.5;
      neonGlow.range = 17;
      extraLights.push(neonGlow);
    }
  }

  // ---- crowd (shared by both arenas) ------------------------------------
  interface CrowdMember {
    body: AbstractMesh;
    head: AbstractMesh;
    baseY: number;
    phase: number;
    scale: number;
  }
  const crowd: CrowdMember[] = [];
  const buildCrowd = (
    palette: readonly string[],
    skins: readonly string[],
    seed: number,
  ): void => {
    const perRow = lowDetail ? 15 : 27;
    const rows = [
      { z: 5.4, y: FLOOR_Y + 0.55 },
      { z: 6.7, y: FLOOR_Y + 1.45 },
      { z: 8.0, y: FLOOR_Y + 2.35 },
    ];
    const bodySources = new Map<string, Mesh>();
    const headSources = new Map<string, Mesh>();
    const jitter = scatter(seed, perRow * rows.length, 1, 1);
    let n = 0;
    for (const row of rows) {
      for (let i = 0; i < perRow; i++, n++) {
        const x = -7.6 + (i / (perRow - 1)) * 15.2 + (jitter[n]?.x ?? 0) * 0.24;
        const scale = 0.88 + ((jitter[n]?.scale ?? 1) - 0.7) * 0.35;
        const colour = palette[n % palette.length]!;
        const skinColour = skins[(n * 7) % skins.length]!;
        const bodySource = bodySources.get(colour);
        let body: AbstractMesh;
        if (!bodySource) {
          const source = CreateCapsule(
            `${prefix} crowd body`,
            { radius: 0.23, height: 0.66, tessellation: lowDetail ? 7 : 10 },
            scene,
          );
          source.material = mat(`crowd ${colour}`, colour, temple ? 0.16 : 0.1);
          source.isPickable = false;
          source.parent = root;
          bodySources.set(colour, source);
          body = source;
        } else {
          body = bodySource.createInstance(`${prefix} crowd body`);
          body.isPickable = false;
          body.parent = root;
        }
        const headSource = headSources.get(skinColour);
        let head: AbstractMesh;
        if (!headSource) {
          const source = CreateSphere(
            `${prefix} crowd head`,
            { diameter: 0.37, segments: lowDetail ? 7 : 10 },
            scene,
          );
          source.material = mat(`crowd skin ${skinColour}`, skinColour, 0.12);
          source.isPickable = false;
          source.parent = root;
          headSources.set(skinColour, source);
          head = source;
        } else {
          head = headSource.createInstance(`${prefix} crowd head`);
          head.isPickable = false;
          head.parent = root;
        }
        body.position.set(x, row.y + 0.34 * scale, row.z);
        body.scaling.setAll(scale);
        head.position.set(x, row.y + 0.86 * scale, row.z);
        head.scaling.setAll(scale);
        crowd.push({ body, head, baseY: row.y, phase: (jitter[n]?.turn ?? 0) * 2, scale });
      }
    }
    // Stepped stands under the rows.
    const standMat = mat('stands', temple ? '#5d4232' : '#141a33', 0.08);
    const steps: Mesh[] = [];
    rows.forEach((row, i) => {
      const step = CreateBox(
        'step',
        { width: 17.5, height: 0.95 + i * 0.9, depth: 1.5 },
        scene,
      );
      step.position.set(0, FLOOR_Y + (0.95 + i * 0.9) / 2 - 0.42, row.z + 0.25);
      steps.push(step);
    });
    mergeStatic(steps, standMat, 'stands');
  };

  // Animated bits, filled by each arena builder.
  const flames: { mesh: Mesh; halo: Mesh; phase: number; baseY: number }[] = [];
  const neonMats: { m: StandardMaterial; base: Color3; phase: number }[] = [];
  let hologram: Mesh | null = null;

  if (temple) {
    // ---- stone floor with a painted kolam ring --------------------------
    const stoneTex = canvas('stone floor', 512, 512, (ctx, w, h) => {
      const rnd = seeded(20270101);
      ctx.fillStyle = '#8a6a4e';
      ctx.fillRect(0, 0, w, h);
      const tile = w / 4;
      for (let ty = 0; ty < 4; ty++)
        for (let tx = 0; tx < 4; tx++) {
          const tone = 0.88 + rnd() * 0.24;
          ctx.fillStyle = `rgb(${Math.round(150 * tone)},${Math.round(114 * tone)},${Math.round(82 * tone)})`;
          ctx.fillRect(tx * tile + 3, ty * tile + 3, tile - 6, tile - 6);
        }
      ctx.fillStyle = 'rgba(60,40,24,0.5)';
      for (let i = 0; i < 900; i++) ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
      ctx.strokeStyle = 'rgba(52,34,20,0.85)';
      ctx.lineWidth = 5;
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(i * tile, 0);
        ctx.lineTo(i * tile, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * tile);
        ctx.lineTo(w, i * tile);
        ctx.stroke();
      }
    });
    stoneTex.uScale = 7;
    stoneTex.vScale = 5;
    const floorMat = new StandardMaterial(`${prefix} floor`, scene);
    floorMat.diffuseTexture = stoneTex;
    floorMat.emissiveColor = new Color3(0.32, 0.24, 0.17);
    floorMat.specularColor.setAll(0.04);
    materials.push(floorMat);
    const floor = put(
      CreatePlane('floor', { width: 34, height: 22 }, scene),
      floorMat, 0, FLOOR_Y, 3.5,
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadows = true;
    statics.push(floor);

    // The kolam: rice-flour loops around a dot grid, turmeric and kumkum.
    const kolamSize = lowDetail ? 512 : 1024;
    const kolamTex = canvas('kolam', kolamSize, kolamSize, (ctx, w) => {
      const c = w / 2;
      const rnd = seeded(777);
      ctx.translate(c, c);
      const ring = (r: number, colour: string, width: number) => {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = colour;
        ctx.lineWidth = width;
        ctx.stroke();
      };
      ring(c * 0.97, '#f7ead2', w * 0.012);
      ring(c * 0.9, '#e8a020', w * 0.02);
      ring(c * 0.84, '#b02a30', w * 0.01);
      // Petal loops between the rings.
      const petals = 16;
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(c * 0.56, 0);
        ctx.bezierCurveTo(c * 0.66, -c * 0.13, c * 0.8, -c * 0.1, c * 0.82, 0);
        ctx.bezierCurveTo(c * 0.8, c * 0.1, c * 0.66, c * 0.13, c * 0.56, 0);
        ctx.strokeStyle = i % 2 ? '#f7ead2' : '#f2b63c';
        ctx.lineWidth = w * 0.011;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(c * 0.7, 0, w * 0.012, 0, Math.PI * 2);
        ctx.fillStyle = '#b02a30';
        ctx.fill();
        ctx.restore();
      }
      // Inner eight-point star of straight kolam lines.
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? c * 0.3 : c * 0.52;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#f7ead2';
      ctx.lineWidth = w * 0.012;
      ctx.stroke();
      ring(c * 0.24, '#3f7d3a', w * 0.014);
      // Dot grid, the bones of every kolam.
      ctx.fillStyle = '#fff6e0';
      const step = c * 0.145;
      for (let gy = -3; gy <= 3; gy++)
        for (let gx = -3; gx <= 3; gx++) {
          if (Math.hypot(gx, gy) > 3.4) continue;
          ctx.beginPath();
          ctx.arc(gx * step, gy * step, w * 0.008, 0, Math.PI * 2);
          ctx.fill();
        }
      // Centre lotus.
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i / 8) * Math.PI * 2);
        ctx.beginPath();
        ctx.moveTo(0, -c * 0.05);
        ctx.quadraticCurveTo(c * 0.07, -c * 0.16, 0, -c * 0.22);
        ctx.quadraticCurveTo(-c * 0.07, -c * 0.16, 0, -c * 0.05);
        ctx.fillStyle = i % 2 ? '#e87a9a' : '#f2b63c';
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, c * 0.055, 0, Math.PI * 2);
      ctx.fillStyle = '#b02a30';
      ctx.fill();
      // A little worn flour dust.
      ctx.fillStyle = 'rgba(247,234,210,0.35)';
      for (let i = 0; i < 260; i++) {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * c * 0.95;
        ctx.fillRect(Math.cos(a) * r, Math.sin(a) * r, 2.5, 2.5);
      }
    }, true);
    const kolam = put(
      CreateDisc('kolam ring', { radius: 4.55, tessellation: lowDetail ? 36 : 56 }, scene),
      paintedMat('kolam', kolamTex, true),
      0, FLOOR_Y + 0.02, 0.25,
    );
    kolam.rotation.x = -Math.PI / 2;
    statics.push(kolam);

    // ---- backdrop: dusk sky and temple silhouette -----------------------
    const skyTex = canvas('temple sky', lowDetail ? 512 : 1024, lowDetail ? 256 : 512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#2c1e4f');
      grad.addColorStop(0.45, '#8a3b5e');
      grad.addColorStop(0.75, '#e07a3f');
      grad.addColorStop(1, '#f6b95c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      // Low sun behind the tower.
      const sun = ctx.createRadialGradient(w / 2, h * 0.72, 8, w / 2, h * 0.72, h * 0.42);
      sun.addColorStop(0, 'rgba(255,236,180,0.95)');
      sun.addColorStop(0.35, 'rgba(255,190,100,0.55)');
      sun.addColorStop(1, 'rgba(255,160,80,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffe9b0';
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.72, h * 0.09, 0, Math.PI * 2);
      ctx.fill();
      const silhouette = '#3a2138';
      const gopuram = (cx: number, base: number, width: number, height: number) => {
        ctx.fillStyle = silhouette;
        const tiers = 7;
        for (let i = 0; i < tiers; i++) {
          const tw = width * (1 - i / (tiers + 1.5));
          const th = height / tiers;
          ctx.fillRect(cx - tw / 2, base - (i + 1) * th, tw, th + 1);
          // Little statue bumps along each tier.
          const bumps = Math.max(3, Math.round(tw / (w * 0.02)));
          for (let b = 0; b < bumps; b++) {
            const bx = cx - tw / 2 + ((b + 0.5) / bumps) * tw;
            ctx.beginPath();
            ctx.arc(bx, base - (i + 1) * th, w * 0.006, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.beginPath();
        ctx.moveTo(cx - width * 0.07, base - height);
        ctx.lineTo(cx, base - height * 1.12);
        ctx.lineTo(cx + width * 0.07, base - height);
        ctx.closePath();
        ctx.fill();
        // Lit doorway.
        ctx.fillStyle = '#ffb84d';
        ctx.fillRect(cx - width * 0.045, base - height * 0.16, width * 0.09, height * 0.16);
      };
      gopuram(w * 0.5, h, w * 0.3, h * 0.82);
      gopuram(w * 0.16, h, w * 0.17, h * 0.52);
      gopuram(w * 0.85, h, w * 0.19, h * 0.58);
      // Palm silhouettes.
      ctx.strokeStyle = silhouette;
      ctx.lineWidth = w * 0.008;
      for (const [px, ph] of [[0.05, 0.5], [0.3, 0.38], [0.7, 0.42], [0.96, 0.54]] as const) {
        const x = w * px;
        const top = h * (1 - ph);
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.quadraticCurveTo(x + w * 0.015, h * (1 - ph / 2), x + w * 0.03, top);
        ctx.stroke();
        for (let f = 0; f < 7; f++) {
          const a = Math.PI * (0.08 + f * 0.14);
          ctx.beginPath();
          ctx.moveTo(x + w * 0.03, top);
          ctx.quadraticCurveTo(
            x + w * 0.03 + Math.cos(a) * w * 0.07,
            top - Math.sin(a) * h * 0.09,
            x + w * 0.03 + Math.cos(a) * w * 0.11,
            top - Math.sin(a) * h * 0.04 + h * 0.05,
          );
          ctx.stroke();
        }
      }
      // Birds heading home.
      ctx.strokeStyle = 'rgba(40,20,40,0.8)';
      ctx.lineWidth = 2.5;
      const rnd = seeded(42);
      for (let i = 0; i < 14; i++) {
        const bx = w * (0.08 + rnd() * 0.84);
        const by = h * (0.1 + rnd() * 0.3);
        const s = 6 + rnd() * 8;
        ctx.beginPath();
        ctx.moveTo(bx - s, by);
        ctx.quadraticCurveTo(bx - s / 2, by - s / 2, bx, by);
        ctx.quadraticCurveTo(bx + s / 2, by - s / 2, bx + s, by);
        ctx.stroke();
      }
    });
    const sky = put(
      CreatePlane('temple backdrop', { width: 40, height: 17 }, scene),
      paintedMat('temple sky', skyTex),
      0, 3.6, 14.5,
    );
    statics.push(sky);

    // ---- pillars, torches, garlands -------------------------------------
    const stoneMat = mat('pillar stone', '#9a7a5c', 0.14);
    const stoneDark = mat('pillar shade', '#6e5138', 0.1);
    const pillarParts: Mesh[] = [];
    const bandParts: Mesh[] = [];
    const pillarTops: { x: number; y: number; z: number }[] = [];
    for (const [px, pz, ph] of [
      [-6.7, 1.6, 6.4],
      [6.7, 1.6, 6.4],
      [-8.6, 5.6, 7.6],
      [8.6, 5.6, 7.6],
    ] as const) {
      const base = CreateBox('pillar base', { width: 1.15, height: 0.7, depth: 1.15 }, scene);
      base.position.set(px, FLOOR_Y + 0.35, pz);
      pillarParts.push(base);
      const shaft = CreateCylinder(
        'pillar shaft',
        { diameter: 0.78, height: ph, tessellation: lowDetail ? 9 : 14 },
        scene,
      );
      shaft.position.set(px, FLOOR_Y + 0.7 + ph / 2, pz);
      pillarParts.push(shaft);
      const capital = CreateBox('pillar capital', { width: 1.25, height: 0.55, depth: 1.25 }, scene);
      capital.position.set(px, FLOOR_Y + 0.95 + ph, pz);
      pillarParts.push(capital);
      const finial = CreateCylinder(
        'pillar finial',
        { diameterTop: 0.05, diameterBottom: 0.55, height: 0.8, tessellation: lowDetail ? 8 : 12 },
        scene,
      );
      finial.position.set(px, FLOOR_Y + 1.6 + ph, pz);
      pillarParts.push(finial);
      for (const fy of [0.25, 0.55, 0.85]) {
        const band = CreateTorus(
          'pillar band',
          { diameter: 0.84, thickness: 0.09, tessellation: lowDetail ? 12 : 20 },
          scene,
        );
        band.position.set(px, FLOOR_Y + 0.7 + ph * fy, pz);
        bandParts.push(band);
      }
      pillarTops.push({ x: px, y: FLOOR_Y + 0.9 + ph, z: pz });
      stage.addShadowCaster(shaft);
    }
    mergeStatic(pillarParts, stoneMat, 'pillars');
    mergeStatic(bandParts, stoneDark, 'pillar bands');

    // Marigold garlands: catenary swags of merged flower spheres.
    const garlandColours = ['#ff8c1a', '#ffc21c', '#e84a7a', '#fff3d6'];
    const garlandParts = new Map<string, Mesh[]>();
    const leafParts: Mesh[] = [];
    const swag = (
      a: { x: number; y: number; z: number },
      b: { x: number; y: number; z: number },
      sag: number,
    ) => {
      const steps = lowDetail ? 14 : 26;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag;
        const z = a.z + (b.z - a.z) * t;
        const colour = garlandColours[i % garlandColours.length]!;
        const flower = CreateSphere(
          'marigold',
          { diameter: 0.17, segments: lowDetail ? 5 : 7 },
          scene,
        );
        flower.position.set(x, y, z);
        const list = garlandParts.get(colour);
        if (list) list.push(flower);
        else garlandParts.set(colour, [flower]);
        if (i % 2 === 0 && !lowDetail) {
          const leaf = CreateSphere('leaf', { diameter: 0.13, segments: 5 }, scene);
          leaf.position.set(x + 0.07, y - 0.1, z);
          leaf.scaling.set(1.3, 0.55, 0.8);
          leafParts.push(leaf);
        }
      }
    };
    swag(pillarTops[0]!, pillarTops[1]!, 1.15);
    swag(pillarTops[2]!, pillarTops[0]!, 0.7);
    swag(pillarTops[1]!, pillarTops[3]!, 0.7);
    swag(
      { x: -8.6, y: FLOOR_Y + 8.2, z: 5.6 },
      { x: 8.6, y: FLOOR_Y + 8.2, z: 5.6 },
      1.5,
    );
    for (const [colour, parts] of garlandParts)
      mergeStatic(parts, mat(`marigold ${colour}`, colour, 0.42), 'garland');
    if (leafParts.length) mergeStatic(leafParts, mat('garland leaf', '#3f7d3a', 0.2), 'garland leaves');

    // Torches flanking the ring: pole, bowl, layered flame, halo.
    const woodMat = mat('torch wood', '#5d3d22', 0.06);
    const bronzeMat = mat('torch bronze', '#a8722c', 0.25, 0.4);
    const flameOuter = mat('flame outer', '#ff6a00', 1.6);
    flameOuter.disableLighting = true;
    const flameInner = mat('flame inner', '#ffd23c', 1.9);
    flameInner.disableLighting = true;
    const haloMat = new StandardMaterial(`${prefix} flame halo`, scene);
    haloMat.disableLighting = true;
    haloMat.diffuseColor.setAll(0);
    haloMat.emissiveColor.set(1, 0.5, 0.12);
    haloMat.alpha = 0.16;
    haloMat.alphaMode = Constants.ALPHA_ADD;
    haloMat.disableDepthWrite = true;
    haloMat.backFaceCulling = false;
    materials.push(haloMat);
    for (const s of [-1, 1]) {
      const tx = s * 5.3;
      const tz = 0.7;
      const pole = put(
        CreateCylinder('torch pole', { diameter: 0.14, height: 2.3, tessellation: 9 }, scene),
        woodMat, tx, FLOOR_Y + 1.15, tz,
      );
      statics.push(pole);
      const bowl = put(
        CreateCylinder(
          'torch bowl',
          { diameterTop: 0.62, diameterBottom: 0.2, height: 0.34, tessellation: 12 },
          scene,
        ),
        bronzeMat, tx, FLOOR_Y + 2.42, tz,
      );
      statics.push(bowl);
      const flame = put(
        CreateCylinder(
          'flame',
          { diameterTop: 0.03, diameterBottom: 0.44, height: 1.05, tessellation: lowDetail ? 8 : 12 },
          scene,
        ),
        flameOuter, tx, FLOOR_Y + 3.05, tz,
      );
      const core = put(
        CreateCylinder(
          'flame core',
          { diameterTop: 0.02, diameterBottom: 0.24, height: 0.72, tessellation: lowDetail ? 7 : 10 },
          scene,
        ),
        flameInner, tx, FLOOR_Y + 2.92, tz - 0.03,
      );
      core.parent = flame;
      core.position.set(0, -0.14, -0.03);
      const halo = put(
        CreatePlane('flame halo', { size: 2.1 }, scene),
        haloMat, tx, FLOOR_Y + 3.0, tz - 0.15,
      );
      makeBillboard(halo);
      flames.push({ mesh: flame, halo, phase: s * 1.7, baseY: FLOOR_Y + 3.05 });
    }

    // Flower piles and oil lamps around the ring (seeded scatter).
    const lampParts: Mesh[] = [];
    const lampFlames: Mesh[] = [];
    for (const p of scatter(20270102, lowDetail ? 10 : 22, 11.5, 1)) {
      if (Math.abs(p.x) < 4.9) continue;
      const lamp = CreateCylinder(
        'oil lamp',
        { diameterTop: 0.3, diameterBottom: 0.16, height: 0.14, tessellation: 9 },
        scene,
      );
      lamp.position.set(p.x, FLOOR_Y + 0.07, -1.9 + p.z * 0.4);
      lampParts.push(lamp);
      const glow = CreateSphere('lamp flame', { diameter: 0.13, segments: 7 }, scene);
      glow.position.set(p.x, FLOOR_Y + 0.22, -1.9 + p.z * 0.4);
      glow.scaling.set(0.8, 1.5, 0.8);
      lampFlames.push(glow);
    }
    if (lampParts.length) mergeStatic(lampParts, mat('clay lamp', '#9a4a28', 0.12), 'oil lamps');
    if (lampFlames.length) mergeStatic(lampFlames, flameInner, 'lamp flames');

    buildCrowd(
      ['#c1272d', '#e8a020', '#2e7d6b', '#7a3b8f', '#2456a6', '#e84a7a', '#f4e3c1', '#3f7d3a'],
      ['#8a5a3b', '#6e452a', '#a06a42', '#7c4f30'],
      20270103,
    );
  } else {
    // ---- neon rooftop -----------------------------------------------------
    const gridTex = canvas('rooftop grid', 512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#0d1226';
      ctx.fillRect(0, 0, w, h);
      const rnd = seeded(99);
      ctx.fillStyle = 'rgba(70,90,160,0.25)';
      for (let i = 0; i < 500; i++) ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
      const step = w / 4;
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(0,229,255,0.16)';
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(i * step, 0);
        ctx.lineTo(i * step, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * step);
        ctx.lineTo(w, i * step);
        ctx.stroke();
      }
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#00e5ff';
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(i * step, 0);
        ctx.lineTo(i * step, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * step);
        ctx.lineTo(w, i * step);
        ctx.stroke();
      }
    });
    gridTex.uScale = 8;
    gridTex.vScale = 6;
    const floorMat = new StandardMaterial(`${prefix} floor`, scene);
    floorMat.diffuseTexture = gridTex;
    floorMat.emissiveTexture = gridTex;
    floorMat.emissiveColor = new Color3(0.55, 0.55, 0.6);
    floorMat.specularColor.setAll(0.25);
    materials.push(floorMat);
    const floor = put(CreatePlane('floor', { width: 36, height: 24 }, scene), floorMat, 0, FLOOR_Y, 4);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadows = true;
    statics.push(floor);

    // The fighting ring: two neon circles lying on the roof.
    const ringMat = (name: string, hex: string) => {
      const m = mat(name, hex, 1.7);
      m.disableLighting = true;
      neonMats.push({ m, base: m.emissiveColor.clone(), phase: neonMats.length * 1.3 });
      return m;
    };
    const ringOuter = put(
      CreateTorus('ring outer', { diameter: 9.1, thickness: 0.09, tessellation: lowDetail ? 40 : 64 }, scene),
      ringMat('ring cyan', '#00e5ff'),
      0, FLOOR_Y + 0.04, 0.25,
    );
    const ringInner = put(
      CreateTorus('ring inner', { diameter: 7.6, thickness: 0.05, tessellation: lowDetail ? 36 : 56 }, scene),
      ringMat('ring magenta', '#ff2ec4'),
      0, FLOOR_Y + 0.04, 0.25,
    );
    statics.push(ringOuter, ringInner);
    // Corner pylons with glowing caps.
    const pylonMat = mat('pylon', '#1d2440', 0.15, 0.3);
    const pylonParts: Mesh[] = [];
    const capParts: Mesh[] = [];
    for (const [px, pz] of [[-5.6, -1.6], [5.6, -1.6], [-5.6, 3.4], [5.6, 3.4]] as const) {
      const pylon = CreateBox('pylon', { width: 0.42, height: 1.7, depth: 0.42 }, scene);
      pylon.position.set(px, FLOOR_Y + 0.85, pz);
      pylonParts.push(pylon);
      const cap = CreateSphere('pylon cap', { diameter: 0.34, segments: 10 }, scene);
      cap.position.set(px, FLOOR_Y + 1.85, pz);
      capParts.push(cap);
    }
    mergeStatic(pylonParts, pylonMat, 'pylons');
    mergeStatic(capParts, ringMat('pylon glow', '#00e5ff'), 'pylon caps');

    // ---- skyline ----------------------------------------------------------
    const skyTex = canvas('cyber sky', lowDetail ? 512 : 1024, lowDetail ? 256 : 512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#05071c');
      grad.addColorStop(0.55, '#101a45');
      grad.addColorStop(0.85, '#3a1c5e');
      grad.addColorStop(1, '#6e2458');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      const rnd = seeded(31337);
      for (let i = 0; i < (lowDetail ? 120 : 300); i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.75})`;
        const s = rnd() < 0.08 ? 3 : 1.6;
        ctx.fillRect(rnd() * w, rnd() * h * 0.72, s, s);
      }
      // A big pale moon with a neon rim.
      ctx.beginPath();
      ctx.arc(w * 0.8, h * 0.24, h * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = '#dfe9ff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(w * 0.8, h * 0.24, h * 0.145, Math.PI * 0.15, Math.PI * 0.85);
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(150,170,220,0.5)';
      for (const [mx, my, mr] of [[0.77, 0.2, 0.025], [0.83, 0.29, 0.018], [0.79, 0.31, 0.013]] as const) {
        ctx.beginPath();
        ctx.arc(w * mx, h * my, h * mr, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    const sky = put(
      CreatePlane('cyber backdrop', { width: 44, height: 18 }, scene),
      paintedMat('cyber sky', skyTex),
      0, 4, 16,
    );
    statics.push(sky);

    // Buildings: merged boxes wearing a painted window texture.
    const windowTex = canvas('windows', 256, 512, (ctx, w, h) => {
      ctx.fillStyle = '#11172e';
      ctx.fillRect(0, 0, w, h);
      const rnd = seeded(4242);
      const cols = 8;
      const rows = 22;
      const lit = ['#ffd98a', '#9be8ff', '#ff9ad5', '#c9ffe8', '#fff3c9'];
      for (let r = 0; r < rows; r++)
        for (let cix = 0; cix < cols; cix++) {
          if (rnd() < 0.42) continue;
          ctx.fillStyle = lit[Math.floor(rnd() * lit.length)]!;
          ctx.globalAlpha = 0.55 + rnd() * 0.45;
          ctx.fillRect(10 + cix * ((w - 16) / cols), 10 + r * ((h - 16) / rows), (w - 16) / cols - 9, (h - 16) / rows - 8);
        }
      ctx.globalAlpha = 1;
    });
    const buildingMat = new StandardMaterial(`${prefix} buildings`, scene);
    buildingMat.diffuseTexture = windowTex;
    buildingMat.emissiveTexture = windowTex;
    buildingMat.emissiveColor = new Color3(0.85, 0.85, 0.9);
    buildingMat.specularColor.setAll(0.05);
    materials.push(buildingMat);
    const buildingParts: Mesh[] = [];
    const roofParts: Mesh[] = [];
    const signSpots: { x: number; y: number; z: number; w: number; h: number }[] = [];
    const rnd = seeded(20270104);
    const tower = (x: number, z: number, w: number, h: number) => {
      const box = CreateBox('tower', { width: w, height: h, depth: w * 0.8 }, scene);
      box.position.set(x, FLOOR_Y + h / 2 - 0.4, z);
      buildingParts.push(box);
      const roof = CreateBox('roof rim', { width: w * 1.04, height: 0.16, depth: w * 0.84 }, scene);
      roof.position.set(x, FLOOR_Y + h - 0.32, z);
      roofParts.push(roof);
      if (rnd() < 0.75)
        signSpots.push({ x, y: FLOOR_Y + h * (0.45 + rnd() * 0.4), z: z - w * 0.42, w: w * 0.55, h: 0.5 + rnd() * 0.9 });
    };
    for (let x = -15; x <= 15; x += 2.6 + rnd() * 1.6)
      tower(x + rnd(), 11.5 + rnd() * 2.5, 2 + rnd() * 1.8, 5.5 + rnd() * 6.5);
    tower(-9.6, 5.2, 2.6, 8.5);
    tower(9.8, 5.6, 3, 9.5);
    tower(-11.5, 2.2, 2.2, 6.5);
    tower(11.8, 2.6, 2.4, 7.2);
    mergeStatic(buildingParts, buildingMat, 'skyline');
    mergeStatic(roofParts, mat('roof rim', '#232c52', 0.2), 'roof rims');

    // Neon signs: glowing shapes only, no words and no brands.
    const signColours = ['#ff2ec4', '#00e5ff', '#ffe93c', '#39ff8e', '#ff7a1a'];
    signSpots.slice(0, lowDetail ? 6 : 12).forEach((spot, i) => {
      const colour = signColours[i % signColours.length]!;
      const signMat = ringMat(`sign ${i}`, colour);
      let sign: Mesh;
      if (i % 3 === 0) {
        sign = put(
          CreateTorus('neon ring sign', { diameter: spot.h * 1.5, thickness: 0.07, tessellation: 28 }, scene),
          signMat, spot.x, spot.y, spot.z,
        );
        sign.rotation.x = Math.PI / 2;
      } else if (i % 3 === 1) {
        sign = put(
          CreatePlane('neon bar sign', { width: spot.w, height: spot.h * 0.32 }, scene),
          signMat, spot.x, spot.y, spot.z,
        );
        signMat.backFaceCulling = false;
      } else {
        sign = put(
          CreateCylinder(
            'neon diamond sign',
            { diameterTop: 0.02, diameterBottom: spot.h, height: spot.h * 1.5, tessellation: 4 },
            scene,
          ),
          signMat, spot.x, spot.y, spot.z,
        );
        sign.rotation.y = Math.PI / 4;
        sign.scaling.z = 0.22;
      }
      statics.push(sign);
    });

    // Slow-turning hologram ring over the arena centre.
    const holoMat = new StandardMaterial(`${prefix} hologram`, scene);
    holoMat.disableLighting = true;
    holoMat.diffuseColor.setAll(0);
    holoMat.emissiveColor.set(0, 0.9, 1);
    holoMat.alpha = 0.4;
    holoMat.alphaMode = Constants.ALPHA_ADD;
    holoMat.disableDepthWrite = true;
    materials.push(holoMat);
    hologram = put(
      CreateTorus('hologram', { diameter: 3.4, thickness: 0.05, tessellation: lowDetail ? 32 : 48 }, scene),
      holoMat, 0, 2.9, 2.2,
    );
    hologram.rotation.x = Math.PI / 2.6;

    buildCrowd(
      ['#1d2a52', '#3a1c5e', '#0f3a4a', '#4a1030', '#123524', '#2a2a72'],
      ['#7c8aa0', '#5d6b82', '#93a5ba'],
      20270105,
    );
  }

  // Everything still is frozen: no per-frame matrix or bounds work, and
  // the stage sweep can occlusion-cull the big pieces on weak tiers.
  freezeStatic(statics);

  let energy = 0.25;
  let energyTarget = 0.25;
  let frame = 0;

  return {
    root,
    setCrowdEnergy(value: number): void {
      energyTarget = clamp01(value);
    },
    update(nowMs: number, dtMs: number): void {
      frame++;
      const t = nowMs / 1000;
      energy += (energyTarget - energy) * (1 - Math.exp(-Math.max(0, dtMs) / 420));
      // Crowd bounce: half rate on low detail, amplitude follows energy.
      if (!lowDetail || frame % 2 === 0) {
        const amp = 0.025 + energy * 0.2;
        const speed = 2.2 + energy * 3.4;
        for (const member of crowd) {
          const hop = Math.abs(Math.sin(t * speed + member.phase)) * amp;
          member.body.position.y = member.baseY + 0.34 * member.scale + hop;
          member.head.position.y = member.baseY + 0.86 * member.scale + hop * 1.12;
          member.body.rotation.z = Math.sin(t * speed * 0.5 + member.phase) * (0.03 + energy * 0.09);
        }
      }
      // Torch flames breathe and lean; a smooth flicker, never a strobe.
      for (const flame of flames) {
        const flicker =
          0.88 +
          0.1 * Math.sin(t * 7.3 + flame.phase) +
          0.06 * Math.sin(t * 12.7 + flame.phase * 2) +
          energy * 0.12;
        flame.mesh.scaling.set(2 - flicker, flicker, 2 - flicker);
        flame.mesh.rotation.z = Math.sin(t * 3.1 + flame.phase) * 0.09;
        flame.mesh.position.y = flame.baseY + (flicker - 1) * 0.3;
        const haloScale = 0.92 + flicker * 0.16;
        flame.halo.scaling.set(haloScale, haloScale, 1);
      }
      // Neon signs and rings pulse slowly, out of step with each other.
      for (const neon of neonMats) {
        const k = 0.82 + 0.18 * Math.sin(t * 1.7 + neon.phase) + energy * 0.15;
        neon.m.emissiveColor.copyFrom(neon.base).scaleInPlace(k);
      }
      if (hologram) {
        hologram.rotation.z = t * 0.35;
        hologram.position.y = 2.9 + Math.sin(t * 0.9) * 0.14;
      }
      for (const light of extraLights)
        light.intensity = 2.5 * (0.92 + 0.08 * Math.sin(t * 6.1) + energy * 0.18);
    },
    dispose(): void {
      for (const light of extraLights) light.dispose();
      root.dispose(false, false);
      for (const m of materials) m.dispose();
      for (const tex of textures) tex.dispose();
    },
  };
}
