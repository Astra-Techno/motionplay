import { describe, expect, it, vi } from 'vitest';
import type { FrameProvider, HandDetection, VideoFrameSample } from '../src/types';
import {
  FrameScheduler,
  chooseFrameTimestamp,
  type DetectionFrame,
  type VisibilitySource,
} from '../src/tracking/frameScheduler';
import type { BackendFrame, TrackingBackend } from '../src/tracking/landmarkerClient';

const CONFIG = {
  inferenceWidth: 640,
  inferenceHeight: 360,
  inferenceHz: { min: 15, max: 25 },
  maxFrameAgeMs: 100,
};

const flush = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

class Clock {
  t = 1000;
  now = (): number => this.t;
}

class FakeProvider {
  readonly kind = 'mock' as const;
  sourceId = 'mock:1';
  listeners = new Set<(f: VideoFrameSample) => void>();
  id = 0;
  constructor(private readonly clock: Clock) {}
  subscribe(l: (f: VideoFrameSample) => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  emit(timestampMs = this.clock.t, w = 1280, h = 720): void {
    const f: VideoFrameSample = {
      frameId: ++this.id,
      timestampMs,
      sourceWidth: w,
      sourceHeight: h,
      sourceId: this.sourceId,
      image: {} as HTMLVideoElement,
    };
    for (const l of [...this.listeners]) l(f);
  }
}

class FakeBackend implements TrackingBackend {
  readonly kind = 'worker' as const;
  delegate = 'CPU' as const;
  fallbackReason = null;
  frames: BackendFrame[] = [];
  pending: ((d: HandDetection[]) => void)[] = [];
  closed = 0;
  /** If set, detect resolves immediately after advancing the clock by this many ms. */
  autoLatency: number | null = null;
  constructor(private readonly clock: Clock) {}
  init(): Promise<void> {
    return Promise.resolve();
  }
  detect(frame: BackendFrame): Promise<HandDetection[]> {
    this.frames.push(frame);
    if (this.autoLatency !== null) {
      this.clock.t += this.autoLatency;
      return Promise.resolve([]);
    }
    return new Promise((r) => this.pending.push(r));
  }
  close(): void {
    this.closed++;
  }
}

function setup(
  opts: {
    targetHz?: number;
    bitmapDelay?: (c: Clock) => void;
    config?: Partial<typeof CONFIG> & {
      detectTimeoutMs?: number;
      firstDetectTimeoutMs?: number;
      maxConsecutiveFailures?: number;
    };
    recreateBackend?: (attempt: number, reason: string) => Promise<TrackingBackend>;
  } = {},
) {
  const clock = new Clock();
  const provider = new FakeProvider(clock);
  const backend = new FakeBackend(clock);
  const bitmaps: { w: number; h: number; close: ReturnType<typeof vi.fn> }[] = [];
  let hidden = false;
  const visListeners = new Set<() => void>();
  const visibility: VisibilitySource = {
    isHidden: () => hidden,
    subscribe(l) {
      visListeners.add(l);
      return () => visListeners.delete(l);
    },
  };
  const scheduler = new FrameScheduler({
    provider: provider as unknown as FrameProvider,
    backend,
    config: { ...CONFIG, ...opts.config },
    ...(opts.recreateBackend ? { recreateBackend: opts.recreateBackend } : {}),
    ...(opts.targetHz ? { targetHz: opts.targetHz } : {}),
    now: clock.now,
    visibility,
    createBitmap: (_img, w, h) => {
      const b = { w, h, close: vi.fn(), width: w, height: h };
      bitmaps.push(b);
      opts.bitmapDelay?.(clock);
      return Promise.resolve(b as unknown as ImageBitmap);
    },
  });
  const out: DetectionFrame[] = [];
  scheduler.subscribe((f) => out.push(f));
  scheduler.start();
  return {
    clock,
    provider,
    backend,
    scheduler,
    bitmaps,
    out,
    setHidden(h: boolean) {
      hidden = h;
      for (const l of [...visListeners]) l();
    },
    visListeners,
  };
}

/** Drives frames at `fps` for `ms` of fake time against an auto-latency backend. */
async function drive(s: ReturnType<typeof setup>, ms: number, fps = 30): Promise<void> {
  const step = 1000 / fps;
  const end = s.clock.t + ms;
  while (s.clock.t < end) {
    s.clock.t += step;
    s.provider.emit();
    await flush();
  }
}

describe('chooseFrameTimestamp', () => {
  it('keeps an increasing, on-clock timestamp', () => {
    expect(chooseFrameTimestamp(1100, 1000, 1105)).toEqual({ ts: 1100, replaced: false });
  });
  it('uses the arrival time for repeats, going backwards, future-skewed or non-finite stamps', () => {
    expect(chooseFrameTimestamp(1000, 1000, 1050)).toEqual({ ts: 1050, replaced: true });
    expect(chooseFrameTimestamp(900, 1000, 1050)).toEqual({ ts: 1050, replaced: true });
    expect(chooseFrameTimestamp(9e6, 1000, 1050)).toEqual({ ts: 1050, replaced: true });
    expect(chooseFrameTimestamp(NaN, 1000, 1050)).toEqual({ ts: 1050, replaced: true });
  });
  it('is null when even the arrival time does not increase', () => {
    expect(chooseFrameTimestamp(1000, 1000, 1000)).toBeNull();
  });
});

describe('FrameScheduler', () => {
  it('runs at most one inference in flight and drops frames meanwhile', async () => {
    const s = setup();
    s.provider.emit();
    await flush();
    expect(s.backend.frames).toHaveLength(1);
    s.clock.t += 60;
    s.provider.emit();
    s.clock.t += 60;
    s.provider.emit();
    await flush();
    expect(s.backend.frames).toHaveLength(1);
    expect(s.scheduler.getStats().droppedFrames).toBe(2);
  });

  it('processes the newest frame after the in-flight one completes', async () => {
    const s = setup();
    s.provider.emit();
    await flush();
    s.clock.t += 40;
    s.provider.emit(); // dropped
    s.clock.t += 40;
    s.provider.emit(); // dropped
    s.backend.pending.shift()!([]);
    await flush();
    s.clock.t += 40;
    const newest = s.clock.t;
    s.provider.emit();
    await flush();
    expect(s.backend.frames).toHaveLength(2);
    expect(s.backend.frames[1]!.timestampMs).toBe(newest);
    expect(s.out).toHaveLength(1);
  });

  it('measures frame age from arrival: a stale provider timestamp is replaced, not dropped', async () => {
    const s = setup();
    s.provider.emit(s.clock.t - 900); // on another clock / old display time
    await flush();
    expect(s.backend.frames).toHaveLength(1);
    expect(s.backend.frames[0]!.timestampMs).toBe(s.clock.t);
    expect(s.scheduler.getStats().timestampsReplaced).toBe(1);
    expect(s.scheduler.getStats().droppedFrames).toBe(0);
  });

  it('drops (tooOld) a frame that waits longer than maxFrameAgeMs for its bitmap', async () => {
    const slow = setup({ bitmapDelay: (c) => (c.t += 150) });
    slow.provider.emit();
    await flush();
    expect(slow.backend.frames).toHaveLength(0);
    expect(slow.scheduler.getStats().droppedFrames).toBe(1);
    expect(slow.scheduler.getStats().dropReasons.tooOld).toBe(1);
    expect(slow.bitmaps[0]!.close).toHaveBeenCalled();
  });

  it('limits the rate to the target (20 Hz from 60 fps)', async () => {
    const s = setup({ targetHz: 20 });
    s.backend.autoLatency = 2;
    await drive(s, 2000, 60);
    const hz = s.backend.frames.length / 2;
    expect(hz).toBeGreaterThanOrEqual(17);
    expect(hz).toBeLessThanOrEqual(21);
    expect(s.scheduler.getStats().droppedFrames).toBe(0);
  });

  it('forwards strictly increasing timestamps: repeats and backwards stamps get the arrival time', async () => {
    const s = setup();
    s.backend.autoLatency = 1;
    s.provider.emit(1000);
    await flush();
    s.clock.t = 1100;
    s.provider.emit(1000); // repeat -> arrival
    await flush();
    s.clock.t = 1200;
    s.provider.emit(990); // backwards -> arrival
    await flush();
    s.clock.t = 1300;
    s.provider.emit(1290); // fine
    await flush();
    const ts = s.backend.frames.map((f) => f.timestampMs);
    expect(ts).toEqual([1000, 1100, 1200, 1290]);
    expect(ts.every((t, i) => i === 0 || t > ts[i - 1]!)).toBe(true);
  });

  it('keeps aspect and never upscales the inference bitmap', async () => {
    const s = setup();
    s.backend.autoLatency = 1;
    s.provider.emit(s.clock.t, 1280, 720);
    await flush();
    expect([s.bitmaps[0]!.w, s.bitmaps[0]!.h]).toEqual([640, 360]);
    s.clock.t += 100;
    s.provider.emit(s.clock.t, 640, 480);
    await flush();
    expect([s.bitmaps[1]!.w, s.bitmaps[1]!.h]).toEqual([480, 360]);
    s.clock.t += 100;
    s.provider.emit(s.clock.t, 320, 240);
    await flush();
    expect([s.bitmaps[2]!.w, s.bitmaps[2]!.h]).toEqual([320, 240]);
    // Upright phone: the box turns with the source (360x640), keeping hands large.
    s.clock.t += 100;
    s.provider.emit(s.clock.t, 720, 1280);
    await flush();
    expect([s.bitmaps[3]!.w, s.bitmaps[3]!.h]).toEqual([360, 640]);
  });

  it('lowers the rate (then resolution) when inference exceeds the budget, and recovers', async () => {
    const s = setup({ targetHz: 20 });
    s.backend.autoLatency = 70; // budget at 20 Hz is 50 ms
    await drive(s, 8000);
    let st = s.scheduler.getStats();
    expect(st.targetHz).toBeLessThan(20);
    expect(st.targetHz).toBeGreaterThanOrEqual(10);

    s.backend.autoLatency = 140; // even 10 Hz (100 ms) is too slow
    await drive(s, 30000);
    st = s.scheduler.getStats();
    expect(st.targetHz).toBe(10);
    expect(st.inferenceWidth).toBeLessThan(640);

    s.backend.autoLatency = 4;
    await drive(s, 60000);
    st = s.scheduler.getStats();
    expect(st.targetHz).toBe(20);
    expect(st.inferenceWidth).toBe(640);
  });

  it('forgets the rate learned on a slow delegate when the backend switches to the other one', async () => {
    const s = setup({ targetHz: 20 });
    const backend = s.backend as unknown as { delegate: 'GPU' | 'CPU' };
    backend.delegate = 'GPU';
    s.backend.autoLatency = 140;
    await drive(s, 20000);
    expect(s.scheduler.getStats().targetHz).toBe(10);
    backend.delegate = 'CPU';
    s.backend.autoLatency = 30;
    await drive(s, 500);
    expect(s.scheduler.getStats().targetHz).toBe(20);
    expect(s.scheduler.getStats().inferenceWidth).toBe(640);
  });

  it('reports stats: inference time, frame age, tracking rate, backend, delegate', async () => {
    const s = setup();
    s.backend.autoLatency = 12;
    await drive(s, 1000);
    const st = s.scheduler.getStats();
    expect(st.inferenceMs).toBe(12);
    expect(st.inferenceAvgMs).toBe(12);
    expect(st.frameAgeMs).toBe(12);
    expect(st.trackingHz).toBeGreaterThan(5);
    expect(st.backend).toBe('worker');
    expect(st.delegate).toBe('CPU');
    expect(st.completedFrames).toBe(s.out.length);
    expect(s.out[0]!.sourceId).toBe('mock:1');
    expect(s.out[0]!.inferenceMs).toBe(12);
  });

  it('bounds both rate windows when a phone runs without a diagnostics reader', async () => {
    const s = setup();
    s.backend.autoLatency = 1;
    await drive(s, 30_000, 30);
    // Read the retained counts before getStats(), which also expires old timestamps.
    const arrivals = s.scheduler['arrivals'].length;
    const completions = s.scheduler['completions'].length;
    expect(arrivals).toBeLessThanOrEqual(31);
    expect(completions).toBeLessThanOrEqual(26);
    expect(s.scheduler.getStats()).toMatchObject({ inputHz: arrivals, trackingHz: completions });
    expect(s.scheduler.getStats().completedFrames).toBeGreaterThan(600);
    s.clock.t += 1001;
    expect(s.scheduler.getStats()).toMatchObject({ inputHz: 0, trackingHz: 0 });
    s.scheduler.stop();
  });

  it('stop releases the subscription and backend, and is idempotent', async () => {
    const s = setup();
    s.provider.emit();
    await flush();
    expect(s.provider.listeners.size).toBe(1);
    s.scheduler.stop();
    s.scheduler.stop();
    expect(s.provider.listeners.size).toBe(0);
    expect(s.visListeners.size).toBe(0);
    expect(s.backend.closed).toBe(1);
    s.backend.pending.shift()!([]); // late result is discarded
    await flush();
    expect(s.out).toHaveLength(0);
    s.provider.emit();
    expect(s.backend.frames).toHaveLength(1);
  });

  it('pauses while the document is hidden and resumes when visible', async () => {
    const s = setup();
    s.backend.autoLatency = 1;
    s.setHidden(true);
    s.provider.emit();
    await flush();
    expect(s.backend.frames).toHaveLength(0);
    expect(s.scheduler.getStats().paused).toBe(true);
    s.clock.t += 100;
    s.setHidden(false);
    s.provider.emit();
    await flush();
    expect(s.backend.frames).toHaveLength(1);
    expect(s.scheduler.getStats().paused).toBe(false);
  });
});

describe('FrameScheduler stall guard', () => {
  const tick = async (s: ReturnType<typeof setup>, ms: number): Promise<void> => {
    s.clock.t += ms;
    await vi.advanceTimersByTimeAsync(ms);
  };

  it('abandons a detect that never settles, frees the slot and ignores its late result', async () => {
    vi.useFakeTimers();
    try {
      const s = setup({ config: { detectTimeoutMs: 1500, firstDetectTimeoutMs: 1500 } });
      s.provider.emit();
      await flush();
      expect(s.backend.frames).toHaveLength(1);
      s.clock.t += 50;
      s.provider.emit(); // busy
      expect(s.scheduler.getStats().dropReasons.busy).toBe(1);

      await tick(s, 1500);
      const st = s.scheduler.getStats();
      expect(st.detectTimeouts).toBe(1);
      expect(st.dropReasons.timeout).toBe(1);

      // The next frame is processed again.
      s.provider.emit();
      await flush();
      expect(s.backend.frames).toHaveLength(2);

      // The first detect finally answers: it must not complete, emit or free the second run.
      s.backend.pending.shift()!([]);
      await flush();
      expect(s.out).toHaveLength(0);
      expect(s.scheduler.getStats().completedFrames).toBe(0);
      s.provider.emit();
      expect(s.scheduler.getStats().dropReasons.busy).toBe(2); // second run still in flight
      s.backend.pending.shift()!([]);
      await flush();
      expect(s.out).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('closes the bitmap of a run that timed out while the bitmap was still being created', async () => {
    vi.useFakeTimers();
    try {
      let release: (b: ImageBitmap) => void = () => undefined;
      const clock = new Clock();
      const provider = new FakeProvider(clock);
      const backend = new FakeBackend(clock);
      const close = vi.fn();
      const scheduler = new FrameScheduler({
        provider: provider as unknown as FrameProvider,
        backend,
        config: { ...CONFIG, detectTimeoutMs: 500, firstDetectTimeoutMs: 500 },
        now: clock.now,
        visibility: { isHidden: () => false, subscribe: () => () => undefined },
        createBitmap: () => new Promise<ImageBitmap>((r) => (release = r)),
      });
      scheduler.start();
      provider.emit();
      clock.t += 500;
      await vi.advanceTimersByTimeAsync(500);
      expect(scheduler.getStats().detectTimeouts).toBe(1);
      release({ close } as unknown as ImageBitmap);
      await flush();
      expect(close).toHaveBeenCalled();
      expect(backend.frames).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('uses the longer first-detect timeout until something has completed', async () => {
    vi.useFakeTimers();
    try {
      const s = setup({ config: { detectTimeoutMs: 500, firstDetectTimeoutMs: 3000 } });
      s.provider.emit();
      await flush();
      await tick(s, 1000);
      expect(s.scheduler.getStats().detectTimeouts).toBe(0);
      await tick(s, 2100);
      expect(s.scheduler.getStats().detectTimeouts).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('restarts the backend after N consecutive timeouts (attempt count grows until a success)', async () => {
    vi.useFakeTimers();
    try {
      const calls: number[] = [];
      let next!: FakeBackend;
      const s = setup({
        config: { detectTimeoutMs: 100, firstDetectTimeoutMs: 100, maxConsecutiveFailures: 3 },
        recreateBackend: (attempt) => {
          calls.push(attempt);
          next = new FakeBackend(s.clock);
          return Promise.resolve(next);
        },
      });
      for (let i = 0; i < 3; i++) {
        s.clock.t += 300;
        s.provider.emit();
        await flush();
        await tick(s, 100);
      }
      await flush();
      expect(calls).toEqual([1]);
      expect(s.backend.closed).toBe(1);
      const st = s.scheduler.getStats();
      expect(st.backendRestarts).toBe(1);
      expect(st.lastRestartReason).toMatch(/timed out/);

      // The new backend is used; a success resets the attempt counter.
      s.clock.t += 300;
      s.provider.emit();
      await flush();
      expect(next.frames).toHaveLength(1);
      next.pending.shift()!([]);
      await flush();
      expect(s.scheduler.getStats().completedFrames).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('escalates: second restart without a success is attempt 2', async () => {
    vi.useFakeTimers();
    try {
      const calls: number[] = [];
      const s = setup({
        config: { detectTimeoutMs: 100, firstDetectTimeoutMs: 100, maxConsecutiveFailures: 2 },
        recreateBackend: (attempt) => {
          calls.push(attempt);
          return Promise.resolve(new FakeBackend(s.clock)); // hangs too
        },
      });
      for (let i = 0; i < 4; i++) {
        s.clock.t += 300;
        s.provider.emit();
        await flush();
        await tick(s, 100);
        await flush();
      }
      expect(calls).toEqual([1, 2]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('counts detect errors toward a restart and keeps going if the restart itself fails', async () => {
    const s = setup({
      config: { maxConsecutiveFailures: 2 },
      recreateBackend: () => Promise.reject(new Error('no worker')),
    });
    s.backend.detect = () => Promise.reject(new Error('boom'));
    for (let i = 0; i < 2; i++) {
      s.clock.t += 300;
      s.provider.emit();
      await flush();
    }
    await flush();
    const st = s.scheduler.getStats();
    expect(st.dropReasons.error).toBe(2);
    expect(st.backendRestarts).toBe(1);
    expect(st.lastRestartReason).toMatch(/no worker/);
    // Still alive: frames are accepted again.
    s.clock.t += 300;
    s.provider.emit();
    await flush();
    expect(st.dropReasons.restarting).toBe(0);
    expect(s.scheduler.getStats().dropReasons.error).toBe(3);
  });

  it('counts pictures that come while the backend starts again, as every other one left out', async () => {
    const s = setup({
      config: { maxConsecutiveFailures: 1 },
      recreateBackend: () => new Promise(() => undefined), // for as long as this test goes on
    });
    s.backend.detect = () => Promise.reject(new Error('boom'));
    for (let i = 0; i < 4; i++) {
      s.clock.t += 300;
      s.provider.emit();
      await flush();
    }
    const { dropReasons, droppedFrames } = s.scheduler.getStats();
    expect(dropReasons.restarting).toBe(3);
    expect(droppedFrames).toBe(Object.values(dropReasons).reduce((a, b) => a + b, 0));
  });

  it('reports stalled when frames arrive but nothing completes, and not when healthy', async () => {
    const s = setup();
    s.backend.autoLatency = 5;
    await drive(s, 1000);
    expect(s.scheduler.getStats().stalled).toBe(false);
    expect(s.scheduler.getStats().inputHz).toBeGreaterThan(10);
    s.backend.autoLatency = null; // hangs from now on
    for (let i = 0; i < 100; i++) {
      s.clock.t += 40;
      s.provider.emit();
      await flush();
    }
    const st = s.scheduler.getStats();
    expect(st.stalled).toBe(true);
    expect(st.dropReasons.busy).toBeGreaterThan(0);
    expect(st.trackingHz).toBe(0);
  });

  it('re-reads visibility on every frame so a missed event cannot leave it paused', async () => {
    const s = setup();
    s.backend.autoLatency = 1;
    s.setHidden(true);
    s.provider.emit();
    await flush();
    expect(s.backend.frames).toHaveLength(0);
    // Visible again, but the visibilitychange listener never fires.
    s.visListeners.clear();
    s.setHidden(false);
    s.clock.t += 100;
    s.provider.emit();
    await flush();
    expect(s.backend.frames).toHaveLength(1);
    expect(s.scheduler.getStats().paused).toBe(false);
  });
});
