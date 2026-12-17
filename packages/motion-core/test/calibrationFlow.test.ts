import { describe, expect, it } from 'vitest';
import { CalibrationFlow, MIN_MOVE } from '../src/calibration/flow';
import { AimDrill, DRILL_HOLD_MS, drillTargets } from '../src/calibration/drill';
import type { HandId, HandSample, TrackingFrame } from '../src/types';
import { makeHandLandmarks } from './fixtures/hands';

let t = 0;
function frame(hands: Partial<Record<HandId, { x: number; y: number; confidence?: number }>>) {
  t += 33;
  const samples: HandSample[] = (
    Object.entries(hands) as [HandId, { x: number; y: number; confidence?: number }][]
  ).map(([id, p]) => ({
    id,
    generation: 1,
    timestampMs: t,
    landmarks: makeHandLandmarks({ hand: id, center: { x: p.x, y: p.y } }),
    handedness: id === 'left' ? 'Left' : 'Right',
    confidence: p.confidence ?? 0.95,
    sourceWidth: 1280,
    sourceHeight: 720,
  }));
  return {
    frameId: t,
    sourceId: 'x',
    timestampMs: t,
    inferenceMs: 1,
    hands: samples,
  } as TrackingFrame;
}
function hold(flow: CalibrationFlow, hands: Parameters<typeof frame>[0], ms = 700): void {
  for (let i = 0; i < ms / 33; i++) flow.process(frame(hands));
}

describe('CalibrationFlow', () => {
  it('single-hand flow builds only that hand', () => {
    const flow = new CalibrationFlow({ mirror: true });
    hold(flow, { right: { x: 0.3, y: 0.5 } });
    expect(flow.getView().neutral.right.done).toBe(true);
    expect(flow.finishNeutral()).toBe(true);
    expect(flow.getView().subTotal).toBe(9);
    const reach = [
      [0.45, 0.5],
      [0.15, 0.5],
      [0.3, 0.25],
      [0.3, 0.75],
    ];
    for (const [x, y] of reach) hold(flow, { right: { x: x as number, y: y as number } });
    const targets = [
      [0.3, 0.5],
      [0.43, 0.3],
      [0.17, 0.3],
      [0.17, 0.7],
      [0.43, 0.7],
    ];
    for (const [x, y] of targets) hold(flow, { right: { x: x as number, y: y as number } });
    const v = flow.getView();
    expect(v.stage).toBe('built');
    expect(v.results?.right?.ok).toBe(true);
    expect(v.results?.left).toBeUndefined();
  });

  it('requires movement away from the previous sample and reports blockers', () => {
    const flow = new CalibrationFlow({ mirror: true });
    hold(flow, { right: { x: 0.3, y: 0.5 } });
    flow.finishNeutral();
    hold(flow, { right: { x: 0.3 + MIN_MOVE / 2, y: 0.5 } });
    expect(flow.getView().blocker).toBe('move');
    expect(flow.getView().subIndex).toBe(0);
    flow.process(frame({}));
    expect(flow.getView().blocker).toBe('missing');
    flow.process(frame({ right: { x: 0.5, y: 0.5, confidence: 0.1 } }));
    expect(flow.getView().blocker).toBe('low_confidence');
  });

  it('reports range_too_small and allows retrying a hand', () => {
    const flow = new CalibrationFlow({ mirror: true });
    hold(flow, { right: { x: 0.3, y: 0.5 } });
    flow.finishNeutral();
    const pts = [
      [0.34, 0.5],
      [0.26, 0.5],
      [0.3, 0.47],
      [0.3, 0.53],
      [0.3, 0.5],
      [0.34, 0.5],
      [0.26, 0.5],
      [0.3, 0.46],
      [0.3, 0.54],
    ];
    for (const [x, y] of pts) hold(flow, { right: { x: x as number, y: y as number } });
    const v = flow.getView();
    expect(v.stage).toBe('built');
    expect(v.results?.right).toEqual({ ok: false, reason: 'range_too_small' });
    flow.retryHand('right');
    expect(flow.getView().stage).toBe('collect');
    expect(flow.getView().subIndex).toBe(0);
  });

  it('back from the first sub-step returns to neutral', () => {
    const flow = new CalibrationFlow({ mirror: true });
    hold(flow, { right: { x: 0.3, y: 0.5 } });
    flow.finishNeutral();
    flow.back();
    expect(flow.getView().stage).toBe('neutral');
    expect(flow.getView().neutral.right.done).toBe(false);
  });
});

describe('AimDrill', () => {
  it('has nine targets and records the error at acquisition', () => {
    expect(drillTargets()).toHaveLength(9);
    const drill = new AimDrill(['right']);
    const targets = drillTargets();
    let now = 0;
    for (const tg of targets) {
      drill.update(now, { right: { x: tg.x + 10, y: tg.y, valid: true } });
      now += DRILL_HOLD_MS;
      drill.update(now, { right: { x: tg.x + 10, y: tg.y, valid: true } });
      now += 10;
    }
    const v = drill.getView(now);
    expect(v.finished).toBe(true);
    expect(v.results.right?.errors).toHaveLength(9);
    expect(v.results.right?.median).toBeCloseTo(10);
    expect(v.results.right?.pass).toBe(true);
  });

  it('does not acquire with an invalid reticle or when too far', () => {
    const drill = new AimDrill(['left']);
    const c = drillTargets()[0]!;
    drill.update(0, { left: { x: c.x, y: c.y, valid: false } });
    drill.update(2000, { left: { x: c.x, y: c.y, valid: false } });
    drill.update(2100, { left: { x: c.x + 300, y: c.y, valid: true } });
    drill.update(4000, { left: { x: c.x + 300, y: c.y, valid: true } });
    expect(drill.getView(4000).index).toBe(0);
  });
});
