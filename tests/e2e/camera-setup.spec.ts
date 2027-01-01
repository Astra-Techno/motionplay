import { expect, test } from '@playwright/test';
import { encodeMessage } from '../../packages/shared/src/index';

/** Camera source picker (dev server project; Chromium fake camera is present unless stubbed). */

const noWebcam = (): void => {
  navigator.mediaDevices.enumerateDevices = () => Promise.resolve([]);
};

test('with a camera: both cards show, the webcam is preselected and starts the playground', async ({
  page,
}) => {
  await page.goto('/play/setup?game=skybound');
  await expect(page.getByTestId('card-webcam')).toBeEnabled();
  await expect(page.getByTestId('card-phone')).toBeEnabled();
  await expect(page.getByTestId('card-webcam')).toHaveAttribute('data-selected', 'true');
  await expect(page.getByTestId('card-webcam')).toContainText("Use this computer's camera");
  await expect(page.getByTestId('card-phone')).toContainText('Use my phone as camera');
  await page.getByTestId('card-webcam').click();
  await expect(page).toHaveURL(/\/play\/skybound\?source=webcam$/);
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

test('Skybound creates a room through Vite alone and explains local testing', async ({ page }) => {
  await page.goto('/play/setup?game=skybound&change=1');
  await page.getByTestId('card-phone').click();
  await expect(page.getByTestId('phone-pairing')).toHaveAttribute('data-status', 'waiting');
  const originResponse = await page.request.get('/api/pairing-origin');
  expect(await originResponse.json()).toEqual({ origin: null });
  await expect(page.getByTestId('loopback-note')).toContainText('https://');
  await expect(page.getByTestId('qr')).toHaveCount(0);
  await page.getByTestId('local-test').click();
  await expect(page.getByTestId('camera-url')).toContainText('/camera#token=');
  await expect(page.getByTestId('qr')).toBeVisible();
  await page.getByTestId('pair-back').click();
  await expect(page.getByTestId('card-phone')).toBeVisible();
});

test('a configured HTTPS pairing origin shows a scannable phone code immediately', async ({
  page,
}) => {
  await page.route('**/api/pairing-origin', (route) =>
    route.fulfill({ json: { origin: 'https://192.168.1.20:9443' } }),
  );
  await page.goto('/play/setup?game=skybound&change=1');
  await page.getByTestId('card-phone').click();
  await expect(page.getByTestId('camera-url')).toContainText('https://192.168.1.20:9443/camera#');
  await expect(page.getByTestId('qr')).toBeVisible();
  await expect(page.getByTestId('local-test')).toHaveCount(0);
});

test('a silent pairing server offers a retry that opens a fresh room', async ({ page }) => {
  test.setTimeout(120_000); // setup keeps trying for a minute before it offers a retry
  let stalled = true;
  await page.routeWebSocket('**/ws', (socket) => {
    if (!stalled) socket.connectToServer();
  });
  await page.goto('/play/setup?game=skybound&change=1');
  await page.getByTestId('card-phone').click();
  await expect(page.getByTestId('pair-status')).toContainText('Still connecting', {
    timeout: 12_000,
  });
  await expect(page.getByTestId('pair-status')).toContainText('Could not reach', {
    timeout: 70_000,
  });
  await expect(page.getByTestId('pair-failed')).toContainText('game server');
  stalled = false;
  await page.getByTestId('retry-pairing').click();
  await expect(page.getByTestId('phone-pairing')).toHaveAttribute('data-status', 'waiting');
});

test('the playground without a chosen camera sends you to the picker', async ({ page }) => {
  await page.goto('/play/skybound');
  await expect(page).toHaveURL(/\/play\/setup\?game=skybound$/);
});

test('the playground with phone source but no pairing goes back to the picker', async ({
  page,
}) => {
  await page.goto('/play/skybound?source=phone');
  await expect(page).toHaveURL(/\/play\/setup\?game=skybound$/, { timeout: 30_000 });
});

test('a plain-HTTP LAN page without a secure phone address says so', async ({ page }) => {
  // Pretend this page is on a LAN address over HTTP by routing a fake host to the dev server.
  await page.route('http://192.168.1.50:5180/**', (route) => {
    const url = route.request().url().replace('192.168.1.50', 'localhost');
    return route.continue({ url });
  });
  // The dev server refuses a socket from such a page, so the room is opened here.
  await page.routeWebSocket('**/ws', (socket) =>
    socket.onMessage((text) => {
      if ((JSON.parse(String(text)) as { type: string }).type !== 'create_room') return;
      const [roomId, token, resume] = ['r'.repeat(22), 't'.repeat(21) + 'A', 's'.repeat(21) + 'A'];
      socket.send(encodeMessage({ type: 'room_created', roomId, token, resume, ttlSeconds: 600 }));
    }),
  );
  await page.goto('http://192.168.1.50:5180/play/setup');
  await page.getByTestId('card-phone').click();
  // The dev server has no HTTPS address for the phone, so no QR with this page's own address.
  await expect(page.getByTestId('pair-failed')).toContainText('secure address', {
    timeout: 25_000,
  });
  await expect(page.getByTestId('qr')).toHaveCount(0);
});
