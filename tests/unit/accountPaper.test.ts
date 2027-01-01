import { webcrypto } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { readPaper, type PaperCheck } from '../../packages/game-kit/src/account/paper';

const subtle = webcrypto.subtle as unknown as SubtleCrypto;
const EC = { name: 'ECDSA', namedCurve: 'P-256' };
const pair = (await subtle.generateKey(EC, true, ['sign', 'verify'])) as CryptoKeyPair;
const other = (await subtle.generateKey(EC, true, ['sign', 'verify'])) as CryptoKeyPair;
const jwk = await subtle.exportKey('jwk', pair.publicKey);

const INSTALL = '33333333-3333-4333-8333-333333333333';
const NOW = Date.parse('2027-01-10T00:00:00Z');
const s = NOW / 1000;
const says = {
  iss: 'movenwow-access',
  sub: '44444444-4444-4444-8444-444444444444',
  dev: INSTALL,
  ver: 'abc',
  games: ['cricket'],
  features: [],
  iat: s - 60,
  exp: s + 86_400,
};
const b64 = (v: string | ArrayBuffer): string => Buffer.from(v as string).toString('base64url');
async function paper(
  body: object = says,
  head: object = { alg: 'ES256', typ: 'JWT', kid: 'k1' },
  key = pair.privateKey,
): Promise<string> {
  const text = `${b64(JSON.stringify(head))}.${b64(JSON.stringify(body))}`;
  const signature = await subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(text),
  );
  return `${text}.${b64(signature)}`;
}
const check: PaperCheck = {
  keys: { k1: jwk },
  install: INSTALL,
  nowMs: NOW,
  latestMs: NOW - 1000,
  subtle,
};
const problem = async (document: unknown, over: Partial<PaperCheck> = {}) => {
  const r = await readPaper(document, { ...check, ...over });
  return 'problem' in r ? r.problem : 'fine';
};

describe('the signed offline document', () => {
  it('is believed when everything fits', async () => {
    const r = await readPaper(await paper(), check);
    expect(r).toMatchObject({ games: ['cricket'], features: [], ver: 'abc', exp: says.exp });
  });
  it('no document, or something that is none', async () => {
    expect(await problem(null)).toBe('none');
    expect(await problem('')).toBe('none');
    for (const bad of ['a.b', 'a.b.c', '..', `${b64('{}')}.${b64('[]')}.x`, 'ä.b.c'])
      expect(await problem(bad)).toBe('broken');
    expect(await problem(await paper(), { subtle: undefined })).toBe('broken');
  });
  it('nobody else can write or change one', async () => {
    expect(await problem(await paper(says, undefined, other.privateKey))).toBe('wrong_signature');
    const [head, , signature] = (await paper()).split('.');
    const more = b64(JSON.stringify({ ...says, games: ['gold'] }));
    expect(await problem(`${head}.${more}.${signature}`)).toBe('wrong_signature');
    expect(await problem(await paper(says, { alg: 'none', kid: 'k1' }))).toBe('broken');
    expect(await problem(await paper(says, { alg: 'HS256', kid: 'k1' }))).toBe('broken');
    expect(await problem(await paper(says, { alg: 'ES256', kid: 'k1', crit: ['x'] }))).toBe(
      'broken',
    );
    expect(await problem(await paper(says, { alg: 'ES256', kid: 'k2' }))).toBe('unknown_key');
    expect(await problem(await paper(says, { alg: 'ES256', kid: 'toString' }))).toBe('unknown_key');
    expect(await problem(await paper({ ...says, iss: 'somebody' }))).toBe('broken');
  });
  it('is good on one device only', async () => {
    expect(await problem(await paper({ ...says, dev: 'x' }))).toBe('wrong_device');
  });
  it('runs out, and a clock that is turned back does not help', async () => {
    const day = 86_400_000;
    const document = await paper();
    expect(await problem(document, { nowMs: NOW + 2 * day })).toBe('over');
    // It was used until after its end, then the clock was set back.
    expect(await problem(document, { latestMs: NOW + 2 * day })).toBe('clock');
    expect(await problem(document, { nowMs: NOW - 5 * 60_000, latestMs: NOW })).toBe('fine');
    expect(await problem(await paper({ ...says, iat: s + 7200 }))).toBe('too_early');
    expect(await problem(await paper({ ...says, exp: says.iat }))).toBe('broken');
  });
});
