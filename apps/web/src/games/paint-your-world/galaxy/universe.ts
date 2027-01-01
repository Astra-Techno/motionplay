/**
 * Everything the player has made in space, what can be taken back, and how much of it stays alive.
 * When there is more than the device can move, the oldest slowly becomes part of a far picture:
 * nothing is ever thrown away. Pure: drawing is somebody else's work (`Keeper`).
 */
import type { RGB } from '../core/types';
import type { V3 } from './camera';

/** An ellipse around `centre`: place = centre + u cos + v sin. */
export interface Orbit {
  readonly centre: V3;
  readonly u: V3;
  readonly v: V3;
  readonly phase: number;
  /** Radians a second. */
  readonly speed: number;
  /** 0 goes evenly; else quicker near the star, like a comet. */
  readonly ecc: number;
}

interface Common {
  readonly id: number;
  /** The movement that made it. */
  readonly act: number;
  readonly born: number;
  /** here; going into the far picture (leaving, far); taken away (gone). */
  way: 'here' | 'leaving' | 'far' | 'gone';
  /** When it began to go. */
  since: number;
  /** Taken away by a movement that can still be taken back. */
  held: boolean;
  /** Its place in the lists of the graphics chip. */
  slot: number;
  at: V3;
  size: number;
  readonly seed: number;
}
export interface Puff extends Common {
  readonly kind: 'puff';
  readonly angle: number;
  readonly stretch: number;
  readonly light: number;
  readonly colours: readonly [RGB, RGB, RGB];
}
export interface Star extends Common {
  readonly kind: 'star';
  readonly colour: RGB;
}
export interface Dust extends Common {
  readonly kind: 'dust';
  /** Where it flew from. */
  readonly from: V3;
  readonly colour: RGB;
}
export interface Planet extends Common {
  readonly kind: 'planet';
  /** 0 bands, 1 ocean, 2 craters, 3 fire, 4 ice. */
  readonly look: 0 | 1 | 2 | 3 | 4;
  readonly tilt: number;
  readonly spin: number;
  readonly colours: readonly [RGB, RGB, RGB];
  ring: boolean;
  moons: number;
  readonly orbit: Orbit | null;
}
export interface Comet extends Common {
  readonly kind: 'comet';
  readonly orbit: Orbit;
  readonly colour: RGB;
}
export interface Rock extends Common {
  readonly kind: 'rock';
  readonly orbit: Orbit | null;
  readonly colour: RGB;
}
/** The dust and the path of an asteroid belt. */
export interface Belt extends Common {
  readonly kind: 'belt';
  readonly orbit: Orbit;
  readonly colour: RGB;
}
export interface Link extends Common {
  readonly kind: 'link';
  readonly from: number;
  readonly to: number;
  readonly end: V3;
  readonly colour: RGB;
}
export interface Hole extends Common {
  readonly kind: 'hole';
  readonly roll: number;
}
/** Light that opens and is gone after a few seconds; the stars it leaves are dust of their own. */
export interface Burst extends Common {
  readonly kind: 'burst';
  readonly colour: RGB;
}
export type Thing = Puff | Star | Dust | Planet | Comet | Rock | Belt | Link | Hole | Burst;
export type Kind = Thing['kind'];
type Fresh<T> = T extends Thing
  ? Omit<T, 'id' | 'act' | 'born' | 'way' | 'since' | 'held' | 'slot'>
  : never;
export type NewThing = Fresh<Thing>;

export type Counts = Readonly<Record<Kind, number>>;
export interface Limits {
  /** So many of a kind stay alive. */
  readonly alive: Counts;
  /** So many can be remembered, with those that can still be taken back. */
  readonly room: Counts;
  /** Movements that can be taken back. */
  readonly undo: number;
}
export const kinds: readonly Kind[] = [
  'puff',
  'star',
  'dust',
  'planet',
  'comet',
  'rock',
  'belt',
  'link',
  'hole',
  'burst',
];
const counts = (n: readonly number[]): Counts =>
  Object.fromEntries(kinds.map((k, i) => [k, n[i]!])) as Record<Kind, number>;
/** What each level of detail can move. */
const alive = [
  counts([20, 40, 260, 5, 3, 110, 2, 40, 1, 2]),
  counts([52, 90, 700, 8, 5, 260, 4, 80, 1, 3]),
  counts([100, 160, 1500, 12, 8, 560, 6, 140, 2, 4]),
  counts([160, 240, 2400, 16, 12, 900, 8, 200, 2, 6]),
];
export const roomFor: Counts = counts(kinds.map((k) => alive[3]![k] * 2));
export const limitsFor = (detail: 0 | 1 | 2 | 3): Limits => ({
  alive: alive[detail]!,
  room: roomFor,
  undo: [10, 16, 24, 30][detail]!,
});

/** Seconds a thing takes to become part of the far picture, and to be taken away. */
export const LEAVING = 2.6;
export const GOING = 0.45;
const BURST = 4.5;

export interface Rub {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}
/** One movement: what it made, or what it took away. */
export interface Act {
  readonly id: number;
  /** When it began, seconds. */
  readonly at: number;
  readonly kind: 'make' | 'rub' | 'clear';
  readonly taken: Thing[];
  /** On the plane of the far picture. */
  readonly rubs: Rub[];
  /** Planets that got rings or moons, as they were. */
  readonly before: { readonly planet: Planet; readonly ring: boolean; readonly moons: number }[];
}

/** Draws the universe, and keeps the far picture. */
export interface Keeper {
  /** It is new, came back, or changed. */
  put(thing: Thing): void;
  /** Nobody will need it again. */
  drop(thing: Thing): void;
  /** The far picture changed in the past: made again from what can no longer be taken back. */
  rebuild(acts: readonly Act[]): void;
  rub(rub: Rub): void;
  clear(): void;
  /** This movement can't be taken back any more. */
  settle(act: Act): void;
}

export class Universe {
  readonly things: Thing[] = [];
  /** Oldest first. */
  readonly acts: Act[] = [];
  private nextId = 1;
  private nextAct = 1;
  private readonly count: Record<Kind, number> = { ...counts(kinds.map(() => 0)) };
  private readonly kept: Record<Kind, number> = { ...counts(kinds.map(() => 0)) };
  /** Something is in the far picture. */
  farUsed = false;
  /** So is something that can't be taken back. */
  private baseUsed = false;

  constructor(
    private readonly keeper: Keeper,
    private readonly limits: () => Limits,
  ) {}

  get empty(): boolean {
    return !this.farUsed && !this.things.some((t) => t.way === 'here' || t.way === 'leaving');
  }
  get canUndo(): boolean {
    return this.acts.some((a) => this.matters(a));
  }
  /** The movement that `undo` takes back. */
  get newest(): Act | null {
    for (let i = this.acts.length - 1; i >= 0; i--)
      if (this.matters(this.acts[i]!)) return this.acts[i]!;
    return null;
  }
  get lastAct(): Act | null {
    return this.acts.at(-1) ?? null;
  }
  alive(kind: Kind): number {
    return this.count[kind];
  }
  /** How many it remembers, whatever became of them. */
  remembered(kind: Kind): number {
    return this.kept[kind];
  }
  find(id: number): Thing | undefined {
    return this.things.find((t) => t.id === id);
  }

  /** The last moment it was told, seconds. */
  private time = 0;
  begin(): number {
    return this.open('make').id;
  }
  private open(kind: Act['kind']): Act {
    const last = this.lastAct;
    // A movement that made nothing leaves no trace.
    if (last && !this.matters(last)) this.acts.pop();
    const act: Act = { id: this.nextAct++, at: this.time, kind, taken: [], rubs: [], before: [] };
    this.acts.push(act);
    return act;
  }

  add(fresh: NewThing, now: number, act = this.lastAct?.id ?? this.begin()): Thing {
    while (this.kept[fresh.kind] >= this.limits().room[fresh.kind]) if (!this.makeRoom()) break;
    const thing = {
      ...fresh,
      id: this.nextId++,
      act,
      born: now,
      way: 'here',
      since: 0,
      held: false,
      slot: -1,
    } as Thing;
    this.things.push(thing);
    this.count[thing.kind]++;
    this.kept[thing.kind]++;
    this.keeper.put(thing);
    return thing;
  }
  /** A star held longer grows. */
  resize(thing: Thing, size: number): void {
    thing.size = size;
    this.keeper.put(thing);
  }
  /** Rings or one more moon. */
  adorn(planet: Planet): void {
    const act = this.open('make');
    act.before.push({ planet, ring: planet.ring, moons: planet.moons });
    if (!planet.ring) planet.ring = true;
    else planet.moons = Math.min(3, planet.moons + 1);
    this.keeper.put(planet);
  }

  /** Fades away, and belongs to this movement: taking the movement back brings it back. */
  take(things: readonly Thing[], now: number, by: Act): void {
    for (const t of things) {
      if (t.way !== 'here' && t.way !== 'leaving') continue;
      this.count[t.kind] -= t.way === 'here' ? 1 : 0;
      t.way = 'gone';
      t.since = now;
      t.held = true;
      by.taken.push(t);
      this.keeper.put(t);
    }
  }
  /** The lines of these stars. */
  linksOf(stars: readonly Thing[]): Thing[] {
    const ids = new Set(stars.map((s) => s.id));
    return this.things.filter((t) => t.kind === 'link' && (ids.has(t.from) || ids.has(t.to)));
  }

  /**
   * The eraser went over x, y. `hit` tells whether a thing is under it; `far` is the same place on
   * the far picture. False when there was nothing.
   */
  erase(hit: (t: Thing) => boolean, far: Rub, now: number, fresh: boolean): boolean {
    this.time = now;
    const under = this.things.filter((t) => (t.way === 'here' || t.way === 'leaving') && hit(t));
    if (!under.length && !this.farUsed) return false;
    let act = this.lastAct;
    if (fresh || act?.kind !== 'rub') act = this.open('rub');
    this.take([...under, ...this.linksOf(under)], now, act);
    const last = act.rubs.at(-1);
    const moved = !last || Math.hypot(last.x - far.x, last.y - far.y) > far.radius * 0.35;
    if (this.farUsed && moved && act.rubs.length < 400) {
      act.rubs.push(far);
      this.keeper.rub(far);
    }
    return true;
  }

  clear(now: number): void {
    if (this.empty) return;
    this.time = now;
    const act = this.open('clear');
    this.take([...this.things], now, act);
    if (this.farUsed) act.rubs.push({ x: 0, y: 0, radius: Infinity });
    this.farUsed = false;
    this.keeper.clear();
  }

  /** Takes the last movement back. */
  undo(now: number): boolean {
    let act = this.acts.pop();
    while (act && !this.matters(act)) act = this.acts.pop();
    if (!act) return false;
    let again = act.rubs.length > 0;
    for (const t of this.things) {
      if (t.act !== act.id || t.way === 'gone') continue;
      if (t.way === 'here') this.count[t.kind]--;
      else again = true;
      t.way = 'gone';
      t.since = now;
      this.keeper.put(t);
    }
    // What it made goes for good; what it took away returns.
    for (const t of act.taken) {
      t.held = false;
      if (t.act === act.id) continue;
      t.way = 'here';
      t.since = 0;
      this.count[t.kind]++;
      this.keeper.put(t);
    }
    for (const b of act.before) {
      b.planet.ring = b.ring;
      b.planet.moons = b.moons;
      this.keeper.put(b.planet);
    }
    if (again) {
      const cleared = this.acts.reduce((id, a) => (a.kind === 'clear' ? a.id : id), 0);
      this.farUsed =
        (this.baseUsed && !cleared) || this.things.some((t) => t.way === 'far' && t.act > cleared);
      this.keeper.rebuild(this.acts);
    }
    return true;
  }

  /** Every frame: the oldest go into the far picture, and what is over is forgotten. */
  frame(now: number): void {
    this.time = now;
    const { alive: most, undo } = this.limits();
    for (const t of this.things) {
      if (t.way === 'here') {
        if (t.kind === 'burst' && now - t.born > BURST) this.release(t, now);
        else if (this.count[t.kind] > most[t.kind]) {
          t.way = 'leaving';
          t.since = now;
          this.count[t.kind]--;
          this.farUsed = true;
          this.keeper.put(t);
        }
      } else if (t.way === 'leaving' && now - t.since >= LEAVING) {
        t.way = 'far';
        if (t.act < (this.acts[0]?.id ?? Infinity)) this.baseUsed = true;
        this.keeper.put(t);
      }
    }
    while (this.acts.length > undo) if (!this.settleOldest(false)) break;
    this.sweep(now);
  }
  /** It has become something else, or its time is over: no movement brings it back. */
  release(t: Thing, now: number): void {
    this.count[t.kind]--;
    t.way = 'gone';
    t.since = now;
    this.keeper.put(t);
  }

  /** Forgets what nobody can bring back. */
  private sweep(now: number): void {
    const oldest = this.acts[0]?.id ?? Infinity;
    let out = 0;
    for (const t of this.things) {
      const over =
        (t.way === 'far' && t.act < oldest) ||
        (t.way === 'gone' && now - t.since > GOING && !t.held);
      if (over) {
        this.kept[t.kind]--;
        this.keeper.drop(t);
      } else this.things[out++] = t;
    }
    this.things.length = out;
  }
  private matters(act: Act): boolean {
    if (act.taken.length || act.rubs.length || act.before.length) return true;
    return this.things.some((t) => t.act === act.id && t.way !== 'gone' && t.kind !== 'burst');
  }

  /** The oldest movement can't be taken back any more. */
  private settleOldest(force: boolean): boolean {
    const act = this.acts[0];
    if (!act) return false;
    // It is just on its way into the far picture: a moment later.
    if (!force && this.things.some((t) => t.act === act.id && t.way === 'leaving')) return false;
    this.keeper.settle(act);
    if (act.kind === 'clear') this.baseUsed = false;
    else if (this.things.some((t) => t.act === act.id && t.way === 'far')) this.baseUsed = true;
    this.acts.shift();
    for (const t of act.taken) t.held = false;
    act.taken.length = 0;
    return true;
  }
  /** The lists are full: the past gives way. */
  private makeRoom(): boolean {
    const before = this.things.length;
    if (this.acts.length > 1 && this.settleOldest(true)) {
      this.sweep(Infinity);
      return true;
    }
    // One endless movement: what is in the far picture already stays there for good.
    const act = this.acts[0];
    if (act) this.keeper.settle(act);
    this.baseUsed = this.farUsed;
    let out = 0;
    for (const t of this.things) {
      if (t.way === 'far') {
        this.kept[t.kind]--;
        this.keeper.drop(t);
      } else this.things[out++] = t;
    }
    this.things.length = out;
    return out < before;
  }

  dispose(): void {
    for (const t of this.things) this.keeper.drop(t);
    this.things.length = this.acts.length = 0;
  }
}

/** Where on its way something is, in turns of u and v. */
export function anomaly(o: Orbit, t: number): number {
  const mean = o.phase + o.speed * t;
  if (!o.ecc) return mean;
  // Kepler's rule, close enough after a few steps.
  let e = mean + o.ecc * Math.sin(mean);
  for (let i = 0; i < 4; i++) e -= (e - o.ecc * Math.sin(e) - mean) / (1 - o.ecc * Math.cos(e));
  return e;
}
export function onOrbit(o: Orbit, t: number): [number, number, number] {
  const a = anomaly(o, t);
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [
    o.centre[0] + o.u[0] * c + o.v[0] * s,
    o.centre[1] + o.u[1] * c + o.v[1] * s,
    o.centre[2] + o.u[2] * c + o.v[2] * s,
  ];
}
