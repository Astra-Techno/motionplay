import { looksStrong, Ultra } from '../../packages/game-kit/src/stage/ultra';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_QUALITY_CONFIG,
  MAX_SCALING,
  LITE_MAX_PIXELS,
  QUALITY_TIERS,
  TIER_SETTINGS,
  createQualityController,
  isLowDetail,
  scalingLevelFor,
} from '../../packages/game-kit/src/stage/quality';

const W = DEFAULT_QUALITY_CONFIG.windowFrames;

type Controller = ReturnType<typeof createQualityController>;
/** Controller without the start-up warm-up, for the steady-state rules. */
const make = (o: Parameters<typeof createQualityController>[0] = {}): Controller =>
  createQualityController({ warmupMs: 0, ...o });

function window(c: Controller, ms: number): boolean {
  let changed = false;
  for (let i = 0; i < W; i++) changed = c.pushFrame(ms) || changed;
  return changed;
}

describe('quality controller', () => {
  it('starts high and stays put on a healthy frame rate', () => {
    const c = make();
    for (let i = 0; i < 5; i++) expect(window(c, 16.7)).toBe(false);
    expect(c.getTier()).toBe('high');
    expect(c.getSettings()).toBe(TIER_SETTINGS.high);
  });

  it('does not decide before a full window', () => {
    const c = make();
    for (let i = 0; i < W - 1; i++) expect(c.pushFrame(60)).toBe(false);
    expect(c.getTier()).toBe('high');
  });

  it('steps down one tier per slow window, down to the TV tier', () => {
    const c = make();
    expect(window(c, 40)).toBe(true);
    expect(c.getTier()).toBe('medium');
    expect(window(c, 40)).toBe(true);
    expect(c.getTier()).toBe('low');
    expect(c.getSettings().bloom).toBe(false);
    expect(c.getSettings().shadows).toBe(false);
    expect(window(c, 40)).toBe(true);
    expect(c.getTier()).toBe('lite');
    expect(window(c, 40)).toBe(false);
    expect(c.getTier()).toBe('lite');
    expect(c.getSettings()).toMatchObject({ glow: false, post: false });
  });

  it('steps up from the TV tier when frames are healthy', () => {
    const c = make({ initial: 'lite' });
    for (let i = 0; i < 3; i++) window(c, 12);
    expect(c.getTier()).toBe('low');
  });

  it('a locked tier never changes, but still reports the average', () => {
    const tv = make({ initial: 'lite', locked: true });
    for (let i = 0; i < 6; i++) expect(window(tv, 8)).toBe(false);
    expect(tv.getTier()).toBe('lite');
    expect(tv.isLocked()).toBe(true);
    const full = make({ initial: 'high', locked: true });
    for (let i = 0; i < 6; i++) expect(window(full, 60)).toBe(false);
    expect(full.getTier()).toBe('high');
    expect(full.getLastChange()).toBeNull();
    expect(full.getLastAverageMs()).toBeCloseTo(60, 6);
    expect(make().isLocked()).toBe(false);
  });

  it('clamps single huge frames so a stall does not drop a tier alone', () => {
    const c = make();
    for (let i = 0; i < W - 1; i++) c.pushFrame(16);
    // One 5 s stall is clamped to 100 ms: (59 * 16 + 100) / 60 = 17.4 ms < 24.
    c.pushFrame(5000);
    expect(c.getTier()).toBe('high');
  });

  it('ignores invalid frame times', () => {
    const c = make();
    expect(c.pushFrame(NaN)).toBe(false);
    expect(c.pushFrame(-5)).toBe(false);
    expect(c.pushFrame(0)).toBe(false);
  });

  it('needs several consecutive good windows to step up (hysteresis)', () => {
    const c = make({ initial: 'low' });
    expect(window(c, 12)).toBe(false);
    expect(window(c, 12)).toBe(false);
    expect(c.getTier()).toBe('low');
    expect(window(c, 12)).toBe(true);
    expect(c.getTier()).toBe('medium');
  });

  it('a window in the dead band resets the good-window streak', () => {
    const c = make({ initial: 'low' });
    window(c, 12);
    window(c, 12);
    window(c, 22); // between up (20) and down (24): neither
    window(c, 12);
    window(c, 12);
    expect(c.getTier()).toBe('low');
    expect(window(c, 12)).toBe(true);
  });

  it('doubles the evidence needed after a step up is immediately undone', () => {
    const c = make({ initial: 'medium' });
    for (let i = 0; i < 3; i++) window(c, 12);
    expect(c.getTier()).toBe('high');
    expect(window(c, 40)).toBe(true); // regress
    expect(c.getTier()).toBe('medium');
    for (let i = 0; i < 5; i++) expect(window(c, 12)).toBe(false);
    expect(window(c, 12)).toBe(true); // 6th good window
    expect(c.getTier()).toBe('high');
  });

  it('does not try a tier again in a round that was too much before', () => {
    const c = make({ initial: 'medium' });
    c.setInRound(true);
    expect(window(c, 40)).toBe(true);
    expect(c.getTier()).toBe('low');
    for (let i = 0; i < 40; i++) expect(window(c, 12)).toBe(false);
    c.setInRound(false);
    expect(window(c, 12)).toBe(true); // between rounds it may
    expect(c.getTier()).toBe('medium');
  });

  it('still climbs in a round to tiers it has not tried', () => {
    const c = make({ initial: 'lite' });
    c.setInRound(true);
    for (let i = 0; i < 9; i++) window(c, 12);
    expect(c.getTier()).toBe('high');
  });

  it('never goes above high', () => {
    const c = make();
    for (let i = 0; i < 10; i++) window(c, 8);
    expect(c.getTier()).toBe('high');
  });

  it('a slow tracker alone is not a render problem: healthy frames never step down', () => {
    const c = make();
    c.setTrackingHz(8); // e.g. 8 Hz phone tracking in a worker while rendering 60 fps
    for (let i = 0; i < 6; i++) expect(window(c, 16.7)).toBe(false);
    expect(c.getTier()).toBe('high');
    expect(c.getLastChange()).toBeNull();
  });

  it('a slow tracker plus frames that are not clearly healthy steps down, with the reason', () => {
    const c = make();
    c.setTrackingHz(15);
    expect(window(c, 22)).toBe(true);
    expect(c.getTier()).toBe('medium');
    expect(c.getLastChange()).toMatchObject({ from: 'high', to: 'medium', count: 1 });
    expect(c.getLastChange()?.reason).toMatch(/tracker 15\.0 Hz/);
  });

  it('a slow tracker does not block stepping up on healthy frames', () => {
    const c = make({ initial: 'low' });
    c.setTrackingHz(10);
    for (let i = 0; i < 3; i++) window(c, 8);
    expect(c.getTier()).toBe('medium');
  });

  it('treats no tracking (null or 0 Hz) as no pressure', () => {
    const c = make();
    c.setTrackingHz(null);
    window(c, 12);
    c.setTrackingHz(0);
    window(c, 12);
    expect(c.getTier()).toBe('high');
  });

  it('accepts healthy tracking', () => {
    const c = make();
    c.setTrackingHz(30);
    window(c, 12);
    expect(c.getTier()).toBe('high');
  });

  it('steps up from low at a steady 60 fps (16.7 ms) and with realistic jitter', () => {
    const steady = make({ initial: 'low' });
    for (let i = 0; i < 3; i++) window(steady, 1000 / 60);
    expect(steady.getTier()).toBe('medium');
    for (let i = 0; i < 3; i++) window(steady, 1000 / 60);
    expect(steady.getTier()).toBe('high');

    const jitter = make({ initial: 'low' });
    for (let w = 0; w < 6; w++) {
      for (let i = 0; i < W; i++) jitter.pushFrame(i % 5 === 0 ? 24 : 16);
    }
    expect(jitter.getTier()).toBe('high');
    expect(jitter.getLastChange()?.reason).toMatch(/< 20 ms/);
  });

  it('records the reason for a step down', () => {
    const c = make();
    window(c, 40);
    expect(c.getLastChange()).toEqual({
      from: 'high',
      to: 'medium',
      count: 1,
      reason: 'frames avg 40.0 ms > 24 ms',
    });
    window(c, 40);
    expect(c.getLastChange()?.count).toBe(2);
  });

  it('reports the last window average', () => {
    const c = make();
    window(c, 20);
    expect(c.getLastAverageMs()).toBeCloseTo(20, 6);
  });

  it('never exceeds 1.5x hardware scaling on any tier', () => {
    for (const t of QUALITY_TIERS) {
      expect(TIER_SETTINGS[t].scaling).toBeLessThanOrEqual(MAX_SCALING);
    }
    expect(MAX_SCALING).toBe(1.5);
  });
});

describe('quality controller warm-up and loading', () => {
  it('ignores the first ~3 s even when frames are terrible, then decides', () => {
    const c = createQualityController(); // default warm-up
    expect(c.isWarm()).toBe(false);
    // 3 s of 100 ms frames (shader compilation, loading) must not drop the tier.
    for (let i = 0; i < 30; i++) expect(c.pushFrame(100)).toBe(false);
    expect(c.getTier()).toBe('high');
    expect(c.isWarm()).toBe(true);
    // After warm-up a bad window counts.
    expect(window(c, 40)).toBe(true);
    expect(c.getTier()).toBe('medium');
  });

  it('never reaches low during warm-up', () => {
    const c = createQualityController();
    for (let i = 0; i < 200; i++) c.pushFrame(30);
    expect(c.getTier()).not.toBe('low');
  });

  it('frames while loading are ignored and do not advance the warm-up', () => {
    const c = createQualityController();
    c.setLoading(true);
    for (let i = 0; i < 500; i++) expect(c.pushFrame(60)).toBe(false);
    expect(c.isWarm()).toBe(false);
    c.setLoading(false);
    for (let i = 0; i < 100; i++) c.pushFrame(16.7); // 1.67 s: still warming up
    expect(c.isWarm()).toBe(false);
    for (let i = 0; i < 100; i++) c.pushFrame(16.7);
    expect(c.isWarm()).toBe(true);
    expect(c.getTier()).toBe('high');
  });

  it('loading discards a partly filled window', () => {
    const c = make();
    for (let i = 0; i < W - 1; i++) c.pushFrame(60);
    c.setLoading(true);
    c.setLoading(false);
    expect(c.pushFrame(60)).toBe(false); // would have completed the slow window
  });

  it('a tracker reported as 0 Hz or null is ignored even with mediocre frames', () => {
    const c = make();
    c.setTrackingHz(0);
    expect(window(c, 22)).toBe(false);
    c.setTrackingHz(null);
    expect(window(c, 22)).toBe(false);
    expect(c.getTier()).toBe('high');
  });
});

describe('tier settings', () => {
  it('only the TV tier drops the glow layer, post-processing and caps the pixels', () => {
    for (const t of ['high', 'medium', 'low'] as const) {
      expect(TIER_SETTINGS[t]).toMatchObject({ glow: true, post: true, maxPixels: null });
    }
    expect(TIER_SETTINGS.lite).toMatchObject({
      bloom: false,
      shadows: false,
      fxaa: false,
      glow: false,
      post: false,
      maxPixels: 1280 * 720,
    });
  });

  it('low detail means the low and TV tiers', () => {
    expect(QUALITY_TIERS.filter(isLowDetail)).toEqual(['low', 'lite']);
  });

  it('keeps the tier multiplier when no pixel cap applies', () => {
    expect(scalingLevelFor(TIER_SETTINGS.high, 0.5, 1920, 1080)).toBe(0.5);
    expect(scalingLevelFor(TIER_SETTINGS.low, 1, 1920, 1080)).toBe(1.5);
  });

  it('renders at most 1280x720 on the TV tier, at any device pixel ratio', () => {
    const rendered = (base: number, w: number, h: number): number => {
      const level = scalingLevelFor(TIER_SETTINGS.lite, base, w, h);
      return (w / level) * (h / level);
    };
    // 1080p TV browser at ratio 1, a 960x540 TV page at ratio 2, a 1440x900 laptop at ratio 2.
    expect(rendered(1, 1920, 1080)).toBeLessThanOrEqual(LITE_MAX_PIXELS + 1);
    expect(rendered(0.5, 960, 540)).toBeCloseTo(LITE_MAX_PIXELS, 0);
    expect(rendered(0.5, 1440, 900)).toBeLessThanOrEqual(LITE_MAX_PIXELS + 1);
    // Never more pixels than the low tier on the same screen.
    for (const [base, w, h] of [
      [1, 1366, 768],
      [0.5, 960, 540],
      [1, 1920, 1080],
    ] as const) {
      expect(scalingLevelFor(TIER_SETTINGS.lite, base, w, h)).toBeGreaterThanOrEqual(
        scalingLevelFor(TIER_SETTINGS.low, base, w, h),
      );
    }
  });

  it('ignores the cap before the canvas has a size', () => {
    expect(scalingLevelFor(TIER_SETTINGS.lite, 1, 0, 0)).toBe(1.5);
  });
});

describe('Ultra, the picture above the highest setting', () => {
  const run = (u: Ultra, pictures: number, ms: number, ready = true, hz: number | null = null) => {
    const changes: boolean[] = [];
    for (let i = 0; i < pictures; i++) if (u.push(ms, ready, hz)) changes.push(u.on);
    return changes;
  };
  const strong = {
    engine: 'webgpu',
    chip: 'NVIDIA GeForce RTX 3060',
    memory: 8,
    cores: 12,
    small: false,
  } as const;

  it('is tried by itself on strong computers only, never on a TV, a phone or in software', () => {
    expect(looksStrong(strong)).toBe(true);
    expect(looksStrong({ ...strong, engine: 'webgl2', chip: 'Apple M2 Pro' })).toBe(true);
    expect(looksStrong({ ...strong, chip: '' })).toBe(true);
    for (const weaker of [
      { small: true },
      { chip: 'Google SwiftShader' },
      { chip: 'Intel(R) UHD Graphics', cores: 4 },
      { chip: '', memory: null },
      { chip: '', engine: 'webgl2' as const },
    ])
      expect(looksStrong({ ...strong, ...weaker }), JSON.stringify(weaker)).toBe(false);
  });

  it('waits until the highest setting and its extras have settled, then tries', () => {
    const u = new Ultra('measured');
    expect(run(u, 2000, 16.7, false)).toEqual([]);
    expect(run(u, 269, 16.7)).toEqual([]);
    expect(run(u, 1, 16.7)).toEqual([true]);
    expect(run(u, 5000, 16.7)).toEqual([]);
    expect(run(new Ultra('measured'), 5000, 18.5)).toEqual([]);
    expect(run(new Ultra('never'), 5000, 8)).toEqual([]);
  });

  it('goes back down at the first slow look, for good', () => {
    const u = new Ultra('measured');
    run(u, 270 + 40, 16.7);
    expect(u.on).toBe(true);
    expect(run(u, 45, 22)).toEqual([false]);
    expect(u.gaveUp).toBe(true);
    expect(run(u, 5000, 8)).toEqual([]);
  });

  it('goes when the body is read less often, but not for one low count', () => {
    const u = new Ultra('measured');
    run(u, 270 + 40, 16.7, true, 30);
    expect(run(u, 45, 16.7, true, 20)).toEqual([]);
    expect(run(u, 45, 16.7, true, 30)).toEqual([]);
    expect(run(u, 90, 16.7, true, 22)).toEqual([false]);
  });

  it('picked by hand it is there at once, and still finds its way down', () => {
    const u = new Ultra('picked');
    expect(u.on).toBe(true);
    expect(run(u, 40 + 45 * 43, 21)).toEqual([]); // 47 a second is what somebody asked for
    expect(run(u, 90, 30)).toEqual([]);
    expect(run(u, 45, 20)).toEqual([]); // one busy moment
    expect(run(u, 135, 30)).toEqual([false]);
    // A computer that draws two pictures a second must not need minutes for it.
    const slow = new Ultra('picked', { settleFrames: 0 });
    expect(run(slow, 30, 500)).toEqual([false]);
  });
});
