// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FrameProvider, FrameProviderStatus, VideoFrameSample } from '@mp/motion-core';
import {
  AUTOPLAY_BLOCKED_MESSAGE,
  RemoteVideoFrameProvider,
  STALL_MS,
  VideoElementFrameLoop,
} from '../../packages/game-kit/src/input/frameProvider';
import { createFrameProvider } from '../../packages/game-kit/src/input/createFrameProvider';
import {
  WebcamFrameProvider,
  listWebcams,
} from '../../packages/game-kit/src/input/webcamFrameProvider';

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

class FakeTrack extends EventTarget {
  readyState: 'live' | 'ended' = 'live';
  stopCalls = 0;
  listenerCount = 0;
  constructor(private readonly deviceId = 'cam-1') {
    super();
  }
  getSettings(): { deviceId: string } {
    return { deviceId: this.deviceId };
  }
  stop(): void {
    this.stopCalls++;
    this.readyState = 'ended';
  }
  override addEventListener(...args: Parameters<EventTarget['addEventListener']>): void {
    this.listenerCount++;
    super.addEventListener(...args);
  }
  override removeEventListener(...args: Parameters<EventTarget['removeEventListener']>): void {
    this.listenerCount--;
    super.removeEventListener(...args);
  }
  end(): void {
    this.readyState = 'ended';
    this.dispatchEvent(new Event('ended'));
  }
}

class FakeStream {
  constructor(readonly track = new FakeTrack()) {}
  getVideoTracks(): FakeTrack[] {
    return [this.track];
  }
  getTracks(): FakeTrack[] {
    return [this.track];
  }
}

type RvfcCb = (now: number, meta: { expectedDisplayTime?: number }) => void;

class FakeVideo {
  muted = false;
  playsInline = false;
  autoplay = false;
  srcObject: unknown = null;
  videoWidth = 1280;
  videoHeight = 720;
  currentTime = 0;
  readyState = 4;
  removed = false;
  playImpl: () => Promise<void> = () => Promise.resolve();
  private cb: RvfcCb | null = null;
  private nextHandle = 1;
  rvfc: boolean;
  constructor(rvfc: boolean) {
    this.rvfc = rvfc;
    if (rvfc) {
      (this as unknown as Record<string, unknown>)['requestVideoFrameCallback'] = (
        cb: RvfcCb,
      ): number => {
        this.cb = cb;
        return this.nextHandle++;
      };
      (this as unknown as Record<string, unknown>)['cancelVideoFrameCallback'] = (): void => {
        this.cb = null;
      };
    }
  }
  play(): Promise<void> {
    return this.playImpl();
  }
  pause(): void {}
  remove(): void {
    this.removed = true;
  }
  /** Fire one rVFC callback if pending. */
  frame(now: number, expectedDisplayTime?: number): boolean {
    const cb = this.cb;
    if (!cb) return false;
    this.cb = null;
    cb(now, expectedDisplayTime === undefined ? {} : { expectedDisplayTime });
    return true;
  }
  get pending(): boolean {
    return this.cb !== null;
  }
}

let rafQueue: Map<number, () => void>;
let rafId: number;
function tickRaf(): void {
  const q = [...rafQueue.values()];
  rafQueue.clear();
  for (const cb of q) cb();
}

let clock = 0;
const now = (): number => clock;

interface Harness {
  provider: FrameProvider & { resumePlayback(): Promise<void> };
  stream: FakeStream;
  video: () => FakeVideo;
  /** Starts the provider and lets async setup settle. */
  begin(): Promise<{ started: Promise<void> }>;
  /** Delivers one decoded frame through whichever path is active. */
  deliver(): void;
  trackReleased(): boolean;
  expectedKind: string;
  expectedSourceId: string;
}

function makeRemote(rvfc: boolean): Harness {
  const stream = new FakeStream();
  let created: FakeVideo | null = null;
  const provider = new RemoteVideoFrameProvider(stream as unknown as MediaStream, {
    createVideo: () => (created = new FakeVideo(rvfc)) as unknown as HTMLVideoElement,
    now,
  });
  return finish(provider, stream, () => created as FakeVideo, 'webrtc', /^webrtc:phone/, false);
}

function makeWebcam(rvfc: boolean): Harness {
  const stream = new FakeStream();
  let created: FakeVideo | null = null;
  const provider = new WebcamFrameProvider({
    createVideo: () => (created = new FakeVideo(rvfc)) as unknown as HTMLVideoElement,
    now,
    env: {
      isSecureContext: true,
      mediaDevices: {
        getUserMedia: () => Promise.resolve(stream as unknown as MediaStream),
        enumerateDevices: () => Promise.resolve([]),
      },
    },
  });
  return finish(provider, stream, () => created as FakeVideo, 'webcam', /^webcam:cam-1$/, true);
}

function finish(
  provider: Harness['provider'],
  stream: FakeStream,
  video: () => FakeVideo,
  kind: string,
  idPattern: RegExp,
  ownsTracks: boolean,
): Harness {
  return {
    provider,
    stream,
    video,
    async begin() {
      const p = provider.start();
      p.catch(() => undefined);
      await vi.advanceTimersByTimeAsync(0);
      return { started: p };
    },
    deliver() {
      const v = video();
      if (v.rvfc) {
        v.frame(clock, clock);
      } else {
        v.currentTime += 0.033;
        tickRaf();
      }
    },
    trackReleased: () => (ownsTracks ? stream.track.stopCalls > 0 : true),
    expectedKind: kind,
    expectedSourceId: idPattern.source,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  clock = 1000;
  rafQueue = new Map();
  rafId = 1;
  vi.stubGlobal('requestAnimationFrame', (cb: () => void): number => {
    const id = rafId++;
    rafQueue.set(id, cb);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number): void => {
    rafQueue.delete(id);
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function collect(provider: FrameProvider): {
  frames: VideoFrameSample[];
  statuses: FrameProviderStatus[];
} {
  const frames: VideoFrameSample[] = [];
  const statuses: FrameProviderStatus[] = [];
  provider.subscribe((f) => frames.push(f));
  provider.subscribeStatus((s) => statuses.push(s));
  return { frames, statuses };
}

// ---------------------------------------------------------------------------
// Behaviour shared by both providers
// ---------------------------------------------------------------------------

const factories: Array<[string, (rvfc: boolean) => Harness]> = [
  ['RemoteVideoFrameProvider', makeRemote],
  ['WebcamFrameProvider', makeWebcam],
];

describe.each(factories)('%s (shared FrameProvider behaviour)', (_name, make) => {
  it('exposes kind and a deterministic sourceId once started', async () => {
    const h = make(true);
    expect(h.provider.sourceId === '' || /^webrtc:phone/.test(h.provider.sourceId)).toBe(true);
    await h.begin();
    expect(h.provider.kind).toBe(h.expectedKind);
    expect(h.provider.sourceId).toMatch(new RegExp(h.expectedSourceId));
    const again = make(true);
    await again.begin();
    expect(again.provider.sourceId).toBe(h.provider.sourceId);
  });

  it.each([
    ['rVFC', true],
    ['rAF fallback', false],
  ])('emits strictly increasing frameId and monotonic timestamps (%s)', async (_n, rvfc) => {
    const h = make(rvfc);
    const { frames } = collect(h.provider);
    const { started } = await h.begin();
    for (let i = 0; i < 5; i++) {
      clock += 33;
      h.deliver();
    }
    // a clock that jumps backwards must not produce a non-monotonic timestamp
    clock -= 500;
    h.deliver();
    await started;
    expect(frames).toHaveLength(6);
    for (let i = 1; i < frames.length; i++) {
      expect(frames[i]!.frameId).toBeGreaterThan(frames[i - 1]!.frameId);
      expect(frames[i]!.timestampMs).toBeGreaterThanOrEqual(frames[i - 1]!.timestampMs);
    }
    expect(frames[0]!.sourceWidth).toBe(1280);
    expect(frames[0]!.sourceHeight).toBe(720);
    expect(frames[0]!.image).toBe(h.video() as unknown);
    expect(h.provider.getStatus().state).toBe('live');
  });

  it('rAF fallback only emits when currentTime advances', async () => {
    const h = make(false);
    const { frames } = collect(h.provider);
    await h.begin();
    h.video().currentTime = 1;
    tickRaf();
    expect(frames).toHaveLength(1);
    tickRaf(); // same currentTime: no new frame
    tickRaf();
    expect(frames).toHaveLength(1);
    h.video().currentTime = 1.033;
    tickRaf();
    expect(frames).toHaveLength(2);
  });

  it('goes stalled after more than 1s without frames, then back to live', async () => {
    const h = make(true);
    await h.begin();
    h.deliver();
    expect(h.provider.getStatus().state).toBe('live');
    clock += STALL_MS - 100;
    await vi.advanceTimersByTimeAsync(250);
    expect(h.provider.getStatus().state).toBe('live');
    clock += 300;
    await vi.advanceTimersByTimeAsync(250);
    expect(h.provider.getStatus().state).toBe('stalled');
    h.deliver();
    expect(h.provider.getStatus().state).toBe('live');
  });

  it("reports 'ended' when the track ends", async () => {
    const h = make(true);
    await h.begin();
    h.deliver();
    h.stream.track.end();
    expect(h.provider.getStatus().state).toBe('ended');
    // A picture that was still on its way does not bring the camera back.
    h.deliver();
    expect(h.provider.getStatus().state).toBe('ended');
  });

  it('a picture that was still on its way does not bring an ended camera back', async () => {
    let bring: (frame: object) => void = () => undefined;
    vi.stubGlobal(
      'MediaStreamTrackProcessor',
      class {
        readable = new ReadableStream({ start: (c) => void (bring = (f) => c.enqueue(f)) });
      },
    );
    const h = make(true);
    // The loop reads a track of its own, as in the browser.
    Object.assign(h.stream.track, { clone: () => new FakeTrack() });
    await h.begin();
    const frame = () => ({ displayWidth: 1280, displayHeight: 720, close: vi.fn() });
    bring(frame());
    await vi.advanceTimersByTimeAsync(10);
    expect(h.provider.getStatus().state).toBe('live');
    h.stream.track.end();
    const late = frame();
    bring(late);
    await vi.advanceTimersByTimeAsync(10);
    expect(h.provider.getStatus().state).toBe('ended');
    expect(late.close).toHaveBeenCalledTimes(1);
  });

  it('autoplay rejection -> error, resumePlayback() recovers', async () => {
    const h = make(true);
    const spy = vi
      .spyOn(FakeVideo.prototype, 'play')
      .mockRejectedValueOnce(Object.assign(new Error('blocked'), { name: 'NotAllowedError' }));
    await h.begin();
    expect(h.provider.getStatus()).toEqual({
      state: 'error',
      error: { code: 'unknown', message: AUTOPLAY_BLOCKED_MESSAGE },
    });
    await h.provider.resumePlayback();
    expect(h.provider.getStatus().state).toBe('starting');
    h.deliver();
    expect(h.provider.getStatus().state).toBe('live');
    spy.mockRestore();
  });

  it('stop() releases listeners and elements; no frames after stop; idempotent', async () => {
    const h = make(true);
    const { frames, statuses } = collect(h.provider);
    await h.begin();
    h.deliver();
    expect(frames).toHaveLength(1);
    const video = h.video();
    h.provider.stop();
    expect(h.provider.getStatus().state).toBe('idle');
    expect(h.stream.track.listenerCount).toBe(0);
    expect(video.srcObject).toBeNull();
    expect(video.removed).toBe(true);
    expect(video.pending).toBe(false);
    expect(h.trackReleased()).toBe(true);
    expect(h.provider.getPreviewElement()).toBeNull();
    video.frame(clock, clock);
    clock += 5000;
    await vi.advanceTimersByTimeAsync(2000);
    expect(frames).toHaveLength(1);
    expect(statuses.at(-1)?.state).toBe('idle');
    const count = statuses.length;
    h.provider.stop(); // idempotent
    expect(statuses).toHaveLength(count);
  });

  it('can start again after stop and keeps frameId strictly increasing', async () => {
    const h = make(true);
    const { frames } = collect(h.provider);
    await h.begin();
    h.deliver();
    h.provider.stop();
    await h.begin();
    expect(h.provider.getStatus().state).toBe('starting');
    h.deliver();
    expect(h.provider.getStatus().state).toBe('live');
    expect(frames).toHaveLength(2);
    expect(frames[1]!.frameId).toBeGreaterThan(frames[0]!.frameId);
    expect(frames[1]!.timestampMs).toBeGreaterThanOrEqual(frames[0]!.timestampMs);
  });

  it('reflects a mid-stream dimension change', async () => {
    const h = make(true);
    const { frames } = collect(h.provider);
    await h.begin();
    h.deliver();
    h.video().videoWidth = 640;
    h.video().videoHeight = 480;
    clock += 33;
    h.deliver();
    expect(frames.map((f) => [f.sourceWidth, f.sourceHeight])).toEqual([
      [1280, 720],
      [640, 480],
    ]);
  });

  it('ignores frames with zero dimensions', async () => {
    const h = make(true);
    const { frames } = collect(h.provider);
    await h.begin();
    h.video().videoWidth = 0;
    h.deliver();
    expect(frames).toHaveLength(0);
    expect(h.provider.getStatus().state).toBe('starting');
  });

  it('unsubscribe stops callbacks', async () => {
    const h = make(true);
    const frames: VideoFrameSample[] = [];
    const off = h.provider.subscribe((f) => frames.push(f));
    await h.begin();
    h.deliver();
    off();
    off();
    h.deliver();
    expect(frames).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// Remote-specific: one provider across phone reconnects
// ---------------------------------------------------------------------------

describe('RemoteVideoFrameProvider (phone reconnect)', () => {
  function remote(deviceId = 'cam-1') {
    const stream = new FakeStream(new FakeTrack(deviceId));
    const video = new FakeVideo(true);
    const provider = new RemoteVideoFrameProvider(stream as unknown as MediaStream, {
      createVideo: () => video as unknown as HTMLVideoElement,
      now,
    });
    return { provider, stream, video };
  }

  it('uses the stable sourceId webrtc:phone whatever the remote track id is', async () => {
    const a = remote('random-id-1');
    const b = remote('random-id-2');
    void a.provider.start();
    void b.provider.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(a.provider.sourceId).toBe('webrtc:phone');
    expect(b.provider.sourceId).toBe('webrtc:phone');
  });

  it('restarts a paused element (e.g. detached from the page) once frames have stopped', async () => {
    const { provider, video } = remote();
    let plays = 0;
    video.playImpl = () => {
      plays++;
      return Promise.resolve();
    };
    void provider.start();
    await vi.advanceTimersByTimeAsync(0);
    video.frame(clock, clock);
    expect(provider.getStatus().state).toBe('live');
    const before = plays;
    (video as unknown as { paused: boolean }).paused = true;
    clock += STALL_MS + 500;
    await vi.advanceTimersByTimeAsync(STALL_MS + 500);
    expect(plays).toBeGreaterThan(before);
  });

  it('setStream(null) stalls; a new stream brings frames back to the same subscribers', async () => {
    const { provider, stream, video } = remote();
    void provider.start();
    await vi.advanceTimersByTimeAsync(0);
    const { frames, statuses } = collect(provider);
    video.frame(clock, clock);
    expect(provider.getStatus().state).toBe('live');
    expect(frames).toHaveLength(1);

    // phone dropped
    provider.setStream(null);
    expect(provider.getStatus().state).toBe('stalled');
    expect(video.srcObject).toBeNull();
    expect(stream.track.listenerCount).toBe(0);
    // being away for a long time is not an error
    clock += 60_000;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(provider.getStatus().state).toBe('stalled');

    // phone back with a new stream: same provider, same element, same listeners
    const stream2 = new FakeStream(new FakeTrack('other-id'));
    provider.setStream(stream2 as unknown as MediaStream);
    expect(video.srcObject).toBe(stream2);
    expect(provider.getStatus().state).toBe('starting');
    expect(provider.getPreviewElement()).toBe(video);
    clock += 50;
    video.frame(clock, clock);
    expect(provider.getStatus().state).toBe('live');
    expect(frames).toHaveLength(2);
    expect(frames[1]!.frameId).toBeGreaterThan(frames[0]!.frameId);
    expect(frames[1]!.timestampMs).toBeGreaterThan(frames[0]!.timestampMs);
    expect(frames[1]!.sourceId).toBe('webrtc:phone');
    expect(statuses.map((x) => x.state)).toEqual(['live', 'stalled', 'starting', 'live']);

    // the old track no longer affects the status; the new one does
    stream.track.end();
    expect(provider.getStatus().state).toBe('live');
    stream2.track.end();
    expect(provider.getStatus().state).toBe('ended');
  });

  it('a swapped-in stream that never delivers video reports connection_failed, then recovers', async () => {
    const { provider, video } = remote();
    void provider.start();
    await vi.advanceTimersByTimeAsync(0);
    video.frame(clock, clock);
    provider.setStream(null);
    provider.setStream(new FakeStream() as unknown as MediaStream);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(provider.getStatus()).toMatchObject({
      state: 'error',
      error: { code: 'connection_failed' },
    });
    provider.setStream(new FakeStream() as unknown as MediaStream);
    expect(provider.getStatus().state).toBe('starting');
    video.frame(clock, clock);
    expect(provider.getStatus().state).toBe('live');
  });

  it('stop() after a swap releases the current track listener', async () => {
    const { provider, video } = remote();
    void provider.start().catch(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    const stream2 = new FakeStream();
    provider.setStream(stream2 as unknown as MediaStream);
    expect(stream2.track.listenerCount).toBe(1);
    provider.stop();
    expect(stream2.track.listenerCount).toBe(0);
    expect(video.removed).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Webcam-specific
// ---------------------------------------------------------------------------

describe('WebcamFrameProvider', () => {
  function webcam(
    gum: (c: MediaStreamConstraints) => Promise<MediaStream>,
    extra: { deviceId?: string; secure?: boolean } = {},
  ): { provider: WebcamFrameProvider; calls: MediaStreamConstraints[] } {
    const calls: MediaStreamConstraints[] = [];
    const provider = new WebcamFrameProvider({
      createVideo: () => new FakeVideo(true) as unknown as HTMLVideoElement,
      now,
      ...(extra.deviceId ? { deviceId: extra.deviceId } : {}),
      env: {
        isSecureContext: extra.secure ?? true,
        mediaDevices: {
          getUserMedia: (c) => {
            calls.push(c ?? {});
            return gum(c ?? {});
          },
          enumerateDevices: () => Promise.resolve([]),
        },
      },
    });
    return { provider, calls };
  }
  const named = (name: string): Error => Object.assign(new Error(name), { name });

  it('requests video only, ideal 1280x720@60, user-facing by default', async () => {
    const { provider, calls } = webcam(() =>
      Promise.resolve(new FakeStream() as unknown as MediaStream),
    );
    void provider.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls[0]).toEqual({
      audio: false,
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 60 },
        facingMode: { ideal: 'user' },
      },
    });
    provider.stop();
  });

  it('uses an exact deviceId when given and falls back when it is gone', async () => {
    let n = 0;
    const { provider, calls } = webcam(
      () =>
        n++ === 0
          ? Promise.reject(named('OverconstrainedError'))
          : Promise.resolve(new FakeStream(new FakeTrack('other')) as unknown as MediaStream),
      { deviceId: 'abc' },
    );
    void provider.start();
    await vi.advanceTimersByTimeAsync(0);
    expect((calls[0]!.video as MediaTrackConstraints).deviceId).toEqual({ exact: 'abc' });
    expect(calls[1]).toEqual({ audio: false, video: true });
    expect(provider.sourceId).toBe('webcam:other');
    provider.stop();
  });

  it.each([
    ['NotAllowedError', 'permission_denied'],
    ['NotFoundError', 'no_camera'],
    ['NotReadableError', 'unknown'],
  ])('maps %s to %s and can be retried', async (name, code) => {
    let fail = true;
    const stream = new FakeStream();
    const { provider } = webcam(() =>
      fail ? Promise.reject(named(name)) : Promise.resolve(stream as unknown as MediaStream),
    );
    const { statuses } = collect(provider);
    await expect(provider.start()).rejects.toThrow();
    expect(provider.getStatus().state).toBe('error');
    expect(provider.getStatus().error?.code).toBe(code);
    expect(statuses.map((s) => s.state)).toEqual(['starting', 'error']);
    fail = false;
    void provider.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(provider.getStatus().state).toBe('starting');
    expect(provider.sourceId).toBe('webcam:cam-1');
    provider.stop();
    expect(stream.track.stopCalls).toBeGreaterThan(0);
  });

  it('reports insecure_context without calling getUserMedia', async () => {
    const { provider, calls } = webcam(() => Promise.reject(new Error('x')), { secure: false });
    await expect(provider.start()).rejects.toThrow();
    expect(provider.getStatus().error?.code).toBe('insecure_context');
    expect(calls).toHaveLength(0);
  });

  it('reports no_camera when mediaDevices is missing', async () => {
    const provider = new WebcamFrameProvider({
      env: { isSecureContext: true, mediaDevices: undefined },
    });
    await expect(provider.start()).rejects.toThrow();
    expect(provider.getStatus().error?.code).toBe('no_camera');
  });

  it('stop() while getUserMedia is pending releases the late stream', async () => {
    let resolve!: (s: MediaStream) => void;
    const { provider } = webcam(() => new Promise<MediaStream>((r) => (resolve = r)));
    const started = provider.start();
    started.catch(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    provider.stop();
    const stream = new FakeStream();
    resolve(stream as unknown as MediaStream);
    await vi.advanceTimersByTimeAsync(0);
    expect(stream.track.stopCalls).toBe(1);
    expect(provider.getStatus().state).toBe('idle');
    await expect(started).rejects.toThrow('stopped');
  });

  it('start() is shared while starting and restart acquires a new stream', async () => {
    const streams: FakeStream[] = [];
    const { provider, calls } = webcam(() => {
      const s = new FakeStream();
      streams.push(s);
      return Promise.resolve(s as unknown as MediaStream);
    });
    const a = provider.start();
    const b = provider.start();
    expect(a).toBe(b);
    a.catch(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toHaveLength(1);
    provider.stop();
    expect(streams[0]!.track.stopCalls).toBe(1);
    void provider.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toHaveLength(2);
    provider.stop();
    expect(streams[1]!.track.stopCalls).toBe(1);
  });

  it('times out with a webcam-specific message when no frame arrives', async () => {
    const { provider } = webcam(() => Promise.resolve(new FakeStream() as unknown as MediaStream));
    const started = provider.start();
    started.catch(() => undefined);
    await vi.advanceTimersByTimeAsync(10_500);
    expect(provider.getStatus().error).toEqual({
      code: 'connection_failed',
      message: 'No video arrived from the webcam.',
    });
    provider.stop();
  });
});

describe('listWebcams', () => {
  it('returns only video inputs with ids', async () => {
    const list = await listWebcams({
      mediaDevices: {
        getUserMedia: () => Promise.reject(new Error('unused')),
        enumerateDevices: () =>
          Promise.resolve([
            { kind: 'videoinput', deviceId: 'a', label: 'Cam A' },
            { kind: 'audioinput', deviceId: 'm', label: 'Mic' },
            { kind: 'videoinput', deviceId: '', label: '' },
          ] as MediaDeviceInfo[]),
      },
    });
    expect(list).toEqual([{ deviceId: 'a', label: 'Cam A' }]);
  });
  it('returns [] when enumeration fails or is unavailable', async () => {
    expect(await listWebcams({ mediaDevices: undefined })).toEqual([]);
    expect(
      await listWebcams({
        mediaDevices: {
          getUserMedia: () => Promise.reject(new Error('unused')),
          enumerateDevices: () => Promise.reject(new Error('nope')),
        },
      }),
    ).toEqual([]);
  });
});

describe('createFrameProvider', () => {
  it('returns a new webcam provider for webcam', () => {
    const a = createFrameProvider('webcam');
    const b = createFrameProvider('webcam');
    expect(a.kind).toBe('webcam');
    expect(a).not.toBe(b);
  });
  it('throws for phone when there is no active connection', () => {
    expect(() => createFrameProvider('phone')).toThrow('No phone camera');
  });
  it('has no video provider for the mock source', () => {
    expect(() => createFrameProvider('mock')).toThrow('mock source');
  });
});

describe('VideoElementFrameLoop timestamps and watchdog', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    rafQueue = new Map();
    rafId = 0;
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => {
      rafQueue.set(++rafId, cb);
      return rafId;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => rafQueue.delete(id));
    clock = 1000;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('stamps frames with the arrival time and ignores a repeating/backwards/future expectedDisplayTime', () => {
    const video = new FakeVideo(true);
    const ticks: number[] = [];
    const loop = new VideoElementFrameLoop(
      video as unknown as HTMLVideoElement,
      (t) => ticks.push(t.timestampMs),
      {
        now,
      },
    );
    loop.start();
    clock = 1010;
    video.frame(1010, 5000); // future display time
    clock = 1043;
    video.frame(1043, 5000); // repeat
    clock = 1076;
    video.frame(1076, 10); // backwards
    clock = 1076;
    video.frame(1076, 1076); // same arrival time again
    expect(ticks[0]).toBe(1010);
    expect(ticks[1]).toBe(1043);
    expect(ticks[2]).toBe(1076);
    expect(ticks).toHaveLength(4);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]!).toBeGreaterThan(ticks[i - 1]!);
    loop.stop();
  });

  it('falls back to rAF polling when rvfc goes quiet while the video plays', () => {
    const video = new FakeVideo(true) as FakeVideo & { paused: boolean };
    video.paused = false;
    const ticks: number[] = [];
    const loop = new VideoElementFrameLoop(
      video as unknown as HTMLVideoElement,
      (t) => ticks.push(t.timestampMs),
      {
        now,
        rvfcWatchdogMs: 1500,
      },
    );
    loop.start();
    for (let i = 0; i < 6; i++) {
      clock += 500;
      video.currentTime += 0.5; // the video clock moves, rvfc never fires
      vi.advanceTimersByTime(500);
    }
    expect(loop.fellBackToPolling).toBe(true);
    video.currentTime += 0.04;
    clock += 40;
    tickRaf();
    expect(ticks.length).toBeGreaterThan(0);
    loop.stop();
  });

  it('sees that no picture comes although the clock of the live video runs on', () => {
    const video = new FakeVideo(true) as FakeVideo & { paused: boolean; count: number };
    video.paused = false;
    video.count = 5;
    Object.assign(video, { getVideoPlaybackQuality: () => ({ totalVideoFrames: video.count }) });
    const ticks: number[] = [];
    const loop = new VideoElementFrameLoop(
      video as unknown as HTMLVideoElement,
      (t) => ticks.push(t.timestampMs),
      { now, rvfcWatchdogMs: 1500 },
    );
    loop.start();
    const wait = (pictures: number) => {
      for (let i = 0; i < 6; i++) {
        clock += 500;
        video.currentTime += 0.5;
        video.count += pictures;
        vi.advanceTimersByTime(500);
        tickRaf();
      }
    };
    wait(0);
    expect([loop.fellBackToPolling, ticks.length]).toEqual([false, 0]);
    wait(3);
    expect(loop.fellBackToPolling).toBe(true);
    const seen = ticks.length;
    expect(seen).toBeGreaterThan(0);
    wait(0); // the phone's camera stops again
    expect(ticks.length - seen).toBeLessThanOrEqual(1);
    loop.stop();
  });

  it('does not fall back when the video is paused or its clock is not moving', () => {
    const video = new FakeVideo(true) as FakeVideo & { paused: boolean };
    video.paused = true;
    const loop = new VideoElementFrameLoop(video as unknown as HTMLVideoElement, () => undefined, {
      now,
      rvfcWatchdogMs: 1500,
    });
    loop.start();
    for (let i = 0; i < 6; i++) {
      clock += 500;
      video.currentTime += 0.5;
      vi.advanceTimersByTime(500);
    }
    expect(loop.fellBackToPolling).toBe(false);
    loop.stop();
  });
});
