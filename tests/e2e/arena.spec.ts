import { test, expect as quick } from '@playwright/test';

// The arena moves by its own clock, which runs slower than ours on a computer without a graphics card.
const expect = quick.configure({ timeout: 20_000 });

for (const fallback of [false, true]) {
  test(
    'Daylight arena ' + (fallback ? 'automatic WebGL2 fallback' : 'preferred renderer'),
    async ({ page }, info) => {
      test.setTimeout(240_000);
      await page.setViewportSize({ width: 1024, height: 576 });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 220));
      });
      if (fallback)
        await page.addInitScript(() =>
          Object.defineProperty(navigator, 'gpu', { value: undefined }),
        );
      await page.goto('/arena');
      const canvas = page.locator('canvas[data-steps]');
      await expect(canvas).toBeVisible({ timeout: 60000 });
      await expect(page.locator('output')).toContainText(fallback ? /WebGL2/ : /WebGPU|WebGL2/);
      const position = async (index: number) =>
        Number((await canvas.getAttribute('data-position'))!.split(',')[index]);
      await page.waitForFunction(
        () => Number(document.querySelector('canvas')?.dataset.steps) > 160,
      );
      await page.screenshot({ path: info.outputPath('daylight.png') });
      const steps = Number(await canvas.getAttribute('data-steps'));
      await page.keyboard.down('w');
      await expect.poll(() => position(2), { timeout: 20_000 }).toBeGreaterThan(-6);
      await page.keyboard.up('w');
      await page.keyboard.press('Space');
      await expect.poll(() => position(1), { intervals: [60] }).toBeGreaterThan(1.1);
      await expect.poll(() => position(1)).toBeLessThan(1.1);
      await page.keyboard.press('r');
      await expect.poll(() => position(2)).toBeCloseTo(-8, 1);
      expect(Number(await canvas.getAttribute('data-steps'))).toBeGreaterThan(steps);
      if (fallback) {
        await page.evaluate(() => {
          const buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
          buttons[7]!.pressed = true;
          Object.defineProperty(navigator, 'getGamepads', {
            configurable: true,
            value: () => [{ connected: true, mapping: 'standard', axes: [-1, 0, 0, 0], buttons }],
          });
        });
        await expect(page.locator('output')).toContainText('Gamepad');
        await expect.poll(() => position(0)).toBeLessThan(-5);

        await page.evaluate(() =>
          Object.defineProperty(navigator, 'getGamepads', { value: () => [] }),
        );
        await canvas.dispatchEvent('pointermove', { buttons: 1, movementX: 524, movementY: -69 });
        await expect
          .poll(async () => Number(await canvas.getAttribute('data-yaw')))
          .toBeGreaterThan(1.5);
        await expect
          .poll(async () => Number(await canvas.getAttribute('data-boom')))
          .toBeLessThan(5);
        await page.keyboard.press('r');
        await expect
          .poll(async () => Number(await canvas.getAttribute('data-boom')))
          .toBeGreaterThan(5);
      }
      expect(errors).toEqual([]);
    },
  );
}
