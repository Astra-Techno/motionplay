/** Makes rounds out of what the game page tells (hooks.ts). Pure: the clocks come in. */
import type { RoundLevel } from '../game/types';
import type { Controls, GameNotes, Smoothness } from './hooks';

export interface Round {
  readonly game: string;
  /** ms since 1970 */
  readonly startedAt: number;
  readonly endedAt: number;
  /** Really played, without pauses. */
  readonly seconds: number;
  readonly score: number;
  readonly result: 'completed' | 'left';
  readonly controls: Controls;
  /** In a game that has levels. */
  readonly level: RoundLevel | null;
  /** How often nobody was seen. */
  readonly lost: number;
  /** As it was at the end of the round. */
  readonly smoothness: Smoothness | null;
}
export interface RoundListener {
  started(game: string, controls: Controls, level: RoundLevel | null): void;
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
    controls: Controls;
    level: RoundLevel | null;
    smoothness: Smoothness | null;
  } | null = null;

  const stop = (): void => {
    if (!at || at.since === null) return;
    at.playedMs += Math.max(0, clock() - at.since);
    at.since = null;
  };
  function end(result: Round['result'], score: number): void {
    if (!at) return;
    stop();
    const { game, startedAt, playedMs, lost, controls, level, smoothness } = at;
    at = null;
    const seconds = Math.min(7200, Math.round(playedMs / 1000));
    to.ended({
      game,
      startedAt,
      // A clock that was set right meanwhile must not make a round shorter than it was.
      endedAt: Math.max(now(), startedAt + seconds * 1000),
      seconds,
      score: Number.isFinite(score) ? Math.round(score) : 0,
      result,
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
            controls,
            level,
            smoothness: null,
          };
          to.started(game, controls, level);
        } else at.since ??= clock();
        return;
      }
      if (!at) return;
      stop();
      if (smoothness) at.smoothness = smoothness;
      if (phase === 'paused' && alone) at.lost++;
      if (phase === 'finished') end('completed', score);
      else if (phase === 'ready') end('left', score);
    },
    left: (_game, score) => end('left', score),
    error: (where, code) => to.error(where, code),
  };
}
