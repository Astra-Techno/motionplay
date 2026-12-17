import { describe, expect, it } from 'vitest';
import type { HandId, HandLandmarks } from '../src/types';
import { defaultMotionConfig as config } from '../src/config';
import {
  classifyHandShape,
  computeHandFeatures,
  handScale,
  palmCenter,
  palmFacing,
  palmNormal,
  sourceAspect,
  type HandShape,
} from '../src/tracking/handFeatures';
import { makeHandLandmarks, seededRng, type HandPose } from './fixtures/hands';
import { REAL_HANDS, realLandmarks } from './fixtures/realHands';

// NOTE: makeHandLandmarks is a SYNTHETIC hand model (see tests/fixtures/hands.ts).
// These tests prove the geometry, not real-world recognition accuracy.

const T = config.gesture;
const HANDS: readonly HandId[] = ['left', 'right'];
const ROTATIONS = Array.from({ length: 24 }, (_, i) => i * 15);
const ASPECTS = [
  { name: '16:9', sourceWidth: 1280, sourceHeight: 720 },
  { name: '4:3', sourceWidth: 640, sourceHeight: 480 },
  { name: '9:16', sourceWidth: 720, sourceHeight: 1280 },
] as const;

function classify(pose: HandPose, previous: HandShape = 'ambiguous'): HandShape {
  const lm = makeHandLandmarks(pose);
  const aspect = (pose.sourceWidth ?? 1280) / (pose.sourceHeight ?? 720);
  return classifyHandShape(computeHandFeatures(lm, aspect), T, previous);
}
function features(pose: HandPose) {
  const aspect = (pose.sourceWidth ?? 1280) / (pose.sourceHeight ?? 720);
  return computeHandFeatures(makeHandLandmarks(pose), aspect);
}

describe('open vs fist', () => {
  it('classifies an open hand and a fist at every in-plane rotation, both hands, both sides', () => {
    for (const hand of HANDS) {
      for (const facing of ['palm', 'back'] as const) {
        for (const rotationDeg of ROTATIONS) {
          const where = `${hand} ${facing} rot=${rotationDeg}`;
          expect(classify({ hand, facing, rotationDeg, curl: 0.05 }), where).toBe('open');
          expect(classify({ hand, facing, rotationDeg, curl: 1 }), where).toBe('fist');
        }
      }
    }
  });

  it('is independent of hand size and position in the frame', () => {
    for (const scale of [0.03, 0.07, 0.15, 0.3]) {
      for (const center of [
        { x: 0.1, y: 0.15 },
        { x: 0.5, y: 0.5 },
        { x: 0.9, y: 0.85 },
      ]) {
        expect(classify({ hand: 'right', scale, center, curl: 0 })).toBe('open');
        expect(classify({ hand: 'left', scale, center, curl: 1 })).toBe('fist');
      }
    }
    const small = features({ hand: 'right', scale: 0.03, curl: 0.3, rotationDeg: 40 });
    const large = features({ hand: 'right', scale: 0.3, curl: 0.3, rotationDeg: 40 });
    expect(small.openness).toBeCloseTo(large.openness, 6);
    expect(small.fistness).toBeCloseTo(large.fistness, 6);
  });

  it('is isotropic: the same physical pose gives the same scores at 16:9, 4:3 and 9:16', () => {
    for (const rotationDeg of [0, 45, 90, 200]) {
      const ref = features({ hand: 'left', rotationDeg, curl: 0.4, ...ASPECTS[0] });
      for (const a of ASPECTS) {
        const f = features({ hand: 'left', rotationDeg, curl: 0.4, ...a });
        expect(f.openness, `${a.name} rot=${rotationDeg}`).toBeCloseTo(ref.openness, 6);
        expect(f.fistness, `${a.name} rot=${rotationDeg}`).toBeCloseTo(ref.fistness, 6);
        expect(classify({ hand: 'left', rotationDeg, curl: 0, ...a })).toBe('open');
        expect(classify({ hand: 'left', rotationDeg, curl: 1, ...a })).toBe('fist');
      }
    }
  });

  it('would be wrong without aspect compensation (guards the test above)', () => {
    // Same landmarks interpreted with the wrong aspect: a sideways hand gets distorted.
    const pose: HandPose = { hand: 'right', rotationDeg: 90, curl: 0.4, ...ASPECTS[0] };
    const lm = makeHandLandmarks(pose);
    const right = computeHandFeatures(lm, 16 / 9);
    const wrong = computeHandFeatures(lm, 9 / 16);
    expect(Math.abs(right.openness - wrong.openness)).toBeGreaterThan(0.02);
  });

  it('tolerates mild out-of-plane rotation', () => {
    for (const hand of HANDS) {
      for (const yawDeg of [-35, -20, 0, 20, 35]) {
        for (const pitchDeg of [-25, 0, 25]) {
          const where = `${hand} yaw=${yawDeg} pitch=${pitchDeg}`;
          expect(classify({ hand, yawDeg, pitchDeg, curl: 0.05 }), where).toBe('open');
          expect(classify({ hand, yawDeg, pitchDeg, curl: 1 }), where).toBe('fist');
        }
      }
    }
  });

  it('does not depend on the absolute z offset', () => {
    const a = features({ hand: 'right', curl: 0.6, zOffset: 0 });
    const b = features({ hand: 'right', curl: 0.6, zOffset: 0.35 });
    expect(a.openness).toBeCloseTo(b.openness, 9);
    expect(a.fistness).toBeCloseTo(b.fistness, 9);
  });

  it('survives landmark jitter (seeded)', () => {
    const rng = seededRng(42);
    let wrong = 0;
    const n = 400;
    for (let i = 0; i < n; i++) {
      const hand = HANDS[i % 2] as HandId;
      const base: HandPose = {
        hand,
        scale: 0.08,
        rotationDeg: (i * 37) % 360,
        yawDeg: ((i * 13) % 40) - 20,
        jitter: 0.002, // 2.5% of the hand scale per coordinate
        rng,
      };
      if (classify({ ...base, curl: 0.05 }) !== 'open') wrong++;
      if (classify({ ...base, curl: 0.95 }) !== 'fist') wrong++;
    }
    expect(wrong).toBe(0);
  });

  it('never calls an open hand a fist or a fist open under heavy jitter', () => {
    const rng = seededRng(7);
    for (let i = 0; i < 400; i++) {
      const base: HandPose = {
        hand: 'right',
        scale: 0.06,
        rotationDeg: i * 11,
        jitter: 0.005,
        rng,
      };
      expect(classify({ ...base, curl: 0 })).not.toBe('fist');
      expect(classify({ ...base, curl: 1 })).not.toBe('open');
    }
  });

  it('scores move monotonically with curl', () => {
    let prevOpen = Infinity;
    let prevFist = -Infinity;
    for (let c = 0; c <= 1.0001; c += 0.05) {
      const f = features({ hand: 'left', curl: c });
      expect(f.openness).toBeLessThanOrEqual(prevOpen + 1e-9);
      expect(f.fistness).toBeGreaterThanOrEqual(prevFist - 1e-9);
      expect(f.openness).toBeGreaterThanOrEqual(0);
      expect(f.fistness).toBeLessThanOrEqual(1);
      prevOpen = f.openness;
      prevFist = f.fistness;
    }
    expect(features({ hand: 'left', curl: 0 }).openness).toBeGreaterThan(0.95);
    expect(features({ hand: 'left', curl: 1 }).fistness).toBeGreaterThan(0.95);
  });
});

describe('thumb and partial hands', () => {
  it('ignores the thumb entirely', () => {
    for (const curl of [0, 0.5, 1]) {
      const out = features({ hand: 'right', curl, thumbCurl: 0 });
      const tucked = features({ hand: 'right', curl, thumbCurl: 1 });
      expect(out.openness).toBe(tucked.openness);
      expect(out.fistness).toBe(tucked.fistness);
      expect(out.thumbExtension).toBeGreaterThan(tucked.thumbExtension);
    }
    expect(classify({ hand: 'right', curl: 0, thumbCurl: 1 })).toBe('open');
    expect(classify({ hand: 'right', curl: 1, thumbCurl: 0 })).toBe('fist'); // thumbs-up
  });

  it('partial fingers are ambiguous, never open and never fist', () => {
    const partials = [
      { index: 0, middle: 0, ring: 1, pinky: 1 }, // victory
      { index: 0, middle: 1, ring: 1, pinky: 1 }, // pointing
      { index: 0, middle: 0, ring: 0, pinky: 1 }, // three fingers
      { index: 1, middle: 0, ring: 0, pinky: 0 }, // one finger folded
      { index: 0, middle: 1, ring: 1, pinky: 0 }, // horns
    ];
    for (const hand of HANDS) {
      for (const curl of partials) {
        for (const rotationDeg of [0, 90, 210]) {
          const where = `${hand} ${JSON.stringify(curl)} rot=${rotationDeg}`;
          expect(classify({ hand, curl, rotationDeg }), where).toBe('ambiguous');
          // ...even when the previous class would make staying easier.
          expect(classify({ hand, curl, rotationDeg }, 'open'), where).toBe('ambiguous');
          expect(classify({ hand, curl, rotationDeg }, 'fist'), where).toBe('ambiguous');
        }
      }
    }
  });

  it('a half-closed hand is ambiguous', () => {
    expect(classify({ hand: 'left', curl: 0.5 })).toBe('ambiguous');
  });

  it('reports per-finger extension', () => {
    const f = features({ hand: 'right', curl: { index: 0, middle: 1, ring: 0, pinky: 1 } });
    expect(f.fingers.index.extension).toBeGreaterThan(0.9);
    expect(f.fingers.ring.extension).toBeGreaterThan(0.9);
    expect(f.fingers.middle.extension).toBeLessThan(0.1);
    expect(f.fingers.pinky.extension).toBeLessThan(0.1);
    expect(f.extension).toBeCloseTo(0.5, 1);
    expect(f.fingers.middle.flexionDeg).toBeGreaterThan(140);
    expect(f.fingers.index.reachRatio).toBeGreaterThan(1.6);
  });
});

describe('classifyHandShape thresholds', () => {
  const at = (openness: number, fistness: number) => ({
    ...features({ hand: 'right' }),
    openness,
    fistness,
  });

  it('uses enter thresholds from neutral and exit thresholds when already in the class', () => {
    const mid = (T.openEnter + T.openExit) / 2;
    expect(classifyHandShape(at(mid, 0), T)).toBe('ambiguous');
    expect(classifyHandShape(at(mid, 0), T, 'open')).toBe('open');
    expect(classifyHandShape(at(mid, 0), T, 'fist')).toBe('ambiguous');
    expect(classifyHandShape(at(T.openEnter, 0), T)).toBe('open');
    expect(classifyHandShape(at(T.openExit - 0.01, 0), T, 'open')).toBe('ambiguous');

    const curledMid = (T.fistEnter + T.fistExit) / 2; // on the extension scale
    expect(classifyHandShape(at(0, 1 - curledMid), T)).toBe('ambiguous');
    expect(classifyHandShape(at(0, 1 - curledMid), T, 'fist')).toBe('fist');
    expect(classifyHandShape(at(0, 1 - curledMid), T, 'open')).toBe('ambiguous');
    expect(classifyHandShape(at(0, 1 - T.fistEnter), T)).toBe('fist');
    expect(classifyHandShape(at(0, 1 - T.fistExit - 0.01), T, 'fist')).toBe('ambiguous');
  });

  it('gives hysteresis on a slowly closing synthetic hand', () => {
    let opened: number | null = null;
    let leftOpen: number | null = null;
    let state: HandShape = 'open';
    for (let c = 0; c <= 1; c += 0.01) {
      if (opened === null && classify({ hand: 'right', curl: c }) !== 'open') opened = c;
      state = classify({ hand: 'right', curl: c }, state);
      if (leftOpen === null && state !== 'open') leftOpen = c;
    }
    expect(opened).not.toBeNull();
    expect(leftOpen).not.toBeNull();
    expect(leftOpen as number).toBeGreaterThan(opened as number);
    expect(state).toBe('fist');
  });

  it('degenerate landmarks are ambiguous', () => {
    const zero = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
    const f0 = computeHandFeatures(zero as unknown as HandLandmarks, 16 / 9);
    expect(f0.valid).toBe(false);
    expect(classifyHandShape(f0, T, 'open')).toBe('ambiguous');
    const lm = makeHandLandmarks({ hand: 'left' }).map((p, i) => (i === 8 ? { ...p, x: NaN } : p));
    const f1 = computeHandFeatures(lm as unknown as HandLandmarks, 16 / 9);
    expect(f1.valid).toBe(false);
    expect(classifyHandShape(f1, T, 'fist')).toBe('ambiguous');
  });
});

describe('palm centre and scale', () => {
  it('palmCenter is the mean of landmarks 0,5,9,13,17 in normalized coords', () => {
    for (const a of ASPECTS) {
      const lm = makeHandLandmarks({
        hand: 'right',
        center: { x: 0.31, y: 0.62 },
        rotationDeg: 70,
        ...a,
      });
      const c = palmCenter(lm);
      expect(c.x).toBeCloseTo(0.31, 9);
      expect(c.y).toBeCloseTo(0.62, 9);
      const mean = [0, 5, 9, 13, 17].reduce((s, i) => s + (lm[i]?.x ?? 0), 0) / 5;
      expect(c.x).toBeCloseTo(mean, 12);
    }
  });

  it('handScale recovers the hand size across rotation, aspect, pose and tilt', () => {
    for (const a of ASPECTS) {
      for (const rotationDeg of [0, 30, 90, 135, 270]) {
        for (const curl of [0, 1]) {
          for (const [yawDeg, pitchDeg] of [
            [0, 0],
            [40, 0],
            [0, 40],
            [-30, -20],
          ] as const) {
            const pose = {
              hand: 'left' as const,
              scale: 0.08,
              rotationDeg,
              curl,
              yawDeg,
              pitchDeg,
              ...a,
            };
            const s = handScale(makeHandLandmarks(pose), a.sourceWidth / a.sourceHeight);
            expect(s, JSON.stringify(pose)).toBeGreaterThan(0.08 * 0.85);
            expect(s, JSON.stringify(pose)).toBeLessThan(0.08 * 1.1);
          }
        }
      }
    }
  });

  it('sourceAspect falls back to 1 on unusable dimensions', () => {
    expect(sourceAspect({ sourceWidth: 1280, sourceHeight: 720 })).toBeCloseTo(16 / 9);
    expect(sourceAspect({ sourceWidth: 0, sourceHeight: 0 })).toBe(1);
  });
});

describe('palm normal sign convention', () => {
  it('raw normal: right palm-to-camera has n.z < 0, left palm-to-camera n.z > 0', () => {
    const aspect = 16 / 9;
    expect(
      palmNormal(makeHandLandmarks({ hand: 'right', facing: 'palm' }), aspect)?.z,
    ).toBeLessThan(-0.9);
    expect(
      palmNormal(makeHandLandmarks({ hand: 'left', facing: 'palm' }), aspect)?.z,
    ).toBeGreaterThan(0.9);
    expect(
      palmNormal(makeHandLandmarks({ hand: 'right', facing: 'back' }), aspect)?.z,
    ).toBeGreaterThan(0.9);
    expect(palmNormal(makeHandLandmarks({ hand: 'left', facing: 'back' }), aspect)?.z).toBeLessThan(
      -0.9,
    );
  });

  it('palmFacing is positive for palm, negative for back, for both hands at all rotations', () => {
    for (const a of ASPECTS) {
      const aspect = a.sourceWidth / a.sourceHeight;
      for (const hand of HANDS) {
        for (const rotationDeg of ROTATIONS) {
          for (const curl of [0, 1]) {
            const palm = palmFacing(
              makeHandLandmarks({ hand, facing: 'palm', rotationDeg, curl, ...a }),
              hand,
              aspect,
            );
            const back = palmFacing(
              makeHandLandmarks({ hand, facing: 'back', rotationDeg, curl, ...a }),
              hand,
              aspect,
            );
            expect(palm.facing).toBeGreaterThan(0.95);
            expect(palm.facingCamera).toBeGreaterThan(0.97);
            expect(palm.normal.z).toBeLessThan(0); // out of the palm = towards the camera
            expect(back.facing).toBeLessThan(-0.95);
            expect(back.facingCamera).toBeLessThan(0.03);
          }
        }
      }
    }
  });

  it('degrades smoothly with yaw and passes through ~0 edge-on', () => {
    for (const hand of HANDS) {
      const at = (yawDeg: number) =>
        palmFacing(makeHandLandmarks({ hand, yawDeg }), hand, 16 / 9).facing;
      expect(at(0)).toBeGreaterThan(at(40));
      expect(at(40)).toBeGreaterThan(at(75));
      expect(at(40)).toBeCloseTo(Math.cos((40 * Math.PI) / 180), 1);
      expect(Math.abs(at(90))).toBeLessThan(0.1);
      expect(at(130)).toBeLessThan(0);
    }
  });

  it('a wrong hand identity flips the answer (why identity must be right)', () => {
    const lm = makeHandLandmarks({ hand: 'right', facing: 'palm' });
    expect(palmFacing(lm, 'right', 16 / 9).facing).toBeGreaterThan(0.9);
    expect(palmFacing(lm, 'left', 16 / 9).facing).toBeLessThan(-0.9);
  });

  it('degenerate palm gives a neutral score', () => {
    const zero = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
    expect(palmNormal(zero as unknown as HandLandmarks, 1)).toBeNull();
    expect(palmFacing(zero as unknown as HandLandmarks, 'left', 1).facingCamera).toBe(0.5);
  });
});

describe('real model output (recorded from sample photos)', () => {
  it.each(REAL_HANDS.map((h) => [h.name, h] as const))('%s', (_name, h) => {
    const lm = realLandmarks(h);
    const aspect = h.sourceWidth / h.sourceHeight;
    const f = computeHandFeatures(lm, aspect);
    expect(f.valid).toBe(true);
    expect(classifyHandShape(f, T)).toBe(h.shape);
    const facing = palmFacing(lm, h.hand, aspect).facing;
    if (h.facing === 'palm') expect(facing).toBeGreaterThan(0.2);
    else expect(facing).toBeLessThan(-0.2);
    // The model named the subject's own hand in an unflipped photo.
    expect(h.label).toBe(h.hand === 'left' ? 'Left' : 'Right');
  });
});
