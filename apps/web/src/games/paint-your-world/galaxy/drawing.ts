/**
 * Draws the universe: the sky and the clouds of gas first, then stars, worlds and holes from far to
 * near. It also keeps the far picture: a plane through the middle of the universe that holds what
 * is too old to move.
 */
import type { Effect } from '@babylonjs/core/Materials/effect';
import type { ModeContext, ModeLayer } from '../modes';
import type { Picture, Program, ProgramText, Shape } from '../render/press';
import { EYE, long, minus, unit, type OrbitCamera, type V3 } from './camera';
import { Lists } from './lists';
import { placeOf, placeProgram, places } from './places';
import * as sh from './shaders';
import {
  GOING,
  LEAVING,
  onOrbit,
  type Act,
  type Belt,
  type Burst,
  type Comet,
  type Hole,
  type Keeper,
  type Orbit,
  type Planet,
  type Rub,
  type Star,
  type Thing,
  type Universe,
} from './universe';

/** What is not in a list: drawn one by one. */
type Solo = Planet | Comet | Hole | Belt | Burst;
const isSolo = (t: Thing): t is Solo =>
  t.kind === 'planet' ||
  t.kind === 'comet' ||
  t.kind === 'hole' ||
  t.kind === 'belt' ||
  t.kind === 'burst';

/** A line that a hand pulls from a star right now. */
export interface Loose {
  readonly from: V3;
  readonly to: V3;
  readonly since: number;
}

/** From where a picture is drawn: the eye, or the front for the far picture. */
interface Sight {
  readonly matrix: Float32Array;
  /** EYE, units to the picture. */
  readonly lens: readonly [number, number, number];
  see(p: V3): V3;
}
interface Item {
  z: number;
  thing: Planet | Comet | Hole | null;
  /** A moon of this world. */
  moon: number;
}

const FLAT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const smooth = (a: number, b: number, x: number): number => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const near = (z: number): number => EYE / Math.max(1, EYE - z);
/** Half the far picture, against half of what is seen: the eye looks past the edges. */
const PLANE = 1.3;
/** The light of a world without a star. */
const KEY: V3 = unit([-0.62, 0.5, 0.42]);
const DAY = [1, 0.9, 0.78] as const;

interface Pair {
  /** With everything, and only with what can't be taken back any more. */
  far: Picture;
  base: Picture;
}

export class Drawing implements Keeper {
  private readonly lists: Lists;
  private readonly quad: Shape;
  private readonly loop: Shape;
  private readonly loose: Shape;
  private readonly solos: Solo[] = [];
  private readonly suns: Star[] = [];
  /** Gone after the next frame: the far picture may still need them. */
  private readonly dropping: Thing[] = [];
  private readonly items: Item[] = [];
  private readonly programs: Record<
    | 'puff'
    | 'star'
    | 'link'
    | 'rock'
    | 'loop'
    | 'planet'
    | 'comet'
    | 'burst'
    | 'path'
    | 'hole'
    | 'plane'
    | 'sky'
    | 'rub',
    Program
  >;
  private readonly behind: ModeLayer;
  private readonly front: ModeLayer;
  private sky: Picture;
  private mist: Picture;
  private clouds: Pair;
  private lights: Pair;
  /** Half the size of the far picture, in units. */
  private plane = { x: 1, y: 1 };
  private paths: Picture | null = null;
  private copy: Picture | null = null;
  private readonly blank: Picture;
  /** The sky in the picture, and how much of it is seen. */
  private skyIs = '';
  private skyShare = 0;
  /** The picture that holds the space around, as it was drawn last. */
  private painted: Picture | null = null;
  private bakeUntil = -1;
  private last = 0;
  private now = 0;
  private frontUsed = false;
  private skips = 0;
  private readonly lamps: number[] = new Array<number>(sh.LAMPS * 4).fill(0);
  private readonly lampCols: number[] = new Array<number>(sh.LAMPS * 3).fill(0);
  private readonly lens: [number, number, number] = [EYE, 1, 1];
  private readonly eyeSight: Sight;
  private readonly flatLens: [number, number, number] = [EYE, 1, 1];
  private readonly flat: Sight;
  universe!: Universe;

  constructor(
    private readonly c: ModeContext,
    private readonly camera: OrbitCamera,
  ) {
    const { press } = c;
    this.behind = c.layer('behind');
    this.front = c.layer('front');
    this.behind.bloom = 0.8;
    this.lists = new Lists(press);
    this.quad = press.stamps(sh.quadLayout, 1);
    this.quad.data.set([-1, -1, 1, -1, 1, 1, -1, 1]);
    this.quad.send(0, 8);
    this.quad.count = 6;
    this.loop = press.ribbon(sh.loopLayout, sh.LOOP);
    for (let i = 0; i < sh.LOOP; i++) {
      const t = i / (sh.LOOP - 1);
      this.loop.data.set([t, -1, t, 1], i * 4);
    }
    this.loop.send(0, sh.LOOP * 4);
    this.loop.count = (sh.LOOP - 1) * 6;
    this.loose = press.stamps(sh.linkLayout, 2);
    const p = (name: string, text: ProgramText): Program => press.program(`pw space ${name}`, text);
    this.programs = {
      puff: p('puff', sh.puffProgram),
      star: p('star', sh.starProgram),
      link: p('link', sh.linkProgram),
      rock: p('rock', sh.rockProgram),
      loop: p('loop', sh.loopProgram),
      planet: p('planet', sh.planetProgram),
      comet: p('comet', sh.cometProgram),
      burst: p('burst', sh.burstProgram),
      path: p('path', sh.pathProgram),
      hole: p('hole', sh.holeProgram),
      plane: p('plane', sh.planeProgram),
      sky: p('sky', sh.skyProgram),
      rub: p('rub', sh.rubProgram),
    };
    for (const place of places) p(place.id, placeProgram(place));
    this.eyeSight = { matrix: camera.matrix, lens: this.lens, see: (v) => camera.toEye(v) };
    this.flat = { matrix: FLAT, lens: this.flatLens, see: (v) => v };
    this.blank = press.picture('pw space blank', 2, 2);
    const { picture } = this.behind;
    this.sky = press.picture('pw space sky', picture.width, picture.height);
    this.mist = press.picture('pw space mist', ...this.mistSize());
    this.grow();
    const [w, h] = this.farSize();
    this.lights = this.pair(w, h);
    this.clouds = this.pair(w / 2, h / 2);
  }

  // ---- What the universe asks for

  put(t: Thing): void {
    if (t.way === 'leaving') this.bakeUntil = Math.max(this.bakeUntil, t.since + LEAVING);
    if (this.lists.put(t)) {
      if (t.kind === 'star' && !this.suns.includes(t)) this.suns.push(t);
    } else if (isSolo(t) && !this.solos.includes(t)) this.solos.push(t);
  }
  drop(t: Thing): void {
    this.dropping.push(t);
  }
  private reallyDrop(): void {
    for (const t of this.dropping) {
      this.lists.drop(t);
      const list: Thing[] = t.kind === 'star' ? this.suns : isSolo(t) ? this.solos : [];
      const at = list.indexOf(t);
      if (at >= 0) list.splice(at, 1);
    }
    this.dropping.length = 0;
  }

  rebuild(acts: readonly Act[]): void {
    const { press } = this.c;
    press.copy(this.clouds.base, this.clouds.far);
    press.copy(this.lights.base, this.lights.far);
    this.lists.send();
    const targets = [this.clouds.far, this.lights.far] as const;
    let from = 0;
    // Movements that only made something go together.
    acts.forEach((act, i) => {
      if (!act.rubs.length && i < acts.length - 1) return;
      this.pour(targets, 2, from, act.id + 1);
      from = act.id + 1;
      for (const r of act.rubs) this.wipe(targets, r);
    });
    this.lists.send();
  }
  rub(rub: Rub): void {
    this.wipe([this.clouds.far, this.lights.far], rub);
  }
  clear(): void {
    this.rub({ x: 0, y: 0, radius: Infinity });
  }
  settle(act: Act): void {
    this.lists.send();
    const base = [this.clouds.base, this.lights.base] as const;
    this.pour(base, 2, act.id, act.id + 1);
    for (const r of act.rubs) this.wipe(base, r);
  }
  private wipe(to: readonly Picture[], rub: Rub): void {
    const { press } = this.c;
    for (const p of to) {
      if (rub.radius === Infinity) press.clear(p);
      else
        press.into(p, () =>
          press.shape(this.programs.rub, this.quad, 'erase', 1, (e) => {
            this.see(e, this.flat);
            e.setFloat3('at', rub.x, rub.y, 0);
            e.setFloat4('box', rub.radius, rub.radius, 0, 0);
          }),
        );
    }
  }

  /** What movements from..to have in the far picture; `kind` as `pick` in shaders.ts. */
  private pour(to: readonly [Picture, Picture], kind: 1 | 2, from: number, until: number): void {
    const { press } = this.c;
    const pick = (e: Effect): void => {
      this.see(e, this.flat);
      e.setFloat4('pick', kind, from, Math.min(until, 1e8), this.last);
      e.setFloat2('slice', -1e4, 1e4);
    };
    press.into(to[0], () => this.puffs(pick));
    press.into(to[1], () => {
      this.dots(this.lists.dust.shape, pick);
      this.lines(pick);
      this.dots(this.lists.suns.shape, pick);
      this.stones(pick);
      for (const t of this.solos) {
        if (t.act < from || t.act >= until || (t.way !== 'leaving' && t.way !== 'far')) continue;
        const before = Math.max(0, Math.min(1, (this.last - t.since) / LEAVING));
        const is = Math.max(0, Math.min(1, (this.now - t.since) / LEAVING));
        // Where it will be when it has arrived; worlds cover, so their share grows over the last.
        const when = t.since + LEAVING;
        const covers = t.kind === 'planet' || t.kind === 'hole';
        const k =
          kind === 2 ? before : covers ? (is - before) / Math.max(0.001, 1 - before) : is - before;
        if (k <= 0.0005) continue;
        if (t.kind === 'planet') {
          this.moons(t, when, this.flat, k, -1);
          this.world(t, when, this.flat, k);
          this.moons(t, when, this.flat, k, 1);
        } else if (t.kind === 'comet') this.comet(t, when, this.flat, k);
        else if (t.kind === 'belt') this.way(t.orbit, 0.34 * t.size, 0, 1, t.colour, this.flat, k);
        else if (t.kind === 'hole') this.hole(t, this.flat, k, 1, this.blank, 'over');
      }
    });
  }

  // ---- Every frame

  frame(
    now: number,
    dt: number,
    loose: readonly Loose[],
    place: string | null,
    share: number,
  ): void {
    const { extent } = this.c;
    this.now = now;
    this.refit();
    this.lens[1] = this.camera.zoom / extent.x;
    this.lens[2] = this.camera.zoom / extent.y;
    this.lists.send();
    if (this.last <= this.bakeUntil) {
      const oldest = this.universe.acts[0]?.id ?? 1e8;
      this.pour([this.clouds.far, this.lights.far], 1, 0, 1e8);
      this.pour([this.clouds.base, this.lights.base], 1, 0, oldest);
    }
    this.reallyDrop();
    this.lists.send();
    this.paintSky(placeOf(place).id, share, dt);
    // Slow devices draw the clouds with one picture and the space around them with the next.
    const turn = this.c.detail() > 0 ? 2 : this.skips++ % 2;
    if (turn !== 1) this.paintMist();
    const { behind, programs } = this;
    if (turn !== 0 || this.painted !== behind.picture) this.paintBehind(now);
    else behind.moved = false;
    this.painted = behind.picture;
    behind.covers = this.skyShare > 0.999 && programs.sky.wrapper.effect.isReady();
    this.paintFront(now, loose);
    this.last = now;
  }

  private mistSize(): [number, number] {
    const { picture } = this.behind;
    const k = [0.34, 0.42, 0.5, 0.6][this.c.detail()]!;
    return [Math.round(picture.width * k), Math.round(picture.height * k)];
  }
  /** True when the plane had to become larger: it never becomes smaller, so nothing is cut off. */
  private grow(): boolean {
    const { extent } = this.c;
    const [x, y] = [
      Math.max(this.plane.x, extent.x * PLANE),
      Math.max(this.plane.y, extent.y * PLANE),
    ];
    if (x === this.plane.x && y === this.plane.y) return false;
    this.plane = { x, y };
    this.flatLens[1] = 1 / x;
    this.flatLens[2] = 1 / y;
    return true;
  }
  private farSize(): [number, number] {
    const { x, y } = this.plane;
    const most = [1.1e6, 1.6e6, 2.4e6, 3.2e6][this.c.detail()]!;
    const { picture } = this.behind;
    const own =
      Math.max(picture.width, picture.height) / Math.max(this.c.extent.x, this.c.extent.y) / 2;
    const k = Math.min(own, Math.sqrt(most / (4 * x * y)));
    return [Math.round(x * k) * 2, Math.round(y * k) * 2];
  }
  private pair(w: number, h: number): Pair {
    const { press } = this.c;
    return { far: press.picture('pw space far', w, h), base: press.picture('pw space base', w, h) };
  }
  private refit(): void {
    const { press } = this.c;
    const { picture } = this.behind;
    if (this.sky.width !== picture.width || this.sky.height !== picture.height) {
      this.sky.dispose();
      this.sky = press.picture('pw space sky', picture.width, picture.height);
      this.skyIs = '';
      this.copy?.dispose();
      this.copy = null;
    }
    const [mw, mh] = this.mistSize();
    if (this.mist.width !== mw || this.mist.height !== mh) {
      this.mist.dispose();
      this.mist = press.picture('pw space mist', mw, mh);
      this.skips = 0;
    }
    const was = this.plane;
    if (!this.grow()) return;
    const [w, h] = this.farSize();
    for (const [old, k] of [
      [this.lights, 1],
      [this.clouds, 0.5],
    ] as const) {
      const fresh = this.pair(w * k, h * k);
      for (const side of ['far', 'base'] as const) {
        press.refit(old[side], fresh[side], was, this.plane);
        old[side].dispose();
        old[side] = fresh[side];
      }
    }
  }

  private paintSky(id: string, share: number, dt: number): void {
    // One sky goes before the next one comes.
    const goal = id === this.skyIs ? share : 0;
    const step = this.skyIs ? dt / 0.7 : 1;
    this.skyShare += Math.max(-step, Math.min(step, goal - this.skyShare));
    if (id === this.skyIs || this.skyShare > 0.001) return;
    const { press, extent } = this.c;
    const program = press.program(`pw space ${id}`, placeProgram(placeOf(id)));
    if (!program.wrapper.effect.isReady() || !this.programs.sky.wrapper.effect.isReady()) return;
    press.into(this.sky, () =>
      press.fill(program, 'copy', (e) => {
        e.setTexture('noiseMap', this.c.noise);
        e.setFloat('aspect', extent.x / extent.y);
      }),
    );
    this.skyIs = id;
  }

  private paintMist(): void {
    const { press } = this.c;
    press.clear(this.mist);
    press.into(this.mist, () => {
      if (this.universe.farUsed) this.far(this.clouds.far);
      this.puffs((e) => this.live(e));
    });
  }
  private far(picture: Picture): void {
    this.c.press.shape(this.programs.plane, this.quad, 'over', 1, (e) => {
      this.see(e, this.eyeSight);
      e.setFloat2('plane', this.plane.x, this.plane.y);
      e.setFloat('strength', 1);
      e.setTexture('from', picture.texture);
    });
  }

  private paintBehind(now: number): void {
    const { press, extent } = this.c;
    const to = this.behind.picture;
    this.light();
    press.clear(to);
    this.sort(now);
    const begin = (): void => {
      press.fill(this.programs.sky, 'copy', (e) => {
        e.setTexture('noiseMap', this.c.noise);
        e.setTexture('sky', this.sky.texture);
        e.setTexture('mist', this.mist.texture);
        e.setFloat('now', now);
        const { yaw, pitch } = this.camera;
        e.setFloat4('look', yaw * 0.085, pitch * 0.2, this.skyShare, this.c.calm() ? 0.25 : 1);
        e.setFloat2('half_', extent.x, extent.y);
        e.setArray4('lamps', this.lamps);
        e.setArray3('lampCol', this.lampCols);
      });
      if (this.universe.farUsed) this.far(this.lights.far);
      this.dots(this.lists.dust.shape, (e) => this.live(e));
      this.lines((e) => this.live(e));
      for (const t of this.solos) {
        const k = this.share(t, now, 1.4);
        if (k <= 0) continue;
        if (t.kind === 'belt') this.way(t.orbit, 0.34 * t.size, 0, 1, t.colour, this.eyeSight, k);
        else if (t.kind === 'planet' && t.orbit) {
          const turn = t.orbit.phase + t.orbit.speed * (now - t.born);
          this.way(t.orbit, 0.05, turn, 0, [0.5, 0.68, 1], this.eyeSight, k * 0.6);
        }
      }
    };
    let at = 0;
    let from = -1e4;
    // From far to near. A hole needs the picture so far: it bends what is behind it.
    for (let first = true; ; first = false) {
      press.into(to, () => {
        if (first) begin();
        while (at < this.items.length) {
          const item = this.items[at]!;
          this.slice(from, item.z);
          from = item.z;
          if (item.thing?.kind === 'hole') return;
          this.draw(item, now);
          at++;
        }
        this.slice(from, 1e4);
      });
      const hole = this.items[at]?.thing;
      if (hole?.kind !== 'hole') break;
      this.copy ??= press.picture('pw space copy', to.width, to.height);
      press.copy(to, this.copy);
      press.into(to, () => {
        const k = this.share(hole, now, 2.4);
        this.hole(hole, this.eyeSight, k, smooth(0, 3.2, now - hole.born) * k, this.copy!, 'copy');
      });
      at++;
    }
    if (this.copy && !this.solos.some((t) => t.kind === 'hole')) {
      this.copy.dispose();
      this.copy = null;
    }
  }
  private slice(from: number, to: number): void {
    const set = (e: Effect): void => {
      this.live(e);
      e.setFloat2('slice', from, to);
    };
    this.dots(this.lists.suns.shape, set);
    this.stones(set);
  }
  /** 0..1: there, on its way into the far picture or taken away. */
  private share(t: Thing, now: number, grow: number): number {
    if (t.way === 'far') return 0;
    const came = smooth(0, grow, now - t.born);
    if (t.way === 'here') return came;
    return came * (1 - Math.min(1, (now - t.since) / (t.way === 'gone' ? GOING : LEAVING)));
  }

  private sort(now: number): void {
    let n = 0;
    const add = (z: number, thing: Item['thing'], moon: number): void => {
      const item = (this.items[n++] ??= { z: 0, thing: null, moon: 0 });
      item.z = z;
      item.thing = thing;
      item.moon = moon;
    };
    for (const t of this.solos) {
      if (t.kind === 'belt' || t.kind === 'burst' || this.share(t, now, 0.1) <= 0) continue;
      const at = t.kind !== 'hole' && t.orbit ? onOrbit(t.orbit, now - t.born) : t.at;
      add(this.camera.toEye(at)[2], t, 0);
    }
    this.items.length = n;
    this.items.sort((a, b) => a.z - b.z);
  }
  private draw(item: Item, now: number): void {
    const t = item.thing!;
    const k = this.share(t, now, 0.9);
    if (t.kind === 'comet') this.comet(t, now, this.eyeSight, k);
    else if (t.kind === 'planet') {
      this.moons(t, now, this.eyeSight, k, -1);
      this.world(t, now, this.eyeSight, k);
      this.moons(t, now, this.eyeSight, k, 1);
    }
  }

  private paintFront(now: number, loose: readonly Loose[]): void {
    const { press } = this.c;
    const bursts = this.solos.some((t) => t.kind === 'burst');
    const used = bursts || loose.length > 0;
    this.front.bloom = used ? 0.8 : 0;
    this.front.blank = !used;
    if (!used && !this.frontUsed) return;
    this.frontUsed = used;
    press.clear(this.front.picture);
    if (!used) return;
    const stride = this.loose.data.length / 8;
    loose.forEach((l, i) => {
      const born = l.since;
      const values = [...l.from, ...l.to, born, 1e9, LEAVING, 1, 0.62, 0.82, 1, -1 - i * 0.3];
      for (let v = 0; v < 4; v++) {
        const corner = [-1, -1, 1, -1, 1, 1, -1, 1].slice(v * 2, v * 2 + 2);
        this.loose.data.set([...corner, ...values], (i * 4 + v) * stride);
      }
    });
    this.loose.send(0, loose.length * 4 * stride);
    this.loose.count = loose.length * 6;
    press.into(this.front.picture, () => {
      press.shape(this.programs.link, this.loose, 'over', 1, (e) => this.live(e));
      for (const t of this.solos) if (t.kind === 'burst') this.burst(t, now);
    });
  }

  // ---- Pieces

  private see(e: Effect, sight: Sight): void {
    e.setMatrices('cam', sight.matrix);
    e.setFloat4('lens', sight.lens[0], sight.lens[1], sight.lens[2], 0);
    e.setFloat('now', this.now);
  }
  private live(e: Effect): void {
    this.see(e, this.eyeSight);
    e.setFloat4('pick', 0, 0, 0, 0);
  }
  private puffs(set: (e: Effect) => void): void {
    this.c.press.shape(this.programs.puff, this.lists.puffs.shape, 'over', 1, (e) => {
      set(e);
      e.setTexture('noiseMap', this.c.noise);
    });
  }
  private dots(shape: Shape, set: (e: Effect) => void): void {
    this.c.press.shape(this.programs.star, shape, 'over', 1, (e) => {
      e.setFloat2('slice', -1e4, 1e4);
      set(e);
      e.setFloat('glint', this.c.tools.effects ? 1 : 0.5);
      e.setTexture('noiseMap', this.c.noise);
    });
  }
  private lines(set: (e: Effect) => void): void {
    this.c.press.shape(this.programs.link, this.lists.links.shape, 'over', 1, set);
  }
  private stones(set: (e: Effect) => void): void {
    this.c.press.shape(this.programs.rock, this.lists.rocks.shape, 'over', 1, (e) => {
      set(e);
      const sun = this.suns.find((s) => s.way === 'here');
      if (sun) e.setFloat3('sun', sun.at[0], sun.at[1], sun.at[2]);
      else e.setFloat3('sun', KEY[0] * 30, KEY[1] * 30, KEY[2] * 30);
      e.setTexture('noiseMap', this.c.noise);
    });
  }
  private way(
    o: Orbit,
    half: number,
    turn: number,
    kind: 0 | 1,
    colour: readonly [number, number, number],
    sight: Sight,
    strength: number,
  ): void {
    this.c.press.shape(this.programs.loop, this.loop, 'over', 1, (e) => {
      this.see(e, sight);
      e.setFloat3('centre', ...o.centre);
      e.setFloat3('axisU', ...o.u);
      e.setFloat3('axisV', ...o.v);
      e.setFloat4('form', half, kind ? o.speed / 6.283 : turn, kind, strength);
      e.setFloat3('colour', ...colour);
      e.setTexture('noiseMap', this.c.noise);
    });
  }

  /** The nearest star gives a world its day. */
  private sunOf(at: V3): { towards: V3; colour: readonly [number, number, number] } {
    let best: Star | null = null;
    let least = 11;
    for (const s of this.suns) {
      if (s.way !== 'here') continue;
      const d = long(minus(s.at, at));
      // A large star counts for more than a small one next to it.
      const far = d / (0.4 + s.size * 5);
      if (far < least) {
        least = far;
        best = s;
      }
    }
    if (!best) return { towards: KEY, colour: DAY };
    return { towards: minus(best.at, at), colour: best.colour };
  }
  private world(t: Planet, now: number, sight: Sight, share: number): void {
    const at = t.orbit ? onOrbit(t.orbit, now - t.born) : t.at;
    const grown = 0.5 + 0.5 * smooth(0, 1.6, now - t.born);
    const north: V3 = [-Math.sin(t.tilt) * 0.93, Math.cos(t.tilt) * 0.93, 0.37];
    this.globe(t, at, t.size * grown, t.look, t.seed, t.spin, north, t.ring, sight, share);
  }
  /** Small worlds around a world; `side` -1 those behind it, 1 those in front. */
  private moons(t: Planet, now: number, sight: Sight, share: number, side: -1 | 1): void {
    const at = t.orbit ? onOrbit(t.orbit, now - t.born) : t.at;
    for (let i = 0; i < t.moons; i++) {
      const r = t.size * ((t.ring ? 2.75 : 1.75) + i * 0.62);
      const a = t.seed * 9 + i * 2.2 + (now * 0.5) / Math.pow(r, 1.2);
      const p: V3 = [
        at[0] + r * Math.cos(a),
        at[1] + r * Math.sin(a) * 0.3 + r * Math.cos(a) * Math.sin(t.tilt),
        at[2] + r * Math.sin(a) * 0.9,
      ];
      if ((sight.see(p)[2] < sight.see(at)[2] ? -1 : 1) !== side) continue;
      const seed = (t.seed * 3.7 + i * 0.31) % 1;
      const size = t.size * (0.13 + 0.09 * seed);
      this.globe(t, p, size, 2, seed, 0.1, [0.1, 0.97, 0.2], false, sight, share);
    }
  }
  private globe(
    t: Planet,
    at: V3,
    radius: number,
    look: number,
    seed: number,
    spin: number,
    north: V3,
    ring: boolean,
    sight: Sight,
    share: number,
  ): void {
    if (share <= 0) return;
    const e0 = sight.see(at);
    const k = near(e0[2]);
    const r = radius * k;
    const { towards, colour } = this.sunOf(at);
    const l = towards === KEY ? KEY : unit(sight.see(towards));
    // Never quite from behind: a world always shows some of its day.
    const sun = unit([l[0], l[1], Math.max(-0.25, l[2] * 0.8) + 0.24]);
    const up = sight.see(north);
    const moon = look === 2 && radius < t.size * 0.5;
    const [a, b, c] = moon ? MOON : t.colours;
    const half = r * (ring ? 2.4 : 1.65);
    this.c.press.shape(this.programs.planet, this.quad, 'over', 1, (e) => {
      this.see(e, sight);
      e.setFloat3('at', e0[0] * k, e0[1] * k, 0);
      e.setFloat4('box', half, half, 0, 0);
      e.setFloat4('form', r, look, seed, spin);
      e.setFloat4('pose', Math.atan2(-up[0], up[1]), Math.asin(up[2]), ring ? 1 : 0, share);
      e.setFloat4('sun', sun[0], sun[1], sun[2], Math.max(0, Math.min(0.3, -e0[2] * 0.045)));
      e.setFloat3(
        'sunCol',
        0.62 + colour[0] * 0.62,
        0.6 + colour[1] * 0.6,
        0.58 + colour[2] * 0.58,
      );
      e.setFloat3('cA', ...a);
      e.setFloat3('cB', ...b);
      e.setFloat3('cC', ...c);
      e.setTexture('noiseMap', this.c.noise);
      e.setTexture('mist', this.mist.texture);
    });
  }

  private comet(t: Comet, now: number, sight: Sight, share: number): void {
    const o = t.orbit;
    const age = now - t.born;
    const at = onOrbit(o, age);
    const next = onOrbit(o, age + 0.2);
    const sun: V3 = [
      o.centre[0] + o.u[0] * o.ecc,
      o.centre[1] + o.u[1] * o.ecc,
      o.centre[2] + o.u[2] * o.ecc,
    ];
    const seen = sight.see(at);
    const k = near(seen[2]);
    const away = sight.see(minus(at, sun));
    const flat = Math.max(0.01, Math.hypot(away[0], away[1]));
    const [dx, dy] = [away[0] / flat, away[1] / flat];
    const far = long(minus(at, sun));
    // The nearer the sun, the longer the tail.
    const length =
      t.size *
      (1.5 + 5.2 / (0.9 + far)) *
      (0.45 + 0.55 * (flat / Math.max(0.01, far))) *
      smooth(-0.3, 1.6, age);
    const go = sight.see(minus(next, at));
    const bend = Math.max(-0.7, Math.min(0.7, -(dx * go[1] - dy * go[0]) * 4.5));
    const half = (length + 0.9) / 2;
    this.c.press.shape(this.programs.comet, this.quad, 'over', 1, (e) => {
      this.see(e, sight);
      const [x, y] = [seen[0] * k + dx * (half - 0.7), seen[1] * k + dy * (half - 0.7)];
      e.setFloat3('at', x, y, 0);
      e.setFloat4('box', half, 1.25, Math.atan2(dy, dx), 0);
      e.setFloat4('form', length, bend, t.seed, share);
      e.setFloat3('colour', ...t.colour);
      e.setFloat('head', half - 0.7);
      e.setTexture('noiseMap', this.c.noise);
    });
  }
  private burst(t: Burst, now: number): void {
    const seen = this.camera.toEye(t.at);
    const k = near(seen[2]);
    const size = t.size * k * 1.25;
    this.c.press.shape(this.programs.burst, this.quad, 'over', 1, (e) => {
      this.see(e, this.eyeSight);
      e.setFloat3('at', seen[0] * k, seen[1] * k, 0);
      e.setFloat4('box', size * 2, size * 2, 0, 0);
      const share = t.way === 'gone' ? Math.max(0, 1 - (now - t.since) / GOING) : 1;
      e.setFloat4('form', size, now - t.born, t.seed, share);
      e.setFloat3('colour', ...t.colour);
      e.setTexture('noiseMap', this.c.noise);
    });
  }
  private hole(
    t: Hole,
    sight: Sight,
    share: number,
    bend: number,
    behind: Picture,
    blend: 'over' | 'copy',
  ): void {
    const { press } = this.c;
    if (!this.paths) {
      if (!this.programs.path.wrapper.effect.isReady()) return;
      const w = [320, 448, 512, 640][this.c.detail()]!;
      this.paths = press.picture(
        'pw space paths',
        w,
        Math.round((w * sh.HOLE.y) / sh.HOLE.x / 2) * 2,
      );
      press.into(this.paths, () =>
        press.fill(this.programs.path, 'copy', (e) => e.setFloat('deep', press.deep ? 1 : 0)),
      );
    }
    const seen = sight.see(t.at);
    const k = near(seen[2]);
    // `size` is the dark disk; the maps count in the hole's own radius.
    const radius = (t.size * k * 0.82) / 2.6;
    press.shape(this.programs.hole, this.quad, blend, 1, (e) => {
      this.see(e, sight);
      e.setFloat3('at', seen[0] * k, seen[1] * k, 0);
      e.setFloat4('box', sh.HOLE.x * radius, sh.HOLE.y * radius, t.roll, 0);
      e.setFloat4('form', radius, press.deep ? 1 : 0, share, t.seed);
      e.setFloat4(
        'where_',
        seen[0] * k * sight.lens[1],
        seen[1] * k * sight.lens[2],
        sight.lens[1],
        sight.lens[2],
      );
      e.setFloat('turn', t.roll);
      e.setFloat('bend', bend);
      e.setTexture('noiseMap', this.c.noise);
      e.setTexture('paths', this.paths!.texture);
      e.setTexture('behind', behind.texture);
    });
  }

  /** The largest stars light the clouds around them. */
  private light(): void {
    this.lamps.fill(0);
    const taken: Star[] = [];
    for (let i = 0; i < sh.LAMPS; i++) {
      let best: Star | null = null;
      for (const s of this.suns)
        if (s.way === 'here' && !taken.includes(s) && (!best || s.size > best.size)) best = s;
      if (!best) return;
      taken.push(best);
      const p = this.camera.project(best.at);
      const lit = smooth(0.6, 2.6, this.now - best.born);
      this.lamps.splice(i * 4, 4, p.x, p.y, best.size * 3.4 * lit, 0);
      this.lampCols.splice(i * 3, 3, ...best.colour);
    }
  }

  dispose(): void {
    this.lists.dispose();
    this.quad.dispose();
    this.loop.dispose();
    this.loose.dispose();
    const { clouds, lights } = this;
    for (const p of [
      this.sky,
      this.mist,
      this.blank,
      clouds.far,
      clouds.base,
      lights.far,
      lights.base,
    ])
      p.dispose();
    this.paths?.dispose();
    this.copy?.dispose();
  }
}
const MOON = [
  [0.2, 0.18, 0.18],
  [0.5, 0.46, 0.43],
  [0.85, 0.8, 0.74],
] as const;
