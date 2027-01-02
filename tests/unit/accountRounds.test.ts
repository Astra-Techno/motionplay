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
import type { RoundLevel } from '../../packages/game-kit/src/game/types';
import { codeOf } from '../../packages/game-kit/src/account/errors';
import { followRounds, type Round } from '../../packages/game-kit/src/account/rounds';

function table() {
  const clock = { ms: 0, skew: 0 };
  const ended: Round[] = [];
  const started: string[] = [];
  const errors: string[] = [];
  const notes = followRounds(
    {
      started: (game, _c, level) => void started.push(level ? `${game} ${level}` : game),
      ended: (r) => void ended.push(r),
      loaded: () => undefined,
      camera: () => undefined,
      error: (where, code) => void errors.push(`${where} ${code}`),
    },
    () => clock.ms,
    () => 1_000_000 + clock.ms + clock.skew,
  );
  let before: SessionPhase = 'ready';
  const phase = (now: SessionPhase, score = 0, alone = false, level: RoundLevel | null = null) => {
    notes.phase('cricket', now, before, score, alone, 'camera', null, level);
    before = now;
  };
  return { clock, ended, started, errors, notes, phase };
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
        // The pause of a minute.
        paused: 60,
        pauses: 1,
        score: 7,
        result: 'completed',
        exit: null,
        controls: 'camera',
        level: null,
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
  it('keep the level they began with, and pass on what broke', () => {
    const t = table();
    t.phase('playing', 0, false, 'hard');
    t.notes.error('game', 'in_play');
    t.clock.ms += 5000;
    t.phase('finished', 1); // the game has forgotten it by now
    t.phase('ready');
    t.phase('playing');
    expect(t.started).toEqual(['cricket hard', 'cricket']);
    expect(t.ended[0]!.level).toBe('hard');
    expect(t.errors).toEqual(['game in_play']);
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
      gameNotes.phase('cricket', now, 'ready', 0, false, 'camera', null, null);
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
      cameraGone: () => void heard.push('camera gone'),
      error: (where, code) => void heard.push(`error ${where} ${code}`),
    });
    gameNotes.loaded('cricket', 900);
    gameNotes.camera('cricket', 'phone', 5, 'no_camera');
    gameNotes.error('stage', 'not_started');
    gameNotes.left('cricket', 0);
    listenToGames(null);
    gameNotes.left('cricket', 0);
    gameNotes.error('stage', 'not_started');
    expect(heard).toEqual([
      'loaded cricket 900',
      'camera phone no_camera',
      'error stage not_started',
      'left',
    ]);
  });
});

describe('what went wrong', () => {
  it('is a word from our own list, never what the message said', () => {
    expect(codeOf(new TypeError('Anu is not a function'))).toBe('type');
    expect(codeOf(new DOMException('full', 'QuotaExceededError'))).toBe('storage_full');
    expect(codeOf(Object.assign(new Error('x'), { name: 'anu@example.org' }))).toBe('other');
    expect(codeOf({ name: 'toString' })).toBe('other');
    for (const odd of ['a text', 7, undefined]) expect(codeOf(odd)).toBe('other');
    // Somebody left the page while something was still loading.
    expect(codeOf(new DOMException('left', 'AbortError'))).toBeNull();
  });
});

describe('why a round was left, and how often one is played again', () => {
  const exits = (t: ReturnType<typeof table>) => t.ended.map((r) => r.exit);
  it('tells the ways apart', () => {
    const t = table();
    t.phase('playing');
    t.phase('ready');
    t.phase('playing');
    t.phase('paused', 0, true);
    t.notes.left('cricket', 0);
    t.phase('playing');
    t.notes.cameraGone('cricket');
    t.phase('paused');
    t.notes.left('cricket', 0);
    // Gone and back again is no reason.
    t.phase('playing');
    t.notes.cameraGone('cricket');
    t.phase('paused');
    t.phase('playing');
    t.notes.left('cricket', 0);
    expect(exits(t)).toEqual(['restarted', 'not_seen', 'camera_lost', 'left']);
  });
  it('counts pauses, one menu at a time', () => {
    const t = table();
    t.phase('playing');
    for (const ms of [1000, 3000]) {
      t.phase('paused');
      t.clock.ms += ms;
      t.phase('playing');
    }
    t.phase('finished');
    expect([t.ended[0]!.pauses, t.ended[0]!.paused]).toEqual([2, 4]);
  });
});
