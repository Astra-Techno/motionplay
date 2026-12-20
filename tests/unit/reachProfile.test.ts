import { describe, expect, it, vi } from 'vitest';
import {
  createDefaultCalibrationProfile,
  defaultMotionConfig,
  type ReachObservation,
  type ReachResult,
} from '@mp/motion-core';
import {
  REACH_STORAGE_PREFIX,
  applyReach,
  clearReach,
  loadReach,
  reachProfileFrom,
  saveReach,
  type ReachStorage,
} from '../../packages/game-kit/src/input/reachProfile';
import {
  createReachSession,
  mockObservationSource,
  observationFromMock,
  type ObservationSource,
} from '../../packages/game-kit/src/input/reachSession';
import { mockSnapshot } from '../../packages/game-kit/src/input/mockHands';

class MemStorage implements ReachStorage {
  data = new Map<string, string>();
  getItem(k: string): string | null {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.data.set(k, v);
  }
  removeItem(k: string): void {
    this.data.delete(k);
  }
}

const RESULT: ReachResult = {
  hands: {
    left: { minX: 0.1, maxX: 0.6, minY: 0.2, maxY: 0.7 },
    right: null,
  },
};

describe('reach persistence', () => {
  it('round-trips per source and validates with zod', () => {
    const s = new MemStorage();
    saveReach(reachProfileFrom('webrtc:phone', 9 / 16, true, RESULT), s);
    expect(s.data.has(REACH_STORAGE_PREFIX + 'webrtc:phone')).toBe(true);
    const back = loadReach('webrtc:phone', 9 / 16, s);
    expect(back?.hands.left?.bounds).toEqual(RESULT.hands.left);
    expect(back?.hands.right).toBeNull();
    expect(loadReach('webcam:other', 9 / 16, s)).toBeNull(); // other source
  });

  it('ignores a saved reach when the aspect (orientation) changed', () => {
    const s = new MemStorage();
    saveReach(reachProfileFrom('webrtc:phone', 9 / 16, true, RESULT), s);
    expect(loadReach('webrtc:phone', 16 / 9, s)).toBeNull();
  });

  it('ignores corrupt, malformed or degenerate data', () => {
    const s = new MemStorage();
    const key = REACH_STORAGE_PREFIX + 'x';
    s.setItem(key, '{not json');
    expect(loadReach('x', 1.7, s)).toBeNull();
    s.setItem(key, JSON.stringify({ version: 2 }));
    expect(loadReach('x', 1.7, s)).toBeNull();
    const bad = reachProfileFrom('x', 1.7, true, {
      hands: { left: { minX: 0.5, maxX: 0.4, minY: 0, maxY: 1 }, right: null },
    });
    s.setItem(key, JSON.stringify(bad));
    expect(loadReach('x', 1.7, s)).toBeNull();
    expect(loadReach('x', 1.7, null)).toBeNull();
  });

  it('reset clears the saved reach', () => {
    const s = new MemStorage();
    saveReach(reachProfileFrom('x', 1.7, true, RESULT), s);
    clearReach('x', s);
    expect(loadReach('x', 1.7, s)).toBeNull();
  });

  it('applyReach overrides only the fitted hands; null keeps the defaults', () => {
    const base = createDefaultCalibrationProfile('x', 9 / 16, 'webrtc');
    expect(applyReach(base, null)).toBe(base);
    const merged = applyReach(base, reachProfileFrom('x', 9 / 16, true, RESULT));
    expect(merged.hands.left?.bounds).toEqual(RESULT.hands.left);
    expect(merged.hands.right?.bounds).toEqual(
      defaultMotionConfig.calibration.defaultBoundsPortrait.right,
    );
  });

  it('survives storage that throws', () => {
    const throwing: ReachStorage = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('quota');
      },
      removeItem() {
        throw new Error('blocked');
      },
    };
    expect(loadReach('x', 1.7, throwing)).toBeNull();
    expect(() => saveReach(reachProfileFrom('x', 1.7, true, RESULT), throwing)).not.toThrow();
    expect(() => clearReach('x', throwing)).not.toThrow();
  });
});

describe('reach session', () => {
  function scripted(): {
    source: ObservationSource;
    push(o: ReachObservation): void;
    active(): boolean;
  } {
    let l: ((o: ReachObservation) => void) | null = null;
    return {
      source: (listener) => {
        l = listener;
        return () => {
          l = null;
        };
      },
      push: (o) => l?.(o),
      active: () => l !== null,
    };
  }

  it('runs both poses, reports the result once and detaches', () => {
    const src = scripted();
    const results: ReachResult[] = [];
    const session = createReachSession({
      source: src.source,
      mirror: true,
      onResult: (r) => results.push(r),
    });
    const phases: string[] = [];
    session.subscribe((v) => phases.push(v.phase));
    session.start();
    expect(src.active()).toBe(true);
    const pose = (t: number, y: number): ReachObservation => ({
      timestampMs: t,
      left: { x: 0.85, y },
      right: { x: 0.15, y },
    });
    let t = 0;
    for (; t < 3100; t += 33) src.push(pose(t, 0.5)); // get ready (ignored)
    for (; t < 4900; t += 33) src.push(pose(t, 0.2));
    for (; t < 8100; t += 33) src.push(pose(t, 0.5)); // get ready (ignored)
    for (; t < 10000; t += 33) src.push(pose(t, 0.7));
    expect(session.getView().phase).toBe('done');
    expect(results).toHaveLength(1);
    expect(results[0]!.hands.left).not.toBeNull();
    expect(src.active()).toBe(false);
    expect(phases).toEqual(expect.arrayContaining(['high', 'get_ready_low', 'low']));
  });

  it('cancel stops without a result; start() restarts from step 1', () => {
    const src = scripted();
    const results: ReachResult[] = [];
    const session = createReachSession({
      source: src.source,
      mirror: true,
      onResult: (r) => results.push(r),
    });
    session.start();
    src.push({ timestampMs: 0, left: { x: 0.8, y: 0.2 } });
    session.cancel();
    expect(src.active()).toBe(false);
    session.start();
    expect(session.getView().phase).toBe('get_ready_high');
    expect(session.getView().progress).toBe(0);
    expect(results).toEqual([]);
  });

  it('does not call onResult on failure', () => {
    const src = scripted();
    let called = false;
    const session = createReachSession({
      source: src.source,
      mirror: true,
      onResult: () => (called = true),
    });
    session.start();
    for (let t = 0; t < 14000; t += 33) {
      src.push({ timestampMs: t, left: { x: 0.5, y: 0.5 }, right: { x: 0.4, y: 0.5 } });
    }
    expect(session.getView().phase).toBe('failed');
    expect(called).toBe(false);
  });
});

describe('mock observations', () => {
  it('converts scripted logical hands into raw palm coordinates and skips absent hands', () => {
    const snap = mockSnapshot({
      left: { x: 640, y: 360 },
      right: { x: 900, y: 100, present: false },
    });
    const obs = observationFromMock(snap, 123);
    expect(obs.timestampMs).toBe(123);
    expect(obs.left).toBeDefined();
    expect(obs.right).toBeUndefined();
    const b = defaultMotionConfig.calibration.defaultBounds.left;
    // centre of the logical area = centre of the bounds, mirrored.
    expect(obs.left!.x).toBeCloseTo(1 - (b.minX + b.maxX) / 2, 6);
    expect(obs.left!.y).toBeCloseTo((b.minY + b.maxY) / 2, 6);
  });

  it('polls the snapshot on an interval and stops when unsubscribed', ({ onTestFinished }) => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const snap = mockSnapshot({ left: { x: 100, y: 100 } });
    const seen: number[] = [];
    const off = mockObservationSource(
      () => snap,
      () => 7,
      5,
    )((o) => seen.push(o.timestampMs));
    vi.advanceTimersByTime(40);
    off();
    const n = seen.length;
    expect(n).toBeGreaterThan(2);
    vi.advanceTimersByTime(20);
    expect(seen.length).toBe(n);
  });
});
