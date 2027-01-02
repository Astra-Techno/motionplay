import { expect, type Page } from '@playwright/test';
import { countEverything, type Held } from '../../scripts/measure/page.mjs';
import { test } from './helpers/small';
import budgets from './budgets.json' with { type: 'json' };

/**
 * What a picture may cost, for every game: counts and not times, because the test computers are slow
 * and never the same. A game that needs more on purpose gets a new number here, in the same change:
 *   BUDGETS=show npx playwright test budgets --workers=1
 */
type Tier = 'tv' | 'full';
interface Cost {
  /** Draw calls and corners of the heaviest picture, title screen and a few seconds of play. */
  draws: number;
  thousandPoints: number;
  /** Everything on the graphics chip, MB. */
  textureMB: number;
  bufferMB: number;
}
const held = (page: Page): Promise<Cost> =>
  page.evaluate(() => {
    const { frame, graphics } = (window as unknown as { __held: Held }).__held;
    const { textureMB, bufferMB } = graphics();
    return {
      ...{ draws: frame.draws, thousandPoints: Math.round(frame.points / 1000) },
      ...{ textureMB, bufferMB },
    };
  });
const show = process.env['BUDGETS'] === 'show';

for (const [game, tiers] of Object.entries(budgets.pictures))
  for (const [tier, budget] of Object.entries(tiers) as [Tier, Cost][])
    test(`${game}, ${tier}: no picture costs more than it may`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.addInitScript(countEverything);
      await page.goto(`/play/${game}?source=keyboard&renderer=webgl&graphics=${tier}&e2e=1`);
      await expect(page.locator('.game-cover')).toHaveCount(0, { timeout: 60_000 });
      await expect(page.getByTestId('stage-canvas')).toBeVisible();
      const frames = () =>
        page.evaluate(() => (window as unknown as { __held: Held }).__held.frame.frames);
      await expect.poll(frames, { timeout: 60_000 }).toBeGreaterThan(8);
      await page.keyboard.press('Enter');
      const before = await frames();
      await page.waitForTimeout(5000);
      await expect.poll(frames, { timeout: 60_000 }).toBeGreaterThan(before + 6);
      const cost = await held(page);
      if (show) return void console.log(JSON.stringify({ game, tier, ...cost }));
      for (const key of Object.keys(budget) as (keyof Cost)[])
        expect(cost[key], `${game} ${tier}: ${key}`).toBeLessThanOrEqual(budget[key]);
      // A budget nobody gets near to no longer guards anything. (Full detail makes some of its
      // pictures later than a slow computer gets in these seconds.)
      if (tier === 'tv')
        expect(cost.textureMB, `${game}: the budget is far too large`).toBeGreaterThan(
          budget.textureMB / 2,
        );
    });
