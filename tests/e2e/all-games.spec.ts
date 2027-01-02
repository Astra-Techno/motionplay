import { expect, type Page } from '@playwright/test';
import { test } from './helpers/small';

/** Every game, the way each device plays it: started, paused, gone on, and left for the next one. */
const GAMES = [
  'skybound',
  'wall-volley',
  'cricket',
  'ring-rivals',
  'dance-twin',
  'brain-jump',
] as const;

const session = (page: Page) => page.getByTestId('playground');

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** What the camera would tell: a player standing well, with a hand up or not, or nobody. */
async function body(page: Page, state: 'standing' | 'hand up' | 'nobody'): Promise<void> {
  await page.evaluate((state) => {
    const { __mpBody } = window as unknown as { __mpBody: { setBody(b: object): void } };
    const seen = state !== 'nobody';
    __mpBody.setBody({
      hint: seen ? 'ok' : 'no_body',
      readyProgress: seen ? 1 : 0,
      sideways: 0,
      raised: state === 'hand up' ? 'right' : null,
      placement: seen
        ? {
            x: 0.5,
            home: 0.5,
            unit: 0.2,
            roomLeft: 0.31,
            roomRight: 0.31,
            roomTop: 0.16,
            roomBottom: 0.25,
            aspect: 16 / 9,
          }
        : null,
    });
  }, state);
}

// Motion Warriors has screens of its own before a fight (motion-warriors.spec.ts); in Paint Your World
// the raised hand points at the menu instead (paint-your-world.spec.ts).
for (const game of [...GAMES, 'motion-warriors']) {
  test(`${game} with a camera: a raised hand starts it, walking off pauses it`, async ({
    page,
  }) => {
    test.setTimeout(200_000);
    const errors = watch(page);
    await page.goto(`/play/${game}?source=webcam&renderer=webgl&e2e=1`);
    await expect(session(page)).toHaveAttribute('data-session', 'ready', { timeout: 60_000 });
    await expect(page.getByTestId('stage-canvas')).toBeVisible();
    // Until the camera and the game run there is nobody to be put in front of it.
    await expect
      .poll(() => page.evaluate(() => '__mpBody' in window), { timeout: 60_000 })
      .toBe(true);
    await body(page, 'standing');
    await page.waitForTimeout(500);
    await expect(session(page)).toHaveAttribute('data-session', 'ready');
    // A busy test computer starves the browser's made-up camera; the game then calls the countdown
    // off, as it should, so the hand goes up once more (as in hands.spec.ts).
    await expect(async () => {
      if ((await session(page).getAttribute('data-session')) === 'ready') {
        await body(page, 'standing');
        await page.waitForTimeout(600);
        await body(page, 'hand up');
        await expect(session(page)).toHaveAttribute('data-session', /countdown|playing/, {
          timeout: 30_000,
        });
        await body(page, 'standing');
      }
      await expect(session(page)).toHaveAttribute('data-session', 'playing', { timeout: 12_000 });
    }).toPass({ timeout: 80_000 });
    await body(page, 'nobody');
    await expect(session(page)).toHaveAttribute('data-session', 'paused', { timeout: 40_000 });
    expect(errors).toEqual([]);
  });
}

for (const [device, size] of [
  ['a phone held upright', { width: 390, height: 844 }],
  ['a tablet', { width: 1024, height: 768 }],
  ['a TV', { width: 1280, height: 720 }],
] as const) {
  test(`one game after the other with the keyboard in the window of ${device}`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const errors = watch(page);
    await page.setViewportSize(size);
    for (const game of GAMES) {
      await page.goto(`/play/${game}?source=keyboard&renderer=webgl`);
      await expect(page.locator('[data-testid$="-start"]').first()).toBeVisible({
        timeout: 60_000,
      });
      await page.keyboard.press('Enter');
      await expect(session(page), game).toHaveAttribute('data-session', 'playing', {
        timeout: 40_000,
      });
      await page.keyboard.press('p');
      await expect(session(page), game).toHaveAttribute('data-session', 'paused');
    }
    expect(errors).toEqual([]);
  });
}

test('once loaded, every game opens and plays without a network', async ({ page, context }) => {
  test.setTimeout(150_000);
  const outside: string[] = [];
  page.on('request', (r) => {
    const { hostname, protocol } = new URL(r.url());
    if (/^(http|ws)/.test(protocol) && !['localhost', '127.0.0.1'].includes(hostname))
      outside.push(r.url());
  });
  for (const game of GAMES) {
    await page.goto(`/play/${game}?source=keyboard&renderer=webgl`);
    await expect(page.locator('[data-testid$="-start"]').first()).toBeVisible({ timeout: 60_000 });
    await context.setOffline(true);
    await page.keyboard.press('Enter');
    await expect(session(page), game).toHaveAttribute('data-session', 'playing', {
      timeout: 40_000,
    });
    await context.setOffline(false);
  }
  expect(outside).toEqual([]);
});
