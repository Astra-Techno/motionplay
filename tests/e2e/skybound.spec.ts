import { expect } from '@playwright/test';
import { test } from './helpers/small';

test('remote arrows select the camera and skip a disabled choice', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'enumerateDevices', { value: async () => [] });
  });
  await page.goto('/play/setup?game=skybound&change=1');
  await expect(page.getByTestId('card-webcam')).toBeDisabled();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('card-phone')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('card-keyboard')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('card-phone')).toBeFocused();
});

test('camera play defaults to Easy, teaches the first dodge, and a crash costs only time', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto('/play/skybound?source=webcam&renderer=webgl&e2e=1');
  await expect(page.locator('.sb')).toHaveAttribute('data-state', 'ready', { timeout: 55000 });
  for (const [width, height, aspect] of [
    [1280, 720, 16 / 9],
    [640, 360, 9 / 16],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate((aspect) => {
      const { __mpBody } = window as unknown as { __mpBody: { setBody(b: object): void } };
      __mpBody.setBody({
        hint: 'ok',
        readyProgress: 1,
        sideways: 0,
        raised: null,
        placement: {
          x: 0.5,
          home: 0.5,
          unit: 0.2,
          roomLeft: 0.31,
          roomRight: 0.31,
          roomTop: 0.16,
          roomBottom: 0.25,
          aspect,
        },
      });
    }, aspect);
    await expect(page.getByTestId('sky-camera')).toContainText('Raise a hand');
    await expect(page.getByTestId('sky-start')).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByTestId('sky-view').locator('video')).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByText('Squat to slide')).toBeInViewport({ ratio: 0.99 });
  }
  const easy = page.getByTestId('sky-easy');
  await expect(easy).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowUp');
  await expect(easy).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('sky-full')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('sky-start')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(easy).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Enter');
  // The first wall stands in a side lane: who only stands there runs past it at 66 m.
  const metres = async () =>
    Number(/(\d+) m/.exec(await page.locator('.sb').innerText())?.[1] ?? 0);
  await expect.poll(metres, { timeout: 40_000 }).toBeGreaterThan(70);
  await expect(page.locator('.sb .edge')).toBeHidden();
  const cue = page.getByTestId('sky-cue');
  await expect(cue).toHaveAttribute('data-timing', 'soon', { timeout: 12000 });
  await expect(cue).toContainText(/Step (left|right)/);
  await expect(cue).toHaveAttribute('data-timing', 'now');
  // Nobody moves: the runner falls, gets up and runs on.
  await expect(page.locator('.sb .edge')).toBeVisible({ timeout: 9000 });
  await expect(page.locator('.sb .edge')).toBeHidden({ timeout: 9000 });
  await expect(page.locator('.sb')).toHaveAttribute('data-state', 'playing');
});

test('a remote chooses who runs, and the choice is kept', async ({ page }) => {
  test.setTimeout(150000);
  await page.goto('/play/skybound?source=keyboard&renderer=webgl');
  await expect(page.locator('.sb')).toHaveAttribute('data-state', 'ready', { timeout: 55000 });
  const man = page.getByTestId('sky-runner-man');
  const woman = page.getByTestId('sky-runner-woman');
  await expect(man).toHaveAttribute('aria-pressed', 'true');
  // From the start button: up to the modes, up to the runners, and up to the game's own menu.
  await page.keyboard.press('ArrowUp');
  await expect(page.getByTestId('sky-full')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(man).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(woman).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(woman).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('sky-start')).toBeFocused();
  await page.reload();
  await expect(page.locator('.sb')).toHaveAttribute('data-state', 'ready', { timeout: 55000 });
  await expect(woman).toHaveAttribute('aria-pressed', 'true');
});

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

test('party mode: a named 60-second round, the results board, and the demo when nobody plays', async ({
  page,
}) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/play/skybound?source=keyboard&renderer=webgl');
  await expect(page.locator('.sb')).toHaveAttribute('data-state', 'ready', { timeout: 50000 });
  await page.getByTestId('sky-party').click();
  await expect(page.getByTestId('party-title')).toBeVisible();
  await expect(page.getByTestId('party-player')).toHaveText('Player 1');
  // Who runs: one button on the party's start screen, kept for next time.
  await expect(page.getByTestId('party-runner')).toHaveText('Runner: Man');
  await page.getByTestId('party-runner').click();
  await expect(page.getByTestId('party-runner')).toHaveText('Runner: Woman');
  expect(await page.evaluate(() => localStorage.getItem('skybound.runner'))).toBe('woman');
  await page.getByTestId('party-type').click();
  await page.getByTestId('party-name-input').fill('Anu');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('party-player')).toHaveText('Anu');
  await expect(page.getByTestId('party-start')).toBeFocused();
  await page.keyboard.press('Enter');
  const timer = page.getByTestId('party-timer');
  await expect(timer).toContainText(/^0:5\d|^1:00/);
  await expect(timer).toContainText('Anu');
  // Nobody steers: the runner crashes, gets up and runs on until the time is up. The 60 seconds are
  // the game's own; they take longer on a computer that draws a few pictures a second.
  await expect(page.getByTestId('party-results')).toBeVisible({ timeout: 130000 });
  await expect(page.getByTestId('party-headline')).toHaveText('Top 10 · number 1');
  await expect(page.getByTestId('party-board')).toContainText('Anu');
  await expect(page.getByTestId('party-qr')).toHaveCount(0); // no feedback link set
  await expect(page.getByTestId('party-again')).toBeFocused();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('skybound.party.v1')!).rounds),
  ).toBe(1);
  // Settings: a feedback link turns on the QR code.
  await page.getByTestId('party-next').click();
  await expect(page.getByTestId('party-player')).toHaveText('Player 2');
  await page.getByTestId('party-settings').click();
  await page.getByTestId('party-link').fill('forms.gle/abc123');
  await page.getByTestId('party-link-save').click();
  await expect(page.getByTestId('party-settings-panel')).toContainText('https://forms.gle/abc123');
  await page.getByTestId('party-close').click();
  // Nobody touches anything for 20 seconds, again of the game's own time: the demo plays.
  await expect(page.getByTestId('party-attract')).toBeVisible({ timeout: 70000 });
  await page.keyboard.press('Shift');
  await expect(page.getByTestId('party-title')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('party-title')).toBeVisible({ timeout: 50000 });
  await expect(page.getByTestId('party-board')).toContainText('Anu');
  expect(errors).toEqual([]);
});
