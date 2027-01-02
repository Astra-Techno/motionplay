// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TRACK_BODY_POINTS,
  decodeTrack,
  type ServerMessage,
  type TrackBody,
  PROTOCOL_VERSION,
} from '../../packages/shared/src/index';
import type { CameraController } from '../../packages/game-kit/src/transport/camera';
import type {
  HostPeerHandle,
  PeerEvents,
  PeerSignal,
  PhonePeerHandle,
} from '../../packages/game-kit/src/transport/peer';
import {
  PHONE_TRACK_MAX_BUFFERED,
  PHONE_TRACK_BACK_HZ,
  PHONE_TRACK_MIN_HZ,
  PHONE_TRACK_REST_MS,
  PHONE_TRACK_REVIEW_MS,
  PHONE_TRACK_WARMUP_MS,
  createHostPairing,
  createPhoneSession,
} from '../../packages/game-kit/src/transport/session';
import type {
  ClientOutbound,
  SignalingChannel,
  SignalingEvent,
  SignalingEventMap,
} from '../../packages/game-kit/src/transport/signaling';
import {
  phoneBackendOptions,
  type PhoneTracker,
  type PhoneTrackResult,
} from '../../packages/game-kit/src/input/phoneTracker';

it('only trials a second phone worker for body tracking on larger CPUs', () => {
  expect(phoneBackendOptions('body', 8)).toEqual({
    delegateMode: 'auto',
    parallelism: 2,
    adaptiveCpu: true,
  });
  expect(phoneBackendOptions('body', 4).parallelism).toBe(1);
  expect(phoneBackendOptions('body', NaN).parallelism).toBe(1);
  expect(phoneBackendOptions('hand', 8).parallelism).toBe(1);
});

const TOKEN = 'abcdefghijklmnopqrstuA';

class FakeSignaling implements SignalingChannel {
  sent: ClientOutbound[] = [];
  buffered = 0;
  private l: { [E in SignalingEvent]: Set<(p: never) => void> } = {
    open: new Set(),
    message: new Set(),
    close: new Set(),
    error: new Set(),
  };
  connect(): void {}
  send(m: ClientOutbound): boolean {
    this.sent.push(m);
    return true;
  }
  bufferedAmount(): number {
    return this.buffered;
  }
  on<E extends SignalingEvent>(e: E, fn: (p: SignalingEventMap[E]) => void): () => void {
    this.l[e].add(fn as (p: never) => void);
    return () => this.l[e].delete(fn as (p: never) => void);
  }
  close(): void {}
  emit<E extends SignalingEvent>(e: E, p: SignalingEventMap[E]): void {
    for (const fn of [...this.l[e]]) (fn as (x: SignalingEventMap[E]) => void)(p);
  }
  open(): void {
    this.emit('open', undefined);
  }
  msg(m: Record<string, unknown>): void {
    this.emit('message', { v: PROTOCOL_VERSION, ...m } as ServerMessage);
  }
  ofType<T extends ClientOutbound['type']>(type: T): Extract<ClientOutbound, { type: T }>[] {
    return this.sent.filter((m) => m.type === type) as Extract<ClientOutbound, { type: T }>[];
  }
}

class FakeHostPeer implements HostPeerHandle {
  started = false;
  disposed = false;
  constructor(readonly events: PeerEvents) {}
  async start(): Promise<void> {
    this.started = true;
    this.events.onSignal({ type: 'offer', sdp: 'o' });
  }
  async handleSignal(): Promise<void> {}
  sendData(): boolean {
    return false;
  }
  dispose(): void {
    this.disposed = true;
  }
}

class FakePhonePeer implements PhonePeerHandle {
  disposed = false;
  paused: boolean[] = [];
  /** Whether the direct data channel is open (sendData succeeds). */
  direct = false;
  sentData: string[] = [];
  sendData(text: string): boolean {
    if (!this.direct) return false;
    this.sentData.push(text);
    return true;
  }
  received: PeerSignal[] = [];
  constructor(readonly events: PeerEvents) {}
  async setTrack(): Promise<void> {}
  async setVideoPaused(p: boolean): Promise<void> {
    this.paused.push(p);
  }
  async handleSignal(s: PeerSignal): Promise<void> {
    this.received.push(s);
  }
  dispose(): void {
    this.disposed = true;
  }
}

class FakeCamera implements CameraController {
  track = { kind: 'video', readyState: 'live', muted: false } as unknown as MediaStreamTrack;
  stream = { getVideoTracks: () => [this.track] } as unknown as MediaStream;
  private running = false;
  async start(): Promise<MediaStream> {
    this.running = true;
    return this.stream;
  }
  async switchCamera(): Promise<MediaStream | null> {
    return this.stream;
  }
  async canSwitch(): Promise<boolean> {
    return false;
  }
  getStream(): MediaStream | null {
    return this.running ? this.stream : null;
  }
  stop(): void {
    this.running = false;
  }
}

class FakeTracker implements PhoneTracker {
  started: { task: string; stream: MediaStream } | null = null;
  stopped = false;
  streams: MediaStream[] = [];
  failWith: unknown = null;
  private listeners = new Set<(r: PhoneTrackResult) => void>();
  profile: string | undefined;
  async start(task: 'body' | 'hand', stream: MediaStream, profile?: string): Promise<void> {
    this.profile = profile;
    this.started = { task, stream };
    if (this.failWith) throw this.failWith;
  }
  setStream(stream: MediaStream): void {
    this.streams.push(stream);
  }
  stop(): void {
    this.stopped = true;
  }
  subscribe(l: (r: PhoneTrackResult) => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  emit(timestampMs: number): void {
    const p = { x: 0.5, y: 0.5, z: 0, visibility: 0.9 };
    const body: TrackBody = { landmarks: Array.from({ length: TRACK_BODY_POINTS }, () => p) };
    for (const l of [...this.listeners]) {
      l({
        timestampMs,
        inferenceMs: 18,
        width: 640,
        height: 480,
        detections: { task: 'body', detections: [body] },
      });
    }
  }
}

const flush = (): Promise<void> => vi.advanceTimersByTimeAsync(0).then(() => undefined);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

// ---------------------------------------------------------------------------
// Phone
// ---------------------------------------------------------------------------

function phoneSetup(opts: { tracker?: boolean } = {}) {
  let t = 1000;
  const sockets: FakeSignaling[] = [];
  const peers: FakePhonePeer[] = [];
  const trackers: FakeTracker[] = [];
  window.history.replaceState(null, '', `/camera#token=${TOKEN}`);
  const session = createPhoneSession({
    signalingFactory: () => {
      const s = new FakeSignaling();
      sockets.push(s);
      return s;
    },
    peerFactory: (events) => {
      const p = new FakePhonePeer(events);
      peers.push(p);
      return p;
    },
    cameraFactory: () => new FakeCamera(),
    ...(opts.tracker === false
      ? {}
      : {
          trackerFactory: () => {
            const tr = new FakeTracker();
            trackers.push(tr);
            return tr;
          },
        }),
    visibility: { isVisible: () => true, subscribe: () => () => undefined },
    isSecureContext: true,
    now: () => t,
  });
  return {
    session,
    sockets,
    peers,
    trackers,
    advance: (ms: number) => (t += ms),
    now: () => t,
  };
}

async function phoneStreaming(p: ReturnType<typeof phoneSetup>): Promise<FakeSignaling> {
  p.session.start();
  const s = p.sockets.at(-1)!;
  s.open();
  s.msg({ type: 'joined', roomId: 'r', role: 'phone' });
  await flush();
  expect(p.session.getSnapshot().state).toBe('streaming');
  return s;
}

/** Feeds results at `hz` for `ms`, moving the session clock with them. */
function feed(
  p: ReturnType<typeof phoneSetup>,
  tracker: FakeTracker,
  hz: number,
  ms: number,
): void {
  const step = 1000 / hz;
  for (let elapsed = 0; elapsed < ms; elapsed += step) {
    p.advance(step);
    tracker.emit(p.now() - 5);
  }
}

describe('phone: tracking on the phone', () => {
  it('reads diagnostics only when requested and only from the live tracker', async () => {
    const p = phoneSetup();
    const s = await phoneStreaming(p);
    expect(p.session.getTrackerStats()).toBeNull();
    s.msg({ type: 'track_request', task: 'body' });
    await flush();
    const tracker = p.trackers[0]!;
    const getStats = vi.fn(() => null);
    Object.assign(tracker, { getStats });
    feed(p, tracker, 10, PHONE_TRACK_WARMUP_MS + 5000);
    expect(p.session.getTracking().state).toBe('running');
    expect(getStats).not.toHaveBeenCalled();
    p.session.getTrackerStats();
    expect(getStats).toHaveBeenCalledTimes(1);
    p.session.stop();
    expect(p.session.getTrackerStats()).toBeNull();
    expect(getStats).toHaveBeenCalledTimes(1);
  });

  it('starts the model on request, then replaces the video with moves once fast enough', async () => {
    const p = phoneSetup();
    const s = await phoneStreaming(p);
    s.msg({ type: 'offer', sdp: 'o' });
    s.msg({ type: 'track_request', task: 'body' });
    await flush();
    const tracker = p.trackers[0]!;
    expect(tracker.started?.task).toBe('body');
    expect(s.ofType('track_status').at(-1)).toMatchObject({ task: 'body', state: 'starting' });
    expect(p.session.getTracking().state).toBe('starting');

    feed(p, tracker, 30, PHONE_TRACK_WARMUP_MS + 100);
    expect(p.session.getTracking().state).toBe('running');
    expect(s.ofType('track_status').at(-1)).toMatchObject({ state: 'running' });
    expect(p.peers.at(-1)!.paused.at(-1)).toBe(true);
    // No moves were sent during the warm-up: the first one follows the running status.
    const firstTrack = s.sent.findIndex((m) => m.type === 'track');
    const running = s.sent.findIndex((m) => m.type === 'track_status' && m.state === 'running');
    expect(firstTrack === -1 || firstTrack > running).toBe(true);

    feed(p, tracker, 30, 300);
    const sent = s.ofType('track');
    expect(sent.length).toBeGreaterThanOrEqual(8);
    expect(sent.map((m) => m.seq)).toEqual(sent.map((_, i) => i));
    const decoded = decodeTrack('body', sent[0]!);
    expect(decoded?.detections).toHaveLength(1);
    expect(sent[0]).toMatchObject({ task: 'body', w: 640, h: 480, ms: 18 });
  });

  it('never sends more than 30 results a second, and skips results while the uplink is backed up', async () => {
    const p = phoneSetup();
    const s = await phoneStreaming(p);
    s.msg({ type: 'track_request', task: 'body' });
    await flush();
    const tracker = p.trackers[0]!;
    feed(p, tracker, 60, PHONE_TRACK_WARMUP_MS + 100);
    expect(p.session.getTracking().state).toBe('running');
    const start = s.ofType('track').length;
    feed(p, tracker, 60, 1000);
    expect(s.ofType('track').length - start).toBeLessThanOrEqual(31);
    expect(s.ofType('track').length - start).toBeGreaterThanOrEqual(25);
    const before = s.ofType('track').length;
    s.buffered = PHONE_TRACK_MAX_BUFFERED + 1; // about one message still queued
    feed(p, tracker, 30, 500);
    expect(s.ofType('track').length).toBe(before);
  });

  it('sends moves straight to the game when the direct link is open, else through the server', async () => {
    const p = phoneSetup();
    const s = await phoneStreaming(p);
    s.msg({ type: 'offer', sdp: 'o' });
    s.msg({ type: 'track_request', task: 'body' });
    await flush();
    const tracker = p.trackers[0]!;
    feed(p, tracker, 30, PHONE_TRACK_WARMUP_MS + 100);
    expect(p.session.getTracking().state).toBe('running');
    const peer = p.peers.at(-1)!;
    const viaServer = s.ofType('track').length;
    peer.direct = true;
    feed(p, tracker, 30, 500);
    expect(s.ofType('track').length).toBe(viaServer); // none went through the server
    expect(peer.sentData.length).toBeGreaterThanOrEqual(13);
    const first = JSON.parse(peer.sentData[0]!) as Record<string, unknown>;
    expect(first).toMatchObject({ v: PROTOCOL_VERSION, type: 'track', task: 'body', w: 640 });
    // The direct link drops (closed or backed up): the server takes over, numbering goes on.
    peer.direct = false;
    feed(p, tracker, 30, 300);
    const after = s.ofType('track').slice(viaServer);
    expect(after.length).toBeGreaterThanOrEqual(7);
    const lastDirect = JSON.parse(peer.sentData.at(-1)!) as { seq: number };
    expect(after[0]!.seq).toBe(lastDirect.seq + 1);
  });

  it('sends every result of a 30 per second camera whose timing wobbles', async () => {
    const p = phoneSetup();
    const s = await phoneStreaming(p);
    s.msg({ type: 'track_request', task: 'body' });
    await flush();
    const tracker = p.trackers[0]!;
    feed(p, tracker, 30, PHONE_TRACK_WARMUP_MS + 100);
    expect(p.session.getTracking().state).toBe('running');
    const start = s.ofType('track').length;
    // 31 ms then 35.67 ms: 30 a second on average, every other one a little early.
    for (let k = 0; k < 60; k++) {
      p.advance(k % 2 ? 35.67 : 31);
      tracker.emit(p.now() - 5);
    }
    expect(s.ofType('track').length - start).toBe(60);
  });

  it('falls back to video when the phone tracks too slowly', async () => {
    const p = phoneSetup();
    const s = await phoneStreaming(p);
    s.msg({ type: 'offer', sdp: 'o' });
    s.msg({ type: 'track_request', task: 'body' });
    await flush();
    const tracker = p.trackers[0]!;
    feed(p, tracker, PHONE_TRACK_MIN_HZ - 4, PHONE_TRACK_WARMUP_MS + 300);
    expect(p.session.getTracking()).toMatchObject({ state: 'unavailable', reason: 'too_slow' });
    expect(s.ofType('track_status').at(-1)).toMatchObject({
      state: 'unavailable',
      reason: 'too_slow',
    });
    expect(tracker.stopped).toBe(true);
    expect(p.peers.at(-1)!.paused).not.toContain(true);
    expect(s.ofType('track')).toHaveLength(0);
    // A repeated request keeps the video and repeats the answer instead of trying again.
    s.msg({ type: 'track_request', task: 'body' });
    await flush();
    expect(p.trackers).toHaveLength(1);
    expect(s.ofType('track_status').at(-1)).toMatchObject({ state: 'unavailable' });
  });

  describe('its speed is judged again and again', () => {
    /** `hz` results a second for so long, with the timers on the same clock. */
    async function play(
      p: ReturnType<typeof phoneSetup>,
      tracker: FakeTracker,
      hz: number,
      ms: number,
    ): Promise<void> {
      for (let done = 0; done < ms; done += 1000 / hz) {
        p.advance(1000 / hz);
        tracker.emit(p.now() - 5);
        await vi.advanceTimersByTimeAsync(1000 / hz);
      }
    }
    async function running() {
      const p = phoneSetup();
      const s = await phoneStreaming(p);
      s.msg({ type: 'offer', sdp: 'o' });
      s.msg({ type: 'track_request', task: 'body' });
      await flush();
      await play(p, p.trackers[0]!, 20, PHONE_TRACK_WARMUP_MS + 600);
      expect(p.session.getTracking().state).toBe('running');
      return { p, s, tracker: p.trackers[0]! };
    }

    it('a phone that gets hot and slow sends video instead, but not for one slow moment', async () => {
      const { p, s, tracker } = await running();
      await play(p, tracker, 12, 5200);
      const told = s.ofType('track_status').at(-1)!;
      expect(told.state).toBe('running');
      expect(Math.abs(told.hz! - 12)).toBeLessThanOrEqual(2); // what it does now, not at the start
      await play(p, tracker, 2, 5000); // one slow spell
      await play(p, tracker, 20, 5000);
      expect(p.session.getTracking().state).toBe('running');
      await play(p, tracker, 2, 15_000);
      expect(p.session.getTracking()).toMatchObject({ state: 'unavailable', reason: 'too_slow' });
      expect(tracker.stopped).toBe(true);
      expect(p.peers.at(-1)!.paused.at(-1)).toBe(false); // the video goes on
    });

    it('a model that gives nothing any more: video after one look', async () => {
      const { p } = await running();
      p.advance(PHONE_TRACK_REVIEW_MS * 2);
      await vi.advanceTimersByTimeAsync(PHONE_TRACK_REVIEW_MS * 2);
      expect(p.session.getTracking()).toMatchObject({ state: 'unavailable', reason: 'too_slow' });
    });

    it('tries again for a later game after a rest, and must then be clearly faster', async () => {
      const { p, s, tracker } = await running();
      await play(p, tracker, 2, 15_000);
      s.msg({ type: 'track_request', task: 'body' }); // the next game, at once
      await flush();
      expect(p.trackers).toHaveLength(1);
      p.advance(PHONE_TRACK_REST_MS);
      s.msg({ type: 'track_request', task: 'body' });
      await flush();
      expect(p.trackers).toHaveLength(2);
      await play(p, p.trackers[1]!, PHONE_TRACK_BACK_HZ - 2, PHONE_TRACK_WARMUP_MS + 600);
      expect(p.session.getTracking().state).toBe('unavailable');
      p.advance(PHONE_TRACK_REST_MS); // the second rest is longer
      s.msg({ type: 'track_request', task: 'body' });
      await flush();
      expect(p.trackers).toHaveLength(2);
      p.advance(PHONE_TRACK_REST_MS);
      s.msg({ type: 'track_request', task: 'body' });
      await flush();
      await play(p, p.trackers[2]!, 15, PHONE_TRACK_WARMUP_MS + 600);
      expect(p.session.getTracking().state).toBe('running');
    });
  });

  it('falls back to video when no result arrives at all after loading', async () => {
    const p = phoneSetup();
    const s = await phoneStreaming(p);
    s.msg({ type: 'track_request', task: 'body' });
    await flush();
    await vi.advanceTimersByTimeAsync(PHONE_TRACK_WARMUP_MS + 600);
    expect(p.session.getTracking()).toMatchObject({ state: 'unavailable', reason: 'too_slow' });
  });

  it('reports a model that cannot load, and a phone without a tracker, as unavailable', async () => {
    const a = phoneSetup();
    const sa = await phoneStreaming(a);
    const failing = Object.assign(new Error('x'), { code: 'model_load_failed' });
    a.session.subscribeTracking(() => undefined);
    // Make the next tracker fail to load.
    const origPush = a.trackers.push.bind(a.trackers);
    a.trackers.push = (...items: FakeTracker[]) => {
      items.forEach((t) => (t.failWith = failing));
      return origPush(...items);
    };
    sa.msg({ type: 'track_request', task: 'body' });
    await flush();
    expect(a.session.getTracking()).toMatchObject({
      state: 'unavailable',
      reason: 'model_load_failed',
    });

    const b = phoneSetup({ tracker: false });
    const sb = await phoneStreaming(b);
    sb.msg({ type: 'track_request', task: 'hand' });
    await flush();
    expect(sb.ofType('track_status').at(-1)).toMatchObject({
      task: 'hand',
      state: 'unavailable',
      reason: 'unsupported',
    });
  });

  it('keeps the link when the video connection fails while it tracks (another network)', async () => {
    const p = phoneSetup();
    const s = await phoneStreaming(p);
    s.msg({ type: 'offer', sdp: 'o' });
    s.msg({ type: 'track_request', task: 'body' });
    await flush();
    feed(p, p.trackers[0]!, 30, PHONE_TRACK_WARMUP_MS + 100);
    const peer = p.peers.at(-1)!;
    peer.events.onState('failed');
    expect(p.session.getSnapshot().state).toBe('streaming');
    expect(peer.disposed).toBe(true);
    expect(p.sockets).toHaveLength(1);
    feed(p, p.trackers[0]!, 30, 200);
    expect(s.ofType('track').length).toBeGreaterThan(0);
  });

  it('stops the model and sends video again on track_request off, and on stop()', async () => {
    const p = phoneSetup();
    const s = await phoneStreaming(p);
    s.msg({ type: 'offer', sdp: 'o' });
    s.msg({ type: 'track_request', task: 'body' });
    await flush();
    feed(p, p.trackers[0]!, 30, PHONE_TRACK_WARMUP_MS + 100);
    s.msg({ type: 'track_request', task: 'off' });
    expect(p.trackers[0]!.stopped).toBe(true);
    expect(p.peers.at(-1)!.paused.at(-1)).toBe(false);
    expect(p.session.getTracking().state).toBe('off');

    s.msg({ type: 'track_request', task: 'body' });
    await flush();
    expect(p.trackers).toHaveLength(2);
    p.session.stop();
    expect(p.trackers[1]!.stopped).toBe(true);
    expect(p.session.getTracking().state).toBe('off');
  });

  it('tells a reconnected game where it stands without restarting the model', async () => {
    const p = phoneSetup();
    const s = await phoneStreaming(p);
    s.msg({ type: 'track_request', task: 'body' });
    await flush();
    feed(p, p.trackers[0]!, 30, PHONE_TRACK_WARMUP_MS + 100);
    const statuses = s.ofType('track_status').length;
    s.msg({ type: 'track_request', task: 'body' });
    expect(p.trackers).toHaveLength(1);
    expect(s.ofType('track_status')).toHaveLength(statuses + 1);
    expect(s.ofType('track_status').at(-1)).toMatchObject({ state: 'running' });
  });

  it('starts the model again for another profile, and only then', async () => {
    const p = phoneSetup();
    const s = await phoneStreaming(p);
    s.msg({ type: 'track_request', task: 'body' });
    await flush();
    expect(p.trackers[0]!.profile).toBe('balanced');
    s.msg({ type: 'track_request', task: 'body', profile: 'low_latency' });
    await flush();
    expect(p.trackers[0]!.stopped).toBe(true);
    expect(p.trackers[1]!.profile).toBe('low_latency');
    s.msg({ type: 'track_request', task: 'body', profile: 'low_latency' });
    expect(p.trackers).toHaveLength(2);
  });

  it('switches the model when the game asks for hands instead', async () => {
    const p = phoneSetup();
    const s = await phoneStreaming(p);
    s.msg({ type: 'track_request', task: 'body' });
    await flush();
    s.msg({ type: 'track_request', task: 'hand' });
    await flush();
    expect(p.trackers[0]!.stopped).toBe(true);
    expect(p.trackers[1]!.started?.task).toBe('hand');
    expect(s.ofType('track_status').at(-1)).toMatchObject({ task: 'hand', state: 'starting' });
  });
});

// ---------------------------------------------------------------------------
// Host
// ---------------------------------------------------------------------------

function hostSetup(trackTask: 'body' | 'hand' | null = 'body') {
  const sockets: FakeSignaling[] = [];
  const peers: FakeHostPeer[] = [];
  const pairing = createHostPairing({
    signalingFactory: () => {
      const s = new FakeSignaling();
      sockets.push(s);
      return s;
    },
    peerFactory: (events) => {
      const p = new FakeHostPeer(events);
      peers.push(p);
      return p;
    },
    origin: 'https://example.test',
    now: () => 1000,
    trackTask,
  });
  pairing.start();
  const s = sockets[0]!;
  s.open();
  s.msg({ type: 'room_created', roomId: 'r1', token: TOKEN, ttlSeconds: 300 });
  s.msg({ type: 'join_requested', requestId: 'req1' });
  s.msg({ type: 'joined', roomId: 'r1', role: 'host' });
  return { pairing, s, peers };
}

const trackMsg = (seq: number, task: 'body' | 'hand' = 'body') => ({
  type: 'track',
  task,
  seq,
  t: 100 + seq * 33,
  w: 640,
  h: 480,
  ms: 20,
  n: 0,
  wl: false,
  d: '',
});

describe('host: the phone tracks', () => {
  it('asks a newly paired phone to track, and plays without video once it runs', () => {
    const h = hostSetup();
    expect(h.s.ofType('track_request')).toEqual([{ type: 'track_request', task: 'body' }]);
    expect(h.pairing.getSnapshot().phoneTracking.state).toBe('starting');
    h.s.msg({ type: 'track_status', task: 'body', state: 'running', hz: 28 });
    const snap = h.pairing.getSnapshot();
    expect(snap.state).toBe('streaming');
    expect(snap.phoneTracking).toEqual({ task: 'body', state: 'running', reason: null, hz: 28 });
  });

  it('tells the phone another profile, and nothing about the usual one', () => {
    const h = hostSetup();
    h.pairing.setTrackingProfile('balanced');
    expect(h.s.ofType('track_request')).toHaveLength(1);
    h.pairing.setTrackingProfile('low_device');
    expect(h.s.ofType('track_request').at(-1)).toEqual({
      type: 'track_request',
      task: 'body',
      profile: 'low_device',
    });
    // The phone goes on until it says otherwise.
    h.s.msg({ type: 'track_status', task: 'body', state: 'running', hz: 15 });
    h.pairing.setTrackingProfile('low_device');
    expect(h.s.ofType('track_request')).toHaveLength(2);
  });

  it('sends no request when nothing asked for tracking', () => {
    const h = hostSetup(null);
    expect(h.s.ofType('track_request')).toHaveLength(0);
    h.pairing.requestTracking('hand');
    expect(h.s.ofType('track_request')).toEqual([{ type: 'track_request', task: 'hand' }]);
  });

  it('keeps streaming when the video link fails while the phone tracks', () => {
    const h = hostSetup();
    h.s.msg({ type: 'track_status', task: 'body', state: 'running' });
    h.peers[0]!.events.onState('failed');
    const snap = h.pairing.getSnapshot();
    expect(snap.state).toBe('streaming');
    expect(snap.failure).toBeNull();
  });

  it('waits for a phone that is still loading its model, then asks for video if it cannot track', () => {
    const h = hostSetup();
    h.peers[0]!.events.onState('failed');
    expect(h.pairing.getSnapshot().state).toBe('negotiating');
    expect(h.pairing.getSnapshot().failure).toBeNull();
    h.s.msg({ type: 'track_status', task: 'body', state: 'unavailable', reason: 'too_slow' });
    expect(h.pairing.getSnapshot().phoneTracking).toMatchObject({
      state: 'unavailable',
      reason: 'too_slow',
    });
    expect(h.peers).toHaveLength(2); // a fresh video offer
    expect(h.peers[1]!.started).toBe(true);
  });

  it('asks a phone that was too slow once more with the next game', () => {
    const h = hostSetup();
    h.pairing.requestTracking('body'); // it tracks or starts: nothing to ask
    expect(h.s.ofType('track_request')).toHaveLength(1);
    h.s.msg({ type: 'track_status', task: 'body', state: 'unavailable', reason: 'too_slow' });
    h.pairing.requestTracking('body');
    expect(h.s.ofType('track_request')).toHaveLength(2);
    // Until the phone answers, its video counts as before.
    expect(h.pairing.getSnapshot().phoneTracking.state).toBe('unavailable');
    h.s.msg({ type: 'track_status', task: 'body', state: 'unavailable', reason: 'unsupported' });
    h.pairing.requestTracking('body');
    expect(h.s.ofType('track_request')).toHaveLength(2);
  });

  it('passes on results only for the requested task, in order', () => {
    const h = hostSetup();
    const got: number[] = [];
    h.pairing.subscribeTrack((m) => got.push(m.seq));
    h.s.msg({ type: 'track_status', task: 'body', state: 'running' });
    h.s.msg(trackMsg(0));
    h.s.msg(trackMsg(1, 'hand'));
    h.s.msg(trackMsg(2));
    expect(got).toEqual([0, 2]);
    // Results after the phone said it cannot track are ignored.
    h.s.msg({ type: 'track_status', task: 'body', state: 'unavailable', reason: 'error' });
    h.s.msg(trackMsg(3));
    expect(got).toEqual([0, 2]);
  });

  it('takes results that come straight from the phone, checked like the server ones', () => {
    const h = hostSetup();
    const got: string[] = [];
    h.pairing.subscribeTrack((m, via) => got.push(`${m.seq} ${via}`));
    h.s.msg({ type: 'track_status', task: 'body', state: 'running' });
    const direct = (m: Record<string, unknown>): void =>
      h.peers[0]!.events.onData!(JSON.stringify({ v: PROTOCOL_VERSION, ...m }));
    direct(trackMsg(0));
    h.s.msg(trackMsg(1));
    direct(trackMsg(2, 'hand')); // not the requested task
    direct({ ...trackMsg(3), d: 'not base64!' }); // malformed
    h.peers[0]!.events.onData!('{"no json');
    h.peers[0]!.events.onData!(JSON.stringify({ v: PROTOCOL_VERSION, type: 'offer', sdp: 'x' }));
    direct(trackMsg(4));
    expect(got).toEqual(['0 direct', '1 server', '4 direct']);
  });

  it('ignores data from an old connection', () => {
    const h = hostSetup();
    const got: number[] = [];
    h.pairing.subscribeTrack((m) => got.push(m.seq));
    h.s.msg({ type: 'track_status', task: 'body', state: 'running' });
    const old = h.peers[0]!;
    h.s.msg({ type: 'peer_left', reason: 'left' });
    old.events.onData!(JSON.stringify({ v: PROTOCOL_VERSION, ...trackMsg(0) }));
    expect(got).toEqual([]);
  });

  it('ignores status for an older request after switching to hands', () => {
    const h = hostSetup();
    h.pairing.requestTracking('hand');
    h.s.msg({ type: 'track_status', task: 'body', state: 'running' });
    expect(h.pairing.getSnapshot().phoneTracking).toMatchObject({
      task: 'hand',
      state: 'starting',
    });
  });

  it('resets the phone tracking when the phone leaves', () => {
    const h = hostSetup();
    h.s.msg({ type: 'track_status', task: 'body', state: 'running' });
    h.s.msg({ type: 'peer_left', reason: 'left' });
    expect(h.pairing.getSnapshot().phoneTracking.state).toBe('off');
  });
});
