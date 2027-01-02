/**
 * How long it takes from choosing the next game until its picture is there and its player is known,
 * with a made-up player in a made-up Android app. Against a page that is already served:
 *   node scripts/measure/warm-switch.mjs http://localhost:4555
 * It says what this computer needs, not what a TV needs.
 */
import { chromium } from '@playwright/test';
import { GAMES } from './page.mjs';

const base = process.argv[2] ?? 'http://localhost:4555';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
await page.addInitScript(() => {
  localStorage.setItem('motionplay.graphics.v1', '{"mode":"tv"}');
  const listeners = [];
  const tell = (m) => listeners.forEach((l) => l({ data: JSON.stringify(m) }));
  const put = (p, i, x, y) => (p[i] = [0.5 - (x * 0.2 * 3) / 4, 0.45 + y * 0.2, 0, 0.95]);
  const standing = () => {
    const p = Array.from({ length: 33 }, () => [0.5, 0.3, 0, 0]);
    put(p, 0, 0, -1.5);
    for (const [k, s] of [
      [0, -1],
      [1, 1],
    ]) {
      put(p, 11 + k, s * 0.35, -1);
      put(p, 13 + k, s * 0.45, -0.4);
      put(p, 15 + k, s * 0.5, 0.15);
      put(p, 23 + k, s * 0.25, 0);
      put(p, 25 + k, s * 0.25, 0.9);
      put(p, 27 + k, s * 0.25, 1.8);
    }
    return p.flat();
  };
  let on = false;
  let seq = 0;
  setInterval(() => {
    const cap = performance.timeOrigin + performance.now() - 60;
    if (on) tell({ t: 'pose', seq: ++seq, cap, ms: 30, w: 640, h: 480, p: [standing()] });
  }, 50);
  window.MotionPlayNative = {
    addEventListener: (_, l) => listeners.push(l),
    postMessage(raw) {
      const { t } = JSON.parse(raw);
      if (t === 'stop') on = false;
      if (t !== 'start') return;
      on = true;
      tell({ t: 'status', state: 'running' });
    },
  };
});

/** The picture is there, the camera runs, and the title screen asks for nothing. */
const ready = () =>
  page.waitForFunction(
    () =>
      document.querySelector('[data-testid="playground"]') &&
      !document.querySelector('.game-cover, [data-testid="status-allow"], [data-ready="false"]'),
    undefined,
    { timeout: 120_000, polling: 50 },
  );

/** The app's own way, as a press on the menu does it: not every game is on the shelf in front. */
const goTo = (to) =>
  page.evaluate((to) => {
    history.pushState({}, '', to);
    dispatchEvent(new PopStateEvent('popstate', { state: {} }));
  }, to);

await page.goto(`${base}/`);
const menu = () => page.waitForSelector('[data-testid^="game-"]', { state: 'attached' });
await menu();
await page.waitForTimeout(6000); // the menu stands there for a while, and the 3D engine comes
const rows = [];
for (const round of ['first', 'again'])
  for (const game of GAMES) {
    const from = Date.now();
    await goTo(`/play/${game}?source=webcam`);
    await page.waitForSelector(`[data-game="${game}"]`, { state: 'attached', timeout: 60_000 });
    await ready();
    rows.push({ game, round, ms: Date.now() - from });
    await goTo('/');
    await menu();
    await page.waitForTimeout(500);
  }
await browser.close();
for (const game of GAMES) {
  const ms = (round) => rows.find((r) => r.game === game && r.round === round).ms;
  console.log(
    `| ${game} | ${(ms('first') / 1000).toFixed(1)} s | ${(ms('again') / 1000).toFixed(1)} s |`,
  );
}
