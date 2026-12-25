import { describe, expect, it } from 'vitest';
import {
  MOVES,
  describeHint,
  describePhase,
  moveKey,
} from '../../packages/game-kit/src/body/moves';

describe('move names', () => {
  it('gives every move its own counter', () => {
    const keys = [
      moveKey({ type: 'dodge', side: 'left' }),
      moveKey({ type: 'dodge', side: 'right' }),
      moveKey({ type: 'jump' }),
      moveKey({ type: 'duck' }),
      moveKey({ type: 'punch', hand: 'left', direction: 'forward' }),
      moveKey({ type: 'punch', hand: 'right', direction: 'up' }),
      moveKey({ type: 'kick', leg: 'left' }),
      moveKey({ type: 'kick', leg: 'right' }),
      moveKey({ type: 'swing', side: 'right', atMs: 0, power: 1 }),
    ];
    expect(keys).toEqual(MOVES.map((m) => m.key));
  });

  it('tells the player to raise a hand whenever the game waits', () => {
    for (const p of ['ready', 'paused', 'finished'] as const) {
      expect(describePhase(p)?.action).toContain('Raise one hand');
    }
    expect(describePhase('ready', true)?.action).toBe('Press Enter to start');
    expect(describePhase('playing')).toBeNull();
  });

  it('only stays quiet when all is well', () => {
    expect(describeHint('ok')).toBe('');
    for (const h of ['no_body', 'step_back', 'come_closer', 'stand_still'] as const) {
      expect(describeHint(h)).not.toBe('');
    }
  });
});
