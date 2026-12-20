import { expect, it } from 'vitest';
import { Quest } from '../../apps/web/src/games/castle-smash/rules';
it('rejects locked gates, wrong attacks and repeated input', () => {
  const q = new Quest();
  expect(q.strike('heavy')).toBe('miss');
  expect(q.strike('punch')).toBeNull();
  q.tick(500);
  expect(q.turn(-1)).toBe(true);
  q.tick(500);
  expect(q.prompt).toContain('right');
  expect(q.strike('punch')).toBeNull();
  expect(q.count).toBe(0);
});
it('supports an entire seated rescue using punches and turns', () => {
  const q = new Quest();
  for (let gate = 0; gate < 4; gate++) {
    for (let n = 0; n < 16 && q.ready; n++) {
      q.strike('punch');
      q.tick(500);
    }
    expect(q.unlocked).toBe(gate + 1);
    expect(q.turn(1)).toBe(false);
    q.tick(4100);
    expect(q.turn(1)).toBe(gate < 3);
    q.tick(500);
  }
  expect(q.victory).toBe(true);
});
