// @vitest-environment jsdom
/** A show that looks after itself, and the small helpers of its pages. */
import { describe, expect, it, vi } from 'vitest';
import {
  ELSEWHERE_MS,
  FIRST_MS,
  HOME_MS,
  IdleReturn,
  type Place,
} from '../../packages/game-kit/src/exhibition/idleReturn';
import { withOptions } from '../../packages/game-kit/src/pages/gameLinks';
import { firstThatFits } from '../../packages/game-kit/src/pages/logo';
import { buildAgain, buildNumber, builtWell } from '../../packages/game-kit/src/pages/rebuild';

/** Seconds until the show goes on, from now. */
function until(idle: IdleReturn, place: Place): number {
  for (let s = 0; s < 1000; s++) if (idle.tick(place, true, s ? 1000 : 0) === 0) return s;
  return Infinity;
}

describe('the way back to the show', () => {
  it('is short after the app opened, longer once somebody is there', () => {
    expect(until(new IdleReturn(), 'home')).toBe(FIRST_MS / 1000);
    const idle = new IdleReturn();
    idle.tick('home', true, 3000);
    idle.touched();
    expect(until(idle, 'home')).toBe(HOME_MS / 1000);
  });

  it('waits longer where somebody reads, and after a visitor pressed Home', () => {
    expect(until(new IdleReturn(), 'elsewhere')).toBe(ELSEWHERE_MS / 1000);
    const idle = new IdleReturn();
    idle.tick('game', true, 60_000);
    expect(until(idle, 'home')).toBe(HOME_MS / 1000);
  });

  it('never happens in a game, or while the show is off', () => {
    const idle = new IdleReturn();
    expect(idle.tick('game', true, 1e9)).toBeNull();
    expect(idle.tick('home', false, 1e9)).toBeNull();
    expect(until(idle, 'home')).toBe(HOME_MS / 1000); // switched on later
  });
});

describe('small helpers', () => {
  it('the next game keeps the options of the address line', () => {
    const q = { source: 'webcam', renderer: 'webgl', graphics: 'tv', x: '1', delegate: null };
    expect(withOptions('/play/a?source=webcam', q)).toBe(
      '/play/a?source=webcam&graphics=tv&renderer=webgl',
    );
    expect(withOptions('/play/a', {})).toBe('/play/a');
  });

  it('a big logo is made smaller until it can be kept', () => {
    const draw = (side: number, quality: number) => 'x'.repeat(Math.round(side * 1000 * quality));
    expect(firstThatFits(draw, 250_000)!.length).toBe(238_000);
    expect(firstThatFits(draw, 10)).toBeNull();
  });

  it('a game that fails is built again, and the app loaded anew when that fails too', () => {
    const reload = vi.fn();
    const first = buildNumber.value;
    buildAgain(reload);
    expect([buildNumber.value, reload.mock.calls.length]).toEqual([first + 1, 0]);
    buildAgain(reload);
    expect(reload).toHaveBeenCalledTimes(1);
    builtWell();
    buildAgain(reload);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
