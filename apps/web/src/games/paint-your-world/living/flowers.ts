/** Everything smaller than a tree: flowers, garlands, lotuses, sea flowers, grass, water. Pure. */
import { darker, gold, lighter, mixed, turned, white } from '../brushes/tints';
import type { RGB } from '../core/types';
import { CORAL, STEM, STREAM, curve, seeded, type PathPoint, type Quads } from './quads';

export interface FlowerLook {
  /** Cells of the open flower, and how large each is against the others. */
  readonly heads: readonly number[];
  readonly green: RGB;
  readonly greenDark: RGB;
  /** Shines from within, 0..1. */
  readonly glow: number;
}
export interface FlowerAt {
  readonly x: number;
  /** The ground. */
  readonly y: number;
  /** Where the hand was: the flower opens there. */
  readonly hx: number;
  readonly hy: number;
  /** 1 close to the viewer, less further away. */
  readonly size: number;
  readonly seed: number;
  readonly birth: number;
  readonly colour: RGB;
  readonly rich: number;
}

const bendFrom =
  (y0: number, stiff = 1) =>
  (y: number): number => {
    const u = Math.max(0, y - y0);
    return Math.min(1.4, (u * 0.3 * (0.4 + u * 0.6)) / stiff);
  };

/** A soft dark place on the ground: what stands there really stands. */
export function shade(q: Quads, x: number, y: number, w: number, birth: number, alpha = 0.5): void {
  q.cell = 0;
  q.light = q.sway = q.flex = q.warp = 0;
  q.gain = 1;
  q.alpha = alpha;
  q.birth = birth;
  q.grow = 1.2;
  q.tint([0, 0.01, 0.012], [0, 0.01, 0.012], [0, 0, 0]);
  q.stamp(x, y, w, w * 0.26);
  q.alpha = 1;
}

/** One open flower with a shadow under it, petals round about and a heart that may shine. */
export function bloom(
  q: Quads,
  x: number,
  y: number,
  size: number,
  colour: RGB,
  look: FlowerLook,
  random: () => number,
  birth: number,
  flex: number,
): void {
  let cell = look.heads[Math.floor(random() * look.heads.length)]!;
  // A white rose is only lines: white suits the flowers with a coloured heart.
  if (Math.min(...colour) > 0.72 && cell !== 10) cell = cell % 2 ? 11 : 13;
  const turn = (random() - 0.5) * (cell === 10 ? 0.3 : 2.4);
  const own = turned(colour, (random() - 0.5) * 0.09);
  const pale = cell === 13 || cell === 11;
  q.flex = flex;
  q.sway = 0.45;
  q.birth = birth;
  q.grow = 1.3;
  q.alpha = 0.42;
  q.cell = 0;
  q.tint([0, 0.02, 0.02], [0, 0.02, 0.02], [0, 0, 0]);
  q.stamp(x + size * 0.08, y - size * 0.16, size * 1.12, size);
  q.alpha = 1;
  if (look.glow > 0) {
    q.light = 1;
    q.gain = 0.3 * look.glow;
    q.tint(own, lighter(own, 0.3), lighter(own, 0.6));
    q.stamp(x, y, size * 2.5, size * 2.5);
    q.light = 0;
  }
  q.gain = 1.05 + 0.35 * look.glow;
  q.cell = cell;
  const outer = pale ? lighter(own, 0.4) : own;
  const inner = pale ? own : lighter(own, 0.42);
  q.tint(outer, inner, gold);
  // Not every one looks straight at us.
  const flat = cell === 10 ? 1 : 0.74 + random() * 0.26;
  q.stamp(x, y, size, size, turn, flat);
  if (look.glow > 0.4) {
    q.light = 1;
    q.cell = 0;
    q.gain = 0.7 * look.glow;
    q.tint(gold, [1, 0.92, 0.7], white);
    q.birth = birth + 0.7;
    q.stamp(x, y, size * 0.34, size * 0.34);
    q.light = 0;
  }
  q.gain = 1;
}

function leafAt(
  q: Quads,
  x: number,
  y: number,
  size: number,
  turn: number,
  tone: RGB,
  birth: number,
  flex: number,
  cell = 17,
): void {
  q.cell = cell;
  q.tint(tone, lighter(tone, 0.2), lighter(tone, 0.55));
  q.birth = birth;
  q.grow = 1;
  q.sway = 0.6;
  q.flex = flex;
  q.gain = 1;
  q.stamp(x, y, size * (cell === 17 ? 0.8 : 1), size, turn, 1, -1, 1, 0.9);
}

/** A few blades of grass. */
export function tuft(
  q: Quads,
  x: number,
  y: number,
  size: number,
  tone: RGB,
  random: () => number,
  birth: number,
  grow = 1,
): void {
  q.cell = 19;
  q.light = q.warp = 0;
  q.alpha = q.gain = 1;
  q.birth = birth;
  q.grow = grow;
  q.sway = 0.5;
  q.flex = size * 0.4;
  const own = mixed(tone, darker(tone, 0.4), random());
  q.tint(own, lighter(own, 0.14), lighter(own, 0.4));
  q.stamp(x, y, size * (random() < 0.5 ? -1 : 1) * 1.15, size, 0, 1, -1, 1, 0.86);
}

/** From the ground up to the hand, leaf by leaf, then it opens. Smaller ones open later. */
export function growFlower(q: Quads, look: FlowerLook, at: FlowerAt): void {
  const random = seeded(at.seed);
  const { x, y, hx, hy, size, birth } = at;
  const tall = Math.max(0.3, hy - y);
  const bend = bendFrom(y);
  const time = 0.7 + tall * 0.28;
  const lean = (random() - 0.5) * 0.7 * Math.min(1.4, tall);
  const stem = curve(
    [x, y],
    [x + (x - hx) * 0.35 + lean, y + tall * 0.62],
    [hx, hy],
    9,
    [0.045 * size, 0.024 * size],
    [birth, birth + time],
  );
  shade(q, x, y, 0.62 * size, birth);
  const tone = mixed(look.green, look.greenDark, random() * 0.5);
  if (at.rich > 0.5)
    tuft(q, x - 0.1 * size, y, (0.3 + random() * 0.2) * size, look.greenDark, random, birth);
  // Large leaves at the foot, smaller ones further up.
  const foot = 3 + Math.round(random() * 2 * at.rich);
  for (let i = 0; i < foot; i++) {
    const side = i % 2 ? 1 : -1;
    const turn = -side * (0.45 + random() * 0.75);
    leafAt(
      q,
      x,
      y,
      (0.3 + random() * 0.24) * size,
      turn,
      mixed(tone, look.greenDark, 0.5 * random()),
      birth + 0.15 + i * 0.12,
      0.05,
      random() < 0.3 ? 18 : 17,
    );
  }
  // Small ones that come with it, so that it does not stand alone.
  const friends = at.rich > 0.4 ? 2 + Math.floor(random() * 3 * at.rich) : 1;
  for (let i = 0; i < friends; i++) {
    const side = i % 2 ? 1 : -1;
    const [fx, fy] = [x + side * (0.18 + random() * 0.5) * size, y + (random() - 0.6) * 0.12];
    const up = (0.28 + random() * 0.5) * Math.min(1, tall * 0.8) * size;
    const top: [number, number] = [fx + side * random() * 0.16, fy + up];
    const from = birth + 0.5 + random() * 0.8;
    q.cell = STEM;
    q.light = q.sway = 0;
    q.alpha = q.gain = 1;
    q.birth = from;
    q.grow = 0.5;
    q.tint(tone, look.greenDark, lighter(tone, 0.2));
    q.limb(
      curve([fx, fy], [fx, fy + up * 0.6], top, 3, [0.018 * size, 0.01 * size], [from, from + 0.6]),
      bend,
    );
    leafAt(q, fx, fy, 0.19 * size, side * 0.9, look.greenDark, from + 0.2, 0.04);
    leafAt(q, fx, fy, 0.16 * size, side * -0.7, tone, from + 0.3, 0.04);
    const kin = turned(mixed(at.colour, [1, 0.9, 0.75], random() * 0.5), (random() - 0.5) * 0.12);
    q.cell = [13, 11, 9][Math.floor(random() * 3)]!;
    q.sway = 0.4;
    q.flex = bend(top[1]);
    q.birth = from + 0.6;
    q.grow = 1;
    q.tint(kin, lighter(kin, 0.4), gold);
    const s = (0.085 + random() * 0.055) * size;
    q.stamp(top[0], top[1], s, s, random() * 6, 0.7 + random() * 0.3);
  }
  // Side stems with smaller flowers, behind the first.
  const sides = tall > 0.9 ? 1 + Math.floor(random() * (tall > 1.7 ? 2.6 : 1.7)) : 0;
  for (let i = 0; i < sides; i++) {
    const from = stem[3 + Math.floor(random() * 4)]!;
    const side = i % 2 ? 1 : -1;
    const reach = (0.4 + random() * 0.45) * size;
    const [ex, ey] = [
      from.x + side * reach,
      from.y + (0.35 + random() * 0.5) * Math.min(1.3, tall) * 0.8,
    ];
    const twig = curve(
      [from.x, from.y],
      [from.x + side * reach * 0.8, from.y + 0.1],
      [ex, ey],
      5,
      [0.026 * size, 0.016 * size],
      [from.t, from.t + 0.6],
    );
    q.cell = STEM;
    q.light = q.sway = 0;
    q.alpha = q.gain = 1;
    q.birth = birth;
    q.grow = 0.5;
    q.tint(tone, look.greenDark, lighter(tone, 0.3));
    q.limb(twig, bend);
    leafAt(
      q,
      (from.x + ex) / 2,
      (from.y + ey) / 2,
      0.17 * size,
      -side * 1.3,
      tone,
      from.t + 0.4,
      bend(from.y),
    );
    const small = (0.15 + random() * 0.08) * size;
    if (random() < 0.4) {
      q.cell = 14;
      q.tint(at.colour, tone, lighter(at.colour, 0.6));
      q.birth = birth + time + 0.3 + i * 0.3;
      q.flex = bend(ey);
      q.grow = 1;
      q.sway = 0.5;
      q.stamp(ex, ey, small * 0.9, small * 1.1, -side * 0.25, 1, -1, 1, 0.5);
    } else
      bloom(q, ex, ey, small, at.colour, look, random, birth + time + 0.4 + i * 0.35, bend(ey));
  }
  q.cell = STEM;
  q.light = q.sway = 0;
  q.alpha = q.gain = 1;
  q.birth = birth;
  q.grow = 0.6;
  q.tint(lighter(tone, 0.06), look.greenDark, lighter(tone, 0.35));
  q.limb(stem, bend);
  const pairs = Math.min(5, Math.floor(tall / 0.42));
  for (let i = 1; i <= pairs; i++) {
    const p = stem[Math.min(8, 1 + Math.round((i / (pairs + 1)) * 8))]!;
    const side = i % 2 ? 1 : -1;
    const leafSize = (0.27 - 0.03 * i) * size * (0.8 + random() * 0.5);
    leafAt(
      q,
      p.x,
      p.y,
      leafSize,
      -side * (0.7 + random() * 0.5),
      mixed(tone, look.green, random()),
      p.t + 0.15,
      bend(p.y),
      random() < 0.25 ? 16 : 17,
    );
  }
  bloom(
    q,
    hx,
    hy,
    (0.33 + random() * 0.17) * size,
    at.colour,
    look,
    random,
    birth + time * 0.92,
    bend(hy),
  );
}

/** A vine along the way of a hand high in the air, with flowers that hang and open in turn. */
export function growGarland(
  q: Quads,
  look: FlowerLook,
  way: readonly (readonly [number, number])[],
  at: Pick<FlowerAt, 'size' | 'seed' | 'birth' | 'colour' | 'rich'>,
): void {
  const random = seeded(at.seed);
  const { size, birth } = at;
  const n = way.length;
  if (n < 2) return;
  const tone = mixed(look.green, look.greenDark, 0.25);
  const top = Math.max(...way.map((p) => p[1]));
  // It hangs from its way: the lower a flower hangs, the further it swings.
  const bend = (y: number): number => 0.1 + Math.max(0, top - y) * 0.16;
  const line: PathPoint[] = way.map(([x, y], i) => ({
    x: x + (i > 0 && i < n - 1 ? (random() - 0.5) * 0.1 : 0),
    y: y + (i > 0 && i < n - 1 ? (random() - 0.5) * 0.1 : 0),
    w: 0.034 * size,
    t: birth + (i / (n - 1)) * 0.5,
  }));
  const stem = (points: readonly PathPoint[]): void => {
    q.cell = STEM;
    q.light = q.sway = q.warp = 0;
    q.alpha = q.gain = 1;
    q.birth = birth;
    q.grow = 0.5;
    q.tint(tone, look.greenDark, lighter(tone, 0.3));
    q.limb(points, bend);
  };
  const heads: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const p = line[i]!;
    const o = line[Math.max(0, i - 1)]!;
    const e = line[Math.min(n - 1, i + 1)]!;
    const along = Math.atan2(e.y - o.y, e.x - o.x);
    for (let k = 0; k < 3; k++) {
      const side = k % 2 ? 1 : -1;
      const u = random();
      const [x, y] = [p.x + (e.x - p.x) * u, p.y + (e.y - p.y) * u];
      const own = mixed(tone, k === 2 ? look.greenDark : look.green, random() * 0.7);
      leafAt(
        q,
        x,
        y,
        (0.2 + random() * 0.14) * size,
        along - Math.PI / 2 + side * (0.6 + random() * 0.6),
        own,
        p.t + 0.2 + random() * 0.4,
        bend(y),
        random() < 0.45 ? 16 : 17,
      );
    }
    if (i % 2 === 0 && random() < 0.85) {
      // A twig that hangs down with smaller and smaller flowers.
      const long = (0.45 + random() * 0.9) * size;
      const sway = (random() - 0.5) * 0.35;
      const twig = curve(
        [p.x, p.y],
        [p.x + sway, p.y - long * 0.4],
        [p.x + sway * 1.6, p.y - long],
        5,
        [0.018 * size, 0.008 * size],
        [p.t + 0.3, p.t + 1.3],
      );
      stem(twig);
      for (let k = 1; k < 6; k++) {
        const s = twig[k]!;
        leafAt(
          q,
          s.x,
          s.y,
          0.12 * size,
          (k % 2 ? 1 : -1) * 1.9,
          mixed(tone, look.green, random()),
          s.t + 0.1,
          bend(s.y),
        );
        if (k > 1)
          heads.push([s.x + (random() - 0.5) * 0.12, s.y, (0.15 - k * 0.013) * size, s.t + 0.5]);
      }
    }
    if (random() < 0.8)
      heads.push([
        p.x + (random() - 0.5) * 0.16,
        p.y + (random() - 0.5) * 0.16,
        (0.2 + random() * 0.13) * size,
        p.t + 0.7 + random() * 0.4,
      ]);
  }
  stem(line);
  heads.sort((a, b) => a[2] - b[2]);
  for (const [x, y, s, t] of heads) bloom(q, x, y, s, at.colour, look, random, t, bend(y));
}

/** Pads on the water and a lotus above them, seen flat from the bank. */
export function growLily(q: Quads, look: FlowerLook, at: FlowerAt): void {
  const random = seeded(at.seed);
  const { hx: x, hy: y, size, birth } = at;
  const flat = 0.42;
  const pads = 2 + Math.floor(random() * 3);
  q.light = q.sway = q.warp = q.flex = 0;
  const pad = (px: number, py: number, r: number, t: number): void => {
    q.birth = t;
    q.grow = 1.2;
    q.gain = 1;
    q.sway = 0.25;
    q.cell = 0;
    q.alpha = 0.55;
    q.tint([0, 0.02, 0.03], [0, 0.02, 0.03], [0, 0, 0]);
    q.stamp(px + r * 0.08, py - r * 0.13, r * 1.15, r * 1.15, 0, flat);
    q.alpha = 1;
    q.cell = 52;
    const tone = mixed(look.green, look.greenDark, random() * 0.75);
    q.tint(tone, lighter(tone, 0.22), [0.95, 0.62, 0.72]);
    q.stamp(px, py, r, r, random() * 6.3, flat);
  };
  for (let i = 0; i < pads; i++) {
    const a = (i / pads) * 6.3 + random();
    const d = (0.42 + random() * 0.5) * size;
    pad(
      x + Math.cos(a) * d * 1.25,
      y + Math.sin(a) * d * 0.5,
      (0.26 + random() * 0.24) * size,
      birth + 0.15 * i,
    );
  }
  pad(x, y - 0.1 * size, 0.56 * size, birth);
  if (random() < 0.75) {
    const c = turned(at.colour, (random() - 0.5) * 0.08);
    const s = (0.36 + random() * 0.14) * size;
    const lotus = { ...look, heads: [10] };
    if (random() < 0.5)
      bloom(q, x + 0.62 * size, y + 0.12 * size, s * 0.6, c, lotus, random, birth + 1.3, 0.06);
    bloom(q, x, y + s * 0.45, s, c, lotus, random, birth + 0.8, 0.06);
  } else {
    q.cell = 14;
    q.tint(at.colour, look.green, lighter(at.colour, 0.6));
    q.birth = birth + 0.8;
    q.flex = 0.1;
    q.stamp(x, y, 0.22 * size, 0.3 * size, 0.1, 1, -1, 1, 0.85);
  }
}

/** A flower of the sea: soft arms round a bright heart, on a stalk that sways. */
export function growAnemone(q: Quads, at: FlowerAt): void {
  const random = seeded(at.seed);
  const { x, y, hx, hy, size, birth } = at;
  const tall = Math.max(0.35, hy - y);
  const bend = bendFrom(y, 0.8);
  const time = 0.7 + tall * 0.25;
  const c = turned(at.colour, (random() - 0.5) * 0.1);
  shade(q, x, y, 0.7 * size, birth);
  const lean = (random() - 0.5) * 0.9;
  const stalk = curve(
    [x, y],
    [x + lean, y + tall * 0.55],
    [hx, hy],
    9,
    [0.062 * size, 0.034 * size],
    [birth, birth + time],
  );
  q.light = q.sway = q.warp = 0;
  q.alpha = q.gain = 1;
  q.cell = CORAL;
  q.birth = birth;
  q.grow = 0.7;
  q.tint(darker(mixed(c, [0.3, 0.3, 0.6], 0.35), 0.2), darker(c, 0.75), lighter(c, 0.4));
  q.limb(stalk, bend, at.seed % 7);
  const flex = bend(hy);
  q.cell = 0;
  q.light = 1;
  q.gain = 0.34;
  q.flex = flex;
  q.birth = birth + time;
  q.grow = 1.2;
  q.tint(c, lighter(c, 0.3), lighter(c, 0.6));
  q.stamp(hx, hy, size * 1.05, size * 1.05);
  q.light = 0;
  const arms = Math.round((15 + random() * 6) * (0.6 + 0.4 * at.rich));
  for (let ring = 0; ring < 2; ring++)
    for (let i = 0; i < arms; i++) {
      const a = ((i + ring * 0.5) / arms) * Math.PI * 2;
      const reach = (ring ? 0.28 : 0.46) * size * (0.85 + random() * 0.3);
      const [dx, dy] = [Math.cos(a), Math.sin(a) * 0.72 + 0.18];
      const swirl = 0.35 * size * (random() - 0.2) * 0.5;
      const tone = ring ? lighter(c, 0.28) : mixed(c, darker(c, 0.4), dy < 0 ? 0.55 : 0.1);
      const end: [number, number] = [hx + dx * reach - dy * swirl, hy + dy * reach + dx * swirl];
      const t = birth + time + 0.1 + ring * 0.25 + random() * 0.25;
      const arm = curve(
        [hx + dx * 0.05, hy + dy * 0.05],
        [hx + dx * reach * 0.6, hy + dy * reach * 0.6],
        end,
        4,
        [0.045 * size, 0.022 * size],
        [t, t + 0.6],
      );
      q.cell = STEM;
      q.gain = 1;
      q.birth = t;
      q.grow = 0.5;
      q.sway = 0;
      q.tint(tone, darker(tone, 0.5), lighter(tone, 0.6));
      q.limb(arm, () => flex);
      q.cell = 0;
      q.light = 1;
      q.gain = 0.95;
      q.birth = t + 0.6;
      q.flex = flex;
      q.tint(lighter(c, 0.3), lighter(c, 0.6), white);
      q.stamp(end[0], end[1], 0.075 * size, 0.075 * size);
      q.light = 0;
    }
  q.cell = 9;
  q.birth = birth + time + 0.4;
  q.grow = 1.1;
  q.sway = 0.4;
  q.gain = 1.15;
  q.tint(lighter(c, 0.35), lighter(c, 0.7), gold);
  q.stamp(hx, hy, 0.19 * size, 0.17 * size, random() * 6);
  q.gain = 1;
}

/** Water that keeps running along the way of the hand. */
export function growStream(
  q: Quads,
  way: readonly (readonly [number, number])[],
  at: {
    readonly size: number;
    readonly birth: number;
    readonly seed: number;
    readonly colour: RGB;
  },
): void {
  const random = seeded(at.seed);
  const n = way.length;
  if (n < 2) return;
  const line: PathPoint[] = way.map(([x, y], i) => {
    const u = i / (n - 1);
    return {
      x,
      y,
      // It springs from nothing and runs out thin.
      w:
        at.size *
        0.42 *
        Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.72))), 0.7) *
        (0.82 + 0.18 * Math.sin(i * 0.9 + at.seed)),
      t: at.birth + u * 0.35,
    };
  });
  q.sway = q.warp = 0;
  q.alpha = 1;
  q.birth = at.birth;
  // The light that water throws around.
  q.light = 1;
  q.cell = 0;
  q.gain = 0.07;
  q.tint(at.colour, at.colour, lighter(at.colour, 0.4));
  q.flex = 0.05;
  q.grow = 1.2;
  for (let i = 0; i < n; i += 3) q.stamp(line[i]!.x, line[i]!.y, at.size * 1.1, at.size * 1.1);
  q.light = 0.25;
  q.gain = 1;
  q.cell = STREAM;
  q.grow = 0.7;
  q.tint(lighter(at.colour, 0.1), darker(at.colour, 0.72), [0.75, 0.93, 1]);
  q.limb(line, () => 0.05, random() * 9);
  // Drops that ride along its edges.
  q.light = 0;
  q.cell = 28;
  q.tint(at.colour, lighter(at.colour, 0.5), white);
  for (let i = 1; i < n; i++) {
    if (random() < 0.45) continue;
    const p = line[i]!;
    const side = random() < 0.5 ? -1 : 1;
    const s = 0.035 + random() * 0.055;
    q.birth = p.t + 0.3 + random() * 0.6;
    q.stamp(
      p.x + (random() - 0.5) * 0.3,
      p.y + side * (p.w * 1.1 + random() * 0.22),
      s,
      s,
      (random() - 0.5) * 0.8,
    );
  }
}
