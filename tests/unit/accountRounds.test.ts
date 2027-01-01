import { describe, expect, it } from 'vitest';
import type { SessionPhase } from '@mp/motion-core';
import {
  gameNotes,
  gameOnScreen,
  gameOpened,
  listenToGames,
  openedGames,
  roundRuns,
} from '../../packages/game-kit/src/account/hooks';
import { followRounds, type Round } from '../../packages/game-kit/src/account/rounds';

function table() {
  const clock = { ms: 0, skew: 0 };
  const ended: Round[] = [];
  const started: string[] = [];
  const notes = followRounds(
    {
      started: (game) => void started.push(game),
      ended: (r) => void ended.push(r),
      loaded: () => undefined,
      camera: () => undefined,
    },
    () => clock.ms,
    () => 1_000_000 + clock.ms + clock.skew,
  );
  let before: SessionPhase = 'ready';
  const phase = (now: SessionPhase, score = 0, alone = false) => {
    notes.phase('cricket', now, before, score, alone, 'camera', null);
    before = now;
  };
  return { clock, ended, started, notes, phase };
}

describe('rounds', () => {
  it('counts what was really played, without the pauses', () => {
    const t = table();
    t.phase('countdown');
    t.phase('playing');
    t.clock.ms += 20_000;
    t.phase('paused', 3, true);
    t.clock.ms += 60_000;
    t.phase('countdown');
    t.phase('playing');
    t.clock.ms += 10_400;
    t.phase('finished', 7.4);
    expect(t.started).toEqual(['cricket']);
    expect(t.ended).toEqual([
      {
        game: 'cricket',
        startedAt: 1_000_000,
        endedAt: 1_090_400,
        seconds: 30,
        score: 7,
        result: 'completed',
        controls: 'camera',
        lost: 1,
        smoothness: null,
      },
    ]);
  });
  it('"start again" and leaving the page are a round that was left', () => {
    const t = table();
    t.phase('playing');
    t.clock.ms += 5000;
    t.phase('ready');
    t.phase('playing');
    t.clock.ms += 3000;
    t.notes.left('cricket', 2);
    t.notes.left('cricket', 2);
    expect(t.ended.map((r) => [r.result, r.seconds])).toEqual([
      ['left', 5],
      ['left', 3],
    ]);
  });
  it('a clock that is set back meanwhile does not turn a round around', () => {
    const t = table();
    t.phase('playing');
    t.clock.ms += 30_000;
    t.clock.skew = -3_600_000;
    t.phase('finished', 1);
    expect(t.ended[0]!.endedAt - t.ended[0]!.startedAt).toBe(30_000);
  });
});

describe('the game page’s notes', () => {
  it('go nowhere while nobody listens, and say when a round runs', () => {
    expect(openedGames().size).toBe(0);
    gameOpened('cricket');
    expect(openedGames().has('cricket')).toBe(true);
    expect(gameOnScreen()).toBe(true);
    const phase = (now: SessionPhase) =>
      gameNotes.phase('cricket', now, 'ready', 0, false, 'camera', null);
    const runs = (['countdown', 'playing', 'paused', 'finished', 'ready'] as const).map((p) => {
      phase(p);
      return roundRuns();
    });
    expect(runs).toEqual([true, true, true, false, false]);
    phase('playing');
    gameNotes.left('cricket', 0);
    expect([roundRuns(), gameOnScreen()]).toEqual([false, false]);
    expect(openedGames().has('cricket')).toBe(true); // its code is still in the page
  });
  it('reach who listens', () => {
    const heard: string[] = [];
    listenToGames({
      loaded: (g, ms) => void heard.push(`loaded ${g} ${ms}`),
      camera: (_g, c, _ms, failed) => void heard.push(`camera ${c} ${failed}`),
      phase: (_g, now) => void heard.push(now),
      left: () => void heard.push('left'),
    });
    gameNotes.loaded('cricket', 900);
    gameNotes.camera('cricket', 'phone', 5, 'no_camera');
    gameNotes.left('cricket', 0);
    listenToGames(null);
    gameNotes.left('cricket', 0);
    expect(heard).toEqual(['loaded cricket 900', 'camera phone no_camera', 'left']);
  });
});
