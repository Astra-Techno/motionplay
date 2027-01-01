// @vitest-environment jsdom
/** A game page in the show: what it tells the group's clock and the day's numbers. */
import { expect, it } from 'vitest';
import type { SessionPhase, SessionView } from '@mp/motion-core';
import { noteReport } from '../../packages/game-kit/src/game/report';
import type { GameEntry } from '../../packages/game-kit/src/game/types';
import { useShow } from '../../packages/game-kit/src/composables/useShow';
import { changeExhibition } from '../../packages/game-kit/src/exhibition/store';
import { loadTally } from '../../packages/game-kit/src/exhibition/tally';
import { groupClock } from '../../packages/game-kit/src/venue/playClock';

const view = (phase: SessionPhase, round: number): SessionView => ({
  phase,
  round,
  hold: 0,
  count: 0,
  remainingMs: Infinity,
});
const nothing = (): void => undefined;
const open = (id: string) =>
  useShow({ id, title: id, description: '' } as GameEntry, {
    phase: () => 'ready',
    muted: () => true,
    open: nothing,
    hold: nothing,
    goOn: nothing,
    rebuild: nothing,
  });
const frames = (s: ReturnType<typeof useShow>, v: SessionView, n: number): void => {
  for (let i = 0; i < n; i++) s.played(v, 100, v.phase === 'playing');
};

it('counts a group at once, each round by itself, and keeps the own score for the goodbye', () => {
  changeExhibition({ on: true, sessionMinutes: 1 });
  const show = open('skybound');
  show.phaseChanged('countdown', 'ready', 0);
  expect(groupClock().clock.running).toBe(false); // they may still step away
  show.phaseChanged('playing', 'countdown', 0);
  expect(groupClock().clock.running).toBe(true);
  expect(loadTally()[0]!.groups).toBe(1); // also when they are stopped in the very next moment
  frames(show, view('playing', 1), 100);
  show.phaseChanged('finished', 'playing', 12);
  expect(show.lastScore.value).toBe(12);
  // The next round without a countdown, as Skybound starts with the keyboard.
  show.phaseChanged('playing', 'finished', 0);
  expect(show.lastScore.value).toBeNull();
  frames(show, view('playing', 2), 50);
  show.phaseChanged('finished', 'playing', 7);
  const today = loadTally()[0]!;
  expect(today.games['skybound']).toMatchObject({ rounds: 2, seconds: 15 });
  expect(today.groups).toBe(1);
  expect(groupClock().clock.remainingMs).toBe(45_000);

  // Another game: the same group, the same time.
  const next = open('cricket');
  expect(next.view.value.mode).toBe('session');
  next.phaseChanged('playing', 'countdown', 0);
  frames(next, view('playing', 1), 450);
  expect(loadTally()[0]!.groups).toBe(1);
  // The time is over: what runs may be continued, nothing new begins.
  expect(next.startClosed('paused')).toBe(false);
  expect([next.startClosed('ready'), next.startClosed('finished')]).toEqual([true, true]);
});

it('the best of today comes from one list for each level, and practice is on none', () => {
  changeExhibition({ on: true, sessionMinutes: 1 });
  const show = open('wall-volley');
  const round = (level: 'easy' | 'normal', score: number, ended: 'done' | 'practice' = 'done') => {
    noteReport({ game: 'wall-volley', mode: 'rally', level, ended, score, stats: {}, seconds: 9 });
    return [show.place.value, show.best.value];
  };
  expect(round('easy', 90)).toEqual([1, [90]]);
  expect(round('normal', 12)).toEqual([1, [12]]);
  expect(round('normal', 20)).toEqual([1, [20, 12]]);
  expect(round('normal', 500, 'practice')).toEqual([null, [20, 12]]);
  expect(round('easy', 40)).toEqual([2, [90, 40]]);
});
