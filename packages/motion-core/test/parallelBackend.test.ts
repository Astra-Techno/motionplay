import { describe, expect, it, vi } from 'vitest';
import type { FrameProvider, HandDetection, VideoFrameSample } from '../src/types';
import { FrameScheduler } from '../src/tracking/frameScheduler';
import type { DelegateReport } from '../src/tracking/delegateSelect';
import type { BackendFrame, TrackingBackend } from '../src/tracking/landmarkerClient';
import { ParallelBackend } from '../src/tracking/parallelBackend';

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

class Manual implements TrackingBackend {
  readonly kind = 'worker' as const;
  delegate: 'CPU' | 'GPU' = 'CPU';
  readonly fallbackReason = null;
  delegateReport: DelegateReport | null = null;
  closed = false;
  readonly seen: number[] = [];
  readonly open: { ok: () => void; fail: () => void }[] = [];
  init = (): Promise<void> => Promise.resolve();
  detect(f: BackendFrame): Promise<HandDetection[]> {
    this.seen.push(f.timestampMs);
    return new Promise((res, rej) =>
      this.open.push({ ok: () => res([]), fail: () => rej(new Error('boom')) }),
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
