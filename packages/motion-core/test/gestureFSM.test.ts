import { describe, expect, it } from 'vitest';
import type { GestureEvent, HandId, ReleaseEvent } from '../src/types';
import { createRng } from './fixtures/rng';
import { defaultMotionConfig as config } from '../src/config';
import {
  CombinedBlastArbiter,
  GESTURE_FSM_DEFAULTS,
  GestureFSM,
  type GestureFsmConfig,
  type GestureFsmTunables,
  type GestureSample,
} from '../src/tracking/gestureFSM';
import {
  classifyHandShape,
  computeHandFeatures,
  type HandShapeFeatures,
} from '../src/tracking/handFeatures';
import { makeHandLandmarks } from './fixtures/hands';

const G = config.gesture;
/** The classic fist -> open machine (continuous fire off); continuous fire has its own suite below. */
const CLASSIC: GestureFsmConfig = {
  gesture: { ...config.gesture, autoFireEnabled: false },
  tracking: config.tracking,
};
const REACQ = config.tracking.reacquireStableMs;
const STALE = config.tracking.staleAfterMs;
const STEP = 10;

const FINGER = { flexionDeg: 90, reachRatio: 1.3, extension: 0.5 };
/** `extension` here is the 0 = curled .. 1 = extended scale the thresholds use. */
function shape(openness: number, fistExtension: number, valid = true): HandShapeFeatures {
  return {
    valid,
    fingers: { index: FINGER, middle: FINGER, ring: FINGER, pinky: FINGER },
    thumbExtension: 0.5,
    extension: 0.5,
    openness,
    fistness: 1 - fistExtension,
  };
}
const OPEN = shape(0.95, 0.97);
const FIST = shape(0.03, 0.05);
// Between the open exit (0.45) and fist exit (0.4) thresholds: neither class.
const RELAXED = shape(0.35, 0.5);
const MISSING = shape(0, 1, false);

interface FeedOptions {
  generation?: number;
  aim?: { x: number; y: number } | null;
  fresh?: boolean;
  palm?: { x: number; y: number };
}

class Rig {
  readonly fsm: GestureFSM;
  readonly events: GestureEvent[] = [];

  constructor(
    cfg: GestureFsmConfig = CLASSIC,
    tunables: Partial<GestureFsmTunables> = {},
    instanceId = 'test',
  ) {
    this.fsm = new GestureFSM({ instanceId, config: cfg, tunables });
  }

  feed(hand: HandId, t: number, s: HandShapeFeatures, o: FeedOptions = {}): GestureEvent[] {
    const sample: GestureSample = {
      handId: hand,
      timestampMs: t,
      generation: o.generation ?? 1,
      shape: s,
      aim: o.aim === undefined ? { x: 640, y: 360 } : o.aim,
      fresh: o.fresh ?? true,
      palm: o.palm ?? { x: hand === 'right' ? 0.5 : 1.2, y: 0.5 },
      handScale: 0.07,
    };
    const evs = this.fsm.update(sample);
    this.events.push(...evs);
    return evs;
  }

  /** Samples every STEP ms on [from, to]. */
  hold(hand: HandId, from: number, to: number, s: HandShapeFeatures, o: FeedOptions = {}): void {
    for (let t = from; t <= to; t += STEP) this.feed(hand, t, s, o);
  }

  tick(now: number): GestureEvent[] {
    const evs = this.fsm.tick(now);
    this.events.push(...evs);
    return evs;
  }

  reset(t: number): GestureEvent[] {
    const evs = this.fsm.reset(t);
    this.events.push(...evs);
    return evs;
  }

  types(hand?: HandId): string[] {
    return this.events
      .filter((e) => !hand || e.handId === hand)
      .map((e) => (e.type === 'charge_cancel' ? `cancel:${e.reason}` : e.type));
  }

  releases(): ReleaseEvent[] {
    return this.events.filter((e): e is ReleaseEvent => e.type === 'release');
  }

  /**
   * Neutral from t0 until READY, then a fist until CHARGING.
   * Returns the charge start time (= t0 + REACQ + STEP + stableFistMs).
   */
  charge(hand: HandId, t0: number, o: FeedOptions = {}): number {
    this.hold(hand, t0, t0 + REACQ, RELAXED, o);
    expect(this.fsm.getState(hand)).toBe('READY');
    const fistFrom = t0 + REACQ + STEP;
    this.hold(hand, fistFrom, fistFrom + G.stableFistMs, FIST, o);
    expect(this.fsm.getState(hand)).toBe('CHARGING');
    return fistFrom + G.stableFistMs;
  }
}

describe('gesture FSM: arming', () => {
  it('uses the configured timings (owner-approved faster than the blueprint)', () => {
    expect(G).toMatchObject({
      stableFistMs: 100,
      stableOpenMs: 80,
      minChargeMs: 150,
      fullChargeMs: 2000,
      cooldownMs: 250,
      neutralRearmMs: 150,
      basicOpenFireEnabled: false,
      combinedBlastEnabled: false,
    });
    expect(GESTURE_FSM_DEFAULTS.rearmPolicy).toBe('neutral');
  });

  it('starts LOST; a valid hand enters NEUTRAL and becomes READY only after stable neutral', () => {
    const r = new Rig();
    expect(r.fsm.getState('right')).toBe('LOST');
    r.feed('right', 1000, RELAXED);
    expect(r.fsm.getState('right')).toBe('NEUTRAL');
    r.hold('right', 1010, 1000 + REACQ - STEP, RELAXED);
    expect(r.fsm.getState('right')).toBe('NEUTRAL');
    r.feed('right', 1000 + REACQ, RELAXED);
    expect(r.fsm.getState('right')).toBe('READY');
    expect(r.fsm.getState('left')).toBe('LOST');
    expect(r.events).toEqual([]);
  });

  it('a held open palm never fires: not on appearance, not ever', () => {
    const r = new Rig();
    r.hold('right', 0, 6000, OPEN);
    expect(r.events).toEqual([]);
    expect(r.fsm.getState('right')).toBe('READY');
  });

  it('a hand that appears as a fist does not charge until it has been neutral', () => {
    const r = new Rig();
    r.hold('right', 0, 3000, FIST);
    expect(r.events).toEqual([]);
    expect(r.fsm.getState('right')).toBe('NEUTRAL');
    // Opening that never-armed fist must not fire either.
    r.hold('right', 3010, 3010 + REACQ - STEP, OPEN);
    expect(r.events).toEqual([]);
    r.feed('right', 3010 + REACQ, OPEN);
    expect(r.fsm.getState('right')).toBe('READY');
    r.hold('right', 3400, 3400 + G.stableFistMs, FIST);
    expect(r.types()).toEqual(['charge_start']);
  });

  it('a fist interrupting the neutral window restarts it', () => {
    const r = new Rig();
    r.hold('right', 0, 200, RELAXED);
    r.feed('right', 210, FIST);
    r.hold('right', 220, 220 + REACQ - STEP, RELAXED);
    expect(r.fsm.getState('right')).toBe('NEUTRAL');
    r.feed('right', 220 + REACQ, RELAXED);
    expect(r.fsm.getState('right')).toBe('READY');
  });

  it('missing landmarks never count as neutral', () => {
    const r = new Rig();
    r.hold('right', 0, 2000, MISSING);
    expect(r.fsm.getState('right')).toBe('NEUTRAL');
    expect(r.events).toEqual([]);
  });
});

describe('gesture FSM: charge and release', () => {
  it('charges on a stable fist and fires exactly once on a stable open', () => {
    const r = new Rig();
    const start = r.charge('right', 0, { aim: { x: 100, y: 200 } });
    expect(r.events).toHaveLength(1);
    expect(r.events[0]).toMatchObject({
      type: 'charge_start',
      handId: 'right',
      timestampMs: start,
      charge: 0,
      aim: { x: 100, y: 200 },
    });
    r.hold('right', start + STEP, start + 990, FIST, { aim: { x: 100, y: 200 } });
    const onset = start + 1000;
    // The aim drifts while the open is being debounced; the shot uses the onset aim.
    for (let i = 0; i * STEP <= G.stableOpenMs; i++) {
      r.feed('right', onset + i * STEP, OPEN, { aim: { x: 300 + i * 20, y: 400 - i * 5 } });
    }
    expect(r.types()).toEqual(['charge_start', 'release']);
    const rel = r.releases()[0]!;
    expect(rel.aim).toEqual({ x: 300, y: 400 });
    expect(rel.charge).toBeCloseTo(1000 / G.fullChargeMs, 10);
    expect(rel.timestampMs).toBe(onset + G.stableOpenMs);
    expect(r.fsm.getState('right')).toBe('FIRED_COOLDOWN');
    // Holding the palm open never repeats.
    r.hold('right', onset + G.stableOpenMs + STEP, onset + 8000, OPEN);
    expect(r.types()).toEqual(['charge_start', 'release']);
  });

  it('does not fire before the open has been stable for stableOpenMs', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.hold('right', start + STEP, start + 500, FIST);
    r.hold('right', start + 510, start + 510 + G.stableOpenMs - STEP, OPEN);
    expect(r.types()).toEqual(['charge_start']);
    r.feed('right', start + 510 + G.stableOpenMs, OPEN);
    expect(r.types()).toEqual(['charge_start', 'release']);
  });

  it('clamps charge to 1 at and beyond fullChargeMs', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.hold('right', start + STEP, start + 3490, FIST);
    r.hold('right', start + 3500, start + 3500 + G.stableOpenMs, OPEN);
    expect(r.releases()).toHaveLength(1);
    expect(r.releases()[0]!.charge).toBe(1);
  });

  it('a charge of exactly minChargeMs fires a low-charge (basic) blast', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.hold('right', start + STEP, start + G.minChargeMs - STEP, FIST);
    r.hold('right', start + G.minChargeMs, start + G.minChargeMs + G.stableOpenMs, OPEN);
    expect(r.types()).toEqual(['charge_start', 'release']);
    expect(r.releases()[0]!.charge).toBeCloseTo(G.minChargeMs / G.fullChargeMs, 10);
  });

  it('a quick close-and-open (before the charge minimum) fires one basic shot', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    const onset = start + G.minChargeMs - STEP;
    r.hold('right', start + STEP, onset - STEP, FIST);
    r.hold('right', onset, onset + G.stableOpenMs, OPEN);
    expect(r.types()).toEqual(['charge_start', 'release']);
    const rel = r.releases()[0]!;
    expect(rel).toMatchObject({ timestampMs: onset + G.stableOpenMs, charge: 0 });
    expect(r.fsm.getState('right')).toBe('FIRED_COOLDOWN');
    // Still open: nothing more, ever.
    const t = onset + G.stableOpenMs;
    r.hold('right', t + STEP, t + 2000, OPEN);
    expect(r.types()).toEqual(['charge_start', 'release']);
    expect(r.fsm.getState('right')).toBe('READY');
  });

  it('a quick fist below the stable window does nothing, with or without an open after it', () => {
    const r = new Rig();
    r.hold('right', 0, REACQ, RELAXED);
    r.hold('right', REACQ + STEP, REACQ + G.stableFistMs - STEP, FIST); // 170 ms of fist
    r.hold('right', REACQ + G.stableFistMs, REACQ + 2000, OPEN);
    expect(r.events).toEqual([]);
    // Fist time does not accumulate across the interruption.
    r.hold('right', 2400, 2400 + G.stableFistMs - STEP, FIST);
    expect(r.events).toEqual([]);
  });

  it('a one-sample open blip during a charge neither fires nor cancels', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.hold('right', start + STEP, start + 300, FIST);
    r.feed('right', start + 310, OPEN);
    r.hold('right', start + 320, start + 900, FIST);
    expect(r.types()).toEqual(['charge_start']);
    r.hold('right', start + 910, start + 910 + G.stableOpenMs, OPEN);
    expect(r.releases()[0]!.charge).toBeCloseTo(910 / G.fullChargeMs, 10);
  });

  it('never fires without valid aim at open onset or at confirmation', () => {
    const atOnset = new Rig();
    let start = atOnset.charge('right', 0);
    atOnset.hold('right', start + STEP, start + 500, FIST);
    atOnset.feed('right', start + 510, OPEN, { aim: null });
    atOnset.hold('right', start + 520, start + 1500, OPEN);
    expect(atOnset.types()).toEqual(['charge_start', 'cancel:lost']);

    const atConfirm = new Rig();
    start = atConfirm.charge('right', 0);
    atConfirm.hold('right', start + STEP, start + 500, FIST);
    atConfirm.hold('right', start + 510, start + 510 + G.stableOpenMs - STEP, OPEN);
    atConfirm.hold('right', start + 510 + G.stableOpenMs, start + 1500, OPEN, {
      aim: { x: Number.NaN, y: 0 },
    });
    expect(atConfirm.types()).toEqual(['charge_start', 'cancel:lost']);
  });

  it('charge_start carries a null aim when aim is invalid', () => {
    const r = new Rig();
    r.charge('right', 0, { aim: null });
    expect(r.events[0]).toMatchObject({ type: 'charge_start', aim: null });
  });
});

describe('gesture FSM: jitter and ambiguity', () => {
  it('hysteresis: scores jittering between enter and exit thresholds do not flicker', () => {
    // Never reaches fistEnter: stays ambiguous, no charge.
    const never = new Rig();
    never.hold('right', 0, REACQ, RELAXED);
    for (let t = REACQ + STEP, i = 0; t < 3000; t += STEP, i++) {
      never.feed('right', t, shape(0.2, i % 2 ? G.fistEnter + 0.01 : G.fistExit - 0.01));
    }
    expect(never.events).toEqual([]);

    // Enters fist once, then jitters inside the exit band: one charge, held.
    const once = new Rig();
    once.hold('right', 0, REACQ, RELAXED);
    once.feed('right', REACQ + STEP, shape(0.1, G.fistEnter - 0.01));
    for (let t = REACQ + 2 * STEP, i = 0; t < 3000; t += STEP, i++) {
      once.feed('right', t, shape(0.1, i % 2 ? G.fistEnter + 0.01 : G.fistExit - 0.01));
    }
    expect(once.types()).toEqual(['charge_start']);
    expect(once.fsm.getState('right')).toBe('CHARGING');

    // Opens once, then jitters inside the open exit band: exactly one release.
    const t0 = 3000;
    once.feed('right', t0, shape(G.openEnter + 0.01, 0.9));
    for (let t = t0 + STEP, i = 0; t < t0 + 3000; t += STEP, i++) {
      once.feed('right', t, shape(i % 2 ? G.openEnter - 0.01 : G.openExit + 0.01, 0.9));
    }
    expect(once.types()).toEqual(['charge_start', 'release']);
  });

  it('raw fist/open alternation every sample never fires', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    for (let t = start + STEP, i = 0; t < start + 4000; t += STEP, i++) {
      r.feed('right', t, i % 2 ? OPEN : FIST);
    }
    expect(r.types()).toEqual(['charge_start']);
  });

  it('nearly-open jitter that never crosses openEnter cancels as ambiguous, without a shot', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    for (let t = start + STEP, i = 0; t < start + 2000; t += STEP, i++) {
      r.feed('right', t, shape(i % 2 ? G.openEnter - 0.01 : G.openExit + 0.01, 0.9));
    }
    expect(r.types()).toEqual(['charge_start', 'cancel:ambiguous']);
  });

  it('holds an ambiguous shape for ambiguousHoldMs, then cancels', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.hold('right', start + STEP, start + 400, FIST);
    const amb = start + 410;
    r.hold('right', amb, amb + G.ambiguousHoldMs - STEP, RELAXED);
    expect(r.types()).toEqual(['charge_start']);
    r.feed('right', amb + G.ambiguousHoldMs, RELAXED);
    expect(r.types()).toEqual(['charge_start', 'cancel:ambiguous']);
    expect(r.events[1]).toMatchObject({ timestampMs: amb + G.ambiguousHoldMs, aim: null });
    expect(r.fsm.getState('right')).toBe('NEUTRAL');
    // Opening afterwards does not fire.
    r.hold('right', amb + G.ambiguousHoldMs + STEP, amb + 3000, OPEN);
    expect(r.releases()).toEqual([]);
  });

  it('a brief ambiguous passage between fist and open still fires, and back to fist keeps charging', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.hold('right', start + STEP, start + 400, FIST);
    r.hold('right', start + 410, start + 500, RELAXED); // 90 ms
    r.hold('right', start + 510, start + 900, FIST);
    expect(r.types()).toEqual(['charge_start']);
    r.hold('right', start + 910, start + 980, RELAXED); // 70 ms of transition
    r.hold('right', start + 990, start + 990 + G.stableOpenMs, OPEN, { aim: { x: 7, y: 9 } });
    expect(r.types()).toEqual(['charge_start', 'release']);
    expect(r.releases()[0]).toMatchObject({ aim: { x: 7, y: 9 } });
    expect(r.releases()[0]!.charge).toBeCloseTo(990 / G.fullChargeMs, 10);
  });

  it('open/ambiguous flicker that never settles is bounded and cancels', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.hold('right', start + STEP, start + 400, FIST);
    // 60 ms open, 60 ms relaxed, repeated: neither window alone ever completes.
    for (let t = start + 410, i = 0; t < start + 3000; t += STEP, i++) {
      r.feed('right', t, Math.floor(i / 6) % 2 ? RELAXED : OPEN);
    }
    expect(r.types()).toEqual(['charge_start', 'cancel:ambiguous']);
    const cancel = r.events[1]!;
    expect(cancel.timestampMs - (start + 410)).toBe(G.ambiguousHoldMs + G.stableOpenMs);
  });

  it('missing landmarks mid-charge never infer a shot', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.hold('right', start + STEP, start + 400, FIST);
    r.hold('right', start + 410, start + 2000, MISSING);
    expect(r.types()).toEqual(['charge_start', 'cancel:ambiguous']);
  });
});

describe('gesture FSM: loss, staleness, identity', () => {
  it('tracking loss mid-charge cancels (lost), never releases, and reacquisition needs a rearm', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.hold('right', start + STEP, start + 600, FIST);
    const evs = r.fsm.invalidate('right', 'lost', start + 650);
    r.events.push(...evs);
    expect(r.types()).toEqual(['charge_start', 'cancel:lost']);
    expect(evs[0]).toMatchObject({ timestampMs: start + 650, aim: null });
    expect(evs[0]!.charge).toBeCloseTo(650 / G.fullChargeMs, 10);
    expect(r.fsm.getState('right')).toBe('LOST');
    expect(r.fsm.invalidate('right', 'lost', start + 660)).toEqual([]);

    // The hand comes back already open, new generation: no shot.
    const back = start + 700;
    r.hold('right', back, back + REACQ - STEP, OPEN, { generation: 2 });
    expect(r.fsm.getState('right')).toBe('NEUTRAL');
    r.hold('right', back + REACQ, back + 2000, OPEN, { generation: 2 });
    expect(r.types()).toEqual(['charge_start', 'cancel:lost']);
    // A full fresh sequence works again.
    const fist = back + 2010;
    r.hold('right', fist, fist + 600, FIST, { generation: 2 });
    r.hold('right', fist + 610, fist + 610 + G.stableOpenMs, OPEN, { generation: 2 });
    expect(r.types()).toEqual(['charge_start', 'cancel:lost', 'charge_start', 'release']);
  });

  it('a hand that returns as a fist after loss cannot resume or restart the charge', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.fsm.invalidate('right', 'lost', start + 100);
    r.hold('right', start + 200, start + 3000, FIST, { generation: 2 });
    r.hold('right', start + 3010, start + 3010 + G.stableOpenMs + 100, OPEN, { generation: 2 });
    expect(r.releases()).toEqual([]);
    expect(r.events.filter((e) => e.type === 'charge_start')).toHaveLength(1);
  });

  it('tick: no sample for more than staleAfterMs cancels (stale), exactly at the boundary it does not', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    expect(r.tick(start + STALE)).toEqual([]);
    const evs = r.tick(start + STALE + 1);
    expect(evs).toHaveLength(1);
    expect(evs[0]).toMatchObject({
      type: 'charge_cancel',
      reason: 'stale',
      timestampMs: start + STALE + 1,
    });
    expect(r.fsm.getState('right')).toBe('LOST');
    expect(r.tick(start + 5000)).toEqual([]);
    // The late open sample cannot fire from the dead charge.
    r.hold('right', start + 5010, start + 6000, OPEN);
    expect(r.releases()).toEqual([]);
  });

  it('a gap between samples longer than staleAfterMs cancels (stale) even without ticks', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    const evs = r.feed('right', start + STALE + 10, OPEN);
    expect(evs).toHaveLength(1);
    expect(evs[0]).toMatchObject({ reason: 'stale', timestampMs: start + STALE + 10 });
    r.hold('right', start + STALE + 20, start + 2000, OPEN);
    expect(r.releases()).toEqual([]);
  });

  it('a sample flagged not fresh cancels (stale) and is never used to fire', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.hold('right', start + STEP, start + 500, FIST);
    r.hold('right', start + 510, start + 510 + G.stableOpenMs - STEP, OPEN);
    const evs = r.feed('right', start + 510 + G.stableOpenMs, OPEN, { fresh: false });
    expect(evs.map((e) => e.type)).toEqual(['charge_cancel']);
    expect(evs[0]).toMatchObject({ reason: 'stale' });
    expect(r.fsm.getState('right')).toBe('LOST');
  });

  it('ignores out-of-order and duplicate timestamps', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.hold('right', start + STEP, start + 600, FIST);
    // A burst of old "open" samples must not build an open window.
    for (let t = start + 100; t <= start + 600; t += STEP) {
      expect(r.feed('right', t, OPEN)).toEqual([]);
    }
    expect(r.feed('right', start + 600, OPEN)).toEqual([]);
    expect(r.feed('right', Number.NaN, OPEN)).toEqual([]);
    expect(r.fsm.getState('right')).toBe('CHARGING');
    // A late old sample between real ones does not break the open run either.
    r.hold('right', start + 610, start + 660, OPEN);
    r.feed('right', start + 300, FIST);
    r.hold('right', start + 670, start + 610 + G.stableOpenMs, OPEN);
    expect(r.types()).toEqual(['charge_start', 'release']);
    expect(r.releases()[0]!.charge).toBeCloseTo(610 / G.fullChargeMs, 10);
  });

  it('a generation change mid-charge cancels; the new generation cannot release that charge', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.hold('right', start + STEP, start + 600, FIST);
    const evs = r.feed('right', start + 610, OPEN, { generation: 2 });
    expect(evs.map((e) => e.type)).toEqual(['charge_cancel']);
    expect(evs[0]).toMatchObject({ reason: 'lost', timestampMs: start + 610 });
    expect(r.fsm.getState('right')).toBe('NEUTRAL');
    r.hold('right', start + 620, start + 3000, OPEN, { generation: 2 });
    expect(r.releases()).toEqual([]);
    // Also while the open is already being debounced.
    const d = new Rig();
    const s2 = d.charge('left', 0);
    d.hold('left', s2 + STEP, s2 + 600, FIST);
    // Open for less than stableOpenMs, so the release is still being debounced.
    const debounceEnd = s2 + 600 + G.stableOpenMs - STEP;
    d.hold('left', s2 + 610, debounceEnd, OPEN);
    d.hold('left', debounceEnd + STEP, s2 + 2000, OPEN, { generation: 2 });
    expect(d.types()).toEqual(['charge_start', 'cancel:lost']);
  });

  it('a palm teleport mid-charge cancels; ordinary motion does not', () => {
    const r = new Rig();
    const start = r.charge('right', 0, { palm: { x: 0.5, y: 0.5 } });
    // 0.02 image heights per 10 ms sample = 0.29 hand scales: fine.
    let x = 0.5;
    for (let t = start + STEP; t <= start + 300; t += STEP) {
      x += 0.02;
      expect(r.feed('right', t, FIST, { palm: { x, y: 0.5 } })).toEqual([]);
    }
    // 0.3 image heights in one sample = 4.3 hand scales: not the same hand.
    const evs = r.feed('right', start + 310, FIST, { palm: { x: x + 0.3, y: 0.5 } });
    expect(evs.map((e) => e.type)).toEqual(['charge_cancel']);
    expect(evs[0]).toMatchObject({ reason: 'lost' });
    expect(r.fsm.getState('right')).toBe('NEUTRAL');
    r.hold('right', start + 320, start + 2000, OPEN, { palm: { x: x + 0.3, y: 0.5 } });
    expect(r.releases()).toEqual([]);
  });

  it('teleport check can be disabled', () => {
    const r = new Rig(CLASSIC, { teleportEnabled: false });
    const start = r.charge('right', 0, { palm: { x: 0.5, y: 0.5 } });
    expect(r.feed('right', start + STEP, FIST, { palm: { x: 1.5, y: 0.5 } })).toEqual([]);
    expect(r.fsm.getState('right')).toBe('CHARGING');
  });

  it('crossing hands: an identity swap never moves the charge to the other hand', () => {
    const A = { x: 0.5, y: 0.5 };
    const B = { x: 1.2, y: 0.5 };
    const r = new Rig();
    // Right charges at A; left idles open at B (armed, READY).
    r.hold('left', 0, 1200, OPEN, { palm: B, aim: { x: 900, y: 300 } });
    const start = r.charge('right', 0, { palm: A, aim: { x: 200, y: 300 } });
    r.hold('right', start + STEP, 1200, FIST, { palm: A, aim: { x: 200, y: 300 } });
    expect(r.types()).toEqual(['charge_start']);
    // Identity fails in one frame (the documented known limit): the ids trade
    // places, generations continue. 'right' is now the open hand at B.
    r.hold('right', 1210, 3000, OPEN, { palm: B, aim: { x: 900, y: 300 } });
    r.hold('left', 1210, 3000, FIST, { palm: A, aim: { x: 200, y: 300 } });
    expect(r.types('right')).toEqual(['charge_start', 'cancel:lost']);
    expect(r.types('left')).toEqual([]);
    expect(r.releases()).toEqual([]);
    expect(r.events[1]!.timestampMs).toBe(1210);
  });

  it('crossing hands with generation bumps: both charges cancel, nothing fires', () => {
    const r = new Rig();
    const sr = r.charge('right', 0);
    const sl = r.charge('left', 0);
    expect(sr).toBe(sl);
    r.hold('right', sr + STEP, 1000, FIST);
    r.hold('left', sl + STEP, 1000, FIST);
    // Hands overlap: identity drops both for 100 ms, then re-acquires with new generations.
    r.hold('right', 1100, 3000, OPEN, { generation: 2 });
    r.hold('left', 1100, 3000, OPEN, { generation: 2 });
    expect(r.types('right')).toEqual(['charge_start', 'cancel:lost']);
    expect(r.types('left')).toEqual(['charge_start', 'cancel:lost']);
  });
});

describe('gesture FSM: two hands, reset, cooldown, modes', () => {
  it('simultaneous releases from both hands are two independent events', () => {
    const r = new Rig();
    const sr = r.charge('right', 0, { aim: { x: 900, y: 100 } });
    const sl = r.charge('left', 0, { aim: { x: 300, y: 500 } });
    for (let t = sr + STEP; t <= sr + 800; t += STEP) {
      r.feed('right', t, FIST, { aim: { x: 900, y: 100 } });
      r.feed('left', t, FIST, { aim: { x: 300, y: 500 } });
    }
    for (let t = sr + 810; t <= sr + 810 + G.stableOpenMs; t += STEP) {
      r.feed('right', t, OPEN, { aim: { x: 900, y: 100 } });
      r.feed('left', t, OPEN, { aim: { x: 300, y: 500 } });
    }
    const rel = r.releases();
    expect(rel).toHaveLength(2);
    expect(rel.map((e) => e.handId).sort()).toEqual(['left', 'right']);
    expect(rel[0]!.id).not.toBe(rel[1]!.id);
    expect(rel[0]!.timestampMs).toBe(rel[1]!.timestampMs);
    expect(rel.find((e) => e.handId === 'right')!.aim).toEqual({ x: 900, y: 100 });
    expect(rel.find((e) => e.handId === 'left')!.aim).toEqual({ x: 300, y: 500 });
    expect(sl).toBe(sr);
    expect(new Set(r.events.map((e) => e.id)).size).toBe(4);
  });

  it('one hand charging does not affect the other', () => {
    const r = new Rig();
    r.hold('left', 0, 3000, OPEN);
    const start = r.charge('right', 0);
    r.hold('right', start + STEP, start + 400, FIST);
    r.fsm.invalidate('left', 'lost', 3001);
    r.hold('right', start + 410, start + 410 + G.stableOpenMs, OPEN);
    expect(r.types('right')).toEqual(['charge_start', 'release']);
    expect(r.types('left')).toEqual([]);
  });

  it('reset (pause / resume / reconnect / calibration) cancels both charges and un-arms', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.charge('left', 0);
    const evs = r.reset(start + 300);
    expect(evs.map((e) => (e.type === 'charge_cancel' ? e.reason : e.type))).toEqual([
      'reset',
      'reset',
    ]);
    expect(evs.every((e) => e.timestampMs === start + 300)).toBe(true);
    expect(r.fsm.getState('right')).toBe('LOST');
    expect(r.fsm.getState('left')).toBe('LOST');
    expect(r.reset(start + 310)).toEqual([]);
    // Fist still held through the pause, then opened: nothing fires.
    r.hold('right', start + 320, start + 2000, FIST);
    r.hold('right', start + 2010, start + 4000, OPEN);
    expect(r.releases()).toEqual([]);
    expect(r.events.filter((e) => e.type === 'charge_start')).toHaveLength(2);
    // Fresh neutral -> fist -> open is needed and works.
    r.hold('right', start + 4010, start + 4600, FIST);
    r.hold('right', start + 4610, start + 4610 + G.stableOpenMs, OPEN);
    expect(r.types('right')).toEqual(['charge_start', 'cancel:reset', 'charge_start', 'release']);
  });

  it('reset while READY un-arms: an immediate fist does not charge', () => {
    const r = new Rig();
    r.hold('right', 0, REACQ, RELAXED);
    expect(r.reset(REACQ + 5)).toEqual([]);
    r.hold('right', REACQ + STEP, REACQ + 2000, FIST);
    expect(r.events).toEqual([]);
  });

  function fireOnce(r: Rig): number {
    const start = r.charge('right', 0);
    r.hold('right', start + STEP, start + 400, FIST);
    r.hold('right', start + 410, start + 410 + G.stableOpenMs, OPEN);
    expect(r.types()).toEqual(['charge_start', 'release']);
    return start + 410 + G.stableOpenMs;
  }

  it('cooldown: READY only after cooldownMs, then a new fist charges', () => {
    const r = new Rig();
    const rel = fireOnce(r);
    r.hold('right', rel + STEP, rel + G.cooldownMs - STEP, OPEN);
    expect(r.fsm.getState('right')).toBe('FIRED_COOLDOWN');
    r.feed('right', rel + G.cooldownMs, OPEN);
    expect(r.fsm.getState('right')).toBe('READY');
    const fist = rel + G.cooldownMs + STEP;
    r.hold('right', fist, fist + G.stableFistMs - STEP, FIST);
    expect(r.types()).toEqual(['charge_start', 'release']);
    r.feed('right', fist + G.stableFistMs, FIST);
    expect(r.types()).toEqual(['charge_start', 'release', 'charge_start']);
  });

  it("rearm policy 'neutral' (default): a fist closed during the cooldown never arms until released", () => {
    const r = new Rig();
    const rel = fireOnce(r);
    r.hold('right', rel + STEP, rel + 100, OPEN);
    r.hold('right', rel + 110, rel + 4000, FIST);
    expect(r.types()).toEqual(['charge_start', 'release']);
    expect(r.fsm.getState('right')).toBe('NEUTRAL');
    // Releasing the fist for neutralRearmMs arms it; the next fist charges.
    const open = rel + 4010;
    r.hold('right', open, open + G.neutralRearmMs - STEP, RELAXED);
    expect(r.fsm.getState('right')).toBe('NEUTRAL');
    r.feed('right', open + G.neutralRearmMs, RELAXED);
    expect(r.fsm.getState('right')).toBe('READY');
    r.hold('right', open + 200, open + 200 + G.stableFistMs, FIST);
    expect(r.types()).toEqual(['charge_start', 'release', 'charge_start']);
  });

  it("rearm policy 'fist_allowed': a fist held through the cooldown charges stableFistMs after it ends", () => {
    const r = new Rig(CLASSIC, { rearmPolicy: 'fist_allowed' });
    const rel = fireOnce(r);
    r.hold('right', rel + STEP, rel + 100, OPEN);
    const expected = rel + G.cooldownMs + G.stableFistMs;
    r.hold('right', rel + 110, expected - STEP, FIST);
    expect(r.types()).toEqual(['charge_start', 'release']);
    r.feed('right', expected, FIST);
    expect(r.types()).toEqual(['charge_start', 'release', 'charge_start']);
    expect(r.events[2]!.timestampMs).toBe(expected);
  });

  it('the cooldown survives loss and reset: no second charge inside it', () => {
    const cfg: GestureFsmConfig = {
      gesture: { ...G, cooldownMs: 2000 },
      tracking: config.tracking,
    };
    const r = new Rig(cfg);
    const rel = fireOnce(r);
    r.reset(rel + STEP);
    r.hold('right', rel + 20, rel + 20 + REACQ + 100, RELAXED, { generation: 2 });
    expect(r.fsm.getState('right')).toBe('NEUTRAL');
    r.hold('right', rel + 500, rel + 1500, FIST, { generation: 2 });
    expect(r.types()).toEqual(['charge_start', 'release']);
  });

  it('basic mode is off by default: open after neutral does nothing', () => {
    const r = new Rig();
    r.hold('right', 0, 1000, RELAXED);
    r.hold('right', 1010, 3000, OPEN);
    r.hold('right', 3010, 4000, RELAXED);
    r.hold('right', 4010, 6000, OPEN);
    expect(r.events).toEqual([]);
  });

  it('basic mode on: open after neutral fires once (charge 0), never on appearance, never repeats', () => {
    const cfg: GestureFsmConfig = {
      gesture: { ...G, basicOpenFireEnabled: true, autoFireEnabled: false },
      tracking: config.tracking,
    };
    const appear = new Rig(cfg);
    appear.hold('right', 0, 5000, OPEN);
    expect(appear.events).toEqual([]);

    const r = new Rig(cfg);
    r.hold('right', 0, 1000, RELAXED);
    r.hold('right', 1010, 1010 + G.stableOpenMs - STEP, OPEN, { aim: { x: 50, y: 60 } });
    expect(r.events).toEqual([]);
    r.hold('right', 1010 + G.stableOpenMs, 5000, OPEN, { aim: { x: 500, y: 600 } });
    expect(r.types()).toEqual(['charge_start', 'release']);
    expect(r.events[0]!.timestampMs).toBe(r.events[1]!.timestampMs);
    expect(r.releases()[0]).toMatchObject({ charge: 0, aim: { x: 50, y: 60 } });
    // Fist then open still gives a charged shot in basic mode.
    r.hold('right', 5010, 5600, FIST);
    r.hold('right', 5610, 5610 + G.stableOpenMs, OPEN);
    expect(r.types()).toEqual(['charge_start', 'release', 'charge_start', 'release']);
    expect(r.releases()[1]!.charge).toBeGreaterThan(0.1);
  });
});

describe('gesture FSM: events, debug, extension point', () => {
  function script(r: Rig): void {
    const start = r.charge('right', 0);
    r.charge('left', 0);
    r.hold('right', start + STEP, start + 500, FIST);
    r.hold('right', start + 510, start + 700, OPEN);
    r.tick(start + 5000);
    r.hold('left', start + 5010, start + 6000, RELAXED, { generation: 2 });
    r.hold('left', start + 6010, start + 6400, FIST, { generation: 2 });
    r.reset(start + 6410);
  }

  it('ids are <instanceId>:<seq>, unique, and timestamps never decrease', () => {
    const r = new Rig(CLASSIC, {}, 'cam-7');
    script(r);
    expect(r.types()).toEqual([
      'charge_start',
      'charge_start',
      'release',
      'cancel:stale',
      'charge_start',
      'cancel:reset',
    ]);
    expect(r.events.map((e) => e.id)).toEqual(r.events.map((_, i) => `cam-7:${i}`));
    for (let i = 1; i < r.events.length; i++) {
      expect(r.events[i]!.timestampMs).toBeGreaterThanOrEqual(r.events[i - 1]!.timestampMs);
    }
  });

  it('event timestamps stay monotonic when a tick (clock) is ahead of the next sample (capture)', () => {
    const r = new Rig();
    const start = r.charge('right', 0);
    r.charge('left', 0);
    r.hold('left', start + STEP, start + 300, FIST);
    const stale = r.tick(start + 400); // right is stale; left is not
    expect(stale.map((e) => e.handId)).toEqual(['right']);
    r.hold('left', start + 310, start + 310 + G.stableOpenMs, OPEN); // captured before the tick
    expect(r.types('left')).toEqual(['charge_start', 'release']);
    // Confirmed at capture start + 310 + stableOpenMs, but never stamped before the tick at start + 400.
    expect(r.releases()[0]!.timestampMs).toBe(Math.max(start + 310 + G.stableOpenMs, start + 400));
    const early = new Rig();
    const s2 = early.charge('right', 0);
    early.charge('left', 0);
    early.tick(s2 + 100);
    early.reset(s2 + 50); // an older time than already seen is clamped
    for (let i = 1; i < early.events.length; i++) {
      expect(early.events[i]!.timestampMs).toBeGreaterThanOrEqual(early.events[i - 1]!.timestampMs);
    }
  });

  it('is deterministic', () => {
    const a = new Rig(CLASSIC, {}, 'x');
    const b = new Rig(CLASSIC, {}, 'x');
    script(a);
    script(b);
    expect(a.events.length).toBeGreaterThan(0);
    expect(a.events).toEqual(b.events);
  });

  it('exposes per-hand debug state', () => {
    const r = new Rig();
    expect(r.fsm.getDebugState('right')).toMatchObject({
      state: 'LOST',
      charge: 0,
      lastClass: null,
      generation: null,
    });
    const start = r.charge('right', 0, { generation: 4 });
    r.hold('right', start + STEP, start + 500, FIST, { generation: 4 });
    expect(r.fsm.getDebugState('right')).toEqual({
      handId: 'right',
      state: 'CHARGING',
      charge: 500 / G.fullChargeMs,
      lastClass: 'fist',
      timeInStateMs: 500,
      generation: 4,
    });
    expect(r.fsm.getDebugState('right', start + 5000).charge).toBe(1);
    expect(r.fsm.getDebugState('left').state).toBe('LOST');
  });

  it('classifies realistic landmark poses through the same path', () => {
    const feats = (curl: number): HandShapeFeatures =>
      computeHandFeatures(makeHandLandmarks({ hand: 'right', curl }), 16 / 9);
    expect(classifyHandShape(feats(0), G)).toBe('open');
    expect(classifyHandShape(feats(1), G)).toBe('fist');
    expect(classifyHandShape(feats(0.5), G)).toBe('ambiguous');
    const r = new Rig();
    r.hold('right', 0, REACQ, feats(0.5));
    r.hold('right', REACQ + STEP, REACQ + 800, feats(1));
    r.hold('right', REACQ + 810, REACQ + 880, feats(0.5));
    r.hold('right', REACQ + 890, REACQ + 890 + G.stableOpenMs, feats(0));
    expect(r.types()).toEqual(['charge_start', 'release']);
  });

  it('combined-blast arbiter pairs two hands within the window once (extension point, unused in MVP)', () => {
    const rel = (handId: HandId, t: number, id: string): ReleaseEvent => ({
      id,
      handId,
      timestampMs: t,
      type: 'release',
      aim: { x: 0, y: 0 },
      charge: 0.5,
    });
    const a = new CombinedBlastArbiter(G.combinedBlastWindowMs);
    expect(a.observe(rel('left', 1000, 'a'))).toBeNull();
    expect(a.observe(rel('left', 1050, 'b'))).toBeNull(); // same hand: no pair
    const pair = a.observe(rel('right', 1150, 'c'));
    expect(pair && [pair.first.id, pair.second.id]).toEqual(['b', 'c']);
    expect(a.observe(rel('left', 1160, 'd'))).toBeNull(); // 'c' was consumed
    expect(a.observe(rel('right', 1400, 'e'))).toBeNull(); // outside the window

    // The FSM only reports pairs when the flag is on, and never changes its events.
    const pairs: string[] = [];
    const run = (enabled: boolean): GestureEvent[] => {
      const fsm = new GestureFSM({
        instanceId: 'p',
        config: {
          gesture: { ...G, combinedBlastEnabled: enabled, autoFireEnabled: false },
          tracking: config.tracking,
        },
        onReleasePair: (p) => pairs.push(`${p.first.handId}+${p.second.handId}`),
      });
      const out: GestureEvent[] = [];
      const seq: [number, number, HandShapeFeatures][] = [
        [0, REACQ, RELAXED],
        [REACQ + STEP, 1000, FIST],
        [1010, 1010 + G.stableOpenMs, OPEN],
      ];
      for (const [from, to, s] of seq) {
        for (let t = from; t <= to; t += STEP) {
          for (const handId of ['left', 'right'] as const) {
            out.push(
              ...fsm.update({
                handId,
                timestampMs: t,
                generation: 1,
                shape: s,
                aim: { x: 1, y: 2 },
                fresh: true,
              }),
            );
          }
        }
      }
      return out;
    };
    const off = run(false);
    expect(pairs).toEqual([]);
    const on = run(true);
    expect(pairs).toEqual(['left+right']);
    expect(on).toEqual(off);
    expect(off.filter((e) => e.type === 'release')).toHaveLength(2);
  });
});

describe('gesture FSM: continuous fire (default config)', () => {
  it('is on by default with a sensible interval', () => {
    expect(G.autoFireEnabled).toBe(true);
    expect(G.autoFireIntervalMs).toBeGreaterThanOrEqual(G.cooldownMs);
  });

  it('an open palm fires basic shots at the current aim every autoFireIntervalMs', () => {
    const r = new Rig(config);
    // Appearing hand: rearm first, then the stream starts.
    for (let t = 0; t <= 3000; t += STEP)
      r.feed('right', t, OPEN, { aim: { x: 100 + t / 10, y: 300 } });
    const rel = r.releases();
    expect(rel.length).toBeGreaterThanOrEqual(6);
    expect(rel[0]!.timestampMs).toBeGreaterThanOrEqual(REACQ);
    for (const e of rel) expect(e.charge).toBe(0);
    for (let i = 1; i < rel.length; i++) {
      expect(rel[i]!.timestampMs - rel[i - 1]!.timestampMs).toBeGreaterThanOrEqual(
        G.autoFireIntervalMs,
      );
      // Aim follows the hand (not frozen at the start of the stream).
      expect(rel[i]!.aim.x).toBeGreaterThan(rel[i - 1]!.aim.x);
    }
    // Every release follows its own charge_start.
    const types = r.types();
    for (let i = 0; i < types.length; i++) {
      if (types[i] === 'release') expect(types[i - 1]).toBe('charge_start');
    }
  });

  it('a fist stops the stream, and opening fires the power shot first', () => {
    const r = new Rig(config);
    r.hold('right', 0, 2000, OPEN);
    const before = r.releases().length;
    expect(before).toBeGreaterThan(0);
    r.hold('right', 2010, 4000, FIST);
    expect(r.releases().length).toBe(before); // closed hand: no shots
    expect(r.fsm.getState('right')).toBe('CHARGING');
    r.hold('right', 4010, 5000, OPEN);
    const after = r.releases().slice(before);
    expect(after[0]!.charge).toBeGreaterThan(0.8); // the power shot
    expect(after.slice(1).every((e) => e.charge === 0)).toBe(true); // then the stream again
    expect(after.length).toBeGreaterThanOrEqual(2);
  });

  it('never fires without valid aim, while lost, or from an unsure shape', () => {
    const r = new Rig(config);
    r.hold('right', 0, 2000, OPEN, { aim: null });
    expect(r.releases()).toEqual([]);
    r.hold('right', 2010, 3000, RELAXED);
    expect(r.releases()).toEqual([]);
    r.fsm.invalidate('right', 'lost', 3010);
    r.hold('right', 3020, 3020 + REACQ - STEP, OPEN, { generation: 2 });
    expect(r.releases()).toEqual([]);
  });
});

describe('gesture FSM: fuzz invariants', () => {
  const SEEDS = 600;

  it(`holds its invariants over ${SEEDS} seeded noisy sequences`, () => {
    const totals: Record<string, number> = {};
    const bump = (k: string): void => {
      totals[k] = (totals[k] ?? 0) + 1;
    };

    for (let seed = 1; seed <= SEEDS; seed++) {
      const rng = createRng(seed);
      const rnd = (a: number, b: number): number => a + rng.next() * (b - a);
      const chance = (p: number): boolean => rng.next() < p;
      const fsm = new GestureFSM({ instanceId: `fuzz-${seed}`, config: CLASSIC });

      interface Sim {
        generation: number;
        palm: { x: number; y: number };
        phase: 'neutral' | 'fist' | 'open' | 'noise';
        phaseEnd: number;
        open: { generation: number; aims: { x: number; y: number }[] } | null;
        lastReleaseT: number;
      }
      const sims: Record<HandId, Sim> = {
        left: {
          generation: 1,
          palm: { x: 1.2, y: 0.5 },
          phase: 'neutral',
          phaseEnd: 0,
          open: null,
          lastReleaseT: -Infinity,
        },
        right: {
          generation: 1,
          palm: { x: 0.5, y: 0.5 },
          phase: 'neutral',
          phaseEnd: 0,
          open: null,
          lastReleaseT: -Infinity,
        },
      };
      const ids = new Set<string>();
      let lastEventT = -Infinity;

      const check = (evs: GestureEvent[], sample: GestureSample | null): void => {
        const perHand: Record<HandId, number> = { left: 0, right: 0 };
        for (const e of evs) {
          const ctx = `seed ${seed} ${e.type} ${e.handId} @${e.timestampMs}`;
          expect(ids.has(e.id), `${ctx}: duplicate id`).toBe(false);
          ids.add(e.id);
          expect(e.timestampMs, `${ctx}: time went back`).toBeGreaterThanOrEqual(lastEventT);
          lastEventT = e.timestampMs;
          const sim = sims[e.handId];
          perHand[e.handId]++;
          if (e.type === 'charge_start') {
            expect(sim.open, `${ctx}: charge already open`).toBeNull();
            expect(sample?.handId, `${ctx}: not caused by this hand's sample`).toBe(e.handId);
            sim.open = { generation: (sample as GestureSample).generation, aims: [] };
            bump('charge_start');
          } else if (e.type === 'charge_cancel') {
            expect(sim.open, `${ctx}: cancel without charge`).not.toBeNull();
            sim.open = null;
            expect(e.aim).toBeNull();
            bump(`cancel:${e.reason}`);
          } else {
            expect(sim.open, `${ctx}: release without open charge`).not.toBeNull();
            expect(sample, `${ctx}: release without a sample`).not.toBeNull();
            const s = sample as GestureSample;
            expect(s.handId, `${ctx}: release from another hand's sample`).toBe(e.handId);
            expect(s.fresh, `${ctx}: release while stale`).toBe(true);
            expect(s.aim, `${ctx}: release while aim invalid`).not.toBeNull();
            expect(s.generation, `${ctx}: release under another generation`).toBe(
              sim.open?.generation,
            );
            expect(
              sim.open?.aims.some((a) => a.x === e.aim.x && a.y === e.aim.y),
              `${ctx}: aim was never observed during this charge`,
            ).toBe(true);
            // A quick release is a basic shot (charge 0); otherwise at least the minimum.
            expect(e.charge === 0 || e.charge >= G.minChargeMs / G.fullChargeMs).toBe(true);
            expect(e.charge).toBeLessThanOrEqual(1);
            expect(
              s.timestampMs - sim.lastReleaseT,
              `${ctx}: inside the cooldown`,
            ).toBeGreaterThanOrEqual(G.cooldownMs);
            sim.lastReleaseT = s.timestampMs;
            sim.open = null;
            bump('release');
          }
        }
        // A single input can cause at most start, or cancel, or release per hand
        // (cancel + nothing else when a hand is dropped and re-acquired).
        expect(perHand.left).toBeLessThanOrEqual(1);
        expect(perHand.right).toBeLessThanOrEqual(1);
      };

      let t = 1000;
      for (let step = 0; step < 400; step++) {
        t += chance(0.002) ? rnd(260, 700) : rnd(8, 60);
        for (const handId of ['left', 'right'] as const) {
          const sim = sims[handId];
          if (t >= sim.phaseEnd) {
            const order = ['neutral', 'fist', 'open'] as const;
            const next = chance(0.06)
              ? 'noise'
              : sim.phase === 'noise'
                ? order[Math.floor(rng.next() * 3)]!
                : order[(order.indexOf(sim.phase as (typeof order)[number]) + 1) % 3]!;
            sim.phase = next;
            sim.phaseEnd =
              t +
              (next === 'fist'
                ? rnd(60, 2600)
                : next === 'open'
                  ? rnd(40, 900)
                  : next === 'neutral'
                    ? rnd(100, 900)
                    : rnd(50, 500));
          }
          if (chance(0.05)) continue; // dropped detection
          if (chance(0.003)) sim.generation++;
          if (chance(0.003)) sim.palm = { x: rnd(0.2, 1.5), y: rnd(0.2, 0.8) };
          else sim.palm = { x: sim.palm.x + rnd(-0.01, 0.01), y: sim.palm.y + rnd(-0.01, 0.01) };

          let openness: number;
          let ext: number;
          if (sim.phase === 'open') {
            openness = rnd(0.7, 1);
            ext = rnd(0.8, 1);
          } else if (sim.phase === 'fist') {
            openness = rnd(0, 0.2);
            ext = rnd(0, 0.3);
          } else if (sim.phase === 'neutral') {
            openness = rnd(0.35, 0.7);
            ext = rnd(0.45, 0.8);
          } else {
            openness = rnd(0, 1);
            ext = rnd(0, 1);
          }
          const sample: GestureSample = {
            handId,
            timestampMs: chance(0.03) ? t - rnd(0, 400) : t,
            generation: sim.generation,
            shape: shape(openness, ext, !chance(0.01)),
            aim: chance(0.03) ? null : { x: rnd(0, 1280), y: rnd(0, 720) },
            fresh: !chance(0.001),
            palm: sim.palm,
            handScale: 0.07,
          };
          // Record the aim first: the confirming sample itself may be the onset.
          if (sim.open && sample.aim && sample.generation === sim.open.generation) {
            sim.open.aims.push(sample.aim);
          }
          check(fsm.update(sample), sample);
        }
        if (chance(0.15)) check(fsm.tick(t + (chance(0.01) ? rnd(200, 400) : rnd(0, 150))), null);
        if (chance(0.004)) {
          check(fsm.reset(t), null);
          expect(fsm.getState('left')).toBe('LOST');
          expect(fsm.getState('right')).toBe('LOST');
        }
        if (chance(0.004)) {
          check(fsm.invalidate(chance(0.5) ? 'left' : 'right', 'lost', t), null);
        }
        for (const handId of ['left', 'right'] as const) {
          // The FSM's view of "charging" always matches the event stream.
          expect(fsm.getState(handId) === 'CHARGING').toBe(sims[handId].open !== null);
        }
      }
      // Stop: reset closes every open charge and nothing is left dangling.
      check(fsm.reset(t + 1), null);
      expect(sims.left.open).toBeNull();
      expect(sims.right.open).toBeNull();
      expect(fsm.tick(t + 10_000)).toEqual([]);
    }

    // The fuzz must actually exercise every path it claims to cover.
    expect(totals.release).toBeGreaterThan(SEEDS);
    for (const k of ['lost', 'stale', 'ambiguous', 'reset']) {
      expect(totals[`cancel:${k}`] ?? 0, k).toBeGreaterThan(20);
    }
    expect(totals.charge_start).toBe(
      totals.release! +
        Object.entries(totals)
          .filter(([k]) => k.startsWith('cancel:'))
          .reduce((a, [, v]) => a + v, 0),
    );
  }, 60_000); // CPU-heavy fuzz: explicit budget so slow or loaded machines don't time out
});
