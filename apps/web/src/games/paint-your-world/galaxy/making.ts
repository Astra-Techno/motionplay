/** Turns wishes into things: colours, sizes, paths. Seeded, so the same hand makes the same sky. Pure. */
import type { BodySide } from '@mp/game-kit';
import { colourAt, resolvePalette } from '../core/palettes';
import type { PaletteId, RGB } from '../core/types';
import { darker, lighter, mixed, turned } from '../brushes/tints';
import { along, cross, dot, long, minus, times, unit, type OrbitCamera, type V3 } from './camera';
import type { Spot, Wishes } from './rules';
import { onOrbit, type NewThing, type Orbit, type Planet, type Thing } from './universe';
import type { Universe } from './universe';

export type Random = () => number;
export function seeded(seed: number): Random {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Colours of real suns, from cool to hot. */
const suns: readonly RGB[] = [
  [1, 0.5, 0.28],
  [1, 0.72, 0.42],
  [1, 0.9, 0.7],
  [0.86, 0.92, 1],
  [0.6, 0.76, 1],
];
const natural: Readonly<Record<1 | 2 | 3 | 4, readonly [RGB, RGB, RGB]>> = {
  1: [
    [0.015, 0.09, 0.26],
    [0.16, 0.3, 0.12],
    [0.55, 0.42, 0.24],
  ],
  2: [
    [0.2, 0.17, 0.16],
    [0.5, 0.43, 0.38],
    [0.78, 0.7, 0.62],
  ],
  3: [
    [0.05, 0.025, 0.03],
    [0.2, 0.09, 0.07],
    [1, 0.36, 0.06],
  ],
  4: [
    [0.08, 0.3, 0.55],
    [0.25, 0.66, 0.82],
    [0.75, 0.94, 1],
  ],
};
const giants: readonly (readonly [RGB, RGB, RGB])[] = [
  [
    [0.42, 0.2, 0.1],
    [0.85, 0.6, 0.36],
    [1, 0.88, 0.68],
  ],
  [
    [0.3, 0.13, 0.32],
    [0.72, 0.36, 0.5],
    [1, 0.78, 0.66],
  ],
  [
    [0.1, 0.2, 0.42],
    [0.36, 0.55, 0.78],
    [0.92, 0.88, 0.8],
  ],
];

export interface Making {
  readonly universe: Universe;
  readonly camera: OrbitCamera;
  readonly palette: () => PaletteId;
  readonly width: () => number;
  readonly now: () => number;
  /** 0..3: how generous one movement is. */
  readonly detail: () => number;
}

/** Answers the wishes of the hands. */
export class Maker implements Wishes {
  private readonly random: Random;
  /** Where each hand is on the palette, and in which colours. */
  private readonly hue: Record<BodySide, number> = { left: 0.5, right: 0 };
  private stroke = 0;
  private pieces = 0;
  private lastLook = -1;

  constructor(
    private readonly m: Making,
    seed: number,
  ) {
    this.random = seeded(seed);
    this.stroke = Math.floor(this.random() * 97);
  }

  private range(a: number, b: number): number {
    return a + (b - a) * this.random();
  }
  private pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.random() * list.length)]!;
  }
  /** `depth` from the eye's view, + nearer. */
  private at(x: number, y: number, depth: number): V3 {
    return this.m.camera.place(x, y, depth);
  }
  private colour(at: number): RGB {
    return colourAt(resolvePalette({ palette: this.m.palette(), seed: this.stroke }), at);
  }
  /** Colour with more depth in it: space is never pastel. */
  private rich(c: RGB): RGB {
    const top = Math.max(c[0], c[1], c[2], 0.001);
    return [(c[0] / top) ** 1.7 * top, (c[1] / top) ** 1.7 * top, (c[2] / top) ** 1.7 * top];
  }
  private add(thing: NewThing): Thing {
    return this.m.universe.add(thing, this.m.now());
  }

  /** Where a thing is now, on its way as well. */
  placeOf(t: Thing, now = this.m.now()): V3 {
    if ((t.kind === 'planet' || t.kind === 'comet') && t.orbit)
      return onOrbit(t.orbit, now - t.born);
    return t.at;
  }
  private nearest<K extends Thing['kind']>(
    kind: K,
    x: number,
    y: number,
    reach: number,
  ): (Thing & { kind: K }) | null {
    let best: (Thing & { kind: K }) | null = null;
    let least = reach;
    for (const t of this.m.universe.things) {
      if (t.kind !== kind || t.way !== 'here') continue;
      const p = this.m.camera.project(this.placeOf(t));
      const d = Math.hypot(p.x - x, p.y - y);
      if (d > least) continue;
      least = d;
      best = t as Thing & { kind: K };
    }
    return best;
  }
  private spot(t: Thing | null): Spot | null {
    if (!t) return null;
    const p = this.m.camera.project(this.placeOf(t));
    return { id: t.id, x: p.x, y: p.y };
  }
  starNear(x: number, y: number, reach: number): Spot | null {
    return this.spot(this.nearest('star', x, y, reach));
  }
  planetNear(x: number, y: number, reach: number): Spot | null {
    return this.spot(this.nearest('planet', x, y, reach));
  }

  // ---- What moves along with the hand

  private newStroke(): void {
    this.m.universe.begin();
    this.stroke++;
    this.pieces = 0;
  }
  nebula(side: BodySide, x: number, y: number, dx: number, dy: number, fresh: boolean): void {
    // A sweep without an end is several movements, so that each can be taken back.
    if (fresh || this.pieces++ > 34) this.newStroke();
    const pace = Math.hypot(dx, dy);
    const w = Math.sqrt(this.m.width());
    this.hue[side] += 0.028;
    const hue = this.hue[side];
    const angle = pace > 0.5 ? Math.atan2(dy, dx) : this.random() * 3;
    const a = this.rich(this.colour(hue));
    const b = this.rich(this.colour(hue + 0.16));
    const core = lighter(mixed(this.colour(hue + 0.3), [1, 0.62, 0.42], 0.45), 0.25);
    // Two sheets with room between them: that is the depth one sees when the eye moves.
    const off = (): number => (this.random() - 0.5) * 0.9 * w;
    const quick = Math.min(1, pace / 16);
    const back = this.random() < 0.55;
    this.add({
      kind: 'puff',
      at: this.at(x + off(), y + off(), back ? this.range(-3.4, -1.6) : this.range(-0.8, 1.5)),
      size: (back ? this.range(1.9, 2.7) : this.range(1.25, 1.95)) * w,
      seed: this.random(),
      angle: angle + this.range(-0.35, 0.35),
      stretch: 1.12 + quick * 0.55,
      light: back ? 0.62 : 0.95,
      colours: back ? [darker(b, 0.3), a, mixed(core, a, 0.4)] : [a, b, core],
    });
    this.scatter(x, y, 2 + this.m.detail(), 1.15 * w, 0.05);
  }
  dust(_side: BodySide, x: number, y: number, fresh: boolean): void {
    if (fresh || this.pieces++ > 60) this.newStroke();
    this.scatter(x, y, 2 + Math.ceil(this.m.detail() / 2), 0.34 * this.m.width(), 0.075);
  }
  /** Small stars around a place, most of them tiny. */
  private scatter(x: number, y: number, n: number, spread: number, most: number): void {
    for (let i = 0; i < n; i++) {
      const [r, turn] = [
        spread * Math.sqrt(-2 * Math.log(1 - this.random() * 0.96)),
        this.random() * 6.283,
      ];
      const at = this.at(
        x + r * Math.cos(turn) * 0.7,
        y + r * Math.sin(turn) * 0.7,
        this.range(-3, 2.2),
      );
      this.add({
        kind: 'dust',
        at,
        from: at,
        size: 0.012 + (most - 0.012) * Math.pow(this.random(), 4),
        seed: this.random(),
        colour: mixed(this.pick(suns), this.colour(this.random()), 0.25),
      });
    }
  }

  star(x: number, y: number): number {
    this.m.universe.begin();
    const warm = this.random();
    const sun = suns[Math.min(4, Math.floor(Math.pow(warm, 0.8) * 5))]!;
    const star = this.add({
      kind: 'star',
      at: this.at(x, y, this.range(-1.6, 1.4)),
      size: 0.075 * Math.sqrt(this.m.width()),
      seed: this.random(),
      colour: mixed(sun, this.colour(this.random()), 0.12),
    });
    return star.id;
  }
  grow(id: number, share: number): void {
    const star = this.m.universe.find(id);
    if (star?.kind !== 'star' || star.way !== 'here') return;
    const size = (0.075 + 0.085 * share * (2 - share)) * Math.sqrt(this.m.width());
    if (size > star.size + 0.001) this.m.universe.resize(star, size);
  }

  link(from: number, to: number): void {
    const { universe } = this.m;
    const [a, b] = [universe.find(from), universe.find(to)];
    if (a?.kind !== 'star' || b?.kind !== 'star') return;
    for (const t of universe.things)
      if (
        t.kind === 'link' &&
        t.way === 'here' &&
        ((t.from === from && t.to === to) || (t.from === to && t.to === from))
      )
        return;
    // A constellation comes back star by star: each line belongs to the star it leads to.
    const last = universe.lastAct;
    if (!last || last.id !== b.act) universe.begin();
    this.add({
      kind: 'link',
      from,
      to,
      at: a.at,
      end: b.at,
      size: 1,
      seed: this.random(),
      colour: lighter(mixed(this.colour(0.62), [0.55, 0.78, 1], 0.6), 0.25),
    });
  }

  // ---- Worlds

  planet(x: number, y: number, radius: number): void {
    const { universe, camera } = this.m;
    const size = Math.max(0.36, Math.min(1.75, radius * 0.74));
    const first = universe.alive('planet') === 0;
    let look: Planet['look'] = 0;
    if (!first || size < 0.6) {
      do look = Math.floor(this.random() * 5) as Planet['look'];
      while (look === this.lastLook);
      if (size > 1.25 && look > 1) look = this.random() < 0.5 ? 0 : 4;
    }
    this.lastLook = look;
    const own = this.colour(this.random());
    let colours: readonly [RGB, RGB, RGB];
    if (look === 0) {
      const g = this.pick(giants);
      colours = [mixed(g[0], darker(this.rich(own), 0.6), 0.3), mixed(g[1], own, 0.22), g[2]];
    } else {
      const n = natural[look];
      const turn = (this.random() - 0.5) * (look === 4 ? 0.22 : 0.06);
      colours = [turned(n[0], turn), turned(n[1], turn), turned(n[2], turn)];
    }
    const depth = this.range(-1.2, 1.8);
    const at = this.at(x, y, depth);
    const star = this.nearest('star', x, y, 5.4);
    let orbit: Orbit | null = null;
    if (star && long(minus(at, star.at)) > size + 0.9) {
      // Its way goes through this place, tilted so that one sees it from above.
      const u = minus(at, star.at);
      const up = camera.fromEye([0.12, 0.8, 0.6]);
      const v = times(unit(cross(up, u)), long(u));
      const period = 70 + 9 * Math.pow(long(u), 1.5);
      orbit = { centre: star.at, u, v, phase: 0, speed: (2 * Math.PI) / period, ecc: 0 };
    }
    universe.begin();
    this.add({
      kind: 'planet',
      at,
      size,
      seed: this.random(),
      look,
      tilt: this.range(-0.5, 0.5),
      spin: this.range(0.05, 0.1) * (this.random() < 0.8 ? 1 : -1),
      colours,
      ring: (look === 0 || look === 4) && (first || this.random() < 0.45),
      moons: size > 0.7 && this.random() < 0.55 ? 1 : 0,
      orbit,
    });
  }
  adorn(id: number): void {
    const planet = this.m.universe.find(id);
    if (planet?.kind === 'planet') this.m.universe.adorn(planet);
  }

  belt(star: number | null, x: number, y: number, radius: number): void {
    const { universe, camera } = this.m;
    const around = star === null ? null : universe.find(star);
    const centre = around ? around.at : this.at(x, y, 0);
    const r = Math.max(0.9, Math.min(3.4, radius));
    const lean = this.range(-0.25, 0.25);
    const u = camera.fromEye([r * Math.cos(lean), r * Math.sin(lean), 0]);
    const v = camera.fromEye([-r * Math.sin(lean) * 0.5, r * 0.5, -r * 0.86]);
    const speed = (2 * Math.PI) / (55 + 12 * r);
    const colour = mixed([0.72, 0.6, 0.5], this.colour(this.random()), 0.14);
    universe.begin();
    const orbit: Orbit = { centre, u, v, phase: 0, speed, ecc: 0 };
    this.add({ kind: 'belt', at: centre, size: r, seed: this.random(), orbit, colour });
    const n = Math.round(r * [16, 34, 62, 84][this.m.detail()]!);
    const normal = unit(cross(u, v));
    for (let i = 0; i < n; i++) {
      const k = 1 + (this.random() + this.random() - 1) * 0.2;
      const lift = (this.random() - 0.5) * 0.16;
      this.add({
        kind: 'rock',
        at: centre,
        size: 0.018 + 0.085 * Math.pow(this.random(), 3.2),
        seed: this.random(),
        colour: this.stone(),
        orbit: {
          centre: along(centre, normal, lift),
          u: times(u, k),
          v: times(v, k),
          phase: this.random() * 6.283,
          speed: speed / Math.pow(k, 1.5),
          ecc: 0,
        },
      });
    }
  }
  private stone(): RGB {
    return mixed([0.5, 0.43, 0.38], [0.86, 0.72, 0.56], this.random());
  }
  rocks(x: number, y: number, _dx: number, _dy: number, fresh: boolean): void {
    if (fresh || this.pieces++ > 40) this.newStroke();
    const n = 2 + this.m.detail();
    for (let i = 0; i < n; i++) {
      const spread = 0.42 * this.m.width();
      const off = (): number => (this.random() + this.random() - 1) * spread * 1.6;
      this.add({
        kind: 'rock',
        at: this.at(x + off(), y + off(), this.range(-1.4, 1.8)),
        size: 0.025 + 0.2 * Math.pow(this.random(), 3),
        seed: this.random(),
        colour: this.stone(),
        orbit: null,
      });
    }
  }

  comet(x: number, y: number, dx: number, dy: number): void {
    const { universe, camera } = this.m;
    const at = this.at(x, y, this.range(-0.5, 1));
    const go = camera.fromEye([dx, dy, -0.25]);
    const star = this.nearest('star', x, y, 6.5);
    let focus: V3;
    if (star && long(minus(star.at, at)) > 1.2) focus = star.at;
    else {
      // No sun to go around: it bends towards the middle of the picture.
      const side = dx * -y - dy * -x > 0 ? 1 : -1;
      focus = this.at(x + dx * 1.6 - dy * 2 * side, y + dy * 1.6 + dx * 2 * side, 0);
    }
    const reach = minus(at, focus);
    const r = long(reach);
    const e1 = unit(reach);
    const across = along(go, e1, -dot(go, e1));
    const e2 = long(across) < 0.05 ? unit(cross([0.1, 1, 0.2], e1)) : unit(across);
    const ecc = 0.74;
    const a = Math.max(2.9, Math.min(5.4, r / 0.85));
    // It comes from outside, on its way to the sun.
    const cosE = Math.max(-0.98, Math.min(0.98, (1 - r / a) / ecc));
    const e = -Math.acos(cosE);
    const b = a * Math.sqrt(1 - ecc * ecc);
    const angle = Math.atan2(b * Math.sin(e), a * (cosE - ecc));
    const p = along(times(e1, Math.cos(angle)), e2, -Math.sin(angle));
    const q = along(times(e1, Math.sin(angle)), e2, Math.cos(angle));
    universe.begin();
    this.add({
      kind: 'comet',
      at,
      size: this.range(0.8, 1.15),
      seed: this.random(),
      colour: mixed([0.45, 0.75, 1], this.colour(this.random()), 0.3),
      orbit: {
        centre: along(focus, p, -a * ecc),
        u: times(p, a),
        v: times(q, b),
        phase: e - ecc * Math.sin(e),
        speed: (2 * Math.PI) / (26 + 4 * a),
        ecc,
      },
    });
  }

  burst(x: number, y: number, size: number): void {
    const { universe } = this.m;
    universe.begin();
    const from = this.at(x, y, 0);
    const colour = this.colour(this.random());
    this.add({ kind: 'burst', at: from, size, seed: this.random(), colour });
    const n = [14, 26, 44, 60][this.m.detail()]!;
    for (let i = 0; i < n; i++) {
      const [turn, up] = [this.random() * 6.283, this.range(-1, 1)];
      const r = size * (0.25 + 0.85 * Math.pow(this.random(), 0.7));
      const flat = Math.sqrt(1 - up * up);
      this.add({
        kind: 'dust',
        at: along(from, [flat * Math.cos(turn), flat * Math.sin(turn), up], r),
        from,
        size: 0.016 + 0.075 * Math.pow(this.random(), 3),
        seed: this.random(),
        colour: mixed(this.pick(suns), colour, 0.35),
      });
    }
    // What stays: a little cloud with a cluster in it.
    for (let i = 0; i < 2; i++)
      this.add({
        kind: 'puff',
        at: along(from, [this.range(-0.5, 0.5), this.range(-0.4, 0.4), 0], size),
        size: size * this.range(0.9, 1.2),
        seed: this.random(),
        angle: this.random() * 3,
        stretch: 1.1,
        light: 0.6,
        colours: [this.rich(colour), this.rich(turned(colour, 0.12)), lighter(colour, 0.5)],
      });
  }

  hole(x: number, y: number, star: number | null): void {
    const { universe } = this.m;
    const old = this.nearest('hole', x, y, 40);
    // Space holds only a few of them: one more feeds the nearest.
    if (old && universe.alive('hole') >= this.mostHoles()) {
      universe.resize(old, Math.min(1.5, old.size * 1.12));
      return;
    }
    const act = universe.begin();
    const sun = star === null ? undefined : universe.find(star);
    if (sun) {
      const by = universe.lastAct!;
      universe.take([sun, ...universe.linksOf([sun])], this.m.now(), by);
    }
    universe.add(
      {
        kind: 'hole',
        at: sun?.at ?? this.at(x, y, -0.4),
        size: Math.max(0.7, Math.min(1.5, Math.sqrt(this.m.width()))),
        seed: this.random(),
        roll: this.range(-0.42, 0.42),
      },
      this.m.now(),
      act,
    );
  }
  private mostHoles(): number {
    return this.m.detail() < 2 ? 1 : 2;
  }

  /** The cloud and dust the circle left behind have become the planet. */
  gather(_side: BodySide, x: number, y: number, radius: number): void {
    const { universe } = this.m;
    const now = this.m.now();
    const act = universe.lastAct;
    if (!act || act.kind !== 'make') return;
    for (const t of universe.things) {
      if (t.act < act.id - 1 || t.way !== 'here' || (t.kind !== 'puff' && t.kind !== 'dust'))
        continue;
      if (now - t.born > 4.6) continue;
      const p = this.m.camera.project(t.at);
      if (Math.hypot(p.x - x, p.y - y) < radius * 1.45 + 0.5) universe.release(t, now);
    }
  }
}
