import { describe, expect, it } from 'vitest';
import { AimGlide } from '../../packages/game-kit/src/stage/aimGlide';

const FRAME = 1000 / 60;

/** Hand moving at `speed` px/s along x, sampled at `hz`, rendered at 60 fps for `ms`. */
function run(glide: AimGlide, speed: number, hz: number, ms: number) {
  const out: Array<{ t: number; x: number; truth: number }> = [];
  let sample = { x: 100, y: 300 };
  let nextSampleAt = 0;
  for (let t = 0; t <= ms; t += FRAME) {
    if (t >= nextSampleAt) {
      sample = { x: 100 + (speed * t) / 1000, y: 300 };
      nextSampleAt += 1000 / hz;
    }
    const p = glide.update(sample, t, FRAME)!;
    out.push({ t, x: p.x, truth: 100 + (speed * t) / 1000 });
  }
  return out;
}

describe('AimGlide', () => {
  it('moves every rendered frame between 10 Hz samples (no stair steps)', () => {
    const out = run(new AimGlide(), 600, 10, 1500).filter((o) => o.t > 300);
    const steps = out.slice(1).map((o, i) => o.x - out[i]!.x);
    // A raw 10 Hz copy moves on 1 frame in 6 and stands still on the other 5.
    const still = steps.filter((d) => Math.abs(d) < 0.5).length;
    expect(still / steps.length).toBeLessThan(0.1);
  });

  it('tracks a steady 600 px/s sweep with less lag than the raw 10 Hz samples', () => {
    const out = run(new AimGlide(), 600, 10, 1500).filter((o) => o.t > 500);
    const glideLag = out.reduce((a, o) => a + Math.abs(o.truth - o.x), 0) / out.length;
    // Raw 10 Hz samples lag 50 ms on average = 30 px at 600 px/s.
    expect(glideLag).toBeLessThan(30);
  });

  it('a still hand stays still and does not drift', () => {
    const g = new AimGlide();
    let p = g.update({ x: 400, y: 300 }, 0, FRAME)!;
    for (let t = FRAME; t < 2000; t += FRAME) p = g.update({ x: 400, y: 300 }, t, FRAME)!;
    expect(p.x).toBeCloseTo(400, 3);
    expect(p.y).toBeCloseTo(300, 3);
  });

  it('stops extrapolating when samples stop after a move', () => {
    const g = new AimGlide();
    run(g, 600, 10, 500);
    let p = { x: 0, y: 0 };
    const last = { x: 100 + 0.6 * 500, y: 300 };
    for (let t = 520; t < 1500; t += FRAME) p = g.update(last, t, FRAME)!;
    // Capped extrapolation (90 ms at 600 px/s = 54 px) then back to the last sample.
    expect(Math.abs(p.x - last.x)).toBeLessThan(2);
  });

  it('stays even when 30 Hz results arrive in bursts (parallel trackers)', () => {
    const jerk = (timed: boolean) => {
      const g = new AimGlide();
      // Captured every 33.3 ms; every second result takes 15 ms longer. Separate clock offset.
      const at = Array.from({ length: 60 }, (_, i) => (i * 1000) / 30);
      const arrive = at.map((t, i) => t + 40 + (i % 2) * 15);
      const xs: number[] = [];
      for (let t = 45; t < 1800; t += FRAME) {
        const i = arrive.filter((a) => a <= t).length - 1;
        const p = { x: 100 + 0.6 * at[i]!, y: 300 };
        xs.push(g.update(p, t, FRAME, timed ? at[i]! + 5000 : undefined)!.x);
      }
      const steps = xs.slice(1).map((x, i) => x - xs[i]!);
      const d = steps.slice(1).map((v, i) => Math.abs(v - steps[i]!));
      const late = d.slice(30);
      return late.reduce((a, b) => a + b, 0) / late.length;
    };
    expect(jerk(false)).toBeGreaterThan(1);
    expect(jerk(true)).toBeLessThan(0.3);
  });

  it('a hand that stops while samples keep coming stops too', () => {
    const g = new AimGlide();
    let p = { x: 0, y: 0 };
    for (let i = 0; i < 90; i++) {
      const s = Math.floor(i / 2);
      p = g.update({ x: 100 + Math.min(s, 20) * 20, y: 300 }, i * FRAME, FRAME, s * 2 * FRAME)!;
    }
    expect(p.x).toBeCloseTo(500, 0);
  });

  it('snaps when a hand appears and resets when it is lost', () => {
    const g = new AimGlide();
    expect(g.update({ x: 10, y: 20 }, 0, FRAME)).toEqual({ x: 10, y: 20 });
    expect(g.update(null, FRAME, FRAME)).toBeNull();
    expect(g.update({ x: 900, y: 500 }, 2 * FRAME, FRAME)).toEqual({ x: 900, y: 500 });
  });
});
