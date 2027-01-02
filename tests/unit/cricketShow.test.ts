import { describe, expect, it } from 'vitest';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import {
  bestOf,
  boardKey,
  chase,
  emptyBoard,
  loadBoard,
  ordinal,
  place,
  saveBoard,
  type Board,
} from '../../apps/web/src/games/cricket/board';
import { burstAt, bursts } from '../../apps/web/src/games/cricket/fireworks';
import { Over, slowFor, slowly } from '../../apps/web/src/games/cricket/over';
import { flatten, shadowHeight } from '../../apps/web/src/games/cricket/shadows';
import { ShowOver, ShowTimer, showAfterMs } from '../../apps/web/src/games/cricket/show';

const store = () => {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
  };
};

describe("today's scores", () => {
  const played = (rounds: readonly (readonly [runs: number, sixes: number])[]) =>
    rounds.reduce<Board>(
      (b, [runs, sixes], i) => place(b, { runs, sixes, at: i, list: 'slow' }).board,
      emptyBoard,
    );

  it('ranks by runs, then sixes, then who was first', () => {
    const board = played([
      [12, 0],
      [24, 2],
      [24, 3],
      [12, 0],
    ]);
    expect(board.best.map((e) => e.n)).toEqual([3, 2, 1, 4]);
    expect(board.next).toBe(5);
    const best = place(board, { runs: 30, sixes: 4, at: 9, list: 'slow' });
    expect(best).toMatchObject({ rank: 1, top: true });
    expect(place(board, { runs: 1, sixes: 0, at: 9, list: 'slow' })).toMatchObject({
      rank: 5,
      top: false,
    });
    expect(place(emptyBoard, { runs: 30, sixes: 4, at: 9, list: 'slow' }).top).toBe(false);
  });
  it('has a list for every speed: a slow ball never beats a fast one (G11)', () => {
    let board = played([[30, 5]]);
    const fast = place(board, { runs: 8, sixes: 0, at: 9, list: 'fast' });
    expect(fast).toMatchObject({ entry: { n: 2 }, rank: 1, top: false });
    board = place(fast.board, { runs: 9, sixes: 0, at: 10, list: 'fast' }).board;
    expect(bestOf(board, 'fast').map((e) => e.runs)).toEqual([9, 8]);
    expect(bestOf(board, 'slow').map((e) => e.runs)).toEqual([30]);
    // Many rounds on one list push nobody off another.
    for (let i = 0; i < 40; i++)
      board = place(board, { runs: 36, sixes: 6, at: 20 + i, list: 'medium' }).board;
    expect(bestOf(board, 'slow')).toHaveLength(1);
    expect(bestOf(board, 'medium')).toHaveLength(20);
  });
  it('is kept on the device for the day, and survives a broken entry', () => {
    const s = store();
    const board = { ...played([[8, 1]]), at: 1_000_000 };
    saveBoard(s, board);
    expect(loadBoard(s, 1_000_000 + 3600_000)).toEqual(board);
    expect(loadBoard(s, 1_000_000 + 13 * 3600_000)).toEqual(emptyBoard);
    for (const bad of ['', '{', '{"next":-1}', '{"next":2,"at":5,"best":[null,{"n":1}]}']) {
      s.kept.set(boardKey, bad);
      expect(loadBoard(s, 5).best).toEqual([]);
    }
    expect(loadBoard(null, 0)).toEqual(emptyBoard);
  });
  it('tells the batter what is still needed, never what cannot be done', () => {
    expect(chase(null, 0, 6)).toBe('');
    expect(chase(24, 12, 3)).toBe('13 more for the top score');
    expect(chase(24, 0, 2)).toBe('Top score today: 24');
    expect(chase(24, 24, 1)).toBe('1 more for the top score');
    expect(chase(24, 25, 0)).toBe('New top score!');
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal)).toEqual(
      '1st 2nd 3rd 4th 11th 12th 13th 21st 22nd'.split(' '),
    );
  });
});

describe('the show while nobody plays', () => {
  it('starts after a while without a player who is ready, and ends for one who stays', () => {
    const t = new ShowTimer();
    expect(t.update(showAfterMs - 100, false)).toBe(false);
    expect(t.update(200, true)).toBe(false); // seen for a moment only
    expect(t.update(200, false)).toBe(true);
    expect(t.update(200, true)).toBe(true);
    expect(t.update(200, true)).toBe(false);
    t.update(showAfterMs, false);
    t.poke();
    expect(t.on).toBe(false);
  });
  it('plays over after over, with fours, sixes, a pull and a cut', () => {
    const show = new ShowOver(() => ({}));
    const seen: string[] = [];
    let last = show.over;
    for (let i = 0; i < 6000; i++) {
      show.advance(16);
      if (show.over !== last) {
        seen.push(last.results.map((r) => r.verdict + r.runs).join(' '));
        last = show.over;
      }
    }
    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(new Set(seen)).toEqual(new Set(['perfect6 perfect6 early2 perfect4 perfect6 late2']));
  });
});

describe('a six', () => {
  it('leaves the bat in slow motion, then catches up without a jump', () => {
    expect(slowly(0)).toBe(0);
    let before = 0;
    for (let t = 0.01; t < 3; t += 0.01) {
      const step = slowly(t) - before;
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThan(0.0101);
      before = slowly(t);
    }
    expect(slowly(3)).toBeGreaterThan(3 - slowFor);
    // A shot along the ground is not slowed.
    const over = new Over({ delay: 0, pace: 'fast' });
    while (over.phase !== 'flight') over.advance(16);
    over.swing({ at: over.arrival + 200, side: 'right', path: '', power: () => 0.5 });
    while (over.phase === 'flight') over.advance(16);
    const at = over.shotAge;
    over.advance(16);
    expect(over.shotAge - at).toBeCloseTo(0.016, 5);
  });
  it('lights bursts that open, sink and fade softly', () => {
    expect(burstAt(-0.1)).toBeNull();
    expect(burstAt(2)).toBeNull();
    let last = 0;
    for (let t = 0; t < 1.5; t += 1 / 60) {
      const b = burstAt(t)!;
      expect(b.light).toBeLessThanOrEqual(1);
      expect(Math.abs(b.light - last)).toBeLessThan(0.2); // no flash from one picture to the next
      last = b.light;
    }
    // Never more than three a second.
    for (const b of bursts)
      expect(bursts.filter((o) => o.at >= b.at && o.at < b.at + 1).length).toBeLessThanOrEqual(3);
  });
});

describe('shadows', () => {
  it('press every point flat on the ground, along the light', () => {
    const light = new Vector3(0.6, -1, 0.5);
    const m = flatten(light);
    const p = Vector3.TransformCoordinates(new Vector3(2, 1 + shadowHeight, 3), m);
    expect(p.x).toBeCloseTo(2.6, 5);
    expect(p.y).toBeCloseTo(shadowHeight, 5);
    expect(p.z).toBeCloseTo(3.5, 5);
    const foot = Vector3.TransformCoordinates(new Vector3(2, shadowHeight, 3), m);
    expect(foot.x).toBeCloseTo(2, 5);
    expect(foot.z).toBeCloseTo(3, 5);
  });
});
