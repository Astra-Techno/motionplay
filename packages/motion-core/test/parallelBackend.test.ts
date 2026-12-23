import { describe, expect, it, vi } from 'vitest';
import type { FrameProvider, HandDetection, VideoFrameSample } from '../src/types';
import { FrameScheduler } from '../src/tracking/frameScheduler';
import type { DelegateReport } from '../src/tracking/delegateSelect';
import type { BackendFrame, TrackingBackend } from '../src/tracking/landmarkerClient';
import { CpuTrackerTrial, ParallelBackend } from '../src/tracking/parallelBackend';

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

class Manual implements TrackingBackend {
  readonly kind = 'worker' as const;
  delegate: 'CPU' | 'GPU' = 'CPU';
  readonly fallbackReason = null;
  delegateReport: DelegateReport | null = null;
  closed = false;
  result: HandDetection[] = [];
  readonly seen: number[] = [];
  readonly open: { ok: () => void; fail: () => void }[] = [];
  init = (): Promise<void> => Promise.resolve();
  detect(f: BackendFrame): Promise<HandDetection[]> {
    this.seen.push(f.timestampMs);
    return new Promise((res, rej) =>
      this.open.push({ ok: () => res(this.result), fail: () => rej(new Error('boom')) }),
    );
  }
  close(): void {
    this.closed = true;
  }
}
const frame = (timestampMs: number): BackendFrame => ({
  image: { close() {} } as unknown as ImageBitmap,
  timestampMs,
  sourceWidth: 640,
  sourceHeight: 360,
});

describe('adaptive CPU tracking', () => {
  function replay() {
    const trial = new CpuTrackerTrial();
    let now = 0;
    function feed(n: number, interval: number, duration: number, parallel = true, visible = true) {
      for (let i = 0; i < n; i++) {
        now += interval;
        trial.observe(now - duration, now, duration, parallel, visible);
      }
    }
    return { trial, feed };
  }

  it('keeps one worker for a fast phone, an empty scene or a short spike', () => {
    const { trial, feed } = replay();
    feed(30, 167, 144, false, false);
    feed(14, 33, 20, false);
    feed(5, 167, 144, false);
    expect(trial.shouldStart).toBe(false);
  });

  it('keeps faster delivery across a noisy window, backs off under sustained contention', () => {
    const { trial, feed } = replay();
    feed(14, 167, 144, false);
    expect(trial.shouldStart).toBe(true);
    feed(15, 95, 150);
    feed(12, 105, 190);
    feed(12, 95, 150);
    feed(12, 105, 190);
    expect(trial.stopped).toBe(false);
    feed(12, 105, 190);
    expect(trial.stopped).toBe(true);
  });

  it('retires an extra when delivery fails to improve or latency spikes severely', () => {
    for (const [interval, cost, samples] of [[158, 148, 27], [120, 230, 15]] as const) {
      const { trial, feed } = replay();
      feed(14, 167, 144, false);
      feed(samples, interval, cost);
      expect(trial.stopped).toBe(true);
    }
  });

  it('does not count out-of-order results toward the improved delivery rate', () => {
    const { trial, feed } = replay();
    feed(14, 167, 144, false);
    for (let i = 0; i < 27; i++) {
      const at = 2500 + i * 90;
      const duration = i % 2 ? 192 : 96;
      trial.observe(at - duration, at, duration, true, true);
    }
    expect(trial.stopped).toBe(true);
  });

  it('releases a redundant worker and never starts it again while the primary keeps running', async () => {
    let t = 0;
    const primary = new Manual();
    primary.result = [{} as HandDetection];
    const extra = new Manual();
    const create = vi.fn(() => Promise.resolve(extra));
    const p = new ParallelBackend(primary, create, 2, new CpuTrackerTrial(), () => t);
    for (let i = 0; i < 50; i++) {
      const pending = p.detect(frame(t));
      t += 144;
      primary.open.at(-1)!.ok();
      await pending;
      t += 23;
      if (i === 13) expect(p.capacity).toBe(1);
      if (i === 15) expect(p.capacity).toBe(2);
    }
    expect(create).toHaveBeenCalledTimes(1);
    expect(p.capacity).toBe(1);
    expect(extra.closed).toBe(true);
    expect(primary.closed).toBe(false);
    p.close();
  });
});

describe('ParallelBackend', () => {
  it('waits for the benchmark, then shares frames between two trackers', async () => {
    const a = new Manual();
    const b = new Manual();
    const create = vi.fn(() => Promise.resolve(b));
    const p = new ParallelBackend(a, create, 2);
    a.delegateReport = { benchmarking: true } as DelegateReport;
    void p.detect(frame(1));
    await tick();
    expect(create).not.toHaveBeenCalled();
    expect(p.capacity).toBe(1);
    a.open[0]!.ok();
    await tick();
    a.delegateReport = null;
    void p.detect(frame(2));
    await tick();
    expect(p.capacity).toBe(2);
    void p.detect(frame(3));
    expect(a.seen).toEqual([1, 2]);
    expect(b.seen).toEqual([3]);
    p.close();
    expect([a.closed, b.closed]).toEqual([true, true]);
  });

  it('keeps going on the primary when an extra cannot start or fails later', async () => {
    const alone = new ParallelBackend(new Manual(), () => Promise.reject(new Error('no')), 2);
    void alone.detect(frame(1));
    await tick();
    expect(alone.capacity).toBe(1);

    const b = new Manual();
    const p = new ParallelBackend(new Manual(), () => Promise.resolve(b), 2);
    void p.detect(frame(1));
    await tick();
    const second = p.detect(frame(2));
    b.open[0]!.fail();
    await expect(second).rejects.toThrow('boom');
    expect(p.capacity).toBe(1);
    expect(b.closed).toBe(true);
  });

  it('adds no extras while the primary runs on the GPU', async () => {
    const gpu = new Manual();
    gpu.delegate = 'GPU';
    const create = vi.fn(() => Promise.resolve(new Manual()));
    const p = new ParallelBackend(gpu, create, 2);
    void p.detect(frame(1));
    await tick();
    expect(create).not.toHaveBeenCalled();
    expect(p.capacity).toBe(1);
  });

  it('closes an extra that finishes loading after close()', async () => {
    const b = new Manual();
    const p = new ParallelBackend(new Manual(), () => Promise.resolve(b), 2);
    void p.detect(frame(1));
    p.close();
    await tick();
    expect(b.closed).toBe(true);
  });
});

describe('FrameScheduler with parallel trackers', () => {
  it('runs two frames at once and never delivers an older result after a newer one', async () => {
    let t = 1000;
    let emit: (f: VideoFrameSample) => void = () => undefined;
    const backend = Object.assign(new Manual(), { capacity: 2 });
    const s = new FrameScheduler({
      provider: {
        subscribe: (l: typeof emit) => {
          emit = l;
          return () => undefined;
        },
      } as unknown as FrameProvider,
      backend,
      config: {
        inferenceWidth: 640,
        inferenceHeight: 360,
        inferenceHz: { min: 15, max: 30 },
        maxFrameAgeMs: 250,
      },
      now: () => t,
      visibility: { isHidden: () => false, subscribe: () => () => undefined },
      createBitmap: () => Promise.resolve({ close() {} } as unknown as ImageBitmap),
    });
    const out: number[] = [];
    s.subscribe((f) => out.push(f.timestampMs));
    s.start();
    const send = async (): Promise<void> => {
      emit({
        frameId: t,
        timestampMs: t,
        sourceWidth: 640,
        sourceHeight: 360,
        sourceId: 'x',
        image: {} as HTMLVideoElement,
      });
      await tick();
      t += 34;
    };
    await send();
    await send();
    await send(); // both trackers are busy
    expect(backend.seen).toEqual([1000, 1034]);
    expect(s.getStats().dropReasons.busy).toBe(1);
    backend.open[1]!.ok();
    await tick();
    backend.open[0]!.ok(); // the older frame finishes last
    await tick();
    expect(out).toEqual([1034]);
    expect(s.getStats().dropReasons.late).toBe(1);
    await send();
    backend.open[2]!.ok();
    await tick();
    expect(out).toEqual([1034, 1102]);
    s.stop();
  });
});
