/** Where a ball goes: to the side the player swung to, whatever the timing (owner report 2026-12-29). */
import { describe, expect, it } from 'vitest';
import {
  contactMs,
  Over,
  play,
  type OverEvents,
  type SwingIn,
} from '../../apps/web/src/games/cricket/over';
import type { StrokeName } from '../../apps/web/src/games/cricket/strokes';

const sides = ['right', 'left'] as const;
const from = { x: 0.4, y: 1, z: 1 };

/** One ball met with this swing; degrees to the right of straight, and what the batter was told. */
function ball(side: 'right' | 'left', swing: Partial<SwingIn>, off = 0) {
  const told: [number | null, StrokeName | null][] = [];
  const events: OverEvents = { swing: (_, inMs, stroke) => told.push([inMs, stroke]) };
  const over = new Over({ delay: 0, side, pace: 'slow' }, events);
  while (over.phase !== 'flight') over.advance(16);
  while (over.clock < over.arrival + off) over.advance(16);
  over.swing({ at: over.arrival + off, side, path: '', power: () => 0.9, ...swing });
  while (over.phase === 'flight') over.advance(16);
  return { turn: over.shot!.turn, told, result: over.results[0]! };
}

describe('where the ball goes', () => {
  it('follows the swing to the left, to the right and straight, early, on time and late', () => {
    for (const side of sides) {
      const left = side === 'right' ? 'pull' : 'cut';
      const right = side === 'right' ? 'cut' : 'pull';
      for (const off of [-contactMs + 1, -200, -60, 0, 60, 200, contactMs - 1])
        for (const power of [0.05, 0.3, 0.9]) {
          const turn = (stroke: StrokeName) => play(off, power, from, side, stroke).shot.turn;
          const what = `${side} off ${off} power ${power}`;
          expect(turn(left), what).toBeLessThan(-10);
          expect(turn(right), what).toBeGreaterThan(10);
          expect(Math.abs(turn('drive')), what).toBeLessThan(18);
        }
    }
  });

  it('still goes by the timing when the way of the swing is not known', () => {
    for (const side of sides) {
      const m = side === 'right' ? 1 : -1;
      expect(ball(side, {}, -200).turn * m).toBeLessThan(-20);
      expect(ball(side, {}, 200).turn * m).toBeGreaterThan(20);
    }
  });

  it('asks again until the ball is met, and the batter changes his stroke once', () => {
    let asked = 0;
    const { turn, told, result } = ball('right', {
      stroke: () => (++asked > 3 ? 'pull' : 'drive'),
    });
    expect(result.stroke).toBe('pull');
    expect(turn).toBeLessThan(-10);
    expect(told.map(([, stroke]) => stroke)).toEqual(['drive', 'pull']);
    expect(told[1]![0]).toBeLessThan(told[0]![0]!);
    expect(told[1]![0]).toBeGreaterThan(30);
  });

  it('keeps left on the left when the swing was read for the other hand', () => {
    // Read as a right-hander's pull, to the left, while a left-hander stands on the screen.
    const { turn, result } = ball('left', { side: 'right', stroke: () => 'pull' });
    expect(turn).toBeLessThan(-10);
    expect(result.stroke).toBe('cut');
  });
});
