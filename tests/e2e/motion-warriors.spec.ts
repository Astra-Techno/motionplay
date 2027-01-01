import { expect } from '@playwright/test';
import { test } from './helpers/small';
import { TV, focused, person, tvApp } from './helpers/tv';

/**
 * Motion Warriors with the keyboard: home, character select, a started
 * fight with punches landing, and pause. Real camera gestures are covered
 * by the gesture-engine unit tests; hardware checks are the owner's.
 */
test('motion warriors: select a fighter and fight with the keyboard', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/play/motion-warriors?source=keyboard&renderer=webgl');
  await expect(page.getByRole('button', { name: /Quick Fight/i }).first()).toBeVisible({
    timeout: 60_000,
  });

  await page
    .getByRole('button', { name: /Quick Fight/i })
    .first()
    .click();
  await expect(page.getByRole('button', { name: /Begin Fight/i }).first()).toBeVisible();
  await expect(page.getByText('Agni').first()).toBeVisible();
  await expect(page.getByText('Cyber').first()).toBeVisible();
  await expect(page.getByText('Titan').first()).toBeVisible();

  await page
    .getByRole('button', { name: /Begin Fight/i })
    .first()
    .click();
  await page.keyboard.down('Enter');
  await page.waitForTimeout(1_200);
  await page.keyboard.up('Enter');
  await expect(page.getByTestId('playground')).toHaveAttribute('data-session', 'playing', {
    timeout: 40_000,
  });

  // Punch, dodge and duck: the fight HUD stays up and nobody crashes.
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('f');
    await page.waitForTimeout(600);
  }
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByText(/Round 1/i).first()).toBeVisible();

  await page.keyboard.press('p');
  await expect(page.getByTestId('playground')).toHaveAttribute('data-session', 'paused', {
    timeout: 20_000,
  });
  expect(errors).toEqual([]);
});

for (const [way, size] of Object.entries({
  sideways: { width: 844, height: 390 },
  upright: { width: 390, height: 844 },
}))
  test.describe(`a phone held ${way}`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true });
    test('motion warriors: chosen and started with a finger and a raised hand', async ({
      page,
    }) => {
      test.setTimeout(180_000);
      await tvApp(page, 'runs');
      await page.goto('/play/motion-warriors?source=webcam&renderer=webgl&e2e=1');
      await expect
        .poll(() => page.evaluate(() => '__mpBody' in window), { timeout: 60_000 })
        .toBe(true);
      await person(page, 'standing');
      await page.getByTestId('mw-mode-quick').tap();
      const begin = page.getByTestId('mw-begin');
      await expect(begin).toBeInViewport({ ratio: 1 });
      await begin.tap();
      await person(page, 'hand up');
      await expect(page.getByTestId('playground')).toHaveAttribute(
        'data-session',
        /countdown|playing/,
        { timeout: 30_000 },
      );
      await person(page, 'standing');
      await expect(page.getByTestId('playground')).toHaveAttribute('data-session', 'playing', {
        timeout: 30_000,
      });
    });
  });

test.describe('a TV', () => {
  test.use({ viewport: TV });
  test('motion warriors: chosen with a remote, started with a raised hand', async ({ page }) => {
    test.setTimeout(180_000);
    await tvApp(page, 'runs');
    await page.goto('/play/motion-warriors?source=webcam&renderer=webgl&e2e=1');
    await expect
      .poll(() => page.evaluate(() => '__mpBody' in window), { timeout: 60_000 })
      .toBe(true);
    await person(page, 'standing');
    await expect.poll(() => focused(page)).toBe('mw-mode-quick');
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => focused(page)).toBe('mw-mode-training');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    await expect.poll(() => focused(page)).toBe('mw-begin');
    await page.keyboard.press('Enter');
    await person(page, 'hand up');
    await expect(page.getByTestId('playground')).toHaveAttribute(
      'data-session',
      /countdown|playing/,
      { timeout: 30_000 },
    );
  });
});
