import { expect, type Page } from '@playwright/test';
import { test } from './helpers/small';
import { fakeApp } from './helpers/fakeApp';

/** The Update button, with a stand-in for the Android app and only the keys of a TV remote. */
const OLD = 1798313700;
const NEW = 1798400100;

const asked = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as { __asked: string[] }).__asked);
const title = (page: Page) => page.getByTestId('update-title');

test('from the menu to Android’s installer with a remote', async ({ page }) => {
  await fakeApp(page, { here: OLD, there: NEW, tv: true });
  await page.goto('/');
  await expect(page.getByTestId('update-link')).toHaveText('Update ready');
  await expect(page.getByTestId('play-button')).toBeFocused(); // the games stay first
  await page.keyboard.press('ArrowUp');
  await expect(page.getByTestId('update-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('A new MotionPlay is ready');
  await expect(page.getByTestId('update-go')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('Downloading MotionPlay');
  await page.keyboard.press('Enter'); // a second press must not stop it
  await expect(page.getByTestId('update-progress')).toBeVisible();
  await expect(title(page)).toHaveText('Android is installing it');
  expect((await asked(page)).filter((a) => a !== 'look')).toEqual(['get', 'install']);
});

test('Android’s switch first, then the update goes on', async ({ page }) => {
  await fakeApp(page, { here: OLD, there: NEW, notAllowed: true });
  await page.goto('/update');
  await page.getByTestId('update-go').click();
  await expect(title(page)).toHaveText('Android needs your OK');
  await page.getByTestId('update-go').click();
  expect((await asked(page)).at(-1)).toBe('allow');
});

test('a download that breaks off goes on, and can be stopped', async ({ page }) => {
  await fakeApp(page, { here: OLD, there: NEW, internet: 'breaks' });
  await page.goto('/update');
  await page.getByTestId('update-go').click();
  await expect(page.getByTestId('update-trouble')).toContainText('broke off');
  await expect(page.getByTestId('update-go')).toHaveText('Continue');
  await page.getByTestId('update-go').click();
  await page.getByTestId('update-other').click(); // Stop
  await expect(page.getByTestId('update-progress')).toHaveCount(0);
  expect(await asked(page)).not.toContain('install');
});

test('without internet the menu is as always, and every game opens', async ({ page }) => {
  await fakeApp(page, { here: OLD, there: NEW, internet: 'offline' });
  await page.goto('/');
  await expect(page.getByTestId('play-button')).toBeFocused();
  await page.waitForTimeout(300);
  await expect(page.getByTestId('update-link')).toHaveCount(0);
  await page.getByTestId('settings-link').click();
  await page.getByTestId('settings-update').click();
  await expect(page.getByTestId('update-trouble')).toContainText('Every game works without it');
  await page.getByTestId('update-other').click();
  await page.getByTestId('game-cricket').click();
  await expect(page.getByTestId('playground')).toHaveAttribute('data-game', 'cricket');
});

test('no word about updates in a game or in exhibition mode', async ({ page }) => {
  await fakeApp(page, { here: OLD, there: NEW });
  await page.goto('/play/skybound?source=keyboard&renderer=webgl');
  await expect(page.getByTestId('playground')).toHaveAttribute('data-game', 'skybound');
  await page.waitForTimeout(300);
  await expect(page.getByText(/update/i)).toHaveCount(0);
  expect(await asked(page)).toEqual([]);
  await page.evaluate(() =>
    localStorage.setItem('motionplay.exhibition.v1', JSON.stringify({ on: true })),
  );
  await page.goto('/');
  await expect(page.getByTestId('exhibition-link')).toHaveText('Exhibition is on');
  await page.waitForTimeout(300);
  await expect(page.getByTestId('update-link')).toHaveCount(0);
  expect(await asked(page)).toEqual([]);
});

test('a test app finds the way back to the main one', async ({ page }) => {
  await fakeApp(page, { here: NEW, there: OLD, test: true });
  await page.goto('/');
  await page.waitForTimeout(300);
  await expect(page.getByTestId('update-link')).toHaveCount(0); // older: no notice
  await page.goto('/settings');
  await page.getByTestId('settings-update').click();
  await expect(title(page)).toHaveText('You are on a test app');
  await expect(page.getByTestId('update-go')).toHaveText('Get the main app');
});

test('a browser has no update page', async ({ page }) => {
  await page.goto('/update');
  await expect(page.getByTestId('home')).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByTestId('app-update')).toHaveCount(0);
});

for (const size of [
  { width: 360, height: 640 },
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 1920, height: 1080 },
])
  test(`fits ${size.width} x ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await fakeApp(page, { here: OLD, there: NEW, internet: 'breaks', tv: true });
    const inside = (id: string) => expect(page.getByTestId(id)).toBeInViewport({ ratio: 0.99 });
    await page.goto('/');
    await inside('update-link');
    await inside('play-button');
    await inside('privacy-note');
    await page.goto('/settings');
    await inside('settings-update');
    await page.getByTestId('settings-update').click();
    await page.getByTestId('update-go').click();
    await inside('update-trouble');
    await inside('update-go');
    await inside('update-other');
  });

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const size of [
    { width: 360, height: 640 },
    { width: 412, height: 915 },
    { width: 640, height: 360 },
    { width: 844, height: 390 },
  ]) {
    test(`the menu ends above the app's own camera buttons, ${size.width}x${size.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await fakeApp(page, { here: OLD, there: NEW });
      for (const path of ['/', '/settings', '/exhibition', '/update']) {
        await page.goto(path);
        await expect(page.locator('main')).toBeVisible();
        await page.waitForTimeout(600); // shrinks to fit
        const lowest = await page.evaluate(() =>
          Math.max(
            ...[
              ...document.querySelectorAll('main a, main button, main p, main strong, main input'),
            ]
              .map((e) => e.getBoundingClientRect())
              .filter((r) => r.width > 0 && r.height > 0)
              .map((r) => r.bottom),
          ),
        );
        // Two buttons 28 high, 8 from the bottom (MainActivity.java).
        expect(lowest, path).toBeLessThanOrEqual(size.height - 38);
      }
    });
  }
});
