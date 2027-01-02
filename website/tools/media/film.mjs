// Films the real games frame by frame at full detail, so a slow computer still gives smooth films.
//
//   npm run dev -w @mp/web                                   (another window, from the root)
//   python website/tools/media/blank.py /tmp/mp-blank        (boards and shirts without a name)
//   node website/tools/media/film.mjs skybound cricket ...   (raw pictures into /tmp/mp-film/<game>)
//
// The games are not changed: only what this browser loads for boards and shirts is. cut.mjs makes
// the films from the raw pictures. Needs Playwright's Chromium.
// Options by environment: W, H (picture), FPS, SECONDS, SKIP, FRAMES, OUT, NAMES=1 keeps the boards, SEED (a number)
// gives the same round again.
import { chromium } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { clock } from './clock.mjs';

const env = process.env;
const base = env.GAMES_URL ?? 'http://localhost:5180';
const fps = Number(env.FPS ?? 30);
const size = { width: Number(env.W ?? 1600), height: Number(env.H ?? 900) };
const work = env.OUT ?? '/tmp/mp-film';
const blank = env.BLANK ?? '/tmp/mp-blank';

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
      const k = ['f', 'ArrowLeft', 'ArrowUp', 'k', 'ArrowRight', 'f', 'ArrowDown', 'ArrowUp'][
        n % 8
      ];
      await key(page, k);
      memory.moves.push([i, k]);
    },
  },
  'brain-jump': {
    whole: true, // the question is part of the picture
    skip: 0,
    seconds: 26,
    every: every(1 / 3),
    // The film begins with the first question, after the try-out.
    begun: async (page) => (await read(page, '/src/games/brain-jump/hud.ts')).step === 'ask',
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
      if (h.step === 'practice') goal = memory.side ??= 1;
      else {
        const right = h.question.answers[h.question.right];
        goal = h.boards.indexOf(right.text ?? right.shape ?? right.colour ?? right.thing) - 1;
      }
      if (goal !== h.lane) await key(page, goal < h.lane ? 'ArrowLeft' : 'ArrowRight');
      else {
        await key(page, 'ArrowUp');
        memory.side = -h.lane; // the star of the try-out stands left or right
        memory.wait = i + every(1);
      }
    },
  },
  // Keys as in docs/ring-rivals.md: arrows for getting out of the way, F punches, K kicks.
  'ring-rivals': {
    skip: 1,
    seconds: 40,
    every: every(1 / 30),
    ready: (page) =>
      page.evaluate(async (rival) => {
        (await import('/src/games/ring-rivals/hud.ts')).hud.rival = rival;
      }, env.RIVAL ?? 'volt'),
    async play(page, i, memory) {
      const h = await read(page, '/src/games/ring-rivals/hud.ts');
      const now = i / fps;
      if (h.phase !== memory.phase) {
        // A second blow that follows at once glows for a shorter time.
        memory.windup = memory.phase === 'strike' ? 0.6 : 0.95;
        memory.phase = h.phase;
        memory.since = now;
      }
      const age = now - memory.since;
      const press = async (k, name) => {
        await key(page, k);
        memory.moves.push([i, name]);
      };
      // Down just before the glove comes, and up again when it has gone past.
      if (h.phase === 'windup' && h.cue && !memory.held && age > memory.windup) {
        memory.side = memory.side === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
        memory.held = { duck: 'ArrowDown', dodge: memory.side, jump: 'ArrowUp' }[h.cue];
        memory.until = now + 0.95;
        await page.keyboard.down(memory.held);
        memory.moves.push([i, h.cue]);
      }
      if (memory.held && now >= memory.until) {
        await page.keyboard.up(memory.held);
        memory.held = null;
      }
      // While it is off balance: a row of punches.
      if (h.phase === 'open' && !memory.held && now >= (memory.next ?? 0) && age < 1.55) {
        await press('f', 'punch');
        memory.next = now + 0.36;
      }
    },
  },
  // A guard is a pose that is held, and the keyboard has none: so a made-up player's points go through the game's own
  // recognition of gestures (`gestures.ts`, as in its tests), and the other moves come as the moves that the kit sends.
  'motion-warriors': {
    source: 'webcam',
    skip: 0,
    seconds: 45,
    every: every(1 / 30),
    before: (page) => page.addInitScript(phoneThatSeesNobody),
    async ready(page) {
      await page.evaluate(
        async ({ you, rival, arena, level }) => {
          const { ui } = await import('/src/games/motion-warriors/ui.ts');
          ui.onAction({ type: 'mode', mode: 'quick' });
          ui.onAction({ type: 'fighter', id: you });
          ui.rivalFighter = rival;
          ui.onAction({ type: 'arena', id: arena });
          ui.onAction({ type: 'difficulty', difficulty: level });
          ui.onAction({ type: 'begin-fight' });
        },
        {
          you: env.YOU ?? 'agni',
          rival: env.RIVAL ?? 'cyber',
          arena: env.ARENA ?? 'temple',
          level: env.LEVEL ?? 'normal',
        },
      );
      await stand(page, 'idle');
    },
    async start(page, step) {
      await stand(page, 'idle', { raised: 'right' });
      for (let i = 0; i < 40; i++) await step(50);
      await stand(page, 'idle');
    },
    async play(page, i, memory) {
      const now = i / fps;
      const { cue, match, p } = await page.evaluate(async () => {
        const { ui } = await import('/src/games/motion-warriors/ui.ts');
        return { cue: ui.cue, match: ui.match?.phase, p: { ...ui.match?.player } };
      });
      if (match !== 'fighting') return;
      const move = async (m, name) => {
        await page.evaluate((m) => window.__mpBody.move(m), m);
        memory.moves.push([i, name]);
      };
      if (memory.pose && now >= memory.until) {
        memory.pose = null;
        await stand(page, 'idle');
        memory.next = now + 0.15;
      }
      const warned = cue === 'BLOCK!' || cue === 'DUCK!';
      if (warned && !memory.warned) {
        memory.n = (memory.n ?? 0) + 1;
        if (cue === 'DUCK!') memory.answer = [now + 0.35, { type: 'duck' }, 'duck'];
        else if (memory.n % 2) {
          memory.pose = 'guard';
          memory.until = now + 1.1;
          await stand(page, 'guard');
          memory.moves.push([i, 'guard']);
        } else
          memory.answer = [
            now + 0.12,
            { type: 'dodge', side: memory.n % 4 ? 'left' : 'right' },
            'dodge',
          ];
      }
      memory.warned = warned;
      if (memory.answer && now >= memory.answer[0]) {
        await move(memory.answer[1], memory.answer[2]);
        memory.answer = null;
        memory.next = now + 0.7;
      }
      if (memory.pose || memory.answer || warned || now < (memory.next ?? 0)) return;
      if (p.special >= 50) {
        await move({ type: 'kick', leg: 'right' }, 'power');
        memory.next = now + 1.6;
      } else if ((memory.row = (memory.row ?? 0) + 1) % 5 === 0) {
        memory.pose = 'charge';
        memory.until = now + 1.3;
        await stand(page, 'charge');
        memory.moves.push([i, 'charge']);
      } else {
        memory.hand = memory.hand === 'left' ? 'right' : 'left';
        await move({ type: 'punch', hand: memory.hand, direction: 'forward' }, 'punch');
        memory.next = now + 0.55;
      }
    },
  },
};

/** Motion Warriors' made-up player: where the joints are in the game's picture of 1280 x 720. */
const stand = (page, pose, more = {}) =>
  page.evaluate(
    async ([pose, more]) => {
      const { makeFrame, FIXTURE_POSES } = await import('/src/games/motion-warriors/fixtures.ts');
      const { joints, arms, bothRaised } = makeFrame(FIXTURE_POSES[pose]);
      const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, visible: true });
      const seen = (x, y) => ({ x, y, visible: true });
      const own = {
        leftElbow: mid(joints.leftShoulder, joints.leftWrist),
        rightElbow: mid(joints.rightShoulder, joints.rightWrist),
        leftKnee: seen(580, 580),
        rightKnee: seen(700, 580),
        leftAnkle: seen(580, 690),
        rightAnkle: seen(700, 690),
        ...joints,
      };
      window.__mpBody.setBody({
        hint: 'ok',
        readyProgress: 1,
        raised: null,
        confidence: 0.95,
        joints: own,
        arms,
        bothRaised,
        ...more,
      });
    },
    [pose, more],
  );

/** Stands in for the phone as the camera: it runs and sees nobody. Runs inside the page. */
function phoneThatSeesNobody() {
  const listeners = [];
  const tell = (m) => listeners.forEach((listen) => listen({ data: JSON.stringify(m) }));
  let on = false;
  let seq = 0;
  setInterval(() => {
    const cap = performance.timeOrigin + performance.now();
    if (on) tell({ t: 'pose', seq: ++seq, cap, ms: 20, w: 640, h: 480, p: [] });
  }, 50);
  window.MotionPlayNative = {
    addEventListener: (_, listen) => listeners.push(listen),
    postMessage(raw) {
      const { t } = JSON.parse(raw);
      if (t === 'linkState') tell({ t: 'link', state: 'connected', phone: 'Phone' });
      if (t === 'stop') on = false;
      if (t === 'start') {
        on = true;
        tell({ t: 'status', state: 'running', code: '' });
      }
    },
  };
}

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
    if (/[?&](import|url)/.test(route.request().url()) || !existsSync(copy))
      return route.fallback();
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
  // The same chances each time: a take that was found in small pictures can be filmed again in large ones.
  if (env.SEED)
    await page.route(/\/pages\/GamePage\.vue/, async (route) => {
      const answer = await route.fetch();
      const body = (await answer.text()).replace('seed: Date.now()', `seed: ${Number(env.SEED)}`);
      return route.fulfill({ response: answer, body });
    });
  if (g.show)
    await page.addInitScript(() =>
      localStorage.setItem(
        'motionplay.exhibition.v1',
        JSON.stringify({ on: true, demoSeconds: 0 }),
      ),
    );
  await g.before?.(page);
  await page.goto(
    `${base}/play/${name}?source=${g.source ?? 'keyboard'}&renderer=webgl&graphics=full&e2e=1`,
  );
  await page.waitForFunction(() => '__mpBody' in window, null, { timeout: 300_000 });
  await g.ready?.(page);
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.__film.start());
  await page.waitForTimeout(500);
  const step = (ms) => page.evaluate((ms) => window.__film.step(ms), ms);
  if (!g.show) {
    await step(40);
    if (g.start) await g.start(page, step);
    else await key(page, 'Enter');
    for (let i = 0; i < 200; i++) {
      await step(50);
      if ((await page.evaluate(() => window.__mpBody.session.phase)) === 'playing') break;
    }
  }
  const out = path.join(work, name);
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  const memory = { moves: [] };
  if (g.begun)
    for (let i = 0; i < 1200 && !(await g.begun(page)); i++) {
      if (i % g.every === 0) await g.play(page, i, memory);
      await step(1000 / fps);
    }
  memory.wait = 0;
  memory.moves = [];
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
    if (i % 60 === 0)
      console.log(name, i, '/', total, Math.round((Date.now() - began) / 1000), 's');
  }
  // What was pressed at which kept picture: the player in the rendered films does the same.
  await writeFile(
    path.join(work, name + '.moves.json'),
    JSON.stringify({ fps, moves: memory.moves.map(([i, m]) => [i - skip, m]) }),
  );
  await page.close();
}
await browser.close();
