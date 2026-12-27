import { test as base, type BrowserContext } from '@playwright/test';

/**
 * The test computers draw on their processor, at a few pictures a second. The smooth TV picture in a
 * small window runs near real time, so a test measures the game and not that computer. Nothing a
 * test checks is changed by it.
 */
export const SMALL = { width: 640, height: 360 };

export async function smoothPicture(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const key = 'motionplay.graphics.v1';
    if (!localStorage.getItem(key)) localStorage.setItem(key, '{"mode":"tv"}');
  });
}

export const test = base.extend({
  viewport: SMALL,
  context: async ({ context }, use) => {
    await smoothPicture(context);
    await use(context);
  },
});
