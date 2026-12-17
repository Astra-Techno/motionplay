import { describe, expect, it, vi } from 'vitest';
import {
  createHandLandmarker,
  mapHandResult,
  TrackingInitError,
  type RawHandResult,
  type RawLandmarker,
  type VisionApi,
} from '../src/tracking/handLandmarker';

const CONFIG = {
  numHands: 2,
  minDetectionConfidence: 0.6,
  minPresenceConfidence: 0.6,
  minTrackingConfidence: 0.6,
};
const DIMS = { sourceWidth: 1280, sourceHeight: 720 };

const pts = (n: number, base = 0): { x: number; y: number; z: number }[] =>
  Array.from({ length: n }, (_, i) => ({ x: base + i / 100, y: 0.5, z: -0.01 * i }));

function raw(overrides: Partial<RawHandResult> = {}): RawHandResult {
  return {
    landmarks: [pts(21)],
    worldLandmarks: [pts(21, 1)],
    handedness: [[{ score: 0.93, categoryName: 'Left' }]],
    ...overrides,
  };
}

describe('mapHandResult', () => {
  it('maps landmarks, handedness label (raw, unmirrored) and score', () => {
    const { detections, malformed } = mapHandResult(raw(), 1234, DIMS);
    expect(malformed).toBe(0);
    expect(detections).toHaveLength(1);
    const d = detections[0]!;
    expect(d.handedness).toBe('Left');
    expect(d.confidence).toBe(0.93);
    expect(d.timestampMs).toBe(1234);
    expect(d.sourceWidth).toBe(1280);
    expect(d.sourceHeight).toBe(720);
    expect(d.landmarks).toHaveLength(21);
    expect(d.landmarks[5]).toEqual({ x: 0.05, y: 0.5, z: -0.05 }); // x not mirrored
    expect(d.worldLandmarks).toHaveLength(21);
    expect(Object.keys(d.landmarks[0])).toEqual(['x', 'y', 'z']); // no invented fields
  });

  it('maps two hands independently', () => {
    const { detections } = mapHandResult(
      raw({
        landmarks: [pts(21), pts(21, 0.5)],
        worldLandmarks: [pts(21), pts(21)],
        handedness: [
          [{ score: 0.9, categoryName: 'Left' }],
          [{ score: 0.8, categoryName: 'Right' }],
        ],
      }),
      1,
      DIMS,
    );
    expect(detections.map((d) => d.handedness)).toEqual(['Left', 'Right']);
    expect(detections.map((d) => d.confidence)).toEqual([0.9, 0.8]);
  });

  it('rejects malformed hands and counts them', () => {
    const bad = mapHandResult(
      raw({
        landmarks: [pts(20), pts(21), pts(21), pts(21), pts(21)],
        worldLandmarks: [],
        handedness: [
          [{ score: 0.9, categoryName: 'Left' }],
          [{ score: 0.9, categoryName: 'Both' }],
          [],
          [{ score: 1.5, categoryName: 'Left' }],
          [{ score: 0.5, categoryName: 'Right' }],
        ],
      }),
      1,
      DIMS,
    );
    expect(bad.malformed).toBe(4);
    expect(bad.detections).toHaveLength(1);
    expect(bad.detections[0]!.handedness).toBe('Right');
    expect(bad.detections[0]!.worldLandmarks).toBeUndefined();

    const nan = pts(21);
    nan[3] = { x: NaN, y: 0, z: 0 };
    expect(mapHandResult(raw({ landmarks: [nan] }), 1, DIMS).malformed).toBe(1);
  });

  it('omits worldLandmarks when they are not 21 points', () => {
    const { detections } = mapHandResult(raw({ worldLandmarks: [pts(3)] }), 1, DIMS);
    expect(detections[0]!.worldLandmarks).toBeUndefined();
  });
});

function stubApi(behaviour: {
  gpuFails?: boolean;
  cpuFails?: boolean;
  gpuMessage?: string;
  result?: RawHandResult;
}) {
  const detect = vi.fn<RawLandmarker['detectForVideo']>(() => behaviour.result ?? raw());
  const close = vi.fn();
  const lm: RawLandmarker = { detectForVideo: detect, close };
  const forVisionTasks = vi.fn((base: string, useModule: boolean) =>
    Promise.resolve({
      wasmLoaderPath: `${base}/${useModule ? 'vision_wasm_module_internal' : 'vision_wasm_internal'}.js`,
      wasmBinaryPath: `${base}/x.wasm`,
    }),
  );
  const create = vi.fn((_f: unknown, o: { delegate: 'GPU' | 'CPU' }) => {
    if (o.delegate === 'GPU' && behaviour.gpuFails) {
      return Promise.reject(new Error(behaviour.gpuMessage ?? 'WebGL context creation failed'));
    }
    if (o.delegate === 'CPU' && behaviour.cpuFails) {
      return Promise.reject(new Error('Failed to fetch model /models/hand_landmarker.task'));
    }
    return Promise.resolve(lm);
  });
  const api: VisionApi = { forVisionTasks, createHandLandmarker: create };
  return { api, detect, close, create, forVisionTasks };
}

describe('createHandLandmarker', () => {
  it('uses local assets, the requested loader flavour and GPU when available', async () => {
    const s = stubApi({});
    const h = await createHandLandmarker({ config: CONFIG, api: s.api, useModuleLoader: true });
    expect(s.forVisionTasks).toHaveBeenCalledWith('/wasm', true);
    expect(s.create.mock.calls[0]![1]).toMatchObject({
      modelPath: '/models/hand_landmarker.task',
      delegate: 'GPU',
      config: CONFIG,
    });
    expect(h.delegate).toBe('GPU');
    expect(h.fallbackReason).toBeNull();
  });

  it('falls back from GPU to CPU and reports why', async () => {
    const s = stubApi({ gpuFails: true });
    const h = await createHandLandmarker({ config: CONFIG, api: s.api });
    expect(h.delegate).toBe('CPU');
    expect(h.fallbackReason).toContain('WebGL');
    expect(s.create.mock.calls.map((c) => c[1].delegate)).toEqual(['GPU', 'CPU']);
  });

  it('does not fall back when disabled and reports gpu_unavailable', async () => {
    const s = stubApi({ gpuFails: true, gpuMessage: 'delegate init failed' });
    await expect(
      createHandLandmarker({ config: CONFIG, api: s.api, allowCpuFallback: false }),
    ).rejects.toMatchObject({ name: 'TrackingInitError', code: 'gpu_unavailable' });
    expect(s.create).toHaveBeenCalledTimes(1);
  });

  it('maps a CPU failure after fallback to model_load_failed', async () => {
    const s = stubApi({ gpuFails: true, cpuFails: true });
    const err = await createHandLandmarker({ config: CONFIG, api: s.api }).catch((e) => e);
    expect(err).toBeInstanceOf(TrackingInitError);
    expect(err.code).toBe('model_load_failed');
  });

  it('maps loader failures to wasm_load_failed', async () => {
    const s = stubApi({});
    s.forVisionTasks.mockRejectedValueOnce(new Error('boom'));
    await expect(createHandLandmarker({ config: CONFIG, api: s.api })).rejects.toMatchObject({
      code: 'wasm_load_failed',
    });
  });

  it('passes strictly increasing integer timestamps to detectForVideo', async () => {
    const s = stubApi({});
    const h = await createHandLandmarker({ config: CONFIG, api: s.api, delegate: 'CPU' });
    h.detect({}, 100.7, DIMS);
    h.detect({}, 100.7, DIMS);
    h.detect({}, 90, DIMS);
    h.detect({}, 250.2, DIMS);
    expect(s.detect.mock.calls.map((c) => c[1])).toEqual([100, 101, 102, 250]);
  });

  it('keeps the capture timestamp in detections, counts malformed hands, and closes once', async () => {
    const s = stubApi({
      result: raw({
        landmarks: [pts(21), pts(5)],
        handedness: [
          [{ score: 0.7, categoryName: 'Right' }],
          [{ score: 0.7, categoryName: 'Left' }],
        ],
      }),
    });
    const h = await createHandLandmarker({ config: CONFIG, api: s.api });
    const out = h.detect({ videoWidth: 640, videoHeight: 480 }, 55.5);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ timestampMs: 55.5, sourceWidth: 640, sourceHeight: 480 });
    expect(h.malformedCount).toBe(1);
    h.close();
    h.close();
    expect(s.close).toHaveBeenCalledTimes(1);
    expect(() => h.detect({}, 1000, DIMS)).toThrow();
  });
});
