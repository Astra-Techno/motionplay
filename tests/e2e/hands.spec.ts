import { expect, type Page } from '@playwright/test';
import { test } from './helpers/small';

/**
 * Choosing with a hand in the air (docs/commercial-edition/GESTURE_NAVIGATION.md), with a made-up
 * body in front of the real pages. It shows that the pages and the cursor work together; whether a
 * real camera sees a real hand well enough has to be tried on a TV.
 */
type Way =
  | { kind: 'hanging' | 'nobody' | 'crossed' | 'raised' }
  | { kind: 'pointing'; x: number; y: number };

const session = (page: Page) => page.getByTestId('playground');
const cursor = (page: Page) => page.getByTestId('hands-cursor');

/** A new reading of the same player twenty times a second, as a camera gives it. */
async function player(page: Page): Promise<void> {
  await page.evaluate(() => {
    const box = { left: -0.3, right: 0.9, top: -0.34, bottom: 0.32 };
    const at = ([x, y]: number[]) => ({ x: 640 + x! * 165, y: 300 + y! * 165, visible: true });
    const w = window as unknown as {
      way: { kind: string; x?: number; y?: number };
      __mpBody?: { setBody(b: object): void };
      __mpHands?: { setBody(b: object): void };
    };
    w.way = { kind: 'hanging' };
    setInterval(() => {
      const { kind, x = 0, y = 0 } = w.way;
      let [left, right] = [
        [-0.42, 0.98],
        [0.42, 0.98],
      ];
      let [leftElbow, rightElbow] = [
        [-0.4, 0.5],
        [0.4, 0.5],
      ];
      if (kind === 'pointing')
        right = [box.left + x * (box.right - box.left), box.top + y * (box.bottom - box.top)];
      if (kind === 'raised') right = [0.4, -0.8];
      if (kind === 'crossed') {
        [left, right] = [
          [0.16, -0.02],
          [-0.16, 0],
        ];
        [leftElbow, rightElbow] = [
          [-0.3, 0.42],
          [0.3, 0.42],
        ];
      }
      const seen = kind !== 'nobody';
      const body = {
        timestampMs: performance.now(),
        hint: seen ? 'ok' : 'no_body',
        readyProgress: seen ? 1 : 0,
        sideways: 0,
        confidence: 1,
        raised: kind === 'raised' ? 'right' : null,
        placement: null,
        joints: seen
          ? {
              nose: at([0, -0.42]),
              leftShoulder: at([-0.36, 0]),
              rightShoulder: at([0.36, 0]),
              leftElbow: at(leftElbow!),
              rightElbow: at(rightElbow!),
              leftWrist: at(left!),
              rightWrist: at(right!),
              leftHip: at([-0.22, 1]),
              rightHip: at([0.22, 1]),
              leftKnee: at([-0.2, 1.8]),
              rightKnee: at([0.2, 1.8]),
              leftAnkle: at([-0.2, 2.5]),
              rightAnkle: at([0.2, 2.5]),
            }
          : null,
      };
      w.__mpBody?.setBody(body);
      w.__mpHands?.setBody(body);
    }, 50);
  });
}
const way = (page: Page, to: Way): Promise<void> =>
  page.evaluate((to) => void ((window as unknown as { way: Way }).way = to), to);

/**
 * The hand goes to the middle of this button and stays there. It follows its cursor, as anybody does:
 * once the game has measured the player's arm, the same place in the air is another one on the screen.
 */
async function pointAt(page: Page, selector: string): Promise<void> {
  const box = (await page.locator(selector).first().boundingBox())!;
  const { width, height } = page.viewportSize()!;
  const goal = { x: (box.x + box.width / 2) / width, y: (box.y + box.height / 2) / height };
  const hand = { ...goal };
  await way(page, { kind: 'pointing', ...hand });
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(500);
    const at = await cursor(page).evaluate((el) => {
      const { m41, m42 } = new DOMMatrix(getComputedStyle(el).transform);
      return el.style.opacity === '0'
        ? null
        : { x: m41 / window.innerWidth, y: m42 / window.innerHeight };
    });
    if (!at) continue;
    const [dx, dy] = [goal.x - at.x, goal.y - at.y];
    if (Math.hypot(dx, dy) < 0.02) return;
    hand.x += dx;
    hand.y += dy;
    await way(page, { kind: 'pointing', ...hand });
  }
}
/** Down and up again, and then to the button: what a screen that has just come asks for. */
async function choose(page: Page, selector: string): Promise<void> {
  await way(page, { kind: 'hanging' });
  await page.waitForTimeout(1200);
  await pointAt(page, selector);
}

/**
 * The same until it has worked. A page that stands still for a moment may not see the hand go down, and
 * then the made-up one, which never trembles, waits for ever: a person would lift it once more.
 */
async function chooseUntil(page: Page, selector: string, done: () => Promise<void>): Promise<void> {
  let first = true;
  await expect(async () => {
    if (
      !first &&
      (await done().then(
        () => true,
        () => false,
      ))
    )
      return;
    first = false;
    await choose(page, selector);
    await done();
  }).toPass({ timeout: 100_000 });
}

async function openGame(page: Page, game: string): Promise<void> {
  await page.goto(`/play/${game}?source=webcam&renderer=webgl&e2e=1`);
  await expect(session(page)).toHaveAttribute('data-session', 'ready', { timeout: 60_000 });
  await expect
    .poll(() => page.evaluate(() => '__mpBody' in window), { timeout: 60_000 })
    .toBe(true);
  await player(page);
  // The camera's own first message goes before the start button is pressed.
  await expect(page.getByTestId('status-allow')).toHaveCount(0, { timeout: 60_000 });
}

/**
 * Until the round runs. A busy test computer starves the browser's made-up camera; the game then says
 * that the camera has stopped and calls the countdown off, as it should, so it is begun once more.
 */
async function playing(page: Page, begin: () => Promise<void>): Promise<void> {
  await expect(async () => {
    if ((await session(page).getAttribute('data-session')) === 'ready') await begin();
    await expect(session(page)).toHaveAttribute('data-session', 'playing', { timeout: 12_000 });
  }).toPass({ timeout: 100_000 });
}

/**
 * Crossed arms, until the round rests. Starved of its camera the game pauses on its own account, and
 * goes on by itself when the pictures are back: then the arms are crossed once more.
 */
async function pause(page: Page): Promise<void> {
  await expect(async () => {
    if ((await session(page).getAttribute('data-session')) !== 'paused')
      await way(page, { kind: 'crossed' });
    await expect(session(page)).toHaveAttribute('data-session', 'paused', { timeout: 30_000 });
    await way(page, { kind: 'hanging' });
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('back-button')).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 90_000 });
}
/** The first hold on "Home". It only asks, and the round is still there. */
async function askForHome(page: Page): Promise<void> {
  const ask = page.getByTestId('hands-ask');
  await expect(async () => {
    if (await ask.isVisible()) return;
    await pause(page);
    await choose(page, '[data-testid="back-button"]');
    await expect(ask).toContainText('Home', { timeout: 15_000 });
  }).toPass({ timeout: 90_000 });
}

test('a hand starts a game, crossed arms pause it, and the large menu works with a hand', async ({
  page,
}) => {
  test.setTimeout(360_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openGame(page, 'ring-rivals');
  await expect(cursor(page)).toHaveCSS('opacity', '0');

  await playing(page, () => choose(page, '[data-testid="ring-start"]'));

  // The round runs: a hand that rests on the menu's button opens nothing.
  await pointAt(page, '.hud-toggle');
  await page.waitForTimeout(4000);
  await expect(session(page)).toHaveAttribute('data-session', 'playing');
  await expect(page.locator('.hud-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect(cursor(page)).toHaveCSS('opacity', '0');

  await pause(page);
  // At least 96 pixels of a 1280 x 720 screen; this window is half as large.
  for (const id of [
    'menu-go-on',
    'back-button',
    'recentre',
    'change-player',
    'board-wall-volley',
  ]) {
    const box = (await page.getByTestId(id).boundingBox())!;
    expect(Math.min(box.width, box.height), id).toBeGreaterThanOrEqual(48);
  }

  // Going home ends the round: once is not enough, and it says so.
  await askForHome(page);
  await page.waitForTimeout(3000);
  await expect(session(page)).toHaveAttribute('data-session', 'paused');
  await chooseUntil(page, '[data-testid="menu-go-on"]', () =>
    expect(session(page)).toHaveAttribute('data-session', /countdown|playing/, { timeout: 15_000 }),
  );
  await expect(session(page)).toHaveAttribute('data-session', 'playing', { timeout: 40_000 });

  // And home it is, when it is meant.
  await pause(page);
  await askForHome(page);
  await chooseUntil(page, '[data-testid="back-button"]', () =>
    expect(page.getByTestId('home')).toBeVisible({ timeout: 15_000 }),
  );
  expect(errors).toEqual([]);
});

test('a raised hand still starts a round, and another game is one hold away', async ({ page }) => {
  test.setTimeout(330_000);
  await openGame(page, 'ring-rivals');
  // The menu of a game that does not run needs no second hold.
  await chooseUntil(page, '.hud-toggle', () =>
    expect(page.getByTestId('board-games')).toBeVisible({ timeout: 15_000 }),
  );
  await playing(page, async () => {
    await way(page, { kind: 'hanging' }); // it must have been down before it counts
    await page.waitForTimeout(600);
    await way(page, { kind: 'raised' });
  });
  // The round closed the menu it began over.
  await expect(page.getByTestId('board-games')).toHaveCount(0);
  // The player walks off, and after a while the round is over without them.
  await way(page, { kind: 'nobody' });
  await expect(session(page)).toHaveAttribute('data-session', 'finished', { timeout: 150_000 });
  await chooseUntil(page, '.hud-toggle', () =>
    expect(page.getByTestId('board-games')).toBeVisible({ timeout: 15_000 }),
  );
  await chooseUntil(page, '[data-testid="board-wall-volley"]', () =>
    expect(session(page)).toHaveAttribute('data-game', 'wall-volley', { timeout: 20_000 }),
  );
});

test('on the menu: no camera until it is asked for, a list that moves on, and the remote wins', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const asked = (): Promise<number> =>
    page.evaluate(() => (window as unknown as { asked: number }).asked);
  await page.addInitScript(() => {
    const w = window as unknown as { asked: number };
    w.asked = 0;
    const devices = navigator.mediaDevices;
    const real = devices.getUserMedia.bind(devices);
    devices.getUserMedia = (c) => {
      w.asked++;
      return real(c);
    };
  });
  await page.goto('/?e2e=1');
  await expect.poll(() => page.evaluate(() => '__mpHands' in window)).toBe(true);
  const state = (): Promise<string> =>
    page.evaluate(() => (window as unknown as { __mpHands: { state: string } }).__mpHands.state);
  const hook = (call: 'toggle' | 'used', value?: string): Promise<void> =>
    page.evaluate(
      ([call, value]) =>
        (window as unknown as { __mpHands: Record<string, (v?: string) => void> }).__mpHands[
          call!
        ]!(value),
      [call, value],
    );
  // Nobody has played with a camera in this visit: the switch does nothing.
  await hook('toggle');
  expect([await state(), await asked()]).toEqual(['off', 0]);
  await hook('used', 'webcam');
  await page.waitForTimeout(500);
  expect([await state(), await asked()]).toEqual(['off', 0]);
  await hook('toggle');
  await expect.poll(state, { timeout: 60_000 }).toBe('on');
  await player(page);

  // A list that goes on beyond the screen, as any page may have one.
  await page.evaluate(() => {
    const list = document.createElement('div');
    list.id = 'list';
    list.style.cssText =
      'position:fixed;z-index:20;left:0;right:0;top:35%;display:flex;gap:10px;overflow-x:auto;background:#123';
    for (let i = 0; i < 12; i++) {
      const b = document.createElement('button');
      b.textContent = `Card ${i}`;
      b.id = `card-${i}`;
      b.style.cssText = 'flex:none;width:150px;height:90px';
      b.onclick = () => (list.dataset['pressed'] = `${list.dataset['pressed'] ?? ''}${i} `);
      list.append(b);
    }
    document.body.append(list);
  });
  const list = page.locator('#list');
  const top = (await list.boundingBox())!;
  const y = (top.y + top.height / 2) / 360;
  await way(page, { kind: 'pointing', x: 0.985, y });
  // It moves step by step, and at its end the last card can be chosen.
  await expect(list).toHaveAttribute('data-pressed', '11 ', { timeout: 60_000 });

  // A key, and the cursor is gone for some seconds.
  await way(page, { kind: 'pointing', x: 0.4, y });
  await expect(cursor(page)).toHaveCSS('opacity', '1', { timeout: 10_000 });
  await page.keyboard.press('ArrowDown');
  await expect(cursor(page)).toHaveCSS('opacity', '0');
  await page.evaluate(() => document.querySelector('#list')!.remove());

  // A card of the menu leads on, and the menu's camera is closed again.
  await page.waitForTimeout(4000);
  await choose(page, '[data-testid="game-cricket"]');
  await expect(page).toHaveURL(/\/play\//, { timeout: 30_000 });
});
