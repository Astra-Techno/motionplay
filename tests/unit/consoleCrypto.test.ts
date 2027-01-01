import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as page from '../../android/app/src/console/assets/console/crypto.js';
import { POLICY, vectors } from './helpers/consoleTv.mjs';

type Texts =
  | 'do'
  | 'text'
  | 'hex'
  | 'key'
  | 'secret'
  | 'p'
  | 'pn'
  | 'n'
  | 's'
  | 'w'
  | 'm'
  | 'b'
  | 'keys'
  | 'way';
type Case = Record<Texts, string> & Record<'c' | 't' | 'u', number>;
// The same file ConsoleTest.java is held to; Node's own cryptography made it.
const cases = readFileSync('android/app/src/test/resources/console-vectors.jsonl', 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l) as Case);
const of = (what: string) => cases.filter((c) => c.do === what);
const utf8 = (s: string) => new TextEncoder().encode(s);
const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');

describe('the cryptography of the phone’s page', () => {
  it('is checked with a file that is up to date', () => {
    expect(cases).toEqual(JSON.parse(JSON.stringify(vectors())));
  });

  it('hashes and proves like Node', () => {
    for (const c of of('sha256')) expect(hex(page.sha256(utf8(c.text)))).toBe(c.hex);
    for (const c of of('hmac')) expect(hex(page.hmac(utf8(c.key), utf8(c.text)))).toBe(c.hex);
    // A known value from the standard itself, so that not all three are wrong together.
    expect(hex(page.sha256(utf8('abc')))).toMatch(/^ba7816bf8f01cfea414140de5dae2223/);
  });

  it('pairs only with the TV that knows the code', () => {
    const p = of('pair')[0]!;
    expect(page.pairRequest(page.toBytes(p.secret), p.p, p.n, p.w)['m']).toBe(p.m);
    const a = of('paired')[0]!;
    const secret = page.toBytes(a.secret);
    const got = page.pairAnswer(secret, a.p, a.pn, a)!;
    expect(got.keys).toBe(of('keys')[0]!.keys);
    expect(page.pairAnswer(secret, a.p, a.pn, { ...a, u: a.u + 1 })).toBeNull();
  });

  it('seals and opens messages, and nothing that was changed', () => {
    expect(of('seal').length).toBeGreaterThan(4);
    for (const c of of('seal')) {
      const keys = page.toBytes(c.keys);
      const { s, t, n, b, m } = c;
      const at = c.c;
      const sealed = page.seal(keys, c.way, s, at, t, n, c.text);
      expect(sealed).toEqual({ s, c: at, t, n, b, m });
      expect(page.open(keys, c.way, s, at, sealed)).toBe(c.text);
      expect(page.open(keys, c.way, s, at + 1, sealed), 'another message').toBeNull();
      expect(page.open(keys, c.way, s, at, { ...sealed, t: 5 }), 'its time').toBeNull();
      const other = c.way === 'up' ? 'down' : 'up';
      expect(page.open(keys, other, s, at, sealed), 'sent back').toBeNull();
    }
  });
});

describe('the stand-in for the TV', () => {
  it('has the same rules for the page as the TV', () => {
    const java = readFileSync(
      'android/app/src/main/java/com/astratechno/motionplay/ConsoleServer.java',
      'utf8',
    );
    const policy = /POLICY = ([^;]+(?:;[^;]*?)*?)";\n/s.exec(java)![1]!;
    expect([...(policy + '"').matchAll(/"([^"]*)"/g)].map((m) => m[1]).join('')).toBe(POLICY);
  });
});
