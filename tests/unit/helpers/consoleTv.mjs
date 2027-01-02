// A stand-in for the TV's console (ConsoleServer.java and ConsolePhones.java), with Node's own
// cryptography: for the browser test of the phone's page, and to make console-vectors.jsonl, which
// the app's Java and the page's JavaScript are both tested with.
//
//   node tests/unit/helpers/consoleTv.mjs vectors > android/app/src/test/resources/console-vectors.jsonl
//   node tests/unit/helpers/consoleTv.mjs serve [port]     a TV to look at in a browser
import { createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MARK = 'mp-console 1|';
const PAGE = fileURLToPath(
  new URL('../../../android/app/src/console/assets/console', import.meta.url),
);
const hmac = (key, text) => createHmac('sha256', key).update(text).digest();
const b64 = (bytes) => Buffer.from(bytes).toString('base64url');

export const proof = (key, ...words) => b64(hmac(key, MARK + words.join('|')));
export const keysOf = (secret, phoneNonce, tvNonce, session) =>
  Buffer.from(hkdfSync('sha256', secret, `${phoneNonce}|${tvNonce}`, MARK + session, 128));

function hide(key, nonce, bytes) {
  const out = Buffer.from(bytes);
  for (let i = 0; i < out.length; i++) {
    if (i % 32 === 0) hide.over = hmac(key, `${nonce}|${i / 32}`);
    out[i] ^= hide.over[i % 32];
  }
  return out;
}
const AT = { up: 0, down: 64 };
export function seal(keys, way, session, c, t, n, text) {
  const b = b64(hide(keys.subarray(AT[way] + 32, AT[way] + 64), n, Buffer.from(text)));
  const key = keys.subarray(AT[way], AT[way] + 32);
  return { s: session, c, t, n, b, m: proof(key, way, session, c, t, n, b) };
}

// ---------------------------------------------------------------- the shared test file

export function vectors() {
  const out = [];
  // Always the same "random" bytes, so that the file only changes when the protocol does.
  const some = (name, n) => createHash('sha256').update(name).digest().subarray(0, n);
  for (const text of [
    '',
    'abc',
    'தமிழ்',
    'a'.repeat(55),
    'a'.repeat(56),
    'a'.repeat(64),
    'x'.repeat(1000),
  ])
    out.push({ do: 'sha256', text, hex: createHash('sha256').update(text).digest('hex') });
  for (const [key, text] of [
    ['key', 'The quick brown fox jumps over the lazy dog'],
    ['k'.repeat(64), 'x'],
    ['k'.repeat(65), 'x'],
    ['', ''],
  ])
    out.push({ do: 'hmac', key, text, hex: hmac(key, text).toString('hex') });
  const secret = some('secret', 16);
  const [p, n, s, tn] = ['phone', 'phone nonce', 'session', 'tv nonce'].map((x) =>
    b64(some(x, 16)),
  );
  const w = 'Anu’s "phone"';
  const tv = 'டிவி 1';
  const t = 1_800_000_000_000;
  const u = t + 12 * 3_600_000;
  out.push({ do: 'pair', secret: b64(secret), p, n, w, m: proof(secret, 'pair', p, n, w) });
  const m = proof(secret, 'paired', p, n, s, tn, t, u, tv);
  out.push({ do: 'paired', secret: b64(secret), p, pn: n, s, n: tn, t, u, w: tv, m });
  const keys = keysOf(secret, n, tn, s);
  out.push({ do: 'keys', secret: b64(secret), pn: n, n: tn, s, keys: b64(keys) });
  for (const way of ['up', 'down'])
    for (const text of ['', '{"a":"state"}', `{"alias":"${'அனு '.repeat(40)}"}`]) {
      const nonce = b64(some(way + text, 12));
      const c = t + text.length;
      out.push({
        do: 'seal',
        way,
        keys: b64(keys),
        text,
        ...seal(keys, way, s, c, t, nonce, text),
      });
    }
  return out;
}

// ---------------------------------------------------------------- a TV

const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const FILES = {
  '/': 'index.html',
  '/console.js': 'console.js',
  '/crypto.js': 'crypto.js',
  '/console.css': 'console.css',
};
/** The same words as in ConsoleServer.java (checked by console.test.ts). */
export const POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src http:; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/**
 * desk(ask, phone): what the TV's page answers, an object. Returns {url, secret(), phones, log,
 * close()}; `trouble` can be set to 'offline' (no answer at all) or 'slow'.
 */
export async function startTv({ desk, name = 'Station 1', port = 0, host = '127.0.0.1' }) {
  const phones = new Map();
  let secret = randomBytes(16);
  const tv = { phones, log: [], trouble: '', clock: 0, pageUrl: '' };
  const now = () => Date.now() + tv.clock;
  const server = createServer((req, res) => {
    const send = (status, type, body = '', more = {}) =>
      res
        .writeHead(status, {
          'content-type': type,
          'content-security-policy': POLICY,
          'cache-control': 'no-store',
          ...more,
        })
        .end(body);
    if (tv.trouble === 'offline') return void req.socket.destroy();
    if (req.headers.host !== new URL(tv.url).host) return void send(421, 'text/plain');
    if (req.method === 'GET') {
      const file = FILES[req.url];
      if (!file) return void send(404, 'text/plain');
      const body = readFileSync(path.join(PAGE, file));
      return void send(200, `${TYPES[file.split('.').pop()]}; charset=utf-8`, body);
    }
    if (req.method !== 'POST' || req.url !== '/m') return void send(404, 'text/plain');
    const parts = [];
    req.on('data', (d) => parts.push(d));
    req.on('end', () => void answer(JSON.parse(Buffer.concat(parts).toString()), send, req));
  });
  async function answer(m, send, req) {
    const json = 'application/json';
    const own = req.headers.origin === tv.url.slice(0, -1);
    tv.log.push(m);
    if (m.p) {
      if (!own || m.m !== proof(secret, 'pair', m.p, m.n, m.w)) return send(403, 'text/plain');
      const [s, n] = [b64(randomBytes(16)), b64(randomBytes(16))];
      const t = now();
      const u = t + 12 * 3_600_000;
      phones.set(s, { keys: keysOf(secret, m.n, n, s), name: m.w, last: 0, ended: false });
      const a = { s, n, t, u, w: name, m: proof(secret, 'paired', m.p, m.n, s, n, t, u, name) };
      secret = randomBytes(16);
      return send(200, json, JSON.stringify(a));
    }
    const phone = phones.get(m.s);
    const right = phone && proof(phone.keys.subarray(0, 32), 'up', m.s, m.c, m.t, m.n, m.b);
    if (!right || !timingSafeEqual(Buffer.from(right), Buffer.from(m.m.padEnd(43).slice(0, 43))))
      return send(403, 'text/plain');
    const cors = own ? {} : { 'access-control-allow-origin': req.headers.origin };
    if (m.c <= phone.last) return send(409, 'text/plain', '', cors);
    phone.last = m.c;
    const ask = () =>
      JSON.parse(hide(phone.keys.subarray(32, 64), m.n, Buffer.from(m.b, 'base64url')).toString());
    let say;
    if (phone.ended) say = { e: 'ended' };
    else if (Math.abs(m.t - now()) > 60_000) say = { e: 'time' };
    else if (ask().a === 'bye') {
      phone.ended = true;
      say = { e: 'ended' };
    } else say = await desk(ask(), phone);
    const sealed = seal(
      phone.keys,
      'down',
      m.s,
      m.c,
      now(),
      b64(randomBytes(12)),
      JSON.stringify(say),
    );
    return send(200, json, JSON.stringify(sealed), cors);
  }
  await new Promise((done) => server.listen(port, host, done));
  tv.url = `http://${host}:${server.address().port}/`;
  tv.codeUrl = () => `${tv.url}#c=${b64(secret)}`;
  tv.close = () =>
    new Promise((done) => {
      server.closeAllConnections();
      server.close(() => done());
    });
  return tv;
}

// ---------------------------------------------------------------- a made-up desk

/** Enough of a desk for the page: the same words as the real one (consoleBridge.ts). */
export function playDesk({ pin = '4711', name = 'Station 1', now = () => Date.now() } = {}) {
  const packages = [
    { id: 'm10', name: '10 minutes', minutes: 10, pricePaise: 10000, demo: false },
    { id: 'm20', name: '20 minutes', minutes: 20, pricePaise: 18000, demo: false },
    { id: 'm30', name: '30 minutes', minutes: 30, pricePaise: 25000, demo: false },
    { id: 'demo', name: 'Free demonstration', minutes: 3, pricePaise: 0, demo: true },
  ];
  const games = [
    { id: 'cricket', name: 'Cricket' },
    { id: 'skybound', name: 'Skybound' },
    { id: 'paint-your-world', name: 'Paint Your World' },
  ];
  const d = {
    session: null,
    queue: [],
    emergency: false,
    who: null,
    mayStart: true,
    done: [],
    ids: new Set(),
  };
  let since = now();
  const spend = () => {
    if (d.session?.state === 'running') d.session.playedMs += now() - since;
    since = now();
  };
  const problem = (why) => ({ a: 'done', ok: false, why });
  const view = () => {
    spend();
    const s = d.session;
    return {
      station: { id: 'x', name },
      at: now(),
      camera: { state: 'ok', line: 'The camera sees the player' },
      game: s
        ? games.find((g) => g.id === s.game) && {
            ...games.find((g) => g.id === s.game),
            phase: 'playing',
          }
        : null,
      session: s && {
        ...s,
        remainingMs: s.budgetMs === null ? null : Math.max(0, s.budgetMs - s.playedMs),
        waiting: s.state === 'paused' ? ['operator'] : [],
      },
      queue: d.queue,
      games,
      packages,
      emergency: d.emergency,
      mayStart: d.mayStart,
      warnings: [],
    };
  };
  function run(c) {
    spend();
    if (c.do === 'emergency') {
      d.emergency = true;
      if (d.session) d.session.state = 'paused';
      return null;
    }
    if (!d.who) return 'not_signed_in';
    const s = d.session;
    if (c.do === 'start') {
      if (s || d.emergency) return 'busy';
      const p = packages.find((x) => x.id === c.packageId);
      if (!p.demo && !d.mayStart) return 'not_licensed';
      const q = d.queue.find((x) => x.id === c.queueId);
      d.queue = d.queue.filter((x) => x !== q);
      d.session = {
        id: String(d.done.length),
        alias: c.alias || q?.alias || '',
        packageName: p.name,
        state: 'running',
        demo: p.demo,
        budgetMs: p.minutes * 60_000,
        playedMs: 0,
        unpaid: c.pay.how === 'later',
        game: 'cricket',
      };
    } else if (c.do === 'queue_add')
      d.queue = [
        ...d.queue,
        {
          id: `q${d.done.length}`,
          alias: c.alias,
          packageId: c.packageId,
          at: now(),
          greeting: '',
        },
      ];
    else if (c.do === 'queue_remove') d.queue = d.queue.filter((x) => x.id !== c.entryId);
    else if (c.do === 'resume') {
      d.emergency = false;
      if (s) s.state = 'running';
    } else if (!s) return 'no_session';
    else if (c.do === 'pause') s.state = 'paused';
    else if (c.do === 'extend') s.budgetMs += c.minutes * 60_000;
    else if (c.do === 'end') d.session = null;
    else if (c.do === 'change_game') s.game = c.game;
    return null;
  }
  d.answer = (ask) => {
    if (ask.a === 'state') return { a: 'state', view: view(), who: d.who };
    if (ask.a === 'pin') {
      if (ask.pin !== pin) return { a: 'pin', who: null, waitMs: 0 };
      d.who = { role: 'operator', name: 'Anu' };
      return { a: 'pin', who: d.who, waitMs: 0 };
    }
    if (ask.a === 'out') {
      d.who = null;
      return { a: 'pin', who: null, waitMs: 0 };
    }
    if (ask.a !== 'do') return problem('unknown');
    if (d.ids.has(ask.id)) return { a: 'done', ok: true };
    const why = run(ask.cmd);
    if (why) return problem(why);
    d.ids.add(ask.id);
    d.done.push(ask.cmd);
    return { a: 'done', ok: true };
  };
  return d;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'vectors') for (const v of vectors()) console.log(JSON.stringify(v));
  if (process.argv[2] === 'serve') {
    const d = playDesk();
    const tv = await startTv({ desk: d.answer, port: Number(process.argv[3] ?? 0) });
    console.log(tv.codeUrl());
  }
}
