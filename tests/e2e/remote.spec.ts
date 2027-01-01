import { expect, test, type Page } from '@playwright/test';
import { TV, TV_KEYS, focused, person, tvApp, walkAll } from './helpers/tv';

/** Every screen of every game with nothing but the arrows and OK of a TV remote (owner report 2026-12-29). */
test.use({ viewport: TV, launchOptions: { args: [TV_KEYS] } });

const MENU = 'Game controls';
const GAMES = {
  skybound: 'sky-start',
  party: 'party-start',
  'wall-volley': 'wv-start',
  cricket: 'cricket-start',
  'ring-rivals': 'ring-start',
  'brain-jump': 'bj-start',
  'dance-twin': 'dt-start',
} as const;
const press = (page: Page, ...keys: string[]) =>
  keys.reduce((before, key) => before.then(() => page.keyboard.press(key)), Promise.resolve());

async function open(page: Page, game: string, camera: 'runs' | 'fails' = 'runs'): Promise<void> {
  const party = game === 'party';
  await tvApp(page, camera, party);
  await page.goto(`/play/${party ? 'skybound' : game}?source=webcam&renderer=webgl&e2e=1`);
  // Somebody presses the arrows while the game still loads.
  await page.getByTestId('playground').waitFor();
  await press(page, 'ArrowDown', 'ArrowRight');
  await expect
    .poll(() => page.evaluate(() => '__mpBody' in window), { timeout: 60_000 })
    .toBe(true);
}
const phase = (page: Page, now: string | RegExp, timeout = 40_000) =>
  expect(page.getByTestId('playground')).toHaveAttribute('data-session', now, { timeout });

for (const [game, start] of Object.entries(GAMES))
  test(`${game}: every control answers to a TV remote`, async ({ page }) => {
    test.setTimeout(300_000);
    await open(page, game);
    await person(page, 'standing');
    await expect.poll(() => focused(page)).toBe(start);
    await walkAll(page);

    // The game's menu between rounds, and back to the main button behind its last entry.
    for (let i = 0; i < 8 && (await focused(page)) !== MENU; i++) await press(page, 'ArrowUp');
    await press(page, 'Enter', 'ArrowDown');
    await expect.poll(() => focused(page)).toBe('back-button');
    await press(page, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
    await expect(page.getByTestId('sound-button')).toContainText('off');
    expect(await focused(page)).toBe('sound-button');
    await press(page, 'ArrowUp', 'Enter'); // start again
    await expect.poll(() => focused(page)).toBe(start);

    // While a round runs any arrow leads to the menu, however many were pressed before.
    await expect(async () => {
      await person(page, 'standing'); // a hand counts once it was down
      await page.waitForTimeout(800);
      await person(page, 'hand up');
      await phase(page, /countdown|playing/, 4000);
    }).toPass({ timeout: 60_000 });
    await person(page, 'standing');
    await phase(page, 'playing');
    await press(page, 'ArrowDown');
    expect(await focused(page)).toBe(MENU);
    await press(page, 'ArrowDown'); // away again
    expect(await focused(page)).toBeNull();
    await press(page, 'ArrowLeft');
    expect(await focused(page)).toBe(MENU);
    await press(page, 'Enter'); // the open menu stops the round
    await phase(page, 'paused');
    await press(page, 'ArrowDown');
    expect(await focused(page)).toBe('menu-go-on');
    await press(page, 'Enter');
    await phase(page, 'playing');

    // Nobody there: the round waits, and the menu still opens.
    await person(page, 'nobody');
    await phase(page, 'paused');
    await press(page, 'ArrowDown', 'Enter');
    for (const id of ['back-button', 'change-camera', 'recentre', 'sound-button']) {
      await press(page, 'ArrowDown');
      expect(await focused(page)).toBe(id);
    }
  });

test('a camera that fails: Try again has the remote at once', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, 'cricket', 'fails');
  await expect(page.getByTestId('status-error')).toBeVisible();
  await expect.poll(() => focused(page)).toBe('retry-button');
  await walkAll(page);
});

test('the screens behind a button: the remote is there at once and comes back', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const at = (id: string) => expect.poll(() => focused(page)).toBe(id);
  await open(page, 'dance-twin');
  await person(page, 'standing');
  await at('dt-start');
  await press(page, 'ArrowDown');
  for (let i = 0; i < 8 && (await focused(page)) !== 'dt-studio'; i++)
    await press(page, 'ArrowRight');
  await press(page, 'Enter');
  await at('st-record');
  await walkAll(page);

  await open(page, 'party');
  await person(page, 'standing');
  await at('party-start');
  await press(page, 'ArrowRight', 'Enter');
  await at('party-link');
  // The settings lie on top: what is behind them waits.
  await press(page, 'ArrowUp', 'ArrowRight');
  await at('party-link-save');
  await press(page, 'ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'Enter');
  await at('party-start');
});
