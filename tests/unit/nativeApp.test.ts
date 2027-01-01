import { describe, expect, it } from 'vitest';
import {
  MAX_PLAUSIBLE_DELAY_MS,
  POSE_POINTS,
  bodyDetectionsFromNative,
  createNativeLink,
  createNativePipeline,
  getNativeBridge,
  parseNativeMessage,
  percentiles,
  poseTiming,
  type NativeBridgeLike,
  type NativeLink,
  type NativeMessage,
} from '../../packages/game-kit/src/input/nativeApp';
import { WebcamTrackingError } from '../../packages/game-kit/src/input/webcamTracking';

const flat = (seed = 0): number[] =>
  Array.from({ length: POSE_POINTS * 4 }, (_, i) => (i % 4 === 3 ? 0.9 : (seed + i) / 1000));

const pose = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  t: 'pose',
  seq: 1,
  cap: 1_000_050,
  ms: 21,
  w: 480,
  h: 640,
  p: [flat()],
  ...over,
});

describe('parseNativeMessage', () => {
  it('reads a pose from a JSON string, with world points', () => {
    const m = parseNativeMessage(JSON.stringify(pose({ wp: [flat(5)] })));
    expect(m).toMatchObject({ t: 'pose', seq: 1, w: 480, h: 640 });
    expect(m && m.t === 'pose' && m.wp?.length).toBe(1);
  });

  it('rejects broken poses', () => {
    expect(parseNativeMessage(pose({ p: [flat().slice(1)] }))).toBeNull();
    expect(parseNativeMessage(pose({ w: 0 }))).toBeNull();
    expect(parseNativeMessage(pose({ seq: 'x' }))).toBeNull();
    expect(parseNativeMessage(pose({ p: [[...flat().slice(1), Number.NaN]] }))).toBeNull();
    expect(parseNativeMessage('{nope')).toBeNull();
    expect(parseNativeMessage({ t: 'other' })).toBeNull();
  });

  it('drops world points that do not match the bodies', () => {
    const m = parseNativeMessage(pose({ wp: [flat(), flat()] }));
    expect(m && m.t === 'pose' && m.wp).toBeUndefined();
  });

  it('reads status messages and ignores unknown error codes', () => {
    expect(parseNativeMessage({ t: 'status', state: 'running', delegate: 'gpu' })).toEqual({
      t: 'status',
      state: 'running',
      delegate: 'gpu',
    });
    expect(parseNativeMessage({ t: 'status', state: 'error', code: 'no_camera' })).toEqual({
      t: 'status',
      state: 'error',
      code: 'no_camera',
    });
    expect(parseNativeMessage({ t: 'status', state: 'error', code: 'weird' })).toEqual({
      t: 'status',
      state: 'error',
    });
    expect(parseNativeMessage({ t: 'status', state: 'bad' })).toBeNull();
  });
});

describe('bodyDetectionsFromNative', () => {
  it('turns flat arrays into 33 landmarks per body', () => {
    const m = parseNativeMessage(pose({ p: [flat(), flat(1)], wp: [flat(), flat(1)] }));
    if (!m || m.t !== 'pose') throw new Error('no pose');
    const d = bodyDetectionsFromNative(m, 123);
    expect(d).toHaveLength(2);
    expect(d[0]!.landmarks).toHaveLength(POSE_POINTS);
    expect(d[1]!.landmarks[0]).toEqual({ x: 0.001, y: 0.002, z: 0.003, visibility: 0.9 });
    expect(d[0]!.worldLandmarks).toHaveLength(POSE_POINTS);
    expect(d[0]).toMatchObject({ timestampMs: 123, sourceWidth: 480, sourceHeight: 640 });
  });
});

describe('a bat in the hands', () => {
  const read = (over: Record<string, unknown>) => {
    const m = parseNativeMessage(pose(over));
    if (!m || m.t !== 'pose') throw new Error('no pose');
    return bodyDetectionsFromNative(m, 1);
  };
  it('comes with its body', () => {
    const [d, e] = read({
      p: [flat(), flat(1)],
      bat: [
        [0.5, 0.6, 0.3, 0.2, 0.8],
        [0, 0, 0, 0, -1],
      ],
    });
    expect(d!.held).toEqual({
      handle: { x: 0.5, y: 0.6 },
      tip: { x: 0.3, y: 0.2 },
      sure: 0.8,
      roomKnown: true,
    });
    expect(e!.held).toMatchObject({ sure: 0, roomKnown: false });
  });
  it('is missing from an older app, and a broken one never costs the pose', () => {
    expect(read({})[0]!.held).toBeUndefined();
    for (const bat of [[[0.5, 0.6]], 'x', [], [[0, 0, 0, 0, null]]])
      expect(read({ bat })[0]!.held).toBeUndefined();
  });
});

describe('torso appearance signature from native app', () => {
  const sampleAp = [1, 0, 0, 0, 0, 0, 0, 0, 0.8, 0.1, 0.1, 0, 0];
  it('parses valid 13-float appearance arrays and nullable entries', () => {
    const m = parseNativeMessage(
      pose({
        p: [flat(), flat(1)],
        ap: [sampleAp, null],
      }),
    );
    if (!m || m.t !== 'pose') throw new Error('no pose');
    const [a, b] = bodyDetectionsFromNative(m, 10);
    expect(a!.appearance).toEqual({
      hueBins: [1, 0, 0, 0, 0, 0, 0, 0],
      chroma: [0.8, 0.1, 0.1],
      neutralShare: 0,
      neutralLuma: 0,
      samples: 64,
    });
    expect(b!.appearance).toBeUndefined();
  });

  it('ignores malformed appearance arrays without dropping the pose', () => {
    const m = parseNativeMessage(pose({ ap: [[1, 2, 3]] }));
    if (!m || m.t !== 'pose') throw new Error('no pose');
    expect(m.ap).toBeUndefined();
    expect(bodyDetectionsFromNative(m, 10)[0]!.appearance).toBeUndefined();
  });
});

describe('poseTiming', () => {
  it('measures capture to arrival on the shared device clock', () => {
    // timeOrigin 1_000_000: capture at perf 50, arrival at perf 95.
    expect(poseTiming(1_000_050, 95, 1_000_000, 0)).toEqual({ timestampMs: 50, delayMs: 45 });
  });

  it('uses the arrival time when the clocks disagree', () => {
    expect(poseTiming(1_000_200, 95, 1_000_000, 0)).toEqual({ timestampMs: 95, delayMs: null });
    const far = 1_000_000 + 95 - MAX_PLAUSIBLE_DELAY_MS - 1;
    expect(poseTiming(far, 95, 1_000_000, 0).delayMs).toBeNull();
  });

  it('keeps timestamps strictly increasing', () => {
    const t = poseTiming(1_000_050, 95, 1_000_000, 60);
    expect(t.timestampMs).toBeGreaterThan(60);
    expect(t.delayMs).toBe(45);
  });
});

describe('percentiles', () => {
  it('gives median and 95th', () => {
    expect(percentiles([])).toEqual({ p50: 0, p95: 0 });
    const v = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentiles(v)).toEqual({ p50: 51, p95: 96 });
  });
});

describe('getNativeBridge', () => {
  it('finds the injected object only when it can post', () => {
    expect(getNativeBridge({})).toBeNull();
    expect(getNativeBridge({ MotionPlayNative: {} })).toBeNull();
    const b = { postMessage: () => undefined };
    expect(getNativeBridge({ MotionPlayNative: b })).toBe(b);
  });
});

/** A fake app: records what the page sends and lets the test answer. */
function fakeApp(): { bridge: NativeBridgeLike; sent: unknown[]; answer: (m: unknown) => void } {
  const sent: unknown[] = [];
  let listener: ((e: { data: unknown }) => void) | null = null;
  const bridge: NativeBridgeLike = {
    postMessage: (m) => sent.push(JSON.parse(m)),
    addEventListener: (_t, l) => {
      listener = l;
    },
  };
  return { bridge, sent, answer: (m) => listener?.({ data: JSON.stringify(m) }) };
}

function manualTimers(): {
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (h: unknown) => void;
  fire: () => void;
} {
  const pending = new Map<number, () => void>();
  let id = 0;
  return {
    setTimer: (fn) => {
      pending.set(++id, fn);
      return id;
    },
    clearTimer: (h) => pending.delete(h as number),
    fire: () => {
      const all = [...pending.values()];
      pending.clear();
      all.forEach((f) => f());
    },
  };
}

describe('createNativePipeline', () => {
  it('starts tracking, forwards poses with their capture time and reports to the app', async () => {
    const app = fakeApp();
    let now = 100;
    const link: NativeLink = createNativeLink(app.bridge, () => now);
    const timers = manualTimers();
    const p = createNativePipeline(link, {
      now: () => now,
      timeOrigin: 1_000_000,
      fps: () => 58.6,
      ...timers,
    });
    const frames: number[] = [];
    p.subscribe((f) => frames.push(f.timestampMs));
    const started = p.start();
    expect(app.sent).toEqual([
      { t: 'hello', v: 1 },
      { t: 'start', task: 'body' },
    ]);
    app.answer({ t: 'status', state: 'running', delegate: 'gpu' });
    app.answer(pose({ seq: 1, cap: 1_000_050 })); // arrives at perf 100: 50 ms delay
    await started;
    now = 130;
    app.answer(pose({ seq: 2, cap: 1_000_090 })); // 40 ms
    app.answer(pose({ seq: 2, cap: 1_000_095 })); // repeated: ignored
    expect(frames).toEqual([50, 90]);
    const s = p.getNativeStats();
    expect(s).toMatchObject({ hz: 2, inferenceMs: 21, delegate: 'gpu', sourceWidth: 480 });
    expect(s?.delayP50Ms).toBe(50);
    timers.fire(); // overlay report
    expect(app.sent.at(-1)).toMatchObject({ t: 'report', fps: 59, hz: 2, delayP50: 50 });
    p.stop();
    expect(app.sent.at(-1)).toEqual({ t: 'stop' });
    app.answer(pose({ seq: 3, cap: 1_000_120 }));
    expect(frames).toHaveLength(2);
  });

  it('rejects with the app error code', async () => {
    const app = fakeApp();
    const p = createNativePipeline(
      createNativeLink(app.bridge, () => 0),
      {
        ...manualTimers(),
        reportEveryMs: 0,
      },
    );
    const started = p.start();
    app.answer({ t: 'status', state: 'error', code: 'permission_denied', message: 'No access' });
    await expect(started).rejects.toBeInstanceOf(WebcamTrackingError);
    await expect(started).rejects.toMatchObject({ code: 'permission_denied' });
  });

  it('gives up when the app never answers', async () => {
    const app = fakeApp();
    const timers = manualTimers();
    const p = createNativePipeline(
      createNativeLink(app.bridge, () => 0),
      timers,
    );
    const started = p.start();
    timers.fire();
    await expect(started).rejects.toMatchObject({ code: 'tracking_failed' });
  });

  it('accepts a restarted sequence', async () => {
    const app = fakeApp();
    let now = 100;
    const p = createNativePipeline(
      createNativeLink(app.bridge, () => now),
      {
        now: () => now,
        timeOrigin: 1_000_000,
        ...manualTimers(),
        reportEveryMs: 0,
      },
    );
    const seqs: number[] = [];
    p.subscribe((f) => seqs.push(f.frameId));
    const started = p.start();
    app.answer(pose({ seq: 5000 }));
    await started;
    now = 140;
    app.answer(pose({ seq: 0, cap: 1_000_100 }));
    expect(seqs).toEqual([5000, 0]);
  });
});

describe('what the app says about itself', () => {
  const app = {
    t: 'app',
    v: 2,
    id: 'com.astratechno.motionplay.commercial.debug',
    name: 'MotionPlay',
    build: 1_798_800_000,
    commercial: true,
    can: ['say', 'store'],
  };

  it('is kept for the page, and is null with an older app', () => {
    const native = fakeApp();
    const link = createNativeLink(native.bridge, () => 0);
    expect(link.appInfo?.()).toBeNull();
    native.answer(app);
    expect(link.appInfo?.()).toEqual(app);
  });

  it('says where the page was when Android stopped it, only for places in the app', () => {
    const restarted = { path: '/play/skybound', crashed: true, times: 2 };
    expect(parseNativeMessage({ ...app, restarted })).toMatchObject({ restarted });
    for (const path of ['//evil.example/x', 'https://evil.example', 5]) {
      expect(parseNativeMessage({ ...app, restarted: { ...restarted, path } })).toEqual(app);
    }
    expect(parseNativeMessage({ ...app, v: 'x' })).toBeNull();
  });
});

// Keeps the message union exported for the app's tests.
export type { NativeMessage };

describe('account messages of the app', () => {
  const INSTALL = '33333333-3333-4333-8333-333333333333';
  const ready = {
    t: 'account',
    state: 'ready',
    on: true,
    google: true,
    signedIn: false,
    install: INSTALL,
    device: { kind: 'android-tv', name: 'Sony BRAVIA', os: 'Android 12' },
    version: '1.4',
  };
  it('reads what the app says about itself', () => {
    expect(parseNativeMessage(ready)).toEqual(ready);
    expect(parseNativeMessage({ ...ready, version: 'test', device: { kind: 'fridge' } })).toEqual({
      ...ready,
      version: '',
      device: { kind: 'other', name: '', os: '' },
    });
  });
  it('without accounts nothing else counts; with them the installation has to have a number', () => {
    expect(parseNativeMessage({ t: 'account', state: 'ready', on: false, signedIn: true })).toEqual(
      {
        ...ready,
        on: false,
        google: false,
        install: '',
        device: { kind: 'other', name: '', os: '' },
        version: '',
      },
    );
    expect(parseNativeMessage({ ...ready, install: 'x' })).toBeNull();
  });
  it('reads answers and problems, and nothing in between', () => {
    const answer = { t: 'account', id: 4, status: 200, body: { ok: true } };
    expect(parseNativeMessage(JSON.stringify(answer))).toEqual(answer);
    expect(parseNativeMessage({ t: 'account', id: 4, problem: 'offline' })).toEqual({
      t: 'account',
      id: 4,
      problem: 'offline',
    });
    for (const bad of [
      { t: 'account' },
      { t: 'account', id: 'x', status: 200, body: {} },
      { t: 'account', id: 4, status: 99, body: {} },
      { t: 'account', id: 4, status: 200, body: [] },
      { t: 'account', id: 4, problem: 'strange' },
      { t: 'account', state: 'strange', id: 4, problem: 'offline' },
    ])
      expect(parseNativeMessage(bad)).toBeNull();
  });
  it('reads that somebody is signed out', () => {
    const out = { t: 'account', state: 'signedOut' };
    expect(parseNativeMessage({ ...out, why: 'device' })).toEqual({ ...out, why: 'device' });
    expect(parseNativeMessage({ ...out, why: '<b>' })).toEqual({ ...out, why: '' });
  });
});
