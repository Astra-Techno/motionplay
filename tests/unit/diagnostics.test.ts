import { describe, expect, it } from 'vitest';
import type { TrackingStats } from '@mp/motion-core';
import {
  buildDiagnostics,
  describeTierReason,
  trackerRateForQuality,
} from '../../packages/game-kit/src/input/diagnostics';
import { EMPTY_HAND, type HandsSnapshot } from '../../packages/game-kit/src/input/handInput';
import { phoneTrackerDiagnostics } from '../../packages/game-kit/src/input/phoneTracker';

const sched = (over: Partial<TrackingStats> = {}): TrackingStats => ({
  inferenceMs: 30,
  inferenceAvgMs: 36,
  frameAgeMs: 40,
  trackingHz: 12,
  targetHz: 30,
  droppedFrames: 9,
  completedFrames: 100,
  backend: 'worker',
  delegate: 'GPU',
  inferenceWidth: 360,
  inferenceHeight: 640,
  paused: false,
  inputHz: 29,
  framesReceived: 500,
  sourceWidth: 720,
  sourceHeight: 1280,
  dropReasons: {
    busy: 5,
    tooOld: 1,
    nonIncreasing: 2,
    timeout: 1,
    error: 0,
    restarting: 0,
    late: 3,
  },
  detectTimeouts: 1,
  backendRestarts: 0,
  lastRestartReason: null,
  stalled: false,
  lastHandCount: 1,
  timestampsReplaced: 2,
  delegateReport: null,
  trackers: 2,
  ...over,
});

function snap(s: TrackingStats | null, hz = 12): HandsSnapshot {
  return {
    left: { ...EMPTY_HAND, present: true, tracking: 'tracked' },
    right: EMPTY_HAND,
    stats: {
      trackingHz: hz,
      inferenceMs: 36.4,
      backend: s?.backend ?? null,
      ...(s
        ? {
            diag: {
              scheduler: s,
              fallbackReason: 'gpu failed',
              pollingFallback: false,
              mapping: {
                orientation: 'portrait' as const,
                aspect: 0.5625,
                sourceKind: 'webrtc',
                mirror: true,
                reach: false,
              },
            },
          }
        : {}),
    },
  };
}

const quality = { tier: 'high' as const, warm: true, change: null };

describe('phone tracker diagnostics', () => {
  it('records aggregate worker and processing metrics without model output or free text', () => {
    const sample = {
      ...sched({
        delegate: 'CPU',
        lastRestartReason: 'private error',
        delegateReport: {
          delegate: 'CPU',
          reason: 'benchmark',
          benchmarking: false,
          gpuMedianMs: 80,
          cpuMedianMs: 36,
          detail: 'private error',
        },
      }),
      landmarks: [{ x: 0.5, y: 0.5 }],
    };
    const record = phoneTrackerDiagnostics(sample);
    expect(record).toMatchObject({
      delegate: 'CPU',
      gpuMedianMs: 80,
      cpuMedianMs: 36,
      trackers: 2,
      inputHz: 29,
      trackingHz: 12,
      sourceWidth: 720,
      sourceHeight: 1280,
      inferenceWidth: 360,
      inferenceHeight: 640,
      inferenceMs: 30,
      frameAgeMs: 40,
      people: 1,
      droppedFrames: 9,
      busy: 5,
      late: 3,
    });
    expect(JSON.stringify(record)).not.toMatch(/private error|landmarks/);
  });

  it('withholds placeholder latency and image size until a result completes', () => {
    expect(phoneTrackerDiagnostics(sched({ completedFrames: 0 }))).toMatchObject({
      frameAgeMs: null,
      inferenceMs: null,
      inferenceWidth: null,
      inferenceHeight: null,
      cpuMedianMs: null,
      gpuMedianMs: null,
    });
  });
});

describe('delegate choice in diagnostics', () => {
  it('reports the chosen delegate, both medians and the reason', () => {
    const d = buildDiagnostics({
      snap: snap(
        sched({
          delegate: 'CPU',
          delegateReport: {
            delegate: 'CPU',
            reason: 'benchmark',
            gpuMedianMs: 64.2,
            cpuMedianMs: 31.4,
            benchmarking: false,
            detail: null,
          },
        }),
      ),
      engine: 'webgpu',
      fps: 60,
      quality,
      camera: true,
    });
    expect(d).toMatchObject({
      delegateReason: 'benchmark',
      delegateGpuMs: 64.2,
      delegateCpuMs: 31.4,
      delegateChoice: 'CPU by benchmark (gpu 64 / cpu 31 ms)',
    });
  });
  it('shows benchmarking while undecided and a dash when unknown', () => {
    const base = { engine: 'webgl2', fps: 60, quality, camera: true };
    const pending = buildDiagnostics({
      ...base,
      snap: snap(
        sched({
          delegateReport: {
            delegate: 'GPU',
            reason: null,
            gpuMedianMs: 60,
            cpuMedianMs: null,
            benchmarking: true,
            detail: null,
          },
        }),
      ),
    });
    expect(pending.delegateReason).toBe('benchmarking');
    expect(buildDiagnostics({ ...base, snap: snap(sched()) }).delegateChoice).toBe('-');
  });
});

describe('buildDiagnostics', () => {
  it('flattens camera, tracker, drop reasons, hands and mapping into plain values', () => {
    const d = buildDiagnostics({
      snap: snap(sched()),
      engine: 'webgl2',
      fps: 59.6,
      quality,
      camera: true,
    });
    expect(d).toMatchObject({
      engine: 'webgl2',
      fps: 60,
      cameraHz: 29,
      videoWidth: 720,
      videoHeight: 1280,
      orientation: 'portrait',
      processedHz: 12,
      inferenceMs: 36,
      backend: 'worker',
      delegate: 'GPU',
      fallbackReason: 'gpu failed',
      dropped: 9,
      detectTimeouts: 1,
      restarts: 0,
      stalled: false,
      hands: 1,
      delivery: 'rvfc',
    });
    expect(d.dropReasons).toBe('busy 5 / old 1 / ts 2 / timeout 1 / error 0 / late 3');
    expect(d.mapping).toBe('webrtc portrait 0.56 mirrored default');
  });

  it('reports landscape and dashes when there is no tracker (mock mode)', () => {
    const d = buildDiagnostics({
      snap: snap(sched({ sourceWidth: 1280, sourceHeight: 720 })),
      engine: 'webgpu',
      fps: 60,
      quality,
      camera: true,
    });
    expect(d.orientation).toBe('landscape');
    const m = buildDiagnostics({
      snap: snap(null, 0),
      engine: 'webgpu',
      fps: 60,
      quality,
      camera: false,
    });
    expect(m.orientation).toBe('-');
    expect(m.backend).toBe('-');
    expect(m.cameraHz).toBe(0);
    expect(m.mapping).toBe('-');
  });

  it('explains the quality tier', () => {
    expect(describeTierReason({ tier: 'lite', warm: true, change: null, locked: true })).toBe(
      'fixed by the graphics setting',
    );
    expect(describeTierReason({ tier: 'high', warm: false, change: null })).toBe('warming up');
    expect(describeTierReason(quality)).toBe('no change');
    expect(
      describeTierReason({
        tier: 'medium',
        warm: true,
        change: { from: 'high', to: 'medium', reason: 'frames avg 30.0 ms > 24 ms', count: 1 },
      }),
    ).toBe('high -> medium: frames avg 30.0 ms > 24 ms');
  });
});

describe('trackerRateForQuality', () => {
  it('passes a live rate through', () => {
    expect(trackerRateForQuality(snap(sched(), 20), true)).toBe(20);
  });
  it('is null with no camera, no stats, 0 Hz, stalled or paused', () => {
    expect(trackerRateForQuality(snap(sched(), 20), false)).toBeNull();
    expect(trackerRateForQuality(snap(null, 20), true)).toBeNull();
    expect(trackerRateForQuality(snap(sched(), 0), true)).toBeNull();
    expect(trackerRateForQuality(snap(sched({ stalled: true }), 20), true)).toBeNull();
    expect(trackerRateForQuality(snap(sched({ paused: true }), 20), true)).toBeNull();
  });
});

it('distinguishes phone jitter and stale body frames from model time', () => {
  const sample = snap(null);
  const d = buildDiagnostics({
    snap: {
      ...sample,
      stats: {
        ...sample.stats,
        backend: 'phone-direct',
        phoneFrame: { width: 480, height: 640 },
        phoneJitterMs: 12.8,
        phoneStaleFrames: 3,
      },
    },
    engine: 'webgpu',
    fps: 60,
    quality,
    camera: true,
  });
  expect(d).toMatchObject({
    backend: 'phone-direct',
    videoWidth: 480,
    videoHeight: 640,
    orientation: 'portrait',
    phoneJitterMs: 13,
    phoneStaleFrames: 3,
    inferenceMs: 36,
  });
});
