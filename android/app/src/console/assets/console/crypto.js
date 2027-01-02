/**
 * SHA-256 (FIPS 180-4), HMAC (RFC 2104) and HKDF (RFC 5869) in plain JavaScript, and the console's
 * own messages made of them. A page over plain http has no crypto.subtle; it does have
 * crypto.getRandomValues. The TV does the same in ConsolePhones.java; both are held to
 * android/app/src/test/resources/console-vectors.jsonl. All functions take and give Uint8Array.
 */
const K = new Uint32Array(64);
const START = new Uint32Array(8);
{
  // The first 32 bits of the fractions of the cube and square roots of the first primes.
  const part = (x) => ((x - Math.floor(x)) * 2 ** 32) | 0;
  let n = 0;
  for (let p = 2; n < 64; p++) {
    let prime = true;
    for (let d = 2; d * d <= p; d++) if (p % d === 0) prime = false;
    if (!prime) continue;
    if (n < 8) START[n] = part(Math.sqrt(p));
    K[n++] = part(Math.cbrt(p));
  }
}

const turn = (x, n) => (x >>> n) | (x << (32 - n));

export function sha256(data) {
  const h = START.slice();
  const size = ((data.length + 9 + 63) >> 6) << 6;
  const all = new Uint8Array(size);
  all.set(data);
  all[data.length] = 0x80;
  const view = new DataView(all.buffer);
  view.setUint32(size - 8, Math.floor(data.length / 2 ** 29));
  view.setUint32(size - 4, data.length << 3);
  const w = new Uint32Array(64);
  for (let at = 0; at < size; at += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(at + 4 * i);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15];
      const b = w[i - 2];
      const s0 = turn(a, 7) ^ turn(a, 18) ^ (a >>> 3);
      const s1 = turn(b, 17) ^ turn(b, 19) ^ (b >>> 10);
      w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    const v = Array.from(h);
    for (let i = 0; i < 64; i++) {
      const [a, b, c, d, e, f, g] = v;
      const s1 = turn(e, 6) ^ turn(e, 11) ^ turn(e, 25);
      const one = (v[7] + s1 + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const s0 = turn(a, 2) ^ turn(a, 13) ^ turn(a, 22);
      const two = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      v[7] = g;
      v[6] = f;
      v[5] = e;
      v[4] = (d + one) | 0;
      v[3] = c;
      v[2] = b;
      v[1] = a;
      v[0] = (one + two) | 0;
    }
    for (let i = 0; i < 8; i++) h[i] += v[i];
  }
  const out = new Uint8Array(32);
  const end = new DataView(out.buffer);
  h.forEach((x, i) => end.setUint32(4 * i, x));
  return out;
}

const join = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

export function hmac(key, data) {
  const k = new Uint8Array(64);
  k.set(key.length > 64 ? sha256(key) : key);
  const inner = sha256(
    join(
      k.map((b) => b ^ 0x36),
      data,
    ),
  );
  return sha256(
    join(
      k.map((b) => b ^ 0x5c),
      inner,
    ),
  );
}

export function hkdf(key, salt, info, length) {
  const prk = hmac(salt.length ? salt : new Uint8Array(32), key);
  const blocks = [];
  let last = new Uint8Array(0);
  for (let i = 1; (i - 1) * 32 < length; i++) {
    last = hmac(prk, join(last, info, Uint8Array.of(i)));
    blocks.push(last);
  }
  return join(...blocks).slice(0, length);
}

/** Looks at every byte, also after the first wrong one. */
export function same(a, b) {
  if (a.length !== b.length) return false;
  let wrong = 0;
  for (let i = 0; i < a.length; i++) wrong |= a[i] ^ b[i];
  return wrong === 0;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const utf8 = (s) => encoder.encode(s);

/** base64url without padding. */
export function toText(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function toBytes(text) {
  const s = atob(String(text).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
export const random = (n) => crypto.getRandomValues(new Uint8Array(n));

// ---------------------------------------------------------------- the console's messages

const MARK = 'mp-console 1|';
const proofOf = (key, ...words) => toText(hmac(key, utf8(MARK + words.join('|'))));

/** The first message of a phone that has read the code; the secret itself is never sent. */
export function pairRequest(secret, id, nonce, name) {
  return { p: id, n: nonce, w: name, m: proofOf(secret, 'pair', id, nonce, name) };
}

/** What the TV answered: the session with its keys, or null when it was not that TV. */
export function pairAnswer(secret, id, nonce, a) {
  const m = proofOf(secret, 'paired', id, nonce, a.s, a.n, a.t, a.u, a.w);
  if (!same(utf8(m), utf8(String(a.m)))) return null;
  return { session: a.s, keys: toText(sessionKeys(secret, nonce, a.n, a.s)), until: a.u };
}

export const sessionKeys = (secret, phoneNonce, tvNonce, session) =>
  hkdf(secret, utf8(`${phoneNonce}|${tvNonce}`), utf8(MARK + session), 128);

/** Counter mode: HMAC makes the bytes that are laid over the text. The same call undoes it. */
function hide(key, nonce, text) {
  const out = text.slice();
  for (let at = 0, block = 0; at < out.length; block++) {
    const over = hmac(key, utf8(`${nonce}|${block}`));
    for (let i = 0; i < 32 && at < out.length; i++) out[at++] ^= over[i];
  }
  return out;
}

const KEY_AT = { up: 0, down: 64 };
const keysFor = (keys, way) => [
  keys.subarray(KEY_AT[way], KEY_AT[way] + 32),
  keys.subarray(KEY_AT[way] + 32, KEY_AT[way] + 64),
];

/** way: 'up' to the TV, 'down' from it. keys: the 128 bytes of sessionKeys. */
export function seal(keys, way, session, counter, at, nonce, text) {
  const [proofKey, hideKey] = keysFor(keys, way);
  const b = toText(hide(hideKey, nonce, utf8(text)));
  return {
    s: session,
    c: counter,
    t: at,
    n: nonce,
    b,
    m: proofOf(proofKey, way, session, counter, at, nonce, b),
  };
}

/** The text, or null when it was not made for this message or was changed. */
export function open(keys, way, session, counter, m) {
  const [proofKey, hideKey] = keysFor(keys, way);
  if (m.s !== session || m.c !== counter) return null;
  const proof = proofOf(proofKey, way, session, counter, m.t, m.n, m.b);
  if (!same(utf8(proof), utf8(String(m.m)))) return null;
  return decoder.decode(hide(hideKey, m.n, toBytes(m.b)));
}
