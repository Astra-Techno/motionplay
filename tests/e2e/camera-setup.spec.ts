import { expect, test } from '@playwright/test';

/** Camera source picker (dev server project; Chromium fake camera is present unless stubbed). */

const noWebcam = (): void => {
  navigator.mediaDevices.enumerateDevices = () => Promise.resolve([]);
};

test('with a camera: both cards show, the webcam is preselected and starts the playground', async ({
  page,
}) => {
  await page.goto('/play/setup');
  await expect(page.getByTestId('card-webcam')).toBeEnabled();
  await expect(page.getByTestId('card-phone')).toBeEnabled();
  await expect(page.getByTestId('card-webcam')).toHaveAttribute('data-selected', 'true');
  await expect(page.getByTestId('card-webcam')).toContainText("Use this computer's camera");
  await expect(page.getByTestId('card-phone')).toContainText('Use my phone as camera');
  await page.getByTestId('card-webcam').click();
  await expect(page).toHaveURL(/\/play\/practice\?source=webcam$/);
  await expect(page.getByTestId('stage-canvas')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('motionplay.cameraSource.v1'))).toBe(
    '{"source":"webcam"}',
  );
});

test('without a camera: the webcam card is disabled and the phone is preselected', async ({
  page,
}) => {
  await page.addInitScript(noWebcam);
  await page.goto('/play/setup');
  await expect(page.getByTestId('card-webcam')).toBeDisabled();
  await expect(page.getByTestId('no-webcam')).toHaveText('No camera found on this computer');
  await expect(page.getByTestId('card-phone')).toHaveAttribute('data-selected', 'true');
  await expect(page.getByTestId('card-webcam')).toHaveAttribute('data-selected', 'false');
});

test('the last choice (phone) is offered first next time', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('motionplay.cameraSource.v1', '{"source":"phone"}');
  });
  await page.goto('/play/setup');
  await expect(page.getByTestId('card-phone')).toHaveAttribute('data-selected', 'true');
  const order = await page
    .locator('[data-testid^="card-"]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
  expect(order).toEqual(['card-phone', 'card-webcam', 'card-keyboard']);
});

test('a malformed remembered choice is ignored', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('motionplay.cameraSource.v1', '{"source":"laser"}');
  });
  await page.goto('/play/setup');
  await expect(page.getByTestId('card-webcam')).toHaveAttribute('data-selected', 'true');
});

test('phone card shows the pairing panel with a clear status and a way back', async ({ page }) => {
  await page.goto('/play/setup');
  await page.getByTestId('card-phone').click();
  await expect(page.getByTestId('phone-pairing')).toBeVisible();
  // Without a signaling server on the dev project the page shows a friendly status, never a crash.
  await expect(page.getByTestId('pair-status')).not.toBeEmpty();
  await page.getByTestId('pair-back').click();
  await expect(page.getByTestId('card-phone')).toBeVisible();
});

test('the playground without a chosen camera sends you to the picker', async ({ page }) => {
  await page.goto('/play/practice');
  await expect(page).toHaveURL(/\/play\/setup\?game=practice$/);
});

test('the playground with phone source but no pairing goes back to the picker', async ({
  page,
}) => {
  await page.goto('/play/practice?source=phone');
  await expect(page).toHaveURL(/\/play\/setup\?game=practice$/, { timeout: 30_000 });
});

test('a plain-HTTP LAN page explains that the phone camera needs HTTPS', async ({ page }) => {
  // Pretend this page is on a LAN address over HTTP by routing a fake host to the dev server.
  await page.route('http://192.168.1.50:5180/**', (route) => {
    const url = route.request().url().replace('192.168.1.50', 'localhost');
    return route.continue({ url });
  });
  await page.goto('http://192.168.1.50:5180/play/setup');
  await page.getByTestId('card-phone').click();
  await expect(page.getByTestId('needs-https')).toContainText('HTTPS');
});
