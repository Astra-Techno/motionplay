import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  BodyDetection,
  DetectionFrame,
  DetectionPipeline,
  FrameProvider,
  FrameProviderStatus,
} from '@mp/motion-core';
import {
  TRACK_BODY_POINTS,
  TRACK_HAND_POINTS,
  encodeTrack,
  parseTrackMessage,
  type TrackMessage,
  PROTOCOL_VERSION,
} from '../../packages/shared/src/index';
import {
  PhoneNotReadyError,
  bodyDetectionsFromTrack,
  LOCAL_KEEP_MS,
  LOCAL_WAIT_MS,
  createPhonePipeline,
  handDetectionsFromTrack,
  type PhonePipelineLink,
} from '../../packages/game-kit/src/input/phonePipeline';
import {
  PHONE_TRACKING_OFF,
  type PhoneTrackingInfo,
} from '../../packages/game-kit/src/transport/session';

class FakeProvider {
  readonly kind = 'webrtc' as const;
  readonly sourceId = 'webrtc:phone';
  status: FrameProviderStatus = { state: 'starting' };
  private listeners = new Set<(s: FrameProviderStatus) => void>();
  getStatus(): FrameProviderStatus {
    return this.status;
  }
  subscribeStatus(l: (s: FrameProviderStatus) => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  setStatus(s: FrameProviderStatus): void {
    this.status = s;
    for (const l of [...this.listeners]) l(s);
  }
  getPreviewElement(): null {
    return null;
  }
}

class FakeLink implements PhonePipelineLink {
  tracking: PhoneTrackingInfo = PHONE_TRACKING_OFF;
  provider: FakeProvider | null = null;
  requested: (string | null)[] = [];
  private tl = new Set<(i: PhoneTrackingInfo) => void>();
  private fl = new Set<(m: TrackMessage, a: number, via?: 'direct' | 'server') => void>();
  private pl = new Set<(p: FrameProvider | null) => void>();
  getTracking = (): PhoneTrackingInfo => this.tracking;
  subscribeTracking(l: (i: PhoneTrackingInfo) => void): () => void {
    this.tl.add(l);
    return () => this.tl.delete(l);
  }
  subscribeTrackFrames(
    l: (m: TrackMessage, a: number, via?: 'direct' | 'server') => void,
  ): () => void {
    this.fl.add(l);
    return () => this.fl.delete(l);
  }
  requestTracking(task: 'body' | 'hand' | null): void {
    this.requested.push(task);
  }
  getProvider = (): FrameProvider | null => this.provider as unknown as FrameProvider | null;
  subscribeProvider(l: (p: FrameProvider | null) => void): () => void {
    this.pl.add(l);
    return () => this.pl.delete(l);
  }
  setTracking(state: PhoneTrackingInfo['state'], task: 'body' | 'hand' = 'body'): void {
    this.tracking = { task, state, reason: null, hz: 0 };
    for (const l of [...this.tl]) l(this.tracking);
  }
  setProvider(p: FakeProvider | null): void {
    this.provider = p;
    for (const l of [...this.pl]) l(p as unknown as FrameProvider | null);
  }
  frame(m: TrackMessage, arrival: number, via?: 'direct' | 'server'): void {
    for (const l of [...this.fl]) l(m, arrival, via);
  }
}

class FakeLocal implements DetectionPipeline<BodyDetection> {
  started = false;
  stopped = false;
  private listeners = new Set<(f: DetectionFrame<BodyDetection>) => void>();
  async start(): Promise<void> {
    this.started = true;
  }
  stop(): void {
    this.stopped = true;
  }
  subscribe(l: (f: DetectionFrame<BodyDetection>) => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  getStats() {
    return { scheduler: null, fallbackReason: null };
  }
  emit(frameId: number): void {
    for (const l of [...this.listeners]) {
      l({
        frameId,
        sourceId: 'webrtc:phone',
        timestampMs: frameId,
        inferenceMs: 30,
        detections: [],
      });
    }
  }
}

const pt = { x: 0.25, y: 0.75, z: -0.1, visibility: 0.8 };
function bodyMsg(seq: number, t: number): TrackMessage {
  return {
    v: PROTOCOL_VERSION,
    type: 'track',
    task: 'body',
    seq,
    t,
    w: 480,
    h: 640,
    ms: 22,
    ...encodeTrack({
      task: 'body',
      detections: [
        {
          landmarks: Array.from({ length: TRACK_BODY_POINTS }, () => pt),
          worldLandmarks: Array.from({ length: TRACK_BODY_POINTS }, () => pt),
        },
      ],
    }),
  } as TrackMessage;
}

function setup() {
  let now = 0;
  const link = new FakeLink();
  const locals: FakeLocal[] = [];
  const pipeline = createPhonePipeline<BodyDetection>(link, {
    task: 'body',
    decode: bodyDetectionsFromTrack,
    createLocal: () => {
      const l = new FakeLocal();
      locals.push(l);
      return l;
    },
    now: () => now,
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  });
  const frames: DetectionFrame<BodyDetection>[] = [];
  pipeline.subscribe((f) => frames.push(f));
  return {
    link,
    locals,
    pipeline,
    frames,
    advance: async (ms: number) => {
      now += ms;
      await vi.advanceTimersByTimeAsync(ms);
    },
    now: () => now,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('phone pipeline', () => {
  it('asks the phone for body tracking and uses its moves, mapped to this clock', async () => {
    const h = setup();
    const started = h.pipeline.start();
    expect(h.link.requested).toEqual(['body']);
    h.link.setTracking('running');
    await started;
    expect(h.pipeline.getMode()).toBe('phone');
    // The phone clock is 50 s behind; frames 33 ms apart arrive with uneven delay.
    h.link.frame(bodyMsg(0, 100), 50_140);
    h.link.frame(bodyMsg(1, 133), 50_210);
    h.link.frame(bodyMsg(2, 166), 50_215);
    expect(h.frames).toHaveLength(3);
    expect(h.frames[1]!.timestampMs - h.frames[0]!.timestampMs).toBeCloseTo(33, 5);
    expect(h.frames[2]!.timestampMs - h.frames[1]!.timestampMs).toBeCloseTo(33, 5);
    const d = h.frames[0]!.detections[0]!;
    expect(d.landmarks).toHaveLength(TRACK_BODY_POINTS);
    expect(d.landmarks[0]!.x).toBeCloseTo(0.25, 4);
    expect(d.landmarks[0]!.visibility).toBeCloseTo(0.8, 4);
    expect(d.worldLandmarks).toHaveLength(TRACK_BODY_POINTS);
    expect(d.sourceWidth).toBe(480);
    expect(d.sourceHeight).toBe(640);
    expect(d.timestampMs).toBe(h.frames[0]!.timestampMs);
    expect(h.frames[0]!.inferenceMs).toBe(22);
    // No model was loaded on this computer.
    expect(h.locals).toHaveLength(0);
  });

  it('skips a queued burst after a stall and responds on the first fresh frame', async () => {
    const h = setup();
    h.link.setTracking('running');
    await h.pipeline.start();
    h.link.frame(bodyMsg(0, 100), 1000);
    h.link.frame(bodyMsg(1, 133), 1300);
    h.link.frame(bodyMsg(2, 166), 1301);
    h.link.frame(bodyMsg(9, 397), 1302);
    expect(h.frames.map((f) => f.frameId)).toEqual([0, 9]);
    expect(h.pipeline.getPhoneStats()?.staleFrames).toBe(2);
  });

  it('adapts when the new route stays slower', async () => {
    const h = setup();
    h.link.setTracking('running');
    await h.pipeline.start();
    h.link.frame(bodyMsg(0, 100), 1000);
    for (let i = 1; i <= 7; i++) h.link.frame(bodyMsg(i, 100 + i * 50), 1200 + i * 50);
    expect(h.frames.map((f) => f.frameId)).toEqual([0, 6, 7]);
  });

  it('recovers on a live 10 Hz relay even if individual arrivals vary by 70 ms', async () => {
    const h = setup();
    h.link.setTracking('running');
    await h.pipeline.start();
    h.link.frame(bodyMsg(0, 100), 1000, 'direct');
    for (let i = 1; i <= 10; i++) {
      const jitter = i % 2 ? 70 : 0;
      h.link.frame(bodyMsg(i, 100 + i * 100), 1200 + i * 100 + jitter, 'server');
    }
    expect(h.frames.map((f) => f.frameId)).toEqual([0, 5, 6, 7, 8, 9, 10]);
    expect(h.pipeline.getPhoneStats()?.staleFrames).toBe(4);
  });

  it.each([
    [3500, 3500], // Prior live clock sample is still within the five-second window.
    [9500, 9504], // The first fresh arrival sets the new offset after expiry.
  ] as const)(
    'rejects old poses after silence until a live capture at %i ms',
    async (at, expectedTime) => {
      const h = setup();
      h.link.setTracking('running');
      await h.pipeline.start();
      h.link.frame(bodyMsg(0, 100), 1000, 'direct');
      h.link.frame(bodyMsg(1, 133), 1300);
      for (let i = 2; i <= 5; i++) h.link.frame(bodyMsg(i, 100 + 33 * i), at + i - 2);
      expect(h.frames.map((f) => f.frameId)).toEqual([0]);
      h.link.frame(bodyMsg(6, at - 900), at + 4, 'direct');
      expect(h.frames.map((f) => f.frameId)).toEqual([0, 6]);
      expect(h.frames[1]!.timestampMs).toBe(expectedTime);
      expect(h.pipeline.getPhoneStats()).toMatchObject({ frames: 2, staleFrames: 5 });
    },
  );

  it('does not treat a queue draining over several hundred ms as a stable new path', async () => {
    const h = setup();
    h.link.setTracking('running');
    await h.pipeline.start();
    h.link.frame(bodyMsg(0, 100), 1000);
    for (let i = 1; i <= 11; i++) h.link.frame(bodyMsg(i, 100 + 80 * i), 2000 + 30 * i);
    h.link.frame(bodyMsg(12, 1460), 2360);
    expect(h.frames.map((f) => f.frameId)).toEqual([0, 12]);
  });

  it('does not combine alternating direct and relayed samples into one delay estimate', async () => {
    const h = setup();
    h.link.setTracking('running');
    await h.pipeline.start();
    h.link.frame(bodyMsg(0, 100), 1000, 'direct');
    for (let i = 1; i <= 8; i++)
      h.link.frame(bodyMsg(i, 100 + i * 50), 1200 + i * 50, i % 2 ? 'direct' : 'server');
    h.link.frame(bodyMsg(9, 750), 1650, 'direct');
    expect(h.frames.map((f) => f.frameId)).toEqual([0, 9]);
    expect(h.pipeline.getPhoneStats()?.staleFrames).toBe(8);
  });

  it('starts the delay sample again after a gap and still adapts to a steady relay', async () => {
    const h = setup();
    h.link.setTracking('running');
    await h.pipeline.start();
    h.link.frame(bodyMsg(0, 100), 1000, 'direct');
    h.link.frame(bodyMsg(1, 133), 1233);
    for (let i = 0; i < 5; i++) h.link.frame(bodyMsg(i + 2, 2400 + i * 100), 3500 + i * 100);
    expect(h.frames.map((f) => f.frameId)).toEqual([0, 5, 6]);
    expect(h.frames[1]!.timestampMs).toBe(3800);
    expect(h.pipeline.getPhoneStats()?.staleFrames).toBe(4);
  });

  it('accepts a restarted phone at sequence zero without reusing stale poses or old route stats', async () => {
    const h = setup();
    h.link.setTracking('running');
    await h.pipeline.start();
    h.link.frame(bodyMsg(42, 500), 1000, 'direct');
    h.link.frame(bodyMsg(43, 550), 1300);
    h.link.setTracking('off');
    h.link.frame(bodyMsg(44, 600), 1320);
    h.link.setTracking('running');
    expect(h.pipeline.getPhoneStats()).toBeNull();
    h.link.frame(bodyMsg(0, 250), 1400);
    expect(h.frames.map((f) => f.frameId)).toEqual([42, 0]);
    expect(h.pipeline.getPhoneStats()).toMatchObject({ hz: 1, directShare: 0, staleFrames: 1 });
  });

  it('drops late or repeated results', async () => {
    const h = setup();
    h.link.setTracking('running');
    await h.pipeline.start();
    h.link.frame(bodyMsg(5, 100), 1000);
    h.link.frame(bodyMsg(5, 100), 1001);
    h.link.frame(bodyMsg(4, 66), 1002);
    h.link.frame(bodyMsg(6, 133), 1040);
    expect(h.frames.map((f) => f.frameId)).toEqual([5, 6]);
  });

  it('tracks the video on this computer while the phone cannot, and switches back', async () => {
    const h = setup();
    const provider = new FakeProvider();
    h.link.setProvider(provider);
    const started = h.pipeline.start();
    provider.setStatus({ state: 'live' });
    await started;
    expect(h.pipeline.getMode()).toBe('video');
    expect(h.locals).toHaveLength(1);
    expect(h.locals[0]!.started).toBe(true);
    h.locals[0]!.emit(1);
    expect(h.frames.map((f) => f.frameId)).toEqual([1]);

    h.link.setTracking('running');
    expect(h.pipeline.getMode()).toBe('phone');
    h.locals[0]!.emit(2); // stray video frames are ignored now
    h.link.frame(bodyMsg(10, 500), 2000);
    expect(h.frames.map((f) => f.frameId)).toEqual([1, 10]);

    h.link.setTracking('unavailable');
    expect(h.pipeline.getMode()).toBe('video');
    h.locals[0]!.emit(3);
    expect(h.frames.map((f) => f.frameId)).toEqual([1, 10, 3]);
    expect(h.locals).toHaveLength(1); // the same model is reused
  });

  it('lets its own model go once the phone tracks, and does not load it for a short drop', async () => {
    const h = setup();
    const provider = new FakeProvider();
    h.link.setProvider(provider);
    const started = h.pipeline.start();
    provider.setStatus({ state: 'live' });
    await started;
    h.link.setTracking('running');
    await h.advance(LOCAL_KEEP_MS - 100);
    expect(h.locals[0]!.stopped).toBe(false);
    await h.advance(200);
    expect(h.locals[0]!.stopped).toBe(true);

    // The phone drops and is back within a moment.
    h.link.setTracking('off');
    expect(h.pipeline.getMode()).toBe('video');
    await h.advance(LOCAL_WAIT_MS - 500);
    h.link.setTracking('running');
    await h.advance(LOCAL_WAIT_MS * 2);
    expect(h.locals).toHaveLength(1);

    // It stays away: now the video is tracked here.
    h.link.setTracking('off');
    await h.advance(LOCAL_WAIT_MS + 100);
    expect(h.locals).toHaveLength(2);
    h.link.setTracking('running');
    await h.advance(LOCAL_KEEP_MS + 100);
    // It says that it cannot track any more: no reason to wait.
    h.link.setTracking('unavailable');
    expect(h.locals).toHaveLength(3);
    h.pipeline.stop();
    expect(h.locals[2]!.stopped).toBe(true);
  });

  it('gives up after 10 s with nothing from the phone', async () => {
    const h = setup();
    const started = h.pipeline.start();
    const result = started.catch((e: unknown) => e);
    await h.advance(10_000);
    expect(await result).toBeInstanceOf(PhoneNotReadyError);
  });

  it('waits up to 30 s while the phone says its model is loading', async () => {
    const h = setup();
    h.link.setTracking('starting');
    const started = h.pipeline.start();
    let settled = false;
    started.then(
      () => (settled = true),
      () => (settled = true),
    );
    await h.advance(20_000);
    expect(settled).toBe(false);
    h.link.setTracking('running');
    await started;
    expect(h.pipeline.getMode()).toBe('phone');
  });

  it('reports phone numbers only in phone mode, and stops cleanly', async () => {
    const h = setup();
    h.link.setTracking('running');
    await h.pipeline.start();
    expect(h.pipeline.getPhoneStats()).toBeNull();
    for (let i = 0; i < 5; i++) h.link.frame(bodyMsg(i, i * 33), h.now() + i * 33);
    await h.advance(200);
    expect(h.pipeline.getPhoneStats()).toMatchObject({
      hz: 5,
      inferenceMs: 22,
      frames: 5,
      sourceWidth: 480,
      sourceHeight: 640,
    });
    h.pipeline.stop();
    h.link.frame(bodyMsg(9, 400), h.now());
    expect(h.frames).toHaveLength(5);
  });
  it('reports how many results came straight from the phone', async () => {
    const h = setup();
    h.link.setTracking('running');
    await h.pipeline.start();
    for (let i = 0; i < 4; i++) {
      h.link.frame(bodyMsg(i, i * 33), h.now() + i * 33, i === 0 ? 'server' : 'direct');
    }
    await h.advance(200);
    expect(h.pipeline.getPhoneStats()).toMatchObject({ hz: 4, directShare: 0.75 });
  });
});

describe('message to detections', () => {
  it('carries optional torso colour without changing the landmark payload', () => {
    const original = bodyMsg(0, 100);
    const ap = [null, [255, 0, 0, 0, 0, 0, 0, 0, 181, 37, 37, 0, 0]];
    const points = Array.from({ length: TRACK_BODY_POINTS }, () => pt);
    const encoded = encodeTrack({
      task: 'body',
      detections: [{ landmarks: points }, { landmarks: points, ap: ap[1]! }],
    });
    expect(encoded.ap).toEqual(ap);
    const parsed = parseTrackMessage({ ...original, ...encoded });
    if (!parsed.ok) throw new Error('Torso colour packet rejected');
    const bodies = bodyDetectionsFromTrack(parsed.message, 120)!;
    expect(bodies[0]!.appearance).toBeUndefined();
    expect(bodies[1]!.appearance?.hueBins).toEqual([1, 0, 0, 0, 0, 0, 0, 0]);
    expect(bodyDetectionsFromTrack(original, 120)![0]!.appearance).toBeUndefined();
    expect(parseTrackMessage({ ...original, ...encoded, ap: [null] }).ok).toBe(false);
    expect(parseTrackMessage({ ...original, ...encoded, ap: [null, [255]] }).ok).toBe(false);
  });

  it('turns hand messages into hand detections and refuses mismatched ones', () => {
    const lm = Array.from({ length: TRACK_HAND_POINTS }, () => ({ x: 0.1, y: 0.2, z: 0 }));
    const msg = {
      v: PROTOCOL_VERSION,
      type: 'track',
      task: 'hand',
      seq: 0,
      t: 0,
      w: 640,
      h: 360,
      ms: 9,
      ...encodeTrack({
        task: 'hand',
        detections: [{ handedness: 'Right', confidence: 0.9, landmarks: lm }],
      }),
    } as TrackMessage;
    const hands = handDetectionsFromTrack(msg, 1234)!;
    expect(hands).toHaveLength(1);
    expect(hands[0]).toMatchObject({ handedness: 'Right', timestampMs: 1234, sourceWidth: 640 });
    expect(hands[0]!.landmarks).toHaveLength(TRACK_HAND_POINTS);
    expect(hands[0]!.worldLandmarks).toBeUndefined();
    expect(bodyDetectionsFromTrack(msg, 0)).toBeNull();
    expect(handDetectionsFromTrack({ ...msg, n: 2 }, 0)).toBeNull();
  });
});
