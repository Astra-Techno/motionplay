import { expect, test, type Page } from '@playwright/test';
import budgets from './budgets.json' with { type: 'json' };

/**
 * How much the built app fetches, for the menu and for each game after it. Sizes as they lie on the
 * disk, in kB, so that the number is the same on every computer. A game that needs more on purpose
 * gets a new number in budgets.json, in the same change:
 *   BUDGETS=show npx playwright test load-size --workers=1
 */
interface Load {
  /** Programs and styles. */
  codeKB: number;
  /** Pictures, sounds, models: what came while the page was opened. */
  restKB: number;
}
const show = process.env['BUDGETS'] === 'show';
/** What the made-up camera would need is counted on its own: every game shares it. */
const TRACKER = /\/(wasm|models)\//;
/** The page of a game, and with it the 3D engine: the menu fetches them while it stands still. */
const ENGINE = /\/GamePage-/;

/** Everything fetched, once, and when it was asked for. */
function listen(page: Page): () => Promise<{ menu: Load; after: Load }> {
  const asked = new Map<string, { at: number; bytes: Promise<number> }>();
  page.on('requestfinished', (r) => {
    const { pathname } = new URL(r.url());
    if (r.method() !== 'GET' || TRACKER.test(pathname) || asked.has(pathname)) return;
    const bytes = r
      .response()
      .then((answer) => answer?.body())
      .then(
        (b) => b?.length ?? 0,
        () => 0,
      );
    asked.set(pathname, { at: r.timing().startTime, bytes });
  });
  return async () => {
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);
    const engine = [...asked].find(([path]) => ENGINE.test(path))?.[1].at ?? Infinity;
    const [menu, after] = [
      { codeKB: 0, restKB: 0 },
      { codeKB: 0, restKB: 0 },
    ];
    for (const [path, { at, bytes }] of asked) {
      const load = at < engine - 100 ? menu : after;
      load[/\.(m?js|css)$/.test(path) || path === '/' ? 'codeKB' : 'restKB'] +=
        (await bytes) / 1024;
    }
    for (const load of [menu, after])
      Object.assign(load, {
        codeKB: Math.round(load.codeKB),
        restKB: Math.round(load.restKB),
      });
    return { menu, after };
  };
}
const within = (name: string, load: Load, most: Load): void => {
  if (show) return void console.log(JSON.stringify({ name, ...load }));
  expect(load.codeKB, `${name}: programs, kB`).toBeLessThanOrEqual(most.codeKB);
  expect(load.restKB, `${name}: pictures and sounds, kB`).toBeLessThanOrEqual(most.restKB);
};

test('the menu loads no game and no 3D engine', async ({ page }) => {
  const loaded = listen(page);
  await page.goto('/');
  await expect(page.locator('[data-testid^="game-"]').first()).toBeAttached();
  within('menu', (await loaded()).menu, budgets.loads.menu);
});

for (const [game, most] of Object.entries(budgets.loads.games))
  test(`${game}: what it and the 3D engine fetch`, async ({ page }) => {
    test.setTimeout(90_000);
    const loaded = listen(page);
    await page.goto('/');
    await expect(page.locator('[data-testid^="game-"]').first()).toBeAttached();
    await page.waitForLoadState('networkidle');
    await page.evaluate((to) => {
      history.pushState({}, '', to);
      dispatchEvent(new PopStateEvent('popstate', { state: {} }));
    }, `/play/${game}?source=keyboard&renderer=webgl&graphics=tv`);
    await expect(page.getByTestId('stage-canvas')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('.game-cover')).toHaveCount(0, { timeout: 60_000 });
    within(game, (await loaded()).after, most);
  });
