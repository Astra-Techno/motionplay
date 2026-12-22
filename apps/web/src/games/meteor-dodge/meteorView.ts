/** Draws the meteors of the rules: burning rocks, spiky balls, ships and crystals, with effects. */
import '@babylonjs/core/Particles/particleSystemComponent';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Material } from '@babylonjs/core/Materials/material';
import { MultiMaterial } from '@babylonjs/core/Materials/multiMaterial';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { loadModel, type Game } from '@mp/game-kit';
import crystalUrl from './assets/crystal.glb?url';
import meteorUrl from './assets/meteor.glb?url';
import shipUrl from './assets/ship.glb?url';
import spikeUrl from './assets/spike-ball.glb?url';
import stoneUrl from './assets/rock-small.glb?url';
import { GROUND_Y, LANE_WIDTH } from './world';
import type { Meteor, MeteorKind } from './rules';

const FAR = 62;
const CHUNKS = 12;
const CHUNK_MS = 1100;
/** Each kind has its own shape, colour and height, so it can be told apart from far away. */
const LOOK: Record<
  MeteorKind,
  { url: string; glow: Color3; y: number; scale: number; xs?: readonly number[] }
> = {
  rock: { url: meteorUrl, glow: new Color3(1, 0.3, 0.08), y: GROUND_Y + 1.45, scale: 0.5 },
  low: {
    url: spikeUrl,
    glow: new Color3(1, 0.62, 0.1),
    y: GROUND_Y + 0.5,
    scale: 0.28,
    xs: [-3.9, -2.6, -1.3, 0, 1.3, 2.6, 3.9],
  },
  high: { url: shipUrl, glow: new Color3(0.3, 0.75, 1), y: GROUND_Y + 3.25, scale: 0.85, xs: [0] },
  crystal: { url: crystalUrl, glow: new Color3(0.15, 1, 0.45), y: GROUND_Y + 1.1, scale: 1.35 },
};

interface Drawn {
  readonly root: TransformNode;
  readonly bodies: readonly InstancedMesh[];
  readonly trails: readonly ParticleSystem[];
  readonly marks: readonly Mesh[];
}

export interface MeteorView {
  /** Shows exactly these meteors where the rules say they are. */
  draw(meteors: readonly Meteor[], dtMs: number): void;
  burst(meteor: Meteor): void;
  clear(): void;
}

/** Ground speed that matches a meteor: units per ms. */
export const speedOf = (m: Meteor): number => FAR / m.travelMs;

const middleOf = (m: Meteor): number =>
  m.kind === 'rock'
    ? (m.lanes.reduce<number>((a, b) => a + b, 0) / m.lanes.length) * LANE_WIDTH
    : 0;

export async function createMeteorView(game: Game): Promise<MeteorView> {
  const { scene, stage } = game;

  const paint = (
    name: string,
    w: number,
    h: number,
    draw: (g: CanvasRenderingContext2D) => void,
  ) => {
    const t = new DynamicTexture(name, { width: w, height: h }, scene, true);
    draw(t.getContext() as unknown as CanvasRenderingContext2D);
    t.hasAlpha = true;
    t.update();
    return t;
  };
  const spark = paint('spark', 64, 64, (g) => {
    const soft = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    soft.addColorStop(0, 'rgba(255,255,255,1)');
    soft.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    soft.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = soft;
    g.fillRect(0, 0, 64, 64);
  });
  const flat = (name: string, color: Color3, texture: DynamicTexture): StandardMaterial => {
    const m = new StandardMaterial(name, scene);
    m.emissiveColor = color;
    m.opacityTexture = texture;
    m.disableLighting = true;
    return m;
  };
  // Danger strip on the ground: strong near the rock, fading towards the far end.
  const strip = flat(
    'strip',
    new Color3(1, 0.16, 0.1),
    paint('strip', 64, 256, (g) => {
      const fade = g.createLinearGradient(0, 0, 0, 256);
      fade.addColorStop(0, 'rgba(255,255,255,0)');
      fade.addColorStop(0.5, 'rgba(255,255,255,0.16)');
      fade.addColorStop(1, 'rgba(255,255,255,0.4)');
      g.fillStyle = fade;
      g.fillRect(0, 0, 64, 256);
    }),
  );
  const shadow = flat('blob', Color3.Black(), spark);
  shadow.alpha = 0.75;

  const load = async (kind: MeteorKind): Promise<Mesh> => {
    const model = await loadModel(scene, LOOK[kind].url);
    const light = LOOK[kind].glow.toLinearSpace();
    const parts: (Material | null)[] =
      model.material instanceof MultiMaterial ? model.material.subMaterials : [model.material];
    for (const m of parts) {
      if (!(m instanceof PBRMaterial)) continue;
      if (kind === 'crystal') m.emissiveColor = light.scale(0.8);
      else if (kind === 'low') m.emissiveColor = light.scale(0.14);
      else if (kind === 'rock') {
        // Its own paint glows: the cracks are red, the crust is nearly black.
        m.emissiveTexture = m.albedoTexture;
        m.emissiveColor = new Color3(2.6, 0.9, 0.4);
      } else if (kind === 'high') m.emissiveColor = new Color3(0.05, 0.01, 0.05);
    }
    if (kind === 'crystal') stage.glow.addIncludedOnlyMesh(model);
    return model;
  };
  const [rock, low, high, crystal, stone] = await Promise.all([
    load('rock'),
    load('low'),
    load('high'),
    load('crystal'),
    loadModel(scene, stoneUrl),
  ]);
  const models = { rock, low, high, crystal };

  const drawn = new Map<number, Drawn>();

  function trailOf(
    emitter: Vector3,
    color: Color3,
    at: Vector3,
    box: Vector3,
    size: number,
    rate: number,
  ): ParticleSystem {
    const p = new ParticleSystem('trail', 400, scene);
    p.particleTexture = spark;
    p.emitter = emitter; // follows the meteor, stays behind in the world
    p.minEmitBox = at.subtract(box);
    p.maxEmitBox = at.add(box);
    p.addColorGradient(0, new Color4(1, 0.95, 0.7, 0.9));
    p.addColorGradient(0.25, new Color4(color.r, color.g, color.b, 0.75));
    p.addColorGradient(1, new Color4(color.r * 0.25, color.g * 0.1, color.b * 0.3, 0));
    p.addSizeGradient(0, size);
    p.addSizeGradient(1, size * 0.25);
    p.minLifeTime = 0.18;
    p.maxLifeTime = 0.5;
    // Additive sprites cost fill rate, which TV graphics chips have least of.
    p.emitRate = stage.isLowDetail() ? rate * 0.5 : rate;
    p.blendMode = ParticleSystem.BLENDMODE_ADD;
    p.gravity = Vector3.Zero();
    p.direction1 = new Vector3(-1, 0.3, 3);
    p.direction2 = new Vector3(1, 2.5, 8);
    p.start();
    return p;
  }

  function create(m: Meteor): Drawn {
    const look = LOOK[m.kind];
    const root = new TransformNode(`meteor-${m.id}`, scene);
    root.position.set(0, look.y, FAR);
    const xs = look.xs ?? m.lanes.map((l) => l * LANE_WIDTH);
    const bodies = xs.map((x, i) => {
      const mesh = models[m.kind].createInstance(`meteor-${m.id}-${i}`);
      mesh.parent = root;
      mesh.position.x = x;
      mesh.scaling.setAll(look.scale);
      if (m.kind === 'high') mesh.rotation.y = Math.PI;
      else mesh.rotation.y = game.random() * 6;
      return mesh;
    });
    const marks = xs.map((x) => {
      const wide = m.kind === 'high' ? 9 : m.kind === 'low' ? 1.6 : 3.6;
      const s = MeshBuilder.CreateGround(
        'blob',
        { width: wide, height: m.kind === 'high' ? 3 : wide },
        scene,
      );
      s.parent = root;
      s.position.set(x, GROUND_Y + 0.08 - look.y, 0);
      s.material = shadow;
      return s;
    });
    if (m.kind === 'rock')
      for (const l of m.lanes) {
        const s = MeshBuilder.CreateGround(
          'strip',
          { width: LANE_WIDTH * 0.94, height: FAR },
          scene,
        );
        s.position.set(l * LANE_WIDTH, GROUND_Y + 0.09, FAR / 2 - 3);
        s.material = strip;
        marks.push(s);
      }
    const at = root.position;
    const { glow } = look;
    const trails =
      m.kind === 'rock'
        ? xs.map((x) =>
            trailOf(at, glow, new Vector3(x, 0.25, 0.1), new Vector3(0.8, 0.8, 0.4), 1.9, 260),
          )
        : m.kind === 'high'
          ? [-1.1, 1.1].map((x) =>
              trailOf(at, glow, new Vector3(x, 0.1, 3), new Vector3(0.15, 0.15, 0.2), 0.8, 160),
            )
          : m.kind === 'low'
            ? [trailOf(at, glow, new Vector3(0, -0.3, 0.4), new Vector3(4.4, 0.15, 0.2), 0.6, 200)]
            : [trailOf(at, glow, new Vector3(0, 0.9, 0), new Vector3(1, 0.9, 0.5), 0.35, 60)];
    return { root, bodies, trails, marks };
  }

  function remove(id: number, d: Drawn): void {
    for (const mesh of [...d.bodies, ...d.marks]) mesh.dispose();
    for (const t of d.trails) {
      // Let the last sparks fade; the texture is shared, so it stays.
      t.emitter = d.root.position.clone();
      t.disposeOnStop = false;
      t.stop();
      setTimeout(() => {
        if (!scene.isDisposed) t.dispose(false);
      }, 700);
    }
    d.root.dispose();
    drawn.delete(id);
  }

  // Flying pieces and a ring for every burst; made once and used again.
  const chunkOf = (model: Mesh, name: string) =>
    Array.from({ length: CHUNKS }, (_, i) => {
      const mesh = model.createInstance(`${name}-${i}`);
      mesh.setEnabled(false);
      return { mesh, speed: new Vector3(), left: 0, size: 0 };
    });
  const stones = chunkOf(stone, 'stone');
  const shards = chunkOf(crystal, 'shard');
  const ring = MeshBuilder.CreateTorus(
    'ring',
    { diameter: 2, thickness: 0.12, tessellation: 40 },
    scene,
  );
  ring.rotation.x = Math.PI / 2;
  const ringMat = new StandardMaterial('ring', scene);
  ringMat.disableLighting = true;
  ring.material = ringMat;
  ring.setEnabled(false);
  let ringLeft = 0;

  game.onAnyFrame((dtMs) => {
    const dt = dtMs / 1000;
    for (const c of [...stones, ...shards]) {
      if (c.left <= 0) continue;
      c.left -= dtMs;
      c.speed.y -= 20 * dt;
      c.mesh.position.addInPlace(c.speed.scale(dt));
      if (c.mesh.position.y < GROUND_Y + 0.15) {
        c.mesh.position.y = GROUND_Y + 0.15;
        c.speed.set(c.speed.x * 0.6, -c.speed.y * 0.4, c.speed.z * 0.6);
      }
      c.mesh.rotation.x += dt * 7;
      c.mesh.rotation.z += dt * 5;
      c.mesh.scaling.setAll(c.size * Math.min(1, Math.max(0, c.left) / 350));
      if (c.left <= 0) c.mesh.setEnabled(false);
    }
    if (ringLeft > 0) {
      ringLeft = Math.max(0, ringLeft - dtMs);
      const k = 1 - ringLeft / 420;
      ring.scaling.setAll(0.5 + 3.2 * Math.sqrt(k));
      ringMat.alpha = (1 - k) * 0.8;
      if (ringLeft === 0) ring.setEnabled(false);
    }
  });

  return {
    draw(meteors, dtMs): void {
      const live = new Set(meteors.map((m) => m.id));
      for (const [id, d] of [...drawn]) if (!live.has(id)) remove(id, d);
      for (const m of meteors) {
        let d = drawn.get(m.id);
        if (!d) drawn.set(m.id, (d = create(m)));
        d.root.position.z = m.arrivesIn * speedOf(m);
        // Grows in quickly instead of popping up.
        const grown = Math.min(1, (m.travelMs - m.arrivesIn) / 350);
        for (const [i, mesh] of d.bodies.entries()) {
          mesh.scaling.setAll(LOOK[m.kind].scale * grown);
          if (m.kind === 'rock') mesh.rotation.x -= dtMs * 0.005;
          else if (m.kind === 'low') mesh.rotation.x -= dtMs * 0.011;
          else if (m.kind === 'crystal') mesh.rotation.y += dtMs * 0.002;
          else mesh.rotation.z = Math.sin(m.arrivesIn / 260 + i) * 0.05;
        }
        if (m.arrivesIn < 0 && m.kind === 'rock')
          for (const s of d.marks) if (s.name === 'strip') s.setEnabled(false);
      }
    },
    burst(m): void {
      const { glow, y } = LOOK[m.kind];
      const at = new Vector3(middleOf(m), y + 0.4, Math.max(0.5, m.arrivesIn * speedOf(m)));
      for (const c of m.kind === 'crystal' ? shards : stones) {
        c.left = CHUNK_MS * (0.7 + 0.3 * game.random());
        c.size = m.kind === 'crystal' ? 0.28 + 0.2 * game.random() : 0.12 + 0.16 * game.random();
        c.mesh.position.copyFrom(at);
        c.speed.set((game.random() - 0.5) * 15, 3 + game.random() * 8, (game.random() - 0.3) * 8);
        c.mesh.setEnabled(true);
      }
      ring.position.copyFrom(at);
      ringMat.emissiveColor = glow;
      ring.setEnabled(true);
      ringLeft = 420;

      const p = new ParticleSystem('burst', 160, scene);
      p.particleTexture = spark;
      p.emitter = at;
      p.color1 = new Color4(glow.r, glow.g, glow.b, 1);
      p.color2 = new Color4(1, 1, 0.8, 1);
      p.colorDead = new Color4(0, 0, 0, 0);
      p.minSize = 0.2;
      p.maxSize = 0.8;
      p.minLifeTime = 0.3;
      p.maxLifeTime = 0.8;
      p.blendMode = ParticleSystem.BLENDMODE_ADD;
      p.gravity = new Vector3(0, -9, 0);
      p.createSphereEmitter(0.4);
      p.minEmitPower = 4;
      p.maxEmitPower = 12;
      p.manualEmitCount = stage.isLowDetail() ? 65 : 130;
      p.start();
      setTimeout(() => {
        if (!scene.isDisposed) p.dispose(false);
      }, 1000);
    },
    clear(): void {
      for (const [id, d] of [...drawn]) remove(id, d);
    },
  };
}
