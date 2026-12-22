import { describe, expect, it } from 'vitest';
import { RemoteClock } from '../src/tracking/remoteClock';

describe('RemoteClock', () => {
  it('rejects an old queue even after the offset window expired without advancing live time', () => {
    const clock = new RemoteClock({ windowMs: 1000 });
    expect(clock.mapIfFresh(100, 1100, 120)).toBe(1100);
    expect(clock.mapIfFresh(140, 1260, 120)).toBe(1140);
    expect(clock.mapIfFresh(180, 4300, 120)).toBeNull();
    expect(clock.mapIfFresh(220, 4301, 120)).toBeNull();
    expect(clock.getJitterMs()).toBeGreaterThan(0);
    expect(clock.mapIfFresh(3302, 4302, 120)).toBe(4302);
  });

  it('keeps the phone frame spacing whatever the network delay did', () => {
    const clock = new RemoteClock();
    // Phone frames every 33 ms; delays of 40, 90, 45, 120, 41 ms on a clock 5000 ms ahead.
    const delays = [40, 90, 45, 120, 41];
    const mapped = delays.map((d, i) => clock.map(i * 33, 5000 + i * 33 + d));
    // After the first message, steps are the real 33 ms (the fastest message sets the offset).
    for (let i = 2; i < mapped.length; i++) {
      expect(mapped[i]! - mapped[i - 1]!).toBeCloseTo(33, 5);
    }
    // Never later than the arrival.
    delays.forEach((d, i) => expect(mapped[i]!).toBeLessThanOrEqual(5000 + i * 33 + d));
  });

  it('adopts a faster route at once and forgets old ones after the window', () => {
    const clock = new RemoteClock({ windowMs: 1000 });
    expect(clock.map(0, 100)).toBe(100); // offset 100
    expect(clock.map(100, 150)).toBe(150); // offset 50: a faster route, used at once
    expect(clock.map(133, 263)).toBe(183); // a slow message keeps the 33 ms step
    // The fast message ages out; later messages all take 80 ms.
    let last = 0;
    for (let t = 200; t <= 3000; t += 20) last = clock.map(t, t + 80);
    expect(last).toBe(3000 + 80);
  });

  it('is strictly increasing, also when the phone clock jumps back (page reload)', () => {
    const clock = new RemoteClock();
    const a = clock.map(50_000, 1000);
    const b = clock.map(10, 1010); // the phone restarted: a new, unrelated clock
    const c = clock.map(43, 1043);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    expect(c).toBeLessThanOrEqual(1043);
  });

  it('reports the average extra delay as jitter', () => {
    const clock = new RemoteClock();
    clock.map(0, 100);
    clock.map(33, 133 + 30);
    clock.map(66, 166);
    expect(clock.getJitterMs()).toBeCloseTo(10, 5);
    clock.reset();
    expect(clock.getJitterMs()).toBe(0);
  });
});
