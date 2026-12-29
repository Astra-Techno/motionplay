/**
 * What the player planted, as a few numbers each: where it stands (in shares of the picture, so it
 * finds its place again on any screen) and the seed it grew from. From these every plant can be
 * painted again at any time, in any place: a flower of the wood is a lotus on the pond. Pure.
 */
import type { RGB } from '../core/types';
import { growAnemone, growFlower, growGarland, growLily, growStream } from './flowers';
import type { Land, Place, Size } from './places';
import { scaleAt } from './places';
import type { Quads } from './quads';
import type { Spot } from './room';
import { growTree, type TreeLook } from './trees';

export type PlantKind = 'flower' | 'garland' | 'tree' | 'stream';
export interface Plant {
  readonly kind: PlantKind;
  /** The movement of the hand it came from: undo takes these together. */
  readonly group: number;
  readonly seed: number;
  /** Seconds; grown long ago when it is painted again. */
  birth: number;
  /** Where its root is: -1..1 across, and 0 near .. 1 far. */
  readonly u: number;
  readonly z: number;
  /** How far the top is from the root, in units of a picture of the usual size. */
  tall: number;
  readonly lean: number;
  /** Null: the colours of the place. */
  readonly colour: RGB | null;
  /** Which of the looks of the place. */
  readonly look: number;
  /** The way of a garland or a stream, in shares of half the picture. */
  readonly way: readonly (readonly [number, number])[] | null;
}
/** Everything needed to know how a plant looks here. */
export interface Scenery {
  readonly place: Place;
  readonly size: Size;
  readonly land: Land;
  readonly unit: number;
  readonly rich: number;
}

const pick = <T>(list: readonly T[], i: number): T => list[i % list.length]!;
const between = (band: { near: number; far: number }, z: number): number =>
  band.near + (band.far - band.near) * z;

export const scaleOf = (s: Scenery, p: Plant): number => scaleAt(p.z) * s.unit;
export const rootOf = (s: Scenery, p: Plant): [number, number] => [
  p.u * s.size.x,
  between(p.kind === 'tree' ? s.land.trees : s.land.flowers, p.z),
];
/** Where its flower (or its crown) is. */
export function headOf(s: Scenery, p: Plant): [number, number] {
  if (p.way) {
    const [u, w] = p.way[p.way.length >> 1]!;
    return [u * s.size.x, w * s.size.y];
  }
  const [x, y] = rootOf(s, p);
  const flat = p.kind === 'flower' && s.place.flowerKind === 'lily';
  return flat ? [x, y + 0.2 * scaleOf(s, p)] : [x + p.lean * s.unit, y + p.tall * s.unit];
}
/** The room it takes, for the balance of the picture. */
export function spotOf(s: Scenery, p: Plant): Spot {
  const [x, y] = headOf(s, p);
  const k = scaleOf(s, p);
  if (p.kind === 'tree') return { x, y: y - p.tall * 0.3 * k, rx: p.tall * 0.3 * k, ry: 1 };
  if (p.kind !== 'flower') return { x, y, rx: 1.1, ry: 0.6 };
  if (s.place.flowerKind === 'lily') return { x, y, rx: 1.15 * k, ry: 0.55 * k };
  return { x, y, rx: 0.52 * k, ry: 0.52 * k };
}
/** What is further away is painted first. */
export const byDepth = (a: Plant, b: Plant): number => b.z - a.z || a.seed - b.seed;

/** Seconds until nothing about it grows any more. */
export const growsFor = (p: Plant): number =>
  p.kind === 'tree' ? 6.2 : p.kind === 'stream' ? 1.6 : 3.4 + p.tall * 0.3;
const TREE_TIME = 2.8;

const colourOf = (s: Scenery, p: Plant): RGB => p.colour ?? pick(s.place.colours, p.look);
const treeOf = (s: Scenery, p: Plant): TreeLook => pick(s.place.trees, p.look);

/** The plant in pieces, ready to be drawn. */
export function writePlant(q: Quads, s: Scenery, p: Plant): void {
  const { place, unit, rich } = s;
  const size = scaleOf(s, p);
  const { seed, birth } = p;
  if (p.way) {
    const way = p.way.map(([u, w]) => [u * s.size.x, w * s.size.y] as const);
    if (p.kind === 'garland')
      growGarland(q, place.flower, way, { size: unit, seed, birth, rich, colour: colourOf(s, p) });
    else growStream(q, way, { size: unit, seed, birth, colour: p.colour ?? place.stream });
    return;
  }
  const [x, y] = rootOf(s, p);
  if (p.kind === 'tree') {
    const height = p.tall * unit;
    const sun = [place.sun[0], place.sun[1]] as const;
    growTree(q, treeOf(s, p), { x, y, height, seed, birth, time: TREE_TIME, sun, rich });
    return;
  }
  const [hx, hy] = headOf(s, p);
  const at = { x, y, hx, hy, size: size * 1.12, seed, birth, rich, colour: colourOf(s, p) };
  if (place.flowerKind === 'lily') growLily(q, place.flower, at);
  else if (place.flowerKind === 'anemone') growAnemone(q, at);
  else growFlower(q, place.flower, at);
}

/** Does a round eraser touch it? */
export function touches(s: Scenery, p: Plant, x: number, y: number, radius: number): boolean {
  if (p.way)
    return p.way.some(([u, w]) => Math.hypot(u * s.size.x - x, w * s.size.y - y) < radius + 0.35);
  const [rx, ry] = rootOf(s, p);
  const [hx, hy] = headOf(s, p);
  const k = scaleOf(s, p);
  if (p.kind === 'tree') {
    const crown = Math.hypot((hx - x) / 1.1, hy - p.tall * 0.3 * s.unit - y);
    if (crown < radius + p.tall * 0.28 * s.unit) return true;
  } else if (Math.hypot(hx - x, hy - y) < radius + 0.38 * k) return true;
  // The stem: how far the eraser is from the line between root and head.
  const [dx, dy] = [hx - rx, hy - ry];
  const long = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - rx) * dx + (y - ry) * dy) / long));
  return Math.hypot(rx + dx * t - x, ry + dy * t - y) < radius + 0.08 * k;
}

/** The last movements that can be taken back: how many plants and animals each brought. */
export class Memory {
  private readonly groups: number[] = [];
  constructor(private readonly most = 24) {}
  add(group: number): void {
    if (this.groups[this.groups.length - 1] === group) return;
    this.groups.push(group);
    if (this.groups.length > this.most) this.groups.shift();
  }
  get last(): number | null {
    return this.groups[this.groups.length - 1] ?? null;
  }
  get any(): boolean {
    return this.groups.length > 0;
  }
  take(): number | null {
    return this.groups.pop() ?? null;
  }
  clear(): void {
    this.groups.length = 0;
  }
}
