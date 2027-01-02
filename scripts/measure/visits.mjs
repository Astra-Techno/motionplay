/**
 * Into each game and back to the menu, again and again: what is still held in the menu afterwards.
 *   node scripts/measure/visits.mjs [times] [game,game] [--quick]
 * `--quick` leaves as soon as the game is there; otherwise a round is played for three seconds.
 * The first visits load code that stays, so growth is counted from the third one on.
 */
import { BASE, GAMES, gameReady, goTo, launch, startRound, until, watched } from './page.mjs';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const times = Number(args[0] ?? 15);
const games = args[1]?.split(',') ?? GAMES;
const quick = process.argv.includes('--quick');

const results = [];
for (const game of games) {
  const { browser, context } = await launch();
  const { page, held, errors } = await watched(context);
  await page.goto(`${BASE}/`);
  await page.evaluate(() => localStorage.setItem('motionplay.graphics.v1', '{"mode":"tv"}'));
  await until(page, () => document.querySelector('[data-testid^="game-"]') !== null);
  await page.waitForTimeout(3000);
  const rows = [];
  for (let i = 0; i <= times; i++) {
    if (i) {
      await goTo(page, `/play/${game}?source=webcam&renderer=webgl&delegate=cpu&e2e=1`);
      await gameReady(page, game);
      if (!quick) {
        if (game === 'paint-your-world')
          await page.evaluate(() => window.__paint?.act.begin('living'));
        else if (!(await startRound(page, 20_000))) errors.push('[visits] no round began');
        await page.waitForTimeout(3000);
      }
      await goTo(page, '/');
      await until(page, () => document.querySelector('.playground') === null);
      await page.waitForTimeout(1500);
    }
    rows.push(await held());
    console.log(`${game} ${i}: ${JSON.stringify(rows.at(-1))}`);
  }
  const from = rows[Math.min(3, rows.length - 1)];
  const last = rows.at(-1);
  const visits = Math.max(1, rows.length - 1 - Math.min(3, rows.length - 1));
  results.push({
    game,
    heapAtFirst: from.heapMB,
    heapAtLast: last.heapMB,
    heapPerVisitKB: +(((last.heapMB - from.heapMB) * 1024) / visits).toFixed(0),
    nodes: last.nodes - from.nodes,
    domListeners: last.domListeners - from.domListeners,
    listening: last.listening - from.listening,
    contexts: last.graphics.contexts,
    workers: last.workers,
    sounds: last.sounds,
    cameras: last.cameras,
    intervals: last.intervals - from.intervals,
    fileUrls: last.fileUrls - from.fileUrls,
    errors: [...new Set(errors)],
  });
  await browser.close();
}
console.table(results.map(({ errors, ...r }) => ({ ...r, errors: errors.length })));
for (const r of results) for (const e of r.errors) console.log(`${r.game}: ${e}`);
