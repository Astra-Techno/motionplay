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

describe('PlayerLock identity', () => {
  const red = (): BodyAppearance =>
    extractTorsoAppearance(solidFrame(160, 90, 200, 40, 35), person(0.5, 0.16, 0))!;
  const blue = (): BodyAppearance =>
    extractTorsoAppearance(solidFrame(160, 90, 40, 80, 200), person(0.5, 0.16, 0))!;
  const STEP = 66;
  /** Feeds somebody for `ms` and returns the picks. */
  function feed(
    lock: PlayerLock,
    from: number,
    ms: number,
    at: (t: number) => BodyDetection[],
    step = STEP,
  ) {
    const picks = [];
    let t = from;
    for (; t < from + ms; t += step) picks.push({ t, ...lock.pick(at(t), t), ...lock.getView() });
    return { picks, end: t };
  }
  const player = (t: number, x = 0.5) => person(x, 0.16, t, { appearance: red() });

  it.each([7, 15, 30])('goes on through one missed reading at %i Hz (audit C3)', (hz) => {
    const lock = new PlayerLock({ protectPlayer: true });
    const step = 1000 / hz;
    let t = 0;
    for (let i = 0; i < 20; i++, t += step) lock.pick([player(t)], t);
    lock.lock();
    for (let i = 0; i < 10; i++, t += step) lock.pick([player(t)], t);
    lock.pick([], t);
    expect(lock.getView()).toMatchObject({ following: false, certainty: 'sure', wait: false });
    t += step;
    const back = player(t);
    expect(lock.pick([back], t).detection).toBe(back);
  });

  it('stands still when readings stop, and says lost after a second', () => {
    const lock = new PlayerLock();
    const { end } = feed(lock, 0, 1000, (t) => [player(t)]);
    lock.lock();
    lock.pick([player(end)], end);
    lock.tick(end + 200, 400);
    expect(lock.getView()).toMatchObject({ certainty: 'sure', wait: false });
    lock.tick(end + 350, 400);
    expect(lock.getView()).toMatchObject({ certainty: 'unsure', wait: true });
    lock.tick(end + 1100, 400);
    expect(lock.getView()).toMatchObject({ certainty: 'lost', wait: true, playerId: 'p1' });
  });

  it('keeps the right player when the light changes their shirt (audit C2)', () => {
    const shade = (k: number) =>
      extractTorsoAppearance(
        solidFrame(160, 90, 178, 36 + 24 * (1 - k), 36 + 20 * k),
        person(0.5, 0.16, 0),
      )!;
    const lock = new PlayerLock({ protectPlayer: true });
    const dressed = (k: number) => (t: number) => [person(0.5, 0.16, t, { appearance: shade(k) })];
    const { end } = feed(lock, 0, 1000, dressed(0));
    lock.lock();
    const after = feed(lock, end, 10_000, dressed(1));
    expect(after.picks.every((p) => p.detection && !p.wait)).toBe(true);
  });

  it('gives up on a body whose shirt stays different, not after one odd reading', () => {
    const lock = new PlayerLock();
    const { end } = feed(lock, 0, 1000, (t) => [player(t)]);
    lock.lock();
    const odd = feed(lock, end, 1000, (t) => [
      person(0.5, 0.16, t, { appearance: Math.round((t - end) / STEP) === 3 ? blue() : red() }),
    ]);
    expect(odd.picks.every((p) => p.detection)).toBe(true);
    const other = feed(lock, odd.end, 3000, (t) => [person(0.5, 0.16, t, { appearance: blue() })]);
    expect(other.picks.at(-1)).toMatchObject({ detection: null, wait: true, certainty: 'lost' });
    expect(other.picks.findIndex((p) => !p.detection) * STEP).toBeLessThan(900);
  });

  it('hands the player to another lock, which waits a moment for them', () => {
    const first = new PlayerLock({ newId: () => 'p7' });
    const { end } = feed(first, 0, 1500, (t) => [player(t)]);
    first.lock();
    feed(first, end, 1000, (t) => [player(t)]);
    const who = first.exportIdentity()!;
    expect(who).toMatchObject({ id: 'p7', size: expect.closeTo(0.16, 2) });
    expect(who.appearance).not.toBeNull();

    // The next game: the player stands elsewhere, a larger person in front.
    const next = new PlayerLock({ newId: () => 'p8' });
    next.restoreIdentity(who);
    const pick = next.pick([person(0.3, 0.22, 0, { appearance: blue() }), player(0, 0.7)], 0);
    expect(pick.detection?.appearance).toEqual(red());
    expect(next.getView()).toMatchObject({ playerId: 'p7', certainty: 'sure' });

    // Or somebody else came: after half a second they are the new player.
    const stranger = new PlayerLock({ newId: () => 'p8' });
    stranger.restoreIdentity(who);
    const { picks } = feed(stranger, 0, 1000, (t) => [
      person(0.5, 0.16, t, { appearance: blue() }),
    ]);
    const taken = picks.findIndex((p) => p.detection);
    expect(taken * STEP).toBeGreaterThanOrEqual(450);
    expect(picks[taken]).toMatchObject({ switched: true, playerId: 'p8' });
  });

  it('a camera that starts again in the middle of a round waits for its player (audit C16)', () => {
    const before = new PlayerLock();
    feed(before, 0, 1500, (t) => [player(t)]);
    before.lock();
    feed(before, 1518, 500, (t) => [player(t)]);
    const again = new PlayerLock();
    again.restoreIdentity(before.exportIdentity()!);
    again.lock();
    const wrong = feed(again, 0, 2000, (t) => [person(0.5, 0.3, t, { appearance: blue() })]);
    expect(wrong.picks.every((p) => p.detection === null && p.wait)).toBe(true);
    const right = feed(again, wrong.end, 500, (t) => [player(t)]);
    expect(right.picks.at(-1)).toMatchObject({ certainty: 'sure', playerId: 'p1' });
  });

  it('between rounds somebody in another shirt on the same spot is somebody new', () => {
    const lock = new PlayerLock();
    const { end } = feed(lock, 0, 1500, (t) => [player(t)]);
    const gone = feed(lock, end, 1000, () => []);
    const { picks } = feed(lock, gone.end, 2000, (t) => [
      person(0.5, 0.16, t, { appearance: blue() }),
    ]);
    expect(picks.at(-1)).toMatchObject({ playerId: 'p2', certainty: 'sure' });
    expect(picks.filter((p) => p.switched)).toHaveLength(1);
    // The first player again, after "Start again": still the one of this session.
    lock.release();
    const back = feed(lock, 9000, 300, (t) => [person(0.4, 0.16, t, { appearance: blue() })]);
    expect(back.picks.at(-1)).toMatchObject({ playerId: 'p2' });
    lock.reset();
    expect(lock.getView().playerId).toBeNull();
    const next = feed(lock, 10_000, 300, (t) => [person(0.4, 0.16, t, { appearance: blue() })]);
    expect(next.picks.at(-1)).toMatchObject({ playerId: 'p3' });
  });

  it('says that somebody stands beside the middle (audit C18)', () => {
    const lock = new PlayerLock({ protectPlayer: true });
    lock.pick([player(0, 0.1)], 0);
    expect(lock.getView()).toMatchObject({ offCentre: true, people: 1, playerId: null });
    lock.pick([player(100, 0.45)], 100);
    expect(lock.getView()).toMatchObject({ offCentre: false, following: true });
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
      expect(picks.map((p) => p.playerId)).toEqual(['p1', 'p2']);
    }
    // The same limits as the lock for one player: another shirt is never taken during a round.
    const blue = extractTorsoAppearance(solidFrame(160, 90, 30, 60, 220), base)!;
    picks = multi.pick([person(0.75, 0.16, 700, { appearance: blue })], 700);
    expect(picks.every((p) => p.detection === null)).toBe(true);
  });
});
