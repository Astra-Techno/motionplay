import { test, expect } from '@playwright/test';

test('Stitch title and keyboard quest load the live HUD', async ({ page }) => {
  test.setTimeout(65000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/play/hop-kingdom?renderer=webgl');
  await expect(page.getByRole('heading', { name: 'HOP KINGDOM: COIN QUEST' })).toBeVisible({
    timeout: 40000,
  });
  await page.getByRole('button', { name: 'Keyboard Mode' }).click();
  await expect(page.locator('[data-screen=hud]')).toBeVisible({ timeout: 12000 });
  await expect(page.locator('.hop.strike')).toBeVisible({ timeout: 6500 });
  await page.keyboard.press('f');
  await expect(page.getByText('001', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('camera setup uses a live video, recalibrates and starts after tracking locks', async ({
  page,
}) => {
  test.setTimeout(85000);
  await page.goto('/play/hop-kingdom?source=webcam&e2e=1');
  const camera = page.locator('[data-screen=camera] video');
  await expect(camera).toBeVisible({ timeout: 60000 });
  await page.getByRole('button', { name: 'Recalibrate' }).click();
  await page.evaluate(() =>
    (window as unknown as { __mpBody: { setBody(b: object): void } }).__mpBody.setBody({
      hint: 'ok',
      raised: null,
    }),
  );
  await page.getByRole('button', { name: 'Start Quest' }).click();
  await expect(page.locator('[data-screen=hud]')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.camera-sink video')).toHaveCount(1);
  await expect(camera).toHaveCount(0);
});
