import { expect, type Page } from '@playwright/test';
import { test } from './helpers/small';

/** Paint Your World at an event: set up once, then every session begins, ends and clears itself. */
interface Studio {
  __paint: {
    view: { screen: string; empty: boolean; canUndo: boolean; show: { state: string } };
    tools: { mode: string };
    show: { pace: number };
    /** Strokes of this picture. */
    made(): number;
    /** Seconds the game has run. */
    clock(): number;
  };
  __mpBody: { setBody(b: object): void };
}
const studio = <T>(page: Page, read: (s: Studio['__paint']) => T): Promise<T> =>
  page.evaluate(
    (f) =>
      (new Function('s', `return (${f})(s)`) as (s: unknown) => T)(
        (window as unknown as Studio).__paint,
      ),
    read.toString(),
  );
const pace = (page: Page, n: number) =>
  page.evaluate((v) => void ((window as unknown as Studio).__paint.show.pace = v), n);

async function open(page: Page, source: 'keyboard' | 'webcam', event: object | null) {
  await page.addInitScript((e) => {
    const [settings, stored] = ['paintworld.settings.v1', 'paintworld.event.v1'];
    if (localStorage.getItem(settings)) return;
    localStorage.setItem(settings, JSON.stringify({ tutorialSeen: true, moti: 'silent' }));
    if (e) localStorage.setItem(stored, JSON.stringify(e));
  }, event);
  await page.goto(`/play/paint-your-world?source=${source}&renderer=webgl&e2e=1`);
  await expect(page.getByTestId('pw-start')).toBeVisible({ timeout: 60_000 });
}
async function stroke(page: Page): Promise<void> {
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width * 0.3, height * 0.6);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(width * (0.3 + i * 0.04), height * (0.6 - 0.1 * Math.sin(i)));
    await page.waitForTimeout(40);
  }
  await page.mouse.up();
}

/** Somebody whose hands swing, or nobody. */
const player = (page: Page, there: boolean) =>
  page.evaluate((on) => {
    const w = window as unknown as Studio & { swing?: number };
    clearInterval(w.swing);
    const at = (x: number, y: number) => ({ x: 640 + x * 165, y: 245 + y * 165, visible: on });
    const show = (): void => {
      const t = performance.now() / 700;
      const [x, y] = [0.35 * Math.sin(t), 0.25 * Math.cos(t * 1.3)];
      w.__mpBody.setBody({
        ...{ hint: on ? 'ok' : 'no_body', readyProgress: on ? 1 : 0, confidence: on ? 0.95 : 0 },
        ...{ raised: null, timestampMs: performance.now(), sideways: 0 },
        joints: {
          ...{ nose: at(0, -0.42), leftShoulder: at(-0.32, 0), rightShoulder: at(0.32, 0) },
          ...{ leftElbow: at(-0.5, 0.2), rightElbow: at(0.5, 0.2) },
          ...{ leftWrist: at(-0.6 + x, y), rightWrist: at(0.6 + x, -y) },
          ...{ leftHip: at(-0.2, 1), rightHip: at(0.2, 1), leftKnee: at(-0.2, 1.8) },
          ...{ rightKnee: at(0.2, 1.8), leftAnkle: at(-0.2, 2.6), rightAnkle: at(0.2, 2.6) },
        },
      });
    };
    show();
    w.swing = window.setInterval(show, 60);
  }, there);

test('an event is set up, a session ends by itself and the next visitor starts clean', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, 'keyboard', null);
  await page.getByTestId('pw-settings').click();
  await page.getByTestId('pw-event-setup').click();
  await page.getByTestId('pw-event-name').fill('Anu & Karthik');
  await page.getByTestId('pw-event-guests').fill('Meena, Ravi');
  await page.getByTestId('pw-event-guests').press('Tab');
  await page.getByTestId('pw-tab-eventLook').click();
  await page.getByTestId('pw-event-theme-wedding').click();
  await page.getByTestId('pw-event-file-logo').setInputFiles({
    name: 'logo.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
  });
  await expect(page.locator('.bad')).toBeVisible(); // no SVG, whatever its name says
  await page.getByTestId('pw-tab-eventTimes').click();
  await page.getByTestId('pw-event-minutes-1').click();
  await page.getByTestId('pw-event-start').click();

  // The way in, and nothing of the organiser's.
  await expect(page.getByTestId('pw-start')).toBeVisible();
  await expect(page.getByTestId('pw-settings')).toHaveCount(0);
  await expect(page.getByTestId('pw-gallery')).toHaveCount(0);
  await page.getByTestId('pw-start').click();
  await expect(page.getByTestId('pw-create')).toBeVisible();
  expect(await studio(page, (s) => s.tools.mode)).toBe('celebration');
  await expect(page.getByTestId('pw-ring')).toBeVisible();
  await stroke(page);
  await expect.poll(() => studio(page, (s) => s.view.empty)).toBe(false);

  await pace(page, 12); // a minute in seconds
  await expect(async () => {
    await page.mouse.move(400 + Math.random() * 200, 400); // somebody is there
    await expect(page.getByTestId('pw-finished')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 60_000 });
  await pace(page, 1);
  await expect(page.getByTestId('pw-finish-save')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('pw-continue')).toHaveCount(0);
  await pace(page, 12);
  await expect(page.getByTestId('pw-welcome')).toBeVisible({ timeout: 40_000 });
  await pace(page, 1);

  await page.getByTestId('pw-start').click();
  await expect(page.getByTestId('pw-create')).toBeVisible();
  expect(await studio(page, (s) => [s.view.empty, s.view.canUndo])).toEqual([true, false]);

  // It runs on after the device was switched off and on; a long press opens the organiser's menu.
  await page.reload();
  await expect(page.getByTestId('pw-start')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('pw-settings')).toHaveCount(0);
  const { width } = page.viewportSize()!;
  await page.mouse.move(width - 20, 20);
  await page.mouse.down();
  await expect(page.getByTestId('pw-operator')).toBeVisible();
  await page.mouse.up();
  await expect(page.getByTestId('pw-operator')).toBeVisible();
  await page.getByTestId('pw-event-end').click();
  await expect(page.getByTestId('pw-settings')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a lifted hand begins, a left picture waits, and then it is gone', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, 'webcam', { on: true, theme: 'birthday', name: 'Asha turns 7', stay: 15 });
  await page.waitForFunction(() => '__mpBody' in window);
  await player(page, false);
  await page.waitForTimeout(1500);
  await expect(page.getByTestId('pw-welcome')).toBeVisible();
  await player(page, true);
  await expect(page.getByTestId('pw-create')).toBeVisible({ timeout: 40_000 });
  // A line of their own, and a second of it: what the canvas painted by itself before is gone.
  await expect.poll(() => studio(page, (s) => s.made()), { timeout: 40_000 }).toBeGreaterThan(0);
  const began = await studio(page, (s) => s.clock());
  await expect
    .poll(async () => (await studio(page, (s) => s.clock())) - began, { timeout: 40_000 })
    .toBeGreaterThan(1);
  expect(await studio(page, (s) => s.view.empty)).toBe(false);

  await player(page, false);
  await expect(page.getByTestId('pw-left')).toBeVisible({ timeout: 30_000 });
  await player(page, true);
  await expect(page.getByTestId('pw-left')).toBeHidden({ timeout: 30_000 });
  await player(page, false);
  await expect(page.getByTestId('pw-left')).toBeVisible({ timeout: 30_000 });
  await pace(page, 6);
  await expect(page.getByTestId('pw-welcome')).toBeVisible({ timeout: 40_000 });
  await pace(page, 1);
  await player(page, true);
  await expect(page.getByTestId('pw-create')).toBeVisible({ timeout: 40_000 });
  expect(await studio(page, (s) => s.view.canUndo)).toBe(false);
});

test('in a hall every visitor chooses, and the organiser can ask for the next one', async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.addInitScript(() =>
    localStorage.setItem(
      'motionplay.exhibition.v1',
      JSON.stringify({ on: true, games: ['paint-your-world'], sessionMinutes: 3 }),
    ),
  );
  await open(page, 'webcam', null);
  await page.waitForFunction(() => '__mpBody' in window);
  await player(page, true);
  await expect(page.getByTestId('pw-modes')).toBeVisible({ timeout: 40_000 });
  await page.getByTestId('pw-mode-symmetry').click();
  await expect(page.getByTestId('pw-create')).toBeVisible();
  await expect(page.getByTestId('pw-ring')).toBeVisible();
  await expect.poll(() => studio(page, (s) => s.view.empty), { timeout: 40_000 }).toBe(false);
  await player(page, false);
  await expect(page.getByTestId('pw-left')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Game controls' }).click();
  await page.getByTestId('show-next-visitor').click();
  await expect(page.getByTestId('pw-welcome')).toBeVisible();
  await page.getByTestId('pw-start').click();
  await page.getByTestId('pw-mode-free').click();
  await expect(page.getByTestId('pw-create')).toBeVisible();
  expect(await studio(page, (s) => [s.view.empty, s.view.canUndo])).toEqual([true, false]);
});
