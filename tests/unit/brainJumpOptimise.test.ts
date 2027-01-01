/**
 * Brain Jump's optimisation choices: tier detail, seeded flower beds and the
 * synthesised bell/keys that replaced the borrowed .wav samples.
 */
import { describe, expect, it } from 'vitest';
import { scatter } from '../../packages/game-kit/src/stage/optimise';
import {
  chimeSamples,
  chimeWav,
  detailForTier,
  flowerBeds,
} from '../../apps/web/src/games/brain-jump/optimise';

describe('detailForTier', () => {
  it('keeps the shipped look on high and steps down monotonically', () => {
    const tiers = (['high', 'medium', 'low', 'lite'] as const).map(detailForTier);
    expect(tiers[0]).toMatchObject({
      petals: 110,
      ringSegments: 48,
      knobSides: 22,
      kolamPx: 512,
      slateScale: 1,
    });
    for (let i = 1; i < tiers.length; i++) {
      const [before, now] = [tiers[i - 1]!, tiers[i]!];
      expect(now.petals).toBeLessThan(before.petals);
      expect(now.ringSegments).toBeLessThan(before.ringSegments);
      expect(now.knobSides).toBeLessThan(before.knobSides);
      expect(now.flowers).toBeLessThan(before.flowers);
      expect(now.kolamPx).toBeLessThanOrEqual(before.kolamPx);
      expect(now.slateScale).toBeLessThanOrEqual(before.slateScale);
    }
    // Even on lite the slate letter stays large and the kolam readable.
    expect(tiers[3]!.slateScale).toBeGreaterThanOrEqual(0.6);
    expect(tiers[3]!.kolamPx).toBeGreaterThanOrEqual(256);
  });
});

describe('flowerBeds', () => {
  it('is deterministic for a seed and keeps off the earth and kolams', () => {
    const points = scatter(20270108, 140, 34, 14);
    const beds = flowerBeds(points, detailForTier('high').flowers);
    expect(beds).toEqual(flowerBeds(scatter(20270108, 140, 34, 14), 46));
    expect(beds.length).toBeGreaterThan(10);
    expect(beds.length).toBeLessThanOrEqual(46);
    for (const bed of beds) {
      expect(Math.abs(bed.x) > 9.5 || bed.z > 9).toBe(true);
      expect(Math.abs(bed.x)).toBeLessThanOrEqual(16.5);
      expect(bed.z).toBeGreaterThanOrEqual(-0.5);
      expect(bed.z).toBeLessThanOrEqual(12.5);
      expect(bed.colour).toBeGreaterThanOrEqual(0);
      expect(bed.colour).toBeLessThan(5);
    }
    // Weaker tiers plant fewer of the same beds, in the same order.
    expect(flowerBeds(points, 14)).toEqual(beds.slice(0, 14));
  });
});

describe('synthesised chimes', () => {
  it('matches the old samples in length, pitch and loudness', () => {
    // Bell was 0.50s of C5, keys 0.62s of C4, both peaking at 0.59.
    const bell = chimeSamples('bell');
    const keys = chimeSamples('keys');
    expect(bell.length).toBe(Math.ceil(0.5 * 22050));
    expect(keys.length).toBe(Math.ceil(0.62 * 22050));
    for (const samples of [bell, keys]) {
      const peak = Math.max(...samples.map(Math.abs));
      expect(peak).toBeGreaterThan(0.4);
      expect(peak).toBeLessThanOrEqual(0.59);
      // No click at the start, and the tail has died away.
      expect(Math.abs(samples[0]!)).toBeLessThan(0.01);
      expect(Math.abs(samples[samples.length - 1]!)).toBeLessThan(0.05);
    }
    // Zero crossings over the first 0.3s give the fundamental, roughly:
    // the bell's inharmonic partials add a few extra crossings.
    const crossings = (samples: Float32Array) =>
      samples
        .subarray(0, Math.floor(0.3 * 22050))
        .reduce((n, v, i, all) => n + (i > 0 && all[i - 1]! < 0 && v >= 0 ? 1 : 0), 0) / 0.3;
    expect(crossings(keys)).toBeGreaterThan(240);
    expect(crossings(keys)).toBeLessThan(285);
    expect(crossings(bell)).toBeGreaterThan(480);
    expect(crossings(bell)).toBeLessThan(600);
  });

  it('writes a well-formed 16-bit mono wav the sound loader can decode', () => {
    const wav = chimeWav('bell');
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    const text = (at: number, n: number) => String.fromCharCode(...wav.subarray(at, at + n));
    expect(text(0, 4)).toBe('RIFF');
    expect(text(8, 4)).toBe('WAVE');
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(22050);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(wav.length - 44);
    expect(chimeWav('bell')).toEqual(wav); // deterministic
  });
});
