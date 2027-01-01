import { describe, expect, it } from 'vitest';
import {
  coinSamples,
  coinSeconds,
  coinWavBytes,
  shaftRays,
} from '../../apps/web/src/games/skybound/optimise';
import { Fireworks, seeded } from '../../apps/web/src/games/skybound/fireworks';

/** Dominant frequency of a slice, by a coarse DFT scan. */
function dominantHz(samples: Float32Array, sampleRate: number, from: number, to: number): number {
  let bestHz = 0;
  let bestPower = -1;
  for (let hz = 400; hz <= 3000; hz += 4) {
    let re = 0;
    let im = 0;
    for (let i = from; i < to; i++) {
      const phase = (2 * Math.PI * hz * i) / sampleRate;
      re += (samples[i] ?? 0) * Math.cos(phase);
      im += (samples[i] ?? 0) * Math.sin(phase);
    }
    const power = re * re + im * im;
    if (power > bestPower) {
      bestPower = power;
      bestHz = hz;
    }
  }
  return bestHz;
}

describe('synthesised coin', () => {
  it('keeps the recording’s length, peak and two notes', () => {
    const rate = 22050;
    const samples = coinSamples(rate);
    expect(samples.length).toBe(Math.ceil(coinSeconds * rate));
    const peak = Math.max(...samples.map((v) => Math.abs(v)));
    // The shipped coin.wav peaked at 0.36; the mix expects that level.
    expect(peak).toBeGreaterThan(0.3);
    expect(peak).toBeLessThan(0.42);
    // B5 first, then E6, as measured from the recording.
    expect(dominantHz(samples, rate, 0, Math.floor(0.07 * rate))).toBeCloseTo(988, -1);
    expect(dominantHz(samples, rate, Math.floor(0.09 * rate), Math.floor(0.16 * rate))).toBeCloseTo(
      1319,
      -1,
    );
    // No click at either end.
    expect(Math.abs(samples[0] ?? 0)).toBeLessThan(0.02);
    expect(Math.abs(samples[samples.length - 1] ?? 0)).toBeLessThan(0.02);
  });

  it('is deterministic and wraps as a decodable WAV', () => {
    expect(coinSamples()).toEqual(coinSamples());
    const bytes = coinWavBytes();
    const text = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
    expect(text(0, 4)).toBe('RIFF');
    expect(text(8, 12)).toBe('WAVE');
    expect(text(36, 40)).toBe('data');
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(24, true)).toBe(22050);
    expect(view.getUint32(40, true)).toBe(bytes.length - 44);
  });
});

describe('procedural sun shafts', () => {
  it('lays out the same rays for the same piece, every time', () => {
    expect(shaftRays(3, 5)).toEqual(shaftRays(3, 5));
    expect(shaftRays(3, 5)).not.toEqual(shaftRays(4, 5));
    expect(shaftRays(0, 2)).toHaveLength(2);
  });

  it('keeps rays inside the grove band the hand-tuned layout used', () => {
    for (let piece = 0; piece < 8; piece++)
      for (const ray of shaftRays(piece, 5)) {
        expect(ray.x).toBeGreaterThanOrEqual(3.6);
        expect(ray.x).toBeLessThanOrEqual(8.6);
        expect(ray.z).toBeGreaterThanOrEqual(-7);
        expect(ray.z).toBeLessThanOrEqual(7);
        expect(ray.wide).toBeGreaterThanOrEqual(0.5);
        expect(ray.wide).toBeLessThanOrEqual(1.2);
        expect(ray.alpha).toBeGreaterThanOrEqual(0.13);
        expect(ray.alpha).toBeLessThanOrEqual(0.22);
      }
  });
});

describe('fireworks spark pool', () => {
  it('reuses dead spark objects instead of allocating per burst', () => {
    // A huge interval: only the opening burst and ours, no auto bursts.
    const sky = new Fireworks(seeded(7), { sparks: 20, every: 1000, most: 2 });
    for (let i = 0; i < 4; i++) sky.step(0.1);
    const first = new Set(sky.sparks);
    expect(first.size).toBeGreaterThan(10);
    // Let every spark die, then burst again: the same objects come back.
    for (let i = 0; i < 40; i++) sky.step(0.1);
    expect(sky.sparks).toHaveLength(0);
    sky.burst(0.4, 0.2);
    expect(sky.sparks.length).toBeGreaterThan(10);
    const reused = sky.sparks.filter((spark) => first.has(spark)).length;
    expect(reused).toBe(Math.min(first.size, sky.sparks.length));
  });

  it('still fades softly and respects the burst cap', () => {
    const sky = new Fireworks(seeded(11), { sparks: 10, every: 0.05, most: 1 });
    for (let i = 0; i < 100; i++) sky.step(0.05);
    for (const spark of sky.sparks) {
      expect(spark.age).toBeLessThan(spark.life);
      expect(Fireworks.glow(spark)).toBeGreaterThanOrEqual(0);
      expect(Fireworks.glow(spark)).toBeLessThanOrEqual(1);
    }
  });
});
