import { describe, expect, it } from 'vitest';
import type {
  CalibrationProfile,
  HandId,
  HandSample,
  InputEvent,
  TrackingFrame,
} from '../src/types';
import { createAimPipeline } from '../src/tracking/aimPipeline';
import { buildHandCalibration, createCalibrationProfile } from '../src/tracking/calibration';
import { makeDetection } from './fixtures/hands';

const cal = (() => {
  const r = buildHandCalibration(
    {
      reach: {
        left: { x: 0.2, y: 0.5 },
        right: { x: 0.8, y: 0.5 },
        up: { x: 0.5, y: 0.2 },
        down: { x: 0.5, y: 0.8 },
        neutral: { x: 0.5, y: 0.5 },
      },
    },
    { mirror: false },
  );
  if (!r.ok) throw new Error('x');
  return r.calibration;
})();
const profile: CalibrationProfile = createCalibrationProfile({
  sourceId: 's',
  sourceAspect: 16 / 9,
  mirror: false,
  hands: { left: cal, right: cal },
});

function setup() {
  let t = 0;
  const p = createAimPipeline({
    profile,
    now: () => t,
    filter: undefined,
  });
  const at = (v: number) => {
    t = v;
  };
  const hand = (id: HandId, x: number, y: number, ts: number, generation = 1): HandSample => ({
    ...makeDetection({ hand: id, center: { x, y } }, ts),
    id,
    generation,
  });
  const frame = (ts: number, ...hands: HandSample[]): TrackingFrame => ({
    frameId: ts,
    sourceId: 's',
    timestampMs: ts,
    inferenceMs: 5,
    hands,
  });
  return { p, at, hand, frame };
}

const tracking = (evs: InputEvent[]) =>
  evs.flatMap((e) => (e.kind === 'tracking' ? [`${e.status.handId}:${e.status.state}`] : []));
const aims = (evs: InputEvent[]) => evs.flatMap((e) => (e.kind === 'aim' ? [e.sample] : []));

describe('aim pipeline', () => {
  it('emits nothing for never-tracked hands and tracked then aim on first sample', () => {
    const { p, at, hand, frame } = setup();
    expect(p.tick(0)).toEqual([]);
    at(100);
    const evs = p.process(frame(100, hand('right', 0.5, 0.5, 100)));
    expect(evs.map((e) => e.kind)).toEqual(['tracking', 'aim']);
    expect(tracking(evs)).toEqual(['right:tracked']);
    expect(aims(evs)[0]).toMatchObject({ handId: 'right', valid: true });
    expect(aims(evs)[0]?.x).toBeCloseTo(640, 6);
    expect(aims(evs)[0]?.y).toBeCloseTo(360, 6);
    expect(p.getState('left')).toBe('lost');
    expect(p.getState('right')).toBe('tracked');
  });

  it('smooths subsequent samples', () => {
    const { p, at, hand, frame } = setup();
    at(0);
    p.process(frame(0, hand('right', 0.2, 0.5, 0)));
    at(16);
    const a = aims(p.process(frame(16, hand('right', 0.8, 0.5, 16))))[0]!;
    expect(a.x).toBeGreaterThan(0);
    expect(a.x).toBeLessThan(1280);
  });

  it('attaches a clamped look-ahead `predicted` to valid aim, equal to x/y while still', () => {
    const { p, at, hand, frame } = setup();
    at(0);
    const first = aims(p.process(frame(0, hand('right', 0.5, 0.5, 0))))[0]!;
    expect(first.predicted).toEqual({ x: first.x, y: first.y });
    let last = first;
    for (let i = 1; i <= 12; i++) {
      at(i * 33);
      last = aims(p.process(frame(i * 33, hand('right', 0.5 + i * 0.015, 0.5, i * 33))))[0]!;
    }
    expect(last.predicted!.x).toBeGreaterThan(last.x);
    expect(last.predicted!.x - last.x).toBeLessThanOrEqual(40 + 1e-9);
    expect(last.predicted!.y).toBeCloseTo(last.y, 6);
    // Invalid aim never carries a prediction.
    const stale = aims(p.tick(12 * 33 + 300))[0]!;
    expect(stale.valid).toBe(false);
    expect(stale.predicted).toBeUndefined();
  });

  it('stale > 250 ms invalidates (tracking then aim, last position retained)', () => {
    const { p, at, hand, frame } = setup();
    at(1000);
    p.process(frame(1000, hand('right', 0.8, 0.5, 1000)));
    expect(p.tick(1250)).toEqual([]); // exactly 250 is not yet stale
    const evs = p.tick(1251);
    expect(evs.map((e) => e.kind)).toEqual(['tracking', 'aim']);
    expect(tracking(evs)).toEqual(['right:stale']);
    expect(aims(evs)[0]).toMatchObject({ valid: false, x: 1280, timestampMs: 1251 });
    expect(aims(evs)[0]?.y).toBeCloseTo(360, 6);
    expect(p.tick(1300)).toEqual([]); // no repeats
  });

  it('then lost after lostAfterMs, once', () => {
    const { p, at, hand, frame } = setup();
    at(0);
    p.process(frame(0, hand('right', 0.5, 0.5, 0)));
    p.tick(300);
    const evs = p.tick(501);
    expect(tracking(evs)).toEqual(['right:lost']);
    expect(p.tick(900)).toEqual([]);
    expect(p.getState('right')).toBe('lost');
  });

  it('a frame without the hand counts as loss time via the clock', () => {
    const { p, at, hand, frame } = setup();
    at(0);
    p.process(frame(0, hand('right', 0.5, 0.5, 0)));
    at(300);
    const evs = p.process(frame(300));
    expect(tracking(evs)).toEqual(['right:stale']);
  });

  it('never produces valid aim from stale data, even a late-delivered sample', () => {
    const { p, at, hand, frame } = setup();
    at(1000);
    const evs = p.process(frame(600, hand('right', 0.5, 0.5, 600))); // 400 ms old
    expect(evs).toEqual([]);
    expect(p.getState('right')).toBe('lost');
    // and a stale hand does not turn valid without a fresh sample
    at(2000);
    p.process(frame(2000, hand('right', 0.5, 0.5, 2000)));
    const later = p.tick(2300);
    expect(aims(later).every((a) => !a.valid)).toBe(true);
  });

  it('re-acquires with tracked then valid aim, resetting the filter on a new generation', () => {
    const { p, at, hand, frame } = setup();
    at(0);
    p.process(frame(0, hand('right', 0.2, 0.5, 0, 1)));
    p.tick(600);
    at(1000);
    const evs = p.process(frame(1000, hand('right', 0.8, 0.5, 1000, 2)));
    expect(tracking(evs)).toEqual(['right:tracked']);
    expect(aims(evs)[0]).toMatchObject({ valid: true, x: 1280 }); // snapped, not smoothed from old
  });

  it('generation change while tracked snaps instead of gliding', () => {
    const { p, at, hand, frame } = setup();
    at(0);
    p.process(frame(0, hand('right', 0.2, 0.5, 0, 1)));
    at(16);
    const a = aims(p.process(frame(16, hand('right', 0.8, 0.5, 16, 2))))[0]!;
    expect(a.x).toBe(1280);
  });

  it('one hand lost while the other continues valid', () => {
    const { p, at, hand, frame } = setup();
    for (let t = 0; t <= 800; t += 50) {
      at(t);
      p.process(
        frame(t, hand('left', 0.4, 0.5, t), ...(t <= 100 ? [hand('right', 0.6, 0.5, t)] : [])),
      );
    }
    expect(p.getState('left')).toBe('tracked');
    expect(p.getState('right')).toBe('lost');
    expect(p.shouldPause(800)).toBe(false);
  });

  it('both hands lost > 500 ms flags pause; not before; not if never tracked', () => {
    const { p, at, hand, frame } = setup();
    expect(p.shouldPause(10_000)).toBe(false);
    at(0);
    p.process(frame(0, hand('left', 0.4, 0.5, 0), hand('right', 0.6, 0.5, 0)));
    at(100);
    p.process(frame(100, hand('left', 0.4, 0.5, 100)));
    expect(p.shouldPause(600)).toBe(false); // newest sample 100 ms -> exactly 500
    expect(p.shouldPause(601)).toBe(true);
    const evs = p.tick(700);
    expect(tracking(evs).sort()).toEqual(['left:lost', 'right:lost']);
    at(800);
    p.process(frame(800, hand('left', 0.4, 0.5, 800)));
    expect(p.shouldPause(900)).toBe(false);
  });

  it('reset() forgets hands without emitting', () => {
    const { p, at, hand, frame } = setup();
    at(0);
    p.process(frame(0, hand('right', 0.5, 0.5, 0)));
    p.reset();
    expect(p.getState('right')).toBe('lost');
    expect(p.tick(5000)).toEqual([]);
    expect(p.shouldPause(5000)).toBe(false);
  });

  it('skips hands without calibration', () => {
    const t0 = createCalibrationProfile({
      sourceId: 's',
      sourceAspect: 1.78,
      mirror: false,
      hands: { left: null, right: cal },
    });
    const { hand, frame } = setup();
    const p = createAimPipeline({ profile: t0, now: () => 0 });
    expect(p.process(frame(0, hand('left', 0.5, 0.5, 0)))).toEqual([]);
  });
});
