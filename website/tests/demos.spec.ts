/** The live demonstrations without a camera, as somebody uses them on a phone. */
import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test('gestures: with the keyboard', async ({ page }) => {
  await page.goto('/demos/gestures/');
  await page.getByTestId('moves-keys').click();
  const mode = page.getByTestId('move-mode');
  // As many as there are games with a film of their own.
  await expect(mode).toContainText(/1 \/ \d/);
  await page.keyboard.press('ArrowRight');
  await expect(mode).toContainText(/2 \/ \d/);
  await page.keyboard.press('Escape');
  await expect(mode).toHaveCount(0);
});

test('class activity: an example, all five questions', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/demos/class/');
  await page.getByTestId('sample').click();
  await page.getByTestId('play-taps').click();
  const game = page.getByTestId('class-game');
  await expect(game).toContainText('Tap the right board');
  await expect(async () => {
    for (const x of [75, 195, 315]) {
      await page.touchscreen.tap(x, 405);
      await page.waitForTimeout(900);
    }
    await expect(game).toContainText('of 5', { timeout: 100 });
  }).toPass({ timeout: 70_000 });
});

test('room: a photo in, a picture out', async ({ page }) => {
  await page.goto('/demos/room/');
  await page.locator('input[type=file]').setInputFiles('media/scene-home.webp');
  const file = page.waitForEvent('download');
  await page.getByTestId('room-save').click();
  expect((await file).suggestedFilename()).toMatch(/\.jpg$/);
});

test('planner: the plan goes with the enquiry', async ({ page }) => {
  await page.goto('/demos/planner/');
  await page.getByTestId('guests').fill('120');
  await expect(page.getByTestId('plan')).toContainText('PM');
  await page.getByTestId('send-plan').click();
  await expect(page.locator('#enquiry-message')).toHaveValue(/120/);
});

test('results: whoever gets the link sees them', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/demos/party-page/');
  await page.getByTestId('event').fill('Annual day');
  await page.locator('main input[maxlength="16"]').first().fill('Asha');
  await page.locator('main input[type=number]').first().fill('24');
  await page.getByTestId('copy').click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain('/demos/party-page/#');
  const other = await context.newPage();
  // The link carries the site's own address; here the same page is on this computer.
  await other.goto(link.replace(/^https:\/\/[^/]+/, ''));
  await expect(other.getByTestId('party')).toContainText('Annual day');
  await expect(other.getByTestId('party')).toContainText('Asha');
});

test('camera: refused, or none there, is said plainly and leaves a way on', async ({ browser }) => {
  const answers = [
    ['NotAllowedError', 'denied'],
    ['NotFoundError', 'none'],
  ] as const;
  for (const [name, trouble] of answers) {
    const page = await browser.newPage();
    await page.addInitScript((error) => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', error));
    }, name);
    await page.goto('/demos/gestures/');
    await page.getByTestId('moves-start').click();
    const help = page.getByTestId('camera-help');
    await expect(help).toHaveAttribute('data-trouble', trouble);
    await help.getByTestId('without').click();
    await expect(page.getByTestId('move-mode')).toContainText(/1 \/ \d/);
    await page.close();
  }
});
