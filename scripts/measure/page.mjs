/**
 * What the measuring and endurance scripts share: a browser whose page counts everything it still
 * holds (graphics objects and their bytes, workers, sounds, cameras, timers, listeners), and a
 * made-up player. Needs a dev server; MP_URL is its address (default http://localhost:5190):
 *   npm run dev -w @mp/web -- --port 5190
 */
import { chromium } from '@playwright/test';

export const BASE = (process.env['MP_URL'] ?? 'http://localhost:5190').replace(/\/$/, '');
export const GAMES = [
  'skybound',
  'wall-volley',
  'cricket',
  'ring-rivals',
  'dance-twin',
  'brain-jump',
  'motion-warriors',
  'paint-your-world',
];

/** Runs in the page before anything else. Everything it knows is in `window.__held`. */
export function countEverything() {
  const held = {
    gl: {},
    textureBytes: 0,
    bufferBytes: 0,
    contexts: new Set(),
    draws: 0,
    points: 0,
    /** The heaviest single picture since `held.frame` was last set to zeros. */
    frame: { draws: 0, points: 0, frames: 0 },
    workers: new Set(),
    sounds: new Set(),
    tracks: new Set(),
    intervals: new Set(),
    timeouts: new Set(),
    listeners: new Map(),
    urls: new Set(),
  };
  window.__held = held;

  // ---- The graphics chip. What is lost together with its context is not held any more.
  const P = WebGL2RenderingContext.prototype;
  const of = new WeakMap(); // context -> { kind -> Set }, and bytes of each object
  const books = (gl) => {
    let b = of.get(gl);
    if (!b) {
      b = { sets: {}, bytes: new Map(), bound: new Map(), unit: 0 };
      of.set(gl, b);
      held.contexts.add(gl);
      gl.canvas?.addEventListener?.('webglcontextlost', () => held.contexts.delete(gl));
    }
    return b;
  };
  for (const kind of [
    'Texture',
    'Buffer',
    'Framebuffer',
    'VertexArray',
    'Program',
    'Renderbuffer',
  ]) {
    const [make, drop] = [P[`create${kind}`], P[`delete${kind}`]];
    P[`create${kind}`] = function (...a) {
      const made = make.apply(this, a);
      if (made) (books(this).sets[kind] ??= new Set()).add(made);
      return made;
    };
    P[`delete${kind}`] = function (x) {
      books(this).sets[kind]?.delete(x);
      books(this).bytes.delete(x);
      return drop.call(this, x);
    };
  }
  const active = P.activeTexture;
  P.activeTexture = function (unit) {
    books(this).unit = unit;
    return active.call(this, unit);
  };
  const bindTexture = P.bindTexture;
  P.bindTexture = function (target, t) {
    const b = books(this);
    b.bound.set(`${b.unit} ${target}`, t);
    return bindTexture.call(this, target, t);
  };
  const bindBuffer = P.bindBuffer;
  P.bindBuffer = function (target, x) {
    books(this).bound.set(target, x);
    return bindBuffer.call(this, target, x);
  };
  const CUBE = 0x8513;
  const face = (target) => (target >= 0x8515 && target <= 0x851a ? CUBE : target);
  /** Bytes of one dot, near enough: what the format says. */
  const wide = (format, type) => {
    const sized = { 0x8058: 4, 0x8c43: 4, 0x881a: 8, 0x8814: 16, 0x8229: 1, 0x822b: 2, 0x8051: 3 };
    if (sized[format]) return sized[format];
    if ([0x8cac, 0x88f0, 0x81a6, 0x8d62].includes(format)) return 4;
    if (format === 0x81a5) return 2;
    const channels = { 0x1903: 1, 0x8227: 2, 0x1907: 3, 0x1906: 1, 0x1909: 1 }[format] ?? 4;
    return channels * ({ 0x1406: 4, 0x140b: 2, 0x8d61: 2 }[type] ?? 1);
  };
  const keep = (gl, target, level, bytes) => {
    const b = books(gl);
    const t = b.bound.get(`${b.unit} ${face(target)}`);
    if (!t) return;
    const parts = b.bytes.get(t) ?? new Map();
    parts.set(`${target} ${level}`, bytes);
    b.bytes.set(t, parts);
  };
  const texImage2D = P.texImage2D;
  P.texImage2D = function (...a) {
    const [target, level, format] = a;
    const source = a.length <= 6 ? a[5] : null;
    const w = source ? (source.videoWidth ?? source.width) : a[3];
    const h = source ? (source.videoHeight ?? source.height) : a[4];
    const type = a.length <= 6 ? a[4] : a[7];
    keep(this, target, level, (w || 0) * (h || 0) * wide(format, type));
    return texImage2D.apply(this, a);
  };
  const compressed = P.compressedTexImage2D;
  P.compressedTexImage2D = function (...a) {
    const data = a.find((x) => ArrayBuffer.isView(x));
    keep(this, a[0], a[1], data?.byteLength ?? 0);
    return compressed.apply(this, a);
  };
  const texStorage2D = P.texStorage2D;
  P.texStorage2D = function (target, levels, format, w, h) {
    let bytes = 0;
    for (let i = 0; i < levels; i++) bytes += (w >> i || 1) * (h >> i || 1) * wide(format);
    keep(this, target, 0, bytes * (target === CUBE ? 6 : 1));
    return texStorage2D.call(this, target, levels, format, w, h);
  };
  const mipmap = P.generateMipmap;
  P.generateMipmap = function (target) {
    const b = books(this);
    const parts = b.bytes.get(b.bound.get(`${b.unit} ${target}`));
    if (parts) {
      let base = 0;
      for (const [k, v] of parts) if (k.endsWith(' 0')) base += v;
      parts.set('mips 1', Math.round(base / 3));
    }
    return mipmap.call(this, target);
  };
  const bufferData = P.bufferData;
  P.bufferData = function (...a) {
    const b = books(this);
    const x = b.bound.get(a[0]);
    const bytes = typeof a[1] === 'number' ? a[1] : (a[1]?.byteLength ?? 0);
    if (x) b.bytes.set(x, new Map([['all 0', bytes]]));
    return bufferData.apply(this, a);
  };
  for (const name of [
    'drawElements',
    'drawArrays',
    'drawElementsInstanced',
    'drawArraysInstanced',
  ]) {
    const own = P[name];
    P[name] = function (...a) {
      held.draws++;
      const count = name.startsWith('drawArrays') ? a[2] : a[1];
      held.points += count * (name.endsWith('Instanced') ? a.at(-1) : 1);
      return own.apply(this, a);
    };
  }
  let [draws, points] = [0, 0];
  const look = () => {
    const now = held.draws - draws;
    if (now) {
      held.frame.frames++;
      held.frame.draws = Math.max(held.frame.draws, now);
      held.frame.points = Math.max(held.frame.points, held.points - points);
    }
    [draws, points] = [held.draws, held.points];
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
  held.graphics = () => {
    const out = { contexts: 0, textureMB: 0, bufferMB: 0 };
    for (const gl of held.contexts) {
      if (gl.isContextLost()) continue;
      out.contexts++;
      const b = of.get(gl);
      for (const [kind, set] of Object.entries(b.sets)) out[kind] = (out[kind] ?? 0) + set.size;
      for (const [x, parts] of b.bytes)
        for (const v of parts.values())
          if (x instanceof WebGLTexture) out.textureMB += v / 1048576;
          else out.bufferMB += v / 1048576;
    }
    out.textureMB = +out.textureMB.toFixed(1);
    out.bufferMB = +out.bufferMB.toFixed(1);
    return out;
  };

  // ---- Workers, sounds, cameras, timers, addresses of files in memory.
  const RealWorker = window.Worker;
  window.Worker = class extends RealWorker {
    constructor(...a) {
      super(...a);
      held.workers.add(this);
    }
    terminate() {
      held.workers.delete(this);
      super.terminate();
    }
  };
  for (const name of ['AudioContext', 'webkitAudioContext']) {
    const Real = window[name];
    if (!Real) continue;
    window[name] = class extends Real {
      constructor(...a) {
        super(...a);
        held.sounds.add(this);
        this.addEventListener('statechange', () => {
          if (this.state === 'closed') held.sounds.delete(this);
        });
      }
    };
  }
  // Counted, and let go of again: holding them here would be the very leak this looks for.
  const watch = (t) => {
    for (const other of held.tracks) if (other.readyState !== 'live') held.tracks.delete(other);
    held.tracks.add(t);
  };
  const devices = navigator.mediaDevices;
  if (devices?.getUserMedia) {
    const own = devices.getUserMedia.bind(devices);
    devices.getUserMedia = async (c) => {
      if (held.cameraFails) throw new DOMException('made up', held.cameraFails);
      const stream = await own(c);
      for (const t of stream.getTracks()) watch(t);
      return stream;
    };
    const clone = MediaStreamTrack.prototype.clone;
    MediaStreamTrack.prototype.clone = function () {
      const t = clone.call(this);
      watch(t);
      return t;
    };
  }
  held.camerasOn = () => [...held.tracks].filter((t) => t.readyState === 'live').length;
  const [every, stopEvery] = [window.setInterval, window.clearInterval];
  window.setInterval = (...a) => {
    const id = every(...a);
    held.intervals.add(id);
    return id;
  };
  window.clearInterval = (id) => {
    held.intervals.delete(id);
    stopEvery(id);
  };
  const [make, revoke] = [URL.createObjectURL, URL.revokeObjectURL];
  URL.createObjectURL = (x) => {
    const u = make.call(URL, x);
    held.urls.add(u);
    return u;
  };
  URL.revokeObjectURL = (u) => {
    held.urls.delete(u);
    revoke.call(URL, u);
  };

  // ---- Listeners on what outlives a page of the app.
  const nameOf = (t) =>
    t === window || t === undefined || t === null
      ? 'window'
      : t === document
        ? 'document'
        : t === document.body
          ? 'body'
          : t === navigator.mediaDevices
            ? 'mediaDevices'
            : null;
  const known = new WeakMap();
  const change = (name, type, by) =>
    held.listeners.set(`${name} ${type}`, (held.listeners.get(`${name} ${type}`) ?? 0) + by);
  const [on, off] = [
    EventTarget.prototype.addEventListener,
    EventTarget.prototype.removeEventListener,
  ];
  const keyOf = (type, o) => `${type} ${o === true || o?.capture === true}`;
  EventTarget.prototype.addEventListener = function (type, cb, o) {
    const target = this ?? window;
    const name = nameOf(target);
    if (cb && name && !o?.once) {
      const list = known.get(cb) ?? [];
      const key = keyOf(type, o);
      if (!list.some(([t, k]) => t === target && k === key)) {
        list.push([target, key]);
        known.set(cb, list);
        change(name, type, 1);
        o?.signal?.addEventListener('abort', () => change(name, type, -1), { once: true });
      }
    }
    return on.call(target, type, cb, o);
  };
  EventTarget.prototype.removeEventListener = function (type, cb, o) {
    const target = this ?? window;
    const list = cb && known.get(cb);
    const key = keyOf(type, o);
    const at = list ? list.findIndex(([t, k]) => t === target && k === key) : -1;
    if (at >= 0) {
      list.splice(at, 1);
      change(nameOf(target), type, -1);
    }
    return off.call(target, type, cb, o);
  };
  held.tell = () => ({
    graphics: held.graphics(),
    workers: held.workers.size,
    sounds: held.sounds.size,
    cameras: held.camerasOn(),
    intervals: held.intervals.size,
    fileUrls: held.urls.size,
    listening: [...held.listeners.values()].reduce((a, b) => a + b, 0),
  });
}

/** What the browser says beside the point: software graphics, the tracker, a shirt that is read twice. */
const NOISE =
  /GPU stall|Allow attribute|GL Driver|GroupMarkerNotSet|error checking is disabled|TensorFlow|Feedback manager|\[vite\]|swiftshader|Automatic fallback to software|powerPreference|inference_feedback|Created TensorFlow|landmark_projection|willReadFrequently/i;

export async function launch({ width = 640, height = 360, args = [] } = {}) {
  const browser = await chromium.launch({
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
      '--enable-precise-memory-info',
      '--js-flags=--expose-gc',
      ...args,
    ],
  });
  const context = await browser.newContext({
    viewport: { width, height },
    permissions: ['camera'],
    acceptDownloads: true,
  });
  await context.addInitScript(countEverything);
  return { browser, context };
}

/** A page that writes down what goes wrong, and can say what it holds after the garbage is gone. */
export async function watched(context) {
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (!['error', 'warning'].includes(m.type()) || NOISE.test(m.text())) return;
    errors.push(`[${m.type()}] ${m.text().slice(0, 300)}`);
  });
  page.on('pageerror', (e) =>
    errors.push(`[page] ${e.message} ${(e.stack ?? '').split('\n').slice(1, 4).join(' ')}`),
  );
  page.on('crash', () => errors.push('[crash] the page is gone'));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('HeapProfiler.enable');
  async function held() {
    for (let i = 0; i < 3; i++) await cdp.send('HeapProfiler.collectGarbage');
    const { metrics } = await cdp.send('Performance.getMetrics');
    const of = (name) => metrics.find((m) => m.name === name)?.value ?? 0;
    return {
      heapMB: +(of('JSHeapUsedSize') / 1048576).toFixed(2),
      nodes: of('Nodes'),
      domListeners: of('JSEventListeners'),
      ...(await page.evaluate(() => window.__held.tell())),
    };
  }
  return { page, cdp, errors, held };
}

/** Another page of the app, by its own router and not as a new load. */
export const goTo = (page, to) =>
  page.evaluate((to) => {
    history.pushState({}, '', to);
    dispatchEvent(new PopStateEvent('popstate', { state: {} }));
  }, to);

/** Waiting for a function keeps no element alive, as waiting for a locator does. */
export const until = (page, fn, arg = null, timeout = 90_000) =>
  page.waitForFunction(fn, arg, { timeout, polling: 200 }).then((h) => h.dispose());

/** Runs in the page: who stands in front of the camera. */
export const person = (page, state) =>
  page.evaluate((state) => {
    const seen = state !== 'nobody';
    window.__mpBody?.setBody({
      hint: seen ? 'ok' : 'no_body',
      readyProgress: seen ? 1 : 0,
      sideways: 0,
      raised: state === 'hand up' ? 'right' : null,
    });
  }, state);

/** The program of the game is there, its camera too, and nothing is being fetched any more. */
export const gameReady = (page, game) =>
  until(
    page,
    (game) =>
      document.querySelector(`[data-game="${game}"]`) !== null &&
      window.__mpBody?.state === 'running' &&
      document.querySelector('.game-cover') === null,
    game,
  );

/** A raised hand until the round runs; a hand counts only once it was down. */
export async function startRound(page, timeout = 60_000) {
  const until = Date.now() + timeout;
  const phase = () =>
    page.evaluate(() => document.querySelector('.playground')?.dataset['session'] ?? 'gone');
  while (Date.now() < until) {
    await person(page, 'standing');
    await page.waitForTimeout(700);
    await person(page, 'hand up');
    for (let i = 0; i < 16; i++) {
      if (/countdown|playing/.test(await phase())) {
        await person(page, 'standing');
        return true;
      }
      await page.waitForTimeout(250);
    }
  }
  return false;
}
