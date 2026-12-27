/**
 * Steps on the grass for the men who walk and run: where each foot stands, from when to when. Pure.
 * A foot that stands does not move at all, so nobody slides. In a man's own metres (`body.ts`: x to
 * his left, z ahead), or in any other frame with the same directions.
 */
import { add, clamp, mix, soft, type Foot, type Vec } from './body';

/** One foot on the ground: ms from when to when, and where. */
export interface Plant {
  readonly from: number;
  readonly to: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

/** Numbers through time: soft curves through all the keys, at rest at both ends. */
export function track(keys: readonly (readonly number[])[], t: number): number[] {
  const n = keys.length;
  if (t <= keys[0]![0]!) return keys[0]!.slice(1);
  if (t >= keys[n - 1]![0]!) return keys[n - 1]!.slice(1);
  let i = 0;
  while (keys[i + 1]![0]! <= t) i++;
  const [a, b, o, r] = [keys[i]!, keys[i + 1]!, keys[i - 1], keys[i + 2]];
  const h = b[0]! - a[0]!;
  const u = (t - a[0]!) / h;
  const [u2, u3] = [u * u, u * u * u];
  const out = new Array<number>(a.length - 1);
  for (let k = 1; k < a.length; k++) {
    const m0 = o ? ((b[k]! - o[k]!) / (b[0]! - o[0]!)) * h : 0;
    const m1 = r ? ((r[k]! - a[k]!) / (r[0]! - a[0]!)) * h : 0;
    out[k - 1] =
      (2 * u3 - 3 * u2 + 1) * a[k]! +
      (u3 - 2 * u2 + u) * m0 +
      (3 * u2 - 2 * u3) * b[k]! +
      (u3 - u2) * m1;
  }
  return out;
}

/** Where the foot is at `t`: on one of its plants, or on the way to the next. */
export function footAt(plants: readonly Plant[], t: number): Foot {
  let i = 0;
  while (i < plants.length - 1 && t >= plants[i + 1]!.from) i++;
  const p = plants[i]!;
  const next = plants[i + 1];
  const last = plants[i - 1];
  /** m/s of the step that leads from one plant to the next: a walk rolls, a run kicks up. */
  const pace = (a: Plant, b: Plant) =>
    Math.hypot(b.x - a.x, b.z - a.z) / Math.max(0.12, (b.from - a.to) / 1000);
  const offOf = (q: Plant, n: Plant) => 0.95 * soft(pace(q, n) / 2.6);
  const onOf = (o: Plant, q: Plant) =>
    -0.3 * soft(pace(o, q) / 2.5) * (1 - 0.6 * soft(pace(o, q) / 6 - 0.4));
  if (!next || t <= p.to) {
    const long = Math.max(1, p.to - p.from);
    const u = (t - p.from) / long;
    const lands = last ? onOf(last, p) * (1 - soft((t - p.from) / Math.min(90, long * 0.4))) : 0;
    const leaves = next ? offOf(p, next) * soft((u - 0.5) / 0.5) ** 1.3 : 0;
    // Somebody who stands for long lifts his heel only just before he goes.
    const late = next && long > 500 ? offOf(p, next) * soft((t - p.to + 220) / 220) : leaves;
    return { x: p.x, z: p.z, yaw: p.yaw, pitch: lands + (long > 500 ? late : leaves), up: 0 };
  }
  const u = clamp((t - p.to) / (next.from - p.to));
  const v = pace(p, next);
  const run = soft((v - 2) / 5);
  const go = 0.45 * u + 0.55 * soft(u);
  const kick = Math.sin(Math.PI * clamp(u * 1.0) ** 0.72);
  const [off, on] = [offOf(p, next), onOf(p, next)];
  const swingPitch =
    off * (1 - soft(u / 0.75)) + on * soft((u - 0.45) / 0.55) + 0.75 * run * kick * (1 - u);
  const turned = next.yaw - p.yaw;
  return {
    x: p.x + (next.x - p.x) * go,
    z: p.z + (next.z - p.z) * go,
    yaw: p.yaw + turned * soft(u),
    pitch: swingPitch,
    up: (0.045 * soft(v / 0.8) + 0.05 * soft(v / 3) + 0.22 * run) * kick ** 1.2,
  };
}

/** Where a man is on his way, and which way he walks. */
export interface Way {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

/** Feet for a way from `t0` to `t1`: he stands on both before and after it. */
export function stepsAlong(
  way: (t: number) => Way,
  t0: number,
  t1: number,
  stepMs: number,
  options: {
    duty?: number;
    apart?: number;
    leftFirst?: boolean;
    before?: number;
    after?: number;
  } = {},
): { L: Plant[]; R: Plant[] } {
  const { duty = 0.62, apart = 0.095, leftFirst = false } = options;
  const n = Math.max(2, Math.round((t1 - t0) / stepMs));
  const each = (t1 - t0) / n;
  const spot = (t: number, s: 1 | -1, more = 1) => {
    const w = way(t);
    // The ball of the foot is ahead of the hips by a little; his left is +x when he looks along z.
    const [sin, cos] = [Math.sin(w.yaw), Math.cos(w.yaw)];
    const a = apart * s * more;
    return {
      x: w.x + cos * a + sin * 0.05,
      z: w.z - sin * a + cos * 0.05,
      yaw: w.yaw + s * 0.1 * more,
    };
  };
  const feet: { L: Plant[]; R: Plant[] } = { L: [], R: [] };
  const from = options.before ?? -1e9,
    to = options.after ?? 1e9;
  for (const s of ['L', 'R'] as const) {
    const k = s === 'L' ? 1 : -1;
    const first = (s === 'L') === leftFirst ? 0 : 1;
    // Step i swings during [i, i + 1] steps and then stands until its next swing.
    const plants: Plant[] = [{ from, to: t0 + first * each, ...spot(t0, k, 1.25) }];
    for (let i = first; i < n; i += 2) {
      const lands = t0 + (i + 1) * each - each * (2 * duty - 1) * 0.5;
      const leaves = i + 2 < n ? t0 + (i + 2) * each + each * (2 * duty - 1) * 0.5 : to;
      const ends = leaves === to;
      const mid = ends ? t1 : (lands + leaves) / 2;
      plants.push({ from: lands, to: leaves, ...spot(mid, k, ends ? 1.25 : 1) });
    }
    const prev = plants[0]!;
    const next = plants[1];
    if (next && next.from <= prev.to) plants[0] = { ...prev, to: next.from - 60 };
    feet[s] = plants;
  }
  return feet;
}

export const lerpVec = mix;
export const shifted = (f: Foot, by: Vec): Foot => ({ ...f, x: f.x + by[0], z: f.z + by[2] });
void add;
