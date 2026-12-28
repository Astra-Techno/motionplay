/**
 * Fireworks over the stands for a six: soft bursts that open, sink and fade. No flicker and no
 * flash: a burst takes a second and a half to go. Each is one small mesh that only grows.
 */
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Stage } from '@mp/game-kit';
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

function burst(random: () => number, colour: Color3): Sculpt {
  const s = new Sculpt();
  const n = [0, 0, -1] as const;
  const rays = 130;
  for (let i = 0; i < rays; i++) {
    // Even directions on a ball, seen flat: thin trails that hang down a little at their ends.
    const h = 1 - (2 * (i + 0.5)) / rays;
    const a = i * 2.39996;
    const across = Math.sqrt(1 - h * h);
    const far = 0.72 + 0.32 * random();
    const [x, y] = [Math.cos(a) * across * far, h * far];
    const d = Math.hypot(x, y) || 1;
    const thin = 0.0085;
    const [ox, oy] = [(-y / d) * thin, (x / d) * thin];
    const tail = 0.3 + 0.25 * random();
    const hot = 0.25 + 0.6 * random();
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

export function fireworks(
  stage: Stage,
  mesh: (name: string, s: Sculpt, m: StandardMaterial, still: boolean) => Mesh,
  random: () => number,
) {
  const list = bursts.map((b, i) => {
    const m = new StandardMaterial('cr burst ' + i, stage.scene);
    m.disableLighting = true;
    m.emissiveColor.setAll(1);
    m.specularColor.setAll(0);
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    m.alphaMode = Constants.ALPHA_ADD;
    const part = mesh('burst ' + i, burst(random, Color3.FromHexString(b.colour)), m, false);
    part.hasVertexAlpha = true;
    part.isVisible = false;
    return { b, m, part };
  });
  return {
    /** `age`: seconds since a six was hit; anything large is a quiet sky. */
    draw(age: number): void {
      for (const { b, m, part } of list) {
        const now = burstAt(age - b.at);
        if (part.isVisible !== (now !== null)) part.isVisible = now !== null;
        if (!now) continue;
        part.position.set(b.x, b.y - now.fall * b.size, 74);
        part.scaling.setAll(b.size * now.size);
        m.alpha = now.light;
      }
    },
    dispose(): void {
      for (const { m } of list) m.dispose();
    },
  };
}
