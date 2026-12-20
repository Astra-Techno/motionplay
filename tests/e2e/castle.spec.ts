import { test, expect } from '@playwright/test';
type WebcamHook = { setBody(body: { hint: string; raised?: string }): void };
test('webcam setup shows framing then accepts a raised hand', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/play/castle-smash?source=webcam&e2e=1');
  const preview = page.locator('.setup-preview video');
  await expect(preview).toBeVisible({ timeout: 40000 });
  await page.evaluate(() =>
    (window as unknown as { __mpBody: WebcamHook }).__mpBody.setBody({ hint: 'stand_still' }),
  );
  await expect(page.getByTestId('body-hint')).toContainText('Hold still');
  await page.evaluate(() =>
    (window as unknown as { __mpBody: WebcamHook }).__mpBody.setBody({
      hint: 'ok',
      raised: 'right',
    }),
  );
  await expect(preview).toHaveCount(0);
  await expect(page.getByTestId('message')).toContainText(/punch/i, { timeout: 15000 });
});

test('castle rescue and replay', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/play/castle-smash?source=keyboard');
  await expect(page.getByTestId('round')).toBeVisible({ timeout: 40000 });
  await page.keyboard.press('Enter');
  const cue = page.getByTestId('message');
  const score = page.getByTestId('score');
  await expect(cue).toBeVisible({ timeout: 12000 });
  for (const [index, keys] of ['fffk', 'ffkffk', 'kffkfkk', 'fkfkfkfk'].entries()) {
    if (index) {
      await expect(cue).toContainText(/turn right/i, { timeout: 10000 });
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(700);
    }
    for (const key of keys) {
      await expect(cue).toContainText(key === 'f' ? /punch/i : /kick/i);
      const before = await score.innerText();
      await page.keyboard.press(key);
      await expect(score).not.toHaveText(before);
      await page.waitForTimeout(620);
    }
    if (process.env['CASTLE_REVIEW']) {
      await page.waitForTimeout(850);
      await page.screenshot({ path: 'reports/reward' + index + '.png' });
    }
  }
  await expect(page.getByTestId('count-saved')).toHaveText('3 / 3');
  await expect(page.getByTestId('round-score')).toBeVisible({ timeout: 12000 });
  await page.keyboard.press('Enter');
  await expect(score).toHaveText('0 points', { timeout: 12000 });
  expect(errors).toEqual([]);
});
