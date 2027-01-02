// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import type { BodyDetection, DetectionFrame, FrameSchedulerOptions } from '@mp/motion-core';
import { BODY } from '@mp/motion-core';

type Scheduler = Partial<FrameSchedulerOptions<BodyDetection>>;
const made = vi.hoisted(() => ({
  scheduler: null as unknown,
  emit: null as ((f: unknown) => void) | null,
}));
// The model itself is not there: only what it is told, and what it says.
vi.mock('@mp/motion-core', async (original) => ({
  ...(await original<object>()),
  createDetectionPipeline: (_: unknown, options: { scheduler: unknown }) => {
    made.scheduler = options.scheduler;
    return {
      start: () => Promise.resolve(),
      stop() {},
      subscribe: (l: (f: unknown) => void) => ((made.emit = l), () => undefined),
      getStats: () => ({ scheduler: null, fallbackReason: null }),
    };
  },
}));
const video = {
  kind: 'webrtc',
  getStatus: () => ({ state: 'live' }),
  subscribeStatus: () => () => undefined,
  subscribe: () => () => undefined,
  getPreviewElement: () => null,
};
vi.mock('../../packages/game-kit/src/transport/activeConnection', () => ({
  getActiveConnection: () => ({
    pairing: { getSnapshot: () => ({ state: 'streaming' }) },
    getProvider: () => video,
    subscribeProvider: () => () => undefined,
    requestTracking() {},
    getTracking: () => ({ state: 'unavailable', task: 'body' }),
    subscribeTracking: () => () => undefined,
    subscribeTrackFrames: () => () => undefined,
    linkStats: () => null,
  }),
}));

function standing(t: number): BodyDetection {
  const landmarks = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0 }));
  const set = (i: number, x: number, y: number) =>
    (landmarks[i] = { x: 0.5 + x, y, z: 0, visibility: 1 });
  set(BODY.nose, 0, 0.3);
  for (const [side, l] of [
    [1, 0],
    [-1, 1],
  ] as const) {
    set(BODY.leftShoulder + l, side * 0.03, 0.4);
    set(BODY.leftHip + l, side * 0.02, 0.55);
    set(BODY.leftKnee + l, side * 0.02, 0.68);
    set(BODY.leftAnkle + l, side * 0.02, 0.8);
  }
  return { timestampMs: t, landmarks, sourceWidth: 1280, sourceHeight: 720 };
}

it("looks at the player's part of the phone's video during a round, as with a webcam (C11)", async () => {
  const { createBodyCamera } = await import('../../packages/game-kit/src/input/bodyCamera');
  const camera = createBodyCamera('phone');
  await camera.start();
  const { roiProvider, unmapRoi } = made.scheduler as Scheduler;
  expect(unmapRoi).toBeTypeOf('function');
  const t0 = performance.now();
  for (let i = 0; i < 40; i++) {
    const t = t0 - 1400 + i * 33;
    made.emit!({
      frameId: i,
      sourceId: 's',
      timestampMs: t,
      arrivedMs: t,
      inferenceMs: 5,
      detections: [standing(t)],
    } satisfies DetectionFrame<BodyDetection>);
    if (i === 10) expect(roiProvider!()).toMatchObject({ w: 1, h: 1 });
    if (i === 10) camera.lockPlayer();
  }
  expect(roiProvider!()!.w).toBeLessThan(0.8);
  camera.unlockPlayer();
  expect(roiProvider!()).toMatchObject({ w: 1, h: 1 });
  camera.stop();
});
