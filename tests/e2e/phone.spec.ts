import { expect, test, type Page } from '@playwright/test';
import { focused, person, tvApp } from './helpers/tv';

/**
 * The app on a phone, held either way: a finger and the camera are all there is (owner report
 * 2026-12-29: "I am playing in mobile showing pc keyboard controls. Check all game also").
 */
const SIZES = {
  sideways: { width: 844, height: 390 },
  upright: { width: 390, height: 844 },
} as const;
/** Keys of a computer, as any of our texts would name them. */
const KEYS = /\bEnter\b|↵|[Kk]eyboard|\b([Pp]ress|[Hh]old) (any key|[A-Z]\b|[←→↑↓])|\b[Kk]eys?\b/;

const GAMES = {
  skybound: ['sky-start'],
  party: ['party-start', 'party-settings', 'party-close'],
  'wall-volley': ['wv-start'],
  cricket: ['cricket-start'],
  'ring-rivals': ['ring-start'],
  'brain-jump': ['bj-start', 'bj-grownups', 'bj-setup-done'],
  'dance-twin': ['dt-start', 'dt-studio', 'st-record', 'st-no', 'st-back'],
} as const;

/** All that can be read now, also what a sign is made of: single letters in boxes. */
async function noKeys(page: Page, where: string): Promise<void> {
  const text = await page.evaluate(() => document.body.innerText);
  expect(text, where).not.toMatch(KEYS);
  const boxes = await page.locator('kbd:visible, [data-testid=key-help]:visible').allInnerTexts();
  expect(boxes, where).toEqual([]);
}
const phase = (page: Page, now: string | RegExp, timeout = 40_000) =>
  expect(page.getByTestId('playground')).toHaveAttribute('data-session', now, { timeout });

for (const [way, size] of Object.entries(SIZES))
  test.describe(`a phone held ${way}`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true });

    for (const [game, [start, ...behind]] of Object.entries(GAMES))
      test(`${game}: started, paused, gone on and left with a finger, and no key is named`, async ({
        page,
      }) => {
        test.setTimeout(240_000);
        const party = game === 'party';
        const id = party ? 'skybound' : game;
        await tvApp(page, 'runs', party);
        // An address with the keyboard in it, as an older version may have left behind.
        await page.goto(`/play/${id}?source=keyboard&renderer=webgl&e2e=1`);
        await expect(page).toHaveURL(new RegExp(`/play/${id}\\?source=webcam$`));
        await page.goto(`/play/${id}?source=webcam&renderer=webgl&e2e=1`);
        await expect
          .poll(() => page.evaluate(() => '__mpBody' in window), { timeout: 60_000 })
          .toBe(true);
        await noKeys(page, 'nobody there');
        await person(page, 'standing');
        await expect(page.getByTestId(start)).toBeVisible();
        await noKeys(page, 'title');
        for (const button of behind) {
          await page.getByTestId(button).tap();
          await page.waitForTimeout(200);
          await noKeys(page, `after ${button}`);
        }

        await page.getByTestId(start).tap();
        await phase(page, /countdown|playing/);
        await phase(page, 'playing');
        await noKeys(page, 'playing');

        const menu = page.getByRole('button', { name: 'Game controls' });
        await menu.tap();
        await phase(page, 'paused');
        await noKeys(page, 'paused by the menu');
        await page.waitForTimeout(2500);
        await phase(page, 'paused'); // it waits as long as the menu is open
        await page.getByTestId('menu-go-on').tap();
        await phase(page, /countdown|playing/);
        await phase(page, 'playing');

        await person(page, 'nobody');
        await phase(page, 'paused');
        await noKeys(page, 'paused, nobody there');
        await menu.tap();
        await page.getByTestId('recentre').tap();
        await phase(page, 'ready');
        await expect(page.getByTestId('back-button')).toBeHidden(); // the menu closed
        await menu.tap();
        await page.getByTestId('back-button').tap();
        await expect(page.getByTestId('home')).toBeVisible();
        await noKeys(page, 'home');
      });
  });

test.describe('on a phone', () => {
  test.use({ viewport: SIZES.sideways, hasTouch: true, isMobile: true });

  test('the app never offers a keyboard', async ({ page }) => {
    await tvApp(page, 'runs');
    await page.goto('/');
    await expect(page.getByTestId('play-button')).toBeVisible();
    await expect(page.getByTestId('other-camera')).toHaveCount(0);
    await noKeys(page, 'home');
    await page.goto('/play/setup?game=cricket&change=1');
    await expect(page).toHaveURL(/\/play\/cricket\?source=webcam$/);
    for (const address of ['/settings', '/exhibition']) {
      await page.goto(address);
      await expect(page.locator('main')).toBeVisible();
      await noKeys(page, address);
    }
  });

  test("a phone's browser never offers a keyboard either", async ({ page }) => {
    await page.goto('/play/cricket?source=keyboard');
    await expect(page).toHaveURL(/\/play\/setup\?game=cricket$/);
    await expect(page.getByTestId('card-webcam')).toBeVisible();
    await expect(page.getByTestId('card-keyboard')).toHaveCount(0);
    await noKeys(page, 'camera choice');
  });

  test('exhibition mode asks for a hand, in every game after the other', async ({ page }) => {
    test.setTimeout(120_000);
    await tvApp(page, 'runs');
    await page.addInitScript(() =>
      localStorage.setItem(
        'motionplay.exhibition.v1',
        JSON.stringify({
          on: true,
          eventName: 'Test',
          games: ['cricket', 'brain-jump'],
          demoSeconds: 3,
        }),
      ),
    );
    await page.goto('/play/cricket?source=keyboard&renderer=webgl');
    await expect(page.getByTestId('show-say')).toContainText('raise one hand', { timeout: 45_000 });
    await noKeys(page, 'cricket shows itself');
    await expect(page).toHaveURL(/\/play\/brain-jump\?source=webcam$/, { timeout: 60_000 });
    await expect(page.getByTestId('show-say')).toContainText('raise one hand', { timeout: 45_000 });
    await noKeys(page, 'the next game');
  });

  test('a camera that fails says so without a key', async ({ page }) => {
    test.setTimeout(60_000);
    await tvApp(page, 'fails');
    await page.goto('/play/cricket?source=webcam&renderer=webgl');
    await expect(page.getByTestId('retry-button')).toBeVisible({ timeout: 45_000 });
    await noKeys(page, 'error');
  });
});

test('Skybound goes on from the pause card with a finger or OK', async ({ page }) => {
  test.setTimeout(120_000);
  await tvApp(page, 'runs');
  await page.goto('/play/skybound?source=webcam&renderer=webgl&e2e=1');
  await expect
    .poll(() => page.evaluate(() => '__mpBody' in window), { timeout: 60_000 })
    .toBe(true);
  await person(page, 'standing');
  await page.getByTestId('sky-start').click();
  await phase(page, 'playing');
  await person(page, 'nobody');
  await phase(page, 'paused');
  await person(page, 'standing');
  await page.setViewportSize(SIZES.sideways);
  await expect(page.getByTestId('go-on')).toBeInViewport({ ratio: 1 });
  await expect.poll(() => focused(page)).toBe('go-on');
  await page.keyboard.press('Enter');
  await phase(page, 'playing');
});
