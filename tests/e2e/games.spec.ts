import { expect, test, type Page } from '@playwright/test';

// Tests draw on the CPU: a small picture keeps the rich scenes near real time.
test.use({ viewport: { width: 640, height: 360 } });

interface Hook {
  readonly score: number;
  readonly session: { phase: string };
  setBody(body: Record<string, unknown>): void;
  move(move: { type: 'dodge'; side: 'left' | 'right' }): void;
}

function cameraErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    // MediaPipe's WASM runtime writes its successful CPU startup notice to stderr.
    if (m.text() === 'INFO: Created TensorFlow Lite XNNPACK delegate for CPU.') return;
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

test('the starter game plays from the menu to a score', async ({ page }) => {
  test.setTimeout(120_000); // its own waits add up to more than the default 30 s
  const errors = cameraErrors(page);
  await page.goto('/');
  await page.getByTestId('game-star-catcher').click();
  await page.getByTestId('card-webcam').click();
  await expect(page).toHaveURL(/\/play\/star-catcher\?source=webcam$/);

  await page.goto('/play/star-catcher?source=webcam&e2e=1');
  await expect(page.getByTestId('body-hint')).toBeVisible({ timeout: 45_000 });
  const body = (b: Record<string, unknown>) =>
    page.evaluate((v) => (window as unknown as { __mpBody: Hook }).__mpBody.setBody(v), b);
  await body({ hint: 'ok', raised: null });
  await expect(page.getByTestId('round')).toContainText('Star Catcher');
  await body({ hint: 'ok', raised: 'left' });
  await expect(page.getByTestId('round-count')).toBeVisible({ timeout: 15_000 });
  await body({ hint: 'ok', raised: null, dodging: 'left' });
  await expect(page.getByTestId('score')).toHaveText(/^[1-9]\d* stars$/, { timeout: 45_000 });
  expect(errors).toEqual([]);
});

test('Animal Mirror leaves the prompt clear when camera diagnostics are enabled', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = cameraErrors(page);
  await page.goto('/play/animal-mirror?source=webcam&e2e=1');
  await expect(page.getByTestId('body-hint')).toBeVisible({ timeout: 45_000 });
  const details = page.getByTestId('hud-details');
  await expect(details).toBeHidden();
  await page.evaluate(() =>
    (window as unknown as { __mpBody: Hook }).__mpBody.setBody({ hint: 'ok', raised: 'left' }),
  );
  await expect(page.getByTestId('score')).toHaveText('0 Stars', { timeout: 25_000 });
  await page.evaluate(() =>
    (window as unknown as { __mpBody: Hook }).__mpBody.move({ type: 'dodge', side: 'left' }),
  );
  await expect(page.getByTestId('score')).toHaveText('1 Star');
  await page.keyboard.press('d');
  await expect(details).toBeVisible();
  // The prompt occupies the left third of the scene.
  expect((await details.boundingBox())!.x).toBeGreaterThan(page.viewportSize()!.width / 2);
  expect(errors).toEqual([]);
});

test('old and unknown addresses', async ({ page }) => {
  await page.goto('/body?source=webcam');
  await expect(page).toHaveURL(/\/play\/practice\?source=webcam$/);
  await page.goto('/play/no-such-game?source=webcam');
  await expect(page.getByTestId('not-found')).toBeVisible();
});

test('Meteor Dodge: the calls come up, dodging scores, and standing still ends the round', async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors = cameraErrors(page);
  await page.goto('/play/meteor-dodge?source=webcam&e2e=1');
  await expect(page.getByTestId('body-hint')).toBeVisible({ timeout: 45_000 });
  const body = (b: Record<string, unknown>) =>
    page.evaluate((v) => (window as unknown as { __mpBody: Hook }).__mpBody.setBody(v), b);
  await body({ hint: 'ok', raised: 'left' });
  await expect(page.getByTestId('round-count')).toBeVisible({ timeout: 15_000 });
  await body({ hint: 'ok', raised: null });
  await expect(page.getByTestId('count-shields')).toHaveText('♥♥♥♥♥');

  const call = page.getByTestId('message');
  await expect(call).toContainText('DODGE', { timeout: 30_000 });
  const left = (await call.textContent())!.includes('◀');
  await body({ hint: 'ok', raised: null, dodging: left ? 'left' : 'right' });
  await expect(page.getByTestId('score')).toHaveText('10 points', { timeout: 15_000 });
  await body({ hint: 'ok', raised: null, dodging: null });

  await expect(page.getByTestId('round')).toHaveAttribute('data-phase', 'finished', {
    timeout: 90_000,
  });
  await expect(page.getByTestId('count-shields')).toHaveText('–');
  expect(errors).toEqual([]);
});

test('Meteor Dodge plays with the keyboard alone, from the menu', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('game-meteor-dodge').click();
  await page.getByTestId('card-keyboard').click();
  await expect(page).toHaveURL(/\/play\/meteor-dodge\?source=keyboard$/);
  await expect(page.getByTestId('round')).toContainText('Press Enter to start', {
    timeout: 45_000,
  });
  await expect(page.getByTestId('key-help')).toContainText('punch');
  await page.keyboard.press('Enter');
  const call = page.getByTestId('message');
  await expect(call).toContainText('DODGE', { timeout: 60_000 });
  await page.keyboard.down((await call.textContent())!.includes('◀') ? 'ArrowLeft' : 'ArrowRight');
  await expect(page.getByTestId('score')).toHaveText('10 points', { timeout: 20_000 });
  await page.keyboard.press('p');
  await expect(page.getByTestId('round')).toContainText('Press Enter to continue', {
    timeout: 20_000,
  });
  expect(errors).toEqual([]);
});

test('sound can be switched off, stays off, and the sound files load', async ({ page }) => {
  const missing: string[] = [];
  page.on('console', (m) => {
    if (m.text().includes('[sounds]')) missing.push(m.text());
  });
  const music = page.waitForResponse((r) => r.url().includes('music') && r.url().includes('.ogg'));
  await page.goto('/play/meteor-dodge?source=keyboard');
  expect((await music).ok()).toBe(true);
  const button = page.getByTestId('sound-button');
  await expect(button).toHaveText(/Sound: on/);
  await expect(page.getByTestId('round')).toBeVisible({ timeout: 45_000 });
  await page.keyboard.press('m');
  await expect(button).toHaveText(/Sound: off/);
  await page.reload();
  await expect(button).toHaveText(/Sound: off/);
  await button.click();
  await expect(button).toHaveText(/Sound: on/);
  expect(missing).toEqual([]);
});
