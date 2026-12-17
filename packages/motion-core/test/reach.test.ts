import { describe, expect, it } from 'vitest';
import { defaultMotionConfig as config } from '../src/config';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../src/types';
import {
  createDefaultCalibrationProfile,
  defaultBoundsFor,
  isPortraitAspect,
  mapPalmToLogical,
  unmapLogicalToPalm,
} from '../src/tracking/calibration';
import { ReachCalibrator, type ReachObservation } from '../src/calibration/reach';

describe('orientation-aware default bounds', () => {
  it('classifies aspect ratios', () => {
    expect(isPortraitAspect(9 / 16)).toBe(true);
    expect(isPortraitAspect(3 / 4)).toBe(true);
    expect(isPortraitAspect(1)).toBe(false);
    expect(isPortraitAspect(16 / 9)).toBe(false);
    expect(isPortraitAspect(0)).toBe(false);
  });

  it('portrait and landscape profiles use their own bounds', () => {
    const portrait = createDefaultCalibrationProfile('webrtc:phone', 9 / 16, 'webrtc');
    const landscape = createDefaultCalibrationProfile('webrtc:phone', 16 / 9, 'webrtc');
    expect(portrait.hands.left?.bounds).toEqual(config.calibration.defaultBoundsPortrait.left);
    expect(landscape.hands.left?.bounds).toEqual(config.calibration.defaultBounds.left);
    expect(defaultBoundsFor(9 / 16)).toBe(config.calibration.defaultBoundsPortrait);
  });

  it('portrait bounds are sane and symmetric', () => {
    const { left, right } = config.calibration.defaultBoundsPortrait;
    for (const b of [left, right]) {
      for (const v of [b.minX, b.maxX, b.minY, b.maxY]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
      expect(b.maxX - b.minX).toBeGreaterThanOrEqual(config.calibration.minRangeX);
      expect(b.maxY - b.minY).toBeGreaterThanOrEqual(config.calibration.minRangeY);
    }
    expect(left.minX + right.maxX).toBeCloseTo(1);
    expect(left.maxX + right.minX).toBeCloseTo(1);
  });

  it('a chest-height hand (y about 0.52 in a portrait frame, measured on the owner phone) lands near the vertical centre', () => {
    const p = createDefaultCalibrationProfile('webrtc:phone', 9 / 16, 'webrtc');
    const m = mapPalmToLogical(p, 'right', { x: 0.4, y: 0.52 }, 1)!;
    expect(Math.abs(m.y - LOGICAL_HEIGHT / 2)).toBeLessThan(LOGICAL_HEIGHT * 0.12);
    // Owner test: the median hand at y 0.55 now maps above the bottom third (was the bottom fifth).
    expect(mapPalmToLogical(p, 'right', { x: 0.4, y: 0.55 }, 1)!.y).toBeLessThan(
      LOGICAL_HEIGHT * 0.66,
    );
    // Head height reaches the top band, hip height the bottom band.
    expect(mapPalmToLogical(p, 'right', { x: 0.4, y: 0.29 }, 1)!.y).toBeLessThan(
      LOGICAL_HEIGHT * 0.1,
    );
    expect(mapPalmToLogical(p, 'right', { x: 0.4, y: 0.75 }, 1)!.y).toBeGreaterThan(
      LOGICAL_HEIGHT * 0.9,
    );
    // All four edges are reachable by each hand within the frame.
    expect(mapPalmToLogical(p, 'right', { x: 1 - 0.96, y: 0.52 }, 1)!.x).toBeCloseTo(LOGICAL_WIDTH);
    expect(mapPalmToLogical(p, 'left', { x: 1 - 0.04, y: 0.52 }, 1)!.x).toBeCloseTo(0);
  });
});

describe('unmapLogicalToPalm', () => {
  it('inverts mapPalmToLogical (mirrored and not)', () => {
    for (const aspect of [9 / 16, 16 / 9]) {
      const p = createDefaultCalibrationProfile('x', aspect, 'webcam');
      for (const pt of [
        { x: 100, y: 50 },
        { x: 640, y: 360 },
        { x: 1200, y: 700 },
      ]) {
        const palm = unmapLogicalToPalm(p, 'left', pt)!;
        const back = mapPalmToLogical(p, 'left', palm, 1)!;
        expect(back.x).toBeCloseTo(pt.x, 3);
        expect(back.y).toBeCloseTo(pt.y, 3);
      }
    }
    const p = {
      ...createDefaultCalibrationProfile('x', 1.7, 'webcam'),
      hands: { left: null, right: null },
    };
    expect(unmapLogicalToPalm(p, 'left', { x: 1, y: 1 })).toBeNull();
  });
});

/** Drives the calibrator at 30 Hz. Raw (unmirrored) coordinates; mirror applied by the calibrator. */
function drive(
  c: ReachCalibrator,
  t0: number,
  ms: number,
  pose: (i: number) => Pick<ReachObservation, 'left' | 'right'>,
): number {
  let t = t0;
  for (let i = 0; t - t0 < ms; i++) {
    t += 33;
    c.process({ timestampMs: t, ...pose(i) });
  }
  return t;
}

describe('ReachCalibrator', () => {
  // Mirrored space: the player's left hand sits at mirrored x 0.15..., raw x = 1 - mirrored.
  const wiggle = (i: number): number => (i % 2 ? 0.004 : -0.004);
  const high = (i: number) => ({
    left: { x: 1 - (0.15 + wiggle(i)), y: 0.2 + wiggle(i) },
    right: { x: 1 - (0.85 + wiggle(i)), y: 0.2 + wiggle(i) },
  });
  const low = (i: number) => ({
    left: { x: 1 - (0.15 + wiggle(i)), y: 0.7 + wiggle(i) },
    right: { x: 1 - (0.85 + wiggle(i)), y: 0.7 + wiggle(i) },
  });
  const none = () => ({});
  const LEAD = config.calibration.reachLeadInMs;

  /** Runs a full session: lead-in (hands wherever), high, lead-in, low. Returns the end time. */
  function fullRun(
    c: ReachCalibrator,
    lead: (i: number) => Pick<ReachObservation, 'left' | 'right'> = none,
    hi: (i: number) => Pick<ReachObservation, 'left' | 'right'> = high,
    lo: (i: number) => Pick<ReachObservation, 'left' | 'right'> = low,
  ): number {
    let t = drive(c, 0, LEAD + 100, lead);
    t = drive(c, t, 1700, hi);
    t = drive(c, t, LEAD + 100, lead);
    return drive(c, t, 1700, lo);
  }

  it('starts in get_ready_high with a 3-2-1 countdown that follows the clock', () => {
    const c = new ReachCalibrator({ mirror: true });
    expect(c.getView().phase).toBe('get_ready_high');
    expect(c.getView().countdown).toBe(3);
    c.process({ timestampMs: 1000 });
    expect(c.getView().countdown).toBe(3);
    c.process({ timestampMs: 2100 });
    expect(c.getView().countdown).toBe(2);
    c.process({ timestampMs: 3100 });
    expect(c.getView().countdown).toBe(1);
    c.process({ timestampMs: 4000 });
    expect(c.getView().phase).toBe('high');
    expect(c.getView().countdown).toBe(0);
  });

  it('happy path: get-ready, high, get-ready, low produces per-hand bounds with a comfort margin', () => {
    const c = new ReachCalibrator({ mirror: true });
    const phases: string[] = [];
    let t = 0;
    const step = (
      pose: (i: number) => Pick<ReachObservation, 'left' | 'right'>,
      ms: number,
    ): void => {
      const t0 = t;
      for (let i = 0; t - t0 < ms; i++) {
        t += 33;
        c.process({ timestampMs: t, ...pose(i) });
        const p = c.getView().phase;
        if (phases[phases.length - 1] !== p) phases.push(p);
      }
    };
    step(none, LEAD + 100);
    step(high, 800);
    const mid = c.getView();
    expect(mid.phase).toBe('high');
    expect(mid.progress).toBeGreaterThan(0.4);
    expect(mid.bothSeen).toBe(true);
    step(high, 1000);
    step(none, LEAD + 100);
    step(low, 1700);
    expect(phases).toEqual(['get_ready_high', 'high', 'get_ready_low', 'low', 'done']);
    const v = c.getView();
    const left = v.result!.hands.left!;
    const right = v.result!.hands.right!;
    expect(left.minX).toBeGreaterThan(0.14);
    expect(left.minX).toBeLessThan(0.2);
    expect(right.maxX).toBeLessThan(0.86);
    expect(right.maxX).toBeGreaterThan(0.8);
    expect(left.maxX).toBeGreaterThan(0.6);
    expect(left.maxX).toBeLessThan(0.75);
    expect(right.minX).toBeCloseTo(1 - left.maxX, 1);
    expect(left.minY).toBeCloseTo(0.25, 1);
    expect(left.maxY).toBeCloseTo(0.65, 1);
    c.process({ timestampMs: t + 33, ...low(0) });
    expect(c.getView().phase).toBe('done');
  });

  it('ignores samples during the lead-in (an early, wrong pose does not affect the fit)', () => {
    const c = new ReachCalibrator({ mirror: true });
    // Hands visible and lowered the whole time they should be getting ready for "high".
    fullRun(c, low);
    const v = c.getView();
    expect(v.phase).toBe('done');
    // Had the lead-in counted, high-pose y would include 0.7 and yMin would be far lower.
    expect(v.result!.hands.left!.minY).toBeCloseTo(0.25, 1);
  });

  it('the fitted bounds map the reach extremes (less the margin) onto the screen edges', () => {
    const c = new ReachCalibrator({ mirror: true });
    fullRun(c);
    const { left } = c.getView().result!.hands;
    const profile = createDefaultCalibrationProfile('x', 9 / 16, 'webcam');
    const fitted = { ...profile, hands: { ...profile.hands, left: { bounds: left! } } };
    const topLeft = mapPalmToLogical(fitted, 'left', { x: 1 - 0.15, y: 0.25 }, 1)!;
    expect(topLeft.x).toBeLessThan(40);
    expect(topLeft.y).toBeLessThan(40);
  });

  it('time only counts while BOTH hands are visible', () => {
    const c = new ReachCalibrator({ mirror: true });
    let t = drive(c, 0, LEAD + 100, none);
    expect(c.getView().phase).toBe('high');
    t = drive(c, t, 600, high);
    const before = c.getView().progress;
    expect(before).toBeGreaterThan(0.2);
    // One hand only: progress is frozen.
    t = drive(c, t, 800, (i) => ({ left: high(i).left }));
    expect(c.getView().progress).toBeCloseTo(before, 1);
    expect(c.getView().bothSeen).toBe(false);
    expect(c.getView().phase).toBe('high');
    // Both again: it continues.
    drive(c, t, 600, high);
    expect(c.getView().progress).toBeGreaterThan(before + 0.2);
  });

  it('fails with hands_not_seen when only one hand is ever visible (after the 4 s extension)', () => {
    const c = new ReachCalibrator({ mirror: true });
    let t = drive(c, 0, LEAD + 100, none);
    t = drive(c, t, 3500, (i) => ({ left: high(i).left }));
    expect(c.getView().phase).toBe('high'); // still extended
    drive(c, t, 800, (i) => ({ left: high(i).left }));
    const v = c.getView();
    expect(v.phase).toBe('failed');
    expect(v.reason).toBe('hands_not_seen');
  });

  it('fails with hands_not_seen when no hand is visible during a pose (also in the low pose)', () => {
    const c = new ReachCalibrator({ mirror: true });
    let t = drive(c, 0, LEAD + 100, none);
    t = drive(c, t, 1700, high);
    t = drive(c, t, LEAD + 100, none);
    expect(c.getView().phase).toBe('low');
    drive(c, t, 4200, none);
    expect(c.getView().phase).toBe('failed');
    expect(c.getView().reason).toBe('hands_not_seen');
  });

  it('fails with range_too_small when both hands barely moved', () => {
    const c = new ReachCalibrator({ mirror: true });
    const still = () => ({ left: { x: 0.5, y: 0.5 }, right: { x: 0.4, y: 0.5 } });
    fullRun(c, still, still, still);
    const v = c.getView();
    expect(v.phase).toBe('failed');
    expect(v.reason).toBe('range_too_small');
    expect(v.result).toBeNull();
  });

  it('ignores non-finite points and restart() starts over', () => {
    const c = new ReachCalibrator({ mirror: true });
    c.process({ timestampMs: 0, left: { x: NaN, y: 0.2 } });
    c.process({ timestampMs: 33, left: { x: NaN, y: 0.2 } });
    expect(c.getView().seen.left).toBe(false);
    drive(c, 100, LEAD + 100, none);
    expect(c.getView().phase).toBe('high');
    c.restart();
    expect(c.getView().phase).toBe('get_ready_high');
    expect(c.getView().progress).toBe(0);
    expect(c.getView().countdown).toBe(3);
  });
});
