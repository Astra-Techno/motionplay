// How much a first visit loads and how soon the page stands there, on a slowed phone-sized browser.
// Numbers for comparing two versions, not a Lighthouse score.
//   BASE=http://127.0.0.1:8088 node website/tools/speed.mjs /,/solutions/schools/
import { chromium } from '@playwright/test';

const base = process.env.BASE ?? 'http://localhost:4190';
const pages = (process.argv[2] ?? '/,/solutions/schools/,/business/,/ta/').split(',');
const browser = await chromium.launch();
console.log(
  'page | first paint | largest paint | shift | before scrolling | whole page | requests',
);
for (const address of pages) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  // About a slow 4G line, and a phone four times slower than this computer.
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (0.75 * 1024 * 1024) / 8,
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  let bytes = 0;
  let films = 0;
  let requests = 0;
  const kinds = new Map();
  cdp.on('Network.responseReceived', (e) => kinds.set(e.requestId, e.type));
  cdp.on('Network.dataReceived', (e) => {
    if (kinds.get(e.requestId) === 'Media') films += e.encodedDataLength;
    else bytes += e.encodedDataLength;
  });
  cdp.on('Network.requestWillBeSent', () => requests++);
  await page.addInitScript(() => {
    window.seen = { largest: 0, shift: 0, what: '' };
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        Object.assign(window.seen, { largest: e.startTime, what: e.element?.tagName ?? '' });
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (!e.hadRecentInput) window.seen.shift += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto(base + address, { waitUntil: 'load' });
  await page.waitForTimeout(4000);
  const kb = (n) => `${Math.round(n / 1024)} KB`;
  const first = `${kb(bytes)} + film ${kb(films)}`;
  const s = await page.evaluate(() => ({
    ...window.seen,
    paint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0,
    whole: document.body.scrollHeight,
  }));
  for (let y = 0; y < s.whole; y += 800) {
    await page.evaluate((to) => scrollTo(0, to), y);
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(2500);
  console.log(
    `${address} | ${(s.paint / 1000).toFixed(1)} s | ${(s.largest / 1000).toFixed(1)} s ${s.what} | ${s.shift.toFixed(3)} | ${first} | ${kb(bytes)} + films ${kb(films)} | ${requests}`,
  );
  await context.close();
}
await browser.close();
