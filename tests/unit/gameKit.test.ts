import { describe, expect, it, vi } from 'vitest';
import type { BodyState } from '@mp/motion-core';
import { GameRuntime, NO_BODY, seededRandom } from '../../packages/game-kit/src/game/runtime';
import { gamesFromFolders } from '../../packages/game-kit/src/game/registry';

const OK: BodyState = { ...NO_BODY, hint: 'ok' };
const UP: BodyState = { ...OK, raised: 'right' };
const punch = {
  type: 'punch',
  hand: 'left',
  direction: 'forward',
  sequence: 1,
  timestampMs: 0,
} as const;

function run(r: GameRuntime, body: BodyState, ms: number): string {
  for (let t = 0; t < ms; t += 20) r.tick(body, 20);
  return r.getView().phase;
}
function play(r: GameRuntime): void {
  run(r, OK, 300);
  run(r, UP, 1000);
  expect(run(r, OK, 3000)).toBe('playing');
}

describe('GameRuntime', () => {
  it('a level holds for its round only: the next one says its own, or has none', () => {
    const r = new GameRuntime({ roundSeconds: 5 });
    const levels = ['hard'] as const;
    let rounds = 0;
    r.onRoundStart(() => {
      if (levels[rounds]) r.setLevel(levels[rounds]!);
      rounds++;
    });
    expect(r.level).toBeNull();
    play(r);
    expect(r.level).toBe('hard');
    run(r, OK, 6000);
    expect(r.getView().phase).toBe('finished');
    expect(r.level).toBe('hard'); // the round that ended is still told with it
    play(r);
    expect([rounds, r.level]).toEqual([2, null]);
  });

  it('runs frames and scoring only while playing, and starts each round fresh', () => {
    const r = new GameRuntime({ roundSeconds: 5 });
    const log: string[] = [];
    let frames = 0;
    r.onRoundStart(() => log.push('start'));
    r.onRoundEnd(() => log.push('end'));
    r.onFrame(() => frames++);
    r.onMove(() => r.addScore(10));
    r.move(punch);
    r.addScore(5);
    expect([r.score, frames]).toEqual([0, 0]);

    play(r);
    r.move(punch);
    expect(r.score).toBe(10);
    expect(run(r, { ...OK, hint: 'no_body' }, 1000)).toBe('paused');
    const paused = frames;
    r.move(punch);
    run(r, OK, 1000);
    expect([r.score, frames]).toEqual([10, paused]);

    play(r);
    expect(r.score).toBe(10); // continued, not restarted
    expect(run(r, OK, 5000)).toBe('finished');
    expect(r.score).toBe(10); // still shown
    expect(log).toEqual(['start', 'end']);
    play(r);
    expect(r.score).toBe(0);
    expect(log).toEqual(['start', 'end', 'start']);
  });

  it('lets a game without a time limit end itself, once', () => {
    const r = new GameRuntime({});
    const end = vi.fn();
    r.onRoundEnd(end);
    r.onMove(() => r.finish());
    play(r);
    expect(run(r, OK, 200_000)).toBe('playing');
    r.move(punch);
    expect(run(r, OK, 100)).toBe('finished');
    expect(end).toHaveBeenCalledTimes(1);
  });

  it('survives a mistake in a game and reports it once', () => {
    const onError = vi.fn();
    const r = new GameRuntime({}, { onError });
    const good = vi.fn();
    r.onFrame(() => {
      throw new Error('bug');
    });
    r.onFrame(good);
    play(r);
    run(r, OK, 1000);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(good.mock.calls.length).toBeGreaterThan(40);
  });

  it('gives frames at most 100 ms, and the same random numbers for the same seed', () => {
    const r = new GameRuntime({});
    const seen: number[] = [];
    r.onFrame((dt) => seen.push(dt));
    play(r);
    r.tick(OK, 5000);
    expect(seen.at(-1)).toBe(100);
    const a = seededRandom(7);
    const b = seededRandom(7);
    const values = Array.from({ length: 100 }, a);
    expect(values).toEqual(Array.from({ length: 100 }, b));
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
  });
});

describe('who plays', () => {
  it('tells the game about somebody new, and not about the same player again', () => {
    const r = new GameRuntime({});
    const changes: unknown[] = [];
    r.onPlayerChange((c) => changes.push(c));
    for (const id of [null, 'p1', 'p1', null, 'p1', 'p2']) r.setPlayer(id);
    expect(changes).toEqual([
      { id: 'p1', previous: null },
      { id: 'p2', previous: 'p1' },
    ]);
  });

  it('keeps score, time and the scene while it is not sure who plays', () => {
    const r = new GameRuntime({ roundSeconds: 30 }, { autoResumeMs: 1200 });
    let frames = 0;
    r.onFrame(() => frames++);
    play(r);
    r.addScore(7);
    const { remainingMs } = r.getView();
    const before = frames;
    for (let t = 0; t < 1200; t += 20) r.tick(OK, 20, true);
    expect(r.getView()).toMatchObject({ phase: 'paused', remainingMs });
    expect(frames).toBe(before);
    expect(r.score).toBe(7);
    // Sure again: after a moment in view and the countdown the same round goes on.
    expect(run(r, OK, 1200 + 3000 + 40)).toBe('playing');
    expect(r.score).toBe(7);
    expect(r.getView().round).toBe(1);
  });
});

describe('gamesFromFolders', () => {
  const load = () => Promise.resolve({ setup: () => undefined });
  it('makes one game per folder, in menu order', () => {
    const games = gamesFromFolders(
      {
        './games/zoo/info.ts': { title: 'Zoo', description: '' },
        './games/ant/info.ts': { title: 'Ant', description: '' },
        './games/first/info.ts': { title: 'Last name', description: '', order: 1 },
      },
      { './games/zoo/game.ts': load, './games/ant/game.ts': load, './games/first/game.ts': load },
    );
    expect(games.map((g) => g.id)).toEqual(['first', 'ant', 'zoo']);
  });
  it('explains a bad folder', () => {
    const info = { title: 'X', description: '' };
    expect(() => gamesFromFolders({ './games/x/info.ts': info }, {})).toThrow('no game.ts');
    expect(() => gamesFromFolders({ './games/My Game/info.ts': info }, {})).toThrow(
      'small letters',
    );
  });
});
