// Films the real games for the website, frame by frame, so a slow computer still gives smooth clips.
// Run again after the games change (or get a new name): their walls and shirts carry it.
//
//   npm run dev -w @mp/web              (in another window, from the repo root)
//   node website/tools/capture.mjs skybound cricket wall-volley dance-twin brain-jump
//
// Needs ffmpeg and Playwright's Chromium. Writes website/media/<game>.mp4 and .jpg.
import { chromium } from '@playwright/test';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = process.env.GAMES_URL ?? 'http://localhost:5180';
const fps = Number(process.env.FPS ?? 24);
const only = Number(process.env.FRAMES ?? 0);
const work = process.env.WORK ?? '/tmp/mp-capture';

/** The page's clocks run by hand once `__film.on` is set: every step is exactly one frame. */
function clock() {
  const real = { now: performance.now.bind(performance), raf: window.requestAnimationFrame };
  const film = { on: false, t: 0, queue: [], id: 1 };
  window.__film = film;
  const now = () => (film.on ? film.t : real.now());
  performance.now = now;
  const start = Date.now() - real.now();
  Date.now = () => Math.round(start + now());
  window.requestAnimationFrame = (cb) => {
    if (!film.on && !film.hold) {
      return real.raf.call(window, (t) => {
        if (film.on) film.queue.push(cb);
        else cb(t);
      });
    }
    film.queue.push(cb);
    return ++film.id + 1e6;
  };
  const time = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime');
  Object.defineProperty(BaseAudioContext.prototype, 'currentTime', {
    get() {
      const t = time.get.call(this);
      if (!film.on) return t;
      this.__from ??= t - film.t / 1000;
      return this.__from + film.t / 1000;
    },
  });
  film.start = () => {
    film.t = real.now();
    film.on = true;
  };
  film.step = (ms) => {
    film.t += ms;
    const run = film.queue;
    film.queue = [];
    for (const cb of run) cb(film.t);
  };
  film.shot = () =>
    document.querySelector('[data-testid="stage-canvas"]').toDataURL('image/jpeg', 0.95);
}

const key = (page, k) => page.keyboard.press(k);
const read = (page, file, name = 'hud') =>
  page.evaluate(
    async ([f, n]) => JSON.parse(JSON.stringify((await import(/* @vite-ignore */ f))[n])),
    [file, name],
  );

/** How each game is filmed: how it starts, what is pressed, and which seconds are kept. */
const games = {
  skybound: {
    skip: 3,
    seconds: 12,
    every: 2,
    ready: (page) =>
      page.evaluate(async () => {
        (await import('/src/games/skybound/mode.ts')).mode.value = 'easy';
      }),
    async play(page, i, memory) {
      const cue = await page.evaluate(() => {
        const c = document.querySelector('[data-testid="sky-cue"]');
        return c && { action: c.dataset.cue, now: c.dataset.timing === 'now' };
      });
      if (!cue?.now || i < (memory.wait ?? 0)) return;
      await key(
        page,
        { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', slide: 'ArrowDown' }[cue.action],
      );
      memory.wait = i + 6;
    },
  },
  // Its own show: the batter plays by himself.
  cricket: { show: true, skip: 20.2, seconds: 5.7 },
  'wall-volley': {
    skip: 7,
    seconds: 10,
    ready: (page) =>
      page.evaluate(async () => {
        const { settings } = await import('/src/games/wall-volley/settings.ts');
        settings.practice = false;
      }),
    async play(page, i, memory) {
      if (i < (memory.wait ?? 0)) return;
      const h = await read(page, '/src/games/wall-volley/hud.ts');
      if (i % 24 === 0) console.log('  score', h.score, 'rally', h.rally, h.cueShot, h.cueNow);
      if (h.cueMove) {
        await key(page, h.cueMove === 'left' ? 'ArrowLeft' : 'ArrowRight');
        memory.wait = i + 6;
      } else if (h.cueNow)
        await key(
          page,
          { set: 'ArrowUp', bump: 'k', smash: 'f', dig: 'ArrowDown' }[h.cueShot] ?? 'f',
        );
    },
    every: 2,
  },
  'dance-twin': {
    skip: 5,
    seconds: 10,
    every: 20,
    async play(page, i) {
      await key(
        page,
        ['f', 'ArrowLeft', 'ArrowUp', 'k', 'ArrowRight', 'f', 'ArrowDown', 'ArrowUp'][(i / 20) % 8],
      );
    },
  },
  'brain-jump': {
    whole: true, // the question is part of the picture
    skip: 1,
    seconds: 16,
    every: 8,
    async before(page) {
      await page.addInitScript(() =>
        localStorage.setItem(
          'brainjump.settings.v1',
          JSON.stringify({ language: 'en', pick: 'numbers', age: 'middle' }),
        ),
      );
    },
    async play(page, i, memory) {
      const h = await read(page, '/src/games/brain-jump/hud.ts');
      if (h.step !== 'choose' && h.step !== 'practice') return (memory.wait = i + 14);
      if (i < (memory.wait ?? 0)) return;
      let goal;
      if (h.step === 'practice') goal = i % 48 < 24 ? 1 : -1;
      else {
        const right = h.question.answers[h.question.right];
        goal = h.boards.indexOf(right.text ?? right.shape ?? right.colour ?? right.thing) - 1;
      }
      if (goal !== h.lane) await key(page, goal < h.lane ? 'ArrowLeft' : 'ArrowRight');
      else {
        await key(page, 'ArrowUp');
        memory.wait = i + 24;
      }
    },
  },
};

const wanted = process.argv.slice(2).filter((n) => n in games);
const browser = await chromium.launch({
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
  ],
});
for (const name of wanted) {
  const g = games[name];
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error(name, e.message));
  const cdp = await page.context().newCDPSession(page);
  await page.addInitScript(clock);
  if (g.show)
    await page.addInitScript(() =>
      localStorage.setItem(
        'motionplay.exhibition.v1',
        JSON.stringify({ on: true, demoSeconds: 0 }),
      ),
    );
  await g.before?.(page);
  await page.goto(
    `${base}/play/${name}?source=keyboard&renderer=webgl&graphics=${g.graphics ?? 'full'}&e2e=1`,
  );
  await page.waitForFunction(() => '__mpBody' in window, null, { timeout: 300_000 });
  await g.ready?.(page);
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.__film.start());
  await page.waitForTimeout(500);
  const step = (ms) => page.evaluate((ms) => window.__film.step(ms), ms);
  if (!g.show) {
    await step(40);
    await key(page, 'Enter');
    for (let i = 0; i < 200; i++) {
      await step(50);
      if ((await page.evaluate(() => window.__mpBody.session.phase)) === 'playing') break;
    }
  }
  const out = path.join(work, name);
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  const memory = {};
  // Before the clip begins, bigger steps: nobody sees those frames.
  const coarse = g.play ? 1 : 2;
  const skip = Math.round((g.skip * fps) / coarse);
  const total = skip + (only || Math.round(g.seconds * fps));
  for (let i = 0; i < total; i++) {
    if (g.play && i % g.every === 0) await g.play(page, i, memory);
    const kept = i >= skip;
    if (kept && !g.whole) {
      const url = await page.evaluate((ms) => {
        window.__film.step(ms);
        return window.__film.shot();
      }, 1000 / fps);
      await writeFile(
        path.join(out, String(i - skip).padStart(4, '0') + '.jpg'),
        Buffer.from(url.split(',')[1], 'base64'),
      );
    } else {
      await step((kept ? 1 : coarse) * (1000 / fps));
      if (kept) {
        // Not page.screenshot(): it waits for the page's own clock, which stands still here.
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
        await writeFile(
          path.join(out, String(i - skip).padStart(4, '0') + '.jpg'),
          Buffer.from(data, 'base64'),
        );
      }
    }
    if (i % 24 === 0) console.log(name, i, '/', total, Math.round(performance.now() / 1000) + ' s');
  }
  await page.close();
  if (only) continue;
  const media = path.join(root, 'media');
  await mkdir(media, { recursive: true });
  const run = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-framerate',
      String(fps),
      '-i',
      path.join(out, '%04d.jpg'),
      '-vf',
      'scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720',
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '25',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-an',
      path.join(media, name + '.mp4'),
    ],
    { stdio: 'inherit' },
  );
  if (run.status) process.exitCode = 1;
}
await browser.close();
