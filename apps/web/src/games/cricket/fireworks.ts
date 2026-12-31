/**
 * Fireworks over the stands for a six: soft bursts that open, sink and fade. No flicker and no
 * flash: a burst takes a second and a half to go. Each is one small flat mesh that only grows,
 * turned to face the camera (a billboard impostor: the rays have no depth to show). Bursts come
 * from a pool, one per colour because the colour is painted into the rays: the first six builds
 * them, later sixes reuse the same meshes and materials, and a game with no six builds none.
 * The rays themselves are procedural: golden-angle directions varied by a seeded scatter, so
 * every burst is the same every time and nothing is stored.
 */
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { makeBillboard, Pool, scatter, type Stage } from '@mp/game-kit';
import { Sculpt } from './sculpt';

/** Never more than three open in one second. When (seconds after the hit), where, how large, and which colour. */
export const bursts = [
  { at: 0.75, x: -26, y: 23, size: 7.5, colour: '#ffd23c' },
  { at: 1.15, x: 17, y: 25, size: 8.5, colour: '#3cf0a0' },
  { at: 1.6, x: -8, y: 26, size: 9, colour: '#ff6a5c' },
  { at: 1.85, x: 33, y: 22, size: 7, colour: '#6cc6ff' },
  { at: 2.25, x: 5, y: 22, size: 7.5, colour: '#ffd23c' },
] as const;
const lifeS = 1.5;

/** Size (0 to 1), fall and light of a burst this long (seconds) after it opened. */
export function burstAt(age: number): { size: number; fall: number; light: number } | null {
  if (age < 0 || age >= lifeS) return null;
  const u = age / lifeS;
  return {
    size: 1 - (1 - u) ** 3,
    fall: u * u * 0.28,
    light: Math.min(1, u * 14) * (1 - u) ** 1.3,
  };
}

/**
 * How each ray of a burst varies: how far it reaches, how long its tail is, and how hot its tip
 * burns. Seeded scatter, so the same colour always opens the same way.
 */
export function burstRays(
  seed: number,
  rays: number,
): readonly { far: number; tail: number; hot: number }[] {
  return scatter(seed, rays, 1, 1).map((p) => ({
    far: 0.72 + 0.32 * ((p.scale - 0.7) / 0.6),
    tail: 0.3 + 0.25 * (p.turn / (Math.PI * 2)),
    hot: 0.25 + 0.6 * (p.x + 0.5),
  }));
}

function burst(seed: number, rays: number, colour: Color3): Sculpt {
  const s = new Sculpt();
  const n = [0, 0, -1] as const;
  const varied = burstRays(seed, rays);
  for (let i = 0; i < rays; i++) {
    // Even directions on a ball, seen flat: thin trails that hang down a little at their ends.
    const h = 1 - (2 * (i + 0.5)) / rays;
    const a = i * 2.39996;
    const across = Math.sqrt(1 - h * h);
    const { far, tail, hot } = varied[i]!;
    const [x, y] = [Math.cos(a) * across * far, h * far];
    const d = Math.hypot(x, y) || 1;
    const thin = 0.0085;
    const [ox, oy] = [(-y / d) * thin, (x / d) * thin];
    const tip = [colour.r + hot, colour.g + hot, colour.b + hot].map((v) => Math.min(1.3, v));
    const c = [colour.r, colour.g, colour.b] as const;
    const [mx, my] = [x * 0.8, y * 0.8 + 0.012];
    const k = s.point([x * tail, y * tail, 0], n, c, 0);
    s.point([mx + ox, my + oy, 0], n, c, 0.55);
    s.point([mx - ox, my - oy, 0], n, c, 0.55);
    s.point([x + ox * 1.5, y + oy * 1.5 - 0.02, 0], n, tip as unknown as typeof c, 1);
    s.point([x - ox * 1.5, y - oy * 1.5 - 0.02, 0], n, tip as unknown as typeof c, 1);
    s.indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4);
  }
  return s;
}

interface Slot {
  readonly m: StandardMaterial;
  readonly part: Mesh;
}

export function fireworks(
  stage: Stage,
  mesh: (name: string, s: Sculpt, m: StandardMaterial, still: boolean) => Mesh,
) {
  // A weak chip opens a thinner burst: fewer rays, the same shape and timing.
  const rays = stage.isLowDetail() ? 80 : 130;
  const made: Slot[] = [];
  const pools = new Map<string, Pool<Slot>>();
  const poolFor = (colour: string): Pool<Slot> => {
    let pool = pools.get(colour);
    if (!pool) {
      pool = new Pool<Slot>(
        () => {
          const m = new StandardMaterial('cr burst ' + colour, stage.scene);
          m.disableLighting = true;
          m.emissiveColor.setAll(1);
          m.specularColor.setAll(0);
          m.backFaceCulling = false;
          m.disableDepthWrite = true;
          m.alphaMode = Constants.ALPHA_ADD;
          const seed = parseInt(colour.slice(1), 16);
          const part = mesh(
            'burst ' + colour,
            burst(seed, rays, Color3.FromHexString(colour)),
            m,
            false,
          );
          part.hasVertexAlpha = true;
          part.isVisible = false;
          makeBillboard(part);
          const slot = { m, part };
          made.push(slot);
          return slot;
        },
        (slot) => {
          slot.part.isVisible = false;
        },
        // Two bursts share the gold; no colour ever needs more than that at once.
        2,
      );
      pools.set(colour, pool);
    }
    return pool;
  };
  const open: (Slot | null)[] = bursts.map(() => null);
  return {
    /** `age`: seconds since a six was hit; anything large is a quiet sky. */
    draw(age: number): void {
      bursts.forEach((b, i) => {
        const now = burstAt(age - b.at);
        if (!now) {
          if (open[i]) poolFor(b.colour).release(open[i]!);
          open[i] = null;
          return;
        }
        const slot = (open[i] ??= poolFor(b.colour).acquire());
        slot.part.isVisible = true;
        slot.part.position.set(b.x, b.y - now.fall * b.size, 74);
        slot.part.scaling.setAll(b.size * now.size);
        slot.m.alpha = now.light;
      });
    },
    /** Meshes and materials the pool has built so far (proof of reuse, and of building none). */
    get built(): number {
      return made.length;
    },
    dispose(): void {
      for (const { m, part } of made) {
        part.dispose();
        m.dispose();
      }
      made.length = 0;
      pools.clear();
      open.fill(null);
    },
  };
}
