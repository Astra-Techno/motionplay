import { describe, expect, it } from 'vitest';
import {
  FINGER_COUNT,
  HAND_POSE_TAU_MS,
  HandPoseFilter,
  RELAXED_CURL,
  computeFingerCurls,
  computeHandPose,
  computePalmRoll,
  createHandPose,
  isHandPoseSource,
  mousePoseTarget,
} from '../src/tracking/handPose';
import type { HandId, HandLandmarks } from '../src/types';
import { makeHandLandmarks } from './fixtures/hands';
import { REAL_HANDS, realLandmarks } from './fixtures/realHands';

const ASPECT = 1280 / 720;
const SRC = { sourceWidth: 1280, sourceHeight: 720 };
const HANDS: readonly HandId[] = ['left', 'right'];

function curls(landmarks: HandLandmarks): number[] {
  const out = new Array<number>(FINGER_COUNT).fill(-1);
  expect(computeFingerCurls(landmarks, ASPECT, out)).toBe(true);
  return out;
}

describe('finger curl from landmarks', () => {
  it('reads an open hand as straight fingers, both hands', () => {
    for (const hand of HANDS) {
      const c = curls(makeHandLandmarks({ hand, curl: 0 }));
      for (const v of c) expect(v).toBeLessThan(0.2);
    }
  });

  it('reads a fist as fully curled fingers, both hands', () => {
    for (const hand of HANDS) {
      const c = curls(makeHandLandmarks({ hand, curl: 1 }));
      for (const v of c.slice(1)) expect(v).toBeGreaterThan(0.85);
      expect(c[0]).toBeGreaterThan(0.85);
    }
  });

  it('is graded for partial curls and per-finger curls', () => {
    const half = curls(makeHandLandmarks({ hand: 'right', curl: 0.5 }));
    for (const v of half.slice(1)) {
      expect(v).toBeGreaterThan(0.2);
      expect(v).toBeLessThan(0.8);
    }
    const mixed = curls(
      makeHandLandmarks({ hand: 'right', curl: { index: 0, middle: 1, ring: 1, pinky: 1 } }),
    );
    expect(mixed[1]).toBeLessThan(0.2);
    expect(mixed[2]).toBeGreaterThan(0.85);
  });

  it('increases monotonically with the synthetic curl', () => {
    let prev = -1;
    for (const c of [0, 0.25, 0.5, 0.75, 1]) {
      const v = curls(makeHandLandmarks({ hand: 'left', curl: c }));
      const mean = v.slice(1).reduce((a, b) => a + b, 0) / 4;
      expect(mean).toBeGreaterThan(prev);
      prev = mean;
    }
  });

  it('is independent of in-plane rotation', () => {
    const a = curls(makeHandLandmarks({ hand: 'right', curl: 1, rotationDeg: 0 }));
    const b = curls(makeHandLandmarks({ hand: 'right', curl: 1, rotationDeg: 130 }));
    for (let i = 0; i < FINGER_COUNT; i++)
      expect(Math.abs((a[i] as number) - (b[i] as number))).toBeLessThan(0.05);
  });

  it('matches real recorded hands (open vs fist)', () => {
    for (const h of REAL_HANDS) {
      if (h.shape === 'ambiguous') continue;
      const out = new Array<number>(FINGER_COUNT).fill(0);
      const ok = computeFingerCurls(realLandmarks(h), h.sourceWidth / h.sourceHeight, out);
      expect(ok).toBe(true);
      const mean = out.slice(1).reduce((a, b) => a + b, 0) / 4;
      if (h.shape === 'open') expect(mean).toBeLessThan(0.35);
      else expect(mean).toBeGreaterThan(0.65);
    }
  });

  it('rejects degenerate landmarks and leaves the output untouched', () => {
    const lm = makeHandLandmarks({ hand: 'right', curl: 0 }).map(() => ({
      x: 0.5,
      y: 0.5,
      z: 0,
    })) as unknown as HandLandmarks;
    const out = [0.1, 0.2, 0.3, 0.4, 0.5];
    expect(computeFingerCurls(lm, ASPECT, out)).toBe(false);
    expect(out).toEqual([0.1, 0.2, 0.3, 0.4, 0.5]);
  });
});

describe('palm roll', () => {
  it('is zero with fingers up and follows in-plane rotation', () => {
    expect(
      computePalmRoll(makeHandLandmarks({ hand: 'right', curl: 0 }), ASPECT, false),
    ).toBeCloseTo(0, 1);
    const r = computePalmRoll(
      makeHandLandmarks({ hand: 'right', curl: 0, rotationDeg: 30 }),
      ASPECT,
      false,
    );
    expect(r).toBeCloseTo((30 * Math.PI) / 180, 1);
  });

  it('flips sign once when the profile is mirrored', () => {
    const lm = makeHandLandmarks({ hand: 'left', curl: 0, rotationDeg: 20 });
    expect(computePalmRoll(lm, ASPECT, true)).toBeCloseTo(-computePalmRoll(lm, ASPECT, false), 6);
  });

  it('computeHandPose fills both fields', () => {
    const pose = createHandPose();
    const lm = makeHandLandmarks({ hand: 'right', curl: 1, rotationDeg: 15 });
    expect(computeHandPose(lm, SRC, false, pose)).toBe(true);
    expect(pose.fingerCurl[2]).toBeGreaterThan(0.8);
    expect(pose.roll).toBeCloseTo((15 * Math.PI) / 180, 1);
  });
});

describe('pose smoothing', () => {
  const open = [0, 0, 0, 0, 0];
  const fist = [1, 1, 1, 1, 1];

  it('snaps on the first sample and after reset', () => {
    const f = new HandPoseFilter();
    const out = createHandPose();
    expect(f.read(out)).toBe(false);
    f.update(fist, 0.2, 100);
    expect(f.read(out)).toBe(true);
    expect(out.fingerCurl).toEqual(fist);
    expect(out.roll).toBe(0.2);
    f.reset();
    expect(f.hasPose).toBe(false);
    f.update(open, 0, 200);
    f.read(out);
    expect(out.fingerCurl).toEqual(open);
  });

  it('follows a step with the configured time constant', () => {
    const f = new HandPoseFilter();
    const out = createHandPose();
    f.update(open, 0, 0);
    f.update(fist, 0, HAND_POSE_TAU_MS);
    f.read(out);
    expect(out.fingerCurl[1]).toBeCloseTo(1 - Math.exp(-1), 6);
    for (let t = 2; t < 40; t++) f.update(fist, 0, t * HAND_POSE_TAU_MS);
    f.read(out);
    expect(out.fingerCurl[1]).toBeGreaterThan(0.999);
  });

  it('is frame-rate independent and ignores out-of-order samples', () => {
    const a = new HandPoseFilter();
    const b = new HandPoseFilter();
    const oa = createHandPose();
    const ob = createHandPose();
    a.update(open, 0, 0);
    b.update(open, 0, 0);
    a.update(fist, 0, 100);
    for (let t = 10; t <= 100; t += 10) b.update(fist, 0, t);
    b.update(open, 0, 50); // stale: ignored
    a.read(oa);
    b.read(ob);
    expect(ob.fingerCurl[2]).toBeCloseTo(oa.fingerCurl[2] as number, 6);
  });

  it('smooths roll on the shortest arc', () => {
    const f = new HandPoseFilter();
    const out = createHandPose();
    f.update(open, Math.PI - 0.1, 0);
    f.update(open, -Math.PI + 0.1, 30);
    f.read(out);
    expect(Math.abs(out.roll)).toBeGreaterThan(Math.PI - 0.2);
  });
});

describe('fallback and mouse poses', () => {
  it('relaxed pose is a loose, slightly curled hand', () => {
    expect(RELAXED_CURL).toHaveLength(FINGER_COUNT);
    for (const v of RELAXED_CURL) {
      expect(v).toBeGreaterThan(0.1);
      expect(v).toBeLessThan(0.6);
    }
  });

  it('mouse: button down is a fist, up is open', () => {
    const p = createHandPose();
    mousePoseTarget(true, p);
    expect(p.fingerCurl).toEqual([1, 1, 1, 1, 1]);
    mousePoseTarget(false, p);
    expect(p.fingerCurl).toEqual([0, 0, 0, 0, 0]);
    expect(p.roll).toBe(0);
  });

  it('recognises pose sources by duck typing', () => {
    expect(isHandPoseSource({ getHandPose: () => true })).toBe(true);
    expect(isHandPoseSource({})).toBe(false);
    expect(isHandPoseSource(null)).toBe(false);
  });
});
