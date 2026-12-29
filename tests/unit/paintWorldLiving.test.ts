import { describe, expect, it } from 'vitest';
import { Flock } from '../../apps/web/src/games/paint-your-world/living/life';
import {
  landOf,
  places,
  unitOf,
  type Place,
} from '../../apps/web/src/games/paint-your-world/living/places';
import {
  Memory,
  headOf,
  rootOf,
  smoothWay,
  touches,
  writePlant,
  type Plant,
  type Scenery,
} from '../../apps/web/src/games/paint-your-world/living/plants';
import { Quads, seeded } from '../../apps/web/src/games/paint-your-world/living/quads';
import { Room } from '../../apps/web/src/games/paint-your-world/living/room';
import { Wind } from '../../apps/web/src/games/paint-your-world/living/wind';

const wide = { x: 8, y: 4.5 };
const tall = { x: 4.5, y: 8 };
const at = (place: Place, size = wide): Scenery => ({
  ...{ place, size, land: landOf(place, size), unit: unitOf(size), rich: 1 },
});
const plant = (rest: Partial<Plant> = {}): Plant => ({
  ...{ kind: 'flower', group: 1, seed: 7, birth: 1, u: 0.2, z: 0.4, tall: 1.8, lean: 0.1 },
  ...{ colour: null, look: 1, way: null },
  ...rest,
});

describe('places', () => {
  it('are painted with pieces that fit into one go, on wide and tall screens', () => {
    for (const place of places)
      for (const size of [wide, tall]) {
        let most = 0;
        const { land, unit } = at(place, size);
        place.dress({
          ...{ size, unit, land, rich: 1 },
          haze: () => undefined,
          quads(_to, _fog, draw) {
            const q = new Quads(9000);
            draw(q, seeded(4));
            most = Math.max(most, q.count);
          },
        });
        expect(most).toBeGreaterThan(50);
        expect(most).toBeLessThan(6400);
      }
  });
});

describe('plants', () => {
  it('fit into their batches in every place and from any seed', () => {
    const q = new Quads(4000);
    let [flower, tree, vine] = [0, 0, 0];
    const way = Array.from({ length: 7 }, (_, i) => [i * 0.08, 0.6] as const);
    for (const place of places)
      for (let seed = 1; seed < 40; seed++) {
        const count = (p: Plant): number => (q.clear(), writePlant(q, at(place), p), q.count);
        flower = Math.max(flower, count(plant({ seed, tall: 3.1 })));
        tree = Math.max(tree, count(plant({ seed, kind: 'tree', tall: 5.6, look: seed })));
        vine = Math.max(vine, count(plant({ seed, kind: 'garland', way })));
      }
    expect(flower).toBeGreaterThan(20);
    expect(Math.max(flower, vine)).toBeLessThanOrEqual(280);
    expect(tree).toBeLessThanOrEqual(1650);
  });
  it('always look the same when they are painted again', () => {
    const [a, b] = [new Quads(400), new Quads(400)];
    writePlant(a, at(places[0]!), plant());
    writePlant(b, at(places[0]!), plant());
    expect(a.count).toBe(b.count);
    expect(Array.from(a.data)).toEqual(Array.from(b.data));
    expect(a.data.every(Number.isFinite)).toBe(true);
  });
  it('stand on the ground of a turned screen, and inside it', () => {
    for (const place of places)
      for (const size of [wide, tall]) {
        const s = at(place, size);
        const [x, y] = rootOf(s, plant({ u: 0.97 }));
        expect(Math.abs(x)).toBeLessThan(size.x);
        expect(y).toBeLessThanOrEqual(s.land.flowers.far);
        expect(headOf(s, plant())[1]).toBeGreaterThan(y - 0.01);
      }
  });
  it('are touched by the eraser at the flower and at the stem, not beside them', () => {
    const s = at(places[1]!);
    const [hx, hy] = headOf(s, plant());
    const [rx, ry] = rootOf(s, plant());
    expect(touches(s, plant(), hx, hy, 0.2)).toBe(true);
    expect(touches(s, plant(), (hx + rx) / 2, (hy + ry) / 2, 0.2)).toBe(true);
    expect(touches(s, plant(), hx + 2, hy, 0.2)).toBe(false);
  });
});

describe('smoothWay', () => {
  it('keeps both ends and spaces the points evenly', () => {
    const line = smoothWay(
      [
        [0, 0],
        [3, 2],
        [4, -1],
      ],
      0.4,
    );
    expect(line[0]).toEqual([0, 0]);
    expect(line[line.length - 1]).toEqual([4, -1]);
    const gaps = line.slice(1).map(([x, y], i) => Math.hypot(x - line[i]![0], y - line[i]![1]));
    expect(Math.max(...gaps)).toBeLessThan(0.6);
    expect(Math.min(...gaps)).toBeGreaterThan(0.2);
  });
  it('survives a hand that did not move', () => {
    for (const [x, y] of smoothWay(
      [
        [1, 1],
        [1, 1],
        [1, 1],
      ] as const,
      0.4,
    ))
      expect([x, y]).toEqual([1, 1]);
  });
});

describe('Memory', () => {
  it('forgets the oldest and joins one movement of the eraser', () => {
    const m = new Memory(3);
    for (let i = 1; i < 6; i++) m.made(i, 0);
    m.erased([plant()], 2, false);
    m.erased([plant({ seed: 8 })], 2, true);
    m.erased([], 2, false);
    expect(m.take()?.gone).toHaveLength(2);
    expect(m.take()?.group).toBe(5);
    expect(m.take()?.group).toBe(4);
    expect(m.take()).toBeNull();
  });
});

describe('Room', () => {
  it('finds the free place near the hand, and none when all is full', () => {
    const room = new Room();
    const spot = (x: number) => ({ x, y: 0, rx: 0.6, ry: 0.6 });
    for (let i = 0; i < 3; i++) room.add(spot(0));
    expect(room.best([0, 2, 5], spot, (x) => x * 0.1, 0.9)).toBe(2);
    for (const x of [2, 5, 2, 5, 2, 5]) room.add(spot(x));
    expect(room.best([0, 2, 5], spot, (x) => x * 0.1, 0.9)).toBeNull();
  });
});

describe('Wind', () => {
  it('blows for a quick sweep only, and comes to rest', () => {
    const wind = new Wind();
    let gusts = 0;
    for (let i = 0; i < 30; i++) if (wind.hand('left', i * 0.05, 0, 3, 0, 0.016)) gusts++;
    expect(gusts).toBe(0);
    for (let i = 0; i < 20; i++) if (wind.hand('left', i * 0.3, 0, 20, 0, 0.016)) gusts++;
    expect(gusts).toBe(1);
    for (let i = 0; i < 600; i++) wind.frame(0.033, false);
    expect(wind.quiet).toBe(true);
  });
});

describe('Flock', () => {
  const realm = () => ({ left: -8, right: 8, bottom: -3, top: 4 });
  const still = () => 0;
  it('follows the hand, stays inside and never grows beyond its size', () => {
    const flock = new Flock(6, seeded(3));
    for (let i = 0; i < 9; i++) flock.add('butterfly', -5, 0, 1);
    expect(flock.count).toBe(6);
    const mean = (): number =>
      flock.beings.reduce((sum, b) => sum + Math.hypot(b.x - 5, b.y - 1), 0) / 6;
    const before = mean();
    for (let i = 0; i < 400; i++) flock.frame(0.033, realm, [{ x: 5, y: 1, pull: 1 }], [], still);
    expect(mean()).toBeLessThan(before / 2);
    for (const b of flock.beings) expect(Math.abs(b.x)).toBeLessThan(9);
  });
  it('settles on flowers when nobody calls', () => {
    const flock = new Flock(4, seeded(5));
    for (let i = 0; i < 4; i++) flock.add('butterfly', i - 2, 0, 1);
    const perches = [-4, -1, 2, 5].map((x) => ({ x, y: -1 }));
    let sat = 0;
    for (let i = 0; i < 900; i++) {
      flock.frame(0.033, realm, [], perches, still);
      sat = Math.max(sat, flock.beings.filter((b) => b.sits > 0.8).length);
    }
    expect(sat).toBeGreaterThan(0);
  });
  it('goes away when its movement is taken back', () => {
    const flock = new Flock(4, seeded(5));
    flock.add('fish', 0, 0, 2);
    expect(flock.dismiss(1)).toBe(false);
    expect(flock.dismiss(2)).toBe(true);
    for (let i = 0; i < 60; i++) flock.frame(0.033, realm, [], [], still);
    expect(flock.beings.some((b) => b.alive)).toBe(false);
  });
});
