import { mkdtemp, readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterEach, describe, expect, it } from 'vitest';
import { installDiagLog, scrub } from '../../apps/server/src/diagLog';
import { flatten } from '../../packages/game-kit/src/diag/remoteLog';

const servers: Array<{ close(): void }> = [];
afterEach(() => {
  for (const s of servers.splice(0)) s.close();
});

async function serve(file: string | undefined, maxBytes?: number): Promise<string> {
  const app = express();
  installDiagLog(app, file, Date.now, maxBytes);
  const server = app.listen(0);
  servers.push(server);
  await new Promise((r) => server.once('listening', r));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const record = {
  role: 'desktop',
  session: 'abc',
  page: '/playground',
  kind: 'playground',
  t: 1,
  data: { fps: 60, note: 'camera#token=SECRET123' },
};

describe('diagnostics log (server)', () => {
  it('reports disabled and accepts no posts without DIAG_LOG', async () => {
    const base = await serve(undefined);
    expect(await (await fetch(`${base}/api/diag`)).json()).toEqual({ enabled: false });
    const res = await fetch(`${base}/api/diag`, { method: 'POST', body: '{}' });
    expect(res.status).toBe(404);
  });

  it('appends valid records as JSON lines with secrets scrubbed', async () => {
    const file = path.join(await mkdtemp(path.join(os.tmpdir(), 'diag-')), 'logs', 'diag.jsonl');
    const base = await serve(file);
    expect(await (await fetch(`${base}/api/diag`)).json()).toEqual({ enabled: true });
    const res = await fetch(`${base}/api/diag`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ records: [record, { ...record, kind: 'hands' }] }),
    });
    expect(res.status).toBe(204);
    await new Promise((r) => setTimeout(r, 50));
    const lines = (await readFile(file, 'utf8')).trim().split('\n');
    expect(lines).toHaveLength(2);
    const first = JSON.parse(lines[0]!) as Record<string, unknown>;
    expect(first['kind']).toBe('playground');
    expect(typeof first['at']).toBe('string');
    expect(lines[0]).not.toContain('SECRET123');
    expect(lines[0]).not.toContain('127.0.0.1');
  });

  it('stops growing at its largest size', async () => {
    const file = path.join(await mkdtemp(path.join(os.tmpdir(), 'diag-')), 'diag.jsonl');
    const base = await serve(file, 500);
    for (let i = 0; i < 6; i++) {
      const res = await fetch(`${base}/api/diag`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: [record] }),
      });
      expect(res.status).toBe(204);
      await new Promise((r) => setTimeout(r, 20));
    }
    const text = await readFile(file, 'utf8');
    expect(text.length).toBeGreaterThan(100);
    expect(text.length).toBeLessThan(500);
  });

  it('rejects malformed bodies', async () => {
    const file = path.join(await mkdtemp(path.join(os.tmpdir(), 'diag-')), 'diag.jsonl');
    const base = await serve(file);
    const res = await fetch(`${base}/api/diag`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ records: [{ ...record, role: 'hacker' }] }),
    });
    expect(res.status).toBe(400);
  });

  it('scrubs tokens, ICE candidates and SDP', () => {
    expect(scrub('x token=abc&y')).toBe('x token=[redacted]&y');
    expect(scrub('a=candidate:1 1 udp 2 192.168.1.2 5000 typ host')).toBe('[ice redacted]');
    expect(scrub('v=0\r\no=- 1 2 IN IP4 127.0.0.1')).toBe('[sdp redacted]');
  });
});

describe('diagnostics log (client flatten)', () => {
  it('flattens one level, clips numbers and redacts tokens', () => {
    const out = flatten({ fps: 59.987, left: { x: 10, deep: { a: 1 } }, url: 'q#token=zzz' });
    expect(out['fps']).toBe(59.99);
    expect(out['left.x']).toBe(10);
    expect(out['left.deep']).toBe('{"a":1}');
    expect(out['url']).toBe('q#token=[redacted]');
  });
});
