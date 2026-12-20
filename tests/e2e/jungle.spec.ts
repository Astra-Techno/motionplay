import { test, expect } from '@playwright/test';
for (const width of [640, 1280]) {
  test('Jungle Guardians keyboard ' + width, async ({ page }, info) => {
    test.setTimeout(210000);
    await page.setViewportSize({ width, height: (width * 9) / 16 });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('[sounds]'))
        errors.push(m.text().slice(0, 200));
    });
    page.on('requestfailed', (r) => errors.push(r.url()));
    page.on('response', (r) => {
      if (!r.ok() && r.status() >= 400) errors.push(r.url());
    });
    await page.goto(
      '/play/jungle-guardians?source=keyboard' + (width === 640 ? '&renderer=webgl' : ''),
    );
    const round = page.getByTestId('round'),
      message = page.getByTestId('message'),
      score = page.getByTestId('score');
    await expect(round).toContainText('Press Enter to start', { timeout: 60000 });
    await page.keyboard.press('Enter');
    await expect(message).toContainText('STEP', { timeout: 45000 });
    await page.screenshot({ path: info.outputPath('prompt.png') });
    await page.keyboard.press('ArrowLeft');

    await expect(score).toHaveText('60 points');
    await page.screenshot({ path: info.outputPath('hit.png') });
    await page.keyboard.press('p');
    await expect(round).toContainText('Press Enter to continue', { timeout: 20000 });
    await page.keyboard.press('Enter');
    await expect(round).toBeHidden({ timeout: 30000 });
    await expect(score).toHaveText('60 points');
    if (width === 640) {
      await expect(round).toHaveAttribute('data-phase', 'finished', { timeout: 145000 });
      await page.keyboard.press('Enter');
      await expect(message).toContainText('STEP', { timeout: 30000 });
      await expect(score).toHaveText('0 points');
    }
    expect(errors).toEqual([]);
  });
}
