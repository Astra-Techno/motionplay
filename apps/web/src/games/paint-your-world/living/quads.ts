/**
 * Writes the four-cornered pieces every living thing is made of: pictures from the atlas, and limbs
 * (bark, stems, water) that the program shades itself. Pure: numbers into an array.
 */
import type { RGB } from '../core/types';

/** Numbers of one corner; see `quadLayout` in shaders.ts. */
export const CORNER = 25;
const QUAD = CORNER * 4;

/** What a limb is made of, in place of a cell of the atlas. */
export const BARK = -1;
export const STEM = -2;
export const STREAM = -3;
export const CORAL = -4;

export interface PathPoint {
  x: number;
  y: number;
  /** Half the width there. */
  w: number;
  /** Seconds: when it has grown up to here. */
  t: number;
}

export class Quads {
  readonly data: Float32Array;
  /** Quads written so far. */
  count = 0;

  // ---- The pen: what the next piece looks like.
  cell = 0;
  birth = 0;
  /** Seconds to unfold. */
  grow = 0.8;
  sway = 0;
  /** 0 covers, 1 is pure light. */
  light = 0;
  gain = 1;
  alpha = 1;
  /** How far it bends in the wind: grows with its height above the root. */
  flex = 0;
  /** Swims: how far the body bends, and where in the movement it is. */
  warp = 0;
  phase = 0;
  a: RGB = [1, 1, 1];
  b: RGB = [1, 1, 1];
  c: RGB = [1, 1, 1];

  constructor(
    readonly most: number,
    data?: Float32Array,
  ) {
    this.data = data ?? new Float32Array(most * QUAD);
  }
  clear(): void {
    this.count = 0;
  }
  get full(): boolean {
    return this.count >= this.most;
  }
  tint(a: RGB, b: RGB, c: RGB): this {
    this.a = a;
    this.b = b;
    this.c = c;
    return this;
  }

  private corner(
    at: number,
    x: number,
    y: number,
    ox: number,
    oy: number,
    u: number,
    v: number,
    birth: number,
    flex: number,
  ): void {
    const d = this.data;
    const { a, b, c } = this;
    d[at] = x;
    d[at + 1] = y;
    d[at + 2] = flex;
    d[at + 3] = birth;
    d[at + 4] = ox;
    d[at + 5] = oy;
    d[at + 6] = u;
    d[at + 7] = v;
    d[at + 8] = this.cell;
    d[at + 9] = this.grow;
    d[at + 10] = this.sway;
    d[at + 11] = this.light;
    d[at + 12] = this.gain;
    d[at + 13] = this.warp;
    d[at + 14] = this.phase;
    d[at + 15] = this.alpha;
    d[at + 16] = a[0];
    d[at + 17] = a[1];
    d[at + 18] = a[2];
    d[at + 19] = b[0];
    d[at + 20] = b[1];
    d[at + 21] = b[2];
    d[at + 22] = c[0];
    d[at + 23] = c[1];
    d[at + 24] = c[2];
  }

  /**
   * A picture from the atlas around x, y: half its width and height, turned, and seen flat from the
   * side (`squash` below 1). `from`..`to` takes a part of its width: half a butterfly.
   */
  stamp(
    x: number,
    y: number,
    w: number,
    h: number,
    turn = 0,
    squash = 1,
    from = -1,
    to = 1,
    /** Moves the picture away from the place it grows from, in its own half heights. */
    foot = 0,
  ): void {
    if (this.count >= this.most) return;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const at = this.count++ * QUAD;
    for (let i = 0; i < 4; i++) {
      const u = i === 0 || i === 3 ? from : to;
      const v = i < 2 ? 1 : -1;
      const [px, py] = [u * w, (v + foot) * h];
      this.corner(
        at + i * CORNER,
        x,
        y,
        cos * px - sin * py,
        (sin * px + cos * py) * squash,
        u,
        v,
        this.birth,
        this.flex,
      );
    }
  }

  /** A limb along these points. `bend` gives the flex at a height. */
  limb(points: readonly PathPoint[], bend: (y: number) => number, from = 0): void {
    const n = points.length;
    if (n < 2) return;
    let along = from;
    let [nx, ny] = [0, 0];
    for (let i = 0; i < n - 1 && this.count < this.most; i++) {
      const p = points[i]!;
      const q = points[i + 1]!;
      const r = points[Math.min(n - 1, i + 2)]!;
      const step = Math.hypot(q.x - p.x, q.y - p.y) || 1e-4;
      if (i === 0) [nx, ny] = [-(q.y - p.y) / step, (q.x - p.x) / step];
      // Across the way at the next point: half way between both pieces.
      const l = Math.hypot(r.x - p.x, r.y - p.y) || 1e-4;
      const [mx, my] = [-(r.y - p.y) / l, (r.x - p.x) / l];
      const at = this.count++ * QUAD;
      const [fp, fq] = [bend(p.y), bend(q.y)];
      this.corner(at, p.x, p.y, nx * p.w, ny * p.w, -1, along, p.t, fp);
      this.corner(at + CORNER, q.x, q.y, mx * q.w, my * q.w, -1, along + step, q.t, fq);
      this.corner(at + 2 * CORNER, q.x, q.y, -mx * q.w, -my * q.w, 1, along + step, q.t, fq);
      this.corner(at + 3 * CORNER, p.x, p.y, -nx * p.w, -ny * p.w, 1, along, p.t, fp);
      along += step;
      [nx, ny] = [mx, my];
    }
  }
}

/** A soft curve from one place to another that leaves in one direction, as points for a limb. */
export function curve(
  from: readonly [number, number],
  lean: readonly [number, number],
  to: readonly [number, number],
  steps: number,
  width: readonly [start: number, end: number],
  time: readonly [start: number, end: number],
): PathPoint[] {
  const out: PathPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const [a, b, c] = [(1 - u) * (1 - u), 2 * u * (1 - u), u * u];
    out.push({
      x: a * from[0] + b * lean[0] + c * to[0],
      y: a * from[1] + b * lean[1] + c * to[1],
      w: width[0] + (width[1] - width[0]) * u,
      t: time[0] + (time[1] - time[0]) * u,
    });
  }
  return out;
}

/** Numbers that look random and are always the same for one seed. */
export function seeded(seed: number): () => number {
  let s = (Math.floor(seed) * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
