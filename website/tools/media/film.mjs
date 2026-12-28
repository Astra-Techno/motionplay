// Films the real games frame by frame at full detail, so a slow computer still gives smooth films.
//
//   npm run dev -w @mp/web                                   (another window, from the root)
//   python website/tools/media/blank.py /tmp/mp-blank        (boards and shirts without a name)
//   node website/tools/media/film.mjs skybound cricket ...   (raw pictures into /tmp/mp-film/<game>)
//
// The games are not changed: only what this browser loads for boards and shirts is. cut.mjs makes
// the films from the raw pictures. Needs Playwright's Chromium.
// Options by environment: W, H (picture), FPS, SECONDS, SKIP, FRAMES, OUT, NAMES=1 keeps the boards.
import { chromium } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const env = process.env;
const base = env.GAMES_URL ?? 'http://localhost:5180';
const fps = Number(env.FPS ?? 30);
const size = { width: Number(env.W ?? 1600), height: Number(env.H ?? 900) };
const work = env.OUT ?? '/tmp/mp-film';
const blank = env.BLANK ?? '/tmp/mp-blank';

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
    if (!film.on) {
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
    document.querySelector('[data-testid="stage-canvas"]').toDataURL('image/jpeg', 0.97);
}

const key = (page, k) => page.keyboard.press(k);
const read = (page, file, name = 'hud') =>
  page.evaluate(
    async ([f, n]) => JSON.parse(JSON.stringify((await import(/* @vite-ignore */ f))[n])),
    [file, name],
  );
const every = (seconds) => Math.max(1, Math.round(seconds * fps));

/** How each game is filmed: how it starts, what is pressed, and which seconds are kept. */
const games = {
  skybound: {
    skip: 2,
    seconds: 34,
    every: every(1 / 12),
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
      memory.moves.push([i, cue.action]);
      memory.wait = i + every(1 / 4);
    },
  },
  // Its own show: the batter plays by himself.
  cricket: { show: true, skip: 1, seconds: 45 },
  'wall-volley': {
    skip: 6,
    seconds: 30,
    ready: (page) =>
      page.evaluate(async () => {
        const { settings } = await import('/src/games/wall-volley/settings.ts');
        settings.practice = false;
      }),
    every: every(1 / 12),
    async play(page, i, memory) {
      if (i < (memory.wait ?? 0)) return;
      const h = await read(page, '/src/games/wall-volley/hud.ts');
      if (h.cueMove) {
        await key(page, h.cueMove === 'left' ? 'ArrowLeft' : 'ArrowRight');
        memory.moves.push([i, h.cueMove]);
        memory.wait = i + every(1 / 4);
      } else if (h.cueNow) {
        await key(
          page,
          { set: 'ArrowUp', bump: 'k', smash: 'f', dig: 'ArrowDown' }[h.cueShot] ?? 'f',
        );
        memory.moves.push([i, h.cueShot]);
      }
    },
  },
  'dance-twin': {
    skip: 5,
    seconds: 16,
    every: every(5 / 6),
    async play(page, i, memory) {
      const n = Math.round(i / every(5 / 6));
      const k = ['f', 'ArrowLeft', 'ArrowUp', 'k', 'ArrowRight', 'f', 'ArrowDown', 'ArrowUp'][n % 8];
      await key(page, k);
      memory.moves.push([i, k]);
    },
  },
  'brain-jump': {
    whole: true, // the question is part of the picture
    skip: 1,
    seconds: 26,
    every: every(1 / 3),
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
      if (h.step !== 'choose' && h.step !== 'practice') return (memory.wait = i + every(0.6));
      if (i < (memory.wait ?? 0)) return;
      let goal;
      if (h.step === 'practice') goal = i % every(2) < every(1) ? 1 : -1;
      else {
        const right = h.question.answers[h.question.right];
        goal = h.boards.indexOf(right.text ?? right.shape ?? right.colour ?? right.thing) - 1;
      }
      if (goal !== h.lane) await key(page, goal < h.lane ? 'ArrowLeft' : 'ArrowRight');
      else {
        await key(page, 'ArrowUp');
        memory.wait = i + every(1);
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

/** The pictures without a name, and the words on cricket's big screen. */
async function withoutName(page) {
  if (env.NAMES) return;
  await page.route(/\/art\/.*\.webp/, (route) => {
    const file = new URL(route.request().url()).pathname.replace(/^.*\/src\/games\//, '');
    const copy = path.join(blank, file);
    // `?import` and `?url` are asked for as code; only the picture itself is replaced.
    if (/[?&](import|url)/.test(route.request().url()) || !existsSync(copy)) return route.fallback();
    return route.fulfill({ body: readFileSync(copy), contentType: 'image/webp' });
  });
  await page.route(/\/src\/games\/cricket\/(stadium|game)\.ts/, async (route) => {
    const answer = await route.fetch();
    const text = (await answer.text())
      .replaceAll("large: 'MOTIONPLAY'", "large: 'SIX BALLS'")
      .replaceAll('large: "MOTIONPLAY"', 'large: "SIX BALLS"')
      .replaceAll('SIX BALL CHALLENGE', 'CRICKET');
    return route.fulfill({ response: answer, body: text });
  });
}

for (const name of wanted) {
  const g = games[name];
  const page = await browser.newPage({ viewport: size });
  page.on('pageerror', (e) => console.error(name, e.message));
  const cdp = await page.context().newCDPSession(page);
  await page.addInitScript(clock);
  await withoutName(page);
  if (g.show)
    await page.addInitScript(() =>
      localStorage.setItem(
        'motionplay.exhibition.v1',
        JSON.stringify({ on: true, demoSeconds: 0 }),
      ),
    );
  await g.before?.(page);
  await page.goto(
    `${base}/play/${name}?source=keyboard&renderer=webgl&graphics=full&e2e=1`,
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
  const memory = { moves: [] };
  const coarse = g.play ? 1 : 2; // bigger steps before the first kept picture
  const skip = Math.round((Number(env.SKIP ?? g.skip) * fps) / coarse);
  const total = skip + Number(env.FRAMES ?? Math.round(Number(env.SECONDS ?? g.seconds) * fps));
  const began = Date.now();
  for (let i = 0; i < total; i++) {
    if (g.play && i % g.every === 0) await g.play(page, i, memory);
    const kept = i >= skip;
    let picture = null;
    if (kept && !g.whole) {
      const url = await page.evaluate((ms) => {
        window.__film.step(ms);
        return window.__film.shot();
      }, 1000 / fps);
      picture = url.split(',')[1];
    } else {
      await step((kept ? 1 : coarse) * (1000 / fps));
      // Not page.screenshot(): it waits for the page's own clock, which stands still here.
      if (kept)
        picture = (await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 97 })).data;
    }
    if (picture)
      await writeFile(
        path.join(out, String(i - skip).padStart(4, '0') + '.jpg'),
        Buffer.from(picture, 'base64'),
      );
    if (i % 60 === 0) console.log(name, i, '/', total, Math.round((Date.now() - began) / 1000), 's');
  }
  // What was pressed at which kept picture: the player in the rendered films does the same.
  await writeFile(
    path.join(work, name + '.moves.json'),
    JSON.stringify({ fps, moves: memory.moves.map(([i, m]) => [i - skip, m]) }),
  );
  await page.close();
}
await browser.close();
