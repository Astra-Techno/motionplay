import { expect } from '@playwright/test';
import { test } from './helpers/small';
import WebSocket from 'ws';
import { encodeMessage, SIGNALING_PATH, type ServerMessage } from '../../packages/shared/src/index';
import {
  PLAY_URL,
  contexts,
  cspViolations,
  endCameraLikeAScreenLock,
  expectPlaygroundOnPhone,
  instrumentPhone,
  newPage,
  openGameMenu,
  pairLink,
  phoneCounts,
  watchCsp,
} from './helpers/pairing';

/**
 * Runs against the production build served by `npm start` (see playwright.config.ts).
 * Over http://localhost the page is a secure context, so getUserMedia works with
 * Chromium's fake camera.
 */

test('home page renders with zero CSP violations', async ({ page }) => {
  await watchCsp(page);
  const response = await page.goto('/');
  expect(response?.headers()['content-security-policy']).toContain("default-src 'self'");
  await expect(page.getByTestId('home-title')).toHaveText('MotionPlay');
  expect(await cspViolations(page)).toEqual([]);
});

test('the server is healthy and the e2e hook is not in the production build', async ({ page }) => {
  const res = await page.request.get('/healthz');
  expect(await res.json()).toEqual({ ok: true });
  await page.goto('/play/setup?e2e=1');
  expect(await page.evaluate(() => '__mp' in window)).toBe(false);
});

test('scan and play: the phone pairs by itself and the playground runs on phone frames', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { desktopCtx, phoneCtx } = await contexts(browser);
  try {
    const desktop = await newPage(desktopCtx);
    await desktop.goto('/');
    await desktop.getByTestId('game-skybound').click();
    await expect(desktop).toHaveURL(/\/play\/setup\?game=skybound$/);
    await desktop.getByTestId('card-phone').click();
    await desktop.getByTestId('local-test').click();
    const urlLocator = desktop.getByTestId('camera-url');
    await expect(urlLocator).toContainText('/camera#token=');
    const cameraUrl = (await urlLocator.textContent())!.trim();
    await expect(desktop.getByTestId('qr')).toBeVisible();
    await expect(desktop.getByTestId('qr')).toHaveAttribute('src', /^data:image\/png/);
    await expect(desktop.getByTestId('pair-status')).toHaveText('Waiting for your phone');

    const phone = await newPage(phoneCtx);
    await phone.goto(cameraUrl);
    await expect(phone).toHaveURL(/\/camera$/); // token removed from the address bar
    await expect(phone.getByTestId('camera-status')).toContainText('Connected', {
      timeout: 20_000,
    });
    await expect(phone.getByTestId('camera-status')).toContainText('look at your TV');
    await expect(phone.getByTestId('start-camera')).toHaveCount(0);

    await expectPlaygroundOnPhone(desktop);
    await expect(desktop.getByTestId('playground')).toHaveAttribute('data-source', 'phone');
    // The choice is remembered for next time.
    expect(await desktop.evaluate(() => localStorage.getItem('motionplay.cameraSource.v1'))).toBe(
      '{"source":"phone"}',
    );
    // Back to the menu and in again: the phone is still connected, so nothing is scanned again.
    await openGameMenu(desktop);
    await desktop.getByTestId('back-button').click();
    await desktop.getByTestId('game-skybound').click();
    await expect(desktop).toHaveURL(/\/play\/skybound\?source=phone$/);
    await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone-video', 'live', {
      timeout: 60_000,
    });
    await openGameMenu(desktop);
    await desktop.getByTestId('tracking-details').click();
    await expect(desktop.getByTestId('diag-processed-hz')).toHaveText(/^[1-9]\d*$/, {
      timeout: 60_000,
    });
    // "Change camera" ends the pairing and asks again.
    await desktop.getByTestId('change-camera').click();
    await expect(desktop.getByTestId('card-phone')).toBeVisible();
    for (const p of [desktop, phone]) expect(await cspViolations(p)).toEqual([]);
  } finally {
    await desktopCtx.close();
    await phoneCtx.close();
  }
});

test('Skybound skips a stalled relay queue and reports the next live phone result', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto('/play/setup?game=skybound&change=1');
  await page.getByTestId('card-phone').click();
  await page.getByTestId('local-test').click();
  const link = page.getByTestId('camera-url');
  await expect(link).toContainText('/camera#token=');
  const token = new URLSearchParams(new URL((await link.innerText()).trim()).hash.slice(1)).get(
    'token',
  )!;
  // A numbers-only phone peer lets the test control capture times independently
  // of the real server's arrival times. No model, camera or test hook is required.
  const origin = new URL(page.url()).origin;
  const socket = new WebSocket(origin.replace(/^http/, 'ws') + SIGNALING_PATH, { origin });
  const send = (msg: Parameters<typeof encodeMessage>[0]) => socket.send(encodeMessage(msg));
  socket.on('open', () => send({ type: 'join_room', token }));
  socket.on('message', (data) => {
    const msg = JSON.parse(data.toString()) as ServerMessage;
    if (msg.type === 'track_request' && msg.task === 'body') {
      send({ type: 'track_status', task: 'body', state: 'running', hz: 20 });
    }
  });
  const frame = (seq: number, t: number, portrait = false) =>
    send({
      type: 'track',
      task: 'body',
      seq,
      t,
      w: portrait ? 480 : 640,
      h: portrait ? 640 : 480,
      ms: 22,
      n: 0,
      wl: false,
      d: '',
    });
  try {
    const loaded = page.getByTestId('sky-start');
    await expect(loaded).toBeVisible({ timeout: 55000 });
    await page.getByRole('button', { name: 'Game controls' }).click();
    await page.getByTestId('tracking-details').click();
    const route = page.getByTestId('diag-phone-route');
    const delay = page.getByTestId('diag-phone-delay');
    const start = performance.now();
    frame(0, 1000);
    await expect(route).toContainText('Server relay');
    await expect(route).toContainText('landscape');
    await expect(delay).toContainText('0 stale poses skipped');
    // Ensure the first delayed result crosses 120 ms, then inject a second
    // burst after the 250 ms route adaptation window.
    await page.waitForTimeout(180);
    frame(1, 1033);
    await expect(delay).toContainText('1 stale pose skipped');
    await page.waitForTimeout(300);
    frame(2, 1066);
    frame(3, 1099);
    await expect(delay).toContainText('3 stale poses skipped');
    await expect(route).toContainText('Waiting for poses');
    frame(4, 1000 + performance.now() - start, true);
    await expect(route).toContainText('Server relay');
    await expect(route).toContainText('480×640 portrait');
    await expect(delay).toContainText('3 stale poses skipped');
  } finally {
    socket.close();
  }
});

test('phone drops mid-play: the QR is shown again and the same link takes the phone back', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { desktopCtx, phoneCtx } = await contexts(browser);
  try {
    const desktop = await newPage(desktopCtx);
    const cameraUrl = await pairLink(desktop);
    const phone = await newPage(phoneCtx);
    await phone.goto(cameraUrl);
    await expectPlaygroundOnPhone(desktop);

    await phone.getByTestId('stop').click();
    await expect(phone.getByTestId('camera-status')).toHaveText('Stopped');
    await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone', 'down');
    await expect(desktop.getByTestId('phone-down')).toContainText('Phone disconnected');
    await expect(desktop.getByTestId('reconnect-qr')).toBeVisible();
    await expect(desktop.getByTestId('reconnect-qr')).toHaveAttribute('src', /^data:image\/png/);
    // The scene keeps running (no crash, no error banner).
    await expect(desktop.getByTestId('stage-canvas')).toBeVisible();
    await expect(desktop.getByTestId('status-error')).toHaveCount(0);

    await phone.close();
    const phone2 = await newPage(phoneCtx);
    await phone2.goto(cameraUrl);
    await expect(phone2.getByTestId('camera-status')).toContainText('Connected', {
      timeout: 20_000,
    });
    await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone', 'live', {
      timeout: 30_000,
    });
    await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone-video', 'live', {
      timeout: 20_000,
    });
    await expect(desktop.getByTestId('reconnect-qr')).toHaveCount(0);
    await expect(desktop).toHaveURL(PLAY_URL);
    for (const p of [desktop, phone2]) expect(await cspViolations(p)).toEqual([]);
  } finally {
    await desktopCtx.close();
    await phoneCtx.close();
  }
});

test('a dropped phone socket reconnects by itself and the playground gets the camera back', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { desktopCtx, phoneCtx } = await contexts(browser);
  try {
    const desktop = await newPage(desktopCtx);
    const cameraUrl = await pairLink(desktop);
    const phone = await newPage(phoneCtx);
    await instrumentPhone(phone);
    await phone.goto(cameraUrl);
    await expect(phone.getByTestId('camera-status')).toContainText('Connected', {
      timeout: 20_000,
    });
    await expectPlaygroundOnPhone(desktop);

    await phone.evaluate(() => {
      (window as unknown as { __sockets: WebSocket[] }).__sockets.at(-1)!.close();
    });
    await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone', 'down');
    await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone', 'live', {
      timeout: 30_000,
    });
    await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone-video', 'live', {
      timeout: 20_000,
    });
    await expect(phone.getByTestId('camera-status')).toContainText('Connected', {
      timeout: 20_000,
    });
    expect(await phoneCounts(phone)).toEqual({ sockets: 2, gum: 1 }); // new socket, same camera
    await expect(desktop).toHaveURL(PLAY_URL);
  } finally {
    await desktopCtx.close();
    await phoneCtx.close();
  }
});

test('screen lock: the phone restarts an ended camera by itself, or with one tap', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { desktopCtx, phoneCtx } = await contexts(browser);
  try {
    const desktop = await newPage(desktopCtx);
    const cameraUrl = await pairLink(desktop);
    const phone = await newPage(phoneCtx);
    await instrumentPhone(phone);
    await phone.goto(cameraUrl);
    await expect(phone.getByTestId('camera-status')).toContainText('Connected', {
      timeout: 20_000,
    });
    await expectPlaygroundOnPhone(desktop);

    await endCameraLikeAScreenLock(phone);
    await expect.poll(async () => (await phoneCounts(phone)).gum, { timeout: 10_000 }).toBe(2);
    await expect(phone.getByTestId('camera-status')).toContainText('Connected', {
      timeout: 20_000,
    });
    await expect(phone.getByTestId('resume-camera')).toHaveCount(0);
    expect((await phoneCounts(phone)).sockets).toBe(1);
    await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone-video', 'live', {
      timeout: 20_000,
    });

    await phone.evaluate(() => {
      (window as unknown as { __gumFail: number }).__gumFail = 1;
    });
    await endCameraLikeAScreenLock(phone);
    const tap = phone.getByTestId('resume-camera');
    await expect(tap).toBeVisible({ timeout: 10_000 });
    await expect(phone.getByTestId('camera-status')).toHaveText('Camera paused');
    await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone-video', 'stalled', {
      timeout: 20_000,
    });
    await tap.click();
    await expect(phone.getByTestId('camera-status')).toContainText('Connected', {
      timeout: 20_000,
    });
    await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone-video', 'live', {
      timeout: 20_000,
    });
    await expect(desktop).toHaveURL(PLAY_URL);
  } finally {
    await desktopCtx.close();
    await phoneCtx.close();
  }
});

test('an invalid pairing link shows a friendly error', async ({ page }) => {
  await page.goto('/camera#token=AAAAAAAAAAAAAAAAAAAAAA');
  await expect(page.getByTestId('camera-status')).toContainText('not valid');
});

test('camera page without a token explains the link is invalid', async ({ page }) => {
  await page.goto('/camera');
  await expect(page.getByTestId('camera-status')).toHaveText('Invalid link');
});
