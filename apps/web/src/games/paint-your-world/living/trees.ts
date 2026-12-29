/**
 * Trees, palms, corals and sea grass, grown from a seed: the same seed always gives the same tree,
 * so the picture can be painted again at any time. Pure.
 */
import { darker, lighter, mixed } from '../brushes/tints';
import type { RGB } from '../core/types';
import { BARK, CORAL, STEM, seeded, type PathPoint, type Quads } from './quads';

export interface Foliage {
  readonly cells: readonly number[];
  /** Half a leaf, for a tree of height 1. */
  readonly size: number;
  readonly lit: RGB;
  readonly dark: RGB;
  readonly count: number;
}
export interface TreeLook {
  readonly kind: 'broad' | 'palm' | 'coral' | 'kelp';
  /** The light side, the dark side, and the edge the light catches. */
  readonly bark: readonly [RGB, RGB, RGB];
  readonly leaves: Foliage;
  /** Flowers or fruit among the leaves. */
  readonly blossom?: Foliage & { readonly heart: RGB };
  /** Little lights at the tips. */
  readonly glow?: RGB;
  /** Branches hang down. */
  readonly weeps?: number;
  /** Wide or narrow crown. */
  readonly spread?: number;
}
export interface TreeAt {
  readonly x: number;
  readonly y: number;
  readonly height: number;
  readonly seed: number;
  /** Seconds: when it begins to grow. */
  readonly birth: number;
  /** Seconds until it stands; 0 stands already. */
  readonly time: number;
  /** Where the light comes from. */
  readonly sun: readonly [number, number];
  /** Share of the leaves that is drawn. */
  readonly rich: number;
}

/** A place where leaves hang. z above 0 is on the viewer's side. */
interface Tip {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly t: number;
}

export function growTree(q: Quads, look: TreeLook, at: TreeAt): void {
  if (look.kind === 'palm') palm(q, look, at);
  else if (look.kind === 'kelp') kelp(q, look, at);
  else branched(q, look, at);
}

/** How far a tree bends at a height: the trunk hardly, the crown well. */
const bendOf =
  (at: TreeAt, most = 1) =>
  (y: number): number => {
    const u = Math.max(0, (y - at.y) / at.height);
    return u * u * at.height * 0.2 * most;
  };

function branched(q: Quads, look: TreeLook, at: TreeAt): void {
  const random = seeded(at.seed);
  const coral = look.kind === 'coral';
  const h = at.height;
  const spread = look.spread ?? 1;
  const wide = h * (coral ? 0.036 : 0.036);
  const limbs: PathPoint[][] = [];
  const depths: number[] = [];
  const tips: Tip[] = [];
  const speed = at.time > 0 ? at.time / (h * 1.25) : 0;

  const branch = (
    x: number,
    y: number,
    angle: number,
    length: number,
    w: number,
    z: number,
    level: number,
    t: number,
  ): void => {
    const steps = level === 0 ? 7 : level < 3 ? 4 : 3;
    const points: PathPoint[] = [{ x, y, w, t }];
    let a = angle;
    // Up towards the light, or down with its own weight.
    const curl = (random() - 0.5) * (level === 0 ? 0.16 : 0.34);
    const end = w * (level === 0 ? 0.62 : 0.5);
    const kids: { at: number; side: number }[] = [];
    if (level > 0 && level < 3)
      for (let i = 0; i < 2; i++)
        kids.push({ at: 1 + Math.floor(random() * (steps - 1)), side: i });
    if (level === 0) for (const place of [4, 5, 6]) kids.push({ at: place, side: place % 2 });
    for (let i = 1; i <= steps; i++) {
      a += curl + (random() - 0.5) * 0.16;
      if (level > 0) {
        const wish = look.weeps ? (x > at.x ? -1.25 : 1.25) * look.weeps : 0;
        a += (wish - a) * (look.weeps ? 0.16 * level : 0.07);
      }
      const step = length / steps;
      x += Math.sin(a) * step;
      y += Math.cos(a) * step;
      t += step * speed;
      w += (end - w) * (i / steps);
      points.push({ x, y, w: level >= 3 && i === steps ? w * 0.3 : w, t });
      for (const kid of kids) {
        if (kid.at !== i) continue;
        const side = kid.side ? 1 : -1;
        const out = (0.55 + random() * 0.5) * spread * (coral ? 0.75 : 1);
        branch(
          x,
          y,
          a + side * out,
          length * (level === 0 ? 0.62 : 0.68) * (0.8 + random() * 0.35),
          w * 0.62,
          z * 0.6 + (random() - 0.5) * 1.3,
          level + 1,
          t,
        );
      }
      if (level >= 2) tips.push({ x, y, z, t });
    }
    limbs.push(points);
    depths.push(level);
    if (level < 3) {
      const forks = level === 0 ? 3 : 2;
      for (let i = 0; i < forks; i++) {
        const u = forks === 1 ? 0 : i / (forks - 1) - 0.5;
        branch(
          x,
          y,
          a * 0.7 + u * (level === 0 ? 1.25 : 0.95) * spread + (random() - 0.5) * 0.2,
          length * (level === 0 ? 0.6 : 0.72) * (0.85 + random() * 0.3),
          w * 0.82,
          z * 0.6 + (random() - 0.5) * 1.3,
          level + 1,
          t,
        );
      }
    }
  };
  branch(at.x, at.y, (random() - 0.5) * 0.16, h * (coral ? 0.24 : 0.36), wide, 0, 0, at.birth);

  // As high as the player asked for, whatever the branches did.
  let top = at.y + 0.1;
  for (const tip of tips) top = Math.max(top, tip.y);
  const k = (h * 0.95) / (top - at.y);
  const fit = <T extends { x: number; y: number }>(p: T): T => ({
    ...p,
    x: at.x + (p.x - at.x) * k,
    y: at.y + (p.y - at.y) * k,
  });
  const crown = tips.map(fit);
  const bend = bendOf(at);
  const [cx, cy, radius] = middle(crown);
  const lit = (x: number, y: number, z: number): number => {
    const [dx, dy] = [(x - cx) / radius, (y - cy) / radius];
    return Math.max(
      0,
      Math.min(1, 0.42 + 0.42 * (dx * at.sun[0] + dy * at.sun[1]) + 0.16 * z + 0.12 * dy),
    );
  };

  const leaf = (tip: Tip, f: Foliage, big: number, late: number): void => {
    const off = h * 0.055;
    const x = tip.x + (random() - 0.5) * 2 * off;
    const y = tip.y + (random() - 0.5) * 2 * off;
    const k2 = Math.max(0, Math.min(1, lit(x, y, tip.z) + (random() - 0.5) * 0.3));
    const tone = mixed(f.dark, f.lit, k2);
    q.cell = f.cells[Math.floor(random() * f.cells.length)]!;
    q.tint(tone, lighter(tone, 0.08 + k2 * 0.16), lighter(f.lit, 0.35));
    q.birth = at.time ? tip.t + late + random() * 0.7 : at.birth;
    q.grow = 0.9;
    q.sway = 1;
    q.gain = 0.9 + k2 * 0.25;
    q.flex = bend(y) * 1.15;
    const size = f.size * h * big * (0.7 + random() * 0.6);
    // Leaves hang outwards from the middle of the crown.
    const out = Math.atan2(-(x - cx), y - cy + radius * 0.5);
    q.stamp(x, y, size, size, out + (random() - 0.5) * 1.5, 1, -1, 1, 0.5);
  };

  q.light = 0;
  q.alpha = 1;
  q.warp = 0;
  if (!coral) {
    // Soft shade between the leaves gives the crown its body.
    q.cell = 0;
    q.sway = 0;
    for (let i = 0; i < 9 && crown.length; i++) {
      const tip = crown[Math.floor(((i + 0.5) / 9) * crown.length)]!;
      const tone = darker(look.leaves.dark, 0.35);
      q.tint(tone, tone, tone);
      q.birth = at.time ? tip.t + 0.3 : at.birth;
      q.grow = 1.4;
      q.alpha = 0.6;
      q.gain = 1;
      q.flex = bend(tip.y);
      q.stamp(tip.x, tip.y, h * 0.17, h * 0.14);
    }
    q.alpha = 1;
  }
  const many = Math.round(look.leaves.count * at.rich);
  const order = crown.slice().sort((a, b) => a.z - b.z);
  const pick = (from: number, to: number): Tip =>
    order[Math.min(order.length - 1, Math.floor((from + (to - from) * random()) * order.length))]!;
  const back = Math.round(many * 0.4);
  for (let i = 0; i < back; i++) leaf(pick(0, 0.5), look.leaves, 1.1, 0.25);

  limbs
    .map((points, i) => ({ points, level: depths[i]! }))
    .sort((a, b) => b.level - a.level)
    .forEach(({ points, level }) => {
      q.cell = coral ? CORAL : BARK;
      q.tint(...look.bark);
      q.birth = at.birth;
      q.grow = at.time ? 1.6 : 0.01;
      q.sway = 0;
      q.gain = 1;
      q.limb(points.map(fit), bend, level * 3.7);
    });
  if (!coral) {
    roots(q, look, at, wide * k, random);
    for (let i = back; i < many; i++) leaf(pick(0.3, 1), look.leaves, 1, 0.35);
  }
  const { blossom } = look;
  if (blossom)
    for (let i = Math.round(blossom.count * at.rich); i > 0; i--) {
      const tip = pick(0.15, 1);
      leaf(tip, blossom, 1, 0.9 + random() * 1.2);
      // The heart keeps its own colour.
      recolour(q, blossom.heart);
    }
  if (look.glow) lights(q, look.glow, pick, Math.round(22 * at.rich), h, at.time > 0, random, bend);
}

/** The middle of the crown and about how far it reaches. */
function middle(tips: readonly Tip[]): [number, number, number] {
  let [x, y] = [0, 0];
  for (const t of tips) {
    x += t.x;
    y += t.y;
  }
  const n = Math.max(1, tips.length);
  [x, y] = [x / n, y / n];
  let far = 0.2;
  for (const t of tips) far = Math.max(far, Math.hypot(t.x - x, t.y - y));
  return [x, y, far];
}
/** The last piece's third colour. */
function recolour(q: Quads, c: RGB): void {
  if (!q.count) return;
  const at = (q.count - 1) * 100;
  for (let i = 0; i < 4; i++) q.data.set(c, at + i * 25 + 22);
}

function roots(q: Quads, look: TreeLook, at: TreeAt, w: number, random: () => number): void {
  q.cell = BARK;
  q.tint(...look.bark);
  q.birth = at.birth;
  q.grow = at.time ? 1.2 : 0.01;
  for (const side of [-1, 1, -0.4]) {
    const reach = w * (2.2 + random() * 1.6) * side;
    const points: PathPoint[] = [];
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      points.push({
        x: at.x + side * w * 0.35 + reach * u,
        y: at.y + w * 2.4 * (1 - u) * (1 - u) - w * 0.35 * u,
        w: w * 0.62 * (1 - u * 0.86),
        t: at.birth + u * (at.time ? 0.8 : 0),
      });
    }
    q.limb(points, () => 0, side * 5);
  }
}

function lights(
  q: Quads,
  colour: RGB,
  pick: (from: number, to: number) => Tip,
  many: number,
  h: number,
  grows: boolean,
  random: () => number,
  bend: (y: number) => number,
): void {
  q.light = 1;
  q.sway = 0.4;
  for (let i = 0; i < many; i++) {
    const tip = pick(0, 1);
    const [x, y] = [tip.x + (random() - 0.5) * h * 0.08, tip.y + (random() - 0.5) * h * 0.08];
    q.cell = 0;
    q.tint(colour, lighter(colour, 0.4), lighter(colour, 0.85));
    if (grows) q.birth = tip.t + 1 + random() * 1.5;
    q.grow = 1.2;
    q.flex = bend(y);
    q.gain = 0.2;
    q.stamp(x, y, h * 0.05, h * 0.05);
    q.gain = 1.1;
    const s = h * (0.007 + random() * 0.007);
    q.stamp(x, y, s, s);
  }
  q.light = 0;
  q.gain = 1;
}

function palm(q: Quads, look: TreeLook, at: TreeAt): void {
  const random = seeded(at.seed);
  const h = at.height;
  const lean = (random() < 0.5 ? -1 : 1) * (0.14 + random() * 0.22) * h;
  const bend = bendOf(at, 1.5);
  const trunk: PathPoint[] = [];
  const time = at.time * 0.5;
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    trunk.push({
      x: at.x + lean * u * u,
      y: at.y + h * 0.78 * u,
      w: h * (0.019 - 0.008 * u + 0.012 * Math.exp(-u * 9)),
      t: at.birth + time * u,
    });
  }
  const top = trunk.at(-1)!;
  q.light = q.warp = 0;
  q.alpha = q.gain = 1;
  const fronds = Math.round(11 + random() * 3);
  const frond = (i: number, front: boolean): void => {
    // Around the top: some come towards us and look short, some spread wide.
    const around = (i / fronds) * Math.PI * 2 + random() * 0.3;
    const wide = Math.cos(around);
    const rise = 0.35 + random() * 0.4 + (front ? -0.25 : 0.2);
    const length = h * (0.34 + random() * 0.08) * (0.55 + 0.45 * Math.abs(wide));
    const points: PathPoint[] = [];
    const start = top.t + (at.time ? random() * 0.5 : 0);
    const n = 9;
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      points.push({
        x: top.x + wide * length * (u * 1.05 - 0.12 * u * u),
        y: top.y + length * (rise * u * 1.5 - (rise + 0.62) * u * u * 1.25),
        w: h * 0.0045 * (1 - 0.7 * u),
        t: start + u * (at.time ? 0.9 : 0),
      });
    }
    const face = Math.max(0, Math.min(1, 0.45 + 0.35 * wide * at.sun[0] + (front ? 0.25 : -0.2)));
    const tone = mixed(look.leaves.dark, look.leaves.lit, face);
    // Leaflets hang from the rib on both sides.
    for (let k = 1; k <= n; k++) {
      const p = points[k]!;
      const o = points[k - 1]!;
      const along = Math.atan2(p.y - o.y, p.x - o.x);
      const size = h * look.leaves.size * (1.15 - 0.6 * (k / n)) * (k < 2 ? 0.7 : 1);
      for (const side of [-1, 1]) {
        const tint = mixed(tone, look.leaves.lit, side > 0 ? 0.28 : 0);
        q.cell = 17;
        q.tint(tint, lighter(tint, 0.14), lighter(look.leaves.lit, 0.3));
        q.birth = at.time ? p.t : at.birth;
        q.grow = 0.9;
        q.sway = 0.8;
        q.flex = bend(p.y) * 1.3;
        const droop = side * 0.95 + (wide > 0 ? -0.25 : 0.25);
        q.stamp(p.x, p.y, size * 0.42, size, along - Math.PI / 2 + droop, 1, -1, 1, 0.92);
      }
    }
    q.cell = STEM;
    const rib = lighter(tone, 0.15);
    q.tint(rib, darker(rib, 0.4), lighter(rib, 0.3));
    q.birth = at.birth;
    q.grow = 0.5;
    q.sway = 0;
    q.limb(points, (y) => bend(y) * 1.3);
  };
  for (let i = 0; i < fronds; i += 2) frond(i, false);
  q.cell = BARK;
  q.tint(...look.bark);
  q.birth = at.birth;
  q.grow = at.time ? 1.2 : 0.01;
  q.sway = 0;
  q.limb(trunk, bend);
  for (let i = 0; i < 4; i++) {
    // Coconuts.
    q.cell = 0;
    const nut = mixed(look.bark[0], look.leaves.dark, 0.4);
    q.tint(darker(nut, 0.3), nut, lighter(nut, 0.3));
    q.birth = at.time ? top.t + 0.8 : at.birth;
    q.grow = 0.8;
    q.flex = bend(top.y);
    const r = h * 0.03;
    q.stamp(top.x + (i - 1.5) * r * 0.9, top.y - r * (0.7 + (i % 2) * 0.5), r, r);
  }
  for (let i = 1; i < fronds; i += 2) frond(i, true);
}

/** Tall ribbons of sea grass that wave in the water. */
function kelp(q: Quads, look: TreeLook, at: TreeAt): void {
  const random = seeded(at.seed);
  const h = at.height;
  const bend = (y: number): number => Math.max(0, y - at.y) * 0.34;
  q.light = q.warp = 0;
  q.alpha = q.gain = 1;
  const stalks = 5 + Math.floor(random() * 3);
  for (let s = 0; s < stalks; s++) {
    const tall = h * (s === 1 ? 1 : 0.5 + random() * 0.45);
    const x0 = at.x + (random() - 0.5) * h * 0.22;
    const swing = (random() - 0.5) * 1.6;
    const face = random();
    const tone = mixed(look.leaves.dark, look.leaves.lit, 0.2 + face * 0.6);
    const points: PathPoint[] = [];
    const n = 11;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      points.push({
        x: x0 + Math.sin(u * 4.2 + swing * 3) * h * 0.035 * u + swing * u * h * 0.12,
        y: at.y + tall * u,
        w: h * 0.007 * (1 - 0.6 * u),
        t: at.birth + s * 0.12 + u * at.time * 0.8,
      });
    }
    q.cell = STEM;
    q.tint(tone, darker(tone, 0.45), lighter(tone, 0.3));
    q.birth = at.birth;
    q.grow = 0.4;
    q.sway = 0;
    q.limb(points, bend);
    for (let i = 1; i <= n; i++)
      for (const side of [-1, 1]) {
        const p = points[i]!;
        const lit = mixed(tone, look.leaves.lit, (i / n) * 0.6);
        q.cell = 17;
        q.tint(lit, lighter(lit, 0.2), lighter(look.leaves.lit, 0.4));
        q.birth = at.time ? p.t + 0.1 : at.birth;
        q.grow = 1;
        q.sway = 0.9;
        q.flex = bend(p.y);
        const size = h * look.leaves.size * (1.1 - 0.5 * (i / n)) * (0.8 + random() * 0.4);
        q.stamp(p.x, p.y, size * 0.5, size, side * (0.6 + random() * 0.4), 1, side, -side, 0.9);
      }
    if (look.glow && s < 4) {
      const tip = points[n]!;
      q.light = 1;
      q.cell = 0;
      q.tint(look.glow, lighter(look.glow, 0.4), [1, 1, 1]);
      q.flex = bend(tip.y);
      q.birth = at.time ? tip.t : at.birth;
      q.gain = 0.35;
      q.stamp(tip.x, tip.y, h * 0.055, h * 0.055);
      q.gain = 1.2;
      q.stamp(tip.x, tip.y, h * 0.013, h * 0.013);
      q.light = 0;
      q.gain = 1;
    }
  }
}
