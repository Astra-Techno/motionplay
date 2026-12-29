/** Living Art at work: hands plant, call, stir the water and make wind. */
import type { BodySide } from '@mp/game-kit';
import type { SparkLook } from '../brushes/types';
import { lighter } from '../brushes/tints';
import { colourAt, resolvePalette } from '../core/palettes';
import type { RGB } from '../core/types';
import type { Hand, ModeContext, ModeRun } from '../modes';
import type { ProgramText } from '../render/press';
import { Rings, butterfly, firefly, fish, jelly, koi, shine } from './animals';
import { Backdrop } from './backdrop';
import { Bed, type Batch, type Scratch } from './bed';
import { Flock, type Being, type Kind, type Lure, type Perch, type Realm } from './life';
import { Pen, Sheaf } from './pen';
import { landOf, placeOf, unitOf } from './places';
import { Memory, headOf, smoothWay, spotOf, type Plant, type Scenery } from './plants';
import { Room } from './room';
import { Wind } from './wind';

export type ElementId = 'flowers' | 'trees' | 'water' | 'butterflies' | 'fireflies';

/** By detail, low to ultra. */
const limits = [
  { rich: 0.5, flowers: 120, trees: 12, flyers: 8, glow: 18, koi: 5, streams: 3, fine: 0 },
  { rich: 0.72, flowers: 180, trees: 16, flyers: 14, glow: 34, koi: 7, streams: 4, fine: 1 },
  { rich: 1, flowers: 260, trees: 22, flyers: 20, glow: 54, koi: 9, streams: 5, fine: 1 },
  { rich: 1, flowers: 320, trees: 26, flyers: 26, glow: 72, koi: 10, streams: 6, fine: 1 },
] as const;
const FADE_OUT = 0.45;
const FADE_IN = 0.9;
/** Plants and animals of one undo step. */
const GROUP = 5;

const petals: SparkLook = {
  rate: 0,
  cells: [15],
  size: [0.07, 0.13],
  life: [2.6, 4.4],
  speed: 0.7,
  gravity: 0.32,
  swirl: 0.9,
  moves: 'paper',
  carry: 0.22,
  light: 0,
  gain: 1,
  tint: (colour) => [colour, lighter(colour, 0.35), lighter(colour, 0.6)],
};
const leaves: SparkLook = { ...petals, cells: [16, 17], size: [0.08, 0.15] };
const mapleLeaves: SparkLook = { ...petals, cells: [39], size: [0.08, 0.16] };
const bubbles: SparkLook = {
  ...petals,
  cells: [30],
  size: [0.05, 0.12],
  gravity: -0.35,
  moves: undefined,
  light: 0.5,
} as SparkLook;
const drops: SparkLook = { ...petals, cells: [28], size: [0.03, 0.06], life: [0.5, 1], gravity: 3 };

const veilProgram: ProgramText = {
  fragment: `precision highp float; varying vec2 vUV; uniform float share;
void main(){ gl_FragColor = vec4(0., 0., 0., share); }`,
  uniforms: ['share'],
};

interface Palm {
  painting: boolean;
  /** Seconds since it was last seen. */
  away: number;
  x: number;
  y: number;
  lx: number;
  ly: number;
  path: number;
  wait: number;
  made: number;
  group: number;
  high: boolean;
  way: [number, number][];
  tree: { plant: Plant; batch: Batch; goal: number } | null;
  stream: { plant: Plant; batch: Batch } | null;
  strength: number;
}
const palm = (): Palm => ({
  ...{ painting: false, away: 9, x: 0, y: 0, lx: 0, ly: 0, path: 0, wait: 0, made: 0, group: 0 },
  ...{ high: false, way: [], tree: null, stream: null, strength: 0 },
});
const sides = ['left', 'right'] as const;

export function growLiving(context: ModeContext): ModeRun {
  const { press, sparks, tools, extent, random } = context;
  const behind = context.layer('behind');
  const front = context.layer('front');
  behind.bloom = 0.75;
  const limit = () => limits[context.detail()];
  const pen = new Pen(press, context.atlas, context.noise);
  const veil = press.program('pw living veil', veilProgram);
  /** Large enough for a whole meadow of a place, and used for one thing after the other. */
  const builder = new Sheaf(press, 6400);
  const beings = new Sheaf(press, 420);
  const backdrop = new Backdrop(pen, builder);
  const scratch: Scratch = { picture: null, owner: null };
  const wind = new Wind();
  pen.gusts = wind.data;
  const rings = new Rings();
  const lures: Lure[] = [
    { x: 0, y: 0, pull: 0 },
    { x: 0, y: 0, pull: 0 },
  ];
  const palms: Record<BodySide, Palm> = { left: palm(), right: palm() };

  const makeScenery = (): Scenery => {
    const place = placeOf(tools.place);
    const size = { x: extent.x, y: extent.y };
    return {
      ...{ place, size, land: landOf(place, size), unit: unitOf(size), rich: limit().rich },
    };
  };
  let scenery = makeScenery();
  /** Another look was chosen in the background panel: only what lives is drawn. */
  const bare = (): boolean => tools.background !== 'nature';
  let isBare = bare();

  const trees = new Bed(pen, scratch, builder, {
    ...{ batches: 4, quads: 1700, largest: 1650 },
    most: () => limit().trees,
    scenery: () => scenery,
    mirror: () =>
      scenery.place.koi && !isBare ? [1, scenery.land.water!.top, 0.8, 0.26] : undefined,
    fog: () => [...scenery.place.fog, isBare ? 0 : 0.1],
    foot: () => (isBare ? 0 : 0.7),
  });
  const flowers = new Bed(pen, scratch, builder, {
    ...{ batches: 14, quads: 560, largest: 280 },
    most: () => limit().flowers,
    scenery: () => scenery,
    mirror: () => undefined,
    fog: () => [...scenery.place.fog, isBare ? 0 : 0.09],
    foot: () => (isBare || scenery.place.flowerKind === 'lily' ? 0 : 1),
  });
  const memory = new Memory();
  /** When the eraser last took something. */
  let erasedAt = -9;
  let group = 0;
  let made = 0;
  const flyers = new Flock(30, random);
  const glow = new Flock(80, random);
  const pondLife = new Flock(12, random);
  const flocks = [flyers, glow, pondLife] as const;
  const flockOf = (kind: Kind): Flock =>
    kind === 'firefly' ? glow : kind === 'koi' ? pondLife : flyers;

  // ---- Where there is room
  const groundRoom = new Room();
  const treeRoom = new Room(0.8);
  let roomFor = -1;
  let perches: Perch[] = [];
  function measure(): void {
    const seen = flowers.changes * 4096 + trees.changes;
    if (seen === roomFor) return;
    roomFor = seen;
    groundRoom.clear();
    treeRoom.clear();
    for (const p of flowers.plants) groundRoom.add(spotOf(scenery, p));
    for (const p of trees.plants) treeRoom.add(treeSpot(p));
    perches = flowers.plants
      .filter((p) => p.kind === 'flower' && p.birth < pen.now - 3)
      .slice(-36)
      .map((p) => {
        const [x, y] = headOf(scenery, p);
        return { x, y: y + (scenery.place.flowerKind === 'lily' ? 0.25 : 0.05) };
      });
  }
  const treeSpot = (p: Plant) => ({
    x: p.u * scenery.size.x,
    y: 0,
    rx: (0.55 + p.tall * 0.2) * scenery.unit,
    ry: 0.7,
  });

  // ---- Planting
  function belongs(h: Palm): number {
    if (h.made++ % GROUP === 0) {
      h.group = ++group;
      memory.made(h.group, pen.now);
    }
    made++;
    return h.group;
  }
  const colour = (): RGB | null =>
    tools.palette === 'auto'
      ? null
      : colourAt(resolvePalette({ palette: tools.palette, seed: made }), random());
  const seedOf = (): number => 1 + Math.floor(random() * 1e6);
  const draft = (h: Palm, kind: Plant['kind'], rest: Partial<Plant>): Plant => ({
    ...{ kind, group: h.group, seed: seedOf(), birth: pen.now, u: 0, z: 0.5, tall: 1, lean: 0 },
    ...{ colour: colour(), look: Math.floor(random() * 60), way: null },
    ...rest,
  });

  function plantFlower(h: Palm, x: number, y: number): boolean {
    const { land, size, unit, place } = scenery;
    const band = land.flowers;
    const deep = band.far - band.near;
    const lily = place.flowerKind === 'lily';
    const tries: Plant[] = [];
    for (let i = 0; i < 9; i++) {
      const wide = i < 5 ? 0.7 : 1.5;
      const px = x + (random() - 0.5) * wide * unit;
      let z = 0.03 + 0.94 * random();
      let tall = 1;
      if (lily) {
        // The whole height of the picture reaches over the pond, but the water ends at the bank.
        const w = y < band.far ? y : band.far - (y - band.far) * 0.16;
        z = Math.max(0.02, Math.min(0.97, (w + (random() - 0.5) * wide - band.near) / deep));
      } else {
        const root = band.near + deep * z;
        // Each at the hand or a little below; later ones fill the meadow under it.
        const wish = (y - root) / unit - random() * (i < 4 ? 0.35 : 1.6);
        tall = Math.max(0.55 + random() * 0.35, Math.min(3.1 - z * 0.7, wish));
      }
      const u = Math.max(-0.97, Math.min(0.97, px / size.x));
      const lean = (random() - 0.5) * 0.34 * Math.min(2, tall);
      tries.push(draft(h, 'flower', { u, z, tall, lean }));
    }
    const best = groundRoom.best(
      tries,
      (p) => spotOf(scenery, p),
      (p) => {
        const [hx, hy] = headOf(scenery, p);
        return Math.hypot(hx - x, (hy - y) * (lily ? 0.3 : 0.6)) * 0.3;
      },
      lily ? 0.62 : 1.05,
    );
    if (!best) return false;
    const p: Plant = { ...best, group: belongs(h) };
    if (!flowers.plant(p)) return false;
    if (lily) rings.add(...headOf(scenery, p), 0.9 * unit, pen.now);
    return true;
  }
  function plantGarland(h: Palm): void {
    if (h.way.length < 3) return;
    const { size, unit } = scenery;
    const line = smoothWay(
      h.way.map(([u, w]) => [u * size.x, w * size.y] as const),
      0.44 * unit,
    );
    // One long vine is several plants, each holding on to the one before.
    for (let i = 0; i + 1 < line.length; i += 6) {
      const way = line.slice(i, i + 7).map(([x, y]) => [x / size.x, y / size.y] as const);
      flowers.plant(draft(h, 'garland', { group: belongs(h), way, z: 1.1 }));
    }
    h.way = h.way.slice(-1);
  }

  function followTree(h: Palm, x: number, y: number, dt: number): void {
    const { land, size, unit } = scenery;
    if (h.tree && Math.abs(x - h.tree.plant.u * size.x) > 1.7 * unit) endTree(h);
    if (!h.tree) {
      if (h.wait > 0) return;
      const tries = [0, 0.7, -0.7, 1.4, -1.4].map((off) =>
        draft(h, 'tree', {
          u: Math.max(-0.95, Math.min(0.95, (x + off * unit) / size.x)),
          z: 0.05 + 0.9 * random(),
          tall: 1.1,
        }),
      );
      const best = treeRoom.best(
        tries,
        treeSpot,
        (p) => Math.abs(p.u * size.x - x) * 0.25,
        limit().trees > 14 ? 0.75 : 0.6,
      );
      h.wait = 0.5;
      if (!best) {
        // No room for one more tree: the ground under them comes into flower.
        plantFlower(h, x, y);
        return;
      }
      h.made = 0;
      const plant: Plant = { ...best, group: belongs(h) };
      const batch = trees.plant(plant, true);
      if (batch) h.tree = { plant, batch, goal: 1.5 };
      return;
    }
    // It rises with the hand, and never shrinks again.
    const { plant, batch } = h.tree;
    const root = land.trees.near + (land.trees.far - land.trees.near) * plant.z;
    const most = Math.min(5.6, ((size.y - root) / unit) * 0.94);
    h.tree.goal = Math.max(h.tree.goal, Math.min(most, ((y - root) / unit) * 1.06));
    const next = plant.tall + (h.tree.goal - plant.tall) * (1 - Math.exp(-dt * 2.6));
    if (next / plant.tall > 1.012) {
      plant.tall = next;
      trees.write(batch);
    }
  }
  function endTree(h: Palm): void {
    if (!h.tree) return;
    const { plant, batch, goal } = h.tree;
    plant.tall = Math.max(plant.tall, goal * 0.97);
    trees.write(batch);
    batch.held = false;
    trees.changes++;
    h.tree = null;
    h.wait = 0.35;
  }

  /** Down onto the water from wherever the hand is; null where there is none. */
  function onWater(y: number): number | null {
    const { water } = scenery.land;
    if (!water) return null;
    const [low, high] = [Math.max(water.bottom, -scenery.size.y) + 0.2, water.top - 0.25];
    if (scenery.place.koi) return y < high ? Math.max(low, y) : high - (y - high) * 0.12;
    return y > low - 0.2 && y < water.top + 0.3 ? Math.max(low, Math.min(high, y)) : null;
  }
  function stir(h: Palm, x: number, y: number): void {
    const { size, unit } = scenery;
    const wet = isBare ? null : onWater(y);
    if (wet !== null) {
      endStream(h);
      if (h.path < 0.55 * unit) return;
      h.path = 0;
      const far = (wet + size.y) / (scenery.land.water!.top + size.y);
      rings.add(x, wet, (1.15 - 0.7 * far) * unit, pen.now);
      if (scenery.place.koi) {
        if (h.made % 4 === 1) plantFlower(h, x, wet);
        else if (h.made % 4 === 3) call('koi', h, x + (random() - 0.5) * 2, wet);
        else belongs(h);
      } else sparks.emit(drops, { x, y: wet, vy: 3 }, scenery.place.stream, pen.now, random);
      return;
    }
    // Where there is no water, the hand is the spring.
    if (h.path > 0.34 || !h.way.length) {
      h.path = 0;
      h.way = [...h.way, [x / size.x, y / size.y]];
      if (h.way.length === 3 && !h.stream) {
        h.made = 0;
        const plant = draft(h, 'stream', { group: belongs(h), way: h.way, z: -1 });
        const batch = flowers.plant(plant, true);
        if (batch) h.stream = { plant, batch };
        if (flowers.held > limit().streams) flowers.letGoOldest();
      } else if (h.stream) {
        const longer: Plant = { ...h.stream.plant, way: h.way };
        h.stream.batch.plants = [longer];
        h.stream.plant = longer;
        flowers.write(h.stream.batch);
        if (h.way.length > 34) {
          const last = h.way.slice(-2);
          endStream(h);
          h.way = last;
        }
      }
      if (random() < 0.6)
        sparks.emit(drops, { x, y, vx: 0, vy: 1 }, scenery.place.stream, pen.now, random);
    }
  }
  function endStream(h: Palm): void {
    if (h.stream) flowers.changes++;
    h.stream = null;
    h.way = [];
  }

  function call(kind: Kind, h: Palm, x: number, y: number): void {
    const flock = flockOf(kind);
    const most = kind === 'firefly' ? limit().glow : kind === 'koi' ? limit().koi : limit().flyers;
    if (flock.count >= most) return;
    flock.add(kind, x, y, belongs(h));
  }

  // ---- Hands
  function use(element: string, h: Palm, hand: Hand, dt: number): void {
    const { unit, land } = scenery;
    const { x, y } = hand;
    h.wait -= dt;
    if (wind.sweeping(hand.side)) return;
    if (element === 'trees') followTree(h, x, y, dt);
    else if (element === 'water') stir(h, x, y);
    else if (element === 'butterflies') {
      if (h.path > 1.1 * unit || hand.stillMs > 700) {
        if (h.wait > 0) return;
        h.path = 0;
        h.wait = 0.45;
        const a = random() * Math.PI * 2;
        call(scenery.place.flyers, h, x + Math.cos(a) * 1.2, y + Math.sin(a) * 0.9);
      }
    } else if (element === 'fireflies') {
      if ((h.path > 0.5 * unit || hand.stillMs > 500) && h.wait <= 0) {
        h.path = 0;
        h.wait = 0.16;
        for (let i = 0; i < 2; i++)
          call('firefly', h, x + (random() - 0.5) * 1.6, y + (random() - 0.5) * 1.4);
      }
    } else {
      // High in the air flowers hang on a vine; lower down they stand in the meadow.
      const high =
        scenery.place.flowerKind === 'flower' && y > land.flowers.far + (h.high ? 2.9 : 3.3) * unit;
      if (high !== h.high) {
        if (!high) plantGarland(h);
        h.high = high;
        h.way = [];
      }
      if (high) {
        if (h.path < 0.42 * unit && h.way.length) return;
        h.path = 0;
        h.way.push([x / scenery.size.x, y / scenery.size.y]);
        if (h.way.length >= 6) plantGarland(h);
      } else if (h.path > 0.8 * unit && h.wait <= 0) {
        h.path = 0;
        h.wait = 0.1;
        plantFlower(h, x, y);
      }
    }
  }
  function letGo(h: Palm): void {
    if (h.high) plantGarland(h);
    endTree(h);
    endStream(h);
    Object.assign(h, { painting: false, high: false, way: [], made: 0 });
  }

  /** Loose petals and leaves near a gust fly away with it. */
  function scatter(x: number, y: number, vx: number, most: number, reach: number): void {
    const { place } = scenery;
    let left = most;
    const speed = Math.max(-9, Math.min(9, vx));
    const all = [...trees.plants, ...flowers.plants];
    const from = all.length ? Math.floor(random() * all.length) : 0;
    for (let i = 0; i < all.length && left > 0; i++) {
      const p = all[(i + from) % all.length]!;
      if (p.kind === 'stream') continue;
      const [hx, hy] = headOf(scenery, p);
      if (Math.hypot(hx - x, hy - y) > reach) continue;
      const tree = p.kind === 'tree';
      const look = tree ? place.trees[p.look % place.trees.length]! : null;
      const tone = look
        ? (look.blossom?.lit ?? look.leaves.lit)
        : (p.colour ?? place.colours[p.look % place.colours.length]!);
      const what =
        place.id === 'underwater'
          ? bubbles
          : !look || look.blossom
            ? petals
            : look.leaves.cells.includes(39)
              ? mapleLeaves
              : leaves;
      for (let k = tree ? 5 : 2; k > 0 && left > 0; k--, left--) {
        const r = tree ? p.tall * 0.25 : 0.15;
        const at = { x: hx + (random() - 0.5) * 2 * r, y: hy + (random() - 0.5) * 2 * r };
        sparks.emit(what, { ...at, vx: speed, vy: 1.5 }, tone, pen.now, random);
      }
    }
  }

  // ---- Places come and go through the dark, softly.
  let shown = 0;
  let first = true;
  let painted = false;
  let picture = behind.picture;
  let was = { ...extent };
  let key = '';
  const keyOf = (): string =>
    `${placeOf(tools.place).id} ${bare() ? 1 : 0} ${Math.min(2, context.detail())}`;

  function arrive(): void {
    const before = scenery.place;
    scenery = makeScenery();
    isBare = bare();
    const { place, land, size } = scenery;
    pen.sun = place.sun;
    pen.ground = place.land.water ? land.water!.top : land.trees.far;
    pen.size = { ...size };
    pen.view = behind.view;
    if (!isBare) backdrop.paint(scenery, behind.picture.width, behind.picture.height);
    else backdrop.dispose();
    for (const bed of [trees, flowers]) bed.renew();
    if (painted && before === place) return;
    // Who lives here changes; whoever was called stays, as an animal of this place.
    for (const flock of flocks)
      for (const b of flock.beings)
        if (b.alive) {
          if (!b.group || b.kind === 'koi')
            b.alive = false; // it is dark just now
          else if (b.kind !== 'firefly') b.kind = place.flyers;
        }
    if (isBare) return;
    const share = [0.5, 0.75, 1, 1][context.detail()]!;
    for (const [kind, n] of Object.entries(place.home) as [Kind, number][])
      for (let i = 0; i < Math.max(1, Math.round(n * share)); i++) {
        const b = flockOf(kind).add(kind, 0, 0, 0);
        if (!b) break;
        const r = realm(b);
        b.x = b.gx = r.left + (r.right - r.left) * random();
        b.y = b.gy = r.bottom + (r.top - r.bottom) * random();
      }
  }
  const box = { left: 0, right: 0, bottom: 0, top: 0 };
  function realm(b: Being): Realm {
    const { size, land } = scenery;
    box.left = -size.x;
    box.right = size.x;
    box.top = size.y * 0.94;
    if (b.kind === 'koi') {
      box.top = (land.water?.top ?? 0) - 0.3;
      box.bottom = -size.y * 0.98;
    } else if (b.kind === 'firefly') {
      box.bottom = land.flowers.far - 1.2;
      box.top = size.y * 0.72;
    } else box.bottom = b.kind === 'jelly' ? land.flowers.far + 1 : land.flowers.far - 0.4;
    return box;
  }

  const lean: [number, number] = [0, 0];
  function light(dt: number): void {
    const { place } = scenery;
    const { lamps, lampCols } = pen;
    sides.forEach((side, i) => {
      const h = palms[side];
      const goal = h.away < 0.2 ? (h.painting ? 0.5 : 0.2) : 0;
      h.strength += (goal - h.strength) * (1 - Math.exp(-dt * 4));
      lamps.set([h.x, h.y, h.strength, 0.3], i * 4);
      lampCols.set(place.lamp, i * 3);
    });
    for (let i = 2; i < 6; i++) {
      const b = glow.beings[(i - 2) * 3]!;
      lamps.set([b.x, b.y, b.alive ? shine(b, pen.now) * 0.3 : 0, 1.6], i * 4);
      lampCols.set(place.glowfly, i * 3);
    }
  }

  function draw(calm: boolean): void {
    const { place, unit, size, land } = scenery;
    const now = pen.now;
    const { quads } = beings;
    if (first && shown <= 0) return;
    pen.view = behind.view;
    pen.dim = 1;
    // In the water: under everything that swims on it.
    quads.clear();
    if (land.water && !isBare) {
      rings.write(quads, now, place.stream);
      const top = land.water.top;
      const swimmers = pondLife.beings.filter((b) => b.alive).sort((a, b) => b.y - a.y);
      for (const b of swimmers)
        koi(quads, b, unit, now, Math.max(0, (b.y + size.y) / (top + size.y)), [0.04, 0.15, 0.18]);
    }
    beings.send();
    if (isBare) press.clear(behind.picture);
    const { fine } = limit();
    if (!isBare && !fine) backdrop.breathe(scenery, lean, calm);
    behind.covers = !isBare && shown >= 1 && backdrop.ready(scenery);
    press.into(behind.picture, () => {
      if (!isBare) backdrop.view(scenery, lean, calm, fine);
      trees.draw();
      pen.quads(beings.shape);
      flowers.draw();
      if (shown >= 1) return;
      const dark = 1 - shown * shown * (3 - 2 * shown);
      // The very first time it comes out of the room it is in; later through the dark.
      press.fill(veil, first || isBare ? 'erase' : 'over', (e) => e.setFloat('share', dark));
    });

    quads.clear();
    for (const b of flyers.beings) {
      if (!b.alive) continue;
      if (b.kind === 'fish') fish(quads, b, unit, now, isBare ? [0.5, 0.5, 0.5] : place.fog);
      else if (b.kind === 'jelly') jelly(quads, b, unit, now);
      else butterfly(quads, b, unit, now, calm);
    }
    for (const b of glow.beings)
      if (b.alive) firefly(quads, b, unit, now, place.glowfly, place.flyers !== 'fish');
    beings.send();
    pen.dim = shown;
    press.clear(front.picture);
    press.into(front.picture, () => {
      pen.quads(beings.shape);
      if (!isBare) backdrop.close(scenery, lean);
    });
    pen.dim = 1;
  }

  let rainIn = 0;
  let swept = false;
  return {
    did(what) {
      if (what === 'flowers') return flowers.plants.length > 2;
      if (what === 'trees') return trees.plants.length > 0;
      return what === 'wind' && swept;
    },
    canUndo() {
      return memory.last !== null;
    },
    empty() {
      return flowers.empty && trees.empty && !flocks.some((f) => f.beings.some(called));
    },

    hand(hand, dt) {
      const h = palms[hand.side];
      const element = tools.element;
      if (h.away > 0.25) Object.assign(h, { lx: hand.x, ly: hand.y });
      h.away = 0;
      h.path += Math.hypot(hand.x - h.lx, hand.y - h.ly);
      Object.assign(h, { x: hand.x, y: hand.y, lx: hand.x, ly: hand.y });
      if (wind.hand(hand.side, hand.x, hand.y, hand.vx, hand.vy, dt)) {
        swept = true;
        scatter(hand.x, hand.y, hand.vx, [10, 18, 28, 36][context.detail()]!, 3.4);
      }
      const lure = lures[hand.side === 'left' ? 0 : 1]!;
      const calls = element === 'butterflies' || element === 'fireflies' || element === 'water';
      Object.assign(lure, { x: hand.x, y: hand.y, pull: hand.painting && calls ? 1 : 0.3 });
      if (!element) {
        if (h.painting) letGo(h);
        return false;
      }
      if (!hand.painting) {
        if (h.painting) letGo(h);
        return true;
      }
      if (!h.painting) {
        // The first thing comes at once.
        letGo(h);
        Object.assign(h, { painting: true, path: 9, wait: 0 });
      }
      measure();
      use(element, h, hand, dt);
      return true;
    },

    erase(x, y, radius) {
      const gone = [...flowers.erase(x, y, radius), ...trees.erase(x, y, radius)];
      memory.erased(gone, pen.now, pen.now - erasedAt < 0.4);
      if (gone.length || pen.now - erasedAt < 0.4) erasedAt = pen.now;
      for (const p of gone.slice(0, 6)) {
        const [px, py] = p.kind === 'flower' ? headOf(scenery, p) : [x, y];
        const tone = p.colour ?? scenery.place.colours[p.look % scenery.place.colours.length]!;
        sparks.emit(petals, { x: px, y: py, vx: 0, vy: 1 }, tone, pen.now, random);
      }
      for (const f of flocks) f.shoo(x, y, radius);
    },
    clear() {
      for (const side of sides) letGo(palms[side]);
      const all = [...trees.plants, ...flowers.plants];
      flowers.clear();
      trees.clear();
      for (const f of flocks) for (const b of f.beings) if (called(b)) b.leaving = 0;
      memory.clear();
      // Like the strokes, they can still be brought back.
      memory.erased(all, pen.now, false);
    },
    undo() {
      for (const side of sides) letGo(palms[side]);
      const deed = memory.take();
      if (!deed) return false;
      const { gone, group: last } = deed;
      if (gone) {
        trees.bringBack(gone.filter((p) => p.kind === 'tree'));
        flowers.bringBack(gone.filter((p) => p.kind !== 'tree'));
        return true;
      }
      const mine = (p: Plant): boolean => p.group === last;
      let some = flowers.remove(mine).length + trees.remove(mine).length > 0;
      for (const f of flocks) some = f.dismiss(last) || some;
      return some;
    },
    last() {
      const deed = memory.last;
      return deed && { at: deed.at, took: deed.gone !== null };
    },

    frame(now, dt) {
      const calm = context.calm();
      pen.now = now;
      pen.lively = calm ? 0.35 : 1;
      wind.frame(dt, calm);

      // ---- Another place, another screen
      if (behind.picture !== picture) {
        picture = behind.picture;
        pen.size = { x: extent.x, y: extent.y };
        pen.view = behind.view;
        for (const side of sides) letGo(palms[side]);
        if (painted) {
          arrive();
          for (const bed of [trees, flowers]) {
            bed.resize(picture.width, picture.height, was);
            bed.settle(picture.width, picture.height);
          }
        }
        was = { x: extent.x, y: extent.y };
      }
      const wanted = keyOf();
      if (wanted !== key) {
        const next = makeScenery();
        // Only finer or simpler: the same place is painted again, and it never gets dark for that.
        const same = painted && wanted.slice(0, -1) === key.slice(0, -1);
        if (shown > 0 && painted && !same) shown = Math.max(0, shown - dt / FADE_OUT);
        else if (backdrop.ready(next)) {
          for (const side of sides) letGo(palms[side]);
          pen.size = { x: extent.x, y: extent.y };
          arrive();
          for (const bed of [trees, flowers])
            bed.settle(behind.picture.width, behind.picture.height);
          key = wanted;
          painted = true;
        }
      } else if (shown < 1 && painted) shown = Math.min(1, shown + dt / FADE_IN);
      if (shown >= 1) first = false;
      if (!painted) return;

      // ---- What lives moves
      for (let i = 0; i < 2; i++) {
        const h = palms[sides[i]!];
        h.away += dt;
        if (h.away > 0.3) lures[i]!.pull = 0;
        if (h.away > 0.3 && h.painting) letGo(h);
      }
      const push = (x: number, y: number): number => gustAt(wind.data, x, y);
      const pace = calm ? 0.55 : 1;
      const element = tools.element;
      const hears = (f: Flock): readonly Lure[] =>
        f === glow
          ? element === 'fireflies' || !element
            ? lures
            : none
          : f === pondLife
            ? element === 'water' && scenery.place.koi
              ? lures
              : none
            : element === 'fireflies' || element === 'water'
              ? none
              : lures;
      measure();
      for (const f of flocks)
        f.frame(dt, realm, hears(f), f === flyers ? perches : none, push, pace);
      const aim = { x: 0, y: 0, n: 0 };
      for (const side of sides) {
        const h = palms[side];
        if (h.away > 0.3) continue;
        aim.x += h.x / extent.x;
        aim.y += h.y / extent.y;
        aim.n++;
      }
      const slow = 1 - Math.exp(-dt * 1.1);
      const share = calm ? 0 : 1 / Math.max(1, aim.n);
      lean[0] += (aim.x * share - lean[0]) * slow;
      lean[1] += (aim.y * share * 0.5 - lean[1]) * slow;
      light(dt);
      const { water } = scenery.land;
      rainIn -= dt;
      if (scenery.place.rains && water && rainIn <= 0 && !isBare) {
        rainIn = (calm ? 0.5 : 0.16) * (0.5 + random());
        const y = water.bottom + (water.top - water.bottom) * random();
        const near = 1 - (y - water.bottom) / (water.top - water.bottom);
        rings.add((random() * 2 - 1) * extent.x, y, 0.16 + 0.34 * near, now);
      }

      const { width, height } = behind.picture;
      trees.frame(dt, width, height);
      flowers.frame(dt, width, height);
      draw(calm);
    },

    dispose() {
      trees.dispose();
      flowers.dispose();
      backdrop.dispose();
      scratch.picture?.dispose();
      builder.dispose();
      beings.dispose();
    },
  };
}
const none: readonly never[] = [];
const called = (b: Being): boolean => b.alive && b.leaving < 0 && b.group > 0;
/** How hard the wind blows here (the same sum as in the program). */
export function gustAt(gusts: Float32Array, x: number, y: number): number {
  let push = 0;
  for (let i = 0; i < gusts.length; i += 4) {
    const [dx, dy] = [x - gusts[i]!, y - gusts[i + 1]!];
    push += gusts[i + 2]! * Math.exp(-(dx * dx + dy * dy) * gusts[i + 3]!);
  }
  return push;
}
