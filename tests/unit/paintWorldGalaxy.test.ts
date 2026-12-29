import { describe, expect, it } from 'vitest';
import { OrbitCamera } from '../../apps/web/src/games/paint-your-world/galaxy/camera';
import { Maker } from '../../apps/web/src/games/paint-your-world/galaxy/making';
import { Rules, STILL_MS } from '../../apps/web/src/games/paint-your-world/galaxy/rules';
import {
  LEAVING,
  limitsFor,
  onOrbit,
  Universe,
  type Keeper,
  type Orbit,
} from '../../apps/web/src/games/paint-your-world/galaxy/universe';

type Path = (t: number) => readonly [x: number, y: number] | null;
const STEP = 1 / 30;

/** A universe without a picture, and hands that move through it. */
function studio(detail: 0 | 1 | 2 | 3 = 2) {
  let now = 1;
  const log = { rebuilt: 0, rubbed: 0, cleared: 0, settled: 0 };
  const keeper: Keeper = {
    put: () => {},
    drop: () => {},
    rebuild: () => void log.rebuilt++,
    rub: () => void log.rubbed++,
    clear: () => void log.cleared++,
    settle: () => void log.settled++,
  };
  const universe = new Universe(keeper, () => limitsFor(detail));
  const camera = new OrbitCamera();
  const maker = new Maker(
    {
      universe,
      camera,
      palette: () => 'galaxy',
      width: () => 1,
      now: () => now,
      detail: () => detail,
    },
    7,
  );
  const rules = new Rules(maker);
  const last = {
    left: { x: 0, y: 0, still: 0, up: false },
    right: { x: 0, y: 0, still: 0, up: false },
  };
  /** Both hands follow their paths for so many seconds; null keeps a hand down at the side. */
  const move = (seconds: number, right: Path, left: Path = () => null): void => {
    for (let t = 0; t < seconds; t += STEP) {
      now += STEP;
      for (const [side, path] of [
        ['left', left],
        ['right', right],
      ] as const) {
        const at = path(t);
        const s = last[side];
        const [x, y] = at ?? [s.x, s.y];
        const step = Math.hypot(x - s.x, y - s.y);
        s.still = step < 0.02 ? s.still + STEP * 1000 : 0;
        const [vx, vy] = s.up ? [(x - s.x) / STEP, (y - s.y) / STEP] : [0, 0];
        s.up = !!at;
        const hand = { side, x, y, vx, vy, painting: !!at, stillMs: s.still };
        s.x = x;
        s.y = y;
        rules.hand(hand, now);
      }
      rules.frame(now, STEP);
      universe.frame(now);
    }
  };
  const rest = (seconds: number): void => move(seconds, () => null);
  const count = (): Record<string, number> => {
    const n: Record<string, number> = {};
    for (const t of universe.things) if (t.way === 'here') n[t.kind] = (n[t.kind] ?? 0) + 1;
    return n;
  };
  return { universe, camera, maker, rules, log, move, rest, count, now: () => now };
}
const stay =
  (x: number, y: number): Path =>
  () => [x, y];
const circle =
  (x: number, y: number, r: number): Path =>
  (t) => [x + r * Math.cos(t * 3), y + r * Math.sin(t * 3)];

describe('what a movement becomes', () => {
  it('a sweep is a nebula, and nothing else large', () => {
    const s = studio();
    s.move(1.5, (t) => [-5 + t * 6, 0]);
    const n = s.count();
    expect(n['puff']).toBeGreaterThan(6);
    expect(n['star'] ?? 0).toBe(0);
    expect(n['planet'] ?? 0).toBe(0);
  });
  it('a resting hand lights one star, after a moment, and it grows', () => {
    const s = studio();
    s.move(STILL_MS / 1000 - 0.15, stay(2, 1));
    expect(s.count()['star'] ?? 0).toBe(0);
    s.move(0.4, stay(2, 1));
    expect(s.count()['star']).toBe(1);
    const star = s.universe.things.find((t) => t.kind === 'star')!;
    const small = star.size;
    s.move(2.5, stay(2, 1));
    expect(s.count()['star']).toBe(1);
    expect(star.size).toBeGreaterThan(small * 1.6);
    const seen = s.camera.project(star.at);
    expect(seen.x).toBeCloseTo(2, 5);
    expect(seen.y).toBeCloseTo(1, 5);
  });
  it('a circle becomes a planet where it was drawn', () => {
    const s = studio();
    s.move(2.6, circle(-3, 1, 1.2));
    const planet = s.universe.things.find((t) => t.kind === 'planet');
    expect(planet).toBeDefined();
    const seen = s.camera.project(planet!.at);
    expect(Math.hypot(seen.x + 3, seen.y - 1)).toBeLessThan(0.7);
  });
  it('a world near a star goes around it, through the place where it was drawn', () => {
    const s = studio();
    s.move(1.4, stay(0, 0));
    s.rest(0.3);
    s.move(2.6, circle(3, 0.5, 0.9));
    const planet = s.universe.things.find((t) => t.kind === 'planet');
    expect(planet?.kind === 'planet' && planet.orbit).toBeTruthy();
    if (planet?.kind !== 'planet' || !planet.orbit) return;
    const start = onOrbit(planet.orbit, 0);
    planet.at.forEach((v, i) => expect(start[i]).toBeCloseTo(v, 5));
  });
  it('hands that open quickly are a starburst; slowly they are not', () => {
    const open = (pace: number): Record<string, number> => {
      const s = studio();
      s.move(0.5, stay(0.8, 1), stay(-0.8, 1));
      s.move(
        3 / pace,
        (t) => [0.8 + pace * t, 1],
        (t) => [-0.8 - pace * t, 1],
      );
      return s.count();
    };
    expect(open(6)['burst']).toBe(1);
    expect(open(1)['burst'] ?? 0).toBe(0);
  });
  it('from star to star is a line, once', () => {
    const s = studio();
    s.move(1.2, stay(-2, 0));
    s.rest(0.2);
    s.move(1.2, stay(1.5, 1));
    s.rest(0.2);
    const pull: Path = (t) => [-2 + Math.min(1, t / 1.8) * 3.5, Math.min(1, t / 1.8)];
    s.move(2.2, pull);
    s.rest(0.2);
    s.move(2.2, pull);
    expect(s.count()['link']).toBe(1);
    expect(s.count()['star']).toBe(2);
  });
  it('the constellation tool draws lines without stars being there before', () => {
    const s = studio();
    s.rules.element = 'constellation';
    s.move(3, (t) => [-5 + 3 * t, Math.sin(t * 2)]);
    expect(s.count()['link']).toBeGreaterThan(1);
    expect(s.count()['puff'] ?? 0).toBe(0);
  });
  it('one black hole for a resting hand', () => {
    const s = studio();
    s.rules.element = 'hole';
    s.move(2.5, stay(0, 0));
    expect(s.count()['hole']).toBe(1);
  });
});

describe('taking back', () => {
  it('undo takes the last movement, all of it, and the one before stays', () => {
    const s = studio();
    s.move(1.2, stay(3, 1));
    s.rest(0.2);
    s.move(1, (t) => [-5 + t * 5, -2]);
    expect(s.count()['puff']).toBeGreaterThan(3);
    s.universe.undo(s.now());
    expect(s.count()['puff'] ?? 0).toBe(0);
    expect(s.count()['star']).toBe(1);
    s.universe.undo(s.now());
    expect(s.universe.empty).toBe(true);
    expect(s.universe.undo(s.now())).toBe(false);
  });
  it('clear can be taken back as well', () => {
    const s = studio();
    s.move(1.2, stay(3, 1));
    s.universe.clear(s.now());
    expect(s.universe.empty).toBe(true);
    s.rest(1);
    s.universe.undo(s.now());
    expect(s.count()['star']).toBe(1);
  });
  it('erasing a star takes its lines with it, and undo brings both back', () => {
    const s = studio();
    s.rules.element = 'constellation';
    s.move(2, (t) => [-4 + 3 * t, 0]);
    s.rest(0.2);
    const before = s.count();
    const star = s.universe.things.find((t) => t.kind === 'star')!;
    s.universe.erase((t) => t === star, { x: 0, y: 0, radius: 0.5 }, s.now(), true);
    expect(s.count()['star']).toBe(before['star']! - 1);
    expect(s.count()['link'] ?? 0).toBeLessThan(before['link']!);
    s.universe.undo(s.now());
    expect(s.count()).toEqual(before);
  });
});

describe('a universe that is never full', () => {
  it('keeps to its limits; the oldest go into the far picture and are not lost', () => {
    const s = studio(0);
    for (let i = 0; i < 24; i++) {
      s.move(1.6, (t) => [-6 + t * 7, (i % 7) - 3]);
      s.rest(0.2);
    }
    s.rest(LEAVING + 1);
    const { alive, room } = limitsFor(0);
    for (const kind of ['puff', 'dust'] as const) {
      expect(s.count()[kind]).toBeLessThanOrEqual(alive[kind]);
      expect(s.universe.remembered(kind)).toBeLessThanOrEqual(room[kind]);
    }
    expect(s.universe.farUsed).toBe(true);
    expect(s.universe.empty).toBe(false);
    expect(s.log.settled).toBeGreaterThan(0);
    expect(s.universe.acts.length).toBeLessThanOrEqual(limitsFor(0).undo + 1);
  });
  it('a movement that is in the far picture can be taken back out of it', () => {
    const s = studio(0);
    for (let i = 0; i < 5; i++) {
      s.move(1.6, (t) => [-6 + t * 7, i - 2]);
      s.rest(0.2);
    }
    s.rest(LEAVING + 1);
    let n = 0;
    while (s.universe.undo(s.now())) n++;
    expect(n).toBeGreaterThanOrEqual(5);
    expect(s.log.rebuilt).toBeGreaterThan(0);
    expect(s.universe.empty).toBe(true);
  });
});

describe('the eye', () => {
  const wish = { calm: false, busy: false, show: false };
  it('swings slowly, and a hand always works where it points', () => {
    const c = new OrbitCamera();
    let most = 0;
    for (let t = 0; t < 60; t += STEP) {
      const before = c.yaw;
      c.frame(STEP, wish);
      expect(Math.abs(c.yaw - before)).toBeLessThan(0.004);
      most = Math.max(most, Math.abs(c.yaw));
      const p = c.project(c.place(3, -2, 1.2));
      expect(p.x).toBeCloseTo(3, 4);
      expect(p.y).toBeCloseTo(-2, 4);
    }
    expect(most).toBeGreaterThan(0.25);
    expect(most).toBeLessThan(0.6);
  });
  it('rests with calm motion, and nearly rests while a hand paints', () => {
    const c = new OrbitCamera();
    for (let t = 0; t < 8; t += STEP) c.frame(STEP, { ...wish, calm: true });
    const { yaw } = c;
    for (let t = 0; t < 5; t += STEP) c.frame(STEP, { ...wish, calm: true });
    expect(c.yaw).toBe(yaw);
    const travel = (busy: boolean): number => {
      const d = new OrbitCamera();
      for (let t = 0; t < 6; t += STEP) d.frame(STEP, { ...wish, busy });
      return Math.abs(d.yaw);
    };
    expect(travel(true)).toBeLessThan(travel(false) * 0.3);
  });
  it('the far picture is met where the eye looks', () => {
    const c = new OrbitCamera();
    for (let t = 0; t < 9; t += STEP) c.frame(STEP, wish);
    const p = c.onPlane(4, 2);
    const seen = c.project([p.x, p.y, 0]);
    expect(seen.x).toBeCloseTo(4, 4);
    expect(seen.y).toBeCloseTo(2, 4);
  });
});

describe('orbits', () => {
  it('a comet is quickest near its sun', () => {
    const o: Orbit = {
      centre: [0, 0, 0],
      u: [4, 0, 0],
      v: [0, 2.7, 0],
      phase: 0,
      speed: 0.2,
      ecc: 0.74,
    };
    const pace = (t: number): number => {
      const [a, b] = [onOrbit(o, t), onOrbit(o, t + 0.1)];
      return Math.hypot(b[0] - a[0], b[1] - a[1]);
    };
    expect(pace(0)).toBeGreaterThan(pace(Math.PI / 0.2) * 3);
  });
});
