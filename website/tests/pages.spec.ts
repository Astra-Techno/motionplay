/** Every page at every size that is checked before a release. */
import { expect, test } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const pages = readdirSync(dist, { recursive: true, encoding: 'utf8' })
  .filter((f) => /(^|\/)index\.html$/.test(f))
  .map((f) => '/' + f.replace(/index\.html$/, ''));
const sizes = [
  [1920, 1080],
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 800],
] as const;

test('all pages were built', () => expect(pages.length).toBeGreaterThan(70));

for (const address of pages)
  test(address, async ({ browser }) => {
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const page = await context.newPage();
    const faults: string[] = [];
    const heavy: string[] = [];
    page.on('pageerror', (e) => faults.push(e.message));
    page.on('console', (m) => {
      // Without a server the settings stay as they were built.
      if (m.type() === 'error' && !/50[23]/.test(m.text())) faults.push(m.text());
    });
    page.on('request', (r) => {
      if (/tracking\/|engine-|webgpu-|\.task$|\.wasm$/.test(r.url())) heavy.push(r.url());
    });
    await page.goto(address);
    const said = await page.evaluate(() => ({
      title: document.title,
      about: document.querySelector('meta[name=description]')?.getAttribute('content') ?? '',
      lang: document.documentElement.lang,
      heads: document.querySelectorAll('h1').length,
      nameless: [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).length,
      unlabelled: [...document.querySelectorAll('a, button')]
        .filter((e) => !(e.textContent?.trim() || e.getAttribute('aria-label')))
        .map((e) => e.outerHTML.slice(0, 120)),
      raw: /\{(brand|company|founder|place)\}|undefined|NaN/.exec(document.body.innerText)?.[0],
    }));
    expect(said.title.length).toBeGreaterThan(12);
    expect(said.about.length).toBeGreaterThan(50);
    expect(said.lang).toBe(address.startsWith('/ta/') ? 'ta' : 'en');
    expect(said.heads).toBe(1);
    expect(said.nameless).toBe(0);
    expect(said.unlabelled).toEqual([]);
    expect(said.raw).toBeUndefined();
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(60);
      const wide = await page.evaluate(() => {
        const w = document.documentElement.clientWidth;
        // Also what a phone would widen the page for: a long word that sticks out of its box.
        const more = document.documentElement.scrollWidth - w;
        if (more > 0) return [`${more} px wider`];
        return [...document.querySelectorAll('body *')]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return (
              r.width && (r.right > w + 1 || r.left < -1) && !e.closest('svg, video, .hide, .rail')
            );
          })
          .map((e) => `${e.tagName}.${e.className}`)
          .slice(0, 4);
      });
      expect(wide, `${width} px`).toEqual([]);
    }
    expect(faults).toEqual([]);
    expect(heavy, 'the engine and the tracker wait for a press').toEqual([]);
    await context.close();
  });

test('an unknown address says so', async ({ page }) => {
  await page.goto('/404.html');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
});

test('no link leads to a page or a place that is not there', () => {
  const gone = new Set<string>();
  for (const from of pages) {
    const text = readFileSync(new URL(`.${from}index.html`, dist), 'utf8');
    for (const [, link = ''] of text.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
      const [, path = '', place] = /^([^?#]*)[^#]*#?(.*)$/.exec(link) ?? [];
      const file = new URL(`.${path}${path.endsWith('/') ? 'index.html' : ''}`, dist);
      if (!existsSync(file)) gone.add(link);
      // `#model=...` is what the calculator reads, not a place.
      else if (
        place &&
        !place.includes('=') &&
        !readFileSync(file, 'utf8').includes(`id="${place}"`)
      )
        gone.add(link);
    }
  }
  expect([...gone]).toEqual([]);
});
