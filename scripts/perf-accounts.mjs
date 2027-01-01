#!/usr/bin/env node
// Is the app slower or bigger than before? Builds two copies of this repository and measures both on this computer,
// in turns, so that whatever else the computer does hits both alike:
//   node scripts/perf-accounts.mjs --base ../before --branch . --out reports/perf [--runs 7] [--built]
// Accounts stay off in both, as in every normal build. Writes speed.json and speed.md. The numbers are for comparing
// two versions on one computer without a graphics card; they say nothing about a real phone or TV.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';

const { values: o } = parseArgs({
  options: {
    base: { type: 'string' },
    branch: { type: 'string', default: '.' },
    out: { type: 'string', default: 'reports/perf' },
    runs: { type: 'string', default: '7' },
    built: { type: 'boolean', default: false },
  },
});
if (!o.base) throw new Error('--base FOLDER: the copy to compare with');
const RUNS = Number(o.runs);
const versions = [
  ['before', path.resolve(o.base)],
  ['now', path.resolve(o.branch)],
];

/** What nobody set by accident: no address of an account server, in neither of them. */
const env = { ...process.env };
delete env.VITE_ACCOUNTS_API;
function build(root) {
  const r = spawnSync('npx vite build --logLevel error', {
    cwd: path.join(root, 'apps/web'),
    env,
    stdio: 'inherit',
    shell: true,
  });
  if (r.status !== 0) throw new Error(`The build in ${root} failed`);
}

const TYPES = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  wasm: 'application/wasm',
  json: 'application/json',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
};
/** The same small server for both. It keeps a list of what was asked for. */
async function serve(dist) {
  const asked = [];
  const server = createServer((req, res) => {
    const where = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    asked.push(where);
    let file = path.join(dist, path.normalize(where));
    if (!file.startsWith(dist) || !existsSync(file) || statSync(file).isDirectory()) {
      if (path.extname(where)) {
        res.writeHead(404).end();
        return;
      }
      file = path.join(dist, 'index.html');
    }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file).slice(1)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(readFileSync(file));
  });
  await new Promise((go) => server.listen(0, '127.0.0.1', go));
  return { asked, server, address: `http://localhost:${server.address().port}` };
}

const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  if (!s.length) return NaN;
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const part = (list, p) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * p)];

function sizes(dist) {
  const out = {};
  const add = (name, bytes) => (out[name] = (out[name] ?? 0) + bytes);
  for (const f of readdirSync(path.join(dist, 'assets'))) {
    if (!/\.(js|css)$/.test(f)) continue;
    const bytes = readFileSync(path.join(dist, 'assets', f));
    const kind = f.endsWith('.js') ? 'scripts' : 'styles';
    add(`all ${kind}, KB`, bytes.length / 1024);
    add(`all ${kind}, packed, KB`, gzipSync(bytes).length / 1024);
  }
  return out;
}
/** What the browser fetched until the menu stood there. */
function firstLoad(dist, asked) {
  const files = [...new Set(asked)].map((a) => (a === '/' ? '/index.html' : a));
  const there = files.filter((a) => /\.(html|js|css|woff2)$/.test(a) && existsSync(dist + a));
  const bytes = there.map((a) => readFileSync(dist + a));
  return {
    'first visit: files': there.length,
    'first visit, KB': bytes.reduce((n, b) => n + b.length, 0) / 1024,
    'first visit, packed, KB': bytes.reduce((n, b) => n + gzipSync(b).length, 0) / 1024,
  };
}

async function measure(browser, { dist, asked, address }) {
  const out = {};
  const strange = [];
  const context = await browser.newContext({ viewport: { width: 640, height: 360 } });
  context.on('request', (r) => {
    const url = new URL(r.url());
    if (/^http/.test(url.protocol) && (url.origin !== address || /\/v1\//.test(url.pathname)))
      strange.push(r.url());
  });
  await context.addInitScript(() => {
    // The calm picture of a TV, as in the browser tests: these computers draw without a graphics card.
    const key = 'motionplay.graphics.v1';
    if (!localStorage.getItem(key)) localStorage.setItem(key, '{"mode":"tv"}');
    window.__speed = { ready: 0, long: [] };
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) window.__speed.long.push([e.startTime, e.duration]);
    }).observe({ type: 'longtask', buffered: true });
    const look = () => {
      if (document.querySelector('[data-testid="play-button"]')) {
        window.__speed.ready = performance.now();
      } else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1024 / 1024;
  };

  // The menu, on a device four times slower than this one.
  asked.length = 0;
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(`${address}/`);
  await page.waitForFunction(() => window.__speed.ready > 0, undefined, { timeout: 60_000 });
  Object.assign(out, firstLoad(dist, asked));
  await page.waitForTimeout(2500);
  const menu = await page.evaluate(() => ({
    ...window.__speed,
    paint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0,
  }));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  out['menu: first picture, ms'] = menu.paint;
  out['menu: ready, ms'] = menu.ready;
  out['menu: long tasks'] = menu.long.length;
  out['menu: long tasks together, ms'] = menu.long.reduce((n, [, ms]) => n + ms, 0);
  out['menu: memory, MB'] = await heap();

  // One run of Skybound with the keyboard and no key pressed: it always ends at the same wall.
  await page.goto(`${address}/play/skybound?source=keyboard&renderer=webgl`);
  const state = (s) => page.locator(`.sb[data-state="${s}"]`).waitFor({ timeout: 60_000 });
  await state('ready');
  out['game: ready, ms'] = await page.evaluate(() => performance.now());
  await page.evaluate(() => {
    window.__frames = [];
    window.__speed.long.length = 0;
    let last = 0;
    const next = (t) => {
      const s = document.querySelector('.sb')?.dataset.state;
      if (s === 'playing' && last) window.__frames.push(t - last);
      last = s === 'playing' ? t : 0;
      if (s !== 'finished') requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  });
  await page.getByRole('button', { name: /Start run/i }).click();
  await state('finished');
  const game = await page.evaluate(() => ({ frames: window.__frames, long: window.__speed.long }));
  if (game.frames.length < 20) throw new Error(`Only ${game.frames.length} frames were seen`);
  out['game: frame time, ms'] = median(game.frames);
  out['game: slowest 5 in 100 frames from, ms'] = part(game.frames, 0.95);
  out['game: long tasks together, ms'] = game.long.reduce((n, [, ms]) => n + ms, 0);
  out['game: memory, MB'] = await heap();
  await context.close();
  return { out, strange };
}

const { chromium } = await import('@playwright/test');
const sites = [];
for (const [name, root] of versions) {
  if (!o.built) build(root);
  const dist = path.join(root, 'apps/web/dist');
  sites.push({ name, dist, sizes: sizes(dist), runs: [], ...(await serve(dist)) });
}
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const strange = new Set();
// The first round warms everything up and does not count.
for (let i = 0; i <= RUNS; i++)
  for (const site of i % 2 ? [...sites].reverse() : sites) {
    const one = await measure(browser, site);
    for (const s of one.strange) strange.add(`${site.name}: ${s}`);
    if (i > 0) site.runs.push(one.out);
    console.log(`${i === 0 ? 'warming up' : `run ${i}`} ${site.name}`, JSON.stringify(one.out));
  }
await browser.close();
for (const s of sites) s.server.close();

const [before, now] = sites;
const rows = [
  ...new Set([
    ...Object.keys(before.sizes),
    ...Object.keys(now.sizes),
    ...Object.keys(now.runs[0]),
  ]),
].map((what) => {
  const of = (s) => {
    const list = what in s.sizes ? [s.sizes[what]] : s.runs.map((r) => r[what] ?? NaN);
    return { median: median(list), least: Math.min(...list), most: Math.max(...list) };
  };
  return { what, before: of(before), now: of(now) };
});
const n = (v) => (v >= 100 ? v.toFixed(0) : v.toFixed(1));
const cell = (v) =>
  v.least === v.most ? n(v.median) : `${n(v.median)} (${n(v.least)} to ${n(v.most)})`;
const table = [
  '| | Before | Now | Difference |',
  '| --- | ---: | ---: | ---: |',
  ...rows.map(({ what, before: b, now: a }) => {
    const more = a.median - b.median;
    const percent = b.median
      ? ` (${more >= 0 ? '+' : ''}${((100 * more) / b.median).toFixed(1)} %)`
      : '';
    return `| ${what} | ${cell(b)} | ${cell(a)} | ${more >= 0 ? '+' : ''}${n(more)}${percent} |`;
  }),
].join('\n');
const text = `# Speed, before and now

The middle of ${RUNS} runs each, in turns on one computer without a graphics card; in brackets the least and the most. Accounts are off in both. The menu was measured with the processor slowed down four times. A difference smaller than the spread of the runs says nothing.

${table}

Requests to an account server or to other addresses: ${strange.size === 0 ? 'none' : [...strange].join(', ')}.
`;
mkdirSync(o.out, { recursive: true });
writeFileSync(
  path.join(o.out, 'speed.json'),
  JSON.stringify(
    { runs: RUNS, rows, all: { before: before.runs, now: now.runs }, strange: [...strange] },
    null,
    2,
  ),
);
writeFileSync(path.join(o.out, 'speed.md'), text);
console.log(`\n${text}\nin ${fileURLToPath(new URL(`file://${path.resolve(o.out)}/`))}`);
if (strange.size) process.exitCode = 1;
