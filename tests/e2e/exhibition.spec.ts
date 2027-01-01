import { expect } from '@playwright/test';
import { test } from './helpers/small';

/** Exhibition mode: nobody at the remote. Played with the keyboard, which stands for a visitor. */

const settings = (over: object = {}): string =>
  JSON.stringify({
    on: true,
    eventName: 'Test Expo',
    games: ['cricket', 'brain-jump'],
    demoSeconds: 0,
    ...over,
  });

test('the organiser sets up the show with a remote, and it is remembered', async ({ page }) => {
  await page.goto('/exhibition');
  await expect(page.getByTestId('exhibition-start')).toBeFocused();
  await expect(page.getByTestId('allow-bat').getByRole('button', { name: 'No' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByTestId('event-name-input').fill('StartupTN');
  await page.getByTestId('rotate-skybound').click();
  await expect(page.getByTestId('rotate-skybound')).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await expect(page.getByTestId('event-name-input')).toHaveValue('StartupTN');
  await expect(page.getByTestId('rotate-skybound')).toHaveAttribute('aria-pressed', 'false');
  // The last game can't be taken out.
  for (const id of [
    'motion-warriors',
    'wall-volley',
    'cricket',
    'ring-rivals',
    'brain-jump',
    'dance-twin',
    'paint-your-world',
  ])
    await page.getByTestId(`rotate-${id}`).click();
  await expect(page.getByTestId('rotate-paint-your-world')).toHaveAttribute('aria-pressed', 'true');
});

test('one game follows the other while nobody plays', async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(
    (s) => localStorage.setItem('motionplay.exhibition.v1', s),
    settings({ demoSeconds: 3 }),
  );
  await page.goto('/play/cricket?source=keyboard&renderer=webgl');
  await expect(page.getByTestId('event-name')).toHaveText('Test Expo');
  await expect(page).toHaveURL(/\/play\/brain-jump\?source=keyboard$/, { timeout: 60_000 });
  await expect(page.getByTestId('playground')).toHaveAttribute('data-game', 'brain-jump');
  await expect(page).toHaveURL(/\/play\/cricket\?source=keyboard$/, { timeout: 60_000 });
});

test('emergency pause, next visitor, and numbers without names', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript((s) => localStorage.setItem('motionplay.exhibition.v1', s), settings());
  await page.goto('/play/cricket?source=keyboard&renderer=webgl');
  const game = page.getByTestId('playground');
  await expect(page.getByTestId('cricket-start')).toBeVisible({ timeout: 45_000 });
  await expect(page.getByTestId('cricket-title')).toContainText('No bat needed');
  await page.getByTestId('cricket-start').click();
  await expect(game).toHaveAttribute('data-session', 'playing', { timeout: 30_000 });
  await page.keyboard.press('p');
  await expect(page.getByTestId('show-held')).toBeVisible();
  await expect(game).toHaveAttribute('data-session', 'paused');
  await page.waitForTimeout(1500);
  await expect(game).toHaveAttribute('data-session', 'paused'); // nothing runs on meanwhile
  await page.keyboard.press('p');
  await expect(page.getByTestId('show-held')).toHaveCount(0);
  await page.keyboard.press('r');
  await expect(game).toHaveAttribute('data-session', 'ready');
  const kept = await page.evaluate(() => localStorage.getItem('motionplay.exhibitionTally.v1'));
  expect(JSON.parse(kept!)[0]).toMatchObject({ groups: 1 });
  await page.goto('/exhibition');
  await page.getByTestId('tab-numbers').click();
  await expect(page.getByTestId('numbers')).toContainText('1 groups');
});
