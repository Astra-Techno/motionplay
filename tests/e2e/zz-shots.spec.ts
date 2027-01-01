import { test } from './helpers/small';
import { begin, game, ready, studioApp, play, order, stage } from './helpers/studio';
import { person } from './helpers/tv';
const OUT = process.env['OUT']!;
const LANG = process.env['LANGU'] ?? 'en';
test.use({ viewport: { width: 1920, height: 1080 } });
test('shots', async ({ page }) => {
  test.setTimeout(550_000);
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await studioApp(page, { show: { showPrices: true }, studio: { games: [] } });
  await page.addInitScript((l) => {
    localStorage.setItem('motionplay.voice.v1', JSON.stringify({ language: l, volume: 1, subtitles: true }));
    if (localStorage.getItem('motionplay.boards.v1')) return;
    const two = (n: number) => String(n).padStart(2, '0');
    const day = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
    const now = new Date();
    const rows = (s: number[], n: string[]) => s.map((score, i) => ({ score, alias: n[i], at: now.getTime() - i * 1000 }));
    localStorage.setItem('motionplay.boards.v1', JSON.stringify([
      { day: day(now), lists: [{ game: 'dance-twin', mode: 'free', level: 'normal', rows: rows([42, 30, 21], ['Tiger', 'Anu', '']) }] },
      { day: day(new Date(now.getTime() - ((now.getDay() + 6) % 7 ? 86400000 : 0))), lists: [{ game: 'dance-twin', mode: 'free', level: 'normal', rows: rows([55, 33], ['Meena', 'Coconut']) }] },
    ]));
  }, LANG);
  await page.goto(game('dance-twin'));
  await ready(page);
  const shot = async (n: string) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${OUT}/${n}-1080.png` });
    await page.setViewportSize({ width: 960, height: 540 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/${n}-540.png` });
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(300);
  };
  await page.waitForTimeout(2500);
  await shot('01-attract-game');
  const showing = page.getByTestId('attract-game');
  if (await showing.count())
    console.log(await showing.evaluate((e) => [...e.children].map((c) => { const s = getComputedStyle(c); return [c.tagName, c.textContent?.slice(0, 20), s.opacity, s.color, s.visibility, s.animationName, s.zIndex].join('|'); }).join('\n')));
  for (const s of ['studio', 'best', 'how', 'safe']) {
    await page.locator(`[data-slide=${s}]`).waitFor({ timeout: 90_000 });
    await shot(`02-attract-${s}`);
  }
  await order(page, { do: 'queue_add', alias: 'Ravi', packageId: 'm1' });
  await begin(page, 'Anu', 1, LANG === 'ta' ? 'பிறந்தநாள் வாழ்த்துகள், Anu!' : 'Happy birthday, Anu!');
  await page.getByTestId('studio-welcome').waitFor();
  await shot('03-welcome');
  await person(page, 'nobody');
  await stage(page, 'choose', 30_000);
  await shot('04-choose');
  await page.getByTestId('choose-dance-twin').click();
  await play(page);
  await page.waitForTimeout(1500);
  await shot('05-last-minute');
  await person(page, 'nobody');
  await page.waitForTimeout(2500);
  await shot('06-lost');
  await person(page, 'standing');
  await page.locator('[data-session=finished]').waitFor({ timeout: 120_000 });
  await page.waitForTimeout(1000);
  await shot('07-result');
  await play(page);
  await page.locator('[data-level=over]').waitFor({ timeout: 120_000 });
  await shot('08-last-round');
  await stage(page, 'done', 120_000);
  await shot('09-done');
  await page.keyboard.press('ArrowDown');
});
