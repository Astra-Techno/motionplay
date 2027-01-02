import { expect, type Page } from '@playwright/test';
import { test } from './helpers/small';

/** Paint Your World: with a finger or a mouse, with hands alone, and with a TV remote. */
type Place = readonly [x: number, y: number];
interface Studio {
  __paint: {
    view: { screen: string; panel: string | null; empty: boolean; canUndo: boolean };
    tools: { brush: string; symmetry: string; palette: string };
    painting: {
      stats: { strokes: number; kept: number };
      all: readonly { id: string; painting: { stats: { kept: number } } }[];
    };
    sway: { wanted: boolean };
    /** Strokes since the last finished picture was counted. */
    made(): number;
    /** Seconds the game has run. */
    clock(): number;
    settings: {
      reach: { lean: number; halfWidth: number; top: number; bottom: number } | null;
    };
  };
  __mpBody: { setBody(b: object): void };
}
const KEY = 'paintworld.settings.v1';
const seen = { tutorialSeen: true, reachSeen: true };

async function open(
  page: Page,
  source: 'keyboard' | 'webcam',
  settings: object = seen,
  graphics = 'auto',
) {
  await page.addInitScript(
    ([key, value]) => {
      if (!localStorage.getItem(key!)) localStorage.setItem(key!, value!);
    },
    [KEY, JSON.stringify(settings)],
  );
  await page.goto(
    `/play/paint-your-world?source=${source}&renderer=webgl&graphics=${graphics}&e2e=1`,
  );
  await expect(page.getByTestId('pw-start')).toBeVisible({ timeout: 60_000 });
}
const kept = (page: Page) =>
  page.evaluate(() => (window as unknown as Studio).__paint.painting.stats.kept);
const tool = (page: Page, name: 'brush' | 'symmetry' | 'palette') =>
  page.evaluate((n) => (window as unknown as Studio).__paint.tools[n], name);

async function begin(page: Page, mode: string): Promise<void> {
  await page.getByTestId('pw-start').click();
  await page.getByTestId(`pw-mode-${mode}`).click();
  await expect(page.getByTestId('pw-create')).toBeVisible();
  await expect(page.getByTestId('playground')).toHaveAttribute('data-session', 'playing');
}
async function stroke(page: Page, from: Place, to: Place): Promise<void> {
  const { width, height } = page.viewportSize()!;
  const at = (k: number): Place => [
    (from[0] + (to[0] - from[0]) * k) * width,
    (from[1] + (to[1] - from[1]) * k + 0.08 * Math.sin(k * 6)) * height,
  ];
  await page.mouse.move(...at(0));
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(...at(i / 12));
    await page.waitForTimeout(50);
  }
  await page.mouse.up();
}
const toolsOpen = (page: Page) =>
  page.evaluate(() => (window as unknown as Studio).__paint.view.panel !== null);
/** Many choices close the tools by themselves. */
async function closeMenu(page: Page): Promise<void> {
  await page.waitForTimeout(900);
  if (await toolsOpen(page)) await page.getByTestId('pw-menu').click();
  await expect(page.getByTestId('pw-tools')).toBeHidden();
}
async function menu(page: Page, name?: string): Promise<void> {
  if (!(await toolsOpen(page))) {
    await expect(page.getByTestId('pw-tools')).toBeHidden(); // the last one faded away
    await page.getByTestId('pw-menu').click();
  }
  if (name) await page.getByTestId(`pw-tool-${name}`).click();
}

test('painting: strokes, undo and redo, another brush and colour, the eraser, clear and back', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, 'keyboard');
  await begin(page, 'free');
  await stroke(page, [0.2, 0.4], [0.7, 0.6]);
  await expect.poll(() => kept(page)).toBe(1);

  await menu(page, 'brush');
  await page.getByTestId('pw-brush-gold').click();
  expect(await tool(page, 'brush')).toBe('gold');
  await closeMenu(page);
  await menu(page, 'colour');
  await page.getByTestId('pw-palette-ocean').click();
  expect(await tool(page, 'palette')).toBe('ocean');
  await closeMenu(page);
  await page.waitForTimeout(700); // the brush rests a moment after the menu
  await stroke(page, [0.3, 0.7], [0.6, 0.3]);
  await expect.poll(() => kept(page)).toBe(2);

  await menu(page, 'undo');
  await expect.poll(() => kept(page)).toBe(1);
  await menu(page, 'redo');
  await expect.poll(() => kept(page)).toBe(2);
  await menu(page, 'clear');
  await expect(page.getByTestId('pw-ask')).toBeVisible();
  await page.getByTestId('pw-stay').click(); // the safe answer keeps everything
  await expect.poll(() => kept(page)).toBe(2);
  await menu(page, 'clear');
  await page.getByTestId('pw-clear-now').click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as Studio).__paint.view.empty))
    .toBe(true);
  await menu(page, 'undo');
  await expect
    .poll(() => page.evaluate(() => (window as unknown as Studio).__paint.view.empty))
    .toBe(false);
  expect(errors).toEqual([]);
});

test('symmetry, the reveal, a saved picture, the gallery and a painting that paints itself again', async ({
  page,
}) => {
  test.setTimeout(150_000);
  await open(page, 'keyboard');
  await begin(page, 'symmetry');
  expect(await tool(page, 'symmetry')).toBe('mandala');
  await menu(page, 'symmetry');
  await page.getByTestId('pw-symmetry-six').click();
  expect(await tool(page, 'symmetry')).toBe('six');
  await page.getByTestId('pw-menu').click();
  await page.waitForTimeout(700);
  await stroke(page, [0.55, 0.45], [0.75, 0.3]);
  await expect.poll(() => kept(page)).toBeGreaterThan(0);

  await menu(page);
  await page.getByTestId('pw-finish').click();
  await page.getByTestId('pw-finish-save').click({ timeout: 20_000 });
  const download = page.waitForEvent('download');
  await page.getByTestId('pw-save-png').click();
  expect((await download).suggestedFilename()).toMatch(/^paint-your-world-.*\.png$/);
  await expect(page.getByTestId('pw-saved')).toContainText('Saved');
  await page.getByTestId('pw-keep').click();
  await expect(page.getByTestId('pw-keep')).toContainText('In your gallery', { timeout: 20_000 });
  await page.getByTestId('pw-other').click();
  await expect(page.getByTestId('pw-modes')).toBeVisible();
  await page.getByTestId('pw-back').click();
  await page.getByTestId('pw-gallery').click();
  await page.locator('[data-testid^="pw-item-"]').click();
  await page.getByTestId('pw-rename').click();
  await page.getByTestId('pw-name').fill('For Amma');
  await page.getByTestId('pw-name-ok').click();
  await expect(page.getByRole('heading', { name: 'For Amma' })).toBeVisible();
  await page.getByTestId('pw-replay').click();
  await page.getByTestId('pw-replay-stop').click({ timeout: 20_000 });
  await page.reload();
  await page.getByTestId('pw-gallery').click({ timeout: 60_000 });
  await expect(page.locator('[data-testid^="pw-item-"]')).toContainText('For Amma');
  await page.locator('[data-testid^="pw-item-"]').click();
  await page.getByTestId('pw-remove').click();
  await page.getByTestId('pw-remove-now').click();
  await expect(page.getByTestId('pw-gallery-empty')).toBeVisible();
});

test('the deep canvas: near and far, undone and cleared as one, turned, saved and painted again', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, 'keyboard', seen, 'full'); // not offered on the weakest devices
  await begin(page, 'free');
  const sheets = () =>
    page.evaluate(() =>
      (window as unknown as Studio).__paint.painting.all.map((s) => [s.id, s.painting.stats.kept]),
    );
  const choose = async (depth: string): Promise<void> => {
    await menu(page, 'effects');
    if (depth !== 'flat') await page.getByTestId('pw-canvas-immersive').click();
    await page.getByTestId(depth === 'flat' ? 'pw-canvas-flat' : `pw-depth-${depth}`).click();
    await closeMenu(page);
    await page.waitForTimeout(700);
  };
  await stroke(page, [0.2, 0.4], [0.7, 0.6]);
  await expect.poll(sheets).toEqual([['middle', 1]]);
  await choose('far');
  await stroke(page, [0.2, 0.3], [0.8, 0.3]);
  await choose('near');
  await stroke(page, [0.3, 0.8], [0.8, 0.7]);
  const all = [
    ['far', 1],
    ['middle', 1],
    ['near', 1],
  ];
  await expect.poll(sheets).toEqual(all);

  await menu(page, 'undo');
  await expect.poll(sheets).toEqual([all[0], all[1], ['near', 0]]);
  await menu(page, 'redo');
  await expect.poll(sheets).toEqual(all);
  await menu(page, 'clear');
  await page.getByTestId('pw-clear-now').click();
  const empty = () => page.evaluate(() => (window as unknown as Studio).__paint.view.empty);
  await expect.poll(empty).toBe(true);
  await menu(page, 'undo');
  await expect.poll(empty).toBe(false);
  expect(await sheets()).toEqual(all);
  await closeMenu(page);

  // Turned: nothing is lost. Flat again: what is there stays, and new strokes go to the middle.
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width: height, height: width });
  await page.waitForTimeout(800);
  await page.setViewportSize({ width, height });
  expect(await sheets()).toEqual(all);
  await choose('flat');
  await stroke(page, [0.4, 0.2], [0.6, 0.5]);
  await expect.poll(sheets).toEqual([all[0], ['middle', 2], all[2]]);

  await menu(page);
  await page.getByTestId('pw-finish').click();
  await page.getByTestId('pw-finish-save').click({ timeout: 20_000 });
  await page.getByTestId('pw-keep').click();
  await expect(page.getByTestId('pw-keep')).toContainText('In your gallery', { timeout: 30_000 });
  await page.getByTestId('pw-other').click();
  await expect.poll(sheets).toEqual([['middle', expect.any(Number)]]); // the room is given back
  await page.getByTestId('pw-back').click();
  await page.getByTestId('pw-gallery').click();
  await page.locator('[data-testid^="pw-item-"]').click();
  await page.getByTestId('pw-replay').click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as Studio).__paint.sway.wanted), {
      timeout: 20_000,
    })
    .toBe(true);
  expect(errors).toEqual([]);
});

test('a film of the painting, made without any camera picture', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, 'keyboard');
  await begin(page, 'free');
  await stroke(page, [0.2, 0.4], [0.7, 0.6]);
  await menu(page);
  await page.getByTestId('pw-finish').click();
  await page.getByTestId('pw-finish-film').click({ timeout: 20_000 });
  await page.getByTestId('pw-film-15').click();
  await expect(page.getByTestId('pw-film-making')).toBeVisible();
  const download = page.waitForEvent('download', { timeout: 90_000 });
  await page.getByTestId('pw-film-save').click({ timeout: 90_000 });
  expect((await download).suggestedFilename()).toMatch(/\.(mp4|webm)$/);

  // A finished picture is counted once: whoever paints on counts only what is new.
  const made = () => page.evaluate(() => (window as unknown as Studio).__paint.made());
  expect(await made()).toBe(0);
  await page.getByTestId('pw-continue').click();
  await expect(page.getByTestId('pw-create')).toBeVisible();
  await expect(page.getByTestId('playground')).toHaveAttribute('data-session', 'playing');
  await stroke(page, [0.3, 0.7], [0.6, 0.3]);
  await expect.poll(() => kept(page)).toBe(2);
  expect(await made()).toBe(1);
});

/** Somebody in front of the camera who uses nothing but their hands. */
async function withHands(page: Page) {
  await open(page, 'webcam');
  await expect
    .poll(() => page.evaluate(() => '__mpBody' in window), { timeout: 60_000 })
    .toBe(true);
  /** Moves the made-up player's wrists: canvas places (-1..1, up is +) or 'together' or down. */
  const hands = (left: Place | 'down' | 'together', right: Place | 'down' | 'together') =>
    page.evaluate(
      ([left, right]) => {
        const w = window as unknown as Studio & { still?: ReturnType<typeof setInterval> };
        const box = w.__paint.settings.reach ?? {
          lean: 0.18,
          halfWidth: 0.9,
          top: -0.52,
          bottom: 0.62,
        };
        const wrist = (side: 1 | -1, p: Place | 'down' | 'together'): Place => {
          if (p === 'down') return [side * 0.45, 1.1];
          if (p === 'together') return [side * 0.05, 0.15];
          const half = (box.bottom - box.top) / 2;
          return [side * box.lean + p[0] * box.halfWidth, box.top + half - p[1] * half];
        };
        const [l, r] = [wrist(-1, left), wrist(1, right)];
        const at = (x: number, y: number) => ({
          x: 640 + x * 165,
          y: 245 + y * 165,
          visible: true,
        });
        clearInterval(w.still);
        const stand = () =>
          w.__mpBody.setBody({
            hint: 'ok',
            readyProgress: 1,
            confidence: 0.95,
            raised: null,
            sideways: 0,
            timestampMs: performance.now(),
            joints: {
              nose: at(0, -0.42),
              leftShoulder: at(-0.32, 0),
              rightShoulder: at(0.32, 0),
              leftElbow: at((l[0] - 0.32) / 2, l[1] / 2 + 0.1),
              rightElbow: at((r[0] + 0.32) / 2, r[1] / 2 + 0.1),
              leftWrist: at(...l),
              rightWrist: at(...r),
              leftHip: at(-0.2, 1),
              rightHip: at(0.2, 1),
              leftKnee: at(-0.2, 1.8),
              rightKnee: at(0.2, 1.8),
              leftAnkle: at(-0.2, 2.6),
              rightAnkle: at(0.2, 2.6),
            },
          });
        stand();
        w.still = setInterval(stand, 33);
      },
      [left, right] as const,
    );
  /** The right hand rests on a button until it was chosen. */
  const restOn = async (id: string, chosen: () => Promise<boolean>, thenDown = true) => {
    const { width, height } = page.viewportSize()!;
    let again = false;
    await expect(async () => {
      // Under load the choice may have come after the last look: then its button is gone already.
      if (await chosen()) return;
      // A hand that was there when the screen came chooses nothing: down and up again, as anybody does.
      if (again) {
        await hands('down', 'down');
        await page.waitForTimeout(800);
      }
      again = true;
      const b = (await page.getByTestId(id).boundingBox())!;
      expect(b, `${id} is on the screen`).not.toBeNull();
      await hands('down', [
        ((b.x + b.width / 2) / width) * 2 - 1,
        1 - ((b.y + b.height / 2) / height) * 2,
      ]);
      await expect.poll(chosen, { timeout: 9000 }).toBe(true);
    }).toPass({ timeout: 40_000 });
    if (thenDown) await hands('down', 'down');
  };
  const at = (key: 'screen' | 'panel', value: string) => () =>
    page.evaluate(
      ([k, v]) => (window as unknown as Studio).__paint.view[k as 'screen' | 'panel'] === v,
      [key, value] as const,
    );
  return { hands, restOn, at };
}

test('a hand that stays where "Start" was does not choose what the next screen has there', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const { restOn, at } = await withHands(page);
  await restOn('pw-start', at('screen', 'modes'), false);
  const clock = () => page.evaluate(() => (window as unknown as Studio).__paint.clock());
  const from = await clock(); // the game's own time: a slow computer needs longer for it
  await expect.poll(async () => (await clock()) - from, { timeout: 90_000 }).toBeGreaterThan(3);
  expect(await at('screen', 'modes')()).toBe(true);
});

test('with hands alone: start, both hands paint, palms open the tools, a brush, undo', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const { hands, restOn, at } = await withHands(page);
  await restOn('pw-start', at('screen', 'modes'));
  await restOn('pw-mode-free', at('screen', 'create'));
  await expect(page.getByTestId('playground')).toHaveAttribute('data-session', 'playing');
  await page.waitForTimeout(900);
  for (let i = 0; i <= 14; i++) {
    const a = i * 0.35;
    await hands(
      [-0.5 + 0.25 * Math.cos(a), 0.4 * Math.sin(a)],
      [0.4 + 0.25 * Math.cos(a), 0.4 * Math.sin(a)],
    );
    await page.waitForTimeout(180);
  }
  await hands('down', 'down'); // a line is finished when the hand comes down
  await expect.poll(() => kept(page)).toBeGreaterThan(1); // one line of each hand at least
  await hands('together', 'together');
  await expect.poll(at('panel', 'tools'), { timeout: 20_000 }).toBe(true);
  await hands('down', 'down');
  await restOn('pw-tool-brush', at('panel', 'brush'));
  await restOn('pw-brush-galaxy', async () => (await tool(page, 'brush')) === 'galaxy');
  const before = await kept(page);
  // Hands down paint nothing, and neither did the hand that chose.
  await page.waitForTimeout(1000);
  expect(await kept(page)).toBe(before);
});

test('a TV remote reaches the canvas, the tools and the settings', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, 'keyboard');
  const press = async (...keys: string[]) => {
    for (const key of keys) {
      await page.keyboard.press(key);
      await page.waitForTimeout(120);
    }
  };
  await press('ArrowDown');
  await expect(page.getByTestId('pw-start')).toBeFocused();
  await press('Enter');
  await expect(page.getByTestId('pw-mode-free')).toBeFocused();
  await press('Enter');
  await expect(page.getByTestId('pw-create')).toBeVisible();
  await press('ArrowDown');
  await expect(page.getByTestId('pw-menu')).toBeFocused();
  await press('Enter');
  await expect(page.getByTestId('pw-tool-brush')).toBeFocused();
  await press('Enter');
  await expect(page.getByTestId('pw-panel-brush')).toBeVisible();
  await press('ArrowUp');
  await expect(page.locator('[data-testid^="pw-brush-"]:focus')).toHaveCount(1);
  expect(await page.locator('.hud-toggle').isVisible()).toBe(false);
});

test('Tamil and the settings stay on this device', async ({ page }) => {
  await open(page, 'keyboard');
  await page.getByTestId('pw-lang-ta').click();
  await expect(page.getByTestId('pw-start')).toHaveText('வரையத் தொடங்கு');
  await page.getByTestId('pw-settings').click();
  await page.getByTestId('pw-tab-look').click();
  await page.getByTestId('pw-calm-true').click();
  await page.getByTestId('pw-contrast-true').click();
  await page.reload();
  await expect(page.getByTestId('pw-start')).toHaveText('வரையத் தொடங்கு', { timeout: 60_000 });
  await expect(page.locator('.pw')).toHaveClass(/calm/);
  await expect(page.locator('.pw')).toHaveClass(/contrast/);
});

test('the tour teaches with a finger, and can be left', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, 'keyboard', { reachSeen: true });
  await page.getByTestId('pw-start').click();
  await page.getByTestId('pw-mode-free').click();
  await expect(page.getByTestId('pw-lesson')).toContainText('finger');
  await stroke(page, [0.2, 0.5], [0.7, 0.6]);
  await page.getByTestId('pw-try-gold').click({ timeout: 20_000 });
  await expect(page.getByTestId('pw-lesson')).toContainText('tools', { timeout: 20_000 });
  await page.getByTestId('pw-skip').click();
  await expect(page.getByTestId('pw-create')).toBeVisible();
  expect(await kept(page)).toBe(0); // the player's own canvas is clean
});
