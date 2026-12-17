import { describe, expect, it } from 'vitest';
import { OneEuroFilter, OneEuroFilter2D } from '../src/oneEuro';
import { defaultMotionConfig } from '../src/config';
import { createRng, type Rng } from './fixtures/rng';

const P = defaultMotionConfig.aim.oneEuro;

function gauss(rng: Rng): number {
  return Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
}

describe('OneEuroFilter', () => {
  it('first sample passes through; velocity starts at 0', () => {
    const f = new OneEuroFilter(P);
    expect(f.value()).toBeNull();
    expect(f.update(123, 1000)).toBe(123);
    expect(f.velocity()).toBe(0);
  });

  it.each([15, 30])('still input converges to the value at %i Hz', (hz) => {
    const f = new OneEuroFilter(P);
    f.update(0, 0);
    let y = 0;
    for (let i = 1; i <= hz * 3; i++) y = f.update(500, (i * 1000) / hz);
    expect(y).toBeCloseTo(500, 1);
    expect(f.velocity()).toBeCloseTo(0, 1);
  });

  it('a step never overshoots and is monotonic', () => {
    const f = new OneEuroFilter(P);
    f.update(0, 0);
    let prev = 0;
    for (let i = 1; i <= 90; i++) {
      const y = f.update(100, i * 33);
      expect(y).toBeGreaterThanOrEqual(prev);
      expect(y).toBeLessThanOrEqual(100 + 1e-9);
      prev = y;
    }
  });

  it.each([15, 30])(
    'noisy still signal: output variance is far below input variance (%i Hz)',
    (hz) => {
      const f = new OneEuroFilter2D(P);
      const rng = createRng(1);
      let vIn = 0;
      let vOut = 0;
      let n = 0;
      for (let i = 0; i < 600; i++) {
        const x = 640 + 2 * gauss(rng); // 2 px sigma landmark jitter
        const o = f.update({ x, y: 360 }, (i * 1000) / hz);
        if (i >= 60) {
          vIn += (x - 640) ** 2;
          vOut += (o.x - 640) ** 2;
          n++;
        }
      }
      expect(vIn / n).toBeGreaterThan(3);
      // Measured ~0.10 at 30 Hz and ~0.19 at 15 Hz.
      expect(vOut / vIn).toBeLessThan(0.25);
    },
  );

  it.each([15, 30])('fast ramp: lag is well below the old 60 ms EMA (%i Hz)', (hz) => {
    const dt = 1000 / hz;
    const speed = 800; // px/s
    const f = new OneEuroFilter(P);
    let ema = 100;
    f.update(100, 0);
    let lagEuro = 0;
    let lagEma = 0;
    for (let i = 1; i <= hz * 2; i++) {
      const x = 100 + (speed * i * dt) / 1000;
      lagEuro = x - f.update(x, i * dt);
      ema += (x - ema) * (1 - Math.exp(-dt / 60));
      lagEma = x - ema;
    }
    // Measured ~7.5 px vs 26 px (15 Hz) / 36 px (30 Hz).
    expect(lagEuro).toBeGreaterThan(0);
    expect(lagEuro).toBeLessThan(lagEma / 2);
    expect(f.velocity()).toBeCloseTo(speed, -1);
  });

  it('ignores non-increasing timestamps and stays finite', () => {
    const f = new OneEuroFilter(P);
    f.update(0, 100);
    expect(f.update(50, 100)).toBe(0);
    expect(f.update(50, 90)).toBe(0);
    expect(Number.isFinite(f.update(50, 133))).toBe(true);
  });

  it('reset() makes the next sample pass through again', () => {
    const f = new OneEuroFilter(P);
    f.update(0, 0);
    f.update(100, 33);
    f.reset();
    expect(f.update(900, 66)).toBe(900);
    expect(f.velocity()).toBe(0);
  });
});

describe('OneEuroFilter2D', () => {
  it('filters axes independently', () => {
    const f = new OneEuroFilter2D(P);
    f.update({ x: 0, y: 50 }, 0);
    const o = f.update({ x: 100, y: 50 }, 33);
    expect(o.y).toBe(50);
    expect(o.x).toBeGreaterThan(0);
    expect(f.velocity().y).toBe(0);
    expect(f.velocity().x).toBeGreaterThan(0);
    f.reset();
    expect(f.value()).toBeNull();
  });
});
