// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PROTOCOL_VERSION,
  buildCameraUrl,
  type ServerMessage,
} from '../../packages/shared/src/index';
import { CameraError, type CameraController } from '../../packages/game-kit/src/transport/camera';
import type {
  PeerEvents,
  PeerSignal,
  HostPeerHandle,
  PhonePeerHandle,
} from '../../packages/game-kit/src/transport/peer';
import {
  CAMERA_AUTO_RESTART_MAX,
  CAMERA_UNMUTE_WAIT_MS,
  HOST_RENEGOTIATE_MAX,
  HOST_ROOM_TIMEOUT_MS,
  HOST_SETUP_BUDGET_MS,
  PHONE_LINK_TIMEOUT_MS,
  RETRY_BUDGET_MS,
  createHostPairing,
  createPhoneSession,
  retryDelayMs,
  type HostPairingSnapshot,
  type PhoneSessionDeps,
} from '../../packages/game-kit/src/transport/session';
import type {
  ClientOutbound,
  SignalingChannel,
  SignalingCloseInfo,
  SignalingEvent,
  SignalingEventMap,
} from '../../packages/game-kit/src/transport/signaling';

const TOKEN = 'abcdefghijklmnopqrstuA'; // 21 chars + A
const TOKEN2 = 'ZZZZZZZZZZZZZZZZZZZZZg';

class FakeSignaling implements SignalingChannel {
  sent: ClientOutbound[] = [];
  connected = false;
  closed = false;
  private l: { [E in SignalingEvent]: Set<(p: never) => void> } = {
    open: new Set(),
    message: new Set(),
    close: new Set(),
    error: new Set(),
  };
  connect(): void {
    this.connected = true;
  }
  send(m: ClientOutbound): boolean {
    this.sent.push(m);
    return true;
  }
  on<E extends SignalingEvent>(e: E, fn: (p: SignalingEventMap[E]) => void): () => void {
    this.l[e].add(fn as (p: never) => void);
    return () => this.l[e].delete(fn as (p: never) => void);
  }
  close(): void {
    this.closed = true;
  }
  emit<E extends SignalingEvent>(e: E, p: SignalingEventMap[E]): void {
    for (const fn of [...this.l[e]]) (fn as (x: SignalingEventMap[E]) => void)(p);
  }
  open(): void {
    this.emit('open', undefined);
  }
  msg(m: Record<string, unknown>): void {
    this.emit('message', { v: PROTOCOL_VERSION, ...m } as ServerMessage);
  }
  drop(): void {
    this.emit('close', {
      code: 1006,
      local: false,
      reason: 'network',
    } satisfies SignalingCloseInfo);
  }
}

class FakeHostPeer implements HostPeerHandle {
  started = false;
  disposed = false;
  received: PeerSignal[] = [];
  constructor(readonly events: PeerEvents) {}
  async start(): Promise<void> {
    this.started = true;
    this.events.onSignal({ type: 'offer', sdp: 'o' });
  }
  async handleSignal(s: PeerSignal): Promise<void> {
    this.received.push(s);
  }
  sendData(): boolean {
    return false;
  }
  dispose(): void {
    this.disposed = true;
  }
}

class FakePhonePeer implements PhonePeerHandle {
  disposed = false;
  received: PeerSignal[] = [];
  tracks: unknown[] = [];
  constructor(readonly events: PeerEvents) {}
  async setTrack(t: MediaStreamTrack): Promise<void> {
    this.tracks.push(t);
  }
  async handleSignal(s: PeerSignal): Promise<void> {
    this.received.push(s);
  }
  dispose(): void {
    this.disposed = true;
  }
}

function hostSetup(opts: { resolveOrigin?: () => Promise<string | null>; task?: boolean } = {}) {
  const sockets: FakeSignaling[] = [];
  const peers: FakeHostPeer[] = [];
  let t = 1000;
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
    origin: 'https://192.168.1.5:9443',
    now: () => t,
    ...(opts.resolveOrigin ? { resolveOrigin: opts.resolveOrigin } : {}),
    ...(opts.task ? { trackTask: 'body' as const } : {}),
  });
  const states: string[] = [];
  pairing.subscribe((s: HostPairingSnapshot) => states.push(s.state));
  return { pairing, sockets, peers, states, advance: (ms: number) => (t += ms) };
}

function toWaiting(h: ReturnType<typeof hostSetup>): FakeSignaling {
  h.pairing.start();
  const s = h.sockets[0]!;
  s.open();
  s.msg({ type: 'room_created', roomId: 'r1', token: TOKEN, ttlSeconds: 300 });
  return s;
}

function toStreaming(h: ReturnType<typeof hostSetup>): FakeSignaling {
  const s = toWaiting(h);
  s.msg({ type: 'join_requested', requestId: 'req1' });
  s.msg({ type: 'joined', roomId: 'r1', role: 'host' });
  h.peers[0]!.events.onState('connected');
  return s;
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('retry policy', () => {
  it('backs off 1, 2, 4, 8 s and stays capped at 8 s', () => {
    expect([0, 1, 2, 3, 4, 9].map(retryDelayMs)).toEqual([1000, 2000, 4000, 8000, 8000, 8000]);
    expect(RETRY_BUDGET_MS).toBe(120_000);
  });
});

describe('host pairing state machine', () => {
  it('flows connecting -> waiting -> negotiating -> streaming and approves the join by itself', () => {
    const h = hostSetup();
    h.pairing.start();
    expect(h.pairing.getSnapshot().state).toBe('connecting');
    const s = h.sockets[0]!;
    s.open();
    expect(s.sent).toEqual([{ type: 'create_room' }]);
    s.msg({ type: 'room_created', roomId: 'r1', token: TOKEN, ttlSeconds: 300 });
    let snap = h.pairing.getSnapshot();
    expect(snap.state).toBe('waiting_for_phone');
    expect(snap.cameraUrl).toBe(buildCameraUrl('https://192.168.1.5:9443', TOKEN, true));
    expect(snap.expiresAtMs).toBe(1000 + 300_000);

    // No user action: the join request is approved at once.
    s.msg({ type: 'join_requested', requestId: 'req1' });
    expect(s.sent.at(-1)).toEqual({ type: 'approve_join', requestId: 'req1', approved: true });
    expect(h.pairing.getSnapshot().state).toBe('negotiating');

    s.msg({ type: 'joined', roomId: 'r1', role: 'host' });
    expect(h.peers).toHaveLength(1);
    expect(h.peers[0]!.started).toBe(true);
    // the peer's offer goes out through signaling
    expect(s.sent.at(-1)).toEqual({ type: 'offer', sdp: 'o' });

    const stream = {} as MediaStream;
    h.peers[0]!.events.onTrack?.(stream);
    h.peers[0]!.events.onState('connected');
    snap = h.pairing.getSnapshot();
    expect(snap.state).toBe('streaming');
    expect(snap.remoteStream).toBe(stream);
    expect(snap.expiresAtMs).toBeNull();
    expect(h.states).toContain('negotiating');
  });

  it('never sends a rejection', () => {
    const h = hostSetup();
    const s = toStreaming(h);
    expect(s.sent.filter((m) => m.type === 'approve_join')).toEqual([
      { type: 'approve_join', requestId: 'req1', approved: true },
    ]);
  });

  it('routes inbound answer and candidates to the peer', () => {
    const h = hostSetup();
    const s = toStreaming(h);
    s.msg({ type: 'answer', sdp: 'a' });
    s.msg({ type: 'ice_candidate', candidate: { candidate: 'c' } });
    expect(h.peers[0]!.received.map((m) => m.type)).toEqual(['answer', 'ice_candidate']);
  });

  it('phone leaving before it is paired -> phone_left, same room', () => {
    const h = hostSetup();
    const s = toWaiting(h);
    s.msg({ type: 'join_requested', requestId: 'req1' });
    s.msg({ type: 'peer_left', reason: 'disconnected' });
    expect(h.pairing.getSnapshot().state).toBe('phone_left');
    expect(h.pairing.getSnapshot().cameraUrl).toContain(TOKEN);
    expect(h.sockets).toHaveLength(1);
  });

  it('peer_left while streaming -> phone_left (TTL restarts), room and QR kept', () => {
    const h = hostSetup();
    const s = toStreaming(h);
    h.advance(5000);
    s.msg({ type: 'peer_left', reason: 'disconnected' });
    const snap = h.pairing.getSnapshot();
    expect(snap.state).toBe('phone_left');
    expect(snap.leftReason).toBe('disconnected');
    expect(snap.remoteStream).toBeNull();
    expect(snap.expiresAtMs).toBe(6000 + 300_000);
    expect(snap.cameraUrl).toContain(TOKEN);
    expect(h.peers[0]!.disposed).toBe(true);
    expect(h.sockets).toHaveLength(1); // same socket, same room
    expect(s.closed).toBe(false);
  });

  it('the phone rejoining after a drop is accepted by itself and gets a fresh negotiation', () => {
    const h = hostSetup();
    const s = toStreaming(h);
    s.msg({ type: 'peer_left', reason: 'disconnected' });
    expect(h.pairing.getSnapshot().state).toBe('phone_left');

    s.msg({ type: 'join_requested', requestId: 'req2' });
    expect(s.sent.at(-1)).toEqual({ type: 'approve_join', requestId: 'req2', approved: true });
    s.msg({ type: 'joined', roomId: 'r1', role: 'host' });
    expect(h.peers).toHaveLength(2);
    expect(h.peers[1]).not.toBe(h.peers[0]);
    expect(h.peers[1]!.started).toBe(true);
    expect(s.sent.filter((m) => m.type === 'offer')).toHaveLength(2);

    const stream2 = {} as MediaStream;
    h.peers[1]!.events.onTrack?.(stream2);
    h.peers[1]!.events.onState('connected');
    expect(h.pairing.getSnapshot().state).toBe('streaming');
    expect(h.pairing.getSnapshot().remoteStream).toBe(stream2);
  });

  it('a newer phone connection replacing a stale one (peer_left + join_requested) re-pairs', () => {
    const h = hostSetup();
    const s = toStreaming(h);
    // What the server sends when the same token joins while a dead socket still holds the room.
    s.msg({ type: 'peer_left', reason: 'disconnected' });
    s.msg({ type: 'join_requested', requestId: 'req2' });
    s.msg({ type: 'joined', roomId: 'r1', role: 'host' });
    h.peers[1]!.events.onState('connected');
    expect(h.pairing.getSnapshot().state).toBe('streaming');
    // Events from the replaced peer are ignored.
    h.peers[0]!.events.onState('failed');
    expect(h.pairing.getSnapshot().state).toBe('streaming');
  });

  it('ICE failure with the phone still in the room renegotiates by itself with backoff', () => {
    const h = hostSetup();
    const s = toStreaming(h);
    h.peers[0]!.events.onState('failed');
    expect(h.pairing.getSnapshot().state).toBe('negotiating');
    expect(h.pairing.getSnapshot().remoteStream).toBeNull();
    expect(h.peers[0]!.disposed).toBe(true);
    expect(h.peers).toHaveLength(1);
    vi.advanceTimersByTime(999);
    expect(h.peers).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(h.peers).toHaveLength(2);
    expect(s.sent.filter((m) => m.type === 'offer')).toHaveLength(2);
    h.peers[1]!.events.onState('connected');
    expect(h.pairing.getSnapshot().state).toBe('streaming');
  });

  it('gives up renegotiating after the limit -> failed; manual retry sends a fresh offer', () => {
    const h = hostSetup();
    const s = toStreaming(h);
    for (let i = 0; i < HOST_RENEGOTIATE_MAX; i++) {
      h.peers.at(-1)!.events.onState('failed');
      expect(h.pairing.getSnapshot().state).toBe('negotiating');
      vi.advanceTimersByTime(retryDelayMs(i));
    }
    expect(h.peers).toHaveLength(1 + HOST_RENEGOTIATE_MAX);
    h.peers.at(-1)!.events.onState('failed');
    expect(h.pairing.getSnapshot().state).toBe('failed');
    expect(h.pairing.getSnapshot().failure?.code).toBe('connection_failed');
    vi.advanceTimersByTime(60_000);
    expect(h.peers).toHaveLength(1 + HOST_RENEGOTIATE_MAX);

    h.pairing.retry();
    expect(h.pairing.getSnapshot().state).toBe('negotiating');
    expect(h.peers).toHaveLength(2 + HOST_RENEGOTIATE_MAX);
    expect(s.sent.filter((m) => m.type === 'offer')).toHaveLength(2 + HOST_RENEGOTIATE_MAX);
  });

  it('a pending renegotiation is cancelled when the phone leaves', () => {
    const h = hostSetup();
    const s = toStreaming(h);
    h.peers[0]!.events.onState('failed');
    s.msg({ type: 'peer_left', reason: 'disconnected' });
    vi.advanceTimersByTime(10_000);
    expect(h.peers).toHaveLength(1);
    expect(h.pairing.getSnapshot().state).toBe('phone_left');
  });

  it('expired_room renews the room by itself: new socket, new QR, no user action', () => {
    const h = hostSetup();
    const s = toWaiting(h);
    s.msg({ type: 'error', code: 'expired_room', fatal: true });
    expect(s.closed).toBe(true);
    expect(h.sockets).toHaveLength(2);
    expect(h.pairing.getSnapshot().state).toBe('connecting');
    expect(h.pairing.getSnapshot().cameraUrl).toBeNull();
    h.sockets[1]!.open();
    expect(h.sockets[1]!.sent).toEqual([{ type: 'create_room' }]);
    h.sockets[1]!.msg({ type: 'room_created', roomId: 'r2', token: TOKEN2, ttlSeconds: 300 });
    expect(h.pairing.getSnapshot().state).toBe('waiting_for_phone');
    expect(h.pairing.getSnapshot().cameraUrl).toContain(TOKEN2);
  });

  it('non-fatal errors are ignored; other fatal errors -> failed until retry', () => {
    const h = hostSetup();
    const s = toWaiting(h);
    s.msg({ type: 'error', code: 'peer_unavailable', fatal: false });
    s.msg({ type: 'error', code: 'unauthorized', fatal: false });
    expect(h.pairing.getSnapshot().state).toBe('waiting_for_phone');
    s.msg({ type: 'error', code: 'rate_limited', fatal: true });
    expect(h.pairing.getSnapshot().state).toBe('failed');
    expect(h.pairing.getSnapshot().failure?.code).toBe('server_error');
    vi.advanceTimersByTime(60_000);
    expect(h.sockets).toHaveLength(1);
    h.pairing.retry();
    expect(h.sockets).toHaveLength(2);
    expect(h.pairing.getSnapshot().state).toBe('connecting');
  });

  it.each([false, true])(
    'opens a new socket when one stalls and gives up after the setup budget (open=%s)',
    (open) => {
      const h = hostSetup();
      h.pairing.start();
      const first = h.sockets[0]!;
      if (open) first.open();
      expect(h.pairing.getSnapshot().slowStart).toBe(false);
      vi.advanceTimersByTime(HOST_ROOM_TIMEOUT_MS);
      // One socket's limit: retried, not failed, and the page can say the server may be starting.
      expect(first.closed).toBe(true);
      expect(h.pairing.getSnapshot()).toMatchObject({ state: 'connecting', slowStart: true });
      vi.advanceTimersByTime(HOST_SETUP_BUDGET_MS - HOST_ROOM_TIMEOUT_MS);
      expect(h.pairing.getSnapshot()).toMatchObject({
        state: 'failed',
        failure: { code: 'signaling_closed' },
        slowStart: false,
      });
      expect(h.sockets.at(-1)!.closed).toBe(true);
      const count = h.sockets.length;
      expect(count).toBeGreaterThan(2);
      h.pairing.retry();
      const again = h.sockets[count]!;
      again.open();
      again.msg({ type: 'room_created', roomId: 'r2', token: TOKEN2, ttlSeconds: 300 });
      vi.advanceTimersByTime(HOST_SETUP_BUDGET_MS * 2);
      expect(h.pairing.getSnapshot().state).toBe('waiting_for_phone');
      expect(again.closed).toBe(false);
    },
  );

  it('waits for a server that is still starting (room after 25 s)', () => {
    const h = hostSetup();
    h.pairing.start();
    // A sleeping server refuses or holds the first sockets for a while.
    let dropped = 0;
    for (let waited = 0; waited < 25_000; waited += 500) {
      if (h.sockets.length > dropped) {
        h.sockets.at(-1)!.drop();
        dropped = h.sockets.length;
      }
      vi.advanceTimersByTime(500);
    }
    expect(h.pairing.getSnapshot()).toMatchObject({ state: 'connecting', slowStart: true });
    while (h.sockets.length === dropped) vi.advanceTimersByTime(500);
    const s = h.sockets.at(-1)!;
    s.open();
    s.msg({ type: 'room_created', roomId: 'r9', token: TOKEN2, ttlSeconds: 300 });
    expect(h.pairing.getSnapshot()).toMatchObject({ state: 'waiting_for_phone', slowStart: false });
    expect(h.pairing.getSnapshot().cameraUrl).toContain(TOKEN2);
    vi.advanceTimersByTime(HOST_SETUP_BUDGET_MS);
    expect(h.pairing.getSnapshot().state).toBe('waiting_for_phone');
  });

  it('includes backoff in the startup deadline and stops retrying until asked', () => {
    const h = hostSetup();
    h.pairing.start();
    h.sockets[0]!.drop();
    vi.advanceTimersByTime(retryDelayMs(0));
    h.sockets[1]!.drop();
    vi.advanceTimersByTime(HOST_SETUP_BUDGET_MS - retryDelayMs(0));
    expect(h.pairing.getSnapshot().state).toBe('failed');
    expect(h.sockets.at(-1)!.closed).toBe(true);
    const count = h.sockets.length;
    vi.advanceTimersByTime(RETRY_BUDGET_MS);
    expect(h.sockets).toHaveLength(count);
  });

  it('uses the looked-up secure address for the QR code', async () => {
    const h = hostSetup({ resolveOrigin: () => Promise.resolve('https://10.0.0.7:9443') });
    toWaiting(h);
    await vi.waitFor(() => expect(h.pairing.getSnapshot().state).toBe('waiting_for_phone'));
    expect(h.pairing.getSnapshot().cameraUrl).toMatch(/^https:\/\/10\.0\.0\.7:9443\//);
  });

  it('fails with no_secure_address instead of a QR code the phone cannot use', async () => {
    const h = hostSetup({ resolveOrigin: () => Promise.reject(new Error('no address')) });
    const s = toWaiting(h);
    await vi.waitFor(() => expect(h.pairing.getSnapshot().state).toBe('failed'));
    expect(h.pairing.getSnapshot().failure?.code).toBe('no_secure_address');
    expect(h.pairing.getSnapshot().cameraUrl).toBeNull();
    expect(s.closed).toBe(true);
  });

  it('disposal cancels the startup deadline and pending retries', () => {
    const h = hostSetup();
    h.pairing.start();
    h.sockets[0]!.drop();
    h.pairing.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a silent replacement socket is retried automatically after a live room', () => {
    const h = hostSetup();
    toWaiting(h).drop();
    vi.advanceTimersByTime(retryDelayMs(0) + HOST_ROOM_TIMEOUT_MS + retryDelayMs(1));
    expect(h.sockets[1]!.closed).toBe(true);
    expect(h.sockets).toHaveLength(3);
    expect(h.pairing.getSnapshot().state).toBe('connecting');
  });

  it('unexpected signaling close without a direct link reconnects with backoff and a new room', () => {
    const h = hostSetup();
    const s = toWaiting(h);
    s.msg({ type: 'join_requested', requestId: 'req1' });
    s.msg({ type: 'joined', roomId: 'r1', role: 'host' });
    s.drop();
    expect(h.pairing.getSnapshot().state).toBe('connecting');
    expect(h.pairing.getSnapshot().remoteStream).toBeNull();
    expect(h.peers[0]!.disposed).toBe(true);
    expect(h.sockets).toHaveLength(1);
    vi.advanceTimersByTime(1000);
    expect(h.sockets).toHaveLength(2);
    // still down: the next wait is longer
    h.sockets[1]!.drop();
    vi.advanceTimersByTime(1999);
    expect(h.sockets).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(h.sockets).toHaveLength(3);
    h.sockets[2]!.open();
    h.sockets[2]!.msg({ type: 'room_created', roomId: 'r2', token: TOKEN2, ttlSeconds: 300 });
    expect(h.pairing.getSnapshot().state).toBe('waiting_for_phone');
    // the backoff starts over after a good room
    h.sockets[2]!.drop();
    vi.advanceTimersByTime(1000);
    expect(h.sockets).toHaveLength(4);
  });

  it('signaling reconnects stop after the budget -> failed (signaling_closed)', () => {
    const h = hostSetup();
    toWaiting(h);
    h.sockets[0]!.drop();
    for (let i = 0; i < 40 && h.pairing.getSnapshot().state !== 'failed'; i++) {
      h.advance(8000);
      vi.advanceTimersByTime(8000);
      h.sockets.at(-1)!.drop();
    }
    expect(h.pairing.getSnapshot().state).toBe('failed');
    expect(h.pairing.getSnapshot().failure?.code).toBe('signaling_closed');
    const count = h.sockets.length;
    expect(count).toBeGreaterThan(5);
    vi.advanceTimersByTime(60_000);
    expect(h.sockets).toHaveLength(count);
  });

  it('offers voice to every phone, and takes each command of it once', () => {
    const h = hostSetup();
    const got: string[] = [];
    h.pairing.subscribeCommands((m) => got.push(m.command));
    const s = toStreaming(h);
    const offers = () => s.sent.filter((m) => m.type === 'voice_offer').map((m) => ({ ...m }));
    s.msg({ type: 'command', seq: 0, command: 'PAUSE_GAME' }); // nobody asked for it
    h.pairing.offerVoice({ on: true, lang: 'ta' });
    h.pairing.offerVoice({ on: true, lang: 'ta' });
    expect(offers()).toEqual([{ type: 'voice_offer', on: true, lang: 'ta' }]);
    s.msg({ type: 'command', seq: 1, command: 'PAUSE_GAME' });
    s.msg({ type: 'command', seq: 1, command: 'PAUSE_GAME' });
    s.msg({ type: 'command', seq: 0, command: 'GO_HOME' });
    expect(got).toEqual(['PAUSE_GAME']);
    s.msg({ type: 'joined', roomId: 'r1', role: 'host' });
    expect(offers()).toHaveLength(2);
    s.msg({ type: 'command', seq: 0, command: 'GO_HOME' }); // a new phone counts from nought
    h.pairing.offerVoice({ on: false, lang: 'ta' });
    s.msg({ type: 'command', seq: 1, command: 'GO_HOME' });
    expect(got).toEqual(['PAUSE_GAME', 'GO_HOME']);
  });

  describe('the host socket drops while the phone plays', () => {
    const RESUME = 'rrrrrrrrrrrrrrrrrrrrrA';
    const REJOIN = 'jjjjjjjjjjjjjjjjjjjjjQ';
    /** Paired, tracking on the phone, direct link up. */
    function playing() {
      const h = hostSetup({ task: true });
      h.pairing.start();
      const s = h.sockets[0]!;
      s.open();
      s.msg({
        type: 'room_created',
        roomId: 'r1',
        token: TOKEN,
        resume: RESUME,
        ttlSeconds: 300,
      });
      s.msg({ type: 'join_requested', requestId: 'req1', ask: false, linked: false });
      s.msg({ type: 'joined', roomId: 'r1', role: 'host', rejoin: REJOIN });
      h.peers[0]!.events.onState('connected');
      s.msg({ type: 'track_status', task: 'body', state: 'running', hz: 25 });
      const got: string[] = [];
      h.pairing.subscribeTrack((m, via) => got.push(`${m.seq} ${via}`));
      const direct = (seq: number): void =>
        h.peers[0]!.events.onData!(
          JSON.stringify({
            v: PROTOCOL_VERSION,
            type: 'track',
            task: 'body',
            seq,
            t: seq,
            w: 64,
            h: 64,
            ms: 1,
            n: 0,
            wl: false,
            d: '',
          }),
        );
      return { ...h, s, got, direct };
    }

    it('plays on over the direct link and takes its room back', () => {
      const h = playing();
      h.direct(1);
      h.s.drop();
      expect(h.pairing.getSnapshot()).toMatchObject({
        state: 'streaming',
        serverDown: true,
        phoneTracking: { state: 'running' },
      });
      h.direct(2);
      vi.advanceTimersByTime(1000);
      const s2 = h.sockets[1]!;
      s2.open();
      expect(s2.sent).toEqual([{ type: 'resume_room', resume: RESUME }]);
      s2.msg({ type: 'room_resumed', roomId: 'r1', phone: true, ttlSeconds: 300 });
      h.direct(3);
      expect(h.got).toEqual(['1 direct', '2 direct', '3 direct']);
      expect(h.pairing.getSnapshot()).toMatchObject({ state: 'streaming', serverDown: false });
      expect(h.peers).toHaveLength(1);
      expect(h.peers[0]!.disposed).toBe(false);
      // Never anything else in between: the game page saw no gap.
      expect(new Set(h.states.slice(h.states.indexOf('streaming')))).toEqual(
        new Set(['streaming']),
      );
    });

    it('keeps trying for as long as the direct link works, beyond the ordinary budget', () => {
      const h = playing();
      h.s.drop();
      for (let i = 0; i < 40; i++) {
        h.advance(8000);
        vi.advanceTimersByTime(8000);
        h.sockets.at(-1)!.drop();
      }
      expect(h.pairing.getSnapshot()).toMatchObject({ state: 'streaming', serverDown: true });
      // The direct link fails too: now nothing comes from the phone.
      h.peers[0]!.events.onState('failed');
      expect(h.pairing.getSnapshot().state).toBe('connecting');
      const before = h.sockets.length;
      vi.advanceTimersByTime(8000);
      expect(h.sockets.length).toBeGreaterThan(before); // still trying
    });

    it('after a server restart the same phone gets into the new room, without a new link', () => {
      const h = playing();
      h.s.drop();
      vi.advanceTimersByTime(1000);
      const s2 = h.sockets[1]!;
      s2.open();
      s2.msg({ type: 'error', code: 'invalid_token', fatal: false });
      expect(s2.sent.at(-1)).toEqual({ type: 'create_room', rejoin: REJOIN, holdMs: 120_000 });
      s2.msg({
        type: 'room_created',
        roomId: 'r2',
        token: TOKEN2,
        resume: RESUME,
        ttlSeconds: 300,
      });
      expect(h.pairing.getSnapshot().state).toBe('streaming');
      expect(h.pairing.getSnapshot().cameraUrl).toContain(TOKEN2);
      s2.msg({ type: 'join_requested', requestId: 'req2', ask: false, linked: true });
      expect(s2.sent.at(-1)).toMatchObject({ type: 'approve_join', approved: true });
      s2.msg({ type: 'joined', roomId: 'r2', role: 'host', rejoin: REJOIN });
      expect(s2.sent.at(-1)).toEqual({ type: 'track_request', task: 'body' });
      expect(h.peers).toHaveLength(1);
      expect(h.pairing.getSnapshot()).toMatchObject({
        state: 'streaming',
        phoneTracking: { state: 'running' },
      });
    });

    it('a phone that lost its side of the link gets a fresh one', () => {
      const h = playing();
      h.s.msg({ type: 'join_requested', requestId: 'req2', ask: false, linked: false });
      expect(h.peers[0]!.disposed).toBe(true);
      expect(h.pairing.getSnapshot().state).toBe('negotiating');
      h.s.msg({ type: 'joined', roomId: 'r1', role: 'host', rejoin: REJOIN });
      expect(h.peers).toHaveLength(2);
    });

    it('takes the room back without a direct link and starts a new one', () => {
      const h = playing();
      h.peers[0]!.events.onState('failed'); // another network: results come through the server
      h.s.drop();
      expect(h.pairing.getSnapshot()).toMatchObject({ state: 'connecting', serverDown: true });
      vi.advanceTimersByTime(1000);
      h.sockets[1]!.open();
      h.sockets[1]!.msg({ type: 'room_resumed', roomId: 'r1', phone: true, ttlSeconds: 300 });
      expect(h.pairing.getSnapshot()).toMatchObject({
        state: 'negotiating',
        phoneTracking: { state: 'starting' },
      });
      h.sockets[1]!.msg({ type: 'track_status', task: 'body', state: 'running' });
      expect(h.pairing.getSnapshot().state).toBe('streaming');
    });

    it('a phone that left meanwhile: the same QR code again', () => {
      const h = playing();
      h.peers[0]!.events.onState('failed');
      h.s.drop();
      vi.advanceTimersByTime(1000);
      h.sockets[1]!.open();
      h.sockets[1]!.msg({ type: 'room_resumed', roomId: 'r1', phone: false, ttlSeconds: 300 });
      expect(h.pairing.getSnapshot().state).toBe('phone_left');
      expect(h.pairing.getSnapshot().cameraUrl).toContain(TOKEN);
    });

    it('asks about another phone, and refuses it by itself after a minute', () => {
      const h = playing();
      h.s.msg({ type: 'join_requested', requestId: 'x1', ask: true, linked: false });
      expect(h.pairing.getSnapshot()).toMatchObject({ state: 'streaming', joinAsk: true });
      expect(h.s.sent.some((m) => m.type === 'approve_join' && m.requestId === 'x1')).toBe(false);
      h.direct(5);
      expect(h.got).toEqual(['5 direct']); // the game goes on
      h.pairing.refusePhone();
      expect(h.s.sent.at(-1)).toEqual({ type: 'approve_join', requestId: 'x1', approved: false });
      expect(h.pairing.getSnapshot().joinAsk).toBe(false);

      h.s.msg({ type: 'join_requested', requestId: 'x2', ask: true, linked: false });
      vi.advanceTimersByTime(60_000);
      expect(h.s.sent).toContainEqual({
        type: 'approve_join',
        requestId: 'x2',
        approved: false,
      });
      h.s.msg({ type: 'join_requested', requestId: 'x3', ask: true, linked: false });
      h.s.msg({ type: 'join_cancelled', requestId: 'x3' });
      expect(h.pairing.getSnapshot().joinAsk).toBe(false);

      h.s.msg({ type: 'join_requested', requestId: 'x4', ask: true, linked: false });
      h.pairing.allowPhone();
      expect(h.s.sent.at(-1)).toEqual({ type: 'approve_join', requestId: 'x4', approved: true });
      expect(h.peers[0]!.disposed).toBe(true);
      h.direct(6);
      expect(h.got).toEqual(['5 direct']);
    });

    it('measures the round trip to the phone and knows when it was last heard', () => {
      const h = playing();
      const sent: string[] = [];
      (h.peers[0] as unknown as { sendData: (t: string) => boolean }).sendData = (t) => {
        sent.push(t);
        return true;
      };
      vi.advanceTimersByTime(1000);
      const probe = JSON.parse(sent[0]!) as { type: string; nonce: number };
      expect(probe.type).toBe('link_probe');
      h.advance(40);
      h.peers[0]!.events.onData!(
        JSON.stringify({
          v: PROTOCOL_VERSION,
          type: 'link_report',
          nonce: probe.nonce,
          camera: true,
          fps: 29,
        }),
      );
      expect(h.pairing.linkStats()).toMatchObject({
        route: 'direct',
        roundTripMs: 40,
        serverUp: true,
        quietMs: 0,
        phoneCamera: true,
        cameraFps: 29,
      });
      h.advance(2500);
      expect(h.pairing.linkStats().quietMs).toBe(2500);
      h.s.msg({ type: 'link_report', camera: false });
      expect(h.pairing.linkStats()).toMatchObject({ phoneCamera: false, cameraFps: 0, quietMs: 0 });
    });

    it('gives the room up when the game is done with it', () => {
      const h = playing();
      h.pairing.dispose();
      expect(h.s.sent.at(-1)).toEqual({ type: 'leave_room' });
    });
  });

  it('dispose releases the peer and socket, cancels timers, is idempotent and silences listeners', () => {
    const h = hostSetup();
    const s = toStreaming(h);
    h.peers[0]!.events.onState('failed'); // renegotiation pending
    h.pairing.dispose();
    h.pairing.dispose();
    expect(s.closed).toBe(true);
    expect(h.peers[0]!.disposed).toBe(true);
    expect(h.pairing.getSnapshot().state).toBe('closed');
    const before = h.states.length;
    s.msg({ type: 'peer_left', reason: 'disconnected' });
    vi.advanceTimersByTime(60_000);
    expect(h.states.length).toBe(before);
    expect(h.peers).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------

class FakeCamera implements CameraController {
  stopped = false;
  started = 0;
  failWith: CameraError | null = null;
  track = { kind: 'video', readyState: 'live' } as unknown as MediaStreamTrack;
  stream = { getVideoTracks: () => [this.track] } as unknown as MediaStream;
  private running = false;
  async start(): Promise<MediaStream> {
    this.started++;
    if (this.failWith) throw this.failWith;
    this.running = true;
    this.stopped = false;
    return this.stream;
  }
  async switchCamera(): Promise<MediaStream | null> {
    return this.stream;
  }
  async canSwitch(): Promise<boolean> {
    return true;
  }
  getStream(): MediaStream | null {
    return this.running ? this.stream : null;
  }
  stop(): void {
    this.stopped = true;
    this.running = false;
  }
}

type FakeTrack = { readyState: string; muted?: boolean };
/** A fresh track object on every (re)start, like a real getUserMedia call. */
function freshTracks(cam: FakeCamera): FakeTrack[] {
  const made: FakeTrack[] = [cam.track as unknown as FakeTrack];
  const start = cam.start.bind(cam);
  cam.start = async () => {
    const stream = await start();
    const t: FakeTrack = { readyState: 'live', muted: false };
    made.push(t);
    cam.track = t as unknown as MediaStreamTrack;
    return stream;
  };
  return made;
}

class FakeVisibility {
  visible = true;
  private listeners = new Set<() => void>();
  isVisible = (): boolean => this.visible;
  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  set(visible: boolean): void {
    this.visible = visible;
    for (const l of [...this.listeners]) l();
  }
}

function phoneSetup(
  hash: string,
  secure = true,
  failCamera: CameraError | null = null,
  extra: Partial<PhoneSessionDeps> = {},
) {
  const sockets: FakeSignaling[] = [];
  const peers: FakePhonePeer[] = [];
  const cameras: FakeCamera[] = [];
  const visibility = new FakeVisibility();
  const wakeLock = { acquired: 0, released: 0, held: false };
  const url = new URL(`https://host.test/camera${hash === '' ? '' : hash}`);
  // jsdom: really exercise history.replaceState + location.hash
  window.history.replaceState(null, '', url.pathname + url.hash);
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
    cameraFactory: () => {
      const c = new FakeCamera();
      c.failWith = failCamera;
      cameras.push(c);
      return c;
    },
    wakeLock: {
      acquire: () => {
        wakeLock.acquired++;
        wakeLock.held = true;
      },
      release: () => {
        wakeLock.released++;
        wakeLock.held = false;
      },
    },
    visibility,
    isSecureContext: secure,
    ...extra,
  });
  return { session, sockets, peers, cameras, visibility, wakeLock };
}

const tick = (): Promise<void> => vi.advanceTimersByTimeAsync(0).then(() => undefined);

/** Drives a session to `streaming` on its latest socket. */
async function phoneToStreaming(p: ReturnType<typeof phoneSetup>): Promise<FakeSignaling> {
  if (p.session.getSnapshot().state === 'idle') p.session.start();
  const s = p.sockets.at(-1)!;
  s.open();
  s.msg({ type: 'joined', roomId: 'r', role: 'phone' });
  await tick();
  expect(p.session.getSnapshot().state).toBe('streaming');
  return s;
}

describe('phone session', () => {
  it('removes the token fragment immediately and reports no_token when absent', () => {
    const a = phoneSetup(`#token=${TOKEN}`);
    expect(window.location.hash).toBe('');
    expect(window.location.pathname).toBe('/camera');
    expect(a.session.getSnapshot().state).toBe('idle');
    const b = phoneSetup('');
    expect(b.session.getSnapshot().state).toBe('no_token');
    b.session.start();
    expect(b.sockets).toHaveLength(0);
    const c = phoneSetup('#token=bogus');
    expect(window.location.hash).toBe('');
    expect(c.session.getSnapshot().state).toBe('no_token');
  });

  it('sends commands only to a game that wants them', async () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    const seen: boolean[] = [];
    p.session.subscribeVoice((v) => seen.push(v.on));
    expect(p.session.sendCommand({ command: 'PAUSE_GAME' })).toBe(false);
    const s = await phoneToStreaming(p);
    expect(p.session.sendCommand({ command: 'PAUSE_GAME' })).toBe(false);
    s.msg({ type: 'voice_offer', on: true, lang: 'en' });
    expect(p.session.sendCommand({ command: 'PAUSE_GAME' })).toBe(true);
    expect(p.session.sendCommand({ command: 'OPEN_GAME', game: 'cricket' })).toBe(true);
    expect(s.sent.filter((m) => m.type === 'command')).toEqual([
      { type: 'command', seq: 0, command: 'PAUSE_GAME' },
      { type: 'command', seq: 1, command: 'OPEN_GAME', game: 'cricket' },
    ]);
    s.msg({ type: 'peer_left', reason: 'disconnected' });
    expect(p.session.sendCommand({ command: 'PAUSE_GAME' })).toBe(false);
    p.session.stop();
    expect(seen).toEqual([true, false]);
  });

  it('flows connecting -> joining -> starting_camera -> streaming', async () => {
    const p = phoneSetup(`#token=${TOKEN2}`);
    p.session.start();
    expect(p.session.getSnapshot().state).toBe('connecting');
    const s = p.sockets[0]!;
    s.open();
    expect(s.sent).toEqual([{ type: 'join_room', token: TOKEN2 }]);
    expect(p.session.getSnapshot().state).toBe('joining');
    s.msg({ type: 'joined', roomId: 'r', role: 'phone' });
    expect(p.session.getSnapshot().state).toBe('starting_camera');
    await tick();
    expect(p.session.getSnapshot().state).toBe('streaming');
    expect(p.peers[0]!.tracks).toHaveLength(1);
    s.msg({ type: 'offer', sdp: 'o' });
    s.msg({ type: 'ice_candidate', candidate: null });
    expect(p.peers[0]!.received.map((m) => m.type)).toEqual(['offer', 'ice_candidate']);
    expect(p.peers).toHaveLength(1);
    // the link timeout was cancelled by `joined`
    vi.advanceTimersByTime(PHONE_LINK_TIMEOUT_MS * 2);
    expect(p.session.getSnapshot().state).toBe('streaming');
  });

  it('holds the screen wake lock from the moment pairing starts, not only once streaming', () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    expect(p.wakeLock.held).toBe(false);
    p.session.start();
    expect(p.session.getSnapshot().state).toBe('connecting');
    expect(p.wakeLock.held).toBe(true);
    p.session.stop();
    expect(p.wakeLock.held).toBe(false);
  });

  it('a second offer (host renegotiation) gets a fresh peer with the camera track', async () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    const s = await phoneToStreaming(p);
    s.msg({ type: 'offer', sdp: 'o1' });
    s.msg({ type: 'offer', sdp: 'o2' });
    expect(p.peers).toHaveLength(2);
    expect(p.peers[0]!.disposed).toBe(true);
    expect(p.peers[1]!.received[0]).toEqual({ type: 'offer', sdp: 'o2' });
    expect(p.peers[1]!.tracks).toHaveLength(1);
  });

  it.each([
    ['invalid_token', 'invalid_link'],
    ['expired_room', 'expired_room'],
    ['room_full', 'room_full'],
    ['join_rejected', 'rejected'],
  ] as const)('server error %s -> %s is final: no automatic retry', (serverCode, expected) => {
    const p = phoneSetup(`#token=${TOKEN}`);
    p.session.start();
    p.sockets[0]!.open();
    p.sockets[0]!.msg({ type: 'error', code: serverCode, fatal: true });
    const snap = p.session.getSnapshot();
    expect(snap.state).toBe('error');
    expect(snap.error?.code).toBe(expected);
    expect(p.sockets[0]!.closed).toBe(true);
    expect(p.wakeLock.held).toBe(false);
    vi.advanceTimersByTime(RETRY_BUDGET_MS * 2);
    p.visibility.set(false);
    p.visibility.set(true);
    expect(p.sockets).toHaveLength(1);
    expect(p.session.getSnapshot().state).toBe('error');
  });

  it('expired_room and host_left tell the player to scan the new QR code', () => {
    const a = phoneSetup(`#token=${TOKEN}`);
    a.session.start();
    a.sockets[0]!.open();
    a.sockets[0]!.msg({ type: 'error', code: 'expired_room', fatal: true });
    expect(a.session.getSnapshot().error?.message).toContain('Scan the new QR code on the screen');

    const b = phoneSetup(`#token=${TOKEN}`);
    b.session.start();
    b.sockets[0]!.open();
    b.sockets[0]!.msg({ type: 'peer_left', reason: 'room_closed' });
    expect(b.session.getSnapshot().state).toBe('error');
    expect(b.session.getSnapshot().error?.code).toBe('host_left');
    expect(b.session.getSnapshot().error?.message).toContain('Scan the new QR code on the screen');
    vi.advanceTimersByTime(RETRY_BUDGET_MS);
    expect(b.sockets).toHaveLength(1);
  });

  it('camera errors are final, release everything and are not retried', async () => {
    const p = phoneSetup(`#token=${TOKEN}`, true, new CameraError('permission_denied', 'denied'));
    p.session.start();
    p.sockets[0]!.open();
    p.sockets[0]!.msg({ type: 'joined', roomId: 'r', role: 'phone' });
    await tick();
    expect(p.session.getSnapshot().state).toBe('error');
    expect(p.session.getSnapshot().error?.code).toBe('permission_denied');
    expect(p.sockets[0]!.closed).toBe(true);
    expect(p.cameras[0]!.stopped).toBe(true);
    expect(p.wakeLock.held).toBe(false);
    await vi.advanceTimersByTimeAsync(RETRY_BUDGET_MS);
    expect(p.sockets).toHaveLength(1);
    // The fallback: a tap (user gesture) tries again.
    p.session.retry();
    expect(p.sockets).toHaveLength(2);
  });

  it('reports insecure_context without connecting', () => {
    const p = phoneSetup(`#token=${TOKEN}`, false);
    p.session.start();
    expect(p.session.getSnapshot().error?.code).toBe('insecure_context');
    expect(p.sockets).toHaveLength(0);
  });

  it('a dropped socket before the join completes retries by itself with the same token', () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    p.session.start();
    p.sockets[0]!.open();
    expect(p.session.getSnapshot().state).toBe('joining');
    p.sockets[0]!.drop();
    const snap = p.session.getSnapshot();
    expect(snap.state).toBe('reconnecting');
    expect(snap.error?.code).toBe('connection_lost');
    expect(p.wakeLock.held).toBe(true);
    vi.advanceTimersByTime(999);
    expect(p.sockets).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(p.sockets).toHaveLength(2);
    expect(p.session.getSnapshot().state).toBe('connecting');
    p.sockets[1]!.open();
    expect(p.sockets[1]!.sent).toEqual([{ type: 'join_room', token: TOKEN }]);
  });

  it('backs off 1, 2, 4, 8, 8 s between attempts', () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    p.session.start();
    for (const delay of [1000, 2000, 4000, 8000, 8000]) {
      const n = p.sockets.length;
      p.sockets.at(-1)!.drop();
      expect(p.session.getSnapshot().state).toBe('reconnecting');
      vi.advanceTimersByTime(delay - 1);
      expect(p.sockets).toHaveLength(n);
      vi.advanceTimersByTime(1);
      expect(p.sockets).toHaveLength(n + 1);
    }
  });

  it('stops retrying after about two minutes and shows the error with everything released', () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    p.session.start();
    const startedAt = performance.now();
    for (let i = 0; i < 100 && p.session.getSnapshot().state !== 'error'; i++) {
      p.sockets.at(-1)!.drop();
      vi.advanceTimersByTime(8000);
    }
    const snap = p.session.getSnapshot();
    expect(snap.state).toBe('error');
    expect(snap.error?.code).toBe('connection_lost');
    const elapsed = performance.now() - startedAt;
    expect(elapsed).toBeGreaterThanOrEqual(RETRY_BUDGET_MS);
    expect(elapsed).toBeLessThan(RETRY_BUDGET_MS + 20_000);
    expect(p.wakeLock.held).toBe(false);
    const count = p.sockets.length;
    vi.advanceTimersByTime(60_000);
    expect(p.sockets).toHaveLength(count);
    // A manual retry starts over with a full budget.
    p.session.retry();
    expect(p.sockets).toHaveLength(count + 1);
    p.sockets.at(-1)!.drop();
    expect(p.session.getSnapshot().state).toBe('reconnecting');
  });

  it('a socket that never answers is treated as lost and retried', () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    p.session.start();
    p.sockets[0]!.open(); // joined never arrives
    vi.advanceTimersByTime(PHONE_LINK_TIMEOUT_MS);
    expect(p.session.getSnapshot().state).toBe('reconnecting');
    expect(p.sockets[0]!.closed).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(p.sockets).toHaveLength(2);
  });

  it('a drop while streaming keeps the camera and wake lock and rejoins on a fresh peer', async () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    const s = await phoneToStreaming(p);
    s.msg({ type: 'offer', sdp: 'o1' });
    s.drop();
    expect(p.session.getSnapshot().state).toBe('reconnecting');
    expect(p.peers[0]!.disposed).toBe(true);
    expect(p.cameras[0]!.stopped).toBe(false);
    expect(p.session.getLocalStream()).not.toBeNull();
    expect(p.wakeLock.held).toBe(true);

    vi.advanceTimersByTime(1000);
    const s2 = p.sockets[1]!;
    s2.open();
    expect(s2.sent).toEqual([{ type: 'join_room', token: TOKEN }]);
    s2.msg({ type: 'joined', roomId: 'r', role: 'phone' });
    await tick();
    expect(p.session.getSnapshot().state).toBe('streaming');
    expect(p.cameras).toHaveLength(1);
    expect(p.cameras[0]!.started).toBe(1); // no second permission prompt / gesture needed
    expect(p.peers).toHaveLength(2);
    expect(p.peers[1]!.tracks).toHaveLength(1);
    s2.msg({ type: 'offer', sdp: 'o2' });
    expect(p.peers[1]!.received[0]).toEqual({ type: 'offer', sdp: 'o2' });
  });

  describe('the game screen or the server is away for a moment', () => {
    const REJOIN = 'jjjjjjjjjjjjjjjjjjjjjQ';
    async function joined(p: ReturnType<typeof phoneSetup>): Promise<FakeSignaling> {
      p.session.start();
      const s = p.sockets[0]!;
      s.open();
      s.msg({ type: 'joined', roomId: 'r', role: 'phone', rejoin: REJOIN });
      await tick();
      s.msg({ type: 'offer', sdp: 'o1' });
      p.peers[0]!.events.onState('connected');
      return s;
    }

    it('host_left is "coming back" first: camera, link and socket stay', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      const s = await joined(p);
      s.msg({ type: 'peer_left', reason: 'disconnected' });
      expect(p.session.getSnapshot()).toMatchObject({ state: 'streaming', hostAway: true });
      expect(p.peers[0]!.disposed).toBe(false);
      expect(p.cameras[0]!.stopped).toBe(false);
      vi.advanceTimersByTime(60_000);
      expect(p.sockets).toHaveLength(1);
      s.msg({ type: 'peer_back' });
      expect(p.session.getSnapshot()).toMatchObject({ state: 'streaming', error: null });
      expect(p.session.getSnapshot().hostAway).toBeUndefined();
      s.msg({ type: 'peer_left', reason: 'room_closed' });
      expect(p.session.getSnapshot().error?.code).toBe('host_left');
      expect(p.cameras[0]!.stopped).toBe(true);
    });

    it('keeps the direct link while its own socket is opened again, and says so', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      (await joined(p)).drop();
      expect(p.session.getSnapshot().state).toBe('reconnecting');
      expect(p.peers[0]!.disposed).toBe(false);
      vi.advanceTimersByTime(1000);
      const s2 = p.sockets[1]!;
      s2.open();
      expect(s2.sent).toEqual([{ type: 'join_room', token: TOKEN, rejoin: REJOIN, linked: true }]);
      s2.msg({ type: 'joined', roomId: 'r', role: 'phone', rejoin: REJOIN });
      await tick();
      expect(p.session.getSnapshot().state).toBe('streaming');
      expect(p.peers).toHaveLength(1);
      expect(p.cameras[0]!.started).toBe(1);
    });

    it('the server started again and the game is not back yet: it keeps asking, then gets in', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      (await joined(p)).drop();
      vi.advanceTimersByTime(1000);
      p.sockets[1]!.open();
      p.sockets[1]!.msg({ type: 'error', code: 'invalid_token', fatal: true });
      expect(p.session.getSnapshot()).toMatchObject({
        state: 'reconnecting',
        error: { code: 'host_away' },
      });
      vi.advanceTimersByTime(2000);
      expect(p.sockets).toHaveLength(3);
      p.sockets[2]!.open();
      p.sockets[2]!.msg({ type: 'joined', roomId: 'r2', role: 'phone', rejoin: REJOIN });
      await tick();
      expect(p.session.getSnapshot().state).toBe('streaming');
    });

    it('a game that never comes back ends with "scan the new QR code"', async () => {
      let t = 0;
      const p = phoneSetup(`#token=${TOKEN}`, true, null, { now: () => t });
      (await joined(p)).drop();
      p.peers[0]!.events.onState('failed');
      for (let i = 0; i < 40 && p.session.getSnapshot().state !== 'error'; i++) {
        t += 8000;
        vi.advanceTimersByTime(8000);
        const s = p.sockets.at(-1)!;
        s.open();
        s.msg({ type: 'error', code: 'invalid_token', fatal: true });
      }
      expect(p.session.getSnapshot()).toMatchObject({
        state: 'error',
        error: { code: 'host_left' },
      });
      expect(p.cameras[0]!.stopped).toBe(true);
    });

    it('a page that was opened again still knows its secret', () => {
      const saved: string[] = [];
      const p = phoneSetup(`#token=${TOKEN}`, true, null, {
        rejoinStore: { load: () => REJOIN, save: (s) => saved.push(s) },
      });
      p.session.start();
      p.sockets[0]!.open();
      expect(p.sockets[0]!.sent).toEqual([{ type: 'join_room', token: TOKEN, rejoin: REJOIN }]);
      p.sockets[0]!.msg({ type: 'joined', roomId: 'r', role: 'phone', rejoin: TOKEN2 });
      expect(saved).toEqual([TOKEN2]);
      const broken = phoneSetup(`#token=${TOKEN}`, true, null, {
        rejoinStore: { load: () => 'nonsense', save: () => undefined },
      });
      broken.session.start();
      broken.sockets[0]!.open();
      expect(broken.sockets[0]!.sent).toEqual([{ type: 'join_room', token: TOKEN }]);
    });

    it('waits while somebody at the screen decides', () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      p.session.start();
      const s = p.sockets[0]!;
      s.open();
      s.msg({ type: 'join_waiting' });
      expect(p.session.getSnapshot()).toMatchObject({ state: 'joining', needsAllow: true });
      vi.advanceTimersByTime(60_000);
      expect(p.sockets).toHaveLength(1);
      s.msg({ type: 'error', code: 'join_rejected', fatal: true });
      expect(p.session.getSnapshot().error?.code).toBe('rejected');
    });

    it('answers probes the way they came from, and tells at once that its camera stopped', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      const s = await joined(p);
      s.msg({ type: 'link_probe', nonce: 3 });
      expect(s.sent.at(-1)).toEqual({ type: 'link_report', nonce: 3, camera: true });
      p.cameras[0]!.failWith = new CameraError('permission_denied', 'no');
      (p.cameras[0]!.track as unknown as FakeTrack).readyState = 'ended';
      p.visibility.set(true);
      await tick();
      expect(p.session.getSnapshot().state).toBe('camera_paused');
      expect(s.sent.at(-1)).toEqual({ type: 'link_report', camera: false });
    });

    it('asks whether the server is there when the game falls silent, and on a new network', async () => {
      let t = 0;
      let online = (): void => undefined;
      const p = phoneSetup(`#token=${TOKEN}`, true, null, {
        now: () => t,
        onOnline: (l) => {
          online = l;
          return () => undefined;
        },
      });
      const s = await joined(p);
      const check = vi.fn();
      (s as unknown as { check: () => void }).check = check;
      t += 3000;
      vi.advanceTimersByTime(2000);
      expect(check).not.toHaveBeenCalled();
      t += 2000;
      vi.advanceTimersByTime(2000);
      expect(check).toHaveBeenCalledTimes(1);
      online();
      expect(check).toHaveBeenCalledTimes(2);
    });

    it('Stop tells the game that this phone is not coming back', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      const s = await joined(p);
      p.session.stop();
      expect(s.sent.at(-1)).toEqual({ type: 'leave_room' });
    });

    it('a camera switched while the socket was down reaches the game afterwards', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      const s = await joined(p);
      const cam = p.cameras[0]!;
      const next = { kind: 'video', readyState: 'live' } as unknown as MediaStreamTrack;
      let open: () => void = () => undefined;
      cam.switchCamera = () =>
        new Promise((resolve) => {
          open = () => {
            cam.track = next;
            resolve(cam.stream);
          };
        });
      const switching = p.session.switchCamera();
      s.drop();
      open();
      await switching;
      expect(p.peers[0]!.tracks.at(-1)).toBe(next);
    });
  });

  it('ICE failure is transient too; a connected peer restores the full retry budget', async () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    await phoneToStreaming(p);
    p.peers[0]!.events.onState('failed');
    expect(p.session.getSnapshot().state).toBe('reconnecting');
    expect(p.session.getSnapshot().error?.code).toBe('connection_failed');
    expect(p.cameras[0]!.stopped).toBe(false);
    vi.advanceTimersByTime(1000);
    await phoneToStreaming(p);
    p.sockets.at(-1)!.drop();
    vi.advanceTimersByTime(2000); // second failure in a row: 2 s
    expect(p.sockets).toHaveLength(3);
    await phoneToStreaming(p);
    p.peers.at(-1)!.events.onState('connected');
    p.sockets.at(-1)!.drop();
    vi.advanceTimersByTime(1000); // back to 1 s
    expect(p.sockets).toHaveLength(4);
  });

  it('retries immediately when the page becomes visible again', () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    p.session.start();
    p.sockets[0]!.drop();
    p.sockets.at(-1); // reconnecting, 1 s timer pending
    vi.advanceTimersByTime(1000);
    p.sockets[1]!.drop(); // 2 s timer pending
    expect(p.sockets).toHaveLength(2);
    p.visibility.set(false);
    expect(p.sockets).toHaveLength(2);
    p.visibility.set(true);
    expect(p.sockets).toHaveLength(3);
    expect(p.session.getSnapshot().state).toBe('connecting');
    // the cancelled timer does not open another socket
    vi.advanceTimersByTime(8000);
    expect(p.sockets).toHaveLength(3);
  });

  it('does not burn attempts while the page is hidden; resumes when it is visible', () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    p.session.start();
    p.visibility.set(false);
    p.sockets[0]!.drop();
    vi.advanceTimersByTime(10 * 60_000); // phone locked for ten minutes
    expect(p.sockets).toHaveLength(1);
    expect(p.session.getSnapshot().state).toBe('reconnecting');
    p.visibility.set(true);
    expect(p.sockets).toHaveLength(2);
    // and the budget is fresh, so a further failure is retried, not final
    p.sockets[1]!.drop();
    expect(p.session.getSnapshot().state).toBe('reconnecting');
  });

  it('becoming visible after the retries ran out starts again', () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    p.session.start();
    for (let i = 0; i < 100 && p.session.getSnapshot().state !== 'error'; i++) {
      p.sockets.at(-1)!.drop();
      vi.advanceTimersByTime(8000);
    }
    expect(p.session.getSnapshot().state).toBe('error');
    const count = p.sockets.length;
    p.visibility.set(false);
    p.visibility.set(true);
    expect(p.sockets).toHaveLength(count + 1);
  });

  it('restarts a camera the OS ended while the page was hidden', async () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    await phoneToStreaming(p);
    const made = freshTracks(p.cameras[0]!); // a restart gives a new, live track
    made[0]!.readyState = 'ended';
    p.visibility.set(false);
    p.visibility.set(true);
    await tick();
    expect(p.cameras[0]!.started).toBe(2);
    expect(p.session.getSnapshot().state).toBe('streaming');
    expect(p.sockets).toHaveLength(1);
    expect(p.peers[0]!.tracks).toHaveLength(2);
  });

  it('stop releases camera, peer and socket; retry reconnects with the same token', async () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    await phoneToStreaming(p);
    p.session.stop();
    expect(p.session.getSnapshot().state).toBe('stopped');
    expect(p.cameras[0]!.stopped).toBe(true);
    expect(p.sockets[0]!.closed).toBe(true);
    expect(p.peers[0]!.disposed).toBe(true);
    vi.advanceTimersByTime(RETRY_BUDGET_MS);
    p.visibility.set(false);
    p.visibility.set(true);
    expect(p.sockets).toHaveLength(1); // stopped on purpose: nothing reconnects by itself
    p.session.retry();
    expect(p.sockets).toHaveLength(2);
    p.sockets[1]!.open();
    expect(p.sockets[1]!.sent).toEqual([{ type: 'join_room', token: TOKEN }]);
  });

  it('stop during a pending retry cancels it; dispose detaches from visibility', () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    p.session.start();
    p.sockets[0]!.drop();
    p.session.stop();
    vi.advanceTimersByTime(60_000);
    expect(p.sockets).toHaveLength(1);

    const q = phoneSetup(`#token=${TOKEN}`);
    q.session.start();
    q.sockets[0]!.drop();
    q.session.dispose();
    q.visibility.set(false);
    q.visibility.set(true);
    vi.advanceTimersByTime(60_000);
    expect(q.sockets).toHaveLength(1);
    expect(q.session.getSnapshot().state).toBe('stopped');
  });

  it('stale async camera completion after stop does not resurrect the session', async () => {
    const p = phoneSetup(`#token=${TOKEN}`);
    p.session.start();
    p.sockets[0]!.open();
    p.sockets[0]!.msg({ type: 'joined', roomId: 'r', role: 'phone' });
    p.session.stop();
    await tick();
    expect(p.session.getSnapshot().state).toBe('stopped');
  });
  describe('screen-lock recovery', () => {
    it('an ended track is replaced as soon as the page is visible again and swapped into the same peer', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      await phoneToStreaming(p);
      const made = freshTracks(p.cameras[0]!);
      p.visibility.set(false); // screen locked
      made[0]!.readyState = 'ended'; // the OS stops the capture
      await tick();
      expect(p.cameras[0]!.started).toBe(1); // nothing happens while hidden
      p.visibility.set(true);
      await tick();
      expect(p.cameras[0]!.started).toBe(2);
      expect(p.session.getSnapshot().state).toBe('streaming');
      expect(p.peers).toHaveLength(1); // same link, same peer
      expect(p.peers[0]!.tracks.at(-1)).toBe(made[1]);
      expect(p.sockets).toHaveLength(1);
      expect(p.wakeLock.held).toBe(true);
    });

    it('a track that is muted on return gets a moment to recover before it is replaced', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      await phoneToStreaming(p);
      const made = freshTracks(p.cameras[0]!);
      p.visibility.set(false);
      made[0]!.muted = true;
      p.visibility.set(true);
      await vi.advanceTimersByTimeAsync(CAMERA_UNMUTE_WAIT_MS - 100);
      expect(p.cameras[0]!.started).toBe(1);
      await vi.advanceTimersByTimeAsync(200);
      expect(p.cameras[0]!.started).toBe(2);
      expect(p.session.getSnapshot().state).toBe('streaming');
      expect(p.peers[0]!.tracks.at(-1)).toBe(made[1]);
    });

    it('a track that unmutes by itself is left alone', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      await phoneToStreaming(p);
      const track = p.cameras[0]!.track as unknown as FakeTrack;
      p.visibility.set(false);
      track.muted = true;
      p.visibility.set(true);
      await vi.advanceTimersByTimeAsync(500);
      track.muted = false;
      await vi.advanceTimersByTimeAsync(CAMERA_UNMUTE_WAIT_MS * 3);
      expect(p.cameras[0]!.started).toBe(1);
      expect(p.session.getSnapshot().state).toBe('streaming');
    });

    it('a restart that needs a user gesture keeps the link and asks for one tap', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      await phoneToStreaming(p);
      const cam = p.cameras[0]!;
      const made = freshTracks(cam);
      p.visibility.set(false);
      made[0]!.readyState = 'ended';
      cam.failWith = new CameraError('permission_denied', 'Camera permission was denied.');
      p.visibility.set(true);
      await tick();
      expect(p.session.getSnapshot()).toMatchObject({
        state: 'camera_paused',
        error: { code: 'permission_denied' },
      });
      // Nothing was torn down: same socket, same peer, the wake lock is still held.
      expect(p.sockets).toHaveLength(1);
      expect(p.sockets[0]!.closed).toBe(false);
      expect(p.peers[0]!.disposed).toBe(false);
      expect(p.wakeLock.held).toBe(true);
      expect(cam.stopped).toBe(false);

      // The tap.
      cam.failWith = null;
      p.session.resumeCamera();
      await tick();
      expect(p.session.getSnapshot().state).toBe('streaming');
      expect(p.peers).toHaveLength(1);
      expect(p.peers[0]!.tracks.at(-1)).toBe(made.at(-1));
      expect(p.sockets).toHaveLength(1);
    });

    it('camera_paused tries again by itself when the page comes back; resumeCamera elsewhere is a no-op', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      await phoneToStreaming(p);
      const cam = p.cameras[0]!;
      p.session.resumeCamera(); // streaming: ignored
      await tick();
      expect(cam.started).toBe(1);
      const made = freshTracks(cam);
      made[0]!.readyState = 'ended';
      cam.failWith = new CameraError('unknown', 'The camera is in use by another app.');
      p.visibility.set(false);
      p.visibility.set(true);
      await tick();
      expect(p.session.getSnapshot().state).toBe('camera_paused');
      cam.failWith = null; // the other app let go of the camera
      p.visibility.set(false);
      p.visibility.set(true);
      await tick();
      expect(p.session.getSnapshot().state).toBe('streaming');
      expect(p.peers[0]!.tracks.at(-1)).toBe(made.at(-1));
    });

    it('a capture that stays muted after restarts ends in camera_paused, not in a restart loop', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      await phoneToStreaming(p);
      const cam = p.cameras[0]!;
      (cam.track as unknown as FakeTrack).muted = true; // the fake keeps one (muted) track object
      p.visibility.set(false);
      p.visibility.set(true);
      await vi.advanceTimersByTimeAsync(CAMERA_UNMUTE_WAIT_MS * (CAMERA_AUTO_RESTART_MAX + 3));
      expect(cam.started).toBe(1 + CAMERA_AUTO_RESTART_MAX);
      expect(p.session.getSnapshot().state).toBe('camera_paused');
      await vi.advanceTimersByTimeAsync(60_000);
      expect(cam.started).toBe(1 + CAMERA_AUTO_RESTART_MAX);
      // It recovers by itself if the track unmutes and the page is looked at again.
      (cam.track as unknown as FakeTrack).muted = false;
      p.visibility.set(false);
      p.visibility.set(true);
      expect(p.session.getSnapshot().state).toBe('streaming');
    });

    it('the socket dropping while the camera is paused still reconnects; the tap then streams', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      await phoneToStreaming(p);
      const cam = p.cameras[0]!;
      (cam.track as unknown as FakeTrack).readyState = 'ended';
      cam.failWith = new CameraError('permission_denied', 'Camera permission was denied.');
      p.visibility.set(false);
      p.visibility.set(true);
      await tick();
      expect(p.session.getSnapshot().state).toBe('camera_paused');
      p.sockets[0]!.drop();
      expect(p.session.getSnapshot().state).toBe('reconnecting');
      vi.advanceTimersByTime(retryDelayMs(0));
      const s2 = p.sockets[1]!;
      s2.open();
      s2.msg({ type: 'joined', roomId: 'r', role: 'phone' });
      await tick();
      expect(p.session.getSnapshot().state).toBe('camera_paused'); // joined, camera still needs the tap
      cam.failWith = null;
      (cam.track as unknown as FakeTrack).readyState = 'live';
      p.session.resumeCamera();
      await tick();
      expect(p.session.getSnapshot().state).toBe('streaming');
      expect(p.peers.at(-1)!.tracks.length).toBeGreaterThan(0);
    });

    it('a camera that keeps giving ended tracks ends in camera_paused, not in a restart loop', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      await phoneToStreaming(p);
      const cam = p.cameras[0]!;
      (cam.track as unknown as FakeTrack).readyState = 'ended'; // the fake hands the same dead track out again
      p.visibility.set(false);
      p.visibility.set(true);
      await vi.advanceTimersByTimeAsync(10_000);
      expect(cam.started).toBe(1 + CAMERA_AUTO_RESTART_MAX);
      expect(p.session.getSnapshot().state).toBe('camera_paused');
      expect(p.sockets).toHaveLength(1);
    });

    it('a first camera start that fails is still a final error (no camera_paused)', async () => {
      const p = phoneSetup(
        `#token=${TOKEN}`,
        true,
        new CameraError('permission_denied', 'Camera permission was denied.'),
      );
      p.session.start();
      p.sockets[0]!.open();
      p.sockets[0]!.msg({ type: 'joined', roomId: 'r', role: 'phone' });
      await tick();
      expect(p.session.getSnapshot()).toMatchObject({
        state: 'error',
        error: { code: 'permission_denied' },
      });
    });

    it('concurrent restarts share one camera start', async () => {
      const p = phoneSetup(`#token=${TOKEN}`);
      await phoneToStreaming(p);
      freshTracks(p.cameras[0]!)[0]!.readyState = 'ended';
      p.visibility.set(false);
      p.visibility.set(true);
      p.visibility.set(false);
      p.visibility.set(true);
      await tick();
      expect(p.cameras[0]!.started).toBe(2);
      expect(p.session.getSnapshot().state).toBe('streaming');
    });
  });
});
