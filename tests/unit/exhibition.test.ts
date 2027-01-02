import { describe, expect, it } from 'vitest';
import {
  Director,
  type DirectorAction,
  type DirectorInput,
} from '../../packages/game-kit/src/exhibition/director';
import {
  defaultExhibition,
  EXHIBITION_KEY,
  loadExhibition,
  nextGame,
  rotationOf,
  saveExhibition,
} from '../../packages/game-kit/src/exhibition/settings';
import {
  bestToday,
  clearTally,
  dayOf,
  loadTally,
  noteGroup,
  noteRound,
  TALLY_KEY,
} from '../../packages/game-kit/src/exhibition/tally';
import { GRACE_MS, PlayClock } from '../../packages/game-kit/src/venue/clock';

const memory = (seed: Record<string, string> = {}) => {
  const data = new Map(Object.entries(seed));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
};

const rules = { demoSeconds: 40, sessionMinutes: 2, resetSeconds: 10 };
const nobody: DirectorInput = { phase: 'ready', present: false, starting: false };

/**
 * Runs for `seconds` in steps of 100 ms; the actions that came, with their time. The page feeds the
 * group's clock with every frame really played.
 */
function run(
  d: Director,
  input: DirectorInput,
  seconds: number,
  clock?: PlayClock,
): [number, DirectorAction][] {
  const out: [number, DirectorAction][] = [];
  for (let t = 100; t <= seconds * 1000; t += 100) {
    clock?.tick(100, input.phase === 'playing');
    const a = d.update(input, 100);
    if (a !== 'none') out.push([t / 1000, a]);
  }
  return out;
}

describe('exhibition director', () => {
  it('shows the next game while nobody comes', () => {
    const d = new Director(() => rules, new PlayClock());
    expect(run(d, nobody, 90)).toEqual([
      [40, 'next_game'],
      [80, 'next_game'],
    ]);
  });

  it('people standing around keep a game longer, not for ever', () => {
    const d = new Director(() => rules, new PlayClock());
    expect(run(d, { ...nobody, present: true }, 100)).toEqual([[80, 'next_game']]);
  });

  it('never changes the game under somebody who is about to start', () => {
    const d = new Director(() => rules, new PlayClock());
    expect(run(d, { ...nobody, present: true, starting: true }, 300)).toEqual([]);
  });

  it('never cuts a round, however long it takes', () => {
    const d = new Director(() => rules, new PlayClock());
    expect(run(d, { phase: 'playing', present: true, starting: false }, 1200)).toEqual([]);
    // Lost for a while in the middle of a round: still theirs.
    expect(run(d, { phase: 'playing', present: false, starting: false }, 60)).toEqual([]);
    expect(d.view().mode).toBe('session');
  });

  it('lets the result stand before it asks the next group in', () => {
    const clock = new PlayClock();
    const d = new Director(() => rules, clock);
    const finished: DirectorInput = { phase: 'finished', present: true, starting: false };
    run(d, { ...finished, phase: 'playing' }, 130, clock);
    expect(d.view()).toMatchObject({ mode: 'session', closing: true });
    run(d, finished, 5.5, clock);
    expect(d.view().mode).toBe('session'); // they are still reading how they did
    run(d, finished, 1, clock);
    expect(d.view().mode).toBe('goodbye');
    expect(run(d, finished, 9, clock)).toEqual([[7.5, 'fresh_start']]);
    expect(d.view().mode).toBe('attract');
    expect(clock.running).toBe(false);
  });

  it('a new page goes on with the same group and its time, and does not count it again', () => {
    const clock = new PlayClock();
    const playing: DirectorInput = { phase: 'playing', present: true, starting: false };
    run(new Director(() => rules, clock), playing, 100, clock);
    const next = new Director(() => rules, clock); // another game, or a reload
    expect(next.view()).toMatchObject({ mode: 'session', groups: 0, closing: false });
    run(next, playing, 30, clock);
    expect(next.view()).toMatchObject({ mode: 'session', groups: 0, closing: true });
  });

  it('results, pauses and a lost player cost a group nothing', () => {
    const clock = new PlayClock();
    const d = new Director(() => rules, clock);
    run(d, { phase: 'playing', present: true, starting: false }, 60, clock);
    run(d, { phase: 'paused', present: true, starting: false }, 300, clock);
    run(d, { phase: 'finished', present: true, starting: false }, 60, clock);
    expect(clock.remainingMs).toBeCloseTo(60_000, -3);
    expect(d.view().mode).toBe('session');
  });

  it('a group that only stands there makes room in the end', () => {
    const clock = new PlayClock();
    const d = new Director(() => rules, clock);
    run(d, { phase: 'playing', present: true, starting: false }, 10, clock);
    run(d, { phase: 'finished', present: true, starting: false }, 89, clock);
    expect(d.view().mode).toBe('session');
    run(d, { phase: 'finished', present: true, starting: false }, 2, clock);
    expect(d.view().mode).toBe('goodbye');
  });

  it('somebody who steps away during the 3-2-1 was no group', () => {
    const d = new Director(() => rules, new PlayClock());
    run(d, { phase: 'countdown', present: true, starting: false }, 2);
    run(d, nobody, 1);
    expect(d.view()).toMatchObject({ mode: 'attract', groups: 0 });
  });

  it('ends a round without an end of its own long after the time, at a calm moment only', () => {
    const clock = new PlayClock();
    const d = new Director(() => rules, clock);
    const playing: DirectorInput = { phase: 'playing', present: true, starting: false };
    expect(run(d, playing, 120 + GRACE_MS / 1000 + 60, clock)).toEqual([]); // in mid-jump
    expect(run(d, { ...playing, mayEnd: true }, 0.1, clock)).toEqual([[0.1, 'end_round']]);
  });

  it('a camera that is still starting says nothing about who is there', () => {
    const clock = new PlayClock();
    clock.start(60_000);
    const d = new Director(() => rules, clock);
    expect(run(d, { ...nobody, blind: true }, 60, clock)).toEqual([]);
    expect(run(d, nobody, 11, clock)).toEqual([[10, 'fresh_start']]);
  });

  it('a group within its time may play again', () => {
    const d = new Director(() => rules, new PlayClock());
    run(d, { phase: 'playing', present: true, starting: false }, 50);
    expect(run(d, { phase: 'finished', present: true, starting: false }, 20)).toEqual([]);
    run(d, { phase: 'playing', present: true, starting: false }, 5);
    expect(d.view()).toMatchObject({ mode: 'session', groups: 1 });
  });

  it('gives the game to the next visitor when a player walks away', () => {
    const d = new Director(() => rules, new PlayClock());
    run(d, { phase: 'playing', present: true, starting: false }, 20);
    expect(run(d, { phase: 'paused', present: false, starting: false }, 5)).toEqual([]);
    expect(d.view().resetIn).toBe(5);
    // Back in time: nothing is lost.
    run(d, { phase: 'paused', present: true, starting: false }, 1);
    expect(d.view().resetIn).toBeNull();
    expect(run(d, { phase: 'paused', present: false, starting: false }, 11)).toEqual([
      [10, 'fresh_start'],
    ]);
    run(d, { phase: 'playing', present: true, starting: false }, 1);
    expect(d.view().groups).toBe(2);
  });

  it('0 switches off the change of games and the time limit', () => {
    const d = new Director(
      () => ({ ...rules, demoSeconds: 0, sessionMinutes: 0 }),
      new PlayClock(),
    );
    expect(run(d, nobody, 900)).toEqual([]);
    run(d, { phase: 'playing', present: true, starting: false }, 900);
    run(d, { phase: 'finished', present: true, starting: false }, 5);
    expect(d.view().mode).toBe('session');
  });
});

describe('exhibition settings', () => {
  it('starts safe: off, and no bat in a full hall', () => {
    const s = loadExhibition(memory());
    expect(s).toEqual(defaultExhibition);
    expect(s.on).toBe(false);
    expect(s.allowBat).toBe(false);
  });

  it('keeps the good parts of settings that were damaged', () => {
    const s = loadExhibition(
      memory({
        [EXHIBITION_KEY]: JSON.stringify({
          on: true,
          eventName: 'Expo',
          demoSeconds: -4,
          logo: 'https://example.com/x.png',
          games: ['cricket'],
        }),
      }),
    );
    expect(s).toMatchObject({ on: true, eventName: 'Expo', demoSeconds: 45, logo: null });
    expect(loadExhibition(memory({ [EXHIBITION_KEY]: '{broken' }))).toEqual(defaultExhibition);
  });

  it('says so when a setting cannot be kept', () => {
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(saveExhibition(defaultExhibition, full)).toBe(false);
    expect(saveExhibition(defaultExhibition, memory())).toBe(true);
  });

  it('takes the chosen games in turn, and all of them when none is chosen', () => {
    const all = ['a', 'b', 'c'];
    expect(rotationOf({ games: [] }, all)).toEqual(all);
    expect(rotationOf({ games: ['c', 'gone', 'a'] }, all)).toEqual(['c', 'a']);
    expect(nextGame(['c', 'a'], 'c')).toBe('a');
    expect(nextGame(['c', 'a'], 'a')).toBe('c');
    expect(nextGame(['c', 'a'], 'b')).toBe('c');
    expect(nextGame(['a'], 'a')).toBe('a');
  });
});

describe('exhibition tally', () => {
  const noon = new Date(2027, 0, 8, 12).getTime();

  it('counts groups and rounds and keeps the best scores of the day', () => {
    const m = memory();
    noteGroup(noon, m);
    expect(noteRound('cricket', 14, 60, noon, m)).toBe(1);
    expect(noteRound('cricket', 22, 60, noon, m)).toBe(1);
    expect(noteRound('cricket', 18, 60, noon, m)).toBe(2);
    expect(noteRound('cricket', 0, 60, noon, m)).toBeNull();
    for (const s of [30, 31, 32]) noteRound('cricket', s, 10, noon, m);
    expect(noteRound('cricket', 3, 10, noon, m)).toBeNull();
    expect(bestToday('cricket', noon, m)).toEqual([32, 31, 30, 22, 18]);
    const [today] = loadTally(m);
    expect(today).toMatchObject({ day: '2027-01-08', groups: 1 });
    expect(today!.games['cricket']).toMatchObject({ rounds: 8, seconds: 280 });
  });

  it('starts a new board every day and forgets days after two weeks', () => {
    const m = memory();
    for (let d = 0; d < 20; d++) noteRound('a', 10 + d, 5, noon + d * 86_400_000, m);
    expect(loadTally(m)).toHaveLength(14);
    expect(bestToday('a', noon + 19 * 86_400_000, m)).toEqual([29]);
    clearTally(m);
    expect(loadTally(m)).toEqual([]);
  });

  it('keeps numbers only', () => {
    const m = memory();
    noteGroup(noon, m);
    noteRound('a', 7, 5, noon, m);
    expect(JSON.parse(m.data.get(TALLY_KEY)!)).toEqual([
      { day: dayOf(noon), groups: 1, games: { a: { rounds: 1, seconds: 5, best: [7] } } },
    ]);
  });
});
