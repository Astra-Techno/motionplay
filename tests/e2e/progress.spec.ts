import { expect, type Page } from '@playwright/test';
import { test } from './helpers/small';

/** Goals and challenges: a real round brings them, a remote walks the page, and a hall shows none. */
const KEY = 'motionplay.goals.v1';
const book = (page: Page) => page.evaluate((key) => localStorage.getItem(key) ?? '', KEY);

/** Full ends at the first obstacle that nobody avoids. */
async function oneRun(page: Page): Promise<void> {
  await page.goto('/play/skybound?source=keyboard&renderer=webgl');
  await expect(page.locator('.sb')).toHaveAttribute('data-state', 'ready', { timeout: 55_000 });
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('playground')).toHaveAttribute('data-session', 'finished', {
    timeout: 90_000,
  });
}

test('a run brings its achievement, one line tells of it, and the page shows it', async ({
  page,
}) => {
  test.setTimeout(170_000);
  await oneRun(page);
  const news = page.getByTestId('round-news');
  await expect(news).toHaveCount(1);
  await expect(news).toHaveText('Achievement: On the bridge');
  expect(await book(page)).toContain('first-run');

  await page.goto('/progress');
  await page.getByTestId('goals-tab-games').click();
  await page.getByTestId('goals-of-skybound').click();
  await expect(page.getByTestId('achievement-first-run')).toHaveClass(/done/);
  await expect(page.getByTestId('achievement-collector')).not.toHaveClass(/done/);
  await expect(page.getByTestId('goals-bests')).toContainText('m');
  await page.getByTestId('goals-tab-numbers').click();
  await expect(page.getByTestId('goals-numbers')).toContainText('Skybound');
  await page.getByTestId('goals-forget').click();
  expect(await book(page)).toContain('first-run'); // not on the first press
  await page.getByTestId('goals-forget').click();
  await expect(page.getByTestId('goals-numbers')).toHaveCount(0);
  expect(await book(page)).not.toContain('first-run');
});

test('the remote reaches every part of the page, and nothing has to scroll', async ({ page }) => {
  const at = () => page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? '');
  await page.setViewportSize({ width: 960, height: 540 });
  await page.goto('/progress');
  await expect(page.getByTestId('goals-done')).toBeFocused();
  await expect(page.locator('[data-testid^="offer-"]').first()).toBeVisible();
  await page.keyboard.press('ArrowDown');
  expect(await at()).toMatch(/^offer-/);
  await page.keyboard.press('ArrowUp');
  await page.getByTestId('goals-tab-games').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  expect(await at()).toMatch(/^goals-of-/);
  const title = page.getByTestId('goals-of-game').locator('h2');
  const first = await title.textContent();
  await page.keyboard.press('ArrowRight');
  await expect(title).not.toHaveText(first!);
  for (const [width, height] of [
    [960, 540],
    [844, 390],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const tab of ['today', 'games', 'extras', 'numbers']) {
      await page.getByTestId(`goals-tab-${tab}`).click();
      await expect
        .poll(() =>
          page.getByTestId('progress').evaluate((el) => el.scrollHeight - el.clientHeight),
        )
        .toBeLessThanOrEqual(1);
    }
  }
});

test('switched off in the settings nothing is counted; Tamil words on the page', async ({
  page,
}) => {
  test.setTimeout(170_000);
  await page.goto('/settings');
  await page.getByTestId('language-ta').click();
  await page.getByTestId('settings-tab-players').click();
  const setting = page.getByTestId('goals-setting');
  await setting.getByRole('button', { name: 'Off' }).click();
  await oneRun(page);
  await expect(page.getByTestId('round-news')).toHaveCount(0);
  expect(await book(page)).not.toContain('first-run');
  await page.goto('/progress');
  await expect(page.getByTestId('goals-off')).toContainText('இலக்குகளும்');
  await page.getByTestId('goals-off').getByRole('button').click();
  await expect(page.getByTestId('goals-tab-today')).toBeVisible();
});

test('a hall has no goals: no page, and nothing of a visitor is kept', async ({ page }) => {
  // A crash does not end a run in a hall, so the round is told to the app as a game tells it.
  const overOf = (way: string) =>
    page.evaluate(
      async ({ path, way }) => {
        const { noteReport } = (await import(/* @vite-ignore */ path)) as {
          noteReport(r: object): void;
        };
        const stats = { runs: 12, balls: 6 };
        noteReport({
          game: 'cricket',
          mode: way,
          level: 'easy',
          ended: 'done',
          score: 12,
          seconds: 60,
          stats,
        });
        await new Promise((done) => setTimeout(done, 1500));
      },
      { path: `/@fs${process.cwd()}/packages/game-kit/src/game/report.ts`, way },
    );
  await page.goto('/progress');
  await overOf('six');
  expect(await book(page)).toContain('b.six.easy');

  await page.evaluate(() =>
    localStorage.setItem('motionplay.exhibition.v1', JSON.stringify({ on: true })),
  );
  await page.goto('/progress');
  await expect(page).not.toHaveURL(/progress/);
  await overOf('chase');
  expect(await book(page)).not.toContain('b.chase.easy');
  expect(await book(page)).toContain('b.six.easy'); // the family's own stay
});
