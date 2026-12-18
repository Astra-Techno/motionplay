import { expect, it } from 'vitest';
import { Round, adventure } from '../../apps/web/src/games/jungle-guardians/rules';
it('awards a prompt only once and breaks a streak on a miss', () => {
  const r = new Round(adventure(() => 0));
  expect(r.act('right')).toBe(0);
  expect(r.act('left')).toBe(10);
  expect(r.act('left')).toBe(0);
  r.tick(4000);
  expect(r.act('right')).toBe(12);
  r.tick(4000);
  r.tick(4000);
  expect(r.streak).toBe(0);
});
it('fits one treasure and the finale into 90 seconds', () => {
  const r = new Round(adventure(() => 0.99));
  expect(r.steps.filter((s) => s.bonus)).toHaveLength(1);
  expect(r.steps.reduce((sum, s) => sum + s.duration, 0)).toBe(85600);
  for (const s of r.steps) {
    expect(r.act(s.action)).toBeGreaterThanOrEqual(s.bonus ? 50 : 10);
    r.tick(s.duration);
  }
  expect(r.current).toBeUndefined();
  expect(r.act('left')).toBe(0);
});
