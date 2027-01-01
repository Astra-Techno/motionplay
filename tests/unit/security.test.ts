import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ROOM_TOKEN_REGEX } from '../../packages/shared/src/index';
import { loadConfig, parseEnvFile, ConfigError } from '../../apps/server/src/config';
import {
  ConnectionLimiter,
  TokenBucket,
  accountsOrigin,
  buildCsp,
  clientIp,
  computeAllowedOrigins,
  generateRoomToken,
  isOriginAllowed,
  isPrivateIPv4,
  redact,
  tokensEqual,
} from '../../apps/server/src/security';

describe('room token', () => {
  it('matches ROOM_TOKEN_REGEX and is unique', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const t = generateRoomToken();
      expect(t).toMatch(ROOM_TOKEN_REGEX);
      seen.add(t);
    }
    expect(seen.size).toBe(500);
  });
  it('compares in constant-time style correctly', () => {
    const t = generateRoomToken();
    expect(tokensEqual(t, t)).toBe(true);
    expect(tokensEqual(t, generateRoomToken())).toBe(false);
    expect(tokensEqual(t, t.slice(0, -1))).toBe(false);
    expect(tokensEqual('', '')).toBe(true);
  });
});

describe('isPrivateIPv4', () => {
  it.each(['10.0.0.1', '10.255.255.255', '172.16.0.1', '172.31.255.254', '192.168.1.20'])(
    'accepts %s',
    (ip) => {
      expect(isPrivateIPv4(ip)).toBe(true);
    },
  );
  it.each([
    '8.8.8.8',
    '127.0.0.1',
    '0.0.0.0',
    '172.15.0.1',
    '172.32.0.1',
    '192.169.0.1',
    '100.64.0.1',
    '169.254.1.1',
    '192.168.1',
    '192.168.1.256',
    '192.168.01.1',
    '192.168.1.1.1',
    'localhost',
    '::1',
    '',
    ' 192.168.1.1',
  ])('rejects %j', (ip) => {
    expect(isPrivateIPv4(ip)).toBe(false);
  });
});

describe('redact', () => {
  it('scrubs tokens, ICE candidates and SDP', () => {
    const t = generateRoomToken();
    expect(redact(`join ${t} ok`)).not.toContain(t);
    expect(redact('candidate:842163049 1 udp 1677729535 192.168.1.5 5000 typ srflx')).toBe('[ice]');
    expect(redact('x v=0\r\no=- 1 2 IN IP4 1.2.3.4')).not.toContain('IN IP4');
    expect(redact('{"event":"room_created","roomId":"abc123"}')).toContain('abc123');
  });
});

describe('origins and CSP', () => {
  it('HTTPS allows LAN host, localhost and 127.0.0.1 on the port only', () => {
    const o = computeAllowedOrigins({ mode: 'https', port: 9443, lanHost: '192.168.1.5' });
    expect([...o].sort()).toEqual(
      ['https://127.0.0.1:9443', 'https://192.168.1.5:9443', 'https://localhost:9443'].sort(),
    );
    expect(isOriginAllowed('https://192.168.1.5:9443', o)).toBe(true);
    expect(isOriginAllowed('https://evil.example', o)).toBe(false);
    expect(isOriginAllowed('http://192.168.1.5:9443', o)).toBe(false);
    expect(isOriginAllowed(undefined, o)).toBe(false);
  });
  it('HTTP mode allows localhost plus the Vite dev origins', () => {
    const o = computeAllowedOrigins({ mode: 'http', port: 9443 });
    expect(isOriginAllowed('http://localhost:5180', o)).toBe(true);
    expect(isOriginAllowed('http://127.0.0.1:9443', o)).toBe(true);
    expect(isOriginAllowed('https://localhost:9443', o)).toBe(false);
  });
  it('hosted mode allows only the public origin', () => {
    const o = computeAllowedOrigins({
      mode: 'hosted',
      port: 8080,
      publicOrigin: 'https://mp.up.railway.app',
    });
    expect([...o]).toEqual(['https://mp.up.railway.app']);
    expect(isOriginAllowed('http://localhost:8080', o)).toBe(false);
    expect(buildCsp(o)).toContain('wss://mp.up.railway.app');
  });
  it('hosted mode limits by the address the proxy reports', () => {
    expect(clientIp('hosted', { 'x-real-ip': ' 203.0.113.7 ' }, '10.0.0.1')).toBe('203.0.113.7');
    expect(clientIp('hosted', {}, '10.0.0.1')).toBe('10.0.0.1');
    expect(clientIp('http', { 'x-real-ip': '203.0.113.7' }, '127.0.0.1')).toBe('127.0.0.1');
    expect(clientIp('https', { 'x-real-ip': '203.0.113.7' }, undefined)).toBe('unknown');
  });
  it('CSP is restrictive', () => {
    const csp = buildCsp(computeAllowedOrigins({ mode: 'https', port: 9443, lanHost: '10.0.0.2' }));
    expect(csp).toContain("script-src 'self' 'wasm-unsafe-eval'");
    expect(csp).toContain('wss://10.0.0.2:9443');
    expect(csp).not.toContain("'unsafe-eval'");
  });
});

describe('the account server in the CSP', () => {
  const origins = computeAllowedOrigins({ mode: 'https', port: 9443, lanHost: '10.0.0.2' });
  it('is not there while accounts are off', () => {
    expect(accountsOrigin('{"api":""}')).toBe('');
    for (const bad of ['', '{nope', 'null', '{"api":"http://x.example/v1"}', '{"api":5}'])
      expect(accountsOrigin(bad)).toBe('');
    expect(buildCsp(origins, '')).toBe(buildCsp(origins));
  });
  it('may be this very computer, for tests, and no other address without https', () => {
    expect(accountsOrigin('{"api":"http://127.0.0.1:8090/api/v1"}')).toBe('http://127.0.0.1:8090');
    for (const bad of [
      'http://localhost.evil.example/v1',
      'http://10.0.0.5/v1',
      'ws://localhost/v1',
    ])
      expect(accountsOrigin(JSON.stringify({ api: bad }))).toBe('');
  });
  it('has a plain name: nothing in it means anything in the policy', () => {
    for (const bad of [
      'https://*',
      'https://*.evil.example/v1',
      'https://a;script-src/v1',
      'https://a,b/v1',
    ])
      expect(accountsOrigin(JSON.stringify({ api: bad }))).toBe('');
    expect(accountsOrigin('{"api":"https://accounts.example.test:8443/v1"}')).toBe(
      'https://accounts.example.test:8443',
    );
  });
  it('is the one a test build was made with, and only there', async () => {
    const policy = async (webDist: string): Promise<string> => {
      const { createServer } = await import('../../apps/server/src/index');
      const server = await createServer(loadConfig({ PORT: '0' }, { useDotEnv: false }), {
        webDist,
        diagLogPath: '',
        logLine: () => undefined,
      }).start();
      try {
        const answer = await fetch(`http://127.0.0.1:${server.port}/healthz`);
        return answer.headers.get('content-security-policy')!;
      } finally {
        await server.close();
      }
    };
    const [normal, test] = [0, 1].map(() => mkdtempSync(path.join(tmpdir(), 'mp-dist-')));
    try {
      const api = 'https://accounts.example.test/api/v1';
      writeFileSync(path.join(test!, 'accounts-address.json'), JSON.stringify({ api }));
      const ports = (csp: string) => csp.replace(/:\d+/g, ':0');
      const [before, after] = [ports(await policy(normal!)), ports(await policy(test!))];
      expect(before).not.toContain('example');
      expect(after).toBe(before.replace(/(connect-src [^;]*)/, '$1 https://accounts.example.test'));
    } finally {
      for (const folder of [normal!, test!]) rmSync(folder, { recursive: true });
    }
  });
  it('is one more address to connect to, nothing else', () => {
    const origin = accountsOrigin('{"api":"https://api.movenwow.com/v1"}');
    expect(origin).toBe('https://api.movenwow.com');
    const [before, after] = [buildCsp(origins), buildCsp(origins, origin)].map((c) =>
      c.split('; '),
    );
    const other = after!.filter((d) => !before!.includes(d));
    expect(other).toHaveLength(1);
    expect(other[0]).toMatch(/^connect-src .* https:\/\/api\.movenwow\.com$/);
  });
});

describe('rate limiting helpers', () => {
  it('token bucket allows a burst then refills', () => {
    let t = 0;
    const b = new TokenBucket(10, 3, () => t);
    expect([b.take(), b.take(), b.take(), b.take()]).toEqual([true, true, true, false]);
    t = 100; // +1 token
    expect(b.take()).toBe(true);
    expect(b.take()).toBe(false);
  });
  it('connection limiter caps per ip', () => {
    const l = new ConnectionLimiter(2);
    expect(l.tryAcquire('a')).toBe(true);
    expect(l.tryAcquire('a')).toBe(true);
    expect(l.tryAcquire('a')).toBe(false);
    expect(l.tryAcquire('b')).toBe(true);
    l.release('a');
    expect(l.tryAcquire('a')).toBe(true);
  });
});

describe('config', () => {
  const opts = { repoRoot: '/repo', useDotEnv: false };
  it('defaults to loopback HTTP without certs', () => {
    const c = loadConfig({ LAN_HOST: '192.168.1.5' }, opts);
    expect(c).toMatchObject({ mode: 'http', host: '127.0.0.1', port: 9443, roomTtlSeconds: 300 });
  });
  it('HTTPS binds to LAN_HOST and refuses a public one', () => {
    const c = loadConfig(
      { TLS_CERT: 'c.pem', TLS_KEY: 'k.pem', LAN_HOST: '192.168.1.5', PORT: '9000' },
      opts,
    );
    expect(c).toMatchObject({
      mode: 'https',
      host: '192.168.1.5',
      port: 9000,
      tlsCertPath: path.resolve('/repo', 'c.pem'), // D:\repo\c.pem on Windows
    });
    expect(() => loadConfig({ TLS_CERT: 'c', TLS_KEY: 'k', LAN_HOST: '8.8.8.8' }, opts)).toThrow(
      ConfigError,
    );
    expect(() => loadConfig({ TLS_CERT: 'c' }, opts)).toThrow(ConfigError);
    expect(() => loadConfig({ PORT: 'abc' }, opts)).toThrow(ConfigError);
  });
  it('PUBLIC_ORIGIN selects hosted mode on all interfaces', () => {
    const c = loadConfig({ PUBLIC_ORIGIN: 'https://mp.up.railway.app/', PORT: '8080' }, opts);
    expect(c).toMatchObject({
      mode: 'hosted',
      host: '0.0.0.0',
      port: 8080,
      publicOrigin: 'https://mp.up.railway.app',
    });
  });
  it('PUBLIC_ORIGIN must be a bare https origin without TLS settings', () => {
    for (const bad of [
      'http://mp.example',
      'https://mp.example/app',
      'https://mp.example/?a=1',
      'nope',
    ]) {
      expect(() => loadConfig({ PUBLIC_ORIGIN: bad }, opts)).toThrow(ConfigError);
    }
    expect(() =>
      loadConfig({ PUBLIC_ORIGIN: 'https://mp.example', TLS_CERT: 'c', TLS_KEY: 'k' }, opts),
    ).toThrow(ConfigError);
    expect(loadConfig({ TLS_CERT: 'c', TLS_KEY: 'k' }, opts).host).toBe('0.0.0.0');
  });
  it('parses env files', () => {
    expect(parseEnvFile('# c\nA=1\nB="x y"\nexport C=3 # note\n\nbad')).toEqual({
      A: '1',
      B: 'x y',
      C: '3',
    });
  });
});
