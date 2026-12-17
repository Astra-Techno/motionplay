// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { fetchPairingOrigin } from '../../packages/game-kit/src/transport/activeConnection';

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
