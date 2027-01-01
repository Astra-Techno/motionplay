// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import {
  HEARTBEAT_INTERVAL_MS,
  HEARTBEAT_TIMEOUT_MS,
  PROTOCOL_VERSION,
} from '../../packages/shared/src/index';
import {
  CameraCapture,
  CameraError,
  mapCameraError,
} from '../../packages/game-kit/src/transport/camera';
import {
  CHECK_TIMEOUT_MS,
  SignalingClient,
  defaultSignalingUrl,
  type SocketLike,
} from '../../packages/game-kit/src/transport/signaling';

class FakeSocket implements SocketLike {
  readyState = 0;
  onopen: SocketLike['onopen'] = null;
  onmessage: SocketLike['onmessage'] = null;
  onclose: SocketLike['onclose'] = null;
  onerror: SocketLike['onerror'] = null;
  sent: string[] = [];
  closes = 0;
  send(d: string): void {
    this.sent.push(d);
  }
  close(): void {
    this.closes++;
    this.readyState = 3;
  }
  open(): void {
    this.readyState = 1;
    this.onopen?.({});
  }
}

function setup() {
  const socket = new FakeSocket();
  let t = 0;
  let tickFn: (() => void) | null = null;
  const client = new SignalingClient({
    url: 'ws://x/ws',
    socketFactory: () => socket,
    now: () => t,
    setInterval: (fn) => {
      tickFn = fn;
      return 1;
    },
    clearInterval: () => {
      tickFn = null;
    },
  });
  return { socket, client, advance: (ms: number) => (t += ms), tick: () => tickFn?.() };
}

describe('SignalingClient', () => {
  it('builds ws/wss URLs from the page origin', () => {
    expect(defaultSignalingUrl({ protocol: 'https:', host: 'a:1' })).toBe('wss://a:1/ws');
    expect(defaultSignalingUrl({ protocol: 'http:', host: 'localhost:2' })).toBe(
      'ws://localhost:2/ws',
    );
  });

  it('sends versioned messages, parses inbound, drops malformed frames', () => {
    const { socket, client } = setup();
    const got: unknown[] = [];
    client.on('message', (m) => got.push(m));
    client.connect();
    socket.open();
    expect(client.send({ type: 'create_room' })).toBe(true);
    expect(JSON.parse(socket.sent[0]!)).toEqual({ v: PROTOCOL_VERSION, type: 'create_room' });
    socket.onmessage?.({ data: 'not json' });
    socket.onmessage?.({
      data: JSON.stringify({ v: PROTOCOL_VERSION, type: 'peer_left', reason: 'left' }),
    });
    expect(got).toEqual([{ v: PROTOCOL_VERSION, type: 'peer_left', reason: 'left' }]);
    // A server of another version: said once and plainly, instead of endless silence.
    socket.onmessage?.({ data: JSON.stringify({ v: PROTOCOL_VERSION + 1, type: 'whatever' }) });
    expect(got.at(-1)).toMatchObject({ type: 'error', code: 'version_mismatch', fatal: true });
  });

  it('answers server pings, heartbeats, and times out a silent socket', () => {
    const { socket, client, advance, tick } = setup();
    const closes: unknown[] = [];
    client.on('close', (c) => closes.push(c));
    client.connect();
    socket.open();
    advance(HEARTBEAT_INTERVAL_MS);
    tick();
    expect(JSON.parse(socket.sent.at(-1)!).type).toBe('ping');
    socket.onmessage?.({ data: JSON.stringify({ v: PROTOCOL_VERSION, type: 'ping', nonce: 4 }) });
    expect(JSON.parse(socket.sent.at(-1)!)).toEqual({
      v: PROTOCOL_VERSION,
      type: 'pong',
      nonce: 4,
    });
    advance(HEARTBEAT_TIMEOUT_MS + 1);
    tick();
    expect(closes).toEqual([{ code: 4000, local: true, reason: 'timeout' }]);
  });

  it('measures the round trip, and gives up a socket that does not answer a check', () => {
    vi.useFakeTimers();
    try {
      const { socket, client, advance } = setup();
      const closes: unknown[] = [];
      client.on('close', (c) => closes.push(c));
      client.connect();
      socket.open();
      expect(client.getRoundTripMs()).toBeNull();
      advance(1000);
      client.check();
      const ping = JSON.parse(socket.sent.at(-1)!) as { type: string; nonce: number };
      expect(ping.type).toBe('ping');
      advance(35);
      socket.onmessage?.({
        data: JSON.stringify({ v: PROTOCOL_VERSION, type: 'pong', nonce: ping.nonce }),
      });
      expect(client.getRoundTripMs()).toBe(35);
      vi.advanceTimersByTime(CHECK_TIMEOUT_MS);
      expect(closes).toEqual([]);

      advance(1000);
      client.check();
      const asked = socket.sent.length;
      client.check(); // one at a time
      expect(socket.sent).toHaveLength(asked);
      vi.advanceTimersByTime(CHECK_TIMEOUT_MS);
      expect(closes).toEqual([{ code: 4000, local: true, reason: 'timeout' }]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('detects remote close and explicit close emits once', () => {
    const a = setup();
    const closes: { local: boolean }[] = [];
    a.client.on('close', (c) => closes.push(c));
    a.client.connect();
    a.socket.open();
    a.socket.onclose?.({ code: 1006 });
    expect(closes).toEqual([{ code: 1006, local: false, reason: 'network' }]);

    const b = setup();
    const closesB: { local: boolean }[] = [];
    b.client.on('close', (c) => closesB.push(c));
    b.client.connect();
    b.socket.open();
    b.client.close();
    b.client.close();
    expect(closesB).toHaveLength(1);
    expect(closesB[0]!.local).toBe(true);
    expect(b.client.send({ type: 'create_room' })).toBe(false);
  });
});

const two = [
  { kind: 'videoinput', deviceId: 'a' },
  { kind: 'videoinput', deviceId: 'b' },
] as MediaDeviceInfo[];
function track() {
  return { stop: vi.fn(), getSettings: () => ({ deviceId: 'a' }) };
}
const named = (name: string): Error => Object.assign(new Error(name), { name });

describe('camera', () => {
  it('maps errors', () => {
    expect(mapCameraError(named('NotAllowedError'), true).code).toBe('permission_denied');
    expect(mapCameraError(named('NotFoundError'), true).code).toBe('no_camera');
    expect(mapCameraError(named('NotAllowedError'), false).code).toBe('insecure_context');
    expect(mapCameraError(named('Weird'), true).code).toBe('unknown');
  });

  it('requests video only, falls back on OverconstrainedError, stops all tracks', async () => {
    const t = track();
    const gum = vi
      .fn()
      .mockRejectedValueOnce(named('OverconstrainedError'))
      .mockResolvedValueOnce({ getTracks: () => [t], getVideoTracks: () => [t] });
    const cam = new CameraCapture({
      mediaDevices: { getUserMedia: gum, enumerateDevices: async () => [] },
      isSecureContext: true,
      wakeLock: undefined,
    });
    await cam.start();
    expect(gum.mock.calls[0]![0]).toMatchObject({
      audio: false,
      video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 30 } },
    });
    expect(gum.mock.calls[1]![0]).toEqual({ audio: false, video: true });
    cam.stop();
    expect(t.stop).toHaveBeenCalled();
    expect(cam.getStream()).toBeNull();
  });

  it('switchCamera stops the old track before opening the next', async () => {
    const order: string[] = [];
    const t1 = { stop: () => order.push('stop1'), getSettings: () => ({ deviceId: 'a' }) };
    const t2 = { stop: () => order.push('stop2'), getSettings: () => ({ deviceId: 'b' }) };
    const mk = (t: typeof t1) => ({ getTracks: () => [t], getVideoTracks: () => [t] });
    const gum = vi.fn(async (c: MediaStreamConstraints) => {
      order.push(`gum:${JSON.stringify((c.video as MediaTrackConstraints).deviceId ?? 'first')}`);
      return mk(order.length === 1 ? t1 : t2);
    });
    const cam = new CameraCapture({
      mediaDevices: {
        getUserMedia: gum as unknown as MediaDevices['getUserMedia'],
        enumerateDevices: async () =>
          [
            { kind: 'videoinput', deviceId: 'a' },
            { kind: 'videoinput', deviceId: 'b' },
          ] as MediaDeviceInfo[],
      },
      isSecureContext: true,
      wakeLock: undefined,
    });
    await cam.start();
    expect(await cam.canSwitch()).toBe(true);
    await cam.switchCamera();
    expect(order).toEqual(['gum:"first"', 'stop1', 'gum:{"exact":"b"}']);
  });

  it('gets the old camera back on a new track when the next one does not open', async () => {
    const mk = (id: string) => {
      const t = { ...track(), getSettings: () => ({ deviceId: id }) };
      return { getTracks: () => [t], getVideoTracks: () => [t] } as unknown as MediaStream;
    };
    const back = mk('a');
    const gum = vi
      .fn()
      .mockResolvedValueOnce(mk('a'))
      .mockRejectedValueOnce(named('NotReadableError'))
      .mockResolvedValueOnce(back);
    const cam = new CameraCapture({
      mediaDevices: { getUserMedia: gum, enumerateDevices: async () => two },
      isSecureContext: true,
      wakeLock: undefined,
    });
    await cam.start();
    expect(await cam.switchCamera()).toBe(back); // the page has to show and send this one
  });

  it('no camera stays on after stop, whatever the order of events', async () => {
    // Every order of start, switch, stop and of the browser handing cameras over late or never.
    const settle = async (): Promise<void> => {
      for (let i = 0; i < 12; i++) await Promise.resolve();
    };
    let seed = 7;
    const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let run = 0; run < 300; run++) {
      const on = new Set<object>();
      const waiting: (() => void)[] = [];
      const open = (): Promise<MediaStream> =>
        new Promise((resolve, reject) => {
          waiting.push(() => {
            if (random() < 0.2) return reject(named('NotReadableError'));
            const t = { getSettings: () => ({ deviceId: 'a' }), stop: () => on.delete(t) };
            on.add(t);
            resolve({
              getTracks: () => [t],
              getVideoTracks: () => [t],
            } as unknown as MediaStream);
          });
        });
      const cam = new CameraCapture({
        mediaDevices: { getUserMedia: open, enumerateDevices: async () => two },
        isSecureContext: true,
        wakeLock: undefined,
      });
      for (let step = 0; step < 12; step++) {
        const r = random();
        if (r < 0.25) void cam.start().catch(() => undefined);
        else if (r < 0.5) void cam.switchCamera().catch(() => undefined);
        else if (r < 0.65) cam.stop();
        else waiting.splice(Math.floor(random() * waiting.length), 1)[0]?.();
        if (random() < 0.7) await settle();
      }
      cam.stop();
      await settle();
      while (waiting.length > 0) {
        waiting.shift()!();
        await settle();
      }
      expect(on.size).toBe(0);
      expect(cam.getStream()).toBeNull();
    }
  });

  it('insecure context and missing mediaDevices', async () => {
    await expect(new CameraCapture({ isSecureContext: false }).start()).rejects.toMatchObject({
      code: 'insecure_context',
    });
    await expect(
      new CameraCapture({ isSecureContext: true, mediaDevices: undefined }).start(),
    ).rejects.toBeInstanceOf(CameraError);
  });

  it('wake lock is optional and released on stop', async () => {
    const release = vi.fn(async () => undefined);
    const t = track();
    const cam = new CameraCapture({
      mediaDevices: {
        getUserMedia: async () =>
          ({ getTracks: () => [t], getVideoTracks: () => [t] }) as unknown as MediaStream,
        enumerateDevices: async () => [],
      },
      isSecureContext: true,
      wakeLock: { request: async () => ({ release }) },
    });
    await cam.start();
    await new Promise((r) => setTimeout(r, 0));
    cam.stop();
    expect(release).toHaveBeenCalled();
  });
});
