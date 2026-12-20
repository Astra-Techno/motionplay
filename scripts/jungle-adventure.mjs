// Exercise both paths using the dev-only session clock and real keyboard handlers.
// Scores and CPU-side timings only. No physical capture or display measurement.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
mkdirSync('reports/adventure', { recursive: true });
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--enable-precise-memory-info'],
});
try {
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 140));
  });
  await page.addInitScript(() => {
    Date.now = () => 42;
    window.actions = [];
    let pending;
    const proto = WebGL2RenderingContext.prototype;
    for (const method of [
      'drawArrays',
      'drawElements',
      'drawElementsInstanced',
      'drawArraysInstanced',
    ]) {
      const fn = proto[method];
      proto[method] = function (...args) {
        if (pending) {
          window.actions.push([
            pending.handled - pending.start,
            performance.now() - pending.handled,
          ]);
          pending = null;
        }
        return fn.apply(this, args);
      };
    }
    const moves = [
      [500, 'ArrowLeft'],
      [3800, 'ArrowRight'],
      [4800, 'ArrowRight'],
      [7600, 'ArrowUp'],
      [9600, 'ArrowDown'],
      [11600, 'KeyF'],
      [27000, 'ArrowLeft'],
      [27500, 'ArrowLeft'],
      [57000, 'ArrowRight'],
      [57500, 'ArrowRight'],
    ];
    let last = 0;
    function play() {
      const hook = window.__mpBody;
      if (hook?.session.phase === 'playing') {
        const t = 90000 - hook.session.remainingMs;
        if (last < moves.length && t >= moves[last][0]) {
          const code = moves[last++][1];
          const start = performance.now();
          for (const type of ['keydown', 'keyup'])
            window.dispatchEvent(
              new KeyboardEvent(type, { code, bubbles: true, cancelable: true }),
            );

          pending = { start, handled: performance.now() };
        }
      }
      requestAnimationFrame(play);
    }
    requestAnimationFrame(play);
  });
  await page.goto(
    'http://localhost:5180/play/jungle-guardians?source=keyboard&renderer=webgl&e2e=1',
  );
  await page.getByTestId('round').waitFor({ timeout: 60000 });
  const cdp = await page.context().newCDPSession(page);
  async function heap() {
    await cdp.send('HeapProfiler.collectGarbage');
    return page.evaluate(() => performance.memory.usedJSHeapSize);
  }
  await page.keyboard.press('Enter');
  await page.getByTestId('message').waitFor({ timeout: 30000 });
  const first = await heap();
  for (const [time, name] of [
    [33700, 'cave'],
    [63700, 'lagoon'],
    [88000, 'hatch'],
  ]) {
    await page.waitForFunction((ms) => 90000 - window.__mpBody.session.remainingMs >= ms, time, {
      timeout: 55000,
    });
    if (name !== 'hatch')
      assert.ok((await page.locator('[data-row=path]').innerText()).toLowerCase().includes(name));
    await page.screenshot({ path: 'reports/adventure/' + name + '.png' });
  }
  await page.waitForFunction(() => window.__mpBody.session.phase === 'finished');
  const result = await page.evaluate(() => {
    const pct = (i) => {
      const sorted = window.actions.map((a) => a[i]).sort((a, b) => a - b);
      return [0.5, 0.95].map((q) => sorted[Math.ceil(q * sorted.length) - 1]);
    };
    return {
      streak: document.querySelector('[data-testid=count-chain]')?.textContent,
      count: window.actions.length,
      score: window.__mpBody.score,
      dispatch: pct(0),
      untilDraw: pct(1),
    };
  });
  await page.waitForTimeout(500);
  await page.keyboard.press('Enter');
  await page.getByTestId('message').waitFor({ timeout: 25000 });
  const second = await heap();
  console.log({ first, second, result, errors: errors.slice(0, 4) });
  assert.equal(result.count, 10);
  assert.ok(result.score >= 60);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
