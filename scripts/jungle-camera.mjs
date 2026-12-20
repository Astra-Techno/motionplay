// Local synthetic camera only. No frames are saved or sent to a server.
import { chromium } from 'playwright';
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
try {
  const page = await browser.newPage({
    viewport: process.argv.includes('--hd')
      ? { width: 1366, height: 768 }
      : { width: 640, height: 360 },
    permissions: ['camera'],
  });
  await page.addInitScript(() => {
    Date.now = () => 42;
    window.stats = [];
    const media = navigator.mediaDevices;
    const open = media.getUserMedia.bind(media);
    media.getUserMedia = async (options) => {
      const t = performance.now();
      const stream = await open(options);
      const { width, height } = stream.getVideoTracks()[0].getSettings();
      window.captureSize = [width, height];
      window.openTime = performance.now() - t;
      return stream;
    };
  });
  await page.route('**/frameScheduler.ts*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      'this.lastAgeMs = done - arrival;',
      'this.lastAgeMs = done - arrival;window.stats.push([done,inferenceMs,done-arrival]);',
    );
    await route.fulfill({ response, body });
  });
  const url = new URL(
    'http://localhost:5180/play/jungle-guardians?source=webcam&renderer=webgl&e2e=1',
  );
  if (process.argv.includes('--cpu')) url.searchParams.set('delegate', 'cpu');
  if (process.argv.includes('--single')) url.searchParams.set('trackers', '1');
  await page.goto(url.href);
  await page.waitForFunction(() => window.stats.length >= 10 && window.__mpBody, null, {
    timeout: 90000,
  });
  await page.evaluate(() => window.__mpBody.setBody({ hint: 'ok', raised: 'left' }));
  await page.getByTestId('round-count').waitFor({ timeout: 20000 });
  await page.evaluate(() => window.__mpBody.setBody({ hint: 'ok', raised: null }));
  await page.getByTestId('message').waitFor({ timeout: 30000 });
  await page.evaluate(() => {
    window.__mpBody.setBody({ hint: 'ok', raised: null, sideways: -0.26 });
    window.stats = [];
  });
  await page.getByText('60 points', { exact: true }).waitFor({ timeout: 6500 });
  await page.evaluate(() => window.__mpBody.setBody({ hint: 'ok', raised: null, sideways: 0 }));
  await page.waitForFunction(() => window.stats.length >= 90, null, { timeout: 90000 });
  console.log(
    browser.version(),
    await page.evaluate(() => {
      const s = window.stats.slice(0, 90);
      const pair = (values) => {
        values.sort((a, b) => a - b);
        return [0.5, 0.95].map(
          (q) => Math.round(values[Math.ceil(values.length * q) - 1] * 10) / 10,
        );
      };
      const { engine, tier, delegateChoice, cameraHz, processedHz, dropReasons } =
        window.__mpBody.diagnostics;
      return {
        engine,
        tier,
        delegateChoice,
        cameraHz,
        processedHz,
        dropReasons,
        captureSize: window.captureSize,
        openMs: window.openTime,
        interval: pair(s.slice(1).map(([t], i) => t - s[i][0])),
        inference: pair(s.map((r) => r[1])),
        arrivalToResult: pair(s.map((r) => r[2])),
      };
    }),
  );
} finally {
  await browser.close();
}
