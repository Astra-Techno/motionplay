// Pictures of finished pages at the sizes that are checked before a release, and a list of what is
// wider than its screen. Needs the preview (npx vite preview --config website/vite.config.ts).
//   node website/tools/screens.mjs <folder> [sizes, e.g. 1440,390] [addresses, e.g. /,/ta/about/]
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const [folder = 'screens', widths = '1920,1440,1024,768,390,360', pages = '/'] =
  process.argv.slice(2);
const heights = { 1920: 1080, 1440: 900, 1024: 768, 768: 1024, 390: 844, 360: 800 };
const base = process.env.BASE ?? 'http://localhost:4190';
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const jobs = pages.split(',').flatMap((p) => widths.split(',').map((w) => [p, Number(w)]));

async function shoot([address, width]) {
  const height = heights[width] ?? 900;
  const phone = width < 700;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    isMobile: phone,
    hasTouch: phone,
  });
  const page = await context.newPage();
  const say = (...words) => console.log(`${address} ${width}:`, ...words);
  page.on('pageerror', (e) => say('error', e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/502|404/.test(m.text())) say(m.text().slice(0, 300));
  });
  await page.goto(base + address, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  const whole = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < whole; y += height) {
    await page.evaluate((to) => scrollTo(0, to), y);
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(700);
  const wide = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    return [...document.querySelectorAll('body *')]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width && (r.right > w + 1 || r.left < -1) && !e.closest('svg, video, .hide, .rail');
      })
      .slice(0, 5)
      .map((e) => `${e.tagName}.${e.className}`);
  });
  if (wide.length) say('wider than the screen:', wide.join(' | '));
  const name = `${address.replace(/^\/|\/$/g, '').replaceAll('/', '--') || 'home'}-${width}`;
  // One picture of the whole page would be taller than the browser can draw.
  const step = 5000;
  for (let i = 0; i * step < whole; i++)
    await page.screenshot({
      path: path.join(folder, `${name}-${i + 1}.jpg`),
      type: 'jpeg',
      quality: 78,
      fullPage: true,
      clip: { x: 0, y: i * step, width, height: Math.min(step, whole - i * step) },
    });
  await context.close();
}
const next = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) await shoot(job);
};
await Promise.all(Array.from({ length: Number(process.env.SIDE ?? 4) }, next));
await browser.close();
