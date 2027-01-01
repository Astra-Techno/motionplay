/** Paint Your World: names, sizes and formats of saved pictures and films, and the film's timing. */
import { describe, expect, it } from 'vitest';
import {
  largeSize,
  pictureName,
} from '../../apps/web/src/games/paint-your-world/export/exportPlan';
import {
  HOLD,
  LONGEST,
  filmFormat,
  filmSize,
  planFilm,
  pointsBy,
} from '../../apps/web/src/games/paint-your-world/export/filmPlan';

const line = (...times: number[]) => ({
  points: Float32Array.from(times.flatMap((t, i) => [i * 0.1, 0, 0, 1, t])),
});
const even = (from: number, to: number, n = 11) =>
  line(...Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1)));

describe('saved pictures', () => {
  it('are named after the time and nothing else', () => {
    const at = new Date(2026, 11, 31, 8, 5, 9);
    expect(pictureName(at, 'png')).toBe('paint-your-world-2026-12-31-080509.png');
    expect(pictureName(at, 'jpeg')).toBe('paint-your-world-2026-12-31-080509.jpg');
  });
  it('are as large as the device can', () => {
    const full = { width: 1920, height: 1080 };
    const strong = { tier: 'high', maxTexture: 16384 };
    expect(largeSize(full, strong)).toEqual({ width: 3840, height: 2160 });
    expect(largeSize({ width: 1080, height: 1920 }, strong)).toEqual({ width: 2160, height: 3840 });
    expect(largeSize(full, { ...strong, tier: 'medium' })).toEqual({ width: 2560, height: 1440 });
    expect(largeSize(full, { ...strong, memory: 2 })).toEqual({ width: 2560, height: 1440 });
    expect(largeSize(full, { ...strong, maxTexture: 2048 })).toBeNull();
    expect(largeSize(full, { ...strong, tier: 'lite' })).toBeNull();
    expect(largeSize(full, { ...strong, memory: 1 })).toBeNull();
  });
});

describe('the film of a picture', () => {
  it('has the wished length and ends on the finished picture', () => {
    // Ten minutes of painting.
    const strokes = Array.from({ length: 200 }, (_, i) => even(i * 3000, i * 3000 + 2900));
    for (const wish of [15, 30, 60] as const) {
      const plan = planFilm(strokes, wish);
      expect(plan.seconds).toBeCloseTo(wish, 3);
      expect(plan.paintedAt).toBeCloseTo(wish - HOLD, 3);
      expect(plan.times.at(-1)!.at(-1)).toBeCloseTo(plan.paintedAt, 3);
      expect(plan.times[0]![0]).toBeGreaterThan(0);
      expect(plan.speed).toBeGreaterThan(5);
    }
  });
  it('cuts pauses out, between strokes and within one', () => {
    const strokes = [
      even(1000, 5000, 100),
      even(65_000, 69_000, 100),
      line(80_000, 80_100, 99_000),
    ];
    const plan = planFilm(strokes, 'all');
    expect(plan.speed).toBe(1);
    // 4 + 4 + 0.1 seconds of painting and three short breaths.
    expect(plan.paintedAt - plan.times[0]![0]!).toBeCloseTo(8.1 + 3 * 0.26, 1);
  });
  it('keeps both hands together', () => {
    const plan = planFilm([even(0, 9000, 200), even(200, 10_000, 200)], 15);
    expect(plan.times[1]![0]).toBeLessThan(plan.times[0]![20]!);
    for (const t of plan.times)
      for (let i = 1; i < t.length; i++) expect(t[i]).toBeGreaterThanOrEqual(t[i - 1]!);
  });
  it('is shorter than wished for a small doodle, not slow', () => {
    const plan = planFilm([even(0, 3000)], 60);
    expect(plan.speed).toBeGreaterThanOrEqual(0.6);
    expect(plan.seconds).toBeLessThan(8);
  });
  it('is never longer than the device can hold', () => {
    const hour = Array.from({ length: 400 }, (_, i) => even(i * 9000, i * 9000 + 9000, 40));
    expect(planFilm(hour, 'all').seconds).toBeCloseTo(LONGEST, 2);
  });
  it('puts strokes with strange times after the one before', () => {
    const plan = planFilm([even(50_000, 52_000), even(0, 1000), line(NaN, NaN)], 15);
    expect(plan.times[1]![0]).toBeGreaterThanOrEqual(plan.times[0]!.at(-1)! - 1e-3);
    expect(plan.times.flatMap((t) => [...t]).every(Number.isFinite)).toBe(true);
    expect(planFilm([], 15).times).toEqual([]);
    expect(planFilm([], 15).seconds).toBeGreaterThan(0);
  });
  it('counts the points that are painted by now', () => {
    const t = Float32Array.from([1, 2, 3, 4]);
    expect([0, 1, 2.5, 9].map((s) => pointsBy(t, s))).toEqual([0, 1, 2, 4]);
    expect(pointsBy(t, 3.5, 2)).toBe(3);
  });
});

describe('film formats', () => {
  it('is MP4 only where the browser can write it', () => {
    expect(filmFormat(() => true, true)?.extension).toBe('mp4');
    const webm = (mime: string) => mime.startsWith('video/webm');
    expect(filmFormat(webm, true)?.mime).toContain('vp9');
    expect(filmFormat(webm, false)?.mime).toContain('vp8');
    expect(filmFormat((m) => m === 'video/webm', true)?.extension).toBe('webm');
    expect(filmFormat(() => false, true)).toBeNull();
  });
  it('fits the screen, the device and its memory', () => {
    const tv = { width: 1920, height: 1080 };
    expect(filmSize(tv, true, 30)).toMatchObject({ width: 1920, height: 1080, fps: 30 });
    expect(filmSize(tv, false, 30)).toMatchObject({ width: 1280, height: 720 });
    expect(filmSize({ width: 720, height: 1600 }, true, 30)).toMatchObject({
      width: 720,
      height: 1280,
    });
    for (const s of [15, 60, LONGEST])
      expect((filmSize(tv, true, s).bitsPerSecond * s) / 8).toBeLessThan(150 * 1024 * 1024);
  });
});
