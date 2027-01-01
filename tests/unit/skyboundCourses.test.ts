import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';
import {
  checkpointEvery,
  checkpointLives,
  easySpeed,
  laneWidth,
  Run,
  type Course,
  type Effect,
  type Hazard,
} from '../../apps/web/src/games/skybound/run';
import { bestKeyOf, bestKeys } from '../../apps/web/src/games/skybound/bests';
import {
  doneIn,
  lightsFor,
  loadProgress,
  missions,
  noProgress,
  open,
  progressKey,
  reached,
  withRun,
} from '../../apps/web/src/games/skybound/missions';
import { lines } from '../../apps/web/src/games/skybound/lines';
import { words } from '../../apps/web/src/games/skybound/words';

const make = (course: Course, easy = false, seed = 5, log: Effect[] = []) =>
  new Run(seededRandom(seed), (e) => log.push(e), true, false, easy, false, course);
/** Every kind of obstacle on the first `metres`, and the rows. */
function kinds(course: Course, easy: boolean, seed: number) {
  const r = make(course, easy, seed);
  const seen = new Map<number, { kind: Hazard; x: number }[]>();
  for (let i = 0; i < 1500; i++) {
    // Nothing touches the runner: only the course counts here.
    for (const o of r.objects)
      if (o.kind !== 'coin') {
        const row = seen.get(o.at) ?? [];
        if (!row.some((e) => e.kind === o.kind && e.x === o.x)) row.push({ kind: o.kind, x: o.x });
        seen.set(o.at, row);
      }
    r.objects.splice(0);
    r.advance(0.1);
  }
  return [...seen.values()];
}

describe('Skybound courses for every body (G15)', () => {
  it('asks for no jump, no squat or neither, on every kind of course', () => {
    const cases: [Course, Hazard[]][] = [
      [{ noJump: true }, ['hurdle', 'gap']],
      [{ noSquat: true }, ['overhang']],
      [{ noJump: true, noSquat: true }, ['hurdle', 'gap', 'overhang']],
      [{ noJump: true, mix: true }, ['hurdle', 'gap']],
    ];
    for (const [course, never] of cases)
      for (const easy of [false, true])
        for (const seed of [1, 2, 3]) {
          const all = new Set(kinds(course, easy, seed).flatMap((row) => row.map((o) => o.kind)));
          for (const kind of never) expect(all.has(kind), `${JSON.stringify(course)}`).toBe(false);
          expect(all.has('barrier')).toBe(true);
        }
  });
  it('goes slower for a calmer pace, and forgives near misses in the full game when asked', () => {
    const calm = make({ pace: 0.8 }, true);
    calm.advance(3);
    expect(calm.speed).toBeCloseTo(easySpeed * 0.8, 1);
    const late = [false, true].map((forgiving) => {
      const r = make({ forgiving });
      r.objects.length = 0;
      r.objects.push({ kind: 'overhang', at: 20, x: 0, y: 0, taken: false });
      while (!r.hit && 20 - r.distance > 1.2) r.advance(1 / 120);
      r.input('slide');
      r.advance(0.5);
      return r.hit;
    });
    expect(late).toEqual(['overhang', null]);
  });
  it('follows the runner when the level adapts: faster after clean rows, slower after a crash', () => {
    const r = make({ adapt: true }, true);
    const wall = (ahead: number, x: number) => {
      r.objects.length = 0;
      r.objects.push({ kind: 'barrier', at: r.distance + ahead, x, y: 0, taken: false });
      r.advance(2);
    };
    for (let i = 0; i < 9; i++) wall(6, laneWidth);
    const up = r.speed;
    expect(up).toBeGreaterThan(easySpeed + 1);
    wall(6, 0);
    wall(40, laneWidth);
    r.advance(1);
    expect(r.speed).toBeLessThan(up);
    expect(r.speed).toBeGreaterThan(easySpeed - 2);
  });
});

describe('Skybound rows that ask for two moves', () => {
  it('come only at the advanced level, later in the course, and always leave the way with the coins', () => {
    const mixed = (rows: { kind: Hazard; x: number }[][]) =>
      rows.filter((row) => row.length > 1 && row.some((o) => o.kind !== 'barrier'));
    expect(mixed(kinds({}, false, 4))).toHaveLength(0);
    const rows = kinds({ mix: true }, false, 4);
    expect(mixed(rows).length).toBeGreaterThan(8);
    expect(mixed(rows.slice(0, 6))).toHaveLength(0);
    for (const seed of [4, 5, 6]) {
      const r = make({ mix: true }, false, seed);
      for (let i = 0; i < 400; i++) {
        const walls = r.objects.filter((o) => o.kind === 'barrier');
        for (const w of walls) {
          const row = r.objects.filter((o) => o.at === w.at);
          if (!row.some((o) => o.kind === 'hurdle' || o.kind === 'overhang')) continue;
          expect(row.some((o) => o.kind === 'gap')).toBe(false);
          for (const coin of row.filter((o) => o.kind === 'coin')) expect(coin.x).not.toBe(w.x);
        }
        r.objects.splice(0, Math.max(0, r.objects.length - 60));
        r.hit = null;
        r.advance(0.1);
      }
    }
  });
});

describe('Skybound checkpoints', () => {
  const crash = (r: Run) => {
    r.objects.length = 0;
    r.objects.push({ kind: 'barrier', at: r.distance + 4, x: 0, y: 0, taken: false });
    r.advance(1);
    expect(r.hit).toBe('barrier');
  };
  it('go on from the last mark with a free start, three runs in all, and count metres once', () => {
    const log: Effect[] = [];
    const r = make({ checkpoints: true }, false, 5, log);
    expect(r.lives).toBe(checkpointLives);
    while (r.distance < 400) {
      r.objects.length = 0;
      r.advance(0.2);
    }
    const score = r.score;
    crash(r);
    r.advance(0.6);
    expect(log).toContain('checkpoint');
    expect([r.hit, r.lives, r.done]).toEqual([null, 2, false]);
    expect(r.distance).toBeGreaterThanOrEqual(checkpointEvery);
    expect(r.distance).toBeLessThan(checkpointEvery + 5);
    expect(r.objects.filter((o) => o.kind !== 'coin').every((o) => o.at > r.distance + 25)).toBe(
      true,
    );
    expect(r.score).toBeGreaterThanOrEqual(score);
    const kept = r.score;
    r.advance(1.5); // the same coins again give nothing
    expect(r.score).toBe(kept);
    crash(r);
    r.advance(0.6);
    crash(r);
    r.advance(1);
    expect([r.lives, r.done]).toEqual([0, true]);
  });
  it('change nothing for a run without them', () => {
    const r = make({});
    expect(r.lives).toBeNull();
    crash(r);
    r.advance(1);
    expect(r.done).toBe(true);
  });
});

describe('Skybound says what it saw of a move', () => {
  const hitBy = (kind: Hazard, moveAt: number | null, action: 'jump' | 'slide' = 'jump') => {
    const r = make({});
    r.objects.length = 0;
    r.objects.push({ kind, at: 24, x: 0, y: 0, taken: false });
    let moved = false;
    while (!r.hit && r.time < 6) {
      if (moveAt !== null && !moved && 24 - r.distance <= moveAt) {
        moved = true;
        r.input(action);
      }
      r.advance(1 / 120);
    }
    return r;
  };
  it('no jump at all, one too soon, one too late', () => {
    expect(hitBy('hurdle', null).missed).toBe('unseen');
    expect(hitBy('hurdle', 12).missed).toBe('early');
    expect(hitBy('hurdle', 1.2).missed).toBe('late');
    expect(hitBy('overhang', null).missed).toBe('unseen');
    expect(hitBy('overhang', 13, 'slide').missed).toBe('early');
    expect(hitBy('barrier', null).missed).toBeNull();
  });
  it('a jump the camera tells of just after the crash was only too late', () => {
    const r = hitBy('hurdle', null);
    r.input('slide');
    expect(r.missed).toBe('unseen');
    r.advance(0.3);
    r.input('jump', 0.2);
    expect(r.missed).toBe('late');
  });
});

describe('Skybound goals and lights', () => {
  const nothing = { coins: 0, walls: 0, metres: 0, rushes: 0 };
  it('are three at a time; done ones make room, and only those on the list can be done', () => {
    expect(open([]).map((m) => m.id)).toEqual(['coins20', 'metres200', 'walls3']);
    const run = withRun(noProgress, { ...nothing, coins: 70, metres: 210 });
    expect(run.fresh.map((m) => m.id)).toEqual(['coins20', 'metres200']);
    expect(open(run.progress.done).map((m) => m.id)).toEqual(['walls3', 'rush1', 'metres400']);
    expect(reached(run.progress.done, { ...nothing, coins: 70 })).toEqual([]);
    expect(open(missions.map((m) => m.id))).toEqual([]);
  });
  it('bring new lights with the metres of all runs, and the first light is always free', () => {
    expect(lightsFor(0).map((l) => l.id)).toEqual(['sky']);
    const before = { ...noProgress, metres: 1900 };
    expect(withRun(before, { ...nothing, metres: 50 }).light).toBeNull();
    expect(withRun(before, { ...nothing, metres: 150 }).light?.id).toBe('rose');
  });
  it('survive a damaged store, and a light that was never won does not shine', () => {
    const store = (text: string) => ({
      getItem: (k: string) => (k === progressKey ? text : null),
      setItem: () => undefined,
    });
    expect(loadProgress(store('{'))).toEqual(noProgress);
    expect(loadProgress(store('{"metres":10,"done":["coins20","x"],"light":"violet"}'))).toEqual({
      metres: 10,
      done: ['coins20'],
      light: 'sky',
    });
  });
  it('count clean walls in a row', () => {
    const r = make({});
    for (let i = 0; i < 4; i++) {
      r.objects.length = 0;
      r.objects.push({ kind: 'barrier', at: r.distance + 4, x: laneWidth, y: 0, taken: false });
      r.advance(1);
    }
    expect(doneIn(r).walls).toBe(4);
  });
});

describe('Skybound bests and words', () => {
  it('never share a list between levels or with a gentler course, and keep the old ones', () => {
    expect(new Set(bestKeys).size).toBe(8);
    expect(bestKeyOf({ level: 'normal', gentle: false })).toBe('skybound.distance.v1');
    expect(bestKeyOf({ level: 'easy', gentle: false })).toBe('skybound.easy.v1');
  });
  it('are there in both languages, with the same gaps', () => {
    for (const [key, { en, ta }] of Object.entries({ ...words, ...lines })) {
      expect(ta.includes('{name}'), key).toBe(en.includes('{name}'));
      expect(ta, key).toMatch(/[\u0b80-\u0bff]/);
    }
  });
});
