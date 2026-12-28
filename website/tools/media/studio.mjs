// Films Dance Twin's studio with a rendered dancer as the camera's picture. The twin follows what the
// games' own tracker found in that film (track.mjs), handed over as the Android app would do it.
//   node website/tools/media/studio.mjs <folder with 0000.png and pose.json> <folder for the pictures>
// Some pictures may come out black (the game was not drawn yet when it was copied): cut.py refuses such a film.
// The dance repeats every 4 s, so a black picture can be taken from another round.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { clock } from './clock.mjs';

const [, , from, to] = process.argv;
mkdirSync(to, { recursive: true });
const { fps, frames } = JSON.parse(readFileSync(path.join(from, 'pose.json')));
const jpg = path.join(from, 'jpg');
mkdirSync(jpg, { recursive: true });
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-start_number', '0', '-i', path.join(from, '%04d.png'), '-vf', "format=rgb24,lutrgb=r='255*pow(val/255,1.9)':g='255*pow(val/255,1.9)':b='255*pow(val/255,1.9)'", '-q:v', '2', '-start_number', '0', path.join(jpg, '%04d.jpg')]);
const picture = (i) => 'data:image/jpeg;base64,' + readFileSync(path.join(jpg, String(i).padStart(4, '0') + '.jpg')).toString('base64');

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('pageerror', (e) => console.error(e.message));
await page.addInitScript(clock);
await page.addInitScript(() => {
  const listeners = [];
  const app = { started: false, asked: [] };
  app.tell = (m) => listeners.forEach((l) => l({ data: JSON.stringify(m) }));
  window.__app = app;
  window.MotionPlayNative = {
    addEventListener: (_, l) => listeners.push(l),
    postMessage(raw) {
      const m = JSON.parse(raw);
      app.asked.push(m.t);
      if (m.t === 'start') app.started = true;
    },
  };
});
await page.goto((process.env.GAMES_URL ?? 'http://localhost:5180') + '/play/dance-twin?source=webcam&renderer=webgl&graphics=full&e2e=1');
let seq = 0;
const pose = (i) => {
  const f = frames[i % frames.length];
  return { t: 'pose', seq: ++seq, cap: 0, ms: 20, w: f.w, h: f.h, p: f.p, wp: f.wp };
};
const send = (m) => page.evaluate((m) => window.__app.tell({ ...m, ...('cap' in m ? { cap: performance.timeOrigin + performance.now() - 30 } : {}) }), m);
await page.waitForFunction(() => window.__app.started, null, { timeout: 120_000 });
for (let i = 0; i < 30; i++) {
  await send(pose(0));
  await page.waitForTimeout(40);
}
await page.getByTestId('dt-studio').click({ timeout: 60_000 });
await page.getByTestId('st-camera').click({ timeout: 20_000 });
await send({ t: 'view', mirror: process.env.MIRROR !== '0', data: picture(0) });
await page.waitForTimeout(500);
await page.evaluate(() => window.__film.start());
await page.waitForTimeout(300);
const lead = Number(process.env.LEAD ?? 60);
const total = Number(process.env.FRAMES ?? frames.length * 2);
for (let i = -lead; i < total; i++) {
  const k = ((i % frames.length) + frames.length) % frames.length;
  await send({ t: 'view', mirror: process.env.MIRROR !== '0', data: picture(k) });
  await page.waitForTimeout(25); // the picture is decoded in its own time
  await send(pose(k));
  const url = await page.evaluate(
    ([ms, keep]) => {
      window.__film.step(ms);
      return keep ? window.__film.shot() : '';
    },
    [1000 / fps, i >= 0],
  );
  if (url) writeFileSync(path.join(to, String(i).padStart(4, '0') + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
  if (i % 60 === 0) console.log('studio', i, '/', total);
}
await browser.close();
