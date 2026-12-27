import { describe, expect, it } from 'vitest';
import {
  CameraWatch,
  describeProblem,
  findProblem,
  type CameraHealth,
} from '../../packages/game-kit/src/input/cameraHealth';
import { buildDiagnostics } from '../../packages/game-kit/src/input/diagnostics';
import { EMPTY_HAND } from '../../packages/game-kit/src/input/handInput';
import { parseNativeMessage } from '../../packages/game-kit/src/input/nativeApp';
import {
  describeNumbers,
  trackingNumbers,
} from '../../packages/game-kit/src/input/trackingNumbers';

const good: CameraHealth = {
  cameraFps: 30,
  modelMs: 30,
  dark: false,
  hot: 0,
  phone: true,
  paused: false,
  roundTripMs: 8,
};

describe('camera health', () => {
  it('reads the report of the app, and refuses a broken one', () => {
    expect(
      parseNativeMessage(
        '{"t":"health","camera":24,"model":38.4,"dark":true,"hot":3,"phone":true,"paused":false,"rtt":6}',
      ),
    ).toEqual({
      t: 'health',
      cameraFps: 24,
      modelMs: 38.4,
      dark: true,
      hot: 3,
      phone: true,
      paused: false,
      roundTripMs: 6,
    });
    expect(parseNativeMessage('{"t":"health","camera":"x"}')).toBeNull();
  });

  it('names the one thing that helps most', () => {
    expect(findProblem(good, 28)).toBeNull();
    expect(findProblem({ ...good, dark: true }, 28)).toBeNull(); // dark, but it keeps up
    expect(findProblem({ ...good, dark: true }, 9)).toBe('dark');
    expect(findProblem({ ...good, dark: true, hot: 3 }, 9)).toBe('hot');
    expect(findProblem({ ...good, roundTripMs: 300 }, 20)).toBe('weak_wifi');
    expect(findProblem({ ...good, modelMs: 140 }, 7)).toBe('slow_device');
    expect(findProblem({ ...good, paused: true, hot: 5 }, 0)).toBe('paused');
    expect(describeProblem('hot', true)).toMatch(/^The phone/);
    expect(describeProblem('hot', false)).toMatch(/^This device/);
    expect(describeProblem(null, true)).toBe('');
  });

  it('shows a problem that stays, not one that flickers', () => {
    const w = new CameraWatch();
    const seen: (string | null)[] = [];
    for (let t = 0; t <= 20_000; t += 500) {
      const dark = t === 1000 || t >= 5000;
      w.note({ ...good, dark: dark && t < 14_000 }, t);
      seen.push(w.update(9, t));
    }
    const at = (t: number): string | null => seen[t / 500]!;
    expect(at(3000)).toBeNull();
    expect(at(7500)).toBeNull();
    expect(at(8000)).toBe('dark');
    expect(at(17_500)).toBe('dark');
    expect(at(18_000)).toBeNull();
  });

  it('says at once that the phone app was closed, and forgets old reports', () => {
    const w = new CameraWatch();
    w.note({ ...good, paused: true }, 0);
    expect(w.update(0, 0)).toBe('paused');
    expect(w.health(3000)).not.toBeNull();
    expect(w.health(4000)).toBeNull();
  });
});

describe('tracking test numbers', () => {
  const diag = buildDiagnostics({
    snap: {
      left: EMPTY_HAND,
      right: EMPTY_HAND,
      stats: { trackingHz: 27.6, inferenceMs: 31.2, backend: 'native' },
    },
    engine: 'webgpu',
    fps: 50,
    quality: { tier: 'high', warm: true, change: null },
    camera: true,
  });

  it('gives every step from the camera to the screen', () => {
    const n = trackingNumbers({
      diag,
      confidence: 0.914,
      health: good,
      captureMs: 1000,
      arrivalMs: 45,
      nowMs: 1062.4,
    });
    expect(n).toEqual({
      cameraFps: 30,
      modelMs: 31,
      readingsPerSecond: 28,
      drawnFps: 50,
      networkMs: 8,
      confidence: 91,
      readingAgeMs: 62,
      endToEndMs: 75,
    });
    const lines = describeNumbers(n);
    expect(lines.at(-1)).toEqual(['Camera to screen (estimate)', 'about 75 ms']);
  });

  it('says so when a number cannot be measured', () => {
    const n = trackingNumbers({
      diag,
      confidence: null,
      health: null,
      captureMs: 1000,
      arrivalMs: null,
      nowMs: 1060,
    });
    expect(n.networkMs).toBeNull();
    expect(n.readingAgeMs).toBeNull();
    expect(n.endToEndMs).toBeNull();
    expect(describeNumbers(n).filter(([, v]) => v === 'not measured')).toHaveLength(5);
  });
});
