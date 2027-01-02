import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayerIdentity } from '@mp/motion-core';
import {
  FORGET_PLAYER_MS,
  keepPlayer,
  keptPlayer,
  newPlayerId,
  onPlayerReset,
  resetPlayer,
} from '../../packages/game-kit/src/player/store';
import { playerWords } from '../../packages/game-kit/src/player/words';
import { describeHint } from '../../packages/game-kit/src/body/moves';

const PLAYER: PlayerIdentity = {
  id: 'p1',
  appearance: null,
  samples: 0,
  size: 0.15,
  proportions: { shoulders: null, hips: null, legs: null },
  home: null,
};

describe('the player of this session', () => {
  beforeEach(() => resetPlayer('session_end'));

  it('is handed to the next game with the same camera only', () => {
    expect(keptPlayer('webcam', 0)).toBeNull();
    keepPlayer(PLAYER, 'webcam', true, 1000);
    expect(keptPlayer('webcam', 2000)).toBe(PLAYER);
    expect(keptPlayer('phone', 2000)).toBeNull();
    // A game that has not found anybody yet does not wipe out who was there.
    keepPlayer(null, 'webcam', false, 3000);
    expect(keptPlayer('webcam', 4000)).toBe(PLAYER);
  });

  it('is forgotten when nobody was in view for some minutes, and not before', () => {
    const heard = vi.fn();
    const stop = onPlayerReset(heard);
    keepPlayer(PLAYER, 'webcam', true, 1000);
    keepPlayer(PLAYER, 'webcam', false, 60_000);
    expect(keptPlayer('webcam', 1000 + FORGET_PLAYER_MS)).toBe(PLAYER);
    expect(keptPlayer('webcam', 1001 + FORGET_PLAYER_MS)).toBeNull();
    expect(heard.mock.calls).toEqual([['nobody_here']]);
    stop();
  });

  it('ends for an open game too when the operator or the studio says so', () => {
    const heard = vi.fn();
    const stop = onPlayerReset(heard);
    keepPlayer(PLAYER, 'webcam', true, 1000);
    resetPlayer('change_player');
    expect(keptPlayer('webcam', 1001)).toBeNull();
    stop();
    resetPlayer('session_end');
    expect(heard.mock.calls).toEqual([['change_player']]);
  });

  it('numbers players for the whole page, so two games never share an id', () => {
    expect(newPlayerId()).not.toBe(newPlayerId());
  });

  it('touches no storage', () => {
    const setItem = vi.fn();
    vi.stubGlobal('localStorage', { setItem });
    vi.stubGlobal('sessionStorage', { setItem });
    keepPlayer(PLAYER, 'webcam', true, 1);
    resetPlayer('session_end');
    expect(setItem).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('what the screen says about the player', () => {
  it('has every line in English and in Tamil', () => {
    for (const [key, line] of Object.entries(playerWords)) {
      expect(line.en, key).toMatch(/^[\x20-\x7e…]+$/);
      expect(line.ta, key).toMatch(/[\u0b80-\u0bff]/);
    }
    expect(describeHint('move_to_middle')).toBe(playerWords.toMiddle.en);
  });
});
