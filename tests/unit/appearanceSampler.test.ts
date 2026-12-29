import { describe, expect, it, vi } from 'vitest';
import { BODY, type BodyDetection, type BodyLandmark, type PixelFrame } from '@mp/motion-core';
import { TorsoAppearanceSampler } from '../../packages/game-kit/src/input/appearanceSampler';

function person(x: number): BodyDetection {
  const aspect = 16 / 9;
  const lm: BodyLandmark[] = Array.from({ length: 33 }, () => ({
    x,
    y: 0.5,
    z: 0,
    visibility: 1,
  }));
  const set = (i: number, dx: number, dy: number) => {
    lm[i] = { x: x + (dx * 0.2) / aspect, y: 0.35 + dy * 0.2, z: 0, visibility: 1 };
  };
  set(BODY.nose, 0, -0.5);
  set(BODY.leftShoulder, 0.35, 0);
  set(BODY.rightShoulder, -0.35, 0);
  set(BODY.leftHip, 0.25, 1);
  set(BODY.rightHip, -0.25, 1);
  return { timestampMs: 0, landmarks: lm, sourceWidth: 1280, sourceHeight: 720 };
}

function solid(r: number, g: number, b: number): PixelFrame {
  const width = 160;
  const height = 90;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return { data, width, height };
}

const fakeVideo = {} as HTMLVideoElement;

describe('TorsoAppearanceSampler', () => {
  it('skips empty frames, throttles solo sampling, and samples every crowded frame', () => {
    const readFrame = vi.fn(() => solid(220, 30, 30));
    const sampler = new TorsoAppearanceSampler({ soloIntervalMs: 500, readFrame });

    // 0 detections: never reads pixels.
    expect(sampler.enrich([], fakeVideo, 1000)).toEqual([]);
    expect(readFrame).toHaveBeenCalledTimes(0);

    // First solo detection: reads pixels and attaches appearance.
    const solo1 = sampler.enrich([person(0.5)], fakeVideo, 1000);
    expect(readFrame).toHaveBeenCalledTimes(1);
    expect(solo1[0]!.appearance).toBeDefined();

    // Within soloIntervalMs: skips pixel read.
    const solo2 = sampler.enrich([person(0.5)], fakeVideo, 1200);
    expect(readFrame).toHaveBeenCalledTimes(1);
    expect(solo2[0]!.appearance).toBeUndefined();

    // Crowded frame (2 bodies): ALWAYS samples immediately regardless of throttle.
    const crowded = sampler.enrich([person(0.3), person(0.7)], fakeVideo, 1250);
    expect(readFrame).toHaveBeenCalledTimes(2);
    expect(crowded[0]!.appearance).toBeDefined();
    expect(crowded[1]!.appearance).toBeDefined();

    // Past soloIntervalMs: samples solo again.
    sampler.enrich([person(0.5)], fakeVideo, 1800);
    expect(readFrame).toHaveBeenCalledTimes(3);

    // Disposed: never reads pixels again.
    sampler.dispose();
    const after = sampler.enrich([person(0.3), person(0.7)], fakeVideo, 5000);
    expect(readFrame).toHaveBeenCalledTimes(3);
    expect(after[0]!.appearance).toBeUndefined();
  });

  it('passes detections through untouched when video or reader is unavailable', () => {
    const sampler = new TorsoAppearanceSampler({ readFrame: () => null });
    const d = [person(0.5)];
    expect(sampler.enrich(d, null, 1000)).toBe(d);
    expect(sampler.enrich(d, fakeVideo, 1000)).toBe(d);
  });

  it('reset clears the solo throttle immediately', () => {
    const readFrame = vi.fn(() => solid(30, 120, 220));
    const sampler = new TorsoAppearanceSampler({ soloIntervalMs: 500, readFrame });
    sampler.enrich([person(0.5)], fakeVideo, 1000);
    expect(readFrame).toHaveBeenCalledTimes(1);
    sampler.reset();
    sampler.enrich([person(0.5)], fakeVideo, 1050);
    expect(readFrame).toHaveBeenCalledTimes(2);
  });
});
