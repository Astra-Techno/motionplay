/**
 * What can leave the device, and which code opens a camera: short lists, on purpose. Whoever adds a
 * way out changes this test, `docs/commercial-edition/PRIVACY_AND_SAFETY.md` and, if a player's data
 * goes with it, the words that players read.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '../..');
const SOURCES = ['packages/game-kit/src', 'packages/motion-core/src', 'packages/shared/src'];

/** Every program file of the app, without its comments: a comment sends nothing. */
const files = [...SOURCES, 'apps/web/src'].flatMap((folder) =>
  readdirSync(path.join(ROOT, folder), { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.(ts|vue|js)$/.test(f))
    .map((f) => {
      const name = path.posix.join(folder, f.split(path.sep).join('/'));
      const text = readFileSync(path.join(ROOT, name), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/(^|\s)\/\/.*$/gm, '$1');
      return { name, text };
    }),
);
const using = (pattern: RegExp): string[] =>
  files
    .filter((f) => pattern.test(f.text))
    .map((f) => f.name)
    .sort();

describe('what can leave the device', () => {
  it('finds the programs at all', () => {
    expect(files.length).toBeGreaterThan(300);
  });
  it('only these send anything', () => {
    expect(
      using(
        /sendBeacon|XMLHttpRequest|new EventSource|new WebSocket|new RTCPeerConnection|method:\s*'(POST|PUT|PATCH)'/,
      ),
    ).toEqual([
      'packages/game-kit/src/diag/remoteLog.ts', // numbers, only to a server started with DIAG_LOG
      'packages/game-kit/src/transport/peer.ts', // phone and screen, to each other
      'packages/game-kit/src/transport/signaling.ts', // pairing of the two, in a browser
    ]);
    // Accounts, off until the site opens them: one place that talks to our own server.
    expect(using(/\bo\.fetch\(/)).toEqual(['packages/game-kit/src/account/transport.ts']);
  });
  it('has no address written into it; the accounts get theirs when the app is built', () => {
    const hosts = new Set(
      files.flatMap((f) =>
        [...f.text.matchAll(/(?:https?|wss?):\/\/([a-z0-9.-]+)/gi)].map((m) => m[1]),
      ),
    );
    hosts.delete('www.w3.org'); // the name of SVG, nothing is asked there
    expect([...hosts].sort()).toEqual([]);
  });
  it('only these open a camera or a microphone', () => {
    expect(using(/getUserMedia/)).toEqual([
      'packages/game-kit/src/input/webcamFrameProvider.ts', // this device's camera
      'packages/game-kit/src/pages/LicencePage.vue', // the code of a licence, when somebody asks
      'packages/game-kit/src/transport/camera.ts', // the phone that is the camera
    ]);
  });
});
