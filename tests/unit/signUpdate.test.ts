import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, generateKeyPairSync, verify } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The app's side of it is tested in android/.../UpdateNewsTest.java, with a file this script made.
const SCRIPT = path.resolve('scripts/release/sign-update.mjs');
const APP = 'com.astratechno.motionplay.commercial';
let dir: string;
const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const pem = pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'sign-update-'));
  writeFileSync(path.join(dir, 'app.apk'), 'an app');
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const args = (changes: Record<string, string> = {}) =>
  Object.entries({
    '--apk': path.join(dir, 'app.apk'),
    '--app': APP,
    '--channel': 'stable',
    '--version-code': '526000',
    '--build': '1798785600',
    '--url': 'https://github.com/o/r/releases/download/t/a.apk',
    '--out': dir,
    ...changes,
  }).flat();

describe('signing the update news', () => {
  it('writes what the app needs and signs exactly those bytes', () => {
    execFileSync('node', [SCRIPT, ...args({ '--notes': 'தமிழ்' })], {
      env: { ...process.env, MOTIONPLAY_UPDATE_KEY: pem },
    });
    const bytes = readFileSync(path.join(dir, 'update.json'));
    const signature = readFileSync(path.join(dir, 'update.json.sig'));
    expect(verify('sha256', bytes, pair.publicKey, signature)).toBe(true);
    const news = JSON.parse(bytes.toString()) as Record<string, number | string>;
    expect(news).toMatchObject({
      schema: 1,
      app: APP,
      channel: 'stable',
      versionCode: 526000,
      size: 6,
      sha256: createHash('sha256').update('an app').digest('hex'),
      notes: 'தமிழ்',
    });
    expect(news['expiresAt']).toBe((news['issuedAt'] as number) + 90 * 86_400);
  });

  it('refuses a test app, a strange channel and a missing or wrong key, and never shows the key', () => {
    const run = (changes: Record<string, string>, key: string) =>
      spawnSync('node', [SCRIPT, ...args(changes)], {
        env: { ...process.env, MOTIONPLAY_UPDATE_KEY: key },
        encoding: 'utf8',
      });
    const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 })
      .privateKey.export({ type: 'pkcs8', format: 'pem' })
      .toString();
    for (const [changes, key, why] of [
      [{ '--app': `${APP}.debug` }, pem, 'test app'],
      [{ '--channel': 'latest' }, pem, 'beta or stable'],
      [{ '--version-code': '0' }, pem, 'versionCode'],
      [{ '--url': 'http://x.y/a' }, pem, 'https'],
      [{}, '', 'no key'],
      [{}, rsa, 'P-256'],
    ] as [Record<string, string>, string, string][]) {
      const r = run(changes, key);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain(why);
      expect(r.stdout + r.stderr).not.toContain('PRIVATE KEY');
    }
  });
});

describe('the pinned models on GitHub', () => {
  it('are never replaced by whatever the internet gives', () => {
    const r = spawnSync('node', ['scripts/fetch-assets.mjs', '--update'], {
      env: { ...process.env, CI: 'true' },
      encoding: 'utf8',
    });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('only the files pinned');
  });
});
