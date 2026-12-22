import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadConfig, type Config } from '../../apps/server/src/config';
import { createServer, type RunningServer } from '../../apps/server/src/index';

const dir = mkdtempSync(path.join(tmpdir(), 'mp-origin-'));
const webDist = path.join(dir, 'dist');
mkdirSync(webDist);
writeFileSync(path.join(webDist, 'index.html'), '<!doctype html><title>spa</title>');

let hasOpenssl = true;
const certPath = path.join(dir, 'c.pem');
const keyPath = path.join(dir, 'k.pem');
try {
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-keyout',
      keyPath,
      '-out',
      certPath,
      '-days',
      '1',
      '-subj',
      '/CN=localhost',
    ],
    { stdio: 'ignore' },
  );
} catch {
  hasOpenssl = false;
}

const base: Config = {
  mode: 'http',
  host: '127.0.0.1',
  port: 0,
  lanHost: undefined,
  tlsCertPath: undefined,
  tlsKeyPath: undefined,
  publicOrigin: undefined,
  roomTtlSeconds: 300,
  webDist,
  warnings: [],
};

let server: RunningServer | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

interface Result {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

function get(url: string): Promise<Result> {
  const lib = url.startsWith('https') ? https : http;
  return new Promise((resolve, reject) => {
    lib
      .get(url, { rejectUnauthorized: false }, (res) => {
        let body = '';
        res.on('data', (d: Buffer) => (body += d.toString('utf8')));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }));
      })
      .on('error', reject);
  });
}

describe('GET /api/pairing-origin', () => {
  it('returns null in HTTP mode, uncached', async () => {
    server = await createServer(base, { logLine: () => undefined }).start();
    const res = await get(`http://127.0.0.1:${server.port}/api/pairing-origin`);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(JSON.parse(res.body)).toEqual({ origin: null });
  });

  it.skipIf(!hasOpenssl)('returns the LAN origin in TLS mode', async () => {
    server = await createServer(
      {
        ...base,
        mode: 'https',
        lanHost: '192.168.1.20',
        tlsCertPath: certPath,
        tlsKeyPath: keyPath,
      },
      { logLine: () => undefined },
    ).start();
    const res = await get(`https://127.0.0.1:${server.port}/api/pairing-origin`);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(JSON.parse(res.body)).toEqual({ origin: `https://192.168.1.20:${server.port}` });
  });

  it.skipIf(!hasOpenssl)('returns null in TLS mode without LAN_HOST', async () => {
    server = await createServer(
      { ...base, mode: 'https', tlsCertPath: certPath, tlsKeyPath: keyPath },
      { logLine: () => undefined },
    ).start();
    const res = await get(`https://127.0.0.1:${server.port}/api/pairing-origin`);
    expect(JSON.parse(res.body)).toEqual({ origin: null });
  });

  it.skipIf(!hasOpenssl)(
    'serves the TV over plain HTTP and points the phone to HTTPS',
    async () => {
      server = await createServer(
        {
          ...base,
          mode: 'https',
          lanHost: '192.168.1.20',
          tlsCertPath: certPath,
          tlsKeyPath: keyPath,
          tvHttpPort: 0,
        },
        { logLine: () => undefined },
      ).start();
      expect(server.tvPort).toBeGreaterThan(0);
      const res = await get(`http://127.0.0.1:${server.tvPort}/api/pairing-origin`);
      expect(JSON.parse(res.body)).toEqual({ origin: `https://192.168.1.20:${server.port}` });
      expect(res.headers['content-security-policy']).toContain(
        `ws://192.168.1.20:${server.tvPort}`,
      );
    },
  );

  it('ignores TV_HTTP_PORT outside LAN HTTPS mode', () => {
    const config = loadConfig({ TV_HTTP_PORT: '9080' }, { useDotEnv: false });
    expect(config.tvHttpPort).toBeUndefined();
    expect(config.warnings.join(' ')).toContain('TV_HTTP_PORT is ignored');
  });

  it('returns the public origin in hosted mode', async () => {
    server = await createServer(
      { ...base, mode: 'hosted', publicOrigin: 'https://mp.up.railway.app' },
      { logLine: () => undefined },
    ).start();
    const res = await get(`http://127.0.0.1:${server.port}/api/pairing-origin`);
    expect(JSON.parse(res.body)).toEqual({ origin: 'https://mp.up.railway.app' });
    expect(res.headers['content-security-policy']).toContain('wss://mp.up.railway.app');
  });
});
