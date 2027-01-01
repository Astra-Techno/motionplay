import { expect } from '@playwright/test';
import { test } from './helpers/small';

test('old and unknown addresses', async ({ page }) => {
  await page.goto('/body?source=webcam');
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/play/no-such-game?source=webcam');
  await expect(page.getByTestId('not-found')).toBeVisible();
});

test('sound can be switched off, stays off, and the sound files load', async ({ page }) => {
  const missing: string[] = [];
  page.on('console', (m) => {
    if (m.text().includes('[sounds]')) missing.push(m.text());
  });
  const music = page.waitForResponse(
    (r) => r.url().includes('pursuit') && r.url().includes('.ogg'),
  );
  await page.goto('/play/skybound?source=keyboard');
  expect((await music).ok()).toBe(true);
  const button = page.getByTestId('sound-button');
  await expect(button).toHaveText(/Sound: on/);
  await expect(page.getByTestId('stage-canvas')).toBeVisible({ timeout: 45_000 });
  await page.keyboard.press('m');
  await expect(button).toHaveText(/Sound: off/);
  await page.reload();
  await expect(button).toHaveText(/Sound: off/);
  await button.click();
  await expect(button).toHaveText(/Sound: on/);
  expect(missing).toEqual([]);
});
