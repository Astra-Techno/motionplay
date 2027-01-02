import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PROTOCOL_VERSION, type ServerMessage } from '../../packages/shared/src/index';
import type { PeerEvents, PeerOptions } from '../../packages/game-kit/src/transport/peer';
import {
  RETRY_BUDGET_MS,
  createHostPairing,
  type HostPairingDeps,
} from '../../packages/game-kit/src/transport/session';
import { pairingStatusWords } from '../../packages/game-kit/src/transport/pairingWords';
import type {
  ClientOutbound,
  SignalingChannel,
  SignalingCloseInfo,
  SignalingEvent,
  SignalingEventMap,
} from '../../packages/game-kit/src/transport/signaling';

const TOKEN = 'abcdefghijklmnopqrstuA';

class FakeSignaling implements SignalingChannel {
  sent: ClientOutbound[] = [];
  closed = false;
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
  on<E extends SignalingEvent>(e: E, fn: (p: SignalingEventMap[E]) => void): () => void {
    this.l[e].add(fn as (p: never) => void);
    return () => this.l[e].delete(fn as (p: never) => void);
  }
  close(): void {
    this.closed = true;
  }
  open(): void {
    for (const fn of [...this.l.open]) (fn as (x: undefined) => void)(undefined);
  }
  msg(m: Record<string, unknown>): void {
    const message = { v: PROTOCOL_VERSION, ...m } as ServerMessage;
    for (const fn of [...this.l.message]) (fn as (x: ServerMessage) => void)(message);
  }
  drop(): void {
    const info = { code: 1006, local: false, reason: 'network' } satisfies SignalingCloseInfo;
    for (const fn of [...this.l.close]) (fn as (x: SignalingCloseInfo) => void)(info);
  }
}

function hostSetup(extra: Partial<HostPairingDeps> = {}) {
  const sockets: FakeSignaling[] = [];
  const peers: {
    events: PeerEvents;
    options?: PeerOptions;
    sentData: string[];
    disposed: boolean;
  }[] = [];
  let t = 1000;
  let visible = true;
  const visibilityListeners = new Set<() => void>();
  const onlineListeners = new Set<() => void>();
  const pairing = createHostPairing({
    signalingFactory: () => {
      const s = new FakeSignaling();
      sockets.push(s);
      return s;
    },
    peerFactory: (events: PeerEvents, options?: PeerOptions) => {
      const record = { events, options, sentData: [] as string[], disposed: false };
      peers.push(record);
      return {
        start: async () => events.onSignal({ type: 'offer', sdp: 'o' }),
        handleSignal: async () => undefined,
        sendData: (text: string) => {
          record.sentData.push(text);
          return true;
        },
        dispose: () => {
          record.disposed = true;
        },
      };
    },
    origin: 'https://play.example.test',
    now: () => t,
    visibility: {
      isVisible: () => visible,
      subscribe: (fn) => {
        visibilityListeners.add(fn);
        return () => visibilityListeners.delete(fn);
      },
    },
    online: {
      subscribe: (fn) => {
        onlineListeners.add(fn);
        return () => onlineListeners.delete(fn);
      },
    },
    ...extra,
  });
  return {
    pairing,
    sockets,
    peers,
    advance: (ms: number) => (t += ms),
    wake: () => {
      visible = true;
      for (const fn of [...visibilityListeners]) fn();
    },
    online: () => {
      for (const fn of [...onlineListeners]) fn();
    },
  };
}

function toWaiting(h: ReturnType<typeof hostSetup>): FakeSignaling {
  h.pairing.start();
  const s = h.sockets[0]!;
  s.open();
  s.msg({ type: 'room_created', roomId: 'r1', token: TOKEN, ttlSeconds: 300 });
  return s;
}

function joinPhone(s: FakeSignaling): void {
  s.msg({ type: 'join_requested', requestId: 'req1' });
  s.msg({ type: 'joined', roomId: 'r1', role: 'host' });
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('tv pairing: moves only, no video', () => {
  it('opens a data-only peer (no video); streaming starts when the phone tracks', () => {
    const h = hostSetup({ movesOnly: true });
    const s = toWaiting(h);
    expect(h.pairing.getSnapshot().state).toBe('waiting_for_phone');
    joinPhone(s);
    expect(h.peers).toHaveLength(1);
    expect(h.peers[0]!.options).toEqual({ dataOnly: true }); // no video m-line can flow
    expect(s.sent.filter((m) => m.type === 'offer')).toHaveLength(1);
    expect(s.sent.at(-1)).toEqual({ type: 'track_request', task: 'body' });
    expect(h.pairing.getSnapshot().state).toBe('negotiating');

    s.msg({ type: 'track_status', task: 'body', state: 'running', hz: 24 });
    const snap = h.pairing.getSnapshot();
    expect(snap.state).toBe('streaming');
    expect(snap.remoteStream).toBeNull();
    expect(snap.phoneTracking.state).toBe('running');
    h.pairing.dispose();
  });

  it('a phone that cannot track fails clearly, and retry asks it again in the same room', () => {
    const h = hostSetup({ movesOnly: true });
    const s = toWaiting(h);
    joinPhone(s);
    s.msg({
      type: 'track_status',
      task: 'body',
      state: 'unavailable',
      reason: 'too_slow',
    });
    let snap = h.pairing.getSnapshot();
    expect(snap.state).toBe('failed');
    expect(snap.failure?.code).toBe('tracking_unavailable');
    expect(h.peers.every((p) => p.options?.dataOnly)).toBe(true); // still no video fallback
    expect(s.closed).toBe(false); // room and phone kept

    h.pairing.retry();
    expect(s.sent.slice(-2)).toEqual([
      { type: 'track_request', task: 'off' },
      { type: 'track_request', task: 'body' },
    ]);
    expect(h.pairing.getSnapshot().state).toBe('negotiating');
    s.msg({ type: 'track_status', task: 'body', state: 'running', hz: 20 });
    snap = h.pairing.getSnapshot();
    expect(snap.state).toBe('streaming');
    h.pairing.dispose();
  });

  it('refuses a later switch to video-only', () => {
    const h = hostSetup({ movesOnly: true });
    const s = toWaiting(h);
    joinPhone(s);
    const before = s.sent.length;
    h.pairing.requestTracking(null);
    expect(s.sent.length).toBe(before);
    h.pairing.dispose();
  });

  it('the phone rejoining after leaving is approved again, still moves only', () => {
    const h = hostSetup({ movesOnly: true });
    const s = toWaiting(h);
    joinPhone(s);
    s.msg({ type: 'track_status', task: 'body', state: 'running', hz: 24 });
    s.msg({ type: 'peer_left', reason: 'disconnected' });
    expect(h.pairing.getSnapshot().state).toBe('phone_left');
    expect(h.pairing.getSnapshot().cameraUrl).toContain(TOKEN);

    joinPhone(s);
    expect(h.peers.at(-1)!.options).toEqual({ dataOnly: true });
    expect(s.sent.at(-1)).toEqual({ type: 'track_request', task: 'body' });
    s.msg({ type: 'track_status', task: 'body', state: 'running', hz: 24 });
    expect(h.pairing.getSnapshot().state).toBe('streaming');
    h.pairing.dispose();
  });
});

describe('tv pairing: same-WiFi local first, relay fallback', () => {
  const trackMsg = (seq: number) => ({
    type: 'track',
    task: 'body',
    seq,
    t: 100 + seq * 33,
    w: 640,
    h: 480,
    ms: 10,
    n: 0,
    wl: 0,
    d: '',
  });

  it('direct channel open reads local; ping measures round-trip', () => {
    const h = hostSetup({ movesOnly: true });
    const s = toWaiting(h);
    joinPhone(s);
    s.msg({ type: 'track_status', task: 'body', state: 'running', hz: 24 });
    const peer = h.peers[0]!;
    peer.events.onDataChannel?.(true);
    expect(h.pairing.getSnapshot().link.mode).toBe('local');
    // A ping went out at once; the phone echoes it 12 ms later.
    expect(peer.sentData).toHaveLength(1);
    const ping = JSON.parse(peer.sentData[0]!) as { type: string; id: number };
    expect(ping.type).toBe('mp_ping');
    h.advance(12);
    peer.events.onData?.(JSON.stringify({ type: 'mp_pong', id: ping.id }));
    h.advance(1100);
    peer.events.onDataChannel?.(true); // force republish after throttle window
    expect(h.pairing.getSnapshot().link.rttMs).toBeCloseTo(12);
    h.pairing.dispose();
  });

  it('local failure falls back to relay, keeps streaming, retries local in 15 s', () => {
    const h = hostSetup({ movesOnly: true });
    const s = toWaiting(h);
    joinPhone(s);
    s.msg({ type: 'track_status', task: 'body', state: 'running', hz: 24 });
    h.peers[0]!.events.onState('failed');
    let snap = h.pairing.getSnapshot();
    expect(snap.state).toBe('streaming'); // relay carries play
    expect(snap.failure).toBeNull();
    // Relayed landmarks still arrive and read as internet.
    const routes: string[] = [];
    h.pairing.subscribeTrack((_m, via) => routes.push(via));
    s.msg(trackMsg(1));
    expect(routes).toEqual(['server']);
    h.advance(1100);
    s.msg(trackMsg(2));
    expect(h.pairing.getSnapshot().link.mode).toBe('internet');
    // Background upgrade attempt after 15 s: a fresh data-only offer.
    vi.advanceTimersByTime(15_000);
    expect(h.peers).toHaveLength(2);
    expect(h.peers[1]!.options).toEqual({ dataOnly: true });
    snap = h.pairing.getSnapshot();
    expect(snap.state).toBe('streaming');
    h.pairing.dispose();
  });
});

describe('tv pairing: sleep, wake and reconnect', () => {
  it('waking retries at once instead of waiting out the backoff', () => {
    const h = hostSetup({ movesOnly: true });
    const s = toWaiting(h);
    s.drop();
    expect(h.pairing.getSnapshot().state).toBe('connecting');
    expect(h.sockets).toHaveLength(1); // backoff pending
    h.wake();
    expect(h.sockets).toHaveLength(2); // reconnected immediately, new room next
    h.pairing.dispose();
  });

  it('the network coming back also retries at once', () => {
    const h = hostSetup({ movesOnly: true });
    const s = toWaiting(h);
    s.drop();
    h.online();
    expect(h.sockets).toHaveLength(2);
    h.pairing.dispose();
  });

  it('a sleep longer than the retry budget does not give up on waking', () => {
    const h = hostSetup({ movesOnly: true });
    const s = toWaiting(h);
    s.drop(); // first failure; reconnect scheduled
    h.advance(RETRY_BUDGET_MS + 10 * 60_000); // TV asleep for ten minutes
    vi.runOnlyPendingTimers(); // the frozen timer finally fires: new socket
    const s2 = h.sockets.at(-1)!;
    s2.drop(); // ...and it fails at once (network still settling)
    // Without the sleep-gap reset this would be failed/signaling_closed.
    expect(h.pairing.getSnapshot().state).toBe('connecting');
    h.pairing.dispose();
  });

  it('waking revives a pairing that had already given up', () => {
    const h = hostSetup({ movesOnly: true });
    const s = toWaiting(h);
    s.drop();
    h.advance(RETRY_BUDGET_MS + 1000);
    // Burn the budget: each scheduled reconnect fails again.
    for (let i = 0; i < 40 && h.pairing.getSnapshot().state !== 'failed'; i++) {
      vi.runOnlyPendingTimers();
      h.sockets.at(-1)?.drop();
      h.advance(9000);
    }
    expect(h.pairing.getSnapshot().state).toBe('failed');
    expect(h.pairing.getSnapshot().failure?.code).toBe('signaling_closed');
    const before = h.sockets.length;
    h.wake();
    expect(h.sockets.length).toBe(before + 1);
    expect(h.pairing.getSnapshot().state).toBe('connecting');
    h.pairing.dispose();
  });
});

describe('pairing words', () => {
  it('says waiting, connected and lost clearly in English and Tamil', () => {
    expect(pairingStatusWords('waiting_for_phone', 'en')).toBe('Waiting for your phone');
    expect(pairingStatusWords('negotiating', 'en')).toBe('Phone connected');
    expect(pairingStatusWords('phone_left', 'en')).toContain('Scan the code again');
    expect(pairingStatusWords('streaming', 'en', { phoneTracks: true })).toContain('tracking');
    for (const state of [
      'waiting_for_phone',
      'negotiating',
      'phone_left',
      'reconnecting',
    ] as const) {
      const ta = pairingStatusWords(state, 'ta');
      expect(ta.length).toBeGreaterThan(0);
      expect(ta).not.toBe(pairingStatusWords(state, 'en'));
    }
    expect(pairingStatusWords('connecting', 'ta', { slowStart: true })).not.toBe(
      pairingStatusWords('connecting', 'ta'),
    );
  });
});
