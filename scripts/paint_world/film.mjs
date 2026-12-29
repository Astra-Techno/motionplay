// Films of Paint Your World as it is played: the real game, painted by a simulated player.
//
//   npm run dev -w @mp/web -- --port 5184 --strictPort
//   node scripts/paint_world/film.mjs <out folder> [free-paint,living-art,...|trailer|site]
//
// PW_PORT sets another port, FRAMES=<n> takes only every n-th picture (a quick look), KEEP=1 keeps
// the pictures. The browser here is slow, so it gets a clock of its own: the page sees 1/30 s pass
// for every picture, however long that picture took. Nothing in the game knows about it. Needs
// ffmpeg, and a Chromium that playwright-core finds (PLAYWRIGHT_BROWSERS_PATH).
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const [out = 'films', wanted = ''] = process.argv.slice(2);
const PORT = process.env.PW_PORT ?? 5184;
const EVERY = Number(process.env.FRAMES ?? 1);
const FPS = 30;
const { sin, cos, PI } = Math;

// ---------------------------------------------------------------- how hands move
/** A movement starts and stops softly, as an arm does. */
const ease = (u) => u * u * (3 - 2 * u);
/** Softer only at its ends: for long movements. */
const arm = (u) => {
  const e = 0.12;
  const k = 1 / (1 - e);
  if (u < e) return (k * u * u) / (2 * e);
  if (u > 1 - e) return 1 - (k * (1 - u) ** 2) / (2 * e);
  return k * (u - e / 2);
};
/** The little unrest of a real arm. */
const alive = ([x, y], t, k) => [
  x + 0.006 * sin(t * 2.3 + k) + 0.003 * sin(t * 5.1 + k * 2),
  y + 0.009 * sin(t * 1.9 + k * 3) + 0.004 * sin(t * 4.3 + k),
];
const mirrored =
  (f) =>
  (...a) => {
    const [x, y] = f(...a);
    return [
      [-x, y],
      [x, y],
    ];
  };
const heart = (a) => [
  0.42 * sin(a) ** 3,
  0.1 + 0.046 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)),
];

/** Half of a flame, from its foot to its tip. */
const flame = (u) => [0.27 * sin(PI * u) ** 1.2 * (1.25 - 0.6 * u), -0.58 + 0.86 * u];

/** A wave around the middle, in the canvas's own units: the mirrors close it into petals. */
const ring = (radius, wave, angle, shift = 0) => {
  const r = radius + wave * cos(8 * angle + shift);
  return [(r * cos(angle)) / 8, (r * sin(angle)) / 4.5];
};

/**
 * A film is a row of movements: [seconds, what is chosen first, (u, t) => [left, right]]. Places
 * are -1..1 of the canvas; null is a hand that hangs down. `quiet` seconds of a part are played
 * before the film begins.
 */
const down = () => [null, null];
const wait = (s, set) => [s, set, down];
const quiet = (part, seconds = part[0]) => Object.assign(part, { quiet: seconds });

const films = {
  'free-paint': {
    mode: 'free',
    set: { background: 'blue', brush: 'neon', palette: 'sunset', width: 1.15 },
    parts: [
      quiet(wait(2.2)),
      // One hand begins, the other follows: hands close together would open the menu.
      quiet(
        [
          3.3,
          null,
          (u) => {
            const [l, r] = [heart(((u - 0.2) / 0.8) * PI), heart((u / 0.8) * PI)];
            return [u < 0.2 ? null : [-l[0], l[1]], u > 0.8 ? null : r];
          },
        ],
        0.15,
      ),
      wait(0.35, { brush: 'gold', palette: 'gold', width: 1 }),
      [
        2.5,
        null,
        mirrored((u) => [0.94 - 0.84 * arm(u), -0.6 + 0.2 * sin(arm(u) * 8.6) - 0.12 * u]),
      ],
      wait(0.35, { brush: 'butterfly', palette: 'auto', width: 1 }),
      [2.3, null, mirrored((u) => [0.62 + 0.24 * sin(arm(u) * 6 + 0.6), -0.18 + 0.98 * arm(u)])],
      wait(0.3, { brush: 'crystal', palette: 'ocean', width: 0.9 }),
      [1.5, null, mirrored((u) => [0.07 + 0.36 * arm(u), 0.86 - 0.12 * sin(arm(u) * PI)])],
      wait(1.4),
    ],
  },
  'living-art': {
    mode: 'living',
    set: { place: 'garden', element: 'trees' },
    parts: [
      quiet(wait(2)),
      [
        1.7,
        null,
        (u) => [
          [-0.66 - 0.03 * sin(u * 3), -0.5 + 1.15 * ease(u)],
          [0.5 + 0.04 * sin(u * 3), -0.5 + 0.9 * ease(u)],
        ],
      ],
      wait(0.35, { element: 'flowers' }),
      [
        2.7,
        null,
        (u) => [
          [-0.95 + 0.86 * arm(u), -0.42 + 0.15 * sin(u * 9)],
          [0.04 + 0.9 * arm(u), -0.38 + 0.18 * sin(u * 8 + 1)],
        ],
      ],
      wait(0.25),
      [
        2.2,
        null,
        (u) => [
          [-0.1 - 0.8 * arm(u), -0.7 + 0.1 * sin(u * 7)],
          [0.95 - 0.88 * arm(u), -0.62 + 0.1 * sin(u * 6)],
        ],
      ],
      wait(0.25),
      [1.6, null, (u) => [[-0.36 + 0.62 * arm(u), 0.72 - 0.12 * sin(u * PI)], null]],
      wait(0.3, { element: 'butterflies' }),
      [
        2,
        null,
        (u) => [
          [-0.24 + 0.16 * sin(u * 6), 0.08 + 0.1 * u],
          [0.16 + 0.1 * sin(u * 5), 0.2 + 0.12 * cos(u * 6)],
        ],
      ],
      wait(2.4),
    ],
  },
  galaxy: {
    mode: 'galaxy',
    set: {},
    parts: [
      quiet(wait(1.6)),
      quiet(
        [
          3.2,
          null,
          (u) => [
            [-0.98 + 0.8 * arm(u), 0.75 - 0.9 * arm(u) + 0.2 * sin(u * 6)],
            [0.98 - 0.75 * arm(u), 0.62 - 0.9 * arm(u) + 0.12 * sin(u * 5)],
          ],
        ],
        1.1,
      ),
      wait(0.25),
      [
        1.6,
        null,
        (u) => [
          [-0.98 + 0.8 * arm(u), 0.1 - 0.75 * arm(u)],
          [0.98 - 0.6 * arm(u), 0.35 - 0.95 * arm(u)],
        ],
      ],
      wait(0.25),
      [
        2.5,
        null,
        (u, t) => [[-0.48 + 0.19 * cos(t * 2.9), -0.1 + 0.34 * sin(t * 2.9)], [0.3, 0.45], true],
      ],
      wait(0.25),
      [
        2.4,
        null,
        (u, t) => [
          [-0.1 + 0.08 * cos(t * 2.9), -0.6 + 0.15 * sin(t * 2.9)],
          [0.72 + 0.1 * cos(t * 2.9), -0.32 + 0.18 * sin(t * 2.9)],
        ],
      ],
      wait(0.3, { element: 'comets' }),
      [0.8, null, (u) => [[-0.62 + 0.55 * arm(u), 0.9 - 0.2 * arm(u)], null]],
      wait(2.6),
    ],
  },
  symmetry: {
    mode: 'symmetry',
    set: { brush: 'gold', palette: 'gold', width: 0.7, symmetry: 'mandala', guides: true },
    parts: [
      quiet(wait(1.8)),
      quiet([2.8, null, (u) => [null, ring(2.3, 0.72, 0.18 + 1.45 * arm(u), PI / 2)]], 0.25),
      wait(0.3, { brush: 'neon', palette: 'festival', width: 0.55 }),
      [
        2.4,
        null,
        (u) => [ring(3.35, 0.42, PI + 0.6 - 1.2 * arm(u)), ring(3.35, 0.42, 1.1 - 1.2 * arm(u))],
      ],
      wait(0.3, { brush: 'kolam', palette: 'festival', width: 0.6 }),
      [2.4, null, (u) => [null, ring(1.1, 0.34, -0.1 + 2.1 * arm(u), PI)]],
      wait(0.3, { brush: 'flower', palette: 'sunset', width: 0.7, guides: false }),
      [
        2.1,
        null,
        (u) => [ring(4.02, 0.1, PI - 0.5 + 0.95 * arm(u)), ring(4.02, 0.1, -0.5 + 0.95 * arm(u))],
      ],
      wait(1.8),
    ],
  },
  celebration: {
    mode: 'celebration',
    event: { theme: 'festival', name: '', welcome: '', guests: [], company: '' },
    set: { brush: 'neon', palette: 'festival', width: 1.1 },
    parts: [
      quiet(wait(2.4)),
      [
        3,
        null,
        (u) => {
          const [l, r] = [flame((u - 0.2) / 0.8), flame(u / 0.8)];
          return [u < 0.2 ? null : [-l[0], l[1]], u > 0.8 ? null : r];
        },
      ],
      wait(0.3, { brush: 'gold', palette: 'gold', width: 0.9 }),
      [
        2.4,
        null,
        (u, t) => [
          [-0.6 - 0.13 * cos(t * 2.9), -0.28 + 0.24 * sin(t * 2.9)],
          [0.6 + 0.13 * cos(t * 2.9), -0.28 + 0.24 * sin(t * 2.9)],
        ],
      ],
      wait(0.3, { brush: 'flower', palette: 'festival', width: 0.9 }),
      [1.8, null, mirrored((u) => [0.06 + 0.5 * arm(u), -0.72 + 0.1 * arm(u) ** 2])],
      wait(0.25, { brush: 'confetti', palette: 'festival', width: 1 }),
      [
        1.1,
        null,
        mirrored((u) => [0.09 + 0.8 * ease(u), -0.2 + 0.5 * ease(u) - 0.16 * sin(ease(u) * PI)]),
      ],
      wait(2.8),
    ],
  },
  // For its last picture: a stage without anybody's name.
  wedding: {
    mode: 'celebration',
    event: { theme: 'wedding', name: '', welcome: '', guests: [], company: '' },
    set: { brush: 'gold', palette: 'gold', width: 1 },
    parts: [
      quiet(wait(2.4)),
      quiet([
        3.2,
        null,
        (u) => {
          const a = 2 * PI * arm(u);
          return [null, [0.48 * sin(a), -0.2 + 0.32 * sin(2 * a)]];
        },
      ]),
      quiet(wait(0.3, { brush: 'flower', palette: 'pastel', width: 0.9 })),
      quiet([2, null, mirrored((u) => [0.07 + 0.4 * arm(u), -0.72 + 0.08 * arm(u)])]),
      quiet(wait(1.5)),
      wait(0.4),
    ],
  },
};

// ---------------------------------------------------------------- the page
/** Runs before the page: a clock that only this script moves on, once `__film.on` is set. */
function filmClock() {
  const real = performance.now.bind(performance);
  const frame = window.requestAnimationFrame.bind(window);
  let queue = new Map();
  let id = 0;
  let time = 0;
  const run = (at) => {
    const due = queue;
    queue = new Map();
    for (const f of due.values()) f(at);
  };
  const film = {
    on: false,
    start() {
      time = real();
      film.on = true;
    },
    tick(ms) {
      time += ms;
      run(time);
      for (const a of document.getAnimations()) {
        if (a.playState === 'running') a.pause();
        if (a.playState === 'paused') a.currentTime = Number(a.currentTime ?? 0) + ms;
        const end = a.effect?.getComputedTiming().endTime;
        if (Number.isFinite(Number(end)) && Number(a.currentTime) >= Number(end)) a.finish();
      }
    },
  };
  const pump = () => {
    if (!film.on) run(real());
    if (!film.on) frame(pump);
  };
  frame(pump);
  performance.now = () => (film.on ? time : real());
  window.requestAnimationFrame = (f) => (queue.set(++id, f), id);
  window.cancelAnimationFrame = (n) => void queue.delete(n);
  // The hands come from this script: the camera's own pictures are not looked at.
  HTMLVideoElement.prototype.requestVideoFrameCallback = () => 0;
  window.createImageBitmap = () => new Promise(() => {});
  window.__film = film;
}
/** The simulated player: a standing body whose wrists are at these places of the canvas. */
function simulatedPlayer() {
  const at = (x, y) => ({ x: 640 + x * 165, y: 245 + y * 165, visible: true });
  const mid = (a, b) => at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.1);
  const box = { lean: 0.18, halfWidth: 0.9, top: -0.52, bottom: 0.62 };
  const place = (side, hand) =>
    hand
      ? [
          (side === 'left' ? -1 : 1) * box.lean + hand[0] * box.halfWidth,
          (box.top + box.bottom) / 2 - (hand[1] * (box.bottom - box.top)) / 2,
        ]
      : [side === 'left' ? -0.45 : 0.45, 1.1];
  window.__hands = (left, right) => {
    const [l, r] = [place('left', left), place('right', right)];
    window.__mpBody.setBody({
      ...{ hint: 'ok', readyProgress: 1, confidence: 0.95, raised: null, sideways: 0 },
      timestampMs: performance.now(),
      joints: {
        ...{ nose: at(0, -0.42), leftShoulder: at(-0.32, 0), rightShoulder: at(0.32, 0) },
        ...{ leftElbow: mid([-0.32, 0], l), rightElbow: mid([0.32, 0], r) },
        ...{ leftWrist: at(...l), rightWrist: at(...r), leftHip: at(-0.2, 1) },
        ...{ rightHip: at(0.2, 1), leftKnee: at(-0.2, 1.8), rightKnee: at(0.2, 1.8) },
        ...{ leftAnkle: at(-0.2, 2.6), rightAnkle: at(0.2, 2.6) },
      },
    });
  };
}

async function shoot(browser, name) {
  const { mode, set, event, parts } = films[name];
  const folder = join('/tmp', 'paint-world-film', name);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('[page]', e.message));
  await page.addInitScript(filmClock);
  await page.goto(
    `http://localhost:${PORT}/play/paint-your-world?source=webcam&graphics=full&e2e=1`,
  );
  await page.waitForFunction(() => window.__paint && window.__mpBody, null, { timeout: 90000 });
  await page.evaluate(simulatedPlayer);
  await page.evaluate(
    ([mode, set, event]) => {
      const { settings, act, tools, changeEvent } = window.__paint;
      Object.assign(settings, { tutorialSeen: true, reachSeen: true, moti: 'silent' });
      if (event) changeEvent(event);
      act.begin(mode);
      Object.assign(tools, set);
    },
    [mode, set, event],
  );
  await page.waitForTimeout(5000);
  await page.evaluate(() => window.__film.start());
  let shown = 0;
  let count = 0;
  const from = Date.now();
  for (const [index, part] of parts.entries()) {
    const [seconds, choose, move] = part;
    if (choose) await page.evaluate((o) => Object.assign(window.__paint.tools, o), choose);
    const frames = Math.round(seconds * FPS);
    for (let i = 0; i < frames; i++) {
      const t = i / FPS;
      const [l, r, still] = move(frames > 1 ? i / (frames - 1) : 0, t);
      const hands = [l && alive(l, t, index), r && (still ? r : alive(r, t, index + 2))];
      await page.evaluate(
        ([l, r, ms]) => {
          window.__hands(l, r);
          window.__film.tick(ms);
        },
        [...hands, 1000 / FPS],
      );
      if (t < (part.quiet ?? 0) || count++ % EVERY) continue;
      const path = join(folder, `${String(shown++).padStart(4, '0')}.jpg`);
      await page.screenshot({ path, type: 'jpeg', quality: 95, timeout: 240_000 });
    }
  }
  await page.close();
  console.log(`${name}: ${shown} pictures, ${((Date.now() - from) / 1000).toFixed(0)} s`);
  return folder;
}

// ---------------------------------------------------------------- the files
const ffmpeg = (...args) =>
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args.map(String)]);
/** H.264 and WebM below two megabytes: a little more squeezed until they are. */
function encode(input, name, limit = 2e6) {
  const mp4 = join(out, `${name}.mp4`);
  const webm = join(out, `${name}.webm`);
  for (let crf = 21; crf <= 34; crf += 2) {
    ffmpeg(
      ...input,
      ...['-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-pix_fmt', 'yuv420p'],
      ...['-r', FPS, '-an', '-movflags', '+faststart', mp4],
    );
    if (statSync(mp4).size < limit) break;
  }
  for (let crf = 36; crf <= 52; crf += 3) {
    ffmpeg(
      ...input,
      ...['-c:v', 'libvpx-vp9', '-b:v', 0, '-crf', crf, '-row-mt', 1, '-cpu-used', 3],
      ...['-pix_fmt', 'yuv420p', '-r', FPS, '-an', webm],
    );
    if (statSync(webm).size < limit) break;
  }
  for (const f of [mp4, webm]) console.log(f, `${(statSync(f).size / 1e6).toFixed(2)} MB`);
}

/** What the trailer shows of each film: [film, from, seconds]. The last one carries the title. */
const cuts = [
  ['free-paint', 0.2, 4.6],
  ['living-art', 2.4, 5.4],
  ['galaxy', 5.2, 5.2],
  ['symmetry', 3, 4.8],
  ['celebration', 5.4, 5],
  ['free-paint', 8.4, 4.4],
];
const MELT = 0.45;
/** Joins cuts, one melting into the next. */
function melt(list, more, titled, quality, file) {
  const input = list.flatMap(([n, from, s]) => {
    return ['-ss', from, '-t', s, '-i', join(out, `${n}-master.mp4`)];
  });
  const graph = list.map((_, i) => `[${i}:v]fps=${FPS},settb=AVTB,setpts=PTS-STARTPTS[c${i}]`);
  let at = 0;
  for (let i = 1; i < list.length; i++) {
    at += list[i - 1][2] - MELT;
    const before = i === 1 ? '[c0]' : `[m${i - 1}]`;
    graph.push(`${before}[c${i}]xfade=duration=${MELT}:offset=${at.toFixed(3)}[m${i}]`);
  }
  const end = at + list.at(-1)[2];
  let last = `[m${list.length - 1}]`;
  if (titled) {
    graph.push(
      `[${list.length}:v]format=rgba,fade=in:st=${at + 0.7}:d=0.8:alpha=1[t]`,
      `${last}[t]overlay=shortest=1[o]`,
    );
    last = '[o]';
  }
  graph.push(`${last}fade=in:d=0.3,fade=out:st=${end - 0.5}:d=0.5[v]`);
  ffmpeg(
    ...[...input, ...more, '-filter_complex', graph.join(';'), '-map', '[v]'],
    ...['-c:v', 'libx264', ...quality, '-pix_fmt', 'yuv420p', '-an'],
    ...['-movflags', '+faststart', file],
  );
}
/** The title is a picture of the page's own letters: the game's font, nothing else. */
async function title(browser, path) {
  const font = readFileSync(
    'apps/web/src/games/paint-your-world/art/fonts/SpaceGrotesk-latin.woff2',
  );
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.setContent(`<style>
    @font-face { font-family: T; src: url(data:font/woff2;base64,${font.toString('base64')}); font-weight: 300 700 }
    body { margin: 0; height: 100vh; display: grid; place-content: center; justify-items: center; gap: 14px;
      background: radial-gradient(closest-side, rgb(5 7 16 / .82), rgb(5 7 16 / .66)); color: #fff; font: 400 21px T }
    h1 { margin: 0; font: 500 96px/1 T; letter-spacing: -.035em } p { margin: 0; color: #d5dcec }
  </style><h1>Paint Your World</h1><p>Your hands are the brush</p>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path, omitBackground: true });
  await page.close();
}
async function trailer(browser) {
  const card = join('/tmp', 'paint-world-title.png');
  await title(browser, card);
  const master = join(out, 'trailer-master.mp4');
  melt(cuts, ['-loop', 1, '-framerate', FPS, '-t', 40, '-i', card], 'title', ['-crf', 12], master);
  encode(['-i', master], 'trailer', 4e6);
}
/** For the website: the same cuts without the title, the five films, and a poster of each. */
const media = 'website/media';
const posters = {
  'free-paint': ['paint-free', 11.2],
  'living-art': ['paint-living', 12.6],
  galaxy: ['paint-galaxy', 12.2],
  symmetry: ['paint-symmetry', 11.9],
  celebration: ['paint-celebration', 10.6],
};
function site() {
  for (const [from, [name, at]] of Object.entries(posters)) {
    copyFileSync(join(out, `${from}.mp4`), join(media, `${name}.mp4`));
    poster(join(out, `${from}-master.mp4`), at, name);
  }
  poster(join(out, 'wedding-master.mp4'), 0.2, 'paint-event');
  const reel = cuts.slice(0, -1);
  melt(reel, [], '', ['-crf', 25, '-preset', 'slow'], join(media, 'paint-world.mp4'));
  poster(join(out, 'living-art-master.mp4'), 12.6, 'paint-world');
}
function poster(film, at, name) {
  const picture = ['-ss', at, '-i', film, '-frames:v', 1, '-c:v', 'libwebp', '-quality', 82];
  ffmpeg(...picture, join(media, `${name}.webp`));
  ffmpeg(...picture, '-vf', 'scale=800:-2:flags=lanczos', join(media, `${name}-800.webp`));
}

mkdirSync(out, { recursive: true });
const names = (wanted || [...Object.keys(films), 'trailer', 'site'].join()).split(',');
const shots = names.filter((n) => films[n]);
{
  const browser = await chromium.launch({
    args: [
      ...['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
      ...['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
  try {
    for (const name of shots) {
      const folder = await shoot(browser, name);
      if (EVERY > 1) continue;
      const master = join(out, `${name}-master.mp4`);
      ffmpeg(
        ...['-framerate', FPS, '-i', join(folder, '%04d.jpg'), '-c:v', 'libx264', '-crf', 12],
        ...['-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', master],
      );
      encode(['-i', master], name);
      if (!process.env.KEEP) rmSync(folder, { recursive: true, force: true });
    }
    if (names.includes('trailer')) await trailer(browser);
    if (names.includes('site')) site();
  } finally {
    await browser.close();
  }
}
