import { describe, expect, it } from 'vitest';
import { predictAhead } from '../src/predict';
import { defaultMotionConfig } from '../src/config';
import { AimFilter } from '../src/tracking/filter';
import { createRng, type Rng } from './fixtures/rng';

const A = defaultMotionConfig.aim;
const pos = { x: 600, y: 300 };

function gauss(rng: Rng): number {
  return Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
}

describe('predictAhead', () => {
  it('defaults: 35 ms look-ahead, 40 px cap', () => {
    expect(A.predictMs).toBe(35);
    expect(A.predictMaxPx).toBe(40);
  });

  it('a still hand does not drift (below threshold -> exactly the position)', () => {
    expect(predictAhead(pos, { x: 0, y: 0 }, A)).toEqual(pos);
    expect(predictAhead(pos, { x: A.predictMinSpeedPxPerS, y: 0 }, A)).toEqual(pos);
    expect(predictAhead(pos, { x: 30, y: -30 }, A)).toEqual(pos);
  });

  it('predicts v * predictMs at moderate speed (past the ramp)', () => {
    const p = predictAhead(pos, { x: 400, y: 0 }, A);
    expect(p.x).toBeCloseTo(600 + 400 * 0.035, 9);
    expect(p.y).toBe(300);
  });

  it('is capped at predictMaxPx however fast the hand moves', () => {
    for (const v of [1500, 5000, 50_000]) {
      const p = predictAhead(pos, { x: v * 0.6, y: v * 0.8 }, A);
      expect(Math.hypot(p.x - pos.x, p.y - pos.y)).toBeCloseTo(A.predictMaxPx, 9);
    }
  });

  it('ramps in with no jump at the threshold', () => {
    const lo = predictAhead(pos, { x: A.predictMinSpeedPxPerS + 0.01, y: 0 }, A);
    expect(lo.x - pos.x).toBeLessThan(0.01);
    const mid = predictAhead(pos, { x: A.predictMinSpeedPxPerS * 1.5, y: 0 }, A);
    expect(mid.x - pos.x).toBeGreaterThan(lo.x - pos.x);
  });

  it('predictMs 0 disables, and the result stays inside the arena', () => {
    expect(predictAhead(pos, { x: 900, y: 0 }, { ...A, predictMs: 0 })).toEqual(pos);
    const edge = predictAhead({ x: 1279, y: 719 }, { x: 900, y: 900 }, A);
    expect(edge).toEqual({ x: 1280, y: 720 });
  });
});

describe('prediction through AimFilter', () => {
  // Ramp stays inside the 1280 px arena (the prediction is clamped to it).
  const run = (aim: Partial<typeof A>, speed: number, hz = 30) => {
    const dt = 1000 / hz;
    const f = new AimFilter('right', { deadZonePx: 0, ...aim });
    let x = 0;
    let s = f.update({ x: 100, y: 200 }, 0, 1);
    const steps = Math.round((hz * 900) / speed);
    for (let i = 1; i <= steps; i++) {
      x = 100 + (speed * i * dt) / 1000;
      s = f.update({ x, y: 200 }, i * dt, 1);
    }
    return { raw: x, s };
  };

  it('steady motion: tracks where the hand is after the pipeline latency, far better than the filtered position', () => {
    // The camera sample is ~predictMs old by the time it is drawn, so the hand has
    // really moved v * predictMs further: that is the position we want to hit.
    const speed = 800;
    for (const hz of [15, 30]) {
      const { raw, s } = run({}, speed, hz);
      const truth = raw + (speed * A.predictMs) / 1000;
      const errFiltered = Math.abs(truth - s.x);
      const errPredicted = Math.abs(truth - (s.predicted?.x ?? NaN));
      expect(errFiltered).toBeGreaterThan(30);
      expect(errPredicted).toBeLessThan(errFiltered / 2);
    }
  });

  it('noisy still hand never drifts: prediction stays within 1.5 px of the position', () => {
    const rng = createRng(7);
    const f = new AimFilter('left');
    let worst = 0;
    for (let i = 0; i < 900; i++) {
      const s = f.update({ x: 640 + 2 * gauss(rng), y: 360 + 2 * gauss(rng) }, i * 33.3, 1);
      worst = Math.max(worst, Math.hypot((s.predicted?.x ?? 0) - s.x, (s.predicted?.y ?? 0) - s.y));
    }
    expect(worst).toBeLessThan(1.5);
  });

  it('predicted is absent when predictMs is 0, and offset never exceeds the cap', () => {
    expect(run({ predictMs: 0 }, 800).s.predicted).toBeUndefined();
    const { s } = run({}, 6000);
    expect(
      Math.hypot((s.predicted?.x ?? 0) - s.x, (s.predicted?.y ?? 0) - s.y),
    ).toBeLessThanOrEqual(A.predictMaxPx + 1e-9);
  });
});
