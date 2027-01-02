import { describe, expect, it } from 'vitest';
import { SHOW_SECONDS, slideAt, timeSign } from '../../packages/game-kit/src/venue/attract';
import {
  boardRows,
  boardsOf,
  clearBoards,
  forgetAliases,
  noteBoard,
  weekOf,
} from '../../packages/game-kit/src/venue/boards';
import { createComfort, suitsWishes } from '../../packages/game-kit/src/venue/comfort';
import { HandPick, HOLD_MS, REMOTE_MS, WALK_MS } from '../../packages/game-kit/src/venue/handPick';
import { forgetMoments, momentsOf, noteMoment } from '../../packages/game-kit/src/venue/moments';

const memory = () => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
};
// 2026-12-30 is a Wednesday; its week runs from Monday 28 December to Sunday 3 January.
const wednesday = new Date(2026, 11, 30, 18, 0).getTime();
const DAY = 86_400_000;
const volley = { game: 'wall-volley', mode: 'rally', level: 'normal' };

describe('the boards of a studio', () => {
  it('keep one list for each game, mode and level, for the day and for the week', () => {
    const s = memory();
    const note = (score: number, alias: string, at = wednesday, of = volley) =>
      noteBoard({ ...of, score, ended: 'done' }, alias, at, s);
    expect(note(10, 'Anu')).toEqual({ day: 1, week: 1 });
    expect(note(30, 'Ravi', wednesday - 2 * DAY)).toEqual({ day: 1, week: 1 }); // Monday
    expect(note(99, 'Old', wednesday - 3 * DAY)).toEqual({ day: 1, week: 1 }); // last Sunday
    expect(note(20, 'Bala', wednesday + 1)).toEqual({ day: 1, week: 2 });
    expect(note(500, 'Easy', wednesday, { ...volley, level: 'easy' })).toEqual({ day: 1, week: 1 });
    const names = (span: 'day' | 'week', at = wednesday) =>
      boardRows(volley, span, at, s).map((r) => r.alias);
    expect(names('day')).toEqual(['Bala', 'Anu']);
    expect(names('week')).toEqual(['Ravi', 'Bala', 'Anu']);
    expect(names('week', wednesday + 5 * DAY)).toEqual([]); // the next Monday begins empty
    expect(boardsOf('wall-volley', 'day', wednesday, s)).toHaveLength(2);
  });

  it('never take practice, broken-off rounds or nothing at all', () => {
    const s = memory();
    for (const [score, ended] of [
      [50, 'practice'],
      [50, 'left'],
      [0, 'done'],
    ] as const)
      expect(noteBoard({ ...volley, score, ended }, 'A', wednesday, s)).toEqual({
        day: null,
        week: null,
      });
    expect(boardRows(volley, 'week', wednesday, s)).toEqual([]);
    expect(noteBoard({ ...volley, score: 3, ended: 'failed' }, 'A', wednesday, s).day).toBe(1);
  });

  it('give a tie to whoever was first, keep five, and know when a score is not among them', () => {
    const s = memory();
    for (let i = 0; i < 5; i++)
      noteBoard({ ...volley, score: 10, ended: 'done' }, `p${i}`, wednesday + i, s);
    expect(noteBoard({ ...volley, score: 10, ended: 'done' }, 'late', wednesday + 9, s).day).toBe(
      null,
    );
    expect(boardRows(volley, 'day', wednesday, s).map((r) => r.alias)).toEqual([
      'p0',
      'p1',
      'p2',
      'p3',
      'p4',
    ]);
  });

  it('forget everybody, and live with a damaged storage', () => {
    const s = memory();
    noteBoard({ ...volley, score: 10, ended: 'done' }, 'Anu', wednesday, s);
    clearBoards(s);
    expect([...s.data.values()].join()).not.toContain('Anu');
    expect(boardRows(volley, 'week', wednesday, s)).toEqual([]);
    s.data.set('motionplay.boards.v1', '[{"day":"x"},{"day":"2026-12-30","lists":[{"rows":7}]}]');
    expect(boardRows(volley, 'day', wednesday, s)).toEqual([]);
  });

  it('loses the names alone, where names are deleted', () => {
    const s = memory();
    noteBoard({ ...volley, score: 9, ended: 'done' }, 'Kite', wednesday - DAY, s);
    noteBoard({ ...volley, score: 7, ended: 'done' }, 'Fox', wednesday, s);
    forgetAliases((r) => r.at < wednesday, s);
    expect(boardRows(volley, 'week', wednesday, s).map((r) => [r.score, r.alias])).toEqual([
      [9, ''],
      [7, 'Fox'],
    ]);
    expect([...s.data.values()].join()).not.toContain('Kite');
  });

  it('a week goes over the end of a year', () => {
    expect(weekOf(wednesday)[0]).toBe('2026-12-28');
    expect(weekOf(new Date(2027, 0, 3).getTime())).toEqual(weekOf(wednesday));
  });
});

it('the best moments belong to one session', () => {
  const s = memory();
  const none = { day: null, week: null };
  noteMoment('a', { game: 'cricket', score: 20, ended: 'done' }, { day: 3, week: 7 }, s);
  noteMoment('a', { game: 'cricket', score: 12, ended: 'done' }, { day: 5, week: 2 }, s);
  noteMoment('a', { game: 'skybound', score: 99, ended: 'practice' }, none, s);
  expect(momentsOf('a', s)).toEqual([
    { game: 'cricket', score: 20, day: 3, week: 2 },
    { game: 'skybound', score: 0, day: null, week: null },
  ]);
  expect(momentsOf('b', s)).toEqual([]);
  forgetMoments(s);
  expect(momentsOf('a', s)).toEqual([]);
});

describe('comfort', () => {
  it('goes with the session: a reload keeps it, the next visitor starts from nothing', () => {
    const s = memory();
    let style: object = {};
    const a = createComfort((w) => (style = w), s);
    a.take('s1');
    a.change({ noJump: true });
    expect(style).toMatchObject({ noJump: true, seated: false });
    const b = createComfort((w) => (style = w), s); // after a reload
    b.take('s1');
    expect(b.state.noJump).toBe(true);
    b.take('s2');
    expect(style).toMatchObject({ noJump: false });
    b.change({ seated: true });
    b.leave();
    expect(style).toMatchObject({ seated: false });
    b.take('s2');
    expect(b.state.seated).toBe(false);
  });

  it('offers only games that promise to do without', () => {
    const wishes = { noJump: false, noSquat: false, seated: false, slower: false };
    expect(suitsWishes({}, wishes)).toBe(true);
    expect(suitsWishes({}, { ...wishes, noJump: true })).toBe(false);
    expect(suitsWishes({ suits: ['noJump'] }, { ...wishes, noJump: true })).toBe(true);
    expect(suitsWishes({ suits: ['noJump'] }, { ...wishes, noJump: true, seated: true })).toBe(
      false,
    );
  });
});

describe('choosing with a raised hand', () => {
  const run = (p: HandPick, hand: boolean | null, ms: number, cards = 3): number | null => {
    let got: number | null = null;
    for (let t = 0; t < ms; t += 50) got = p.update({ cards, hand }, 50) ?? got;
    return got;
  };
  it('the bright card walks by itself, and a hand stops and takes it', () => {
    const p = new HandPick();
    run(p, false, WALK_MS + 500);
    expect(p.index).toBe(1);
    expect(run(p, true, HOLD_MS - 100)).toBeNull();
    expect(p.hold).toBeGreaterThan(0.8);
    expect(run(p, true, 150)).toBe(1);
    // The same hand, still up, chooses nothing more.
    expect(run(p, true, 5000)).toBeNull();
  });
  it('a hand that was up before must come down first, and a short gap is no end', () => {
    const p = new HandPick();
    expect(run(p, true, 3000)).toBeNull();
    run(p, false, 500);
    run(p, true, 600);
    run(p, null, 200);
    expect(run(p, true, 600)).toBe(0);
  });
  it('whoever uses the remote is not overtaken', () => {
    const p = new HandPick();
    p.move(2);
    run(p, null, REMOTE_MS - 500);
    expect(p.index).toBe(2);
    run(p, null, WALK_MS + 1000);
    expect(p.index).toBe(0);
  });
});

describe('the big screen', () => {
  it('shows every slide in one turn, and the game in place of an empty one', () => {
    const all = Array.from({ length: SHOW_SECONDS }, (_, i) => slideAt(i));
    expect([...new Set(all)].sort()).toEqual(['best', 'game', 'how', 'safe', 'studio']);
    expect(slideAt(SHOW_SECONDS)).toBe(slideAt(0));
    expect(Array.from({ length: SHOW_SECONDS }, (_, i) => slideAt(i, ['best']))).not.toContain(
      'best',
    );
  });
  it("the day's challenge only where the studio wants it, in the time of the game's show", () => {
    const turn = (today: boolean) =>
      Array.from({ length: SHOW_SECONDS }, (_, i) => slideAt(i, [], today));
    expect(turn(false)).not.toContain('today');
    expect(turn(true).filter((s) => s === 'today')).toHaveLength(8);
    expect(turn(true).filter((s) => s !== 'today' && s !== 'game')).toEqual(
      turn(false).filter((s) => s !== 'game'),
    );
  });
  it('the time changes its look at two minutes and at one', () => {
    const min = (n: number) => `${n} min`;
    const at = (s: number) => Object.values(timeSign(s, min));
    expect(at(600)).toEqual(['10 min', 'calm']);
    expect(at(121)).toEqual(['3 min', 'calm']);
    expect(at(120)).toEqual(['2:00', 'two']);
    expect(at(61)).toEqual(['1:01', 'two']);
    expect(at(60)).toEqual(['1:00', 'one']);
    expect(at(5)).toEqual(['0:05', 'one']);
    expect(at(0)).toEqual(['0:00', 'over']);
  });
});
