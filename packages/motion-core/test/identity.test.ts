import { describe, expect, it } from 'vitest';
import type { HandId, HandSample, TrackingFrame } from '../src/types';
import type { DetectionFrame } from '../src/tracking/frameScheduler';
import {
  DEFAULT_HANDEDNESS_INVERTED,
  HandIdentityTracker,
  IDENTITY_DEFAULTS,
  defaultMirrorForSource,
  resolveHandedness,
  type IdentityConfig,
} from '../src/tracking/identity';
import { palmCenter } from '../src/tracking/handFeatures';
import {
  REST,
  buildSequence,
  crossingSequence,
  labelFlickerSequence,
  makeDetection,
  movingSequence,
  occlusionSequence,
  seededRng,
  steadySequence,
  teleportSequence,
  truthOf,
} from './fixtures/hands';
import { REAL_HANDS, realLandmarks } from './fixtures/realHands';

// NOTE: sequences come from the SYNTHETIC generator in tests/fixtures/hands.ts.
// They test the identity logic, not real inference.

function run(
  frames: readonly DetectionFrame[],
  tracker = new HandIdentityTracker(),
): TrackingFrame[] {
  return frames.map((f) => tracker.update(f));
}

/**
 * The safety property everything else builds on: one (id, generation) is one
 * physical hand, for ever. Charge lives inside a generation, so if this holds
 * charge can never move between hands. Also checks one sample per id per frame
 * and that generations never go backwards.
 */
function expectNoTransfer(out: readonly TrackingFrame[]): void {
  const owner = new Map<string, HandId>();
  const last: Record<HandId, number> = { left: 0, right: 0 };
  for (const frame of out) {
    const ids = frame.hands.map((h) => h.id);
    expect(new Set(ids).size, `duplicate id in frame ${frame.frameId}`).toBe(ids.length);
    expect(frame.hands.length).toBeLessThanOrEqual(2);
    for (const h of frame.hands) {
      const key = `${h.id}#${h.generation}`;
      const physical = truthOf(h);
      const seen = owner.get(key);
      if (seen === undefined) owner.set(key, physical);
      else expect(physical, `${key} moved between hands at frame ${frame.frameId}`).toBe(seen);
      expect(h.generation).toBeGreaterThanOrEqual(last[h.id]);
      expect(h.generation).toBeGreaterThan(0);
      last[h.id] = h.generation;
    }
  }
}

const sampleOf = (frame: TrackingFrame | undefined, id: HandId): HandSample | undefined =>
  frame?.hands.find((h) => h.id === id);
const gens = (out: readonly TrackingFrame[], id: HandId): number[] => [
  ...new Set(out.flatMap((f) => f.hands.filter((h) => h.id === id).map((h) => h.generation))),
];
/** Every sample's id equals its ground-truth hand. */
function expectCorrectIds(out: readonly TrackingFrame[]): void {
  for (const f of out) for (const h of f.hands) expect(h.id).toBe(truthOf(h));
}

describe('handedness and mirror conventions', () => {
  it('maps model labels to the subject hand by default, swapped when inverted', () => {
    expect(DEFAULT_HANDEDNESS_INVERTED).toBe(false);
    expect(IDENTITY_DEFAULTS.handednessInverted).toBe(DEFAULT_HANDEDNESS_INVERTED);
    expect(resolveHandedness('Left')).toBe('left');
    expect(resolveHandedness('Right')).toBe('right');
    expect(resolveHandedness('Left', true)).toBe('right');
    expect(resolveHandedness('Right', true)).toBe('left');
  });

  it('agrees with recorded real model output on unflipped photos', () => {
    for (const h of REAL_HANDS) expect(resolveHandedness(h.label), h.name).toBe(h.hand);
    // The photo of a person facing the camera: her right hand is on the image's left side
    // of her body, and the tracker names both hands correctly from a single frame.
    const woman = REAL_HANDS.filter((h) => h.name.startsWith('woman_hands'));
    expect(woman).toHaveLength(2);
    const out = new HandIdentityTracker({ acquireConfirmMs: 0 }).update({
      frameId: 1,
      sourceId: 'photo',
      timestampMs: 1,
      inferenceMs: 0,
      detections: woman.map((h) => ({
        timestampMs: 1,
        landmarks: realLandmarks(h),
        handedness: h.label,
        confidence: h.confidence,
        sourceWidth: h.sourceWidth,
        sourceHeight: h.sourceHeight,
      })),
    });
    expect(out.hands.map((h) => h.id)).toEqual(['left', 'right']);
  });

  it('every unmirrored source needs the calibration mirror', () => {
    expect(defaultMirrorForSource('webrtc')).toBe(true);
    expect(defaultMirrorForSource('webcam')).toBe(true);
    expect(defaultMirrorForSource('mock')).toBe(true);
  });

  it('mirror reasoning: the right hand of a player facing the camera is on the image left', () => {
    // Player moves the right hand further to THEIR right => smaller image x => after
    // x -> 1 - x (mirror) a larger screen x, i.e. the reticle moves right.
    const before = palmCenter(makeDetection({ hand: 'right', center: REST.right }).landmarks).x;
    const after = palmCenter(
      makeDetection({ hand: 'right', center: { x: REST.right.x - 0.1, y: 0.5 } }).landmarks,
    ).x;
    expect(REST.right.x).toBeLessThan(REST.left.x);
    expect(1 - after).toBeGreaterThan(1 - before);
  });

  it('does not touch landmarks (no mirroring in identity)', () => {
    const frames = steadySequence({ frames: 3 });
    const out = run(frames);
    out.forEach((f, i) => {
      for (const h of f.hands) {
        const src = frames[i]?.detections.find((d) => d.landmarks === h.landmarks);
        expect(src).toBeDefined();
        expect(h.handedness).toBe(src?.handedness);
        expect(h.confidence).toBe(src?.confidence);
        expect(h.sourceWidth).toBe(src?.sourceWidth);
      }
    });
  });

  it('handednessInverted swaps ids for a model with the opposite convention', () => {
    const frames = buildSequence({ frames: 10 }, () => [
      { hand: 'left', center: REST.left, labelInverted: true },
      { hand: 'right', center: REST.right, labelInverted: true },
    ]);
    const wrong = run(frames);
    for (const f of wrong) for (const h of f.hands) expect(h.id).not.toBe(truthOf(h));
    const tracker = new HandIdentityTracker({ handednessInverted: true });
    const fixed = run(frames, tracker);
    expectCorrectIds(fixed);
    // The diagnostic that tells the owner which case they are in.
    expect(tracker.getStats().sideAgreement).toBe(1);
    const t2 = new HandIdentityTracker();
    run(frames, t2);
    expect(t2.getStats().sideAgreement).toBe(0);
  });
});

describe('stable identity', () => {
  it('steady hands keep id and generation', () => {
    const out = run(steadySequence({ frames: 60, seed: 3 }));
    expectNoTransfer(out);
    expectCorrectIds(out);
    // A new track is confirmed over one more inference before it is emitted.
    expect(out[0]?.hands).toEqual([]);
    for (const f of out.slice(1)) expect(f.hands.map((h) => h.id)).toEqual(['left', 'right']);
    expect(gens(out, 'left')).toEqual([1]);
    expect(gens(out, 'right')).toEqual([1]);
  });

  it('passes frame metadata through', () => {
    const frames = steadySequence({ frames: 2, sourceId: 'webcam:abc' });
    const out = run(frames);
    expect(out[1]).toMatchObject({
      frameId: frames[1]?.frameId,
      sourceId: 'webcam:abc',
      timestampMs: frames[1]?.timestampMs,
      inferenceMs: frames[1]?.inferenceMs,
    });
    expect(sampleOf(out[1], 'left')?.timestampMs).toBe(frames[1]?.timestampMs);
  });

  it('moving, rotating, closing hands keep id and generation', () => {
    for (const hz of [10, 20, 30]) {
      const out = run(movingSequence({ frames: hz * 4, hz, seed: 5 }));
      expectNoTransfer(out);
      expectCorrectIds(out);
      // Confirmation takes 40 ms: one extra inference up to 25 Hz, two at 30 Hz.
      expect(out.slice(2).every((f) => f.hands.length === 2)).toBe(true);
      expect(gens(out, 'left')).toEqual([1]);
      expect(gens(out, 'right')).toEqual([1]);
    }
  });

  it('works across aspect ratios and hand sizes', () => {
    for (const [sourceWidth, sourceHeight] of [
      [1280, 720],
      [640, 480],
      [720, 1280],
    ] as const) {
      for (const scale of [0.035, 0.07, 0.15]) {
        const out = run(movingSequence({ frames: 60, sourceWidth, sourceHeight, scale }));
        expectNoTransfer(out);
        expectCorrectIds(out);
        expect(gens(out, 'left')).toEqual([1]);
        expect(gens(out, 'right')).toEqual([1]);
      }
    }
  });

  it('a fast but humanly possible sweep keeps the generation', () => {
    // 0.5 of the frame width in 0.4 s at 20 Hz: ~16 hand scales/s.
    const out = run(
      buildSequence({ frames: 9 }, ({ u }) => [
        { hand: 'right', center: { x: 0.2 + 0.5 * u, y: 0.5 } },
      ]),
    );
    expect(gens(out, 'right')).toEqual([1]);
    expect(out.slice(1).every((f) => f.hands.length === 1)).toBe(true);
  });

  it('one hand present', () => {
    for (const hand of ['left', 'right'] as const) {
      const out = run(steadySequence({ frames: 30, hands: [hand] }));
      expectNoTransfer(out);
      expect(out.slice(1).every((f) => f.hands.length === 1 && f.hands[0]?.id === hand)).toBe(true);
      expect(gens(out, hand)).toEqual([1]);
    }
  });

  it('no hands', () => {
    const tracker = new HandIdentityTracker();
    const out = run(
      buildSequence({ frames: 5 }, () => []),
      tracker,
    );
    expect(out.every((f) => f.hands.length === 0)).toBe(true);
    expect(tracker.getStats().generations).toEqual({ left: 0, right: 0 });
  });
});

describe('acquisition', () => {
  it('a hand is emitted from its second sighting, with generation 1', () => {
    const out = run(steadySequence({ frames: 4, hands: ['right'] }));
    expect(out.map((f) => f.hands.map((h) => [h.id, h.generation]))).toEqual([
      [],
      [['right', 1]],
      [['right', 1]],
      [['right', 1]],
    ]);
  });

  it('a wrong label on the first sighting never produces a sample under the wrong id', () => {
    const tracker = new HandIdentityTracker();
    const out = run(
      labelFlickerSequence({ frames: 10, hands: ['right'], flip: ({ i }) => i === 0 }),
      tracker,
    );
    expectCorrectIds(out);
    expect(out.slice(0, 3).every((f) => f.hands.length === 0)).toBe(true);
    expect(out.slice(3).every((f) => f.hands[0]?.id === 'right')).toBe(true);
    expect(tracker.getStats().rejectedAcquisitions).toBe(1);
  });

  it('a hand seen for a single frame emits nothing', () => {
    const out = run(buildSequence({ frames: 10 }, ({ i }) => (i === 3 ? [{ hand: 'left' }] : [])));
    expect(out.every((f) => f.hands.length === 0)).toBe(true);
  });
});

describe('label flicker', () => {
  it('short flicker on one hand changes nothing', () => {
    const tracker = new HandIdentityTracker();
    const out = run(
      labelFlickerSequence({
        frames: 80,
        flip: ({ i }, hand) => hand === 'right' && (i % 10 === 4 || i % 10 === 5),
      }),
      tracker,
    );
    expectNoTransfer(out);
    expectCorrectIds(out);
    expect(out.slice(1).every((f) => f.hands.length === 2)).toBe(true);
    expect(gens(out, 'left')).toEqual([1]);
    expect(gens(out, 'right')).toEqual([1]);
    expect(tracker.getStats().labelInvalidations).toBe(0);
  });

  it('random independent flicker (10% per hand) never swaps ids', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rng = seededRng(seed * 101);
      const out = run(labelFlickerSequence({ frames: 120, seed, flip: () => rng.next() < 0.1 }));
      expectNoTransfer(out);
      // A hand can start under the wrong id if its first two labels are both wrong;
      // that heals (with a new generation) well within a second.
      expectCorrectIds(out.slice(20));
    }
  });

  it('flicker on a single visible hand keeps its id', () => {
    const out = run(
      labelFlickerSequence({ frames: 60, hands: ['left'], flip: ({ i }) => i % 7 === 3 }),
    );
    expect(out.slice(1).every((f) => f.hands.length === 1 && f.hands[0]?.id === 'left')).toBe(true);
    expect(gens(out, 'left')).toEqual([1]);
  });

  it('both labels wrong at once, hands far apart: position wins, nothing changes', () => {
    const out = run(labelFlickerSequence({ frames: 40, flip: ({ i }) => i === 20 }));
    expectCorrectIds(out);
    expect(out.slice(1).every((f) => f.hands.length === 2)).toBe(true);
    expect(gens(out, 'left')).toEqual([1]);
    expect(gens(out, 'right')).toEqual([1]);
  });

  it('both labels wrong at once with hands close together: invalidated, not guessed', () => {
    // 1.5 hand scales apart: a swap within one frame is physically possible.
    const centers = { right: { x: 0.47, y: 0.5 }, left: { x: 0.53, y: 0.5 } };
    const tracker = new HandIdentityTracker();
    const out = run(
      labelFlickerSequence({ frames: 40, centers, flip: ({ i }) => i === 20 }),
      tracker,
    );
    expectNoTransfer(out);
    expect(out[20]?.hands).toHaveLength(0);
    expect(tracker.getStats().ambiguityInvalidations).toBe(2);
    expect(sampleOf(out[19], 'left')?.generation).toBe(1);
    expect(out[21]?.hands).toHaveLength(0); // reacquired, not yet confirmed
    expect(sampleOf(out[22], 'left')?.generation).toBe(2);
    expect(sampleOf(out[22], 'right')?.generation).toBe(2);
    expectCorrectIds(out);
  });

  it('a label that stays wrong (swap without positional support) invalidates, then reacquires', () => {
    // One hand, acquired as 'right'; from frame 20 the model insists it is 'Left'.
    const tracker = new HandIdentityTracker();
    const out = run(
      labelFlickerSequence({ frames: 60, hands: ['right'], flip: ({ i }) => i >= 20 }),
      tracker,
    );
    // Not instantly...
    expect(sampleOf(out[22], 'right')?.generation).toBe(1);
    // ...but it is never silently relabelled within a generation:
    const dropAt = out.findIndex((f, i) => i > 20 && f.hands.length === 0);
    expect(dropAt).toBeGreaterThan(24);
    expect(dropAt).toBeLessThan(40);
    expect(out[dropAt + 2]?.hands.map((h) => [h.id, h.generation])).toEqual([['left', 1]]);
    expect(out.slice(dropAt + 2).every((f) => f.hands[0]?.id === 'left')).toBe(true);
    expect(tracker.getStats().labelInvalidations).toBe(1);
  });

  it('both hands persistently labelled as swapped: both invalidated together', () => {
    const tracker = new HandIdentityTracker();
    const out = run(labelFlickerSequence({ frames: 60, flip: ({ i }) => i >= 20 }), tracker);
    expect(tracker.getStats().labelInvalidations).toBe(2);
    const dropAt = out.findIndex((f, i) => i > 20 && f.hands.length === 0);
    expect(dropAt).toBeGreaterThan(24);
    // Before: generation 1 with the original ids; after: new generations.
    expect(out[dropAt + 1]?.hands).toHaveLength(0);
    for (const f of out.slice(0, dropAt)) {
      for (const h of f.hands) expect(h.generation).toBe(1);
    }
    for (const f of out.slice(dropAt + 2)) {
      expect(f.hands).toHaveLength(2);
      for (const h of f.hands) expect(h.generation).toBe(2);
    }
    expectNoTransfer(out);
  });

  it('two hands that the model gives the same label: the second is named by elimination, stably', () => {
    const tracker = new HandIdentityTracker();
    // The left hand is always reported "Right" (with lower confidence).
    const out = run(
      buildSequence({ frames: 60 }, () => [
        { hand: 'right', center: REST.right, confidence: 0.97 },
        { hand: 'left', center: REST.left, labelFlip: true, confidence: 0.8 },
      ]),
      tracker,
    );
    expectNoTransfer(out);
    expectCorrectIds(out);
    expect(out.slice(1).every((f) => f.hands.length === 2)).toBe(true);
    expect(gens(out, 'left')).toEqual([1]);
    expect(tracker.getStats().labelInvalidations).toBe(0);
  });
});

describe('crossing hands', () => {
  it('hands passing through each other: both invalidated, new generations afterwards', () => {
    const tracker = new HandIdentityTracker();
    const out = run(crossingSequence({ frames: 81, seed: 2 }), tracker);
    expectNoTransfer(out);
    expectCorrectIds(out);
    expect(tracker.getStats().ambiguityInvalidations).toBeGreaterThanOrEqual(2);
    const first = out[1];
    const last = out[out.length - 1];
    for (const id of ['left', 'right'] as const) {
      expect(sampleOf(first, id)?.generation).toBe(1);
      expect(sampleOf(last, id)?.generation).toBeGreaterThan(1);
    }
    // While overlapping, nothing is emitted at all.
    expect(out[40]?.hands).toHaveLength(0);
  });

  it('never transfers a generation, whatever the labels do during the crossing (fuzz)', () => {
    let bumped = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const rng = seededRng(seed);
      const pFlip = [0, 0.1, 0.3, 0.5][seed % 4] as number;
      const frames = 12 + Math.floor(rng.next() * 70); // slow to very fast crossings
      const yGap = [0, 0.03, 0.08, 0.2][Math.floor(rng.next() * 4)] as number;
      const hide = ([undefined, 'left', 'right'] as const)[Math.floor(rng.next() * 3)];
      const hz = [10, 15, 20, 30][Math.floor(rng.next() * 4)] as number;
      const out = run(
        crossingSequence({
          frames,
          seed,
          yGap,
          hz,
          ...(hide ? { hide, hideWithin: 0.8 + rng.next() * 1.5 } : {}),
          // labels only misbehave while the hands are near each other
          flip: ({ u }) => Math.abs(u - 0.5) < 0.2 && rng.next() < pFlip,
        }),
      );
      expectNoTransfer(out);
      const last = out[out.length - 1];
      if ((sampleOf(last, 'left')?.generation ?? 2) > 1) bumped++;
    }
    expect(bumped).toBeGreaterThan(50); // the conservative path is really exercised
  });

  it('hands passing with clear vertical separation and good labels keep their generations', () => {
    // 0.25 image heights apart = ~3.5 hand scales: never close, never ambiguous.
    const out = run(crossingSequence({ frames: 81, yGap: 0.25 }));
    expectNoTransfer(out);
    expectCorrectIds(out);
    expect(out.slice(1).every((f) => f.hands.length === 2)).toBe(true);
    expect(gens(out, 'left')).toEqual([1]);
    expect(gens(out, 'right')).toEqual([1]);
  });

  it('one hand hidden behind the other mid-crossing: correct continuity or bump, never a swap', () => {
    for (const hide of ['left', 'right'] as const) {
      for (const hideWithin of [1.0, 1.5, 2.5]) {
        const out = run(crossingSequence({ frames: 61, hide, hideWithin }));
        expectNoTransfer(out);
        expectCorrectIds(out);
      }
    }
  });

  it('a two-frame positional swap with labels that deny it is invalidated', () => {
    // Hands 1.5 scales apart exchange places between two frames; labels stay truthful.
    const a = { x: 0.47, y: 0.5 };
    const b = { x: 0.53, y: 0.5 };
    const out = run(
      buildSequence({ frames: 30 }, ({ i }) => [
        { hand: 'right', center: i < 15 ? a : b },
        { hand: 'left', center: i < 15 ? b : a },
      ]),
    );
    expectNoTransfer(out);
    expectCorrectIds(out);
    expect(sampleOf(out[29], 'left')?.generation).toBe(2);
    expect(sampleOf(out[29], 'right')?.generation).toBe(2);
  });
});

describe('randomised play (fuzz)', () => {
  /**
   * Two hands wander over the same region (so they cross often) with random
   * label errors, missed detections, pose changes and far-away spurious
   * detections. Returns how many runs broke the one-generation-one-hand rule.
   */
  function fuzz(mode: 'drop' | 'flip' | 'both', runs: number) {
    let transfers = 0;
    let samples = 0;
    let correct = 0;
    let possible = 0;
    for (let seed = 1; seed <= runs; seed++) {
      const rng = seededRng(seed * 7919);
      const r = (lo: number, hi: number): number => lo + rng.next() * (hi - lo);
      const path = () => {
        const [ax, ay, fx, fy] = [r(0.05, 0.3), r(0.05, 0.25), r(0.3, 1.2), r(0.3, 1.2)];
        const [px, py, cx] = [r(0, 6), r(0, 6), r(0.35, 0.65)];
        return (tSec: number) => ({
          x: cx + ax * Math.sin(fx * tSec * 2 + px),
          y: 0.5 + ay * Math.sin(fy * tSec * 2 + py),
        });
      };
      const paths = { left: path(), right: path() };
      const pFlip = mode === 'drop' ? 0 : r(0, 0.15);
      const pDrop = mode === 'flip' ? 0 : r(0, 0.12);
      const pSpurious = r(0, 0.05);
      const hz = [12, 20, 25][seed % 3] as number;
      const spurious = (tSec: number) => {
        if (rng.next() >= pSpurious) return null;
        const hand = rng.next() < 0.5 ? ('left' as const) : ('right' as const);
        const center = { x: r(0.1, 0.9), y: r(0.1, 0.9) };
        // Only where it cannot be mistaken for a real hand (> 4.5 hand scales away).
        const far = (['left', 'right'] as const).every((h) => {
          const c = paths[h](tSec);
          return Math.hypot(((c.x - center.x) * 16) / 9, c.y - center.y) > 4.5 * 0.07;
        });
        return far ? { hand, center } : null;
      };
      const frames = buildSequence({ frames: 200, hz, seed }, ({ i }) => {
        const tSec = i / hz;
        return [
          ...(['left', 'right'] as const).map((hand) =>
            rng.next() < pDrop
              ? null
              : {
                  hand,
                  center: paths[hand](tSec),
                  labelFlip: rng.next() < pFlip,
                  confidence: r(0.7, 0.99),
                  curl: r(0, 1),
                  rotationDeg: r(-40, 40),
                },
          ),
          spurious(tSec),
        ];
      });
      const out = run(frames);
      const owner = new Map<string, HandId>();
      let broken = false;
      out.forEach((f, i) => {
        possible += Math.min(2, frames[i]?.detections.length ?? 0);
        expect(new Set(f.hands.map((h) => h.id)).size).toBe(f.hands.length);
        for (const h of f.hands) {
          samples++;
          if (h.id === truthOf(h)) correct++;
          const key = `${h.id}#${h.generation}`;
          const seen = owner.get(key);
          if (seen === undefined) owner.set(key, truthOf(h));
          else if (seen !== truthOf(h)) broken = true;
        }
      });
      if (broken) transfers++;
    }
    return { transfers, emitted: samples / possible, correct: correct / samples };
  }

  it('missed detections alone: no generation moves between hands (300 runs)', () => {
    const res = fuzz('drop', 300);
    expect(res.transfers).toBe(0);
    expect(res.emitted).toBeGreaterThan(0.9);
    expect(res.correct).toBeGreaterThan(0.999);
  }, 60_000);

  it('label errors alone: no generation moves between hands (300 runs)', () => {
    // Known residual (1 of 2000 seeds): the hands exchange places between two
    // consecutive frames without ever being seen overlapping AND one label is wrong
    // in that frame. That is identical, cue for cue, to "nobody moved, one label
    // flickered". Needs each hand at >= ~1.4 m/s at 12 Hz (>= ~2.5 m/s at 20 Hz).
    const res = fuzz('flip', 300);
    expect(res.transfers).toBe(0);
    expect(res.emitted).toBeGreaterThan(0.9);
    expect(res.correct).toBeGreaterThan(0.99);
  }, 60_000);

  it('label errors and missed detections together: still safe on these seeds, and still useful', () => {
    // Known residual, found by running 2000 seeds of this mode (4 runs affected): if, in the
    // SAME frame, one hand's detection is missed and the other hand's label is wrong while the
    // hands are within ~1.5 hand scales (or it jumps far at a low frame rate), position and
    // label both point at the wrong track and no rule can tell. The label evidence then drops
    // the track within ~0.5 s. This test pins the first 300 seeds, which are clean.
    const res = fuzz('both', 300);
    expect(res.transfers).toBe(0);
    expect(res.emitted).toBeGreaterThan(0.9);
    expect(res.correct).toBeGreaterThan(0.99);
  }, 60_000);
});

describe('occlusion, loss and reacquisition', () => {
  // 20 Hz: frame period 50 ms; grace 250 ms.
  it('a gap within the grace period keeps the generation', () => {
    const out = run(occlusionSequence({ frames: 40, hand: 'left', gapStart: 10, gapEnd: 14 })); // 250 ms unseen
    expectNoTransfer(out);
    expectCorrectIds(out);
    expect(out[11]?.hands.map((h) => h.id)).toEqual(['right']);
    expect(gens(out, 'left')).toEqual([1]);
    expect(gens(out, 'right')).toEqual([1]);
  });

  it('a gap beyond the grace period bumps the generation of that hand only', () => {
    const tracker = new HandIdentityTracker();
    const out = run(
      occlusionSequence({ frames: 40, hand: 'left', gapStart: 10, gapEnd: 16 }),
      tracker,
    ); // 350 ms
    expectNoTransfer(out);
    expectCorrectIds(out);
    expect(gens(out, 'left')).toEqual([1, 2]);
    expect(gens(out, 'right')).toEqual([1]);
    expect(out[16]?.hands.map((h) => h.id)).toEqual(['right']);
    expect(sampleOf(out[17], 'left')?.generation).toBe(2);
    expect(tracker.getStats().expirations).toBe(1);
  });

  it('grace is measured in time, not frames', () => {
    const slow = run(
      occlusionSequence({ frames: 20, hz: 10, hand: 'right', gapStart: 5, gapEnd: 7 }),
    ); // 300 ms
    expect(gens(slow, 'right')).toEqual([1, 2]);
    const fast = run(
      occlusionSequence({ frames: 60, hz: 30, hand: 'right', gapStart: 5, gapEnd: 11 }),
    ); // 233 ms
    expect(gens(fast, 'right')).toEqual([1]);
  });

  it('every reacquisition after loss bumps the generation', () => {
    const out = run(
      buildSequence({ frames: 100 }, ({ i }) =>
        i % 25 < 12 ? [{ hand: 'right', center: REST.right }] : [],
      ),
    );
    expect(gens(out, 'right')).toEqual([1, 2, 3, 4]);
    expectNoTransfer(out);
  });

  it('the hidden hand reappearing elsewhere within grace is still the same hand if reachable', () => {
    const out = run(
      buildSequence({ frames: 30 }, ({ i }) => [
        { hand: 'right', center: REST.right },
        i >= 10 && i < 13
          ? null
          : { hand: 'left', center: i < 10 ? REST.left : { x: 0.75, y: 0.6 } },
      ]),
    );
    expectCorrectIds(out);
    expect(gens(out, 'left')).toEqual([1]);
  });

  it('a jump faster than max speed bumps the generation (teleport)', () => {
    const tracker = new HandIdentityTracker();
    const out = run(
      teleportSequence({
        frames: 30,
        hand: 'right',
        at: 15,
        to: { x: 0.45, y: 0.15 },
        hands: ['right'],
      }),
      tracker,
    );
    expect(sampleOf(out[14], 'right')?.generation).toBe(1);
    expect(out[15]?.hands).toHaveLength(0); // old track is not continued, new one not yet confirmed
    expect(sampleOf(out[16], 'right')?.generation).toBe(2);
    expect(gens(out, 'right')).toEqual([1, 2]);
    expect(tracker.getStats().teleports).toBe(1);
  });

  it('teleport of one hand leaves the other untouched', () => {
    const out = run(teleportSequence({ frames: 30, hand: 'left', at: 15, to: { x: 0.9, y: 0.1 } }));
    expectNoTransfer(out);
    expect(gens(out, 'left')).toEqual([1, 2]);
    expect(gens(out, 'right')).toEqual([1]);
  });

  it('a hand vanishing while the other appears where it could not have got to is a new track', () => {
    // right disappears, left appears far away in the same frame: no continuity between them.
    const out = run(
      buildSequence({ frames: 20 }, ({ i }) => [
        i < 10 ? { hand: 'right', center: REST.right } : { hand: 'left', center: REST.left },
      ]),
    );
    expectNoTransfer(out);
    expectCorrectIds(out);
  });

  it('a hand that reappears next to the other hand after a gap is not confused with it', () => {
    for (const flipOnReturn of [false, true]) {
      const out = run(
        buildSequence({ frames: 40 }, ({ i }) => [
          { hand: 'right', center: { x: 0.45, y: 0.5 } },
          i >= 10 && i < 13
            ? null
            : { hand: 'left', center: { x: 0.56, y: 0.5 }, labelFlip: flipOnReturn && i === 13 },
        ]),
      );
      expectNoTransfer(out);
    }
  });
});

describe('spurious and invalid detections', () => {
  it('a third detection is ignored and does not disturb the tracks', () => {
    const tracker = new HandIdentityTracker();
    const out = run(
      buildSequence({ frames: 40 }, ({ i }) => [
        { hand: 'left', center: REST.left },
        { hand: 'right', center: REST.right },
        i >= 10 && i < 20
          ? { hand: i % 2 ? 'left' : 'right', center: { x: 0.5, y: 0.15 }, confidence: 0.99 }
          : null,
      ]),
      tracker,
    );
    for (const f of out.slice(1)) {
      expect(f.hands).toHaveLength(2);
      for (const h of f.hands) {
        expect(h.id).toBe(truthOf(h));
        expect(palmCenter(h.landmarks).y).toBeGreaterThan(0.4);
      }
    }
    expect(gens(out, 'left')).toEqual([1]);
    expect(gens(out, 'right')).toEqual([1]);
    expect(tracker.getStats().ignoredDetections).toBe(10);
  });

  it('three detections on the very first frame yield at most two hands with distinct ids', () => {
    const out = run(
      buildSequence({ frames: 5 }, () => [
        { hand: 'left', center: REST.left, confidence: 0.9 },
        { hand: 'right', center: REST.right, confidence: 0.9 },
        { hand: 'right', center: { x: 0.5, y: 0.2 }, confidence: 0.7 },
      ]),
    );
    expectNoTransfer(out);
    for (const f of out.slice(1)) expect(f.hands.map((h) => h.id)).toEqual(['left', 'right']);
  });

  it('one hand reported twice with the same label is a single sample', () => {
    const tracker = new HandIdentityTracker();
    const out = run(
      buildSequence({ frames: 20 }, ({ i }) => [
        { hand: 'right', center: REST.right, confidence: 0.95 },
        i >= 5
          ? { hand: 'right', center: { x: REST.right.x + 0.004, y: 0.5 }, confidence: 0.7 }
          : null,
      ]),
      tracker,
    );
    expect(out.slice(1).every((f) => f.hands.length === 1 && f.hands[0]?.id === 'right')).toBe(
      true,
    );
    expect(gens(out, 'right')).toEqual([1]);
    expect(tracker.getStats().ambiguityInvalidations).toBe(0);
  });

  it('coincident detections with different labels are treated as two overlapping hands', () => {
    // Could be one hand reported twice, could be the other hand in front of it:
    // not distinguishable, so the track is invalidated rather than continued.
    const out = run(
      buildSequence({ frames: 20 }, ({ i }) => [
        { hand: 'right', center: REST.right },
        i >= 5 && i < 8 ? { hand: 'left', center: { x: REST.right.x + 0.004, y: 0.5 } } : null,
      ]),
    );
    expectNoTransfer(out);
    expect(out.slice(5, 8).every((f) => f.hands.length === 0)).toBe(true);
    expect(sampleOf(out[4], 'right')?.generation).toBe(1);
    expect(sampleOf(out[19], 'right')?.generation).toBe(2);
  });

  it('malformed detections are dropped', () => {
    const good = makeDetection({ hand: 'left', center: REST.left }, 1000);
    const nan = makeDetection({ hand: 'right', center: REST.right }, 1000);
    const broken = {
      ...nan,
      landmarks: nan.landmarks.map((p) => ({ ...p, x: NaN })) as unknown as typeof nan.landmarks,
    };
    const short = {
      ...nan,
      landmarks: nan.landmarks.slice(0, 20) as unknown as typeof nan.landmarks,
    };
    const tiny = makeDetection({ hand: 'right', center: REST.right, scale: 0.005 }, 1000);
    const out = new HandIdentityTracker({ acquireConfirmMs: 0 }).update({
      frameId: 1,
      sourceId: 's',
      timestampMs: 1000,
      inferenceMs: 1,
      detections: [broken, short, tiny, good],
    });
    expect(out.hands.map((h) => h.id)).toEqual(['left']);
  });

  it('a low-confidence label cannot start a track but can continue one', () => {
    const out = run(
      buildSequence({ frames: 20 }, ({ i }) => [
        { hand: 'right', center: REST.right, confidence: i < 5 || i >= 10 ? 0.52 : 0.9 },
      ]),
    );
    expect(out.slice(0, 6).every((f) => f.hands.length === 0)).toBe(true);
    expect(out.slice(6).every((f) => f.hands.length === 1)).toBe(true);
    expect(gens(out, 'right')).toEqual([1]);
  });
});

describe('reset, source change, clock, determinism', () => {
  it('reset drops tracks; generations continue upwards', () => {
    const tracker = new HandIdentityTracker();
    const frames = steadySequence({ frames: 20 });
    const a = run(frames.slice(0, 10), tracker);
    tracker.reset();
    expect(tracker.getStats().active).toEqual({ left: false, right: false });
    const b = run(frames.slice(10), tracker);
    expect(gens(a, 'left')).toEqual([1]);
    expect(gens(b, 'left')).toEqual([2]);
    expect(gens(b, 'right')).toEqual([2]);
    expectNoTransfer([...a, ...b]);
    expect(tracker.getStats().generations).toEqual({ left: 2, right: 2 });
  });

  it('a different sourceId or a non-increasing timestamp voids continuity', () => {
    const tracker = new HandIdentityTracker({ acquireConfirmMs: 0 });
    const frames = steadySequence({ frames: 6 });
    run(frames.slice(0, 2), tracker);
    const other = tracker.update({ ...(frames[2] as DetectionFrame), sourceId: 'webcam:other' });
    expect(other.hands.map((h) => h.generation)).toEqual([2, 2]);
    const again = tracker.update({
      ...(frames[3] as DetectionFrame),
      sourceId: 'webcam:other',
      timestampMs: 0,
    });
    expect(again.hands.map((h) => h.generation)).toEqual([3, 3]);
  });

  it('is deterministic', () => {
    const make = (): DetectionFrame[] =>
      crossingSequence({
        frames: 70,
        seed: 9,
        yGap: 0.03,
        flip: ({ i }) => i % 9 === 0,
        hide: 'left',
      });
    const sig = (out: TrackingFrame[]): string =>
      JSON.stringify(out.map((f) => f.hands.map((h) => [h.id, h.generation, h.landmarks[0].x])));
    const a = run(make());
    const b = run(make());
    expect(sig(a)).toBe(sig(b));
    // and independent of earlier, reset-away history apart from generation numbers
    const t = new HandIdentityTracker();
    run(steadySequence({ frames: 5 }), t);
    t.reset();
    const c = run(make(), t);
    expect(c.map((f) => f.hands.map((h) => h.id))).toEqual(a.map((f) => f.hands.map((h) => h.id)));
  });

  it('config overrides apply', () => {
    const cfg: Partial<IdentityConfig> = { occlusionGraceMs: 1000 };
    const out = run(
      occlusionSequence({ frames: 40, hand: 'left', gapStart: 10, gapEnd: 25 }),
      new HandIdentityTracker(cfg),
    );
    expect(gens(out, 'left')).toEqual([1]);
    const strict = new HandIdentityTracker({ maxSpeed: 2, gatingRadius: 0.2 });
    run(
      buildSequence({ frames: 9 }, ({ u }) => [
        { hand: 'right', center: { x: 0.2 + 0.5 * u, y: 0.5 } },
      ]),
      strict,
    );
    expect(strict.getStats().teleports).toBeGreaterThan(3);
    const immediate = run(
      steadySequence({ frames: 2 }),
      new HandIdentityTracker({ acquireConfirmMs: 0 }),
    );
    expect(immediate[0]?.hands).toHaveLength(2);
  });

  it('stats expose generations, activity and label evidence', () => {
    const tracker = new HandIdentityTracker();
    run(steadySequence({ frames: 10, hands: ['right'] }), tracker);
    const s = tracker.getStats();
    expect(s.generations).toEqual({ left: 0, right: 1 });
    expect(s.active).toEqual({ left: false, right: true });
    expect(s.labelEvidence.left).toBeNull();
    expect(s.labelEvidence.right).toBeGreaterThan(0.8);
    expect(s.acquisitions).toBe(1);
    expect(s.sideAgreement).toBeNull();
  });
});
