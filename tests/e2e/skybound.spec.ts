import { expect, test } from '@playwright/test';

test('Skybound keeps the wall, retries immediately, pauses, and runs through a clear lane', async ({
  page,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto('/play/skybound?source=keyboard&renderer=webgl');
  const screen = page.locator('.sb');
  await expect(screen).toHaveAttribute('data-state', 'ready', { timeout: 50000 });
  const start = page.getByRole('button', { name: /Start run/i });
  await start.click();
  const metres = page.locator('.tally b');
  await expect(metres).toBeVisible();
  await expect(screen).toHaveAttribute('data-state', 'finished', { timeout: 16000 });
  await expect(screen.locator('h1')).toContainText(/3[45]/);
  await expect(screen).toContainText('stone sentry');
  await page.keyboard.press('Enter');
  await expect(metres).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.loot b')).toHaveText(/^[1-9]/);
  await page.keyboard.press('p');
  await expect(screen).toHaveAttribute('data-state', 'paused');
  await page.keyboard.press('Enter');
  await expect(metres).toBeVisible();
  await expect
    .poll(async () => parseInt(await metres.innerText()), { timeout: 8500 })
    .toBeGreaterThan(39);
  expect(errors).toEqual([]);
});
