// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FrameProviderStatus } from '@mp/motion-core';
import {
  CAMERA_RETRY_BUDGET_MS,
  CameraRecovery,
  type CameraStatus,
} from '../../packages/game-kit/src/input/cameraRecovery';
import {
  TROUBLE_WORDS,
  cameraTrouble,
  stopsPlay,
  type CameraFactsNow,
} from '../../packages/game-kit/src/input/cameraTrouble';
import {
  forgetDelegates,
  knownDelegate,
  rememberDelegate,
} from '../../packages/game-kit/src/input/delegateMemory';
import { LinkMonitor } from '../../packages/game-kit/src/transport/linkMonitor';
import { WebcamTrackingError } from '../../packages/game-kit/src/input/webcamTracking';

const made = vi.hoisted(() => ({
  provider: null as unknown,
  trackingOptions: [] as { backendOptions?: { knownReport?: unknown } }[],
  report: null as unknown,
  modelMs: 0,
}));
vi.mock('../../packages/game-kit/src/input/createFrameProvider', async (original) => ({
  ...(await original<object>()),
  createFrameProvider: () => made.provider,
}));
vi.mock('@mp/motion-core', async (original) => ({
  ...(await original<object>()),
  createBodyTracking: (_p: unknown, o: { pipeline?: { start(): Promise<void>; stop(): void } }) => {
    made.trackingOptions.push(o as never);
    return {
      start: () =>
        o.pipeline?.start() ??
        (made.modelMs ? new Promise((r) => setTimeout(r, made.modelMs)) : Promise.resolve()),
      stop: () => o.pipeline?.stop(),
      subscribe: () => () => undefined,
      tick: () => undefined,
      getStats: () => ({
        scheduler: o.pipeline ? null : { inputHz: 30, delegateReport: made.report },
        fallbackReason: null,
      }),
    };
  },
}));

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'performance'],
  });
});
afterEach(() => {
  vi.useRealTimers();
});
const wait = (ms: number): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);

describe('CameraRecovery', () => {
  function setup(forever = false) {
    let works = false;
    const tries: number[] = [];
    const seen: CameraStatus[] = [];
    const r = new CameraRecovery({
      restart: async () => {
        tries.push(Math.round(performance.now()));
        if (!works) throw new WebcamTrackingError('no_camera', 'x');
      },
      codeOf: (e) => (e as WebcamTrackingError).code,
      forever: () => forever,
    });
    r.subscribe((s) => seen.push(s));
    return { r, tries, seen, plugIn: () => (works = true) };
  }

  it('tries soon, then with longer pauses, until the camera is back', async () => {
    const t0 = Math.round(performance.now());
    const h = setup();
    h.r.lost('ended');
    expect(h.r.getStatus()).toMatchObject({ state: 'lost', reason: 'ended', interruptions: 1 });
    await wait(16_000);
    expect(h.tries.map((t) => t - t0)).toEqual([300, 1300, 3300, 7300, 15_300]);
    expect(h.r.getStatus()).toMatchObject({ code: 'no_camera', retrying: true });
    h.plugIn();
    await wait(8000);
    expect(h.r.getStatus()).toMatchObject({ state: 'ok', interruptions: 1 });
    await wait(60_000);
    expect(h.tries).toHaveLength(6);
  });

  it('gives a silent camera a moment to come back alone', async () => {
    const h = setup();
    h.r.lost('stalled');
    await wait(1500);
    h.r.back();
    await wait(10_000);
    expect(h.tries).toHaveLength(0);
    h.r.lost('stalled');
    h.r.lost('ended'); // now it is certain
    await wait(400);
    expect(h.tries).toHaveLength(1);
  });

  it('stops by itself after two minutes, and "Try again" still works', async () => {
    const h = setup();
    h.r.lost('ended');
    await wait(CAMERA_RETRY_BUDGET_MS + 20_000);
    expect(h.r.getStatus()).toMatchObject({ state: 'lost', retrying: false });
    const before = h.tries.length;
    await wait(60_000);
    expect(h.tries).toHaveLength(before);
    h.plugIn();
    h.r.retry();
    await wait(1);
    expect(h.r.getStatus().state).toBe('ok');
  });

  it('never gives up where nobody can press a button, and never starts anything after stop', async () => {
    const h = setup(true);
    h.r.lost('error', 'unknown');
    await wait(3_600_000);
    expect(h.r.getStatus().retrying).toBe(true);
    const before = h.tries.length;
    expect(before).toBeGreaterThan(400);
    h.r.stop();
    h.r.retry();
    await wait(60_000);
    expect(h.tries).toHaveLength(before);
  });
});

/** A webcam whose plug the test holds. */
class FakeCamera {
  readonly kind = 'webcam';
  readonly sourceId = 'webcam:x';
  starts = 0;
  plugged = true;
  on = false;
  private status: FrameProviderStatus = { state: 'idle' };
  private listeners = new Set<(s: FrameProviderStatus) => void>();
  start = async (): Promise<void> => {
    this.starts++;
    await new Promise((r) => setTimeout(r, 50));
    if (!this.plugged) {
      this.set({ state: 'error', error: { code: 'no_camera', message: 'none' } });
      throw new Error('none');
    }
    this.on = true;
    this.set({ state: 'live' });
  };
  stop = (): void => {
    this.on = false;
    this.set({ state: 'idle' });
  };
  getStatus = (): FrameProviderStatus => this.status;
  getPreviewElement = (): null => null;
  subscribe = (): (() => void) => () => undefined;
  subscribeStatus(l: (s: FrameProviderStatus) => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  set(s: FrameProviderStatus): void {
    this.status = s;
    for (const l of [...this.listeners]) l(s);
  }
}

describe('the body camera', () => {
  let plug: EventTarget;
  beforeEach(() => {
    plug = new EventTarget();
    Object.defineProperty(navigator, 'mediaDevices', { value: plug, configurable: true });
    made.trackingOptions.length = 0;
    forgetDelegates();
  });
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>)['MotionPlayNative'];
  });
  async function webcam(options = {}) {
    const { createBodyCamera } = await import('../../packages/game-kit/src/input/bodyCamera');
    const cam = new FakeCamera();
    made.provider = cam;
    const body = createBodyCamera('webcam', options);
    const started = body.start();
    await wait(60);
    await started;
    return { cam, body };
  }

  it('a pulled and replugged webcam comes back without a reload or a new tracker', async () => {
    const { cam, body } = await webcam();
    const seen: string[] = [];
    body.subscribeCameraStatus((s) => seen.push(s.state));
    cam.plugged = false;
    cam.set({ state: 'ended' });
    expect(body.getCameraStatus()).toMatchObject({ state: 'lost', reason: 'ended' });
    await wait(10_000);
    expect(body.getCameraStatus()).toMatchObject({ state: 'lost', code: 'no_camera' });
    const before = cam.starts;
    expect(before).toBeGreaterThan(2);
    cam.plugged = true;
    plug.dispatchEvent(new Event('devicechange'));
    await wait(60);
    expect(cam.starts).toBe(before + 1);
    expect(body.getCameraStatus().state).toBe('ok');
    expect(seen.at(-1)).toBe('ok');
    expect(body.linkStats()).toMatchObject({ interruptions: 1, cameraFps: 30 });
    expect(made.trackingOptions).toHaveLength(1);
  });

  it('a webcam that is pulled out while the model loads is missed at once, and comes back', async () => {
    made.modelMs = 5000;
    try {
      const { createBodyCamera } = await import('../../packages/game-kit/src/input/bodyCamera');
      const cam = new FakeCamera();
      made.provider = cam;
      const body = createBodyCamera('webcam');
      const started = body.start();
      await wait(1000);
      cam.plugged = false;
      cam.set({ state: 'ended' });
      await wait(4100);
      await started;
      expect(body.getCameraStatus()).toMatchObject({ state: 'lost', reason: 'ended' });
      cam.plugged = true;
      plug.dispatchEvent(new Event('devicechange'));
      await wait(60);
      expect(body.getCameraStatus().state).toBe('ok');
      body.stop();
    } finally {
      made.modelMs = 0;
    }
  });

  it('a camera that only falls silent is opened again too, and none stays on after stop', async () => {
    const { cam, body } = await webcam();
    cam.set({ state: 'stalled' });
    expect(body.getCameraStatus()).toMatchObject({ state: 'lost', reason: 'stalled' });
    await wait(2100);
    expect(cam.starts).toBe(2);
    body.stop(); // while the camera is still opening
    await wait(5000);
    expect(cam.starts).toBe(2);
  });

  it('measures the graphics chip against the processor once a visit', async () => {
    const report = {
      delegate: 'CPU',
      reason: 'benchmark',
      gpuMedianMs: 60,
      cpuMedianMs: 30,
      benchmarking: false,
      detail: null,
    } as const;
    made.report = report;
    (await webcam()).body.stop();
    expect(made.trackingOptions[0]!.backendOptions?.knownReport).toBeUndefined();
    (await webcam()).body.stop();
    expect(made.trackingOptions[1]!.backendOptions?.knownReport).toEqual(report);
    (await webcam({ delegate: 'gpu' })).body.stop(); // asked for in the address
    expect(made.trackingOptions[2]!.backendOptions?.knownReport).toBeUndefined();
    rememberDelegate('x', { delegateReport: { ...report, benchmarking: true } });
    rememberDelegate('x', { delegateReport: { ...report, reason: 'fallback' } });
    expect(knownDelegate('x')).toBeUndefined();
  });

  it('an error of the app after the start is not lost, and its camera is started again', async () => {
    const sent: { t: string; max?: number }[] = [];
    let answer: (m: object) => void = () => undefined;
    (window as unknown as Record<string, unknown>)['MotionPlayNative'] = {
      postMessage: (s: string) => sent.push(JSON.parse(s) as { t: string }),
      addEventListener: (_: string, l: (e: { data: unknown }) => void) =>
        (answer = (m) => l({ data: JSON.stringify(m) })),
    };
    vi.resetModules();
    const { createBodyCamera } = await import('../../packages/game-kit/src/input/bodyCamera');
    const body = createBodyCamera('webcam');
    let seq = 0;
    const pose = (): void =>
      answer({ t: 'pose', seq: seq++, cap: 1, ms: 20, w: 640, h: 480, p: [] });
    const started = body.start();
    await wait(1);
    expect(sent).toContainEqual({ t: 'people', max: 2 });
    pose();
    await started;
    answer({ t: 'status', state: 'error', code: 'tracking_failed', message: 'gone' });
    expect(body.getCameraStatus()).toMatchObject({ state: 'lost', code: 'tracking_failed' });
    sent.length = 0;
    await wait(400);
    expect(sent.map((m) => m.t).filter((t) => t !== 'report')).toEqual(['stop', 'start']);
    pose();
    await wait(1);
    expect(body.getCameraStatus().state).toBe('ok');
    // Silence without any word from the app counts as well.
    await wait(4200);
    expect(body.getCameraStatus()).toMatchObject({ state: 'lost', reason: 'stalled' });
    pose();
    await wait(200);
    expect(body.getCameraStatus()).toMatchObject({ state: 'ok', interruptions: 2 });
    body.stop();
  });
});

describe('cameraTrouble', () => {
  const fine: CameraFactsNow = {
    cameraLost: false,
    readingAgeMs: 40,
    readingsPerSecond: 20,
    phone: { live: true, quietMs: 30, camera: true, serverUp: true },
  };
  const phone = (p: Partial<NonNullable<CameraFactsNow['phone']>>, rest = {}): CameraFactsNow => ({
    ...fine,
    ...rest,
    phone: { ...fine.phone!, ...p },
  });

  it('tells the causes apart', () => {
    expect(cameraTrouble(fine)).toBeNull();
    expect(cameraTrouble(phone({ quietMs: 1700 }, { readingAgeMs: 1700 }))).toBe('phone_link');
    expect(cameraTrouble(phone({ live: false }))).toBe('phone_link');
    expect(cameraTrouble(phone({ camera: false }, { readingAgeMs: 900 }))).toBe('phone_camera');
    expect(cameraTrouble(phone({ serverUp: false }))).toBe('internet');
    expect(cameraTrouble(phone({ serverUp: false, quietMs: 1700 }))).toBe('network');
    expect(cameraTrouble({ ...fine, phone: null, cameraLost: true })).toBe('camera_stopped');
    expect(cameraTrouble({ ...fine, phone: null, readingsPerSecond: 3 })).toBe('slow');
    expect(cameraTrouble(phone({}, { readingAgeMs: 2100, readingsPerSecond: 0 }))).toBe('slow');
  });

  it('says nothing while the game only starts', () => {
    const before = { readingAgeMs: Infinity, readingsPerSecond: 0 };
    expect(cameraTrouble({ ...fine, ...before, phone: null })).toBeNull();
    expect(cameraTrouble(phone({ quietMs: Infinity, camera: null }, before))).toBeNull();
  });

  it('has a sentence in both languages for each, and knows what stops the game', () => {
    for (const w of Object.values(TROUBLE_WORDS)) {
      expect(w.en).toMatch(/^[A-Z].*\.$/);
      expect(w.ta).toMatch(/[\u0B80-\u0BFF].*\.$/);
    }
    expect(stopsPlay('internet')).toBe(false);
    expect(stopsPlay('slow')).toBe(false);
    expect(stopsPlay('phone_link')).toBe(true);
    expect(stopsPlay(null)).toBe(false);
  });
});

describe('LinkMonitor', () => {
  it('takes the middle of the last round trips and forgets answers that never came', () => {
    let t = 0;
    const m = new LinkMonitor(() => t);
    expect(m.roundTripMs()).toBeNull();
    for (const ms of [20, 500, 30]) {
      const nonce = m.ask();
      t += ms;
      m.report({ nonce, camera: true, fps: 30 });
    }
    expect(m.roundTripMs()).toBe(30);
    const lost = m.ask();
    t += 11_000;
    m.ask();
    m.report({ nonce: lost, camera: true });
    expect(m.roundTripMs()).toBe(30);
    expect(m.cameraFps()).toBeNull();
    m.reset();
    expect(m.quietMs()).toBe(Infinity);
    expect(m.phoneCamera()).toBeNull();
  });
});
