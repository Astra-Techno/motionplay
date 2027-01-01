/**
 * Into the game and back to the menu, again and again: what is still held in the menu each time.
 *   node scripts/paint_world/visits.mjs [times]
 */
import { open } from './bench.mjs';

const times = Number(process.argv[2] ?? 10);
const { browser, page, held, game, errors } = await open({ width: 960, height: 540, home: true });
await page.waitForTimeout(4000);
for (let i = 0; i <= times; i++) {
  if (i) {
    // The app's own way: its router, not a new page.
    await page.evaluate((to) => {
      history.pushState({}, '', to);
      dispatchEvent(new PopStateEvent('popstate', { state: {} }));
    }, game);
    await page.waitForFunction(() => !!document.querySelector('[data-testid=pw-start]'), null, {
      timeout: 90_000,
      polling: 200,
    });
    await page.evaluate(() => window.__paint.act.begin('living'));
    await page.waitForTimeout(3000);
    await page.evaluate(() => {
      history.pushState({}, '', '/');
      dispatchEvent(new PopStateEvent('popstate', { state: {} }));
    });
    await page.waitForFunction(() => !document.querySelector('.pw'), null, { timeout: 60_000 });
    await page.waitForTimeout(2500);
  }
  const { heapMB, nodes, listeners, gl } = await held();
  console.log(
    `after ${i} visits | heap ${heapMB} MB | nodes ${nodes} | listeners ${listeners} | graphics ${JSON.stringify(gl)}`,
  );
}
console.log(`errors: ${errors.length ? errors.slice(0, 5).join(' | ') : 'none'}`);
await browser.close();
