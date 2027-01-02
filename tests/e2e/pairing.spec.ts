import { expect, type Page } from '@playwright/test';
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
import { pretendEars, say } from './helpers/ears';
import { encodeTrack, type TrackBody } from '../../packages/shared/src/index';

/**
 * Runs against the production build served by `npm start` (see playwright.config.ts).
 * Over http://localhost the page is a secure context, so getUserMedia works with
 * Chromium's fake camera.
 */

test('home page renders with zero CSP violations', async ({ page }) => {
  await watchCsp(page);
  const response = await page.goto('/');
  expect(response?.headers()['content-security-policy']).toContain("default-src 'self'");
  await expect(page.getByTestId('home-title').getByRole('img', { name: 'MoveNWow' })).toBeVisible();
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
    await desktop.getByTestId('tracking-test-button').click();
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

test('the phone that is the camera takes what is said, and the screen asks before a round is lost', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { desktopCtx, phoneCtx } = await contexts(browser);
  try {
    const desktop = await newPage(desktopCtx);
    await desktop.addInitScript(() =>
      localStorage.setItem('motionplay.voiceControl.v1', '{"on":true,"lang":"en","aloud":false}'),
    );
    const cameraUrl = await pairLink(desktop);
    const phone = await newPage(phoneCtx);
    await pretendEars(phone);
    await phone.goto(cameraUrl);
    await expectPlaygroundOnPhone(desktop);
    const talk = phone.getByTestId('phone-talk-button');
    const line = phone.getByTestId('phone-talk-line');
    await talk.click();
    await say(phone, 'and now the weather');
    await expect(line).toContainText("didn't catch");
    await talk.click();
    await say(phone, 'pause');
    await expect(line).toHaveText('Pause');
    await expect(desktop.getByTestId('moti-card')).toBeVisible();
    await talk.click();
    await say(phone, 'open ring rivals');
    await expect(line).toHaveText('Open: Ring Rivals');
    await expect(desktop).toHaveURL(/ring-rivals/, { timeout: 30_000 });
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
    await page.getByTestId('tracking-test-button').click();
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

const RED_SHIRT = [255, 0, 0, 0, 0, 0, 0, 0, 200, 28, 27, 0, 0];
const BLUE_SHIRT = [0, 0, 0, 0, 0, 255, 0, 0, 26, 55, 174, 0, 0];
/** Somebody in front of the phone; a passer wears another shirt and waves. */
function person(x: number, passer = false, hand = passer): TrackBody {
  const landmarks = Array.from({ length: 33 }, () => ({ x, y: 0.5, z: 0, visibility: 0 }));
  for (const [i, dx, y] of [
    [0, 0, 0.31],
    [11, 0.08, 0.4],
    [12, -0.08, 0.4],
    [13, 0.1, 0.48],
    [14, -0.1, 0.48],
    [15, 0.1, hand ? 0.17 : 0.52],
    [16, -0.1, 0.52],
    [23, 0.055, 0.55],
    [24, -0.055, 0.55],
    [25, 0.055, 0.68],
    [26, -0.055, 0.68],
    [27, 0.055, 0.83],
    [28, -0.055, 0.83],
  ] as const)
    landmarks[i] = { x: x + dx, y, z: 0, visibility: 1 };
  return { landmarks, ap: passer ? BLUE_SHIRT : RED_SHIRT };
}

/** A phone that tracks by itself at 6 readings a second and sends whoever `show` names. */
async function skyboundWithPhone(page: Page) {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto('/play/setup?game=skybound&change=1');
  await page.getByTestId('card-phone').click();
  await page.getByTestId('local-test').click();
  const link = page.getByTestId('camera-url');
  await expect(link).toContainText('&torso=1');
  const origin = new URL(page.url()).origin;
  const token = new URLSearchParams(new URL((await link.innerText()).trim()).hash.slice(1)).get(
    'token',
  )!;
  const socket = new WebSocket(origin.replace(/^http/, 'ws') + SIGNALING_PATH, { origin });
  const send = (msg: Parameters<typeof encodeMessage>[0]) => socket.send(encodeMessage(msg));
  let seq = 0;
  let actors = [person(0.5)];
  let timer: ReturnType<typeof setInterval> | undefined;
  socket.on('open', () => send({ type: 'join_room', token }));
  socket.on('message', (data) => {
    const msg = JSON.parse(data.toString()) as ServerMessage;
    if (msg.type === 'ping') {
      send({ type: 'pong', nonce: msg.nonce });
      return;
    }
    if (msg.type !== 'track_request' || msg.task !== 'body') return;
    send({ type: 'track_status', task: 'body', state: 'running', hz: 6 });
    timer ??= setInterval(
      () =>
        send({
          type: 'track',
          task: 'body',
          seq: seq++,
          t: performance.now(),
          w: 720,
          h: 1280,
          ms: 140,
          ...encodeTrack({ task: 'body', detections: actors }),
        }),
      166,
    );
  });
  return {
    screen: page.getByTestId('playground'),
    distance: async () => parseInt(await page.locator('.tally b').innerText(), 10),
    show(...people: TrackBody[]) {
      actors = people;
    },
    /** From the title screen into a practice run. */
    async start() {
      await expect(page.getByTestId('sky-camera')).toContainText('Raise a hand', {
        timeout: 55000,
      });
      await page.getByTestId('sky-practice').click();
      await page.getByTestId('sky-start').click();
      await expect(page.getByTestId('playground')).toHaveAttribute('data-session', 'playing', {
        timeout: 12000,
      });
    },
    close() {
      clearInterval(timer);
      socket.close();
    },
  };
}

test('Skybound keeps the same run through a phone-camera crossing', async ({ page }) => {
  test.setTimeout(90_000);
  const phone = await skyboundWithPhone(page);
  const { screen, distance, show } = phone;
  try {
    await phone.start();
    show(person(0.7, true), person(0.5));
    await expect.poll(distance).toBeGreaterThan(9);
    show(person(0.5, true));
    await page.waitForTimeout(300);
    const heldAt = await distance();
    await page.waitForTimeout(240);
    expect(await distance()).toBe(heldAt);
    await expect(screen).toHaveAttribute('data-session', 'playing');
    show(person(0.5), person(0.28, true));
    await expect.poll(distance).toBeGreaterThan(heldAt + 3);
    await expect(screen).toHaveAttribute('data-session', 'playing');
    const beforePause = await distance();
    show(person(0.5, true));
    await expect(screen).toHaveAttribute('data-session', 'paused', { timeout: 5000 });
    await expect(page.getByTestId('find-player')).toBeVisible();
    // Only the original player can resume hands-free, even if the passer raised a hand.
    show(person(0.5));
    await expect(screen).toHaveAttribute('data-session', 'playing', { timeout: 9000 });
    await expect.poll(distance).toBeGreaterThan(beforePause);
  } finally {
    phone.close();
  }
});

test('"Find me again" keeps the run, "Change player" asks before it ends one', async ({ page }) => {
  test.setTimeout(90_000);
  const phone = await skyboundWithPhone(page);
  const { screen, distance, show } = phone;
  try {
    await phone.start();
    await expect.poll(distance).toBeGreaterThan(5);
    // The player comes back in another shirt: they have to say that it is them.
    const before = await distance();
    show(person(0.5, true, false));
    await expect(screen).toHaveAttribute('data-session', 'paused', { timeout: 5000 });
    await expect(page.getByTestId('body-hint')).toContainText('raise one hand');
    await page.getByTestId('find-player').click();
    await expect(page.getByTestId('body-hint')).toContainText('Is it you?');
    await expect(screen).toHaveAttribute('data-session', 'paused');
    show(person(0.5, true, true));
    await expect(screen).toHaveAttribute('data-session', 'playing', { timeout: 9000 });
    await expect.poll(distance).toBeGreaterThan(before);

    await page.getByRole('button', { name: 'Game controls' }).click();
    await page.getByTestId('change-player').click();
    await expect(page.getByTestId('change-player')).toContainText('This round ends');
    await expect(screen).toHaveAttribute('data-session', 'paused');
    await page.getByTestId('change-player').click();
    await expect(screen).toHaveAttribute('data-session', 'ready');
    await expect(page.getByTestId('sky-start')).toBeVisible();
  } finally {
    phone.close();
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

test('the game screen loses its socket: the phone stays; another phone needs a yes at the screen', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const { desktopCtx, phoneCtx } = await contexts(browser);
  const otherCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    permissions: ['camera'],
  });
  try {
    const desktop = await newPage(desktopCtx);
    await instrumentPhone(desktop); // counts this page's sockets as well
    const cameraUrl = await pairLink(desktop);
    const phone = await newPage(phoneCtx);
    await phone.goto(cameraUrl);
    await expectPlaygroundOnPhone(desktop);

    const playground = desktop.getByTestId('playground');
    await playground.evaluate((el) => {
      const seen = ((window as unknown as { __phone: string[] }).__phone = [
        el.getAttribute('data-phone') ?? '',
      ]);
      new MutationObserver(() => seen.push(el.getAttribute('data-phone') ?? '')).observe(el, {
        attributeFilter: ['data-phone'],
      });
    });
    await desktop.evaluate(() => {
      (window as unknown as { __sockets: WebSocket[] }).__sockets.at(-1)!.close();
    });
    await expect(phone.getByTestId('link-note')).toContainText('coming back');
    await expect
      .poll(async () => (await phoneCounts(desktop)).sockets, { timeout: 20_000 })
      .toBe(2);
    await expect(phone.getByTestId('link-note')).toHaveCount(0, { timeout: 20_000 });
    await expect(phone.getByTestId('camera-status')).toContainText('Connected');
    // Over the whole drop the game had its phone, and nobody had to scan.
    expect(
      await desktop.evaluate(() => (window as unknown as { __phone: string[] }).__phone),
    ).toEqual(['live']);

    const other = await newPage(otherCtx);
    await other.goto(cameraUrl);
    await expect(desktop.getByTestId('join-ask')).toBeVisible({ timeout: 20_000 });
    await expect(other.getByTestId('link-note')).toContainText('Allow');
    await desktop.getByTestId('join-refuse').click();
    await expect(other.getByTestId('camera-status')).toContainText('declined');
    await expect(desktop.getByTestId('join-ask')).toHaveCount(0);
    await expect(playground).toHaveAttribute('data-phone', 'live');

    await other.getByTestId('retry').click();
    await desktop.getByTestId('join-allow').click({ timeout: 20_000 });
    await expect(phone.getByTestId('camera-status')).toContainText('Another phone', {
      timeout: 20_000,
    });
    await expect(other.getByTestId('camera-status')).toContainText('Connected', {
      timeout: 20_000,
    });
    await expect(playground).toHaveAttribute('data-phone', 'live', { timeout: 30_000 });
    for (const p of [desktop, phone, other]) expect(await cspViolations(p)).toEqual([]);
  } finally {
    await desktopCtx.close();
    await phoneCtx.close();
    await otherCtx.close();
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
