/** Paints butterflies, fish, koi, jellyfish, fireflies and rings on the water. Pure. */
import { darker, lighter, mixed } from '../brushes/tints';
import type { RGB } from '../core/types';
import { Flock, type Being } from './life';
import type { Quads } from './quads';

type Three = readonly [RGB, RGB, RGB];
const c = (r: number, g: number, b: number): RGB => [r, g, b];
const wings: readonly (readonly [cell: number, tint: Three])[] = [
  [20, [c(1, 0.5, 0.1), c(1, 0.74, 0.24), c(1, 0.95, 0.84)]],
  [22, [c(0.1, 0.52, 1), c(0.24, 0.86, 1), c(0.9, 0.98, 1)]],
  [21, [c(1, 0.84, 0.3), c(0.3, 0.6, 1), c(1, 0.4, 0.26)]],
  [23, [c(0.86, 0.28, 0.5), c(1, 0.62, 0.32), c(0.5, 0.9, 1)]],
  [22, [c(0.62, 0.36, 1), c(0.92, 0.6, 1), c(1, 0.94, 1)]],
  [20, [c(0.95, 0.34, 0.46), c(1, 0.66, 0.7), c(1, 0.95, 0.9)]],
];
const fishes: readonly Three[] = [
  [c(1, 0.76, 0.12), c(0.18, 0.44, 1), c(1, 1, 1)],
  [c(1, 0.45, 0.2), c(1, 0.94, 0.86), c(1, 0.8, 0.5)],
  [c(0.2, 0.85, 0.9), c(0.55, 0.35, 1), c(1, 0.95, 0.8)],
  [c(1, 0.5, 0.62), c(1, 0.86, 0.4), c(1, 1, 1)],
];
const kois: readonly (readonly [cell: number, tint: Three])[] = [
  [48, [c(1, 0.95, 0.9), c(1, 0.34, 0.12), c(1, 0.75, 0.3)]],
  [49, [c(1, 0.68, 0.18), c(0.98, 0.94, 0.9), c(1, 0.42, 0.16)]],
  [48, [c(1, 0.96, 0.93), c(0.88, 0.14, 0.14), c(1, 0.62, 0.4)]],
  [49, [c(1, 0.56, 0.2), c(1, 0.72, 0.28), c(1, 0.4, 0.12)]],
];
const quarter = Math.PI / 2;
const wrap = (a: number): number => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

function plain(q: Quads, now: number): void {
  q.birth = now - 9;
  q.grow = 0.01;
  q.sway = q.flex = q.warp = q.light = 0;
  q.gain = q.alpha = 1;
}
const dark: Three = [c(0, 0.01, 0.02), c(0, 0.01, 0.02), c(0, 0, 0)];

/** Two wings that open and close; at rest slowly, in the air quickly. */
export function butterfly(q: Quads, b: Being, unit: number, now: number, calm: boolean): void {
  const here = Flock.presence(b);
  if (here <= 0) return;
  const [cell, tint] = wings[b.look % wings.length]!;
  const s = 0.34 * unit * b.size * (0.72 + 0.4 * b.near) * (0.6 + 0.4 * here);
  const beat = b.age * (calm ? 8 : 14) + b.look;
  // A few beats, then it glides.
  const glide = 0.5 + 0.5 * Math.sin(b.age * 1.7 + b.look);
  const fly = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(beat)) * (1 - 0.5 * glide) + 0.29 * glide;
  const rest = 0.5 + 0.42 * Math.sin(now * 1.25 + b.look);
  const open = Math.min(1, fly + (rest - fly) * b.sits);
  const own = ((b.look % 7) - 3) * 0.16;
  const turn = own + wrap(b.turn - quarter - own) * (1 - b.sits);
  const deep = 0.12 * (1 - b.near);
  plain(q, now);
  q.cell = cell;
  q.alpha = here;
  q.gain = 1.08;
  const a = darker(tint[0], deep);
  const m = darker(tint[1], deep);
  // The wing away from the light is a little darker, so the pair has depth.
  const far = 0.3 * (1 - open) + 0.08;
  q.tint(darker(a, far), darker(m, far), tint[2]);
  q.stamp(b.x, b.y, s * open, s, turn, 1, -1, 0);
  q.tint(a, m, tint[2]);
  q.stamp(b.x, b.y, s * Math.min(1, open * 1.06), s, turn, 1, 0, 1);
}

export function fish(q: Quads, b: Being, unit: number, now: number, sea: RGB): void {
  const here = Flock.presence(b);
  if (here <= 0) return;
  const s = 0.44 * unit * b.size * (0.55 + 0.6 * b.near);
  // Turns round through its narrow side.
  const face = Math.max(-1, Math.min(1, Math.cos(b.turn) * 2.4));
  const wide = Math.sign(face || 1) * Math.max(0.24, Math.abs(face));
  const rise = Math.max(-0.5, Math.min(0.5, Math.sin(b.turn) * 0.6)) * Math.sign(wide);
  const tint = fishes[b.look % fishes.length]!;
  const deep = 0.42 * (1 - b.near) + 0.03;
  plain(q, now);
  q.cell = 54;
  q.alpha = here;
  q.warp = -0.34;
  q.phase = b.age * 6.5;
  q.gain = 1.15;
  q.tint(mixed(tint[0], sea, deep), mixed(tint[1], sea, deep), mixed(tint[2], sea, deep));
  q.stamp(b.x, b.y, s * wide, s * 0.92, rise);
  q.warp = 0;
}
export function jelly(q: Quads, b: Being, unit: number, now: number): void {
  const here = Flock.presence(b);
  if (here <= 0) return;
  const s = 0.62 * unit * b.size * (0.6 + 0.5 * b.near);
  const beat = Math.sin(b.age * 1.7);
  plain(q, now);
  q.cell = 0;
  q.light = 1;
  q.gain = 0.24 * here;
  q.tint(c(0.5, 0.4, 1), c(0.7, 0.6, 1), c(1, 0.9, 1));
  q.stamp(b.x, b.y + s * 0.3, s * 1.7, s * 1.5);
  q.cell = 55;
  q.light = 0.45;
  q.gain = 0.95;
  q.alpha = 0.85 * here;
  q.warp = 0.16;
  q.phase = b.age * 1.7;
  q.tint(c(0.5, 0.36, 0.95), c(0.95, 0.55, 0.95), c(1, 0.86, 1));
  q.stamp(b.x, b.y, s * (1 + 0.07 * beat), s * (1 - 0.05 * beat), Math.sin(b.age * 0.4) * 0.14);
  q.warp = 0;
}
/** Seen from above through the water; smaller towards the far bank. */
export function koi(q: Quads, b: Being, unit: number, now: number, far: number, sea: RGB): void {
  const here = Flock.presence(b);
  if (here <= 0) return;
  const s = 0.86 * unit * b.size * (1 - 0.55 * far);
  const [cell, tint] = kois[b.look % kois.length]!;
  const turn = b.turn - quarter;
  const flat = 0.62;
  plain(q, now);
  q.cell = cell;
  q.warp = 0.42;
  q.phase = b.age * 4.2;
  q.alpha = 0.34 * here;
  q.tint(...dark);
  q.stamp(b.x + s * 0.12, b.y - s * 0.24, s * 0.96, s * 0.96, turn, flat);
  const deep = 0.06 + 0.24 * far;
  q.alpha = 0.97 * here;
  q.gain = 1.22;
  q.tint(mixed(tint[0], sea, deep), mixed(tint[1], sea, deep), mixed(tint[2], sea, deep));
  q.stamp(b.x, b.y, s, s, turn, flat);
  q.warp = 0;
}
/** 0..1: a firefly's light comes and goes, slower than once in two seconds. */
export const shine = (b: Being, now: number): number => {
  const wave = 0.5 + 0.5 * Math.sin(now * (1 + (b.look % 5) * 0.28) + b.look);
  return (0.22 + 0.78 * wave * wave) * Flock.presence(b);
};
export function firefly(
  q: Quads,
  b: Being,
  unit: number,
  now: number,
  light: RGB,
  body = true,
): void {
  const k = shine(b, now);
  if (k <= 0.01) return;
  const s = unit * (0.6 + 0.6 * b.near);
  plain(q, now);
  if (body && b.near > 0.8) {
    q.cell = 50;
    q.alpha = Math.min(0.85, 1.3 * k);
    q.tint(c(0.1, 0.13, 0.12), c(0.4, 0.5, 0.42), light);
    q.stamp(b.x, b.y + 0.05 * s, 0.11 * s, 0.11 * s, Math.sin(b.turn) * 0.5);
    q.alpha = 1;
  }
  q.light = 1;
  q.cell = 0;
  q.gain = 0.42 * k;
  q.tint(darker(light, 0.15), light, lighter(light, 0.3));
  q.stamp(b.x, b.y, 0.44 * s, 0.44 * s);
  q.gain = 1.7 * k;
  q.tint(light, lighter(light, 0.4), c(1, 1, 0.94));
  q.stamp(b.x, b.y, 0.085 * s, 0.085 * s);
  q.light = 0;
}

interface Ring {
  x: number;
  y: number;
  size: number;
  birth: number;
}
const LIFE = 2.8;
/** Rings that widen on still water. */
export class Rings {
  private readonly rings: Ring[] = Array.from({ length: 28 }, () => ({
    x: 0,
    y: 0,
    size: 0,
    birth: -99,
  }));
  private next = 0;
  add(x: number, y: number, size: number, now: number): void {
    Object.assign(this.rings[this.next]!, { x, y, size, birth: now });
    this.next = (this.next + 1) % this.rings.length;
  }
  write(q: Quads, now: number, colour: RGB): void {
    plain(q, now);
    q.cell = 29;
    q.light = 0.9;
    q.tint(mixed(colour, [0.6, 0.8, 0.9], 0.4), lighter(colour, 0.55), [1, 1, 1]);
    for (const r of this.rings) {
      const u = (now - r.birth) / LIFE;
      if (u < 0 || u >= 1) continue;
      const wide = r.size * (0.25 + 1.1 * Math.sqrt(u));
      q.alpha = 0.85 * (1 - u) * (1 - u) * Math.min(1, u * 12);
      q.stamp(r.x, r.y, wide, wide);
    }
    q.light = 0;
    q.alpha = 1;
  }
}
