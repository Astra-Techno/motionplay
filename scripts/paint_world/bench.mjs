/**
 * What the measuring scripts of Paint Your World share: a page whose clock is moved by hand, a count
 * of everything asked of the graphics chip, and a made-up player. Needs the dev server
 * (`npm run dev -w @mp/web -- --port 5185`); PW_PORT is its port.
 *
 * Time: `performance.now` and `requestAnimationFrame` are ours. One `step(ms)` is one picture, so
 * minutes of play pass as fast as this computer can work, and always in the same steps. Drawing can
 * be left out (`gl.draw = false`): every other call to the graphics chip is still made, so memory and
 * the time of our own code are true, only no dots are filled.
 */
import { chromium } from '@playwright/test';

/** Runs in the page before anything else. */
function prepare() {
  // ---- The clock
  const real = performance.now.bind(performance);
  const realFrame = window.requestAnimationFrame.bind(window);
  const cancelReal = window.cancelAnimationFrame.bind(window);
  const clock = { byHand: false, now: 0, offset: 0, real };
  performance.now = () => (clock.byHand ? clock.now : real() + clock.offset);
  let queue = new Map();
  let nextId = 1e6;
  window.requestAnimationFrame = (cb) => {
    const id = nextId++;
    queue.set(id, cb);
    if (!clock.byHand) ask();
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    if (!queue.delete(id)) cancelReal(id);
  };
  const run = () => {
    const now = performance.now();
    const due = queue;
    queue = new Map();
    for (const cb of due.values())
      try {
        cb(now);
      } catch (e) {
        reportError(e);
      }
  };
  // One picture of the browser is one of ours, however many asked for it.
  let asked = false;
  const ask = () => {
    if (!asked) realFrame(pump);
    asked = true;
  };
  const pump = () => {
    asked = false;
    if (!clock.byHand) run();
  };
  clock.take = () => {
    clock.now = performance.now();
    clock.byHand = true;
  };
  clock.give = () => {
    clock.offset = clock.now - real();
    clock.byHand = false;
    ask();
  };
  /** One picture, this many ms after the last one. Returns the ms our own code took for it. */
  clock.step = (ms) => {
    clock.now += ms;
    const from = real();
    run();
    return real() - from;
  };
  const channel = new MessageChannel();
  let wake = null;
  channel.port1.onmessage = () => wake?.();
  /** Lets promises, Vue and loading go on. */
  clock.breathe = () =>
    new Promise((done) => {
      wake = done;
      channel.port2.postMessage(0);
    });
  clock.wait = (ms) => new Promise((done) => setTimeout(done, ms));
  window.__clock = clock;

  // ---- The graphics chip
  const gl = {
    draw: true,
    calls: 0,
    /** Dots asked for by whole-picture passes, and passes into a picture. */
    filled: 0,
    sent: 0,
    sends: 0,
    live: {},
    bytes: 0,
  };
  window.__gl = gl;
  const P = WebGL2RenderingContext.prototype;
  for (const kind of [
    'Texture',
    'Buffer',
    'Framebuffer',
    'VertexArray',
    'Program',
    'Shader',
    'Renderbuffer',
  ]) {
    const [make, drop] = [P[`create${kind}`], P[`delete${kind}`]];
    const alive = new Set();
    gl.live[kind] = 0;
    P[`create${kind}`] = function (...a) {
      const made = make.apply(this, a);
      if (made) alive.add(made);
      gl.live[kind] = alive.size;
      return made;
    };
    P[`delete${kind}`] = function (x) {
      alive.delete(x);
      gl.programs?.delete(x);
      gl.live[kind] = alive.size;
      return drop.call(this, x);
    };
    gl[`forget${kind}`] = () => {
      alive.clear();
      gl.live[kind] = 0;
    };
  }
  // Which program fills how many dots, and how often its text looks into a picture.
  const texts = new Map();
  const shaders = new WeakMap();
  let using = null;
  gl.programs = texts;
  const [source, attach, use] = [P.shaderSource, P.attachShader, P.useProgram];
  P.shaderSource = function (shader, text) {
    shaders.set(shader, text);
    return source.call(this, shader, text);
  };
  P.attachShader = function (program, shader) {
    const text = shaders.get(shader) ?? '';
    if (/gl_FragColor|glFragColor/.test(text)) {
      const samplers = [...text.matchAll(/uniform (?:highp )?sampler2D (\w+)/g)].map((m) => m[1]);
      const reads = (text.match(/texture(2D)?\(/g) ?? []).length;
      const own = text
        .replace(/\s+/g, ' ')
        .slice(text.replace(/\s+/g, ' ').lastIndexOf('void main'));
      texts.set(program, {
        samplers: samplers.join(','),
        reads,
        text: own.slice(12, 90),
        dots: 0,
        ms: 0,
      });
    }
    return attach.call(this, program, shader);
  };
  P.useProgram = function (program) {
    using = texts.get(program) ?? null;
    return use.call(this, program);
  };
  const dot = { [0x1406]: new Float32Array(4), [0x1401]: new Uint8Array(4) };
  let view = [0, 0];
  const viewport = P.viewport;
  P.viewport = function (x, y, w, h) {
    view = [w, h];
    return viewport.call(this, x, y, w, h);
  };
  for (const name of [
    'drawElements',
    'drawArrays',
    'drawElementsInstanced',
    'drawArraysInstanced',
  ]) {
    const own = P[name];
    P[name] = function (...a) {
      gl.calls++;
      // Six corners without copies: a pass over the whole picture.
      if (name === 'drawElements' && a[1] === 6) {
        gl.filled += view[0] * view[1];
        if (using) using.dots += view[0] * view[1];
      }
      if (!gl.draw) return;
      if (!gl.timed) return void own.apply(this, a);
      // How long the software takes for this one alone: to compare passes with each other.
      const from = clock.real();
      own.apply(this, a);
      // A picture of ordinary colours can't be read as one of deep ones.
      const kind = this.checkFramebufferStatus(this.FRAMEBUFFER) && gl.timed(this);
      this.readPixels(0, 0, 1, 1, this.RGBA, kind, dot[kind]);
      if (using) using.ms += clock.real() - from;
    };
  }
  for (const name of ['bufferSubData', 'bufferData']) {
    const own = P[name];
    P[name] = function (...a) {
      const data = a.find((x) => ArrayBuffer.isView(x));
      gl.sends++;
      gl.sent += a[4] ? a[4] * (data?.BYTES_PER_ELEMENT ?? 1) : (data?.byteLength ?? 0);
      return own.apply(this, a);
    };
  }

  // ---- Listeners on what outlives a game
  const heard = new Map();
  window.__heard = heard;
  const [on, off] = [
    EventTarget.prototype.addEventListener,
    EventTarget.prototype.removeEventListener,
  ];
  const nameOf = (t) =>
    t === window || t === undefined || t === null
      ? 'window'
      : t === document
        ? 'document'
        : t === document.body
          ? 'body'
          : null;
  const change = (t, type, by) => {
    const name = nameOf(t);
    if (name) heard.set(`${name} ${type}`, (heard.get(`${name} ${type}`) ?? 0) + by);
  };
  const known = new WeakMap();
  EventTarget.prototype.addEventListener = function (type, cb, o) {
    const target = this ?? window;
    const key = `${type} ${o === true || o?.capture === true}`;
    if (cb && nameOf(target) && !o?.once) {
      const list = known.get(cb) ?? [];
      if (!list.some(([t, k]) => t === target && k === key)) {
        list.push([target, key]);
        known.set(cb, list);
        change(target, type, 1);
      }
    }
    return on.call(target, type, cb, o);
  };
  EventTarget.prototype.removeEventListener = function (type, cb, o) {
    const target = this ?? window;
    const key = `${type} ${o === true || o?.capture === true}`;
    const list = cb && known.get(cb);
    const at = list ? list.findIndex(([t, k]) => t === target && k === key) : -1;
    if (at >= 0) {
      list.splice(at, 1);
      change(target, type, -1);
    }
    return off.call(target, type, cb, o);
  };

  // ---- A camera that shows an empty room once in a while: the player is made up below, and the
  // body tracker takes next to nothing from this computer.
  const camera = document.createElement('canvas');
  [camera.width, camera.height] = [320, 240];
  let painter = 0;
  if (navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = camera.getContext('2d');
      let n = 0;
      clearInterval(painter);
      painter = setInterval(
        () => {
          ctx.fillStyle = `rgb(60 60 ${60 + (n++ % 9)})`;
          ctx.fillRect(0, 0, 320, 240);
        },
        window.__slowCamera ? 5000 : 250,
      );
      return camera.captureStream();
    };

  // ---- The made-up player: wrists in body units from the middle of the shoulders, +y down.
  let stamp = 0;
  window.__player = {
    /** null hides a hand; `body: false` is an empty room. */
    show(left, right, { body = true, confidence = 0.95, at = performance.now() } = {}) {
      const hook = window.__mpBody;
      if (!hook) return;
      const PX = 165;
      const place = (x, y, visible = true) => ({ x: 640 + x * PX, y: 245 + y * PX, visible });
      const mid = (a, b) => place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.1);
      const L = left ?? [-0.45, 1.1];
      const R = right ?? [0.45, 1.1];
      stamp = at;
      if (!body) return hook.setBody({ hint: 'no_body', joints: null, timestampMs: stamp });
      hook.setBody({
        ...{ hint: 'ok', readyProgress: 1, confidence, raised: null, sideways: 0 },
        timestampMs: stamp,
        joints: {
          ...{ nose: place(0, -0.42), leftShoulder: place(-0.32, 0) },
          ...{ rightShoulder: place(0.32, 0), leftElbow: mid([-0.32, 0], L) },
          ...{ rightElbow: mid([0.32, 0], R), leftWrist: place(...L, left !== null) },
          ...{ rightWrist: place(...R, right !== null), leftHip: place(-0.2, 1) },
          ...{ rightHip: place(0.2, 1), leftKnee: place(-0.2, 1.8) },
          ...{ rightKnee: place(0.2, 1.8), leftAnkle: place(-0.2, 2.6) },
          ...{ rightAnkle: place(0.2, 2.6) },
        },
      });
    },
    /** A place on the canvas (-1..1, +y up) in body units, for the box in use. */
    reach(side, u, v) {
      const b = window.__paint?.settings.reach ?? {
        lean: 0.18,
        halfWidth: 0.9,
        top: -0.52,
        bottom: 0.62,
      };
      const lean = side === 'left' ? -b.lean : b.lean;
      return [lean + u * b.halfWidth, (b.top + b.bottom) / 2 - (v * (b.bottom - b.top)) / 2];
    },
  };
}

export async function open({
  width = 960,
  height = 540,
  gfx = 'full',
  settings = {},
  query = '',
  errors = [],
  home = false,
} = {}) {
  const port = Number(process.env['PW_PORT'] ?? 5185);
  const browser = await chromium.launch({
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--autoplay-policy=no-user-gesture-required',
      '--js-flags=--expose-gc',
      '--enable-precise-memory-info',
    ],
  });
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true });
  const page = await context.newPage();
  page.on('console', (m) => {
    if (!['error', 'warning'].includes(m.type())) return;
    if (
      /GPU stall|Allow attribute|GL Driver|GroupMarkerNotSet|error checking is disabled|TensorFlow|Feedback manager/.test(
        m.text(),
      )
    )
      return;
    errors.push(`[${m.type()}] ${m.text().slice(0, 400)}`);
  });
  page.on('pageerror', (e) => errors.push(`[page] ${e.message} ${(e.stack ?? '').slice(0, 400)}`));
  await page.addInitScript(prepare);
  await page.addInitScript(
    (s) => {
      if (!localStorage.getItem('paintworld.settings.v1'))
        localStorage.setItem('paintworld.settings.v1', JSON.stringify(s));
    },
    { tutorialSeen: true, reachSeen: true, moti: 'silent', ...settings },
  );
  const game = `/play/paint-your-world?source=webcam&graphics=${gfx}&delegate=cpu&e2e=1${query}`;
  const url = `http://localhost:${port}`;
  await page.goto(home ? `${url}/` : url + game);
  if (!home)
    await page.waitForFunction(() => window.__paint && window.__mpBody, null, {
      timeout: 60_000,
      polling: 200,
    });
  if (!home) {
    // Not waitForSelector: its hold on the button would keep every old screen in memory.
    const ready = () => document.querySelector('[data-testid=pw-start]') !== null;
    await page.waitForFunction(ready, null, { timeout: 60_000 });
  }
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('HeapProfiler.enable');
  /** What is held right now, after the garbage was collected. */
  async function held() {
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.send('HeapProfiler.collectGarbage');
    const { metrics } = await cdp.send('Performance.getMetrics');
    const of = (name) => metrics.find((m) => m.name === name)?.value ?? 0;
    const here = await page.evaluate(() => ({
      gl: { ...window.__gl.live },
      press: window.__paint ? { ...window.__paint.press.held } : null,
      strokes: window.__paint?.painting.stats ?? null,
      heard: [...window.__heard.values()].reduce((a, b) => a + b, 0),
    }));
    return {
      heapMB: +(of('JSHeapUsedSize') / 1048576).toFixed(1),
      nodes: of('Nodes'),
      listeners: of('JSEventListeners'),
      ...here,
    };
  }
  return { browser, page, cdp, held, game, errors };
}
export const mean = (list) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
export const share = (list, k) =>
  [...list].sort((a, b) => a - b)[Math.floor(k * (list.length - 1))] ?? 0;
