import { describe, expect, it } from 'vitest';
import {
  BODY,
  FULL_ROI,
  FrameScheduler,
  MultiPlayerLock,
  PlayerLock,
  RoiTracker,
  appearanceDistance,
  blendAppearance,
  extractTorsoAppearance,
  isFullRoi,
  unmapDetectionFromRoi,
  type BodyAppearance,
  type BodyDetection,
  type BodyLandmark,
  type FrameProvider,
  type PixelFrame,
  type RoiRect,
  type TrackingBackend,
  type VideoFrameSample,
} from '../src';

function person(
  x: number,
  size: number,
  t: number,
  opts: { handUp?: boolean; appearance?: BodyAppearance } = {},
): BodyDetection {
  const aspect = 16 / 9;
  const lm: BodyLandmark[] = Array.from({ length: 33 }, () => ({
    x,
    y: 0.5,
    z: 0,
    visibility: 1,
  }));
  const shoulderY = 0.35;
  const set = (i: number, dx: number, dy: number): void => {
    lm[i] = { x: x + (dx * size) / aspect, y: shoulderY + dy * size, z: 0, visibility: 1 };
  };
  set(BODY.nose, 0, -0.5);
  set(BODY.leftShoulder, 0.35, 0);
  set(BODY.rightShoulder, -0.35, 0);
  set(BODY.leftHip, 0.25, 1);
  set(BODY.rightHip, -0.25, 1);
  set(BODY.leftWrist, 0.45, opts.handUp ? -1.2 : 0.9);
  set(BODY.rightWrist, -0.45, 0.9);
  return {
    timestampMs: t,
    landmarks: lm,
    sourceWidth: 1280,
    sourceHeight: 720,
    ...(opts.appearance ? { appearance: opts.appearance } : {}),
  };
}

function solidFrame(width: number, height: number, r: number, g: number, b: number): PixelFrame {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return { data, width, height };
}

describe('appearance signature', () => {
  it('separates red vs blue, black vs white, and colour vs neutral shirts', () => {
    const d = person(0.5, 0.2, 0);
    const red = extractTorsoAppearance(solidFrame(160, 90, 220, 30, 30), d)!;
    const redDim = extractTorsoAppearance(solidFrame(160, 90, 120, 18, 18), d)!;
    const blue = extractTorsoAppearance(solidFrame(160, 90, 25, 60, 220), d)!;
    const black = extractTorsoAppearance(solidFrame(160, 90, 10, 10, 10), d)!;
    const white = extractTorsoAppearance(solidFrame(160, 90, 240, 240, 240), d)!;

    expect(appearanceDistance(red, redDim)).toBeLessThan(0.15);
    expect(appearanceDistance(red, blue)).toBeGreaterThan(0.65);
    expect(appearanceDistance(black, white)).toBeGreaterThan(0.75);
    expect(appearanceDistance(red, white)).toBeGreaterThan(0.55);

    const blended = blendAppearance(red, redDim, 0.2);
    expect(appearanceDistance(blended, red)).toBeLessThan(0.1);
  });
});

describe('PlayerLock appearance disambiguation', () => {
  it('protects a centre claim through both side crossings and a lone foreground passer at 6 Hz', () => {
    const lock = new PlayerLock({ protectPlayer: true });
    const base = person(0.5, 0.16, 0);
    const red = extractTorsoAppearance(solidFrame(160, 90, 220, 30, 30), base)!;
    const blue = extractTorsoAppearance(solidFrame(160, 90, 25, 60, 220), base)!;
    const player = (t: number) => person(0.5, 0.16, t, { appearance: red });
    const passer = (x: number, t: number) => person(x, 0.18, t, { handUp: true, appearance: blue });
    expect(lock.pick([passer(0.1, 0)], 0).detection).toBeNull();
    expect(lock.pick([passer(0.85, 170), player(170)], 170).detection?.appearance).toBe(red);
    lock.lock();
    for (const [x, t] of [
      [0.18, 340],
      [0.38, 510],
      [0.77, 680],
      [0.91, 850],
    ] as const) {
      const active = player(t);
      expect(lock.pick([passer(x, t), active], t).detection).toBe(active);
    }
    for (let t = 1020; t <= 1700; t += 170)
      expect(lock.pick([passer(0.5, t)], t).detection).toBeNull();
    expect(lock.pick([player(1870)], 1870).detection).toBeNull();
    const back = player(2040);
    expect(lock.pick([passer(0.55, 2040), back], 2040).detection).toBe(back);
  });

  it('refuses a different-coloured bystander in atHome recovery', () => {
    const base = person(0.5, 0.16, 0);
    const red = extractTorsoAppearance(solidFrame(160, 90, 220, 30, 30), base)!;
    const blue = extractTorsoAppearance(solidFrame(160, 90, 30, 60, 220), base)!;
    const lock = new PlayerLock();
    lock.pick([person(0.5, 0.16, 0, { appearance: red })], 0);
    lock.lock();
    // Establish home spot at x=0.5.
    for (let t = 33; t <= 200; t += 33) {
      lock.pick([person(0.5, 0.16, t, { appearance: red })], t);
    }
    // Player temporarily shifts far away while a blue-shirt bystander steps onto home spot.
    let switchedToBlue = false;
    for (let t = 233; t <= 700; t += 33) {
      const r = lock.pick(
        [person(0.9, 0.16, t, { appearance: red }), person(0.5, 0.16, t, { appearance: blue })],
        t,
      );
      if (r.detection?.appearance === blue) switchedToBlue = true;
    }
    expect(switchedToBlue).toBe(false);
  });
});

describe('ROI crop and unmapping', () => {
  it('crops around the player, round-trips coordinates, and widens back out when lost', () => {
    const tracker = new RoiTracker({ expandAfterMs: 200, fullAfterMs: 800 });
    expect(isFullRoi(tracker.getRoi(0))).toBe(true);

    tracker.setActive(true);
    const p = person(0.3, 0.15, 0);
    const roi = tracker.update(p, 100);
    expect(isFullRoi(roi)).toBe(false);
    expect(roi.w).toBeGreaterThanOrEqual(0.35);
    expect(roi.h).toBeGreaterThanOrEqual(0.55);

    // Map full-frame landmark into cropped space and back.
    const ls = p.landmarks[BODY.leftShoulder]!;
    const cropped: BodyDetection = {
      ...p,
      landmarks: p.landmarks.map((lm) => ({
        ...lm,
        x: (lm.x - roi.x) / roi.w,
        y: (lm.y - roi.y) / roi.h,
      })),
    };
    const restored = unmapDetectionFromRoi(cropped, roi);
    expect(restored.landmarks[BODY.leftShoulder]!.x).toBeCloseTo(ls.x, 5);
    expect(restored.landmarks[BODY.leftShoulder]!.y).toBeCloseTo(ls.y, 5);

    // While briefly missing, hold the tight ROI; later expand smoothly back to FULL_ROI.
    expect(tracker.getRoi(250)).toEqual(roi);
    const mid = tracker.getRoi(500);
    expect(mid.w).toBeGreaterThan(roi.w);
    expect(mid.w).toBeLessThan(1);
    expect(tracker.getRoi(950)).toEqual(FULL_ROI);
  });

  it('FrameScheduler preserves crop aspect ratio and unmaps returned detections', async () => {
    let listener: ((f: VideoFrameSample) => void) | null = null;
    const provider: FrameProvider = {
      kind: 'webcam',
      sourceId: 'test',
      start: async () => undefined,
      stop: () => undefined,
      getStatus: () => ({ state: 'live' }),
      getPreviewElement: () => null,
      subscribe: (fn) => {
        listener = fn;
        return () => {
          listener = null;
        };
      },
      subscribeStatus: () => () => undefined,
    };
    const seenCrops: Array<{ roi: RoiRect; w: number; h: number }> = [];
    const backend: TrackingBackend<BodyDetection> = {
      kind: 'worker',
      delegate: 'CPU',
      fallbackReason: null,
      init: async () => undefined,
      close: () => undefined,
      detect: async (frame) => {
        frame.image.close();
        return [person(0.5, 0.2, frame.timestampMs)];
      },
    };
    const roi: RoiRect = { x: 0.25, y: 0.1, w: 0.5, h: 0.8 };
    const now = 100;
    const scheduler = new FrameScheduler<BodyDetection>({
      provider,
      backend,
      config: {
        inferenceWidth: 640,
        inferenceHeight: 360,
        inferenceHz: { min: 15, max: 30 },
        maxFrameAgeMs: 250,
      },
      now: () => now,
      roiProvider: () => roi,
      unmapRoi: unmapDetectionFromRoi,
      cropBitmap: async (_img, r, w, h) => {
        seenCrops.push({ roi: r, w, h });
        return { close: () => undefined } as unknown as ImageBitmap;
      },
    });
    const out: BodyDetection[] = [];
    scheduler.subscribe((f) => out.push(...f.detections));
    scheduler.start();
    listener!({
      frameId: 1,
      sourceId: 'test',
      timestampMs: now,
      sourceWidth: 1280,
      sourceHeight: 720,
      image: {} as ImageBitmap,
    });
    await new Promise((r) => setTimeout(r, 10));
    scheduler.stop();
    expect(seenCrops).toHaveLength(1);
    // 640x576 crop fits 640x360 box preserving aspect ratio (400x360, not stretched 640x360).
    expect(seenCrops[0]!.w / seenCrops[0]!.h).toBeCloseTo((0.5 * 1280) / (0.8 * 720), 1);
    // Center x=0.5 in ROI [0.25..0.75] unmaps back to full-frame x=0.5.
    const ls = out[0]!.landmarks[BODY.leftShoulder]!;
    expect(ls.x).toBeGreaterThan(0.25);
    expect(ls.x).toBeLessThan(0.75);
  });
});

describe('MultiPlayerLock', () => {
  it('claims left/right zones by hand and keeps players locked by shirt colour across a crossing', () => {
    const base = person(0.25, 0.16, 0);
    const red = extractTorsoAppearance(solidFrame(160, 90, 220, 30, 30), base)!;
    const green = extractTorsoAppearance(solidFrame(160, 90, 30, 200, 40), base)!;

    const multi = new MultiPlayerLock({
      slots: 2,
      zones: [
        { minX: 0, maxX: 0.5 },
        { minX: 0.5, maxX: 1 },
      ],
      requireHandClaim: true,
      raiseSwitchMs: 100,
    });

    // Both players stand in their zones and raise a hand for 150 ms.
    let picks = multi.pick([], 0);
    for (let t = 0; t <= 160; t += 40) {
      picks = multi.pick(
        [
          person(0.25, 0.16, t, { handUp: true, appearance: red }),
          person(0.75, 0.16, t, { handUp: true, appearance: green }),
        ],
        t,
      );
    }
    expect(picks[0]!.detection?.appearance).toBe(red);
    expect(picks[1]!.detection?.appearance).toBe(green);

    multi.lock();
    // Players move close together and cross past each other (wearing distinct shirts).
    for (let t = 200; t <= 600; t += 40) {
      const u = (t - 200) / 400;
      const p1x = 0.25 + u * 0.5;
      const p2x = 0.75 - u * 0.5;
      picks = multi.pick(
        [person(p2x, 0.16, t, { appearance: green }), person(p1x, 0.16, t, { appearance: red })],
        t,
      );
      expect(picks[0]!.detection?.appearance).toBe(red);
      expect(picks[1]!.detection?.appearance).toBe(green);
    }
  });
});
