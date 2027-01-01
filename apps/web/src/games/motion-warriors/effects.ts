/**
 * Pooled combat effects: particle bursts, elemental power waves and
 * ground ring pulses. Everything is built once and reused through the
 * kit Pool; counts are capped, and nothing strobes — pulses are slow
 * fades, and `reducedFlash` halves particle counts and opacity and
 * drops the white-hot core colour.
 *
 * Optimisations (docs/optimisations.md): same-material parts merge
 * (ring pulse 2 meshes -> 1, power wave 9 -> 4), bounds are exact so
 * nothing is `alwaysSelectAsActiveMesh` and moving effects never
 * qualify for occlusion queries, idle pooled items are disabled (and
 * idle particle systems stopped, not just empty), low detail cuts
 * tessellation/particle capacity and swaps the halo sphere for a
 * billboard card reusing the one shared sprite texture, unlit
 * textureless meshes shed normals/UVs, per-burst colours are cached
 * and mutated in place (no per-frame allocation), and spark variation
 * comes from a seeded scatter table — no Math.random in gameplay.
 */
import { Constants } from '@babylonjs/core/Engines/constants';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreatePolyhedron } from '@babylonjs/core/Meshes/Builders/polyhedronBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Particles/particleSystemComponent';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import type { Scene } from '@babylonjs/core/scene';
import { makeBillboard, Pool, scatter } from '@mp/game-kit';
import type { FighterDefinition } from './types';

export type Element = FighterDefinition['element'];
export interface Vec3Like {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface MotionEffects {
  /** A shower of sparks at a point. Strength 0..1 (a little over is fine). */
  burst(position: Vec3Like, colourHex: string, strength: number): void;
  /** An elemental projectile that arcs from one fighter to the other and bursts on arrival. */
  powerWave(from: Vec3Like, to: Vec3Like, element: Element): void;
  /** An expanding ring on the ground at a point. */
  ringPulse(position: Vec3Like, colourHex: string): void;
  update(nowMs: number, dtMs: number): void;
  dispose(): void;
}

const ELEMENT_COLOURS: Record<Element, { core: string; main: string; deep: string }> = {
  fire: { core: '#ffe9a8', main: '#ff6a00', deep: '#c1272d' },
  plasma: { core: '#d8fbff', main: '#00e5ff', deep: '#2456d6' },
  earth: { core: '#f2ffd8', main: '#a7c957', deep: '#5d7a35' },
};

/** Element colours parsed once; callers copyFrom, never allocate. */
const ELEMENT_PARSED: Record<Element, { core: Color3; main: Color3; deep: Color3 }> = {
  fire: {
    core: Color3.FromHexString(ELEMENT_COLOURS.fire.core),
    main: Color3.FromHexString(ELEMENT_COLOURS.fire.main),
    deep: Color3.FromHexString(ELEMENT_COLOURS.fire.deep),
  },
  plasma: {
    core: Color3.FromHexString(ELEMENT_COLOURS.plasma.core),
    main: Color3.FromHexString(ELEMENT_COLOURS.plasma.main),
    deep: Color3.FromHexString(ELEMENT_COLOURS.plasma.deep),
  },
  earth: {
    core: Color3.FromHexString(ELEMENT_COLOURS.earth.core),
    main: Color3.FromHexString(ELEMENT_COLOURS.earth.main),
    deep: Color3.FromHexString(ELEMENT_COLOURS.earth.deep),
  },
};

/**
 * Detail by tier. High is the shipped look; low/lite cut particle
 * capacity and tessellation and turn the wave halo into a billboard
 * impostor. No distance LOD: effects live at fighter distance under a
 * fixed camera, so tier detail is the honest switch.
 */
export interface EffectsDetail {
  readonly burstCapacity: number;
  readonly ringTess: number;
  readonly ringDiscTess: number;
  readonly waveSeg: number;
  readonly waveRingTess: number;
  readonly spikeTess: number;
  readonly haloBillboard: boolean;
}

export function effectsDetail(lowDetail: boolean): EffectsDetail {
  return lowDetail
    ? { burstCapacity: 42, ringTess: 20, ringDiscTess: 18, waveSeg: 8,
        waveRingTess: 16, spikeTess: 5, haloBillboard: true }
    : { burstCapacity: 90, ringTess: 44, ringDiscTess: 36, waveSeg: 16,
        waveRingTess: 34, spikeTess: 7, haloBillboard: false };
}

export interface SparkJitter {
  readonly power: number;
  readonly size: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

/**
 * Deterministic per-burst variation from the kit's seeded scatter:
 * the same seed replays the same spark sequence every match, so
 * gameplay never touches Math.random. (Babylon's particle integrator
 * still randomises inside a burst; the burst-level power/size/offset
 * a player can read are seeded.)
 */
export function sparkJitter(seed: number, count: number): SparkJitter[] {
  return scatter(seed, count, 1, 1).map((p) => ({
    power: 0.85 + ((p.scale - 0.7) / 0.6) * 0.3,
    size: 0.85 + (p.turn / (Math.PI * 2)) * 0.3,
    offsetX: p.x * 0.12,
    offsetY: p.z * 0.12,
  }));
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Unlit, textureless effect mesh: shed dead attributes, honest bounds. */
function finishEffectMesh(mesh: Mesh, keepUv = false): Mesh {
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = false;
  mesh.occlusionType = Mesh.OCCLUSION_TYPE_NONE;
  mesh.removeVerticesData('normal');
  if (!keepUv) mesh.removeVerticesData('uv');
  mesh.refreshBoundingInfo();
  return mesh;
}

export function createEffects(
  scene: Scene,
  opts: { lowDetail: boolean; reducedFlash: boolean },
): MotionEffects {
  const { lowDetail, reducedFlash } = opts;
  const detail = effectsDetail(lowDetail);
  const alphaScale = reducedFlash ? 0.45 : 1;
  const countScale = (lowDetail ? 0.5 : 1) * (reducedFlash ? 0.55 : 1);
  const materials: StandardMaterial[] = [];

  // Bounded hex->colour cache: bursts/rings reuse parsed colours
  // instead of allocating Color3/Color4 objects per call.
  const colourCache = new Map<string, Color3>();
  const cachedColour = (hex: string): Color3 => {
    let colour = colourCache.get(hex);
    if (!colour) {
      if (colourCache.size >= 32) colourCache.clear();
      colour = Color3.FromHexString(hex);
      colourCache.set(hex, colour);
    }
    return colour;
  };
  const coreScratch = new Color3();
  const jitterTable = sparkJitter(20270101, 64);
  let jitterIndex = 0;

  // Soft round particle sprite, painted in code.
  const spriteSize = 64;
  const spriteData = new Uint8Array(spriteSize * spriteSize * 4).fill(255);
  for (let i = 0; i < spriteSize * spriteSize; i++) {
    const x = ((i % spriteSize) - spriteSize / 2 + 0.5) / (spriteSize / 2);
    const y = (Math.floor(i / spriteSize) - spriteSize / 2 + 0.5) / (spriteSize / 2);
    const edge = Math.max(0, 1 - Math.hypot(x, y));
    spriteData[i * 4 + 3] = Math.round(255 * edge ** 1.7);
  }
  const sprite = RawTexture.CreateRGBATexture(spriteData, spriteSize, spriteSize, scene, true);
  sprite.hasAlpha = true;

  // ---- burst pool ---------------------------------------------------------
  interface Burst {
    system: ParticleSystem;
    emitter: Vector3;
    busyUntilMs: number;
    started: boolean;
  }
  const burstCapacity = detail.burstCapacity;
  const makeBurst = (): Burst => {
    const system = new ParticleSystem('mw burst', burstCapacity, scene);
    system.particleTexture = sprite;
    const emitter = new Vector3();
    system.emitter = emitter;
    system.minEmitBox = new Vector3(-0.06, -0.06, -0.06);
    system.maxEmitBox = new Vector3(0.06, 0.06, 0.06);
    system.direction1 = new Vector3(-1, -0.55, -0.45);
    system.direction2 = new Vector3(1, 1, 0.45);
    system.minLifeTime = 0.32;
    system.maxLifeTime = 0.78;
    system.minSize = 0.09;
    system.maxSize = 0.24;
    system.addSizeGradient(0, 1);
    system.addSizeGradient(1, 0.15);
    system.gravity = new Vector3(0, -2.6, 0);
    system.emitRate = 0;
    system.blendMode = reducedFlash
      ? ParticleSystem.BLENDMODE_STANDARD
      : ParticleSystem.BLENDMODE_ADD;
    // Not started until first use, and stopped on retirement: an idle
    // pooled system costs no per-frame particle update at all.
    return { system, emitter, busyUntilMs: 0, started: false };
  };
  const burstPool = new Pool<Burst>(makeBurst, undefined, 8);
  const activeBursts: Burst[] = [];
  let now = 0;

  const burst = (position: Vec3Like, colourHex: string, strength: number): void => {
    const s = clamp(strength, 0.05, 1.5);
    let item: Burst;
    if (activeBursts.length >= 8) {
      // Steal the oldest: a capped pool must never grow without bound.
      item = activeBursts.shift()!;
    } else {
      item = burstPool.acquire();
    }
    activeBursts.push(item);
    if (!item.started) {
      item.system.start();
      item.started = true;
    }
    const colour = cachedColour(colourHex);
    if (reducedFlash) coreScratch.copyFrom(colour);
    else
      coreScratch.set(
        colour.r + (1 - colour.r) * 0.65,
        colour.g + (1 - colour.g) * 0.65,
        colour.b + (1 - colour.b) * 0.65,
      );
    const jitter = jitterTable[jitterIndex]!;
    jitterIndex = (jitterIndex + 1) % jitterTable.length;
    item.emitter.set(position.x + jitter.offsetX, position.y + jitter.offsetY, position.z);
    item.system.color1.set(coreScratch.r, coreScratch.g, coreScratch.b, 0.95 * alphaScale);
    item.system.color2.set(colour.r, colour.g, colour.b, 0.85 * alphaScale);
    item.system.colorDead.set(colour.r, colour.g, colour.b, 0);
    item.system.minSize = 0.09 * jitter.size;
    item.system.maxSize = 0.24 * jitter.size;
    item.system.minEmitPower = 1.1 * s * jitter.power;
    item.system.maxEmitPower = 3.4 * s * jitter.power;
    item.system.manualEmitCount = Math.max(
      4,
      Math.round(burstCapacity * countScale * clamp(s, 0.25, 1)),
    );
    item.busyUntilMs = now + 900;
  };

  // ---- ring pulse pool ----------------------------------------------------
  interface Ring {
    root: TransformNode;
    material: StandardMaterial;
    startMs: number;
    durationMs: number;
    maxRadius: number;
  }
  const makeRing = (): Ring => {
    const root = new TransformNode('mw ring pulse', scene);
    const material = new StandardMaterial('mw ring pulse', scene);
    material.disableLighting = true;
    material.diffuseColor.setAll(0);
    material.specularColor.setAll(0);
    material.alpha = 0;
    material.alphaMode = Constants.ALPHA_ADD;
    material.disableDepthWrite = true;
    material.backFaceCulling = false;
    materials.push(material);
    const torus = CreateTorus(
      'mw ring',
      { diameter: 2, thickness: 0.09, tessellation: detail.ringTess },
      scene,
    );
    const disc = CreateDisc(
      'mw ring disc',
      { radius: 0.96, tessellation: detail.ringDiscTess },
      scene,
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -0.01;
    // Same material, same root, never move apart: one merged mesh
    // (2 draws -> 1) at every tier, look unchanged.
    const ring = finishEffectMesh(Mesh.MergeMeshes([torus, disc], true)!);
    ring.name = 'mw ring';
    ring.material = material;
    ring.parent = root;
    root.setEnabled(false);
    return { root, material, startMs: 0, durationMs: 620, maxRadius: 2.3 };
  };
  const ringPool = new Pool<Ring>(makeRing, (r) => r.root.setEnabled(false), 5);
  const activeRings: Ring[] = [];

  const ringPulse = (position: Vec3Like, colourHex: string): void => {
    const ring =
      activeRings.length >= 5 ? activeRings.shift()! : ringPool.acquire();
    activeRings.push(ring);
    ring.root.position.set(position.x, position.y + 0.04, position.z);
    ring.root.scaling.setAll(0.25);
    ring.root.setEnabled(true);
    ring.material.emissiveColor.copyFrom(cachedColour(colourHex));
    ring.material.alpha = 0.75 * alphaScale;
    ring.startMs = now;
  };

  // ---- power wave pool ----------------------------------------------------
  interface Wave {
    root: TransformNode;
    coreMat: StandardMaterial;
    haloMat: StandardMaterial;
    ringMat: StandardMaterial;
    spinner: TransformNode;
    from: Vector3;
    to: Vector3;
    element: Element;
    startMs: number;
    durationMs: number;
    lastTrailMs: number;
  }
  const glowMaterial = (name: string, alpha = 1): StandardMaterial => {
    const m = new StandardMaterial(name, scene);
    m.disableLighting = true;
    m.diffuseColor.setAll(0);
    m.specularColor.setAll(0);
    m.alpha = alpha;
    m.alphaMode = Constants.ALPHA_ADD;
    m.disableDepthWrite = true;
    m.backFaceCulling = false;
    materials.push(m);
    return m;
  };
  const makeWave = (): Wave => {
    const root = new TransformNode('mw power wave', scene);
    const coreMat = glowMaterial('mw wave core');
    const haloMat = glowMaterial('mw wave halo', 0.3 * alphaScale);
    const ringMat = glowMaterial('mw wave ring', 0.85 * alphaScale);
    const core = finishEffectMesh(
      CreateSphere('mw wave core', { diameter: 0.52, segments: detail.waveSeg }, scene),
    );
    core.material = coreMat;
    core.parent = root;
    // Halo: a translucent sphere on high; on low a billboard impostor
    // card textured from the same shared sprite the bursts use (the
    // one texture in this file is the consolidated sheet — there is
    // nothing else to atlas), tinted through diffuse x texture.
    let halo: Mesh;
    if (detail.haloBillboard) {
      haloMat.diffuseTexture = sprite;
      haloMat.useAlphaFromDiffuseTexture = true;
      halo = finishEffectMesh(CreatePlane('mw wave halo', { width: 1.05, height: 1.05 }, scene), true);
      makeBillboard(halo);
    } else {
      halo = finishEffectMesh(
        CreateSphere('mw wave halo', { diameter: 1.05, segments: detail.waveSeg }, scene),
      );
    }
    halo.material = haloMat;
    halo.parent = root;
    const spinner = new TransformNode('mw wave spinner', scene);
    spinner.parent = root;
    // Two tilted rings and four trailing spikes read for every element:
    // flames, plasma hoops or orbiting earth shards, by colour. Same
    // material, same spinner, fixed relative transforms: merged into
    // one mesh (wave total 9 meshes -> 4) at every tier.
    const spinnerParts: Mesh[] = [];
    for (const tilt of [0, Math.PI / 2.4]) {
      const ring = CreateTorus(
        'mw wave ring',
        { diameter: 0.95, thickness: 0.055, tessellation: detail.waveRingTess },
        scene,
      );
      ring.rotation.x = Math.PI / 2 + tilt;
      spinnerParts.push(ring);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const spike = CreateCylinder(
        'mw wave spike',
        { diameterTop: 0.02, diameterBottom: 0.2, height: 0.72, tessellation: detail.spikeTess },
        scene,
      );
      spike.position.set(Math.cos(a) * 0.34, Math.sin(a) * 0.34, -0.42);
      spike.rotation.x = -Math.PI / 2;
      spinnerParts.push(spike);
    }
    const spinnerMesh = finishEffectMesh(Mesh.MergeMeshes(spinnerParts, true)!);
    spinnerMesh.name = 'mw wave rings';
    spinnerMesh.material = ringMat;
    spinnerMesh.parent = spinner;
    const shard = finishEffectMesh(CreatePolyhedron('mw wave shard', { type: 1, size: 0.2 }, scene));
    shard.material = coreMat;
    shard.position.set(0.42, 0.3, 0.1);
    shard.parent = spinner;
    root.setEnabled(false);
    return {
      root,
      coreMat,
      haloMat,
      ringMat,
      spinner,
      from: new Vector3(),
      to: new Vector3(),
      element: 'fire',
      startMs: 0,
      durationMs: 450,
      lastTrailMs: 0,
    };
  };
  const wavePool = new Pool<Wave>(makeWave, (w) => w.root.setEnabled(false), 4);
  const activeWaves: Wave[] = [];

  const powerWave = (from: Vec3Like, to: Vec3Like, element: Element): void => {
    const wave =
      activeWaves.length >= 4 ? activeWaves.shift()! : wavePool.acquire();
    activeWaves.push(wave);
    const colours = ELEMENT_COLOURS[element];
    const parsed = ELEMENT_PARSED[element];
    wave.element = element;
    wave.from.set(from.x, from.y, from.z);
    wave.to.set(to.x, to.y, to.z);
    wave.coreMat.emissiveColor.copyFrom(reducedFlash ? parsed.main : parsed.core);
    // Billboard halo tints through diffuse x sprite; sphere through emissive.
    if (detail.haloBillboard) wave.haloMat.diffuseColor.copyFrom(parsed.main);
    else wave.haloMat.emissiveColor.copyFrom(parsed.main);
    wave.ringMat.emissiveColor.copyFrom(parsed.main);
    const distance = Vector3.Distance(wave.from, wave.to);
    wave.durationMs = clamp((distance / 13) * 1000, 320, 680);
    wave.startMs = now;
    wave.lastTrailMs = now;
    wave.root.position.copyFrom(wave.from);
    wave.root.lookAt(wave.to);
    wave.root.setEnabled(true);
    burst(from, colours.main, 0.55);
  };

  const tmp = new Vector3();
  const ringScratch = { x: 0, y: 0, z: 0 };

  return {
    burst,
    powerWave,
    ringPulse,
    update(nowMs: number, dtMs: number): void {
      now = nowMs;
      void dtMs;
      // Retire finished bursts back to the pool.
      for (let i = activeBursts.length - 1; i >= 0; i--) {
        if (nowMs >= activeBursts[i]!.busyUntilMs) {
          const item = activeBursts[i]!;
          item.system.stop();
          item.started = false;
          burstPool.release(item);
          activeBursts.splice(i, 1);
        }
      }
      for (let i = activeRings.length - 1; i >= 0; i--) {
        const ring = activeRings[i]!;
        const t = (nowMs - ring.startMs) / ring.durationMs;
        if (t >= 1) {
          ringPool.release(ring);
          activeRings.splice(i, 1);
          continue;
        }
        const eased = 1 - (1 - t) ** 3;
        const radius = 0.25 + eased * ring.maxRadius;
        ring.root.scaling.set(radius, 1, radius);
        ring.material.alpha = 0.75 * alphaScale * (1 - t) ** 1.4;
      }
      for (let i = activeWaves.length - 1; i >= 0; i--) {
        const wave = activeWaves[i]!;
        const t = clamp((nowMs - wave.startMs) / wave.durationMs, 0, 1);
        // Ease in slightly, then fly: a thrown wave, not a teleport.
        const eased = t * t * (3 - 2 * t) * 0.25 + t * 0.75;
        Vector3.LerpToRef(wave.from, wave.to, eased, tmp);
        tmp.y += Math.sin(t * Math.PI) * 0.32;
        wave.root.position.copyFrom(tmp);
        wave.spinner.rotation.z = nowMs / 130;
        const pulse = 1 + Math.sin(nowMs / 90) * 0.1;
        wave.root.scaling.setAll(pulse * (0.7 + t * 0.45));
        if (nowMs - wave.lastTrailMs >= 55 && t < 0.92) {
          wave.lastTrailMs = nowMs;
          burst(tmp, ELEMENT_COLOURS[wave.element].main, 0.3);
        }
        if (t >= 1) {
          const colours = ELEMENT_COLOURS[wave.element];
          burst(wave.to, colours.main, 1.25);
          burst(wave.to, colours.deep, 0.8);
          ringScratch.x = wave.to.x;
          ringScratch.y = wave.to.y - 1.4;
          ringScratch.z = wave.to.z;
          ringPulse(ringScratch, colours.main);
          wavePool.release(wave);
          activeWaves.splice(i, 1);
        }
      }
    },
    dispose(): void {
      for (const item of activeBursts) item.system.dispose();
      activeBursts.length = 0;
      // Pooled-but-idle items are reachable only through the pool; the
      // scene owns their meshes/systems, so dispose by name sweep.
      for (const system of [...scene.particleSystems])
        if (system.name === 'mw burst') system.dispose();
      for (const ring of activeRings) ring.root.dispose(false, false);
      activeRings.length = 0;
      for (const wave of activeWaves) wave.root.dispose(false, false);
      activeWaves.length = 0;
      for (const node of [...scene.transformNodes])
        if (node.name === 'mw ring pulse' || node.name === 'mw power wave')
          node.dispose(false, false);
      for (const m of materials) m.dispose();
      sprite.dispose();
    },
  };
}
