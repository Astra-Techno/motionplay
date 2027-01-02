import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { PLAY_URL, pairLink } from './helpers/pairing';
import { SMALL, smoothPicture } from './helpers/small';

/**
 * Camera permission / failure / reconnect UI. Runs in the production project (real server,
 * Chromium fake camera). Failures are injected with init scripts, so every case is deterministic.
 */

/** The first getUserMedia call fails with `errorName`; later calls use the real (fake-device) camera. */
async function stubFirstGetUserMedia(page: Page, errorName: string): Promise<void> {
  await page.addInitScript((name) => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    let calls = 0;
    navigator.mediaDevices.getUserMedia = (c) =>
      calls++ === 0 ? Promise.reject(new DOMException('stubbed', name)) : real(c);
  }, errorName);
}

async function tabTo(page: Page, name: string): Promise<void> {
  const target = page.getByRole('button', { name, exact: true });
  for (let i = 0; i < 8; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

async function openPair(context: BrowserContext): Promise<{ desktop: Page; url: string }> {
  const desktop = await context.newPage();
  return { desktop, url: await pairLink(desktop) };
}

for (const [errorName, message, label, button] of [
  ['NotAllowedError', 'Camera permission was denied.', 'permission denied', 'Start camera'],
  ['NotFoundError', 'No camera was found on this device.', 'no camera', 'Try again'],
] as const) {
  test(`phone shows ${label} message; the ${button} button is the keyboard-reachable fallback`, async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const desktopCtx = await browser.newContext();
    const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    try {
      const { desktop, url } = await openPair(desktopCtx);
      const phone = await phoneCtx.newPage();
      await stubFirstGetUserMedia(phone, errorName);
      // Opening the link is enough: pairing starts by itself and nobody approves on the desktop.
      await phone.goto(url);

      await expect(phone.getByTestId('camera-status')).toHaveText(message);
      await expect(phone.getByTestId('camera-page')).toHaveAttribute('data-state', 'error');
      await expect(phone.getByTestId('camera-detail')).not.toBeEmpty();
      // A camera problem is not retried automatically.
      await phone.waitForTimeout(2500);
      await expect(phone.getByTestId('camera-page')).toHaveAttribute('data-state', 'error');
      const retry = phone.getByRole('button', { name: button, exact: true });
      await expect(retry).toBeVisible();
      await tabTo(phone, button);

      // The tap (a user gesture) joins again with the same link, and this time the camera starts.
      await phone.keyboard.press('Enter');
      await expect(phone.getByTestId('camera-status')).toContainText('Connected', {
        timeout: 20_000,
      });
      await expect(desktop).toHaveURL(PLAY_URL, { timeout: 30_000 });
    } finally {
      await desktopCtx.close();
      await phoneCtx.close();
    }
  });
}

test('camera page without a link fragment says the link is invalid', async ({ page }) => {
  await page.goto('/camera');
  await expect(page.getByTestId('camera-status')).toHaveText('Invalid link');
  await expect(page.getByTestId('camera-detail')).toContainText('QR code');
  await expect(page.getByTestId('start-camera')).toHaveCount(0);
});

test('camera page with a malformed token says the link is invalid and clears the fragment', async ({
  page,
}) => {
  await page.goto('/camera#token=not-a-real-token');
  await expect(page.getByTestId('camera-status')).toHaveText('Invalid link');
  expect(new URL(page.url()).hash).toBe('');
});

test('a well-formed but unknown token is rejected by the server as an invalid link', async ({
  page,
}) => {
  await page.goto('/camera#token=AAAAAAAAAAAAAAAAAAAAAA');
  await expect(page.getByTestId('camera-status')).toContainText('not valid');
  await expect(page.getByTestId('camera-page')).toHaveAttribute('data-state', 'error');
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
  await expect(page.getByTestId('start-camera')).toHaveCount(0);
  // Final: an invalid link is never retried.
  await page.waitForTimeout(2500);
  await expect(page.getByTestId('camera-page')).toHaveAttribute('data-state', 'error');
});

test('a webcam that is pulled out in the game comes back without a reload', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize(SMALL);
  await smoothPicture(page.context());
  await page.addInitScript(() => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    const w = window as unknown as { __tracks: MediaStreamTrack[]; __plugged: boolean };
    w.__tracks = [];
    w.__plugged = true;
    navigator.mediaDevices.getUserMedia = async (c) => {
      if (!w.__plugged) throw new DOMException('stubbed', 'NotFoundError');
      const stream = await real(c);
      w.__tracks.push(...stream.getVideoTracks());
      return stream;
    };
  });
  await page.goto('/play/skybound?source=webcam');
  await expect(page.getByTestId('sky-start')).toBeVisible({ timeout: 60_000 });
  const trouble = page.getByTestId('camera-trouble');
  await expect(trouble).toHaveCount(0);
  await page.evaluate(() => {
    const w = window as unknown as { __tracks: MediaStreamTrack[]; __plugged: boolean };
    w.__plugged = false;
    const track = w.__tracks.at(-1)!;
    track.stop();
    track.dispatchEvent(new Event('ended')); // what the browser does for a pulled plug
  });
  await expect(trouble).toHaveAttribute('data-trouble', 'camera_stopped', {
    timeout: 20_000,
  });
  await expect(trouble).toContainText('The camera has stopped');
  await expect(page.getByTestId('retry-camera')).toBeVisible();
  await expect(page.getByTestId('status-error')).toHaveCount(0);

  await page.evaluate(() => {
    (window as unknown as { __plugged: boolean }).__plugged = true;
    navigator.mediaDevices.dispatchEvent(new Event('devicechange'));
  });
  await expect(trouble).toHaveCount(0, { timeout: 30_000 });
  expect(
    await page.evaluate(() =>
      (window as unknown as { __tracks: MediaStreamTrack[] }).__tracks.map((t) => t.readyState),
    ),
  ).toEqual(['ended', 'live']);
  // The new picture is the one the page keeps.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (document.querySelector('.camera-sink video') as HTMLVideoElement | null)?.readyState ??
          0,
      ),
    )
    .toBeGreaterThanOrEqual(2);
});

test('desktop recovers from a lost signaling socket by itself and shows a QR code', async ({
  page,
}) => {
  // The first signaling socket dies immediately; later sockets are real.
  await page.addInitScript(() => {
    const Real = window.WebSocket;
    let count = 0;
    const Patched = function (this: unknown, url: string | URL, protocols?: string | string[]) {
      (window as unknown as { __wsCount: number }).__wsCount = count + 1;
      if (count++ === 0) {
        const fake = {
          readyState: 3,
          onopen: null,
          onmessage: null,
          onerror: null,
          onclose: null as ((ev: { code: number }) => void) | null,
          send() {},
          close() {},
        };
        setTimeout(() => fake.onclose?.({ code: 1006 }), 50);
        return fake;
      }
      return new Real(url, protocols);
    } as unknown as typeof WebSocket;
    Object.assign(Patched, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
    window.WebSocket = Patched;
  });
  await page.goto('/play/setup');
  await page.getByTestId('card-phone').click();
  await expect(page.getByTestId('phone-pairing')).toHaveAttribute('data-status', 'starting');
  // No click: the page reconnects after a short backoff.
  await expect(page.getByTestId('phone-pairing')).toHaveAttribute('data-status', 'waiting', {
    timeout: 10_000,
  });
  await page.getByTestId('local-test').click();
  await expect(page.getByTestId('pair-status')).toHaveText('Waiting for your phone');
  await expect(page.getByTestId('camera-url')).toContainText('/camera#token=');
  await expect(page.getByTestId('qr')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __wsCount: number }).__wsCount)).toBe(2);
});

test('desktop ICE failure renegotiates when phone tracking is unavailable', async ({ browser }) => {
  test.setTimeout(90_000);
  const desktopCtx = await browser.newContext();
  const phoneCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    permissions: ['camera'],
  });
  try {
    const desktop = await desktopCtx.newPage();
    // The first peer connection reports 'failed' shortly after its offer is created.
    await desktop.addInitScript(() => {
      const Real = window.RTCPeerConnection;
      let count = 0;
      class Failing extends Real {
        private forceFailed = false;
        constructor(config?: RTCConfiguration) {
          super(config);
          (window as unknown as { __pcCount: number }).__pcCount = count + 1;
          if (count++ === 0) {
            const orig = this.setLocalDescription.bind(this);
            this.setLocalDescription = (async (d?: RTCLocalSessionDescriptionInit) => {
              await orig(d);
              setTimeout(() => {
                this.forceFailed = true;
                this.onconnectionstatechange?.(new Event('connectionstatechange'));
              }, 300);
            }) as typeof this.setLocalDescription;
          }
        }
        override get connectionState(): RTCPeerConnectionState {
          return this.forceFailed ? 'failed' : super.connectionState;
        }
      }
      window.RTCPeerConnection = Failing;
    });
    const url = await pairLink(desktop);
    const phone = await phoneCtx.newPage();
    // A phone running inference can continue without video. Exercise the video-only path.
    await phoneCtx.route('**/models/*.task', (route) => route.abort());
    await phone.goto(url);

    // The first peer fails; a fresh offer goes out without anyone touching the desktop.
    await expect(desktop).toHaveURL(PLAY_URL, { timeout: 40_000 });
    await expect
      .poll(() => desktop.evaluate(() => (window as unknown as { __pcCount: number }).__pcCount), {
        timeout: 15_000,
      })
      .toBeGreaterThanOrEqual(2);
    await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone', 'live', {
      timeout: 30_000,
    });
    await expect(phone.getByTestId('camera-status')).toContainText('Connected');
  } finally {
    await desktopCtx.close();
    await phoneCtx.close();
  }
});
