import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { accountConfig, checkApi, readConfig } from '../../packages/game-kit/src/account/config';
import {
  accountsShown,
  beforeCamera,
  beforeGame,
  lookForAccounts,
} from '../../packages/game-kit/src/account/door';
import { changeExhibition } from '../../packages/game-kit/src/exhibition/store';
import config from '../../config/accounts.json';

/** Without a server address the app is as it was before there were accounts. */
const KIT = resolve('packages/game-kit/src');

/** Every file that a page has loaded before anything is imported later, when it is needed. */
function loadedWith(start: string, seen = new Set<string>()): Set<string> {
  if (seen.has(start)) return seen;
  seen.add(start);
  const text = readFileSync(start, 'utf8');
  const froms = /^(?:import|export)\s+(?!type\b)(?:[^;'"]*?\sfrom\s+)?['"](\.[^'"]+)['"]/gm;
  for (const [, to] of text.matchAll(froms)) {
    const path = join(dirname(start), to!);
    const file = ['', '.ts', '/index.ts']
      .map((end) => path + end)
      .find((p) => /\.\w+$/.test(p) && existsSync(p));
    if (file && /\.(ts|vue)$/.test(file)) loadedWith(file, seen);
  }
  return seen;
}
const accountFiles = (start: string): string[] =>
  [...loadedWith(join(KIT, start))]
    .map((f) => relative(KIT, f).replaceAll('\\', '/'))
    .filter((f) => f.startsWith('account/') || f.startsWith('pages/account/'))
    .sort();

describe('without an address for accounts', () => {
  afterEach(() => void changeExhibition({ on: false }));

  it('the repository has none, and no secret beside it', () => {
    // The day accounts go online this line changes together with the address.
    expect(config.api).toBe('');
    expect(Object.keys(config).sort()).toEqual([
      'about',
      'api',
      'googleWebClientId',
      'offlineKeys',
    ]);
    expect(JSON.stringify(config.offlineKeys)).not.toContain('"d"'); // the private half of a key
  });

  it('there is no account, no waiting and no request', async () => {
    const before = globalThis.fetch;
    let asked = 0;
    globalThis.fetch = (() => {
      asked++;
      return Promise.reject(new Error('no'));
    }) as typeof fetch;
    try {
      if (accountConfig.api === '') {
        expect(beforeGame('cricket', '/play/cricket')).toBe(true); // at once, not a promise
        expect(beforeCamera('cricket')).toBe(true);
        expect(await lookForAccounts()).toBe(false);
        expect(accountsShown.value).toBe(false);
      }
      expect(asked).toBe(0);
    } finally {
      globalThis.fetch = before;
    }
  });

  it('the app and its menu, settings and game page load only the small check', () => {
    const small = ['account/config.ts', 'account/door.ts', 'account/keys.ts', 'account/shapes.ts'];
    for (const start of ['app.ts', 'pages/HomePage.vue', 'pages/SettingsPage.vue'])
      expect(accountFiles(start), start).toEqual(small);
    expect(accountFiles('pages/GamePage.vue')).toEqual(['account/hooks.ts', 'account/shapes.ts']);
    // And no game knows about accounts.
    const bytes = [...small, 'account/hooks.ts'].reduce(
      (n, f) => n + readFileSync(join(KIT, f)).length,
      0,
    );
    expect(bytes).toBeLessThan(16_000);
  });

  it('only a secure address counts, or this very computer', () => {
    expect(checkApi('https://api.movenwow.com/v1/')).toBe('https://api.movenwow.com/v1');
    expect(checkApi('http://localhost:8080/api/v1')).toBe('http://localhost:8080/api/v1');
    for (const bad of [
      '',
      null,
      7,
      'http://api.movenwow.com/v1',
      'http://localhost.evil.example/v1',
      'https://',
      'https://user:pass@x.example/v1',
      'https://x.example/v1?a=1',
      'javascript:alert(1)',
    ])
      expect(checkApi(bad)).toBe('');
    expect(readConfig(null)).toEqual({ api: '', offlineKeys: {} });
    expect(readConfig({ api: '' }, 'https://test.example/v1').api).toBe('https://test.example/v1');
    expect(
      readConfig({ api: 'https://a.example', offlineKeys: { k: { kty: 'EC' }, x: 5 } }),
    ).toEqual({
      api: 'https://a.example',
      offlineKeys: { k: { kty: 'EC' } },
    });
  });
});
