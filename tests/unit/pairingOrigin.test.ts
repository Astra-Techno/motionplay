// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  fetchPairingOrigin,
  phoneCanUseOrigin,
  resolvePairingOrigin,
} from '../../packages/game-kit/src/transport/activeConnection';

function fakeFetch(body: unknown, ok = true): typeof fetch {
  return (() =>
    Promise.resolve({
      ok,
      json: () => Promise.resolve(body),
    } as Response)) as unknown as typeof fetch;
}

describe('fetchPairingOrigin', () => {
  it('returns the https origin only', async () => {
    expect(await fetchPairingOrigin(fakeFetch({ origin: 'https://192.168.1.20:9443' }))).toBe(
      'https://192.168.1.20:9443',
    );
  });
  it('strips any path, query or fragment', async () => {
    expect(await fetchPairingOrigin(fakeFetch({ origin: 'https://10.0.0.2:1/x?y#token=z' }))).toBe(
      'https://10.0.0.2:1',
    );
  });
  it.each([
    [{ origin: null }, true],
    [{ origin: 'http://10.0.0.2:1' }, true],
    [{ origin: 'javascript:alert(1)' }, true],
    [{ origin: 5 }, true],
    [{}, false],
  ])('falls back to null for %j', async (body, ok) => {
    expect(await fetchPairingOrigin(fakeFetch(body, ok))).toBeNull();
  });
  it('returns null on network failure', async () => {
    expect(
      await fetchPairingOrigin((() => Promise.reject(new Error('x'))) as unknown as typeof fetch),
    ).toBeNull();
  });
});

describe('resolvePairingOrigin', () => {
  const failing = (() => Promise.reject(new Error('down'))) as unknown as typeof fetch;
  function flaky(failures: number, body: unknown): { fetchFn: typeof fetch; calls: () => number } {
    let n = 0;
    const fetchFn = (() => {
      n += 1;
      return n <= failures
        ? Promise.reject(new Error('down'))
        : Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) } as Response);
    }) as unknown as typeof fetch;
    return { fetchFn, calls: () => n };
  }

  it('asks again when the server does not answer', async () => {
    const f = flaky(2, { origin: 'https://192.168.1.20:9443' });
    expect(await resolvePairingOrigin('http://192.168.1.20:8080', f.fetchFn, [10, 10, 10], 0)).toBe(
      'https://192.168.1.20:9443',
    );
    expect(f.calls()).toBe(3);
  });
  it('keeps a null answer without asking again', async () => {
    const f = flaky(0, { origin: null });
    expect(await resolvePairingOrigin('https://tv.example', f.fetchFn, [10, 10], 0)).toBeNull();
    expect(f.calls()).toBe(1);
  });
  it('treats a missing lookup (404) as no override', async () => {
    const notFound = (() =>
      Promise.resolve({ ok: false, status: 404 } as Response)) as unknown as typeof fetch;
    expect(await resolvePairingOrigin('https://tv.example', notFound, [10], 0)).toBeNull();
  });
  it('rejects when the server has no phone address and this page is plain-HTTP LAN', async () => {
    const f = flaky(0, { origin: null });
    await expect(
      resolvePairingOrigin('http://192.168.1.20:9080', f.fetchFn, [10, 10], 0),
    ).rejects.toThrow();
    expect(f.calls()).toBe(1);
  });
  it('falls back to a secure or same-computer page after the last attempt', async () => {
    expect(await resolvePairingOrigin('https://tv.example', failing, [10, 10], 0)).toBeNull();
    expect(await resolvePairingOrigin('http://localhost:5180', failing, [10], 0)).toBeNull();
  });
  it('rejects instead of giving the phone a plain-HTTP LAN address', async () => {
    await expect(
      resolvePairingOrigin('http://192.168.1.20:8080', failing, [10, 10], 0),
    ).rejects.toThrow();
  });
});

describe('phoneCanUseOrigin', () => {
  it.each([
    ['https://192.168.1.20:9443', true],
    ['http://localhost:5180', true],
    ['http://127.0.0.1:9443', true],
    ['http://[::1]:9443', true],
    ['http://192.168.1.20:8080', false],
    ['http://tv.local', false],
    ['not a url', false],
  ])('%s -> %s', (origin, ok) => {
    expect(phoneCanUseOrigin(origin)).toBe(ok);
  });
});
