import { chromium } from 'playwright';
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--enable-precise-memory-info', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => console.error(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 200));
  });
  await page.addInitScript(() => {
    Date.now = () => 42;
    let calls = 0,
      last = 0;
    for (const k of [
      'drawArrays',
      'drawElements',
      'drawElementsInstanced',
      'drawArraysInstanced',
    ]) {
      const proto = WebGL2RenderingContext.prototype,
        fn = proto[k];
      proto[k] = function (...args) {
        calls++;
        return fn.apply(this, args);
      };
    }
    window.samples = [];
    function frame(t) {
      if (calls && last) window.samples.push([t - last, calls]);
      if (calls) last = t;
      calls = 0;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
  if (process.argv.includes('--glow'))
    await page.route('**/jungle-guardians/consoleVisuals.ts*', async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replace(
          'stage.glow.isEnabled = false;',
          'stage.glow.isEnabled = true;',
        ),
      });
    });
  await page.goto(
    'http://localhost:5180/play/jungle-guardians?source=keyboard&renderer=webgl&seed=42',
  );
  await page
    .getByText(/Press Enter to start/i)
    .first()
    .waitFor({ timeout: 45000 });
  console.log(
    browser.version(),
    await page.evaluate(() => {
      const gl = document.querySelector('canvas').getContext('webgl2');
      return [
        performance.now(),
        gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
      ];
    }),
  );
  await page.keyboard.press('Enter');
  await page.getByTestId('message').waitFor({ timeout: 45000 });
  const heap = () => page.evaluate(() => performance.memory.usedJSHeapSize);
  const start = await heap();
  await page.evaluate(() => (window.samples = []));
  await page.waitForFunction(() => window.samples.length >= 90, null, { timeout: 90000 });
  console.log(
    start,
    await heap(),
    await page.evaluate(() => {
      const s = window.samples.slice(0, 90),
        p = (i, q) => s.map((row) => row[i]).sort((a, b) => a - b)[Math.ceil(q * s.length) - 1];
      return {
        median: p(0, 0.5),
        p95: p(0, 0.95),
        slow: s.filter(([t]) => t > 33.34).length,
        draws: p(1, 0.5),
      };
    }),
  );
} finally {
  await browser.close();
}
