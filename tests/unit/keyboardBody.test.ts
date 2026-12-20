import { describe, expect, it } from 'vitest';
import type { BodyEvent } from '@mp/motion-core';
import { KeyboardBody } from '../../packages/game-kit/src/input/keyboardBody';
import { GameRuntime } from '../../packages/game-kit/src/game/runtime';

function setup() {
  const moves: BodyEvent[] = [];
  const keys = new KeyboardBody((m) => moves.push(m));
  const game = new GameRuntime({ roundSeconds: 60 });
  const phase = () => game.getView().phase;
  const run = (ms: number): string => {
    for (let t = 0; t < ms; t += 20) {
      keys.update(20);
      game.tick(keys.getState(), 20);
    }
    return phase();
  };
  const tap = (code: string): void => {
    keys.press(code, phase());
    keys.release(code);
  };
  return { keys, moves, run, tap, phase };
}

describe('KeyboardBody', () => {
  it('keeps an immediate resume or replay press through the neutral hand interval', () => {
    const { run, tap } = setup();
    tap('Enter');
    expect(run(4200)).toBe('playing');
    tap('KeyP');
    expect(run(620)).toBe('paused');
    tap('Enter');
    expect(run(4500)).toBe('playing');
    // Stop within 100 ms of finishing, before the hand can re-arm by itself.
    for (let i = 0; i < 600 && run(100) === 'playing'; i++) continue;
    tap('Enter');
    expect(run(4500)).toBe('playing');
  });
  it('starts, pauses, continues and never starts by itself', () => {
    const { run, tap } = setup();
    expect(run(2000)).toBe('ready');
    tap('Enter');
    expect(run(1200)).toBe('countdown');
    expect(run(3000)).toBe('playing');
    tap('KeyP');
    expect(run(1000)).toBe('paused');
    expect(run(2000)).toBe('paused');
    tap('Space'); // also starts while waiting
    run(1200);
    expect(run(3000)).toBe('playing');
  });

  it('turns keys into moves, once per press', () => {
    const { keys, moves } = setup();
    for (const code of ['ArrowLeft', 'ArrowLeft', 'ArrowDown', 'Space', 'KeyF', 'KeyK'])
      expect(keys.press(code, 'playing')).toBe(true);
    expect(moves.map((m) => m.type)).toEqual(['dodge', 'duck', 'jump', 'punch', 'kick']);
    expect(moves.map((m) => m.sequence)).toEqual([1, 2, 3, 4, 5]);
    expect(keys.getState()).toMatchObject({ dodging: 'left', ducking: true, airborne: true });
    expect(keys.press('KeyZ', 'playing')).toBe(false);
  });

  it('holds a dodge while the key is down, the last key wins, and a jump ends by itself', () => {
    const { keys, run } = setup();
    keys.press('ArrowLeft', 'playing');
    keys.press('ArrowRight', 'playing');
    expect(keys.getState().dodging).toBe('right');
    keys.release('ArrowRight');
    expect(keys.getState().dodging).toBeNull();
    keys.press('ArrowUp', 'playing');
    expect(keys.getState().airborne).toBe(true);
    run(700); // still held: no second jump
    expect(keys.getState().airborne).toBe(false);
  });

  it('lets go of everything and waits when the window loses the keyboard', () => {
    const { keys, run, tap, phase } = setup();
    tap('Enter');
    run(1200);
    run(3000);
    keys.press('ArrowLeft', phase());
    keys.leave(phase());
    expect(keys.getState().dodging).toBeNull();
    expect(run(1000)).toBe('paused');
  });
});
