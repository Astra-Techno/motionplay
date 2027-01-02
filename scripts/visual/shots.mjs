/**
 * Pictures of every screen, for somebody to look at: each screen at the sizes of a TV, a tablet, a
 * desk and a phone, in English and in Tamil, with sheets that show sixteen of them at once.
 *
 *   node scripts/visual/shots.mjs --out /tmp/look
 *   node scripts/visual/shots.mjs --out /tmp/look --flow home,desk --sizes app,tall --lang ta
 *   node scripts/visual/shots.mjs --list
 *
 * It starts the dev server by itself unless MP_URL says where one runs, and plays with made-up
 * bodies and a drawn camera: no real person is in a picture, and nothing here says how it looks on a
 * real TV. `faults.json` holds what a program can see by itself (audit.mjs); somebody still has to look.
 */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { measure, readTexts } from './audit.mjs';

/** What a TV's browser shows, what the app gets on a TV (half as many pixels, drawn twice), and so on. */
const SIZES = {
  tv: { width: 1920, height: 1080, tv: true },
  app: { width: 960, height: 540, scale: 2, tv: true },
  tv720: { width: 1280, height: 720, tv: true },
  tablet: { width: 1280, height: 800 },
  desktop: { width: 1440, height: 900 },
  phone: { width: 844, height: 390 },
  tall: { width: 390, height: 844 },
};
const { values: args } = parseArgs({
  options: {
    out: { type: 'string', default: 'visual-report' },
    flow: { type: 'string', default: 'all' },
    sizes: { type: 'string', default: Object.keys(SIZES).join(',') },
    lang: { type: 'string', default: 'en,ta' },
    /** Tamil only at these, English at all. */
    tamil: { type: 'string', default: 'app,tall' },
    jobs: { type: 'string', default: '3' },
    /** The flows with a paired phone work only on the port that the pairing server knows: 5180. */
    port: { type: 'string', default: '5194' },
    quality: { type: 'string', default: '72' },
    sheets: { type: 'boolean', default: false },
    list: { type: 'boolean', default: false },
  },
});
const OUT = resolve(args.out);
const sizes = args.sizes.split(',');
const languages = args.lang.split(',');
const tamilAt = args.tamil.split(',');
const ROOT = resolve(import.meta.dirname, '../..');
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const { flows } = await import('./flows.mjs');
if (args.list) {
  for (const [name, flow] of Object.entries(flows)) console.log(name.padEnd(18), flow.about);
  process.exit(0);
}

// ---- The server: in this program, and blind to a file that is changed while pictures are taken
if (!process.env['MP_URL'] && !args.sheets) {
  const root = join(ROOT, 'apps/web');
  process.chdir(root);
  const { createServer } = await import('vite');
  const server = await createServer({
    root,
    logLevel: 'error',
    server: { port: Number(args.port), strictPort: true, hmr: false, watch: null },
  });
  await server.listen();
  process.env['MP_URL'] = `http://localhost:${args.port}`;
}
const BASE = process.env['MP_URL'] ?? '';
await mkdir(OUT, { recursive: true });
const launch = () =>
  chromium.launch({
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
const tools = await launch();
const bench = await (await tools.newContext()).newPage();

/** Runs in the page first: counters of whole seconds can be stopped for a picture and sent on. */
function seconds() {
  const real = window.setInterval.bind(window);
  const each = new Set();
  window.setInterval = (cb, ms, ...rest) => {
    if (ms !== 1000 || typeof cb !== 'function') return real(cb, ms, ...rest);
    each.add(cb);
    return real(() => window.__hold || cb(...rest), ms);
  };
  window.__seconds = (n) => {
    for (let i = 0; i < n; i++) each.forEach((cb) => cb());
  };
}

const faults = {};
const done = [];
/** A context of its own in the browser of a flow, and `snap`, which takes a screen at every size. */
async function open(browser, flow, { app = true, keep = {}, before = [], device = {} } = {}) {
  const context = await browser.newContext({
    viewport: { width: 640, height: 360 },
    permissions: ['camera'],
    acceptDownloads: true,
    ...device,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  page.on('pageerror', (e) => console.log(`  ${flow}: [page] ${e.message.slice(0, 200)}`));
  const cdp = await context.newCDPSession(page);
  await page.addInitScript(seconds);
  await page.addInitScript(
    (keep) => {
      for (const [key, value] of Object.entries(keep))
        if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(value));
    },
    {
      'motionplay.graphics.v1': { mode: 'tv' },
      'motionplay.language.v1': { language: 'en' },
      ...keep,
    },
  );
  if (app) {
    const { madeUpApp } = await import('../endurance/crowd.mjs');
    const { drawnCamera } = await import('./camera.mjs');
    await page.addInitScript(madeUpApp);
    await page.addInitScript(drawnCamera);
  }
  for (const script of before) await page.addInitScript(...[script].flat());

  const ui = {
    page,
    context,
    BASE,
    ROOT,
    kit: (file) => `/@fs${join(ROOT, 'packages/game-kit/src', file)}`,
    go: (path) => page.goto(BASE + path),
    id: (testid) => page.getByTestId(testid),
    press: (testid) => page.getByTestId(testid).first().click(),
    speak: (lang) =>
      page.evaluate(
        async ({ file, lang }) => {
          if (window.__language === lang) return;
          window.__language = lang;
          (await import(file)).chooseLanguage(lang);
        },
        { file: ui.kit('i18n/language.ts'), lang },
      ),
    /**
     * `langs`: only these; `sizes`: only these; `settle`: wait this long after each change of size;
     * `again`: brings back a screen that a change of size may have ended.
     */
    async snap(name, o = {}) {
      const wanted = (o.sizes ?? Object.keys(SIZES)).filter((s) => sizes.includes(s));
      await page.evaluate(() => void (window.__hold = true)).catch(() => undefined);
      for (const lang of (o.langs ?? ['en', 'ta']).filter((l) => languages.includes(l))) {
        const at = wanted.filter((s) => lang === 'en' || o.tamil === 'all' || tamilAt.includes(s));
        if (!at.length) continue;
        if (!o.plain) await ui.speak(lang);
        for (const size of at) {
          const { width, height, scale = 1, tv = false } = SIZES[size];
          await page.setViewportSize({ width, height });
          await sleep(o.settle ?? 450);
          await o.again?.();
          const clip = { x: 0, y: 0, width, height, scale };
          const file = `${flow}-${name}--${size}-${lang}`;
          const shot = async (format, more) => {
            const { data } = await cdp.send('Page.captureScreenshot', { format, ...more });
            return data;
          };
          const jpeg = await shot('jpeg', { quality: Number(args.quality), clip });
          await writeFile(join(OUT, `${file}.jpg`), Buffer.from(jpeg, 'base64'));
          const read = await page.evaluate(readTexts, { least: tv ? 28 : 0, lang });
          const found = read.faults;
          if (o.contrast !== false) {
            const style = await page.addStyleTag({
              content: `*, *::before, *::after { color: transparent !important;
                -webkit-text-fill-color: transparent !important; transition: none !important }`,
            });
            const png = await shot('png', { clip: { ...clip, scale: 1 } });
            await style.evaluate((el) => el.remove());
            found.push(
              ...(await bench.evaluate(measure, {
                png: `data:image/png;base64,${png}`,
                texts: read.texts,
                width,
              })),
            );
          }
          const focus = await page.evaluate(() => {
            const at = document.activeElement;
            return at && at !== document.body
              ? (at.dataset.testid ?? at.textContent.trim().slice(0, 30))
              : null;
          });
          faults[file] = { focus, found };
          done.push(file);
        }
      }
      if (!o.plain) await ui.speak('en');
      await page.setViewportSize({ width: 640, height: 360 });
      await page.evaluate(() => void (window.__hold = false)).catch(() => undefined);
      console.log(`  ${flow}: ${name}`);
    },
  };
  return ui;
}

// ---- One flow after the other, some at a time
const names = args.flow === 'all' ? Object.keys(flows) : args.flow.split(',');
if (!args.sheets) {
  const waiting = [...names];
  const failed = [];
  const work = async () => {
    for (let name; (name = waiting.shift());) {
      if (!flows[name]) throw new Error(`no flow "${name}"`);
      const began = Date.now();
      const opened = [];
      // A browser for each: they draw with the processor, and one browser draws on one core.
      const browser = await launch();
      try {
        await flows[name].run(async (o) => {
          const ui = await open(browser, name, o);
          opened.push(ui);
          return ui;
        });
      } catch (e) {
        failed.push(name);
        console.log(`!! ${name}: ${String(e.message).split('\n').slice(0, 6).join('\n   ')}`);
        const last = opened.at(-1)?.page;
        await last?.screenshot({ path: join(OUT, `failed-${name}.png`) }).catch(() => undefined);
      }
      await browser.close();
      // After every flow: a run that is stopped keeps what it has.
      const kept = await readFile(join(OUT, 'faults.json'), 'utf8').then(JSON.parse, () => ({}));
      await writeFile(join(OUT, 'faults.json'), JSON.stringify({ ...kept, ...faults }, null, 1));
      console.log(`${name}: ${Math.round((Date.now() - began) / 1000)} s`);
    }
  };
  await Promise.all(Array.from({ length: Number(args.jobs) }, work));
  console.log(
    `${done.length} pictures${failed.length ? `; not finished: ${failed.join(', ')}` : ''}`,
  );
  if (failed.length) process.exitCode = 1;
}

// ---- Sheets: every screen of a size and a language, sixteen on a sheet
const files = (await readdir(OUT)).filter((f) => /--[a-z0-9]+-(en|ta)\.jpg$/.test(f)).sort();
await mkdir(join(OUT, 'sheets'), { recursive: true });
for (const [size, { width, height }] of Object.entries(SIZES))
  for (const lang of ['en', 'ta']) {
    const these = files.filter((f) => f.endsWith(`--${size}-${lang}.jpg`));
    const upright = height > width;
    const [across, down] = upright ? [7, 2] : [4, 4];
    for (let i = 0; i < these.length; i += across * down) {
      const some = await Promise.all(
        these.slice(i, i + across * down).map(async (f) => ({
          name: f.split('--')[0],
          data: (await readFile(join(OUT, f))).toString('base64'),
        })),
      );
      await bench.setViewportSize({ width: 1960, height: 400 });
      await bench.setContent(
        `<style>body{margin:8px;background:#222;color:#fff;font:600 15px sans-serif;display:grid;
        gap:8px;align-content:start;grid-template-columns:repeat(${across},1fr)}img{width:100%;display:block}</style>` +
          some
            .map((s) => `<div>${s.name}<img src="data:image/jpeg;base64,${s.data}"></div>`)
            .join(''),
      );
      const sheet = `${size}-${lang}-${String(i / (across * down) + 1).padStart(2, '0')}.jpg`;
      await bench.screenshot({
        path: join(OUT, 'sheets', sheet),
        type: 'jpeg',
        quality: 80,
        fullPage: true,
      });
    }
  }
await tools.close();
process.exit();
