/** What there are many of, as lists on the graphics chip: every thing keeps its place until it goes. */
import { Shape, strideOf, type Layout, type Press } from '../render/press';
import { linkLayout, puffLayout, rockLayout, starLayout } from './shaders';
import { GOING, LEAVING, roomFor, type Thing } from './universe';

/** Not on its way anywhere. */
const NEVER = 1e9;
/** born, when it began to go, how, movement: see `life` in shaders.ts. */
export const lifeOf = (t: Thing): [number, number, number, number] => [
  t.born,
  t.way === 'here' ? NEVER : t.since,
  t.way === 'gone' ? -GOING : LEAVING,
  t.act,
];

export class List {
  readonly shape: Shape;
  private readonly stride: number;
  private readonly free: number[] = [];
  private top = 0;
  private from = Infinity;
  private to = 0;
  constructor(press: Press, layout: Layout, room: number) {
    this.stride = strideOf(layout);
    this.shape = press.stamps(layout, room);
    const { data } = this.shape;
    const corners = [-1, -1, 1, -1, 1, 1, -1, 1];
    for (let v = 0; v < room * 4; v++) {
      data[v * this.stride] = corners[(v % 4) * 2]!;
      data[v * this.stride + 1] = corners[(v % 4) * 2 + 1]!;
    }
  }
  /** Everything after the corner, the same for all four. */
  put(t: { slot: number }, values: readonly number[]): void {
    if (t.slot < 0) t.slot = this.free.pop() ?? this.top++;
    const { data } = this.shape;
    if ((t.slot + 1) * 4 * this.stride > data.length) return;
    for (let v = 0; v < 4; v++) data.set(values, (t.slot * 4 + v) * this.stride + 2);
    this.from = Math.min(this.from, t.slot);
    this.to = Math.max(this.to, t.slot + 1);
    this.shape.count = this.top * 6;
  }
  drop(t: { slot: number }): void {
    if (t.slot < 0) return;
    const { data } = this.shape;
    for (let v = 0; v < 4; v++) {
      const at = (t.slot * 4 + v) * this.stride;
      data.fill(0, at + 2, at + this.stride);
    }
    this.from = Math.min(this.from, t.slot);
    this.to = Math.max(this.to, t.slot + 1);
    this.free.push(t.slot);
    t.slot = -1;
    // An empty sky costs nothing.
    if (this.free.length === this.top) {
      this.free.length = this.top = 0;
      this.shape.count = 0;
    }
  }
  send(): void {
    if (this.to > this.from)
      this.shape.send(this.from * 4 * this.stride, this.to * 4 * this.stride);
    this.from = Infinity;
    this.to = 0;
  }
  dispose(): void {
    this.shape.dispose();
  }
}

/** The lists, and which thing goes where. */
export class Lists {
  readonly puffs: List;
  readonly dust: List;
  readonly suns: List;
  readonly rocks: List;
  readonly links: List;
  private readonly all: readonly List[];
  constructor(press: Press) {
    this.puffs = new List(press, puffLayout, roomFor.puff);
    this.dust = new List(press, starLayout, roomFor.dust);
    this.suns = new List(press, starLayout, roomFor.star);
    this.rocks = new List(press, rockLayout, roomFor.rock);
    this.links = new List(press, linkLayout, roomFor.link);
    this.all = [this.puffs, this.dust, this.suns, this.rocks, this.links];
  }
  /** False: this thing is drawn on its own. */
  put(t: Thing): boolean {
    const life = lifeOf(t);
    switch (t.kind) {
      case 'puff': {
        const [a, b, c] = t.colours;
        const form = [t.size, t.angle, t.stretch, t.seed];
        this.puffs.put(t, [...t.at, ...form, ...life, ...a, t.light, ...b, ...c]);
        return true;
      }
      case 'dust':
        this.dust.put(t, [...t.at, ...t.from, t.size, t.seed, 0, ...life, ...t.colour]);
        return true;
      case 'star':
        this.suns.put(t, [...t.at, ...t.at, t.size, t.seed, 1, ...life, ...t.colour]);
        return true;
      case 'rock': {
        const o = t.orbit;
        const way = o ? [...o.centre, ...o.u, ...o.v] : [...t.at, 0, 0, 0, 0, 0, 0];
        const form = [t.size, t.seed, o?.phase ?? 0, o?.speed ?? 0];
        this.rocks.put(t, [...way, ...form, ...life, ...t.colour]);
        return true;
      }
      case 'link':
        this.links.put(t, [...t.at, ...t.end, ...life, ...t.colour, t.seed]);
        return true;
      default:
        return false;
    }
  }
  drop(t: Thing): void {
    if (t.kind === 'puff') this.puffs.drop(t);
    else if (t.kind === 'dust') this.dust.drop(t);
    else if (t.kind === 'star') this.suns.drop(t);
    else if (t.kind === 'rock') this.rocks.drop(t);
    else if (t.kind === 'link') this.links.drop(t);
  }
  send(): void {
    for (const l of this.all) l.send();
  }
  dispose(): void {
    for (const l of this.all) l.dispose();
  }
}
