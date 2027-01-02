/** Makes rounds out of what the game page tells (hooks.ts). Pure: the clocks come in. */
import type { RoundLevel } from '../game/types';
import type { Controls, GameNotes, Smoothness } from './hooks';

export type RoundExit = 'left' | 'restarted' | 'not_seen' | 'camera_lost';
export interface Round {
  readonly game: string;
  /** ms since 1970 */
  readonly startedAt: number;
  readonly endedAt: number;
  /** Really played, without pauses. */
  readonly seconds: number;
  /** Seconds and number of its pauses, the 3-2-1 after them included. */
  readonly paused: number;
  readonly pauses: number;
  readonly score: number;
  readonly result: 'completed' | 'left';
  /** Why a round was left. */
  readonly exit: RoundExit | null;
  readonly controls: Controls;
  /** In a game that has levels. */
  readonly level: RoundLevel | null;
  /** How often nobody was seen. */
  readonly lost: number;
  /** As it was at the end of the round. */
  readonly smoothness: Smoothness | null;
}
export interface RoundListener {
  /** `nth`: of this visit to the game, from 1. */
  started(game: string, controls: Controls, level: RoundLevel | null, nth: number): void;
  ended(round: Round): void;
  loaded(game: string, ms: number): void;
  camera(game: string, controls: Controls, ms: number, failed: string | null): void;
  error(where: 'stage' | 'game' | 'page', code: string): void;
}

/** `clock`: a time that only goes forward, for lengths; `now`: the time of day. */
export function followRounds(to: RoundListener, clock: () => number, now: () => number): GameNotes {
  let at: {
    game: string;
    startedAt: number;
    playedMs: number;
    since: number | null;
    lost: number;
    pausedMs: number;
    pausedSince: number | null;
    pauses: number;
    alone: boolean;
    gone: boolean;
    controls: Controls;
    level: RoundLevel | null;
    smoothness: Smoothness | null;
  } | null = null;

  /** Rounds of the game that is open. */
  let nth = 0;
  const goOn = (): void => {
    if (!at || at.pausedSince === null) return;
    at.pausedMs += Math.max(0, clock() - at.pausedSince);
    at.pausedSince = null;
  };
  const stop = (): void => {
    if (!at || at.since === null) return;
    at.playedMs += Math.max(0, clock() - at.since);
    at.since = null;
  };
  function end(result: Round['result'], score: number, why: RoundExit = 'left'): void {
    if (!at) return;
    stop();
    goOn();
    const exit =
      result === 'completed'
        ? null
        : at.gone
          ? 'camera_lost'
          : why !== 'restarted' && at.alone
            ? 'not_seen'
            : why;
    const { game, startedAt, playedMs, pausedMs, pauses, lost, controls, level, smoothness } = at;
    at = null;
    const seconds = Math.min(7200, Math.round(playedMs / 1000));
    to.ended({
      game,
      startedAt,
      // A clock that was set right meanwhile must not make a round shorter than it was.
      endedAt: Math.max(now(), startedAt + seconds * 1000),
      seconds,
      paused: Math.min(7200, Math.round(pausedMs / 1000)),
      pauses: Math.min(1000, pauses),
      score: Number.isFinite(score) ? Math.round(score) : 0,
      result,
      exit,
      controls,
      level,
      lost,
      smoothness,
    });
  }
  return {
    loaded: (game, ms) => to.loaded(game, ms),
    camera: (game, controls, ms, failed) => to.camera(game, controls, ms, failed),
    phase(game, phase, _before, score, alone, controls, smoothness, level) {
      if (at && at.game !== game) end('left', 0);
      if (phase === 'playing') {
        if (!at) {
          at = {
            game,
            startedAt: now(),
            playedMs: 0,
            since: clock(),
            lost: 0,
            pausedMs: 0,
            pausedSince: null,
            pauses: 0,
            alone: false,
            gone: false,
            controls,
            level,
            smoothness: null,
          };
          to.started(game, controls, level, ++nth);
        } else {
          goOn();
          at.alone = at.gone = false;
          at.since ??= clock();
        }
        return;
      }
      if (!at) return;
      stop();
      if (smoothness) at.smoothness = smoothness;
      if (phase === 'paused') {
        if (at.pausedSince === null) at.pauses++;
        at.pausedSince ??= clock();
        at.alone = alone;
        if (alone) at.lost++;
      }
      if (phase === 'finished') end('completed', score);
      else if (phase === 'ready') end('left', score, 'restarted');
    },
    left(_game, score) {
      end('left', score);
      nth = 0;
    },
    cameraGone() {
      if (at) at.gone = true;
    },
    error: (where, code) => to.error(where, code),
  };
}
