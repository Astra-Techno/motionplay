import { expect, test, type Page } from '@playwright/test';

test('body page runs on a camera without a person and asks the player to step in', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/play/practice?e2e=1&source=webcam');
  await expect(page.getByTestId('body-hint')).toHaveAttribute('data-hint', 'no_body', {
    timeout: 45_000,
  });
  await expect(page.getByTestId('diag-processed-hz')).toHaveText(/^[1-9]\d*$/, { timeout: 30_000 });
  for (const move of ['jump', 'duck', 'dodge-left', 'punch-right']) {
    await expect(page.getByTestId(`count-${move}`)).toHaveText('0');
  }
  await page.keyboard.press('d');
  await expect(page.getByTestId('hud-details')).toBeHidden();
  expect(errors).toEqual([]);
});

test('body page shows a friendly error when the camera is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: () => Promise.reject(new DOMException('denied', 'NotAllowedError')),
    });
  });
  await page.goto('/play/practice?source=webcam');
  await expect(page.getByTestId('status-error')).toContainText('blocked', { timeout: 20_000 });
});

interface RoundHook {
  readonly session: { phase: string; round: number };
  setBody(body: { hint: string; raised: string | null }): void;
}
const roundOf = (page: Page): Promise<RoundHook['session']> =>
  page.evaluate(() => (window as unknown as { __mpBody: RoundHook }).__mpBody.session);

test('a round starts, pauses and continues without touching anything', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/play/practice?e2e=1&source=webcam');
  await expect(page.getByTestId('body-hint')).toBeVisible({ timeout: 45_000 });
  const act = (hint: 'ok' | 'no_body', raised: 'right' | null) =>
    page.evaluate((b) => (window as unknown as { __mpBody: RoundHook }).__mpBody.setBody(b), {
      hint,
      raised,
    });
  const round = page.getByTestId('round');

  await act('ok', null);
  await expect(round).toHaveAttribute('data-phase', 'ready');
  await expect(round).toContainText('Raise one hand high to start');
  await act('ok', 'right');
  await expect(page.getByTestId('round-count')).toHaveText('3', { timeout: 15_000 });
  await act('ok', null);
  await expect(page.getByTestId('round-time')).toBeVisible({ timeout: 20_000 });
  await expect(round).toBeHidden();

  await act('no_body', null);
  await expect(page.getByTestId('body-hint')).toContainText('Step into view');
  await expect.poll(async () => (await roundOf(page)).phase).toBe('paused');
  await act('ok', null);
  await expect(round).toContainText('Raise one hand high to continue');
  // Let the session observe a lowered hand for longer than holdGapMs (200 ms).
  await page.waitForTimeout(350);
  await act('ok', 'right');
  await expect(page.getByTestId('round-time')).toBeVisible({ timeout: 20_000 });
  expect((await roundOf(page)).round).toBe(1);

  await page.getByTestId('recentre').click();
  await expect.poll(async () => (await roundOf(page)).phase).toBe('ready');
});
