import { describe, expect, it } from 'vitest';
import type { CalibrationProfile, HandId, HandSample } from '../src/types';
import {
  TargetSampler,
  buildHandCalibration,
  calibrationProfileSchema,
  createCalibrationProfile,
  fitAffine,
  mapPalmToLogical,
  median,
  parseCalibrationProfile,
  profileMatchesSource,
  type CalibrationSamples,
} from '../src/tracking/calibration';
import { defaultMotionConfig as config } from '../src/config';
import { makeDetection } from './fixtures/hands';

function sample(
  id: HandId,
  x: number,
  y: number,
  t: number,
  opts: { generation?: number; confidence?: number } = {},
): HandSample {
  const d = makeDetection({ hand: id, center: { x, y }, confidence: opts.confidence }, t);
  return { ...d, id, generation: opts.generation ?? 1 };
}

describe('median', () => {
  it('handles odd, even, empty', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBeNaN();
  });
});

describe('TargetSampler', () => {
  const feed = (s: TargetSampler, n: number, f: (i: number) => HandSample) => {
    let last;
    for (let i = 0; i < n; i++) last = s.add(f(i));
    return last;
  };

  it('returns the median after the stable window, robust to a small outlier', () => {
    const s = new TargetSampler('right');
    // 20 samples at 30 ms => 570 ms; one in-jitter outlier does not move the median.
    const r = feed(s, 20, (i) =>
      sample('right', i === 5 ? 0.512 : 0.5, i === 5 ? 0.41 : 0.4, i * 30),
    );
    expect(r?.state).toBe('done');
    if (r?.state === 'done') {
      expect(r.median.x).toBeCloseTo(0.5, 6);
      expect(r.median.y).toBeCloseTo(0.4, 6);
    }
  });

  it('an unstable jump restarts the window instead of polluting the median', () => {
    const s = new TargetSampler('right');
    feed(s, 10, (i) => sample('right', 0.2, 0.2, i * 30));
    const jump = s.add(sample('right', 0.6, 0.6, 300));
    expect(jump).toEqual({ state: 'rejected', reason: 'unstable' });
    const r = feed(s, 20, (i) => sample('right', 0.6, 0.6, 330 + i * 30));
    expect(r?.state).toBe('done');
    if (r?.state === 'done') expect(r.median.x).toBeCloseTo(0.6, 6);
  });

  it('rejects low confidence and restarts', () => {
    const s = new TargetSampler('left');
    feed(s, 10, (i) => sample('left', 0.5, 0.5, i * 30));
    const r = s.add(sample('left', 0.5, 0.5, 300, { confidence: 0.3 }));
    expect(r).toEqual({ state: 'rejected', reason: 'low_confidence' });
    const after = s.add(sample('left', 0.5, 0.5, 330));
    expect(after.state).toBe('collecting');
    if (after.state === 'collecting') expect(after.progress).toBe(0);
  });

  it('generation change restarts collection', () => {
    const s = new TargetSampler('right');
    feed(s, 15, (i) => sample('right', 0.5, 0.5, i * 30)); // 420 ms, nearly done
    const r = s.add(sample('right', 0.5, 0.5, 450, { generation: 2 }));
    expect(r).toEqual({ state: 'rejected', reason: 'generation' });
    // Window must now be measured from the new generation's first sample.
    const mid = s.add(sample('right', 0.5, 0.5, 600, { generation: 2 }));
    expect(mid.state).toBe('collecting');
    const end = s.add(sample('right', 0.5, 0.5, 960, { generation: 2 }));
    expect(end.state).toBe('done');
  });

  it('ignores the other hand', () => {
    const s = new TargetSampler('right');
    expect(s.add(sample('left', 0.1, 0.1, 0)).state).toBe('collecting');
    const r = feed(s, 20, (i) => sample('right', 0.5, 0.5, i * 30));
    expect(r?.state).toBe('done');
  });
});

// Reach in unmirrored coords for a mirrored camera: player's screen-left reach is image-right.
function reach(mirror: boolean): CalibrationSamples['reach'] {
  const L = mirror ? 0.8 : 0.2;
  const R = mirror ? 0.2 : 0.8;
  return {
    left: { x: L, y: 0.5 },
    right: { x: R, y: 0.5 },
    up: { x: 0.5, y: 0.2 },
    down: { x: 0.5, y: 0.8 },
    neutral: { x: 0.5, y: 0.5 },
  };
}

function profileFor(mirror: boolean): CalibrationProfile {
  const r = buildHandCalibration({ reach: reach(mirror) }, { mirror });
  if (!r.ok) throw new Error('build failed');
  return createCalibrationProfile({
    sourceId: 'webcam:a',
    sourceAspect: 16 / 9,
    mirror,
    hands: { left: r.calibration, right: r.calibration },
  });
}

describe('buildHandCalibration', () => {
  it('stores bounds post-mirror', () => {
    const r = buildHandCalibration({ reach: reach(true) }, { mirror: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.calibration.bounds.minX).toBeCloseTo(0.2);
      expect(r.calibration.bounds.maxX).toBeCloseTo(0.8);
      expect(r.calibration.affine).toBeUndefined();
    }
  });

  it('rejects a tiny range on either axis', () => {
    const base = reach(false);
    const x = buildHandCalibration(
      { reach: { ...base, left: { x: 0.45, y: 0.5 }, right: { x: 0.55, y: 0.5 } } },
      { mirror: false },
    );
    expect(x).toEqual({ ok: false, reason: 'range_too_small' });
    const y = buildHandCalibration(
      { reach: { ...base, up: { x: 0.5, y: 0.48 }, down: { x: 0.5, y: 0.52 } } },
      { mirror: false },
    );
    expect(y).toEqual({ ok: false, reason: 'range_too_small' });
  });

  it('rejects non-finite samples', () => {
    const base = reach(false);
    const r = buildHandCalibration(
      { reach: { ...base, neutral: { x: NaN, y: 0 } } },
      { mirror: false },
    );
    expect(r).toEqual({ ok: false, reason: 'invalid_samples' });
  });

  // Synthetic linear camera: logical = A * palm + c (post-mirror).
  const t = config.calibration.targets;
  const lin = (mirror: boolean, noise: (i: number) => number = () => 0) => {
    // palm(unmirrored) so that post-mirror palm = ((lx - 128)/1280*0.6+0.2 ...)
    const inv = (p: { x: number; y: number }, i: number) => {
      const px = 0.2 + (p.x / 1280) * 0.6 + noise(i);
      const py = 0.2 + (p.y / 720) * 0.6;
      return { x: mirror ? 1 - px : px, y: py };
    };
    const [c, tl, tr, br, bl] = t.map(inv) as [
      ReturnType<typeof inv>,
      ReturnType<typeof inv>,
      ReturnType<typeof inv>,
      ReturnType<typeof inv>,
      ReturnType<typeof inv>,
    ];
    return { center: c, tl, tr, br, bl };
  };

  it('recovers an exact affine on synthetic linear data', () => {
    const r = buildHandCalibration({ reach: reach(true), targets: lin(true) }, { mirror: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.calibration.affine).toBeDefined();
      expect(r.affineResidualPx).toBeLessThan(1e-6);
      const p = createCalibrationProfile({
        sourceId: 's',
        sourceAspect: 1.78,
        mirror: true,
        hands: { left: null, right: r.calibration },
      });
      const palm = lin(true).tl; // unmirrored palm of the top-left target
      const m = mapPalmToLogical(p, 'right', palm, 1);
      expect(m?.x).toBeCloseTo(t[1]!.x, 4);
      expect(m?.y).toBeCloseTo(t[1]!.y, 4);
    }
  });

  it('drops the affine and keeps min/max when the residual is too high', () => {
    const r = buildHandCalibration(
      { reach: reach(false), targets: lin(false, (i) => (i === 2 ? 0.25 : 0)) },
      { mirror: false },
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.calibration.affine).toBeUndefined();
      expect(r.affineDropped).toBe(true);
      expect(r.affineResidualPx).toBeGreaterThan(config.calibration.affineMaxResidualPx);
    }
  });

  it('fitAffine returns null for collinear points', () => {
    const pairs = [0, 1, 2, 3].map((i) => ({
      palm: { x: i * 0.1, y: i * 0.1 },
      target: { x: i, y: i },
    }));
    expect(fitAffine(pairs)).toBeNull();
  });
});

describe('mapPalmToLogical', () => {
  it('no accidental inversion: palm toward image-left moves the reticle screen-right (mirrored)', () => {
    const p = profileFor(true);
    const a = mapPalmToLogical(p, 'right', { x: 0.6, y: 0.5 });
    const b = mapPalmToLogical(p, 'right', { x: 0.4, y: 0.5 }); // moved toward image-left
    expect(a && b && b.x > a.x).toBe(true);
  });

  it('mirror is applied exactly once (mirrored vs unmirrored profiles are exact mirror images)', () => {
    const pm = profileFor(true);
    const pu = profileFor(false);
    for (const x of [0.2, 0.35, 0.5, 0.7, 0.8]) {
      const m = mapPalmToLogical(pm, 'left', { x, y: 0.4 });
      const u = mapPalmToLogical(pu, 'left', { x: 1 - x, y: 0.4 });
      expect(m?.x).toBeCloseTo(u?.x ?? NaN, 6);
    }
    // Not inverted twice: the player's screen-left reach lands on the left edge.
    expect(mapPalmToLogical(pm, 'left', { x: 0.8, y: 0.5 })?.x).toBeCloseTo(0, 6);
    expect(mapPalmToLogical(pm, 'left', { x: 0.2, y: 0.5 })?.x).toBeCloseTo(1280, 6);
  });

  it('calibrated reach maps to the arena edges and neutral to centre', () => {
    const p = profileFor(false);
    expect(mapPalmToLogical(p, 'right', { x: 0.2, y: 0.5 })?.x).toBeCloseTo(0);
    expect(mapPalmToLogical(p, 'right', { x: 0.8, y: 0.5 })?.x).toBeCloseTo(1280);
    expect(mapPalmToLogical(p, 'right', { x: 0.5, y: 0.2 })?.y).toBeCloseTo(0);
    expect(mapPalmToLogical(p, 'right', { x: 0.5, y: 0.8 })?.y).toBeCloseTo(720);
    const c = mapPalmToLogical(p, 'right', { x: 0.5, y: 0.5 });
    expect(c?.x).toBeCloseTo(640);
    expect(c?.y).toBeCloseTo(360);
  });

  it('clamps beyond the corners', () => {
    const p = profileFor(false);
    expect(mapPalmToLogical(p, 'right', { x: -3, y: 9 })).toEqual({ x: 0, y: 720 });
    expect(mapPalmToLogical(p, 'right', { x: 5, y: -5 })).toEqual({ x: 1280, y: 0 });
  });

  it('applies sensitivity around the centre', () => {
    const p = profileFor(false);
    const m = mapPalmToLogical(p, 'right', { x: 0.65, y: 0.5 }, 0.5);
    // unscaled x = 960, centre 640 -> 640 + 320*0.5
    expect(m?.x).toBeCloseTo(800);
  });

  it('returns null for an uncalibrated hand or non-finite input', () => {
    const p = createCalibrationProfile({
      sourceId: 's',
      sourceAspect: 1.78,
      mirror: false,
      hands: { left: null, right: profileFor(false).hands.right },
    });
    expect(mapPalmToLogical(p, 'left', { x: 0.5, y: 0.5 })).toBeNull();
    expect(mapPalmToLogical(p, 'right', { x: NaN, y: 0.5 })).toBeNull();
  });
});

describe('profileMatchesSource', () => {
  const p = profileFor(true);
  it('matches same source and aspect within 2%', () => {
    expect(profileMatchesSource(p, 'webcam:a', 16 / 9)).toBe(true);
    expect(profileMatchesSource(p, 'webcam:a', (16 / 9) * 1.015)).toBe(true);
  });
  it('is stale on a different source or aspect > 2%', () => {
    expect(profileMatchesSource(p, 'webcam:b', 16 / 9)).toBe(false);
    expect(profileMatchesSource(p, 'webcam:a', (16 / 9) * 1.03)).toBe(false);
    expect(profileMatchesSource(p, 'webcam:a', 4 / 3)).toBe(false);
  });
});

describe('calibrationProfileSchema', () => {
  it('round-trips a profile through JSON', () => {
    const p = profileFor(true);
    const back = parseCalibrationProfile(JSON.parse(JSON.stringify(p)));
    expect(back).toEqual(p);
  });
  it('rejects bad version, non-finite and degenerate bounds', () => {
    const p = profileFor(true);
    expect(calibrationProfileSchema.safeParse({ ...p, version: 2 }).success).toBe(false);
    expect(parseCalibrationProfile({ ...p, sourceAspect: -1 })).toBeNull();
    expect(parseCalibrationProfile(null)).toBeNull();
    const flat = { minX: 0.5, maxX: 0.5, minY: 0, maxY: 1 };
    expect(
      parseCalibrationProfile({ ...p, hands: { left: { bounds: flat }, right: null } }),
    ).toBeNull();
  });
});
