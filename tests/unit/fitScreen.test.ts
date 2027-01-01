import { describe, expect, it } from 'vitest';
import {
  MIN_FIT_SCALE,
  largestFit,
  ringWidth,
} from '../../packages/game-kit/src/composables/fitScreen';

describe('largestFit (shrinking a screen until it fits)', () => {
  it('keeps a screen that already fits at full size, after one check', () => {
    const tried: number[] = [];
    expect(largestFit((s) => (tried.push(s), true))).toBe(1);
    expect(tried).toEqual([1]);
  });

  it('finds the largest scale that fits, never above it', () => {
    // Content 900 px tall in a 720 px window: fits at 0.8 or less.
    const scale = largestFit((s) => 900 * s <= 720);
    expect(scale).toBeLessThanOrEqual(0.8);
    expect(scale).toBeGreaterThan(0.79);
  });

  it('stops at the smallest readable scale when nothing fits', () => {
    expect(largestFit(() => false)).toBe(MIN_FIT_SCALE);
    expect(largestFit(() => false, 0.6)).toBe(0.6);
  });

  it('takes a handful of checks, so a resize stays cheap', () => {
    let checks = 0;
    largestFit((s) => (checks++, s < 0.7));
    expect(checks).toBe(8);
  });
});

describe('the ring around the chosen button', () => {
  it('is at least three whole pixels wide on the screen, however much the page is shrunk', () => {
    for (let scale = MIN_FIT_SCALE; scale < 1; scale += 0.001) {
      const drawn = Math.floor(Number.parseFloat(ringWidth(scale)) * scale);
      expect(drawn).toBeGreaterThanOrEqual(3);
    }
  });
});
