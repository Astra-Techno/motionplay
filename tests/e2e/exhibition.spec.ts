import { expect, type Page } from '@playwright/test';
import { test } from './helpers/small';
import { focused, person, tvApp } from './helpers/tv';

/** Exhibition mode: nobody at the remote. Played with the keyboard, which stands for a visitor. */

const settings = (over: object = {}): string =>
  JSON.stringify({
    on: true,
    eventName: 'Test Expo',
    games: ['cricket', 'brain-jump'],
    demoSeconds: 0,
    ...over,
  });

test('the organiser sets up the show with a remote, and it is remembered', async ({ page }) => {
  await page.goto('/exhibition');
  await expect(page.getByTestId('exhibition-start')).toBeFocused();
  await expect(page.getByTestId('allow-bat').getByRole('button', { name: 'No' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByTestId('event-name-input').fill('StartupTN');
  await page.getByTestId('rotate-skybound').click();
  await expect(page.getByTestId('rotate-skybound')).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await expect(page.getByTestId('event-name-input')).toHaveValue('StartupTN');
  await expect(page.getByTestId('rotate-skybound')).toHaveAttribute('aria-pressed', 'false');
  // The last game can't be taken out.
  for (const id of [
    'motion-warriors',
    'wall-volley',
    'cricket',
    'ring-rivals',
    'brain-jump',
    'dance-twin',
    'paint-your-world',
  ])
    await page.getByTestId(`rotate-${id}`).click();
  await expect(page.getByTestId('rotate-paint-your-world')).toHaveAttribute('aria-pressed', 'true');
});

test('one game follows the other while nobody plays', async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(
    (s) => localStorage.setItem('motionplay.exhibition.v1', s),
    settings({ demoSeconds: 3 }),
  );
  await page.goto('/play/cricket?source=keyboard&renderer=webgl');
  await expect(page.getByTestId('event-name')).toHaveText('Test Expo');
  await expect(page).toHaveURL(/\/play\/brain-jump\?source=keyboard&renderer=webgl$/, {
    timeout: 60_000,
  });
  await expect(page.getByTestId('playground')).toHaveAttribute('data-game', 'brain-jump');
  await expect(page).toHaveURL(/\/play\/cricket\?source=keyboard&renderer=webgl$/, {
    timeout: 60_000,
  });
});

test('emergency pause, next visitor, and numbers without names', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript((s) => localStorage.setItem('motionplay.exhibition.v1', s), settings());
  await page.goto('/play/cricket?source=keyboard&renderer=webgl');
  const game = page.getByTestId('playground');
  await expect(page.getByTestId('cricket-start')).toBeVisible({ timeout: 45_000 });
  await expect(page.getByTestId('cricket-title')).toContainText('No bat needed');
  await page.getByTestId('cricket-start').click();
  await expect(game).toHaveAttribute('data-session', 'playing', { timeout: 30_000 });
  await page.keyboard.press('p');
  await expect(page.getByTestId('show-held')).toBeVisible();
  await expect(game).toHaveAttribute('data-session', 'paused');
  await page.waitForTimeout(1500);
  await expect(game).toHaveAttribute('data-session', 'paused'); // nothing runs on meanwhile
  await page.keyboard.press('p');
  await expect(page.getByTestId('show-held')).toHaveCount(0);
  await page.keyboard.press('r');
  await expect(game).toHaveAttribute('data-session', 'ready');
  const kept = await page.evaluate(() => localStorage.getItem('motionplay.exhibitionTally.v1'));
  expect(JSON.parse(kept!)[0]).toMatchObject({ groups: 1 });
  await page.goto('/exhibition');
  await page.getByTestId('tab-numbers').click();
  await expect(page.getByTestId('numbers')).toContainText('1 groups');
});

const TALLY = 'motionplay.exhibitionTally.v1';
/** The show in the app on a TV: the camera runs, and `person` says who stands there. */
async function openShow(page: Page, over: object, path = '/play/cricket'): Promise<void> {
  await tvApp(page, 'runs');
  // Only the first time: what the show itself writes down must survive a reload.
  await page.addInitScript((s) => {
    const key = 'motionplay.exhibition.v1';
    if (!localStorage.getItem(key)) localStorage.setItem(key, s);
  }, settings(over));
  await page.goto(`${path}?source=webcam&renderer=webgl&e2e=1`);
}
const ready = (page: Page) =>
  expect.poll(() => page.evaluate(() => '__mpBody' in window), { timeout: 60_000 }).toBe(true);
const phase = (page: Page, now: string | RegExp, timeout = 40_000) =>
  expect(page.getByTestId('playground')).toHaveAttribute('data-session', now, { timeout });
async function play(page: Page): Promise<void> {
  await expect(async () => {
    await person(page, 'standing'); // a hand counts once it was down
    await page.waitForTimeout(700);
    await person(page, 'hand up');
    await phase(page, /countdown|playing/, 4000);
  }).toPass({ timeout: 60_000 });
  await person(page, 'standing');
  await phase(page, 'playing');
}

test.describe('by touch', () => {
  test.use({ hasTouch: true, isMobile: true });
  test('a held show goes on, or to the next visitor, with a finger', async ({ page }) => {
    test.setTimeout(180_000);
    await openShow(page, {});
    await ready(page);
    await play(page);
    const menu = page.getByRole('button', { name: 'Game controls' });
    await menu.tap();
    await phase(page, 'paused');
    await expect(page.getByTestId('menu-go-on')).toBeVisible();
    await page.getByTestId('show-hold').tap();
    await expect(page.getByTestId('show-held')).toBeVisible();
    // One "Go on" only, and it is on top: a finger reaches it.
    await expect(page.getByRole('button', { name: 'Go on' })).toHaveCount(1);
    await page.waitForTimeout(2500);
    await phase(page, 'paused');
    await page.getByTestId('held-go-on').tap();
    await expect(page.getByTestId('show-held')).toHaveCount(0);
    await phase(page, 'playing');

    await menu.tap();
    await page.getByTestId('show-hold').tap();
    await page.getByTestId('held-next-visitor').tap();
    await expect(page.getByTestId('show-held')).toHaveCount(0);
    await phase(page, 'ready');
  });
});

test('a held show by remote: the ring is on Go on, and stays on that screen', async ({ page }) => {
  test.setTimeout(150_000);
  await openShow(page, {});
  await ready(page);
  await play(page);
  const at = (id: string) => expect.poll(() => focused(page)).toBe(id);
  await page.keyboard.press('MediaPlayPause');
  await at('held-go-on');
  await page.keyboard.press('ArrowUp');
  await at('held-go-on');
  await page.keyboard.press('ArrowRight');
  await at('held-next-visitor');
  await page.keyboard.press('ArrowDown');
  await at('held-next-visitor');
  await page.keyboard.press('ArrowLeft');
  await at('held-go-on');
  await page.keyboard.press('Enter');
  await phase(page, 'playing');
});

test("the group's time: the same over two games and a reload, and the own score at the end", async ({
  page,
}) => {
  test.setTimeout(300_000);
  // 12 seconds of play for a group.
  await openShow(page, { sessionMinutes: 0.2, games: ['cricket', 'dance-twin'] });
  await ready(page);
  await play(page);
  await page.waitForTimeout(3000);
  await page.keyboard.press('n'); // the organiser shows them the next game
  await expect(page.getByTestId('playground')).toHaveAttribute('data-game', 'dance-twin');
  await ready(page);
  await page.reload();
  await ready(page);
  await play(page);
  await expect(page.getByTestId('show-say')).toContainText('last round', { timeout: 60_000 });
  await phase(page, 'playing'); // never cut
  await phase(page, 'finished', 90_000);
  // First the game's own result, and nobody can start over it.
  await person(page, 'hand up');
  await expect(page.getByTestId('show-say')).toContainText('time is up');
  await page.waitForTimeout(3000);
  await expect(page.getByTestId('goodbye')).toHaveCount(0);
  await phase(page, 'finished');
  await expect(page.getByTestId('goodbye')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('own-score')).toContainText(/Your score\s*\d+/);
  const kept = await page.evaluate((key) => localStorage.getItem(key), TALLY);
  expect(JSON.parse(kept!)[0]).toMatchObject({ groups: 1 });
  await person(page, 'nobody');
  await phase(page, 'ready', 20_000);
  await expect(page.getByTestId('show-strip')).toHaveAttribute('data-mode', 'attract');
});

test('a game that can not start makes room for the next one', async ({ page }) => {
  test.setTimeout(120_000);
  await page.route('**/games/cricket/game.ts*', (route) => route.abort());
  await openShow(page, {});
  await expect(page.getByTestId('status-error')).toContainText('next game', { timeout: 30_000 });
  await expect(page.getByTestId('playground')).toHaveAttribute('data-game', 'brain-jump', {
    timeout: 30_000,
  });
  await ready(page);
  await page.unroute('**/games/cricket/game.ts*');
});

test('outside the show a game that failed can be tried again', async ({ page }) => {
  test.setTimeout(120_000);
  await page.route('**/games/cricket/game.ts*', (route) => route.abort());
  await openShow(page, { on: false });
  await expect(page.getByTestId('status-error')).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => focused(page)).toBe('retry-button');
  await page.unroute('**/games/cricket/game.ts*');
  await page.keyboard.press('Enter');
  await ready(page);
  await expect(page.getByTestId('status-error')).toHaveCount(0);
});

test('after a restart the show comes back by itself, unless somebody is there', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openShow(page, { games: ['brain-jump', 'cricket'] }, '/');
  await expect(page.getByTestId('exhibition-link')).toContainText('goes on in');
  await expect(page).toHaveURL(/\/play\/brain-jump\?source=webcam/, { timeout: 30_000 });
  await expect(page.getByTestId('bj-start')).toBeVisible({ timeout: 60_000 });

  await page.goto('/');
  await expect(page.getByTestId('exhibition-link')).toContainText('goes on in');
  await page.keyboard.press('ArrowDown'); // the organiser
  await page.waitForTimeout(10_000);
  await expect(page.getByTestId('home')).toBeVisible();
});
