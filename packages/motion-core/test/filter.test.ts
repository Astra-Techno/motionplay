import { describe, expect, it } from 'vitest';
import { AimFilter } from '../src/tracking/filter';
import { defaultMotionConfig } from '../src/config';

const mk = (o = {}) => new AimFilter('right', { deadZonePx: 0, predictMs: 0, ...o });

describe('AimFilter (One Euro)', () => {
  it('uses config defaults (dead zone 5)', () => {
    expect(defaultMotionConfig.aim.deadZonePx).toBe(5);
    const f = new AimFilter('left');
    f.update({ x: 0, y: 0 }, 0, 1);
    expect(f.update({ x: 4, y: 0 }, 33, 1).x).toBe(0); // inside default dead zone
    expect(f.update({ x: 100, y: 0 }, 66, 1).x).toBeGreaterThan(0);
  });

  it('first sample snaps to raw', () => {
    const s = mk().update({ x: 300, y: 200 }, 1000, 1);
    expect(s).toMatchObject({ x: 300, y: 200, valid: true, handId: 'right', timestampMs: 1000 });
  });

  it('a step converges to the target without overshoot', () => {
    const f = mk();
    f.update({ x: 0, y: 0 }, 0, 1);
    let prev = 0;
    for (let i = 1; i <= 100; i++) {
      const s = f.update({ x: 100, y: 0 }, i * 33, 1);
      expect(s.x).toBeGreaterThanOrEqual(prev);
      expect(s.x).toBeLessThanOrEqual(100 + 1e-9);
      expect(s.y).toBe(0);
      prev = s.x;
    }
    expect(prev).toBeCloseTo(100, 1);
  });

  it('guards dt <= 0 (duplicate or out-of-order timestamps)', () => {
    const f = mk();
    f.update({ x: 0, y: 0 }, 100, 1);
    const same = f.update({ x: 50, y: 0 }, 100, 1);
    const back = f.update({ x: 50, y: 0 }, 90, 1);
    expect(same.x).toBe(0);
    expect(back.x).toBe(0);
    expect(back.timestampMs).toBe(100);
    expect(Number.isFinite(f.update({ x: 50, y: 0 }, 133, 1).x)).toBe(true);
  });

  it('resets (snaps) on generation change, and velocity does not leak across', () => {
    const f = new AimFilter('right', { deadZonePx: 0 });
    f.update({ x: 0, y: 0 }, 0, 1);
    for (let i = 1; i <= 20; i++) f.update({ x: i * 40, y: 0 }, i * 33, 1);
    const s = f.update({ x: 900, y: 500 }, 700, 2);
    expect(s).toMatchObject({ x: 900, y: 500 });
    expect(s.predicted).toEqual({ x: 900, y: 500 }); // fresh track: no inherited motion
  });

  it('reset() clears last position and next sample snaps', () => {
    const f = mk();
    f.update({ x: 10, y: 10 }, 0, 1);
    f.reset();
    expect(f.last()).toBeNull();
    expect(f.update({ x: 500, y: 100 }, 33, 1)).toMatchObject({ x: 500, y: 100 });
  });

  it('dead zone: output unchanged while raw stays within it, then follows smoothly', () => {
    const f = mk({ deadZonePx: 5 });
    f.update({ x: 100, y: 100 }, 0, 1);
    for (let i = 1; i <= 10; i++) {
      const s = f.update({ x: 100 + 3 * Math.sin(i), y: 100 + (4 * Math.cos(i)) / 2 }, i * 33, 1);
      expect(s.x).toBe(100);
      expect(s.y).toBe(100);
    }
    let out = 100;
    for (let i = 0; i < 12; i++) {
      const s = f.update({ x: 200, y: 100 }, 400 + i * 33, 1);
      expect(s.x).toBeGreaterThanOrEqual(out); // no backwards pop
      out = s.x;
    }
    expect(out).toBeGreaterThan(100);
    expect(out).toBeLessThanOrEqual(200);
  });

  it('config override of One Euro params changes smoothing', () => {
    const run = (beta: number): number => {
      const f = mk({ oneEuro: { beta } });
      f.update({ x: 0, y: 0 }, 0, 1);
      let x = 0;
      for (let i = 1; i <= 30; i++) x = f.update({ x: i * 30, y: 0 }, i * 33, 1).x;
      return 900 - x;
    };
    expect(run(0.1)).toBeLessThan(run(0));
  });
});
