import { describe, expect, it } from 'vitest';
import {
  BENCHMARK_SAMPLES,
  BENCHMARK_WARMUP,
  medianMs,
  overrideReport,
  parseDelegateMode,
  selectDelegate,
  tieMarginFor,
} from '../src/tracking/delegateSelect';
import {
  BenchmarkBackend,
  createTrackingBackend,
  type BackendFrame,
  type TrackingBackend,
} from '../src/tracking/landmarkerClient';
import type { VisionApi, RawLandmarker } from '../src/tracking/handLandmarker';
import type { HandDetection } from '../src/types';

describe('medianMs', () => {
  it('handles odd, even, empty and non-finite input', () => {
    expect(medianMs([3, 1, 2])).toBe(2);
    expect(medianMs([4, 1, 2, 3])).toBe(2.5);
    expect(medianMs([])).toBeNull();
    expect(medianMs([NaN, 5])).toBe(5);
  });
  it('is robust to outliers', () => {
    expect(medianMs([60, 61, 62, 63, 900])).toBe(62);
  });
});

describe('selectDelegate', () => {
  const fill = (v: number): number[] => Array.from({ length: 15 }, () => v);
  it('picks the clearly faster delegate by benchmark', () => {
    expect(selectDelegate({ gpu: fill(64), cpu: fill(30) })).toMatchObject({
      delegate: 'CPU',
      reason: 'benchmark',
      gpuMedianMs: 64,
      cpuMedianMs: 30,
    });
    expect(selectDelegate({ gpu: fill(20), cpu: fill(50) })).toMatchObject({
      delegate: 'GPU',
      reason: 'benchmark',
    });
  });
  it('prefers GPU on a tie within 10 %', () => {
    expect(selectDelegate({ gpu: fill(50), cpu: fill(46) })?.delegate).toBe('GPU');
    expect(selectDelegate({ gpu: fill(50), cpu: fill(45) })?.delegate).toBe('GPU'); // exactly 10 %
    expect(selectDelegate({ gpu: fill(50), cpu: fill(44) })?.delegate).toBe('CPU');
  });
  it('falls back to the delegate that worked', () => {
    expect(selectDelegate({ gpu: null, cpu: fill(40), detail: 'gpu failed' })).toMatchObject({
      delegate: 'CPU',
      reason: 'fallback',
      gpuMedianMs: null,
      detail: 'gpu failed',
    });
    expect(selectDelegate({ gpu: fill(40), cpu: [] })).toMatchObject({
      delegate: 'GPU',
      reason: 'fallback',
    });
    expect(selectDelegate({ gpu: null, cpu: null })).toBeNull();
  });
  it('with two CPU trackers, GPU must be more than twice as fast to win', () => {
    const pick = (gpu: number, cpu: number) =>
      selectDelegate({ gpu: [gpu], cpu: [cpu], tieMargin: tieMarginFor(2) })?.delegate;
    expect(pick(39, 45)).toBe('CPU');
    expect(pick(15, 45)).toBe('GPU');
    expect(tieMarginFor(1)).toBe(0.1);
  });
  it('override and parsing', () => {
    expect(overrideReport('CPU')).toMatchObject({ delegate: 'CPU', reason: 'override' });
    expect(parseDelegateMode('GPU')).toBe('gpu');
    expect(parseDelegateMode('cpu')).toBe('cpu');
    expect(parseDelegateMode('nope')).toBe('auto');
    expect(parseDelegateMode(undefined)).toBe('auto');
  });
});

function fakeBackend(
  delegate: 'GPU' | 'CPU',
  clock: { t: number },
  ms: number,
  failAfter = Infinity,
  hands: () => number = () => 1,
) {
  let calls = 0;
  let closed = false;
  const b: TrackingBackend & { calls: () => number; isClosed: () => boolean } = {
    kind: 'worker',
    delegate,
    fallbackReason: null,
    init: () => Promise.resolve(),
    detect(frame: BackendFrame): Promise<HandDetection[]> {
      frame.image.close();
      if (++calls > failAfter) return Promise.reject(new Error('boom'));
      clock.t += ms;
      return Promise.resolve(Array.from({ length: hands() }, () => ({}) as HandDetection));
    },
    close: () => {
      closed = true;
    },
    calls: () => calls,
    isClosed: () => closed,
  };
  return b;
}
const frame = (): BackendFrame => ({
  image: { close() {} } as unknown as ImageBitmap,
  timestampMs: 0,
  sourceWidth: 640,
  sourceHeight: 360,
});
const N = BENCHMARK_WARMUP + BENCHMARK_SAMPLES;
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('BenchmarkBackend', () => {
  it('benchmarks GPU then CPU without a gap and keeps the faster (CPU), closing the GPU one', async () => {
    const clock = { t: 0 };
    const gpu = fakeBackend('GPU', clock, 64);
    const cpu = fakeBackend('CPU', clock, 30);
    const b = new BenchmarkBackend(
      gpu,
      () => Promise.resolve(cpu),
      () => clock.t,
    );
    expect(b.delegateReport).toMatchObject({ delegate: 'GPU', reason: null, benchmarking: true });
    let completed = 0;
    for (let i = 0; i < 3 * N; i++) {
      await b.detect(frame()); // never rejects: output keeps flowing
      completed++;
      await tick();
    }
    expect(completed).toBe(3 * N);
    expect(gpu.calls()).toBe(N);
    expect(cpu.calls()).toBeGreaterThanOrEqual(N);
    expect(b.delegateReport).toMatchObject({
      delegate: 'CPU',
      reason: 'benchmark',
      gpuMedianMs: 64,
      cpuMedianMs: 30,
      benchmarking: false,
    });
    expect(b.delegate).toBe('CPU');
    expect(gpu.isClosed()).toBe(true);
    expect(cpu.isClosed()).toBe(false);
  });

  it('ignores empty pictures and compares both on the same number of hands', async () => {
    const clock = { t: 0 };
    let hands = 0;
    const gpu = fakeBackend('GPU', clock, 78, Infinity, () => hands);
    const cpu = fakeBackend('CPU', clock, 44, Infinity, () => hands);
    const b = new BenchmarkBackend(
      gpu,
      () => Promise.resolve(cpu),
      () => clock.t,
    );
    const run = async (n: number): Promise<void> => {
      for (let i = 0; i < n; i++) {
        await b.detect(frame());
        await tick();
      }
    };
    await run(3 * N); // nobody in view: nothing is measured or decided
    expect(b.delegateReport).toMatchObject({ benchmarking: true, gpuMedianMs: null });
    expect(cpu.calls()).toBe(0);
    hands = 2;
    await run(BENCHMARK_SAMPLES);
    hands = 1;
    await run(BENCHMARK_SAMPLES); // not comparable with the two-hand GPU times
    expect(b.delegateReport.benchmarking).toBe(true);
    hands = 2;
    await run(N);
    expect(b.delegateReport).toMatchObject({ delegate: 'CPU', reason: 'benchmark' });
  });

  it('keeps GPU (and closes CPU) when CPU is not clearly faster', async () => {
    const clock = { t: 0 };
    const gpu = fakeBackend('GPU', clock, 50);
    const cpu = fakeBackend('CPU', clock, 48);
    const b = new BenchmarkBackend(
      gpu,
      () => Promise.resolve(cpu),
      () => clock.t,
    );
    for (let i = 0; i < 3 * N; i++) {
      await b.detect(frame());
      await tick();
    }
    expect(b.delegate).toBe('GPU');
    expect(b.delegateReport.reason).toBe('benchmark');
    expect(cpu.isClosed()).toBe(true);
    expect(gpu.isClosed()).toBe(false);
  });

  it('stays on GPU with reason fallback when the CPU delegate cannot be created', async () => {
    const clock = { t: 0 };
    const gpu = fakeBackend('GPU', clock, 50);
    const b = new BenchmarkBackend(
      gpu,
      () => Promise.reject(new Error('no cpu')),
      () => clock.t,
    );
    for (let i = 0; i < N + 5; i++) {
      await b.detect(frame());
      await tick();
    }
    expect(b.delegate).toBe('GPU');
    expect(b.delegateReport).toMatchObject({ reason: 'fallback', cpuMedianMs: null });
    expect(b.delegateReport.detail).toContain('no cpu');
    expect(gpu.isClosed()).toBe(false);
  });

  it('returns to GPU when the CPU backend throws mid-benchmark', async () => {
    const clock = { t: 0 };
    const gpu = fakeBackend('GPU', clock, 50);
    const cpu = fakeBackend('CPU', clock, 10, 3);
    const b = new BenchmarkBackend(
      gpu,
      () => Promise.resolve(cpu),
      () => clock.t,
    );
    let rejected = 0;
    for (let i = 0; i < 2 * N; i++) {
      try {
        await b.detect(frame());
      } catch {
        rejected++;
      }
      await tick();
    }
    expect(rejected).toBe(1);
    expect(b.delegate).toBe('GPU');
    expect(b.delegateReport.reason).toBe('fallback');
    expect(cpu.isClosed()).toBe(true);
  });
});

describe('createTrackingBackend delegate modes', () => {
  function stubApi(failGpu: boolean): { api: VisionApi; delegates: string[] } {
    const delegates: string[] = [];
    const lm: RawLandmarker = {
      detectForVideo: () => ({ landmarks: [], handedness: [] }),
      close() {},
    };
    return {
      delegates,
      api: {
        forVisionTasks: () => Promise.resolve({ wasmLoaderPath: '', wasmBinaryPath: '' }),
        createHandLandmarker: (_f, o) => {
          delegates.push(o.delegate);
          return o.delegate === 'GPU' && failGpu
            ? Promise.reject(new Error('no gpu'))
            : Promise.resolve(lm);
        },
      },
    };
  }
  const config = {
    numHands: 2,
    minDetectionConfidence: 0.6,
    minPresenceConfidence: 0.6,
    minTrackingConfidence: 0.6,
  };

  it('override: gpu / cpu skip the benchmark', async () => {
    const s = stubApi(false);
    const g = await createTrackingBackend({
      config,
      preferWorker: false,
      api: s.api,
      delegateMode: 'gpu',
    });
    expect(g.delegateReport).toMatchObject({
      delegate: 'GPU',
      reason: 'override',
      benchmarking: false,
    });
    const c = await createTrackingBackend({
      config,
      preferWorker: false,
      api: s.api,
      delegateMode: 'cpu',
    });
    expect(c.delegateReport).toMatchObject({ delegate: 'CPU', reason: 'override' });
    expect(s.delegates).toEqual(['GPU', 'CPU']);
  });

  it('auto: GPU creation failure falls back to CPU, no benchmark', async () => {
    const s = stubApi(true);
    const b = await createTrackingBackend({ config, preferWorker: false, api: s.api });
    expect(b.delegate).toBe('CPU');
    expect(b.delegateReport).toMatchObject({ reason: 'fallback', benchmarking: false });
  });

  it('auto: starts benchmarking on GPU', async () => {
    const s = stubApi(false);
    const b = await createTrackingBackend({ config, preferWorker: false, api: s.api });
    expect(b.delegateReport).toMatchObject({ delegate: 'GPU', reason: null, benchmarking: true });
    b.close();
  });

  it('a known report is reused without benchmarking', async () => {
    const s = stubApi(false);
    const known = {
      ...overrideReport('CPU'),
      reason: 'benchmark' as const,
      cpuMedianMs: 30,
      gpuMedianMs: 64,
    };
    const b = await createTrackingBackend({
      config,
      preferWorker: false,
      api: s.api,
      knownReport: known,
    });
    expect(b.delegate).toBe('CPU');
    expect(b.delegateReport).toMatchObject({ reason: 'benchmark', cpuMedianMs: 30 });
    expect(s.delegates).toEqual(['CPU']);
  });
});
