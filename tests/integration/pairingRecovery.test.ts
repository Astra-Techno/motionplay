/** Both ends of a pairing against the real server, with the direct link and the camera faked. */
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import WebSocket from 'ws';
import { SIGNALING_PATH, TOKEN_FRAGMENT_KEY } from '../../packages/shared/src/index';
import { loadConfig } from '../../apps/server/src/config';
import { createServer, type RunningServer } from '../../apps/server/src/index';
import type { PeerEvents } from '../../packages/game-kit/src/transport/peer';
import { SignalingClient, type SocketLike } from '../../packages/game-kit/src/transport/signaling';
import {
  createHostPairing,
  createPhoneSession,
  type HostPairing,
  type PhoneSession,
} from '../../packages/game-kit/src/transport/session';

const webDist = mkdtempSync(path.join(tmpdir(), 'mp-web-'));
writeFileSync(path.join(webDist, 'index.html'), '<!doctype html>');

let server: RunningServer;
const closers: (() => void)[] = [];
afterEach(async () => {
  closers.splice(0).forEach((c) => c());
  await server.close();
});

async function boot(port = 0): Promise<void> {
  const config = loadConfig({ PORT: String(port) }, { useDotEnv: false });
  server = await createServer(config, { logLine: () => undefined, webDist }).start();
}

/** One end's sockets, so that a test can cut them. */
function signaling(port: number): { factory: () => SignalingClient; cut: () => void } {
  let last: WebSocket | null = null;
  return {
    factory: () =>
      new SignalingClient({
        url: `ws://127.0.0.1:${port}${SIGNALING_PATH}`,
        socketFactory: (url) => {
          last = new WebSocket(url, { origin: 'http://localhost:5180' });
          last.on('error', () => undefined);
          return last as unknown as SocketLike;
        },
      }),
    cut: () => last?.terminate(),
  };
}

/** Peers that find each other by the offer's number, like two devices on one network. */
function network() {
  const hosts = new Map<string, PeerEvents>();
  let made = 0;
  const host = (events: PeerEvents) => {
    const id = `offer-${++made}`;
    let other: PeerEvents | null = null;
    hosts.set(id, events);
    return {
      start: async () => events.onSignal({ type: 'offer', sdp: id }),
      handleSignal: async (s: { type: string }) => {
        if (s.type === 'answer') events.onState('connected');
      },
      sendData: (text: string) => (other ? (other.onData?.(text), true) : false),
      meet: (e: PeerEvents) => (other = e),
      dispose: () => hosts.delete(id),
    };
  };
  const phone = (events: PeerEvents) => {
    let id = '';
    return {
      setTrack: async () => undefined,
      handleSignal: async (s: { type: string; sdp?: string }) => {
        if (s.type !== 'offer') return;
        id = s.sdp!;
        events.onSignal({ type: 'answer', sdp: 'answer' });
        events.onState('connected');
      },
      sendData: (text: string) => {
        const to = hosts.get(id);
        to?.onData?.(text);
        return to !== undefined;
      },
      dispose: () => undefined,
    };
  };
  return { host, phone, links: () => made };
}

function phoneOn(url: string, sockets: () => SignalingClient, net: ReturnType<typeof network>) {
  const track = { readyState: 'live', muted: false } as unknown as MediaStreamTrack;
  const stream = { getVideoTracks: () => [track] } as unknown as MediaStream;
  let on = false;
  const { hash, pathname, search } = new URL(url);
  const session = createPhoneSession({
    signalingFactory: sockets,
    peerFactory: net.phone,
    cameraFactory: () => ({
      start: async () => ((on = true), stream),
      switchCamera: async () => null,
      canSwitch: async () => false,
      getStream: () => (on ? stream : null),
      stop: () => (on = false),
    }),
    location: { hash, pathname, search },
    history: { state: null, replaceState: () => undefined },
    visibility: { isVisible: () => true, subscribe: () => () => undefined },
    isSecureContext: true,
  });
  closers.push(() => session.dispose());
  session.start();
  return session;
}

async function until(ok: () => boolean, ms = 12_000): Promise<void> {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) throw new Error('timeout waiting');
    await new Promise((r) => setTimeout(r, 10));
  }
}

async function paired() {
  await boot();
  const net = network();
  const tv = signaling(server.port);
  const mobile = signaling(server.port);
  const host = createHostPairing({
    signalingFactory: tv.factory,
    peerFactory: net.host,
    origin: 'https://game.test',
  });
  closers.push(() => host.dispose());
  host.start();
  await until(() => host.getSnapshot().cameraUrl !== null);
  const url = host.getSnapshot().cameraUrl!;
  const phone = phoneOn(url, mobile.factory, net);
  await until(() => bothStream(host, phone));
  return { host, phone, tv, mobile, net, url, port: server.port };
}
const bothStream = (h: HostPairing, p: PhoneSession): boolean =>
  h.getSnapshot().state === 'streaming' && p.getSnapshot().state === 'streaming';

it('the game screen loses its socket: nobody scans, the link never stops', async () => {
  const { host, phone, tv, net } = await paired();
  const seen = new Set<string>();
  host.subscribe((s) => seen.add(s.state));
  tv.cut();
  await until(() => host.getSnapshot().serverDown);
  await until(() => phone.getSnapshot().hostAway === true);
  await until(() => !host.getSnapshot().serverDown && !phone.getSnapshot().hostAway);
  expect(bothStream(host, phone)).toBe(true);
  expect(seen).toEqual(new Set(['streaming']));
  expect(net.links()).toBe(1);
});

it('the phone loses its socket: it is known and gets in by itself', async () => {
  const { host, phone, mobile } = await paired();
  mobile.cut();
  await until(() => host.getSnapshot().state === 'phone_left');
  await until(() => bothStream(host, phone));
});

it('the server starts again: a new room, the same phone, no scan and no gap in the link', async () => {
  const { host, phone, net, url, port } = await paired();
  const seen = new Set<string>();
  host.subscribe((s) => seen.add(s.state));
  await server.close();
  await until(() => host.getSnapshot().serverDown);
  await boot(port);
  await until(
    () => !host.getSnapshot().serverDown && phone.getSnapshot().state === 'streaming',
    20_000,
  );
  await until(() => host.linkStats().serverUp && host.getSnapshot().expiresAtMs === null);
  expect(seen).toEqual(new Set(['streaming']));
  expect(net.links()).toBe(1);
  expect(host.getSnapshot().cameraUrl).not.toBe(url); // a new room with a new code

  // Somebody who kept the old code cannot get in, nor take the phone's place.
  const stranger = phoneOn(url, signaling(port).factory, net);
  await until(() => stranger.getSnapshot().state === 'error');
  expect(stranger.getSnapshot().error?.code).toBe('invalid_link');
  expect(bothStream(host, phone)).toBe(true);
}, 30_000);

it('a second phone gets in only when somebody at the screen allows it', async () => {
  const { host, phone, net, url, port } = await paired();
  expect(url).toContain(`${TOKEN_FRAGMENT_KEY}=`);
  const other = phoneOn(url, signaling(port).factory, net);
  await until(() => host.getSnapshot().joinAsk && other.getSnapshot().needsAllow === true);
  expect(bothStream(host, phone)).toBe(true);
  host.refusePhone();
  await until(() => other.getSnapshot().error?.code === 'rejected');
  other.retry();
  await until(() => host.getSnapshot().joinAsk);
  host.allowPhone();
  await until(() => bothStream(host, other) && phone.getSnapshot().state === 'error');
  expect(phone.getSnapshot().error?.code).toBe('room_full');
});
