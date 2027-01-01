/**
 * Pooled combat effects: particle bursts, elemental power waves and
 * ground ring pulses. Everything is built once and reused through the
 * kit Pool; counts are capped, and nothing strobes — pulses are slow
 * fades, and `reducedFlash` halves particle counts and opacity and
 * drops the white-hot core colour.
 */
import { Constants } from '@babylonjs/core/Engines/constants';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { CreatePolyhedron } from '@babylonjs/core/Meshes/Builders/polyhedronBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Particles/particleSystemComponent';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import type { Scene } from '@babylonjs/core/scene';
import { Pool } from '@mp/game-kit';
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

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function createEffects(
  scene: Scene,
  opts: { lowDetail: boolean; reducedFlash: boolean },
): MotionEffects {
  const { lowDetail, reducedFlash } = opts;
  const alphaScale = reducedFlash ? 0.45 : 1;
  const countScale = (lowDetail ? 0.5 : 1) * (reducedFlash ? 0.55 : 1);
  const materials: StandardMaterial[] = [];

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
  }
  const burstCapacity = lowDetail ? 42 : 90;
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
    system.start();
    return { system, emitter, busyUntilMs: 0 };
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
    const colour = Color3.FromHexString(colourHex);
    const core = reducedFlash
      ? colour
      : Color3.Lerp(colour, Color3.White(), 0.65);
    item.emitter.set(position.x, position.y, position.z);
    item.system.color1 = new Color4(core.r, core.g, core.b, 0.95 * alphaScale);
    item.system.color2 = new Color4(colour.r, colour.g, colour.b, 0.85 * alphaScale);
    item.system.colorDead = new Color4(colour.r, colour.g, colour.b, 0);
    item.system.minEmitPower = 1.1 * s;
    item.system.maxEmitPower = 3.4 * s;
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
      { diameter: 2, thickness: 0.09, tessellation: lowDetail ? 28 : 44 },
      scene,
    );
    torus.material = material;
    torus.isPickable = false;
    torus.alwaysSelectAsActiveMesh = true;
    torus.parent = root;
    const disc = CreateDisc(
      'mw ring disc',
      { radius: 0.96, tessellation: lowDetail ? 24 : 36 },
      scene,
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -0.01;
    disc.material = material;
    disc.isPickable = false;
    disc.alwaysSelectAsActiveMesh = true;
    disc.parent = root;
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
    ring.material.emissiveColor = Color3.FromHexString(colourHex);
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
    const core = CreateSphere('mw wave core', { diameter: 0.52, segments: lowDetail ? 10 : 16 }, scene);
    core.material = coreMat;
    core.isPickable = false;
    core.alwaysSelectAsActiveMesh = true;
    core.parent = root;
    const halo = CreateSphere('mw wave halo', { diameter: 1.05, segments: lowDetail ? 10 : 16 }, scene);
    halo.material = haloMat;
    halo.isPickable = false;
    halo.alwaysSelectAsActiveMesh = true;
    halo.parent = root;
    const spinner = new TransformNode('mw wave spinner', scene);
    spinner.parent = root;
    // Two tilted rings and four trailing spikes read for every element:
    // flames, plasma hoops or orbiting earth shards, by colour.
    for (const tilt of [0, Math.PI / 2.4]) {
      const ring = CreateTorus(
        'mw wave ring',
        { diameter: 0.95, thickness: 0.055, tessellation: lowDetail ? 22 : 34 },
        scene,
      );
      ring.material = ringMat;
      ring.isPickable = false;
      ring.alwaysSelectAsActiveMesh = true;
      ring.rotation.x = Math.PI / 2 + tilt;
      ring.parent = spinner;
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const spike = CreateCylinder(
        'mw wave spike',
        { diameterTop: 0.02, diameterBottom: 0.2, height: 0.72, tessellation: 7 },
        scene,
      );
      spike.material = ringMat;
      spike.isPickable = false;
      spike.alwaysSelectAsActiveMesh = true;
      spike.position.set(Math.cos(a) * 0.34, Math.sin(a) * 0.34, -0.42);
      spike.rotation.x = -Math.PI / 2;
      spike.parent = spinner;
    }
    const shard = CreatePolyhedron('mw wave shard', { type: 1, size: 0.2 }, scene);
    shard.material = coreMat;
    shard.isPickable = false;
    shard.alwaysSelectAsActiveMesh = true;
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
    wave.element = element;
    wave.from.set(from.x, from.y, from.z);
    wave.to.set(to.x, to.y, to.z);
    wave.coreMat.emissiveColor = Color3.FromHexString(reducedFlash ? colours.main : colours.core);
    wave.haloMat.emissiveColor = Color3.FromHexString(colours.main);
    wave.ringMat.emissiveColor = Color3.FromHexString(colours.main);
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
          burstPool.release(activeBursts[i]!);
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
          ringPulse(
            { x: wave.to.x, y: wave.to.y - 1.4, z: wave.to.z },
            colours.main,
          );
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
