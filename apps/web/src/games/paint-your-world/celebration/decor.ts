/**
 * What stands around a celebration: flowers, balloons, lamps. Lists of places, the same every time
 * for a screen shape; half of it is there from the start and the rest opens while somebody paints.
 * The picture's middle stays free. Pure.
 */
import type { RGB } from '../core/types';

/** How a thing moves, kept as a number for the shader. */
export const moves = { sway: 0, hang: 1, float: 2, glow: 3, fall: 4, rise: 5, freed: 6 } as const;
export type Move = keyof typeof moves;
export type Tint = readonly [RGB, RGB, RGB];

export interface Decor {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly turn: number;
  readonly cell: number;
  readonly move: Move;
  /** How much of its movement. */
  readonly much: number;
  readonly tint: Tint;
  /** 0 covers, 1 is pure light. */
  readonly light: number;
  readonly gain: number;
  /** 0..1: when it opens. Up to a half by itself, later ones while somebody paints. */
  readonly at: number;
}
export interface Room {
  /** Half of what is seen, in units. */
  readonly x: number;
  readonly y: number;
}
/** 0 to 1, the same row for the same seed. */
export const dice = (seed: number): (() => number) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const hex = (h: string): RGB => {
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export const tint = (abc: string): Tint => {
  const [a, b, c] = abc.split(' ');
  return [hex(a!), hex(b!), hex(c!)];
};
/** Light and shade of one colour, as cloth or rubber has it. */
export const tintFrom = (c: RGB): Tint => {
  const k = 1 / Math.max(0.35, ...c);
  const full = c.map((v) => Math.min(1, v * k)) as unknown as RGB;
  const mix = (to: number, u: number): RGB => full.map((v) => v + (to - v) * u) as unknown as RGB;
  return [mix(0, 0.22), full, mix(1, 0.72)];
};

const tints = {
  blush: tint('de6f82 ffbcc4 fff4ee'),
  ivory: tint('e2a988 ffe9d2 ffffff'),
  red: tint('9c1230 e23a56 ffc2b4'),
  wine: tint('7a0d2a c02348 ff9a94'),
  leaf: tint('2c6b46 63a86c d4efb0'),
  dark: tint('1d4d3c 3f8258 b6dc9a'),
  marigold: tint('d85a06 ffa51e ffe27a'),
  saffron: tint('c43d08 ff7d1c ffd062'),
  jasmine: tint('cbb894 fbf3e0 ffffff'),
  gold: tint('a8701a f2c050 fff3c4'),
  silver: tint('7a8db8 c9d6f2 ffffff'),
  lamp: tint('b4561a ffb648 fff2c2'),
  lantern: tint('d2590f ffa53a fff0b8'),
  lamplight: tint('ff8a2a ffc46a fff2d0'),
  heart: tint('b80f38 f0405f ffd0cc'),
  bubble: tint('ffc98a ffe9c4 ffffff'),
  glint: tint('ffcf80 ffe8bd ffffff'),
  star: tint('9fc0ff e4edff ffffff'),
  gerbera: tint('e0341f ff8a3c ffe08a'),
  sun: tint('e88a0c ffc93a fff2a6'),
  pink: tint('d1246c ff6fa6 ffd9e2'),
} as const;

/** Collects things; every helper leaves the upper middle and the centre free. */
class Bed {
  readonly things: Decor[] = [];
  constructor(
    readonly room: Room,
    readonly random: () => number,
    /** Smaller on a narrow screen. */
    readonly k: number,
  ) {}
  between(a: number, b: number): number {
    return a + (b - a) * this.random();
  }
  one<T>(list: readonly T[]): T {
    return list[Math.floor(this.random() * list.length)]!;
  }
  put(d: Partial<Decor> & Pick<Decor, 'x' | 'y' | 'size' | 'cell' | 'tint'>): void {
    this.things.push({
      turn: 0,
      move: 'sway',
      much: 1,
      light: 0,
      gain: 1,
      at: this.random(),
      ...d,
    });
  }
  /** Flowers and leaves around a corner: the largest in it, smaller ones running out. */
  corner(
    sx: -1 | 1,
    sy: -1 | 1,
    size: number,
    flowers: readonly (readonly [cell: number, tint: Tint, size: number])[],
    leaves: readonly (readonly [cell: number, tint: Tint])[],
    n: number,
  ): void {
    const { x, y } = this.room;
    const k = this.k * size;
    const list: Decor[] = [];
    for (let i = 0; i < n; i++) {
      // Two arms: along the edge below or above, and up or down the side.
      const u = Math.pow((i + 0.5) / n, 0.85);
      const arm = i % 2;
      const [along, off] = [
        u * (arm ? 2.7 : 3.9) * k,
        (this.random() - 0.35) * 0.62 * (1 - u * 0.6) * k,
      ];
      const at = arm ? [off, along] : [along, off];
      const px = sx * (x - 0.28 * k - at[0]!);
      const py = sy * (y - 0.24 * k - at[1]!);
      const [cell, colours, own] = flowers[Math.floor(this.random() * flowers.length)]!;
      const s = own * k * (1.06 - 0.62 * u) * this.between(0.85, 1.12);
      // Leaves point where the arm runs to; a leaf stands upright without a turn.
      const outwards = Math.atan2(sx * (arm ? 0.3 : 1), -sy * (arm ? 1 : 0.3));
      for (let j = 0; j < 2; j++) {
        const [leaf, green] = this.one(leaves);
        const lean = outwards + (j ? 1 : -1) * this.between(0.35, 1.15);
        const reach = s * 0.62;
        this.put({
          x: px - Math.sin(lean) * reach,
          y: py + Math.cos(lean) * reach,
          size: s * this.between(0.62, 0.85),
          turn: lean,
          cell: leaf,
          tint: green,
          gain: 0.62,
          much: 0.8,
          at: Math.min(0.97, u * 0.8),
        });
      }
      list.push({
        x: px,
        y: py,
        size: s,
        turn: this.between(-3, 3),
        cell,
        tint: colours,
        move: 'sway',
        much: 0.45,
        light: 0,
        gain: 0.94,
        at: Math.min(1, u * 0.85 + 0.06),
      });
    }
    // The small ones first, the great ones over them.
    this.things.push(...list.sort((a, b) => a.size - b.size));
  }
  /** Something tied into a line that hangs through between two places. */
  garland(
    from: readonly [number, number],
    to: readonly [number, number],
    sag: number,
    every: number,
    each: (x: number, y: number, i: number, u: number, slope: number) => void,
  ): void {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]) + sag * 0.6;
    const n = Math.max(2, Math.round(long / every));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const y = from[1] + (to[1] - from[1]) * u - sag * 4 * u * (1 - u);
      const slope =
        (to[1] - from[1] - sag * 4 * (1 - 2 * u)) / Math.max(0.01, Math.abs(to[0] - from[0]));
      each(from[0] + (to[0] - from[0]) * u, y, i, u, slope);
    }
  }
  /** Balloons tied together in a lower corner. */
  balloons(sx: -1 | 1, colours: readonly Tint[], n: number): void {
    const { x, y } = this.room;
    const list: Decor[] = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const out = this.between(-0.55, 0.85) * (1 - u * 0.55);
      const size = this.k * this.between(0.78, 1.18) * (1.14 - 0.34 * u);
      list.push({
        x: sx * (x - this.k * (0.82 + out * 1.15)),
        y: -y + this.k * (0.55 + u * 5.1 + this.between(-0.2, 0.2)),
        size,
        turn: sx * out * 0.22,
        cell: 35,
        tint: colours[i % colours.length]!,
        move: 'float',
        much: 0.5 + u * 0.6,
        light: 0,
        gain: 0.96,
        at: u * 0.92,
      });
    }
    this.things.push(...list.sort((a, b) => b.y - a.y));
  }
  /** Things that sink or rise all the time, few and slowly. */
  drift(
    move: 'fall' | 'rise',
    n: number,
    cells: readonly number[],
    colours: readonly Tint[],
    size: readonly [number, number],
    extra: Partial<Decor> = {},
  ): void {
    for (let i = 0; i < n; i++) {
      // More at the sides than in the middle.
      const side = this.random() < 0.5 ? -1 : 1;
      this.put({
        x: side * this.room.x * Math.pow(this.random(), 0.55),
        y: this.between(-1, 1) * this.room.y * 1.15,
        size: this.k * this.between(size[0], size[1]),
        turn: this.between(-3, 3),
        cell: this.one(cells),
        tint: this.one(colours),
        move,
        much: this.between(0.6, 1.3),
        at: (i / n) * 0.9,
        ...extra,
      });
    }
  }
  glints(n: number, colours: Tint, top = 1): void {
    for (let i = 0; i < n; i++) {
      const side = this.random() < 0.5 ? -1 : 1;
      this.put({
        x: side * this.room.x * this.between(0.45, 0.98),
        y: this.between(-0.8, 0.95) * this.room.y * top,
        size: this.k * this.between(0.16, 0.42),
        cell: this.random() < 0.6 ? 1 : 2,
        tint: colours,
        move: 'glow',
        much: 1,
        light: 1,
        gain: 0.85,
        turn: this.between(-0.4, 0.4),
      });
    }
  }
}

/** The event's own two colours, for what may wear them. */
export type Colours = readonly [RGB, RGB];
type Planner = (bed: Bed, colours: Colours) => void;

const planners = {
  birthday(b, [one, two]) {
    const mix = [
      tintFrom(one),
      tint('d98a1c ffc65c fff0c0'),
      tintFrom(two),
      tint('b9a4d8 f1e6ff ffffff'),
      tint('d8415a ff8d86 ffe0d6'),
    ];
    b.balloons(-1, mix, 9);
    b.balloons(1, [mix[2]!, mix[3]!, mix[0]!, mix[4]!, mix[1]!], 9);
    for (const sx of [-1, 1] as const)
      for (let i = 0; i < 4; i++)
        b.put({
          x: sx * (b.room.x - b.k * (0.45 + i * 0.62)),
          y: b.room.y - b.k * (0.62 - (i % 2) * 0.12),
          size: b.k * b.between(0.72, 1.02),
          cell: 33,
          tint: mix[(i * 2 + (sx > 0 ? 1 : 0)) % mix.length]!,
          turn: b.between(-0.25, 0.25),
          move: 'hang',
          much: 1.2,
          gain: 0.9,
          at: 0.2 + i * 0.18,
        });
    b.drift('fall', 30, [32], mix, [0.1, 0.2]);
    b.glints(12, tints.glint);
  },
  wedding(b) {
    const roses = [
      [8, tints.blush, 0.92],
      [8, tints.ivory, 0.98],
      [8, tints.blush, 0.74],
      [13, tints.jasmine, 0.52],
      [13, tints.jasmine, 0.42],
    ] as const;
    const leaves = [
      [16, tints.leaf],
      [17, tints.dark],
      [18, tints.dark],
    ] as const;
    b.corner(-1, 1, 0.92, roses, leaves, 17);
    b.corner(1, 1, 0.92, roses, leaves, 17);
    b.corner(-1, -1, 1.06, roses, leaves, 19);
    b.corner(1, -1, 1.06, roses, leaves, 19);
    for (const sx of [-1, 1] as const)
      for (let s = 0; s < 3; s++) {
        const x = sx * (b.room.x - b.k * (0.42 + s * 0.46));
        const long = b.k * (3.5 - s * 0.95);
        const n = Math.round(long / (b.k * 0.3));
        for (let i = 0; i < n; i++)
          b.put({
            x: x + 0.04 * Math.sin(i * 1.7 + s),
            y: b.room.y - b.k * 1.1 - i * b.k * 0.3,
            size: b.k * (i === n - 1 ? 0.3 : 0.19),
            cell: i === n - 1 ? 14 : 13,
            turn: i === n - 1 ? Math.PI : i,
            tint: i === n - 1 ? tints.blush : tints.jasmine,
            move: 'hang',
            much: 0.5,
            at: 0.1 + (i / n) * 0.8,
          });
      }
    b.drift('fall', 18, [15], [tints.blush, tints.ivory], [0.14, 0.24], { gain: 0.9 });
    b.glints(14, tints.glint);
  },
  anniversary(b, [one]) {
    const roses = [
      [8, tints.red, 1],
      [8, tints.wine, 0.92],
      [8, tints.red, 0.76],
      [60, tints.gold, 0.34],
    ] as const;
    const leaves = [
      [16, tints.dark],
      [17, tints.gold],
    ] as const;
    b.corner(-1, -1, 1.14, roses, leaves, 19);
    b.corner(1, -1, 1.14, roses, leaves, 19);
    const hearts = [tints.heart, tintFrom(one), tint('b8791e f6c865 fff4d2')];
    for (let i = 0; i < 16; i++) {
      const sx = i % 2 ? 1 : -1;
      const u = i / 15;
      b.put({
        x: sx * (b.room.x - b.k * b.between(0.4, 2.1 - u * 0.5)),
        y: -b.room.y + b.k * 2.4 + u * (b.room.y * 2 - b.k * 2.8),
        size: b.k * b.between(0.22, 0.62),
        cell: 34,
        tint: hearts[i % 3]!,
        turn: b.between(-0.32, 0.32),
        move: 'float',
        much: 1,
        gain: 0.95,
        at: u * 0.95,
      });
    }
    b.drift('rise', 20, [30], [tints.bubble], [0.08, 0.24], { light: 0.7, gain: 1.1 });
    b.drift('fall', 16, [60, 61], [tints.gold], [0.09, 0.2]);
    b.glints(14, tints.glint);
  },
  corporate(b, [one, two]) {
    const glass = [tintFrom(one), tintFrom(two)];
    for (let i = 0; i < 18; i++) {
      const sx = i % 2 ? 1 : -1;
      const u = i / 17;
      const colours = glass[sx > 0 ? 1 : 0]!;
      const size = b.k * b.between(0.22, 0.95) * (1.1 - u * 0.4);
      const x = sx * (b.room.x - b.k * b.between(0.2, 2.5));
      const y = -b.room.y + b.k * 0.7 + u * (b.room.y * 2 - b.k * 1.3);
      const common = { x, y, size, tint: colours, move: 'float' as const, much: 0.8, at: u * 0.95 };
      // Soft lights far out of focus; only a few have an edge.
      b.put({
        ...common,
        cell: i % 3 ? 0 : 4,
        size: size * (i % 3 ? 1.7 : 1),
        light: 1,
        gain: i % 3 ? 0.3 : 0.34,
      });
    }
    b.drift('rise', 44, [0], glass, [0.04, 0.13], { light: 1, gain: 1.5 });
    b.drift('fall', 14, [61], [tints.silver, glass[0]!, glass[1]!], [0.07, 0.14]);
    b.glints(12, tints.star);
  },
  school(b, [one, two]) {
    const { x, y } = b.room;
    // A meadow at the foot, higher at the sides.
    const blooms = [
      [9, tints.gerbera],
      [9, tints.sun],
      [9, tints.pink],
      [11, tints.jasmine],
      [9, tintFrom(two)],
    ] as const;
    const n = Math.round((x * 2) / (b.k * 0.36));
    const flowers: Decor[] = [];
    for (let i = 0; i <= n; i++) {
      const px = -x + (i / n) * x * 2 + b.between(-0.12, 0.12);
      const side = Math.pow(Math.abs(px) / x, 2.4);
      b.put({
        x: px,
        y: -y + b.k * (0.2 + side * 0.5),
        size: b.k * b.between(0.5, 0.78) * (0.75 + side * 0.65),
        cell: 19,
        tint: tint('123f36 2f7a4c a8d06a'),
        gain: 0.72,
        much: 0.6,
        at: 0,
      });
      if (b.random() > 0.35 + side * 0.65) continue;
      const [cell, colours] = b.one(blooms);
      flowers.push({
        x: px,
        y: -y + b.k * (b.between(0.16, 0.62) + side * b.between(0.4, 1.5)),
        size: b.k * b.between(0.17, 0.36) * (0.85 + side * 0.95),
        turn: b.between(-0.4, 0.4),
        cell,
        tint: colours,
        move: 'sway',
        much: 0.9,
        light: 0,
        gain: 0.98,
        at: b.random() * 0.95,
      });
    }
    b.things.push(...flowers.sort((p, q) => q.y - p.y));
    // Some blades stand before the flowers.
    for (let i = 0; i <= n; i += 2)
      b.put({
        x: -x + (i / n) * x * 2 + b.between(-0.2, 0.2),
        y: -y + b.k * 0.08,
        size: b.k * b.between(0.42, 0.66),
        cell: 19,
        tint: tint('0c2f2a 24654a 8fc05e'),
        gain: 0.7,
        much: 0.8,
        at: 0,
      });
    const mix = [tintFrom(one), tints.sun, tintFrom(two), tints.pink];
    for (let i = 0; i < 10; i++) {
      const sx = i % 2 ? 1 : -1;
      const u = i / 9;
      b.put({
        x: sx * (x - b.k * b.between(0.6, 2)),
        y: b.k * (-0.7 + u * 3.7) * (y / 4.5),
        size: b.k * b.between(0.5, 0.82) * (1.15 - u * 0.4),
        cell: 35,
        tint: mix[i % 4]!,
        move: 'float',
        much: 1.2,
        turn: b.between(-0.12, 0.12),
        at: 0.1 + u * 0.8,
      });
    }
    b.drift('fall', 22, [32], mix, [0.09, 0.17]);
    b.glints(10, tints.star);
  },
  festival(b) {
    const { x, y } = b.room;
    const top = y + b.k * 0.02;
    // The toran over the door: marigolds close to each other, leaves and jasmine hanging from it.
    const bows = Math.max(2, Math.round(x / (b.k * 1.6)));
    for (let i = 0; i < bows; i++) {
      const a = -x + (i / bows) * x * 2;
      const e = -x + ((i + 1) / bows) * x * 2;
      const near = 1 - Math.abs(a + e) / (2 * x);
      const sag = b.k * (0.52 - near * 0.2);
      b.garland([a, top], [e, top], sag, b.k * 0.235, (px, py, n, u) => {
        const at = 0.45 * Math.abs(u - 0.5) + (1 - near) * 0.1;
        if (n % 2 === 0 && u > 0.05 && u < 0.95)
          b.put({
            x: px,
            y: py - b.k * 0.3,
            size: b.k * 0.27,
            cell: 17,
            tint: n % 4 ? tints.leaf : tints.dark,
            turn: Math.PI + (n % 4 ? 0.12 : -0.1),
            gain: 0.72,
            move: 'hang',
            much: 0.5,
            at,
          });
        b.put({
          x: px,
          y: py,
          size: b.k * b.between(0.2, 0.235),
          cell: 12,
          tint: n % 3 === 2 ? tints.saffron : tints.marigold,
          turn: n * 1.3,
          much: 0.3,
          at,
        });
      });
    }
    for (let i = 0; i <= bows; i++) {
      const px = -x + (i / bows) * x * 2;
      const side = Math.abs(px) / x;
      if (side < 0.62) continue;
      const n = Math.round(4 + side * 9);
      for (let j = 0; j < n; j++)
        b.put({
          x: Math.max(-x + b.k * 0.22, Math.min(x - b.k * 0.22, px)) + 0.03 * Math.sin(j * 2.1),
          y: top - b.k * 0.2 - j * b.k * 0.265,
          size: b.k * (j === n - 1 ? 0.27 : 0.185),
          cell: j === n - 1 ? 10 : j % 4 === 3 ? 13 : 12,
          tint:
            j === n - 1
              ? tints.pink
              : j % 4 === 3
                ? tints.jasmine
                : j % 2
                  ? tints.saffron
                  : tints.marigold,
          turn: j === n - 1 ? 0 : j,
          move: 'hang',
          much: 0.55,
          at: 0.1 + (j / n) * 0.75,
        });
    }
    // Lamps on the floor, in a wide bow around the kolam.
    const lamps = Math.max(5, Math.round((x * 2) / (b.k * 1.15)) | 1);
    for (let i = 0; i < lamps; i++) {
      const u = (i / (lamps - 1)) * 2 - 1;
      const size = b.k * (0.42 + 0.26 * u * u);
      const [px, py] = [u * (x - b.k * 0.7), -y + b.k * (0.42 + 0.34 * u * u)];
      const at = 0.1 + 0.85 * Math.abs(u);
      b.put({ x: px, y: py + size * 0.35, size: size * 2.3, cell: 0, tint: tints.lamplight, light: 1, gain: 0.34, move: 'glow', at }); // prettier-ignore
      b.put({
        x: px,
        y: py,
        size,
        cell: 37,
        tint: tints.lamp,
        gain: 1.15,
        move: 'glow',
        much: 0.5,
        at,
      });
    }
    for (let i = 0; i < 8; i++) {
      const sx = i % 2 ? 1 : -1;
      const u = i / 7;
      const size = b.k * b.between(0.42, 0.82) * (1.1 - u * 0.45);
      const at = 0.15 + u * 0.8;
      const [px, py] = [sx * (x - b.k * b.between(1.3, 2.7)), b.k * (-1.7 + u * 3.5) * (y / 4.5)];
      b.put({ x: px, y: py, size: size * 2, cell: 0, tint: tints.lamplight, light: 1, gain: 0.26, move: 'float', at }); // prettier-ignore
      b.put({ x: px, y: py, size, cell: 36, tint: tints.lantern, gain: 1.12, move: 'float', at });
    }
    b.drift('fall', 20, [15, 15, 12], [tints.marigold, tints.saffron, tints.pink], [0.08, 0.15]);
    b.drift('rise', 18, [0], [tints.lamplight], [0.04, 0.09], { light: 1, gain: 1.5 });
  },
  launch(b, [one, two]) {
    const ice = [tint('4a68b0 a9c4f4 ffffff'), tintFrom(one), tintFrom(two)];
    for (const sx of [-1, 1] as const)
      for (let i = 0; i < 7; i++) {
        const u = i / 6;
        b.put({
          x: sx * (b.room.x - b.k * (0.15 + u * 2.7)),
          y: -b.room.y + b.k * (0.66 - u * 0.42),
          size: b.k * (1.28 - u * 0.86) * b.between(0.85, 1.1),
          cell: i % 3 === 1 ? 24 : 26,
          tint: ice[(i + (sx > 0 ? 1 : 0)) % 3]!,
          turn: -sx * b.between(-0.05, 0.28),
          much: 0,
          gain: 0.86,
          at: u * 0.8,
        });
      }
    b.drift('fall', 34, [60, 61, 32], [tints.silver, tints.silver, ice[1]!, ice[2]!], [0.06, 0.16]);
    b.drift('rise', 22, [0], [ice[0]!, ice[1]!], [0.04, 0.1], { light: 1, gain: 1.3 });
    b.glints(16, tints.star);
  },
} as const satisfies Record<string, Planner>;

/** `share` 0..1: fewer things on a slow device; the small drifting ones go first. */
export function decorFor(
  theme: keyof typeof planners,
  room: Room,
  colours: Colours,
  share = 1,
): readonly Decor[] {
  const k = Math.min(1.25, Math.max(0.55, Math.min(room.x / 6.2, room.y / 4.5)));
  const bed = new Bed(room, dice(theme.length * 977 + 5), k);
  planners[theme](bed, colours);
  if (share >= 1) return bed.things;
  let n = 0;
  return bed.things.filter(
    (d) => (d.move !== 'fall' && d.move !== 'rise' && d.light < 1) || n++ % 10 < share * 10,
  );
}
