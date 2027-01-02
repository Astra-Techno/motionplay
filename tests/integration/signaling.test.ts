import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import {
  ROOM_TOKEN_REGEX,
  SIGNALING_PATH,
  encodeMessage,
  type ServerMessage,
  PROTOCOL_VERSION,
} from '../../packages/shared/src/index';
import { loadConfig } from '../../apps/server/src/config';
import { createServer, type RunningServer, type ServerOptions } from '../../apps/server/src/index';

const webDist = mkdtempSync(path.join(tmpdir(), 'mp-web-'));
writeFileSync(path.join(webDist, 'index.html'), '<!doctype html><title>spa</title>');

let server: RunningServer;
let logs: string[];
const clients: Client[] = [];

class Client {
  readonly messages: ServerMessage[] = [];
  closeCode: number | undefined;
  private waiters: Array<() => void> = [];
  constructor(readonly ws: WebSocket) {
    ws.on('message', (d: Buffer) => {
      this.messages.push(JSON.parse(d.toString('utf8')) as ServerMessage);
      this.waiters.splice(0).forEach((w) => w());
    });
    ws.on('close', (code) => {
      this.closeCode = code;
      this.waiters.splice(0).forEach((w) => w());
    });
    ws.on('error', () => undefined);
    clients.push(this);
  }
  send(msg: Parameters<typeof encodeMessage>[0]): void {
    this.ws.send(encodeMessage(msg));
  }
  raw(text: string): void {
    this.ws.send(text);
  }
  private async until(pred: () => boolean, ms = 3000): Promise<void> {
    const deadline = Date.now() + ms;
    while (!pred()) {
      const left = deadline - Date.now();
      if (left <= 0) throw new Error('timeout waiting');
      await new Promise<void>((resolve) => {
        const t = setTimeout(resolve, left);
        this.waiters.push(() => {
          clearTimeout(t);
          resolve();
        });
      });
    }
  }
  async next<T extends ServerMessage['type']>(
    type: T,
  ): Promise<Extract<ServerMessage, { type: T }>> {
    let found: ServerMessage | undefined;
    await this.until(() => {
      const i = this.messages.findIndex((m) => m.type === type);
      if (i >= 0) found = this.messages.splice(i, 1)[0];
      return found !== undefined;
    });
    return found as Extract<ServerMessage, { type: T }>;
  }
  async nextError(code: string): Promise<Extract<ServerMessage, { type: 'error' }>> {
    const e = await this.next('error');
    expect(e.code).toBe(code);
    return e;
  }
  async closed(): Promise<number> {
    await this.until(() => this.closeCode !== undefined);
    return this.closeCode as number;
  }
  async noMessage(ms = 150): Promise<void> {
    await new Promise((r) => setTimeout(r, ms));
    expect(this.messages).toEqual([]);
  }
}

async function connect(origin: string | undefined = `http://localhost:5180`): Promise<Client> {
  const ws = new WebSocket(
    `ws://127.0.0.1:${server.port}${SIGNALING_PATH}`,
    origin ? { origin } : {},
  );
  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', reject);
  });
  return new Client(ws);
}

async function boot(options: ServerOptions = {}, env: Record<string, string> = {}): Promise<void> {
  const config = loadConfig({ PORT: '0', ...env }, { useDotEnv: false });
  server = await createServer(config, {
    logLine: (l) => logs.push(l),
    webDist,
    sweepIntervalMs: 30,
    ...options,
  }).start();
}

async function pair(): Promise<{
  host: Client;
  phone: Client;
  token: string;
  /** The host's and the phone's own secrets for coming back. */
  resume: string;
  rejoin: string;
}> {
  const host = await connect();
  host.send({ type: 'create_room' });
  const created = await host.next('room_created');
  const phone = await connect();
  phone.send({ type: 'join_room', token: created.token });
  const req = await host.next('join_requested');
  host.send({ type: 'approve_join', requestId: req.requestId, approved: true });
  await host.next('joined');
  const { rejoin } = await phone.next('joined');
  return { host, phone, token: created.token, resume: created.resume, rejoin };
}

beforeEach(() => {
  logs = [];
});
afterEach(async () => {
  for (const c of clients.splice(0)) c.ws.terminate();
  await server.close();
});

describe('signaling server', () => {
  it('creates a room with a valid token', async () => {
    await boot();
    const host = await connect();
    host.send({ type: 'create_room' });
    const created = await host.next('room_created');
    expect(created.token).toMatch(ROOM_TOKEN_REGEX);
    expect(created.ttlSeconds).toBe(300);
  });

  it('pairs phone and host with approval and answers ping', async () => {
    await boot();
    const { host, phone } = await pair();
    expect(host).toBeDefined();
    phone.send({ type: 'ping', nonce: 7 });
    expect(await phone.next('pong')).toMatchObject({ nonce: 7 });
  });

  it('routes offer, answer and ice only in allowed directions', async () => {
    await boot();
    const { host, phone } = await pair();
    host.send({ type: 'offer', sdp: 'v=0 offer' });
    expect((await phone.next('offer')).sdp).toBe('v=0 offer');
    phone.send({ type: 'answer', sdp: 'v=0 answer' });
    expect((await host.next('answer')).sdp).toBe('v=0 answer');
    host.send({
      type: 'ice_candidate',
      candidate: { candidate: 'candidate:1 1 udp 1 1.1.1.1 1 typ host' },
    });
    phone.send({ type: 'ice_candidate', candidate: null });
    expect((await phone.next('ice_candidate')).candidate?.candidate).toContain('candidate:1');
    expect((await host.next('ice_candidate')).candidate).toBeNull();

    phone.send({ type: 'offer', sdp: 'v=0 bad' });
    await phone.nextError('unauthorized');
    host.send({ type: 'answer', sdp: 'v=0 bad' });
    await host.nextError('unauthorized');
    await host.noMessage();
  });

  it('relays phone tracking only from the phone to the host, and requests only from the host', async () => {
    await boot();
    const { host, phone } = await pair();
    host.send({ type: 'track_request', task: 'body' });
    expect((await phone.next('track_request')).task).toBe('body');
    phone.send({ type: 'track_status', task: 'body', state: 'running', hz: 24 });
    expect((await host.next('track_status')).state).toBe('running');
    phone.send({
      type: 'track',
      task: 'body',
      seq: 0,
      t: 1000,
      w: 640,
      h: 480,
      ms: 20,
      n: 0,
      wl: false,
      d: '',
    });
    expect((await host.next('track')).seq).toBe(0);

    phone.send({ type: 'track_request', task: 'hand' });
    await phone.nextError('unauthorized');
    host.send({ type: 'track_status', task: 'body', state: 'running' });
    await host.nextError('unauthorized');
    host.send({
      type: 'track',
      task: 'body',
      seq: 1,
      t: 1,
      w: 1,
      h: 1,
      ms: 0,
      n: 0,
      wl: false,
      d: '',
    });
    await host.nextError('unauthorized');
    await phone.noMessage();
  });

  it('relays a spoken command only from the phone of the room, and only as a name', async () => {
    await boot();
    const { host, phone } = await pair();
    const other = await pair();
    host.send({ type: 'voice_offer', on: true, lang: 'ta' });
    expect(await phone.next('voice_offer')).toMatchObject({ on: true, lang: 'ta' });
    phone.send({ type: 'command', seq: 0, command: 'OPEN_GAME', game: 'cricket' });
    expect(await host.next('command')).toMatchObject({ command: 'OPEN_GAME', game: 'cricket' });
    host.send({ type: 'command', seq: 0, command: 'GO_HOME' });
    await host.nextError('unauthorized');
    phone.send({ type: 'voice_offer', on: true, lang: 'en' });
    await phone.nextError('unauthorized');
    // Words or anything else beside the name are refused as a whole.
    phone.send({ type: 'command', seq: 1, command: 'GO_HOME', words: 'go home' } as never);
    await phone.nextError('bad_message');
    phone.send({ type: 'command', seq: 1, command: 'please go home' });
    await phone.nextError('bad_message');
    await host.noMessage();
    await other.host.noMessage();
  });

  it('drops tracking results over their own budget quietly, without closing the socket', async () => {
    await boot({ trackRateLimit: { refillPerSecond: 1, burst: 3 } });
    const { host, phone } = await pair();
    for (let seq = 0; seq < 12; seq++) {
      phone.send({
        type: 'track',
        task: 'body',
        seq,
        t: seq,
        w: 640,
        h: 480,
        ms: 5,
        n: 0,
        wl: false,
        d: '',
      });
    }
    await new Promise((r) => setTimeout(r, 200));
    const relayed = host.messages.filter((m) => m.type === 'track');
    expect(relayed.length).toBeGreaterThanOrEqual(3);
    expect(relayed.length).toBeLessThan(12);
    expect(phone.messages.some((m) => m.type === 'error')).toBe(false);
    // ordinary messages still work
    host.send({ type: 'offer', sdp: 'v=0 offer' });
    expect((await phone.next('offer')).sdp).toBe('v=0 offer');
  });

  it('does not relay tracking before the phone is approved', async () => {
    await boot();
    const host = await connect();
    host.send({ type: 'create_room' });
    const { token } = await host.next('room_created');
    host.send({ type: 'track_request', task: 'body' });
    await host.nextError('unauthorized');
    const phone = await connect();
    phone.send({ type: 'join_room', token });
    await host.next('join_requested');
    phone.send({ type: 'track_status', task: 'body', state: 'starting' });
    await phone.nextError('unauthorized');
    await host.noMessage();
  });

  it('rejects relay before approval', async () => {
    await boot();
    const host = await connect();
    host.send({ type: 'create_room' });
    const { token } = await host.next('room_created');
    host.send({ type: 'offer', sdp: 'v=0 early' });
    await host.nextError('unauthorized');
    const phone = await connect();
    phone.send({ type: 'join_room', token });
    await host.next('join_requested');
    phone.send({ type: 'answer', sdp: 'v=0 early' });
    await phone.nextError('unauthorized');
    host.send({ type: 'offer', sdp: 'v=0 early' });
    await host.nextError('unauthorized');
    await phone.noMessage();
  });

  it('handles rejection, second phone, duplicate role and bad tokens', async () => {
    await boot();
    const host = await connect();
    host.send({ type: 'create_room' });
    const { token } = await host.next('room_created');
    host.send({ type: 'create_room' });
    await host.nextError('duplicate_role');

    const p1 = await connect();
    p1.send({ type: 'join_room', token });
    const req = await host.next('join_requested');
    host.send({ type: 'approve_join', requestId: req.requestId, approved: false });
    await p1.nextError('join_rejected');
    await p1.closed();

    const p3 = await connect();
    p3.send({ type: 'join_room', token: 'A'.repeat(22) });
    await p3.nextError('invalid_token');
    const p4 = await connect();
    p4.send({ type: 'join_room', token: 'not-a-token' });
    await p4.nextError('bad_message');
  });

  it('the same phone on a new socket replaces its old one: still one phone per room', async () => {
    await boot();
    const { host, phone: stale, token, rejoin } = await pair();

    // The same phone coming back while its old socket still looks alive to the server.
    const fresh = await connect();
    fresh.send({ type: 'join_room', token, rejoin });
    expect((await stale.nextError('room_full')).fatal).toBe(true);
    await stale.closed();
    const req = await host.next('join_requested');
    expect(req).toMatchObject({ ask: false, linked: false });

    // Unpaired again until the host approves the new connection: nothing is relayed yet.
    host.send({ type: 'offer', sdp: 'v=0 early' });
    await host.nextError('unauthorized');
    await fresh.noMessage();

    host.send({ type: 'approve_join', requestId: req.requestId, approved: true });
    await host.next('joined');
    await fresh.next('joined');
    host.send({ type: 'offer', sdp: 'v=0 again' });
    expect((await fresh.next('offer')).sdp).toBe('v=0 again');
    await stale.noMessage();

    // The replaced socket's close must not disturb the new pairing.
    await new Promise((r) => setTimeout(r, 100));
    fresh.send({ type: 'answer', sdp: 'v=0 answer' });
    expect((await host.next('answer')).sdp).toBe('v=0 answer');
    await host.noMessage();

    // A wrong token never replaces anyone.
    const stranger = await connect();
    stranger.send({ type: 'join_room', token: 'A'.repeat(22) });
    await stranger.nextError('invalid_token');
    await fresh.noMessage();
  });

  it('a phone that dropped rejoins the same room with the same token', async () => {
    await boot();
    const { host, phone, token } = await pair();
    phone.ws.terminate();
    expect((await host.next('peer_left')).reason).toBe('disconnected');
    const back = await connect();
    back.send({ type: 'join_room', token });
    const req = await host.next('join_requested');
    host.send({ type: 'approve_join', requestId: req.requestId, approved: true });
    await host.next('joined');
    await back.next('joined');
    host.send({ type: 'offer', sdp: 'v=0 rejoin' });
    expect((await back.next('offer')).sdp).toBe('v=0 rejoin');
  });

  it('expires unpaired rooms', async () => {
    await boot({}, { ROOM_TTL_SECONDS: '1' });
    const host = await connect();
    host.send({ type: 'create_room' });
    const created = await host.next('room_created');
    const e = await host.nextError('expired_room');
    expect(e.fatal).toBe(true);
    await host.closed();
    const phone = await connect();
    phone.send({ type: 'join_room', token: created.token });
    await phone.nextError('invalid_token');
  });

  it('survives bad JSON, wrong version, unknown type and oversized frames', async () => {
    await boot();
    const c = await connect();
    c.raw('{nope');
    await c.nextError('bad_message');
    c.raw(JSON.stringify({ v: PROTOCOL_VERSION + 1, type: 'create_room' }));
    await c.nextError('version_mismatch');
    c.raw(JSON.stringify({ v: PROTOCOL_VERSION, type: 'hax' }));
    await c.nextError('bad_message');
    c.ws.send(Buffer.from([1, 2, 3]));
    await c.nextError('bad_message');
    const big = await connect();
    big.raw('x'.repeat(70 * 1024));
    expect(await big.closed()).toBe(1009);
    c.send({ type: 'create_room' });
    await c.next('room_created');
  });

  it('rejects upgrades with a foreign Origin', async () => {
    await boot();
    await expect(connect('https://evil.example')).rejects.toThrow(/403/);
  });

  it('rejects missing Origin', async () => {
    await boot();
    const ws = new WebSocket(`ws://127.0.0.1:${server.port}${SIGNALING_PATH}`);
    await expect(
      new Promise((_, reject) => {
        ws.once('error', reject);
        ws.once('open', () => undefined);
      }),
    ).rejects.toThrow(/403/);
  });

  it('rate limits and closes on sustained abuse', async () => {
    await boot({ rateLimit: { refillPerSecond: 1, burst: 5, maxViolations: 5 } });
    const c = await connect();
    for (let i = 0; i < 40; i++) c.send({ type: 'pong' });
    await c.nextError('rate_limited');
    await c.closed();
  });

  it('caps connections per IP', async () => {
    await boot({ maxConnectionsPerIp: 2 });
    await connect();
    await connect();
    await expect(connect()).rejects.toThrow(/429/);
  });

  it('another phone is asked about while one is there, and turned away or let in', async () => {
    await boot();
    const { host, phone, token, rejoin } = await pair();
    const stranger = await connect();
    stranger.send({ type: 'join_room', token });
    const req = await host.next('join_requested');
    expect(req.ask).toBe(true);
    await stranger.next('join_waiting');
    // Nothing changes for the phone that plays, and the stranger reaches nobody.
    host.send({ type: 'offer', sdp: 'v=0 one' });
    expect((await phone.next('offer')).sdp).toBe('v=0 one');
    stranger.send({ type: 'track_status', task: 'body', state: 'running' });
    await stranger.nextError('unauthorized');
    await host.noMessage();
    host.send({ type: 'approve_join', requestId: req.requestId, approved: false });
    expect((await stranger.nextError('join_rejected')).fatal).toBe(true);
    await phone.noMessage();

    const other = await connect();
    other.send({ type: 'join_room', token });
    const second = await host.next('join_requested');
    await other.next('join_waiting');
    host.send({ type: 'approve_join', requestId: second.requestId, approved: true });
    await phone.nextError('room_full');
    const joined = await other.next('joined');
    expect(joined.rejoin).not.toBe(rejoin);
    // Now the first phone is the stranger.
    const back = await connect();
    back.send({ type: 'join_room', token, rejoin });
    await host.next('joined');
    expect((await host.next('join_requested')).ask).toBe(true);
  });

  it('holds the place of a phone that dropped, not of one that was stopped', async () => {
    await boot({ phoneHoldMs: 300 });
    const a = await pair();
    a.phone.ws.terminate();
    await a.host.next('peer_left');
    const early = await connect();
    early.send({ type: 'join_room', token: a.token });
    const asked = await a.host.next('join_requested');
    expect(asked.ask).toBe(true);
    early.ws.close();
    expect((await a.host.next('join_cancelled')).requestId).toBe(asked.requestId);
    // Its own phone needs nobody's word.
    const own = await connect();
    own.send({ type: 'join_room', token: a.token, rejoin: a.rejoin });
    expect((await a.host.next('join_requested')).ask).toBe(false);
    own.ws.close();
    await a.host.next('join_cancelled');
    await new Promise((r) => setTimeout(r, 350));
    const late = await connect();
    late.send({ type: 'join_room', token: a.token });
    expect((await a.host.next('join_requested')).ask).toBe(false);

    const b = await pair();
    b.phone.send({ type: 'leave_room' });
    expect((await b.host.next('peer_left')).reason).toBe('left');
    await b.phone.closed();
    const next = await connect();
    next.send({ type: 'join_room', token: b.token });
    expect((await b.host.next('join_requested')).ask).toBe(false);
  });

  it('keeps the room of a host that dropped: the phone stays in it', async () => {
    await boot();
    const { host, phone, resume } = await pair();
    host.ws.terminate();
    expect((await phone.next('peer_left')).reason).toBe('disconnected');
    const thief = await connect();
    thief.send({ type: 'resume_room', resume: 'A'.repeat(22) });
    expect((await thief.nextError('invalid_token')).fatal).toBe(false);
    phone.send({ type: 'link_report', camera: true }); // nobody to hear it: no error either
    const back = await connect();
    back.send({ type: 'resume_room', resume });
    expect((await back.next('room_resumed')).phone).toBe(true);
    await phone.next('peer_back');
    back.send({ type: 'link_probe', nonce: 7 });
    expect((await phone.next('link_probe')).nonce).toBe(7);
    phone.send({ type: 'link_report', nonce: 7, camera: true, fps: 30 });
    expect(await back.next('link_report')).toMatchObject({ nonce: 7, camera: true, fps: 30 });
    await phone.noMessage();
  });

  it('a phone that came back before its host waits for it', async () => {
    await boot();
    const { host, phone, token, resume, rejoin } = await pair();
    host.ws.terminate();
    phone.ws.terminate();
    await new Promise((r) => setTimeout(r, 50));
    const p = await connect();
    p.send({ type: 'join_room', token, rejoin, linked: true });
    expect((await p.next('peer_left')).reason).toBe('disconnected');
    const h = await connect();
    h.send({ type: 'resume_room', resume });
    expect((await h.next('room_resumed')).phone).toBe(false);
    expect(await h.next('join_requested')).toMatchObject({ ask: false, linked: true });
  });

  it('closes the room when the host stays away, or leaves on purpose', async () => {
    await boot({ hostGraceMs: 150 });
    const a = await pair();
    a.host.ws.terminate();
    expect((await a.phone.next('peer_left')).reason).toBe('disconnected');
    expect((await a.phone.next('peer_left')).reason).toBe('room_closed');
    await a.phone.closed();
    const late = await connect();
    late.send({ type: 'resume_room', resume: a.resume });
    await late.nextError('invalid_token');
    // The same socket can make a new room, and the phone it had finds it with its old code.
    late.send({ type: 'create_room', rejoin: a.rejoin, holdMs: 60_000 });
    const made = await late.next('room_created');
    const own = await connect();
    own.send({ type: 'join_room', token: a.token, rejoin: a.rejoin });
    expect((await late.next('join_requested')).ask).toBe(false);
    own.ws.close();
    await late.next('join_cancelled');
    const stranger = await connect();
    stranger.send({ type: 'join_room', token: made.token });
    expect((await late.next('join_requested')).ask).toBe(true);

    const b = await pair();
    b.host.send({ type: 'leave_room' });
    expect((await b.phone.next('peer_left')).reason).toBe('room_closed');
    await b.phone.closed();
  });

  it('the code that was scanned decides between two rooms, not the old secret', async () => {
    await boot();
    const a = await pair();
    const b = await connect();
    b.send({ type: 'create_room' });
    const { token } = await b.next('room_created');
    const phone = await connect();
    phone.send({ type: 'join_room', token, rejoin: a.rejoin });
    expect((await b.next('join_requested')).ask).toBe(false);
    await a.host.noMessage();
  });

  it('frees the phone slot when the phone leaves', async () => {
    await boot();

    const b = await pair();
    b.phone.ws.close();
    expect((await b.host.next('peer_left')).reason).toBe('disconnected');
    const again = await connect();
    again.send({ type: 'join_room', token: b.token });
    await b.host.next('join_requested');
  });

  it('terminates silent sockets', async () => {
    await boot({ heartbeatTimeoutMs: 200 });
    const { host, phone } = await pair();
    // keep the host alive, let the phone go silent
    const keep = setInterval(() => host.send({ type: 'ping' }), 50);
    try {
      expect((await host.next('peer_left')).reason).toBe('timeout');
      await phone.closed();
    } finally {
      clearInterval(keep);
    }
  });

  it('serves healthz, SPA fallback, 404 for files, and security headers', async () => {
    await boot();
    const base = `http://127.0.0.1:${server.port}`;
    const health = await fetch(`${base}/healthz`);
    expect(await health.json()).toEqual({ ok: true });
    expect(health.headers.get('x-content-type-options')).toBe('nosniff');
    expect(health.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(health.headers.get('permissions-policy')).toBe('camera=(self), microphone=(self)');
    const spa = await fetch(`${base}/camera`);
    expect(await spa.text()).toContain('<title>spa</title>');
    expect((await fetch(`${base}/missing.js`)).status).toBe(404);
    expect((await fetch(`${base}/camera`, { method: 'POST' })).status).toBe(404);
  });

  it('never logs tokens, SDP or ICE', async () => {
    await boot();
    const { host, phone, token, resume, rejoin } = await pair();
    host.send({ type: 'offer', sdp: 'v=0 SECRETSDP' });
    await phone.next('offer');
    phone.send({
      type: 'ice_candidate',
      candidate: { candidate: 'candidate:SECRETICE 1 udp 1 1.1.1.1 1 typ host' },
    });
    await host.next('ice_candidate');
    phone.send({ type: 'offer', sdp: 'v=0 SECRETSDP' });
    await phone.nextError('unauthorized');
    // A rejoin that replaces the phone is logged too, and just as clean.
    const again = await connect();
    again.send({ type: 'join_room', token, rejoin });
    await phone.nextError('room_full');
    const req = await host.next('join_requested');
    host.send({ type: 'approve_join', requestId: req.requestId, approved: true });
    await again.next('joined');
    host.ws.close();
    await again.next('peer_left');
    const back = await connect();
    back.send({ type: 'resume_room', resume });
    await back.next('room_resumed');
    back.send({ type: 'leave_room' });
    await again.closed();
    const all = logs.join('\n');
    expect(all.length).toBeGreaterThan(0);
    expect(all).toContain('phone_replaced');
    for (const secret of [token, resume, rejoin]) expect(all).not.toContain(secret);
    expect(all).not.toContain('SECRETSDP');
    expect(all).not.toContain('SECRETICE');
    expect(all).not.toMatch(/127\.0\.0\.1/);
  });
});
