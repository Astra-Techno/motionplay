import { expect, type Page } from '@playwright/test';
import { test } from './helpers/small';
import {
  begin,
  game,
  order,
  phase,
  play,
  ready,
  stage,
  station,
  studioApp,
  trail,
} from './helpers/studio';
import { focused, person, TV_KEYS } from './helpers/tv';

/** Commercial Studio Mode from the players' side: made-up players, and the operator's own orders. */

/** The arrows move the ring by themselves, as in Android's web view on a TV. */
test.use({ launchOptions: { args: [TV_KEYS] } });

const time = (page: Page) => page.getByTestId('time-left');
const played = async (page: Page): Promise<number> => (await station(page)).session!.playedMs;
/** The welcome, and then this game with a raised hand or a press. */
async function choose(page: Page, id: string): Promise<void> {
  await page.getByTestId('studio-begin').click();
  await stage(page, 'choose');
  await page.getByTestId(`choose-${id}`).click();
  await stage(page, 'play');
  await expect(page.getByTestId('playground')).toHaveAttribute('data-game', id);
  await ready(page);
}

/** Round after round, until the time is used up in the middle of one. */
async function playOver(page: Page): Promise<void> {
  const level = () => time(page).getAttribute('data-level');
  const now = () => page.getByTestId('playground').getAttribute('data-session');
  await play(page);
  await expect(async () => {
    if ((await now()) === 'finished') await play(page);
    expect(await level()).toBe('over');
  }).toPass({ timeout: 200_000, intervals: [500] });
}

test('nobody plays without a session, unless the studio lets them try', async ({ page }) => {
  test.setTimeout(180_000);
  await studioApp(page);
  await page.goto(game('cricket'));
  await ready(page);
  await expect(page.getByTestId('show-say')).toHaveText('Ask at the desk to play');
  await expect(page.getByTestId('studio-name')).toHaveText('Marina Motion Studio');
  await person(page, 'standing');
  await page.waitForTimeout(700);
  await person(page, 'hand up');
  await page.waitForTimeout(4000);
  await phase(page, 'ready');
  await expect(page.getByTestId('cricket-start')).toHaveCount(0);

  await page.evaluate(() => {
    const key = 'motionplay.exhibition.v1';
    const kept = JSON.parse(localStorage.getItem(key)!) as object;
    localStorage.setItem(key, JSON.stringify({ ...kept, freePlay: true }));
  });
  await page.reload();
  await ready(page);
  await play(page);
  // A session from the desk takes over at once: the one who tried it has had their turn.
  await begin(page, 'Anu', 1);
  await stage(page, 'welcome');
  await expect(page.getByTestId('studio-welcome')).toContainText('Welcome, Anu!');
  await phase(page, 'ready');
});

test('a paid minute over two games, a lost player and a reload', async ({ page }) => {
  test.setTimeout(480_000);
  await studioApp(page);
  await page.goto(game('cricket'));
  await ready(page);
  await person(page, 'nobody');
  await order(page, { do: 'queue_add', alias: 'Ravi', packageId: 'm1' });
  await begin(page, 'Anu', 1, 'Happy birthday, Anu!');
  await expect(page.getByTestId('studio-greeting')).toHaveText('Happy birthday, Anu!');
  await choose(page, 'cricket');
  await expect(page.getByTestId('studio-alias')).toHaveText('Anu');
  await expect(time(page)).toContainText('1:00');

  await play(page);
  await page.waitForTimeout(6000);
  // Out of the picture: the round waits, and so does the time.
  await person(page, 'nobody');
  await phase(page, 'paused');
  await expect(time(page)).toContainText('Your time stands still');
  await page.waitForTimeout(2500);
  const before = await played(page);
  expect(before).toBeGreaterThan(3000);
  await page.waitForTimeout(4000);
  expect(await played(page)).toBe(before);
  await person(page, 'standing');
  await phase(page, 'playing');
  await page.waitForTimeout(3000);

  // Another game from the menu: the same time, the same player.
  await page.getByRole('button', { name: 'Game controls' }).click();
  await page.getByTestId('studio-other-menu').click();
  await stage(page, 'choose');
  const atChange = await played(page);
  await page.getByTestId('choose-dance-twin').click();
  await expect(page.getByTestId('playground')).toHaveAttribute('data-game', 'dance-twin');
  await ready(page);
  await stage(page, 'play');
  await play(page);
  await page.waitForTimeout(5000);
  await page.reload();
  await ready(page);
  await stage(page, 'play');
  await expect(page.getByTestId('studio-alias')).toHaveText('Anu');
  await expect.poll(() => played(page)).toBeGreaterThan(atChange + 2000);
  await expect(page.getByTestId('studio-welcome')).toHaveCount(0);

  // The time is over in the middle of a round: it goes on to its own end, and nothing new begins.
  await playOver(page);
  await expect(page.getByTestId('show-say')).toContainText('Your time is up');
  await phase(page, 'playing'); // not cut
  await person(page, 'standing');
  await phase(page, 'finished', 120_000);
  await stage(page, 'done', 20_000);
  await expect(page.getByTestId('studio-done')).toContainText('Thank you, Anu!');
  await expect(page.getByTestId('studio-more')).toBeVisible();
  const moments = page.getByTestId('studio-moments');
  await expect(moments.locator('[data-game=dance-twin]')).toContainText(/\d+/);
  await expect(page.getByTestId('show-say')).toHaveText('Next: Ravi');

  const told = await trail(page);
  for (const kind of [
    'session_created',
    'session_started',
    'interruption',
    'session_paused:player_lost',
    'session_resumed:player_lost',
    'round_played',
  ])
    expect(told, kind).toContain(kind);
});

test('more time on the thank-you screen goes on at once, and then the next one comes', async ({
  page,
}) => {
  test.setTimeout(420_000);
  await studioApp(page, { studio: { games: ['dance-twin'] } });
  await page.goto(game('dance-twin'));
  await ready(page);
  await order(page, { do: 'queue_add', alias: 'Ravi', packageId: 'm1' });
  await begin(page, 'Anu', 1);
  await page.getByTestId('studio-begin').click();
  await stage(page, 'play'); // one game only: nothing to choose
  await play(page);
  await phase(page, 'finished', 90_000);
  await expect(page.getByTestId('show-say')).toHaveText('Next: Ravi');
  await person(page, 'standing');
  await play(page);
  await stage(page, 'done', 120_000);
  await order(page, { do: 'extend', minutes: 1, reason: 'a present' });
  await stage(page, 'play');
  await expect(time(page)).toContainText('1:00');
  await play(page);
  await page.waitForTimeout(3000);
  expect(await played(page)).toBeGreaterThan(60_000);

  // The operator ends it and calls the next one: nothing of Anu is left.
  await order(page, { do: 'end', reason: '' });
  await stage(page, 'done');
  await expect(page.getByTestId('studio-more')).toHaveCount(0);
  const { queue } = await station(page);
  await order(page, {
    do: 'start',
    packageId: 'm1',
    alias: '',
    queueId: queue[0]!.id,
    pay: { how: 'later' },
  });
  await stage(page, 'welcome');
  await expect(page.getByTestId('studio-welcome')).toContainText('Welcome, Ravi!');
  await expect(time(page)).toContainText('1:00');
  await phase(page, 'ready');
  const now = await station(page);
  expect(now.queue).toEqual([]);
  expect(now.session).toMatchObject({ alias: 'Ravi', playedMs: 0, unpaid: true });
});

test('an emergency stops everything until the staff go on; a new player keeps the time', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await studioApp(page);
  await page.goto(game('cricket'));
  await ready(page);
  await begin(page, 'Anu', 10);
  await choose(page, 'cricket');
  await play(page);
  await page.waitForTimeout(3000);
  await page.getByRole('button', { name: 'Game controls' }).click();
  await page.getByTestId('studio-stop').click();
  await expect(page.getByTestId('studio-emergency')).toBeVisible();
  await phase(page, 'paused');
  const before = await played(page);
  // No key and no hand goes on here.
  for (const key of ['p', 'Enter', 'MediaPlayPause', 'ArrowDown']) await page.keyboard.press(key);
  await person(page, 'hand up');
  await page.waitForTimeout(3000);
  await expect(page).toHaveURL(/\/(play\/cricket|studio)/);
  await page.goto(game('cricket')); // not even a reload
  await ready(page);
  await expect(page.getByTestId('studio-emergency')).toBeVisible();
  expect((await station(page)).emergency).toBe(true);

  await order(page, { do: 'resume' });
  await expect(page.getByTestId('studio-emergency')).toHaveCount(0);
  expect(Math.abs((await played(page)) - before)).toBeLessThan(2500);
  await play(page);
  await page.waitForTimeout(2000);
  const kept = await played(page);
  await order(page, { do: 'change_player' });
  await phase(page, 'ready');
  await stage(page, 'play');
  expect(await played(page)).toBeGreaterThanOrEqual(kept);
  await expect(page.getByTestId('studio-alias')).toHaveText('Anu');
  await order(page, { do: 'change_game', game: 'dance-twin' });
  await expect(page.getByTestId('playground')).toHaveAttribute('data-game', 'dance-twin');
  await ready(page);
  await order(page, { do: 'reset_station' });
  await ready(page);
  await stage(page, 'play');
  expect(await played(page)).toBeGreaterThanOrEqual(kept);
});

test.describe('with a remote or a raised hand only', () => {
  test('welcome, easier rules, choice, pause and another game', async ({ page }) => {
    test.setTimeout(240_000);
    await studioApp(page, { studio: { games: ['cricket', 'dance-twin', 'skybound'] } });
    await page.goto(game('cricket'));
    await ready(page);
    await begin(page, '', 10);
    const at = (id: string) => expect.poll(() => focused(page), { timeout: 15_000 }).toBe(id);
    await at('studio-begin');
    await page.keyboard.press('Enter');
    await at('choose-cricket');
    await page.keyboard.press('ArrowLeft'); // it is the last card
    const second = (await focused(page))!;
    expect(second).toMatch(/^choose-(skybound|dance-twin)$/);
    await page.keyboard.press('ArrowDown');
    await expect.poll(() => focused(page)).toMatch(/^comfort-/);
    while ((await focused(page)) !== 'comfort-seated') await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    // Six Ball Challenge is played standing: it is not offered now.
    await expect(page.getByTestId('choose-cricket')).toHaveCount(0);
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => focused(page)).toMatch(/^choose-/);

    // A raised hand takes the bright card.
    await person(page, 'standing');
    await page.waitForTimeout(800);
    await person(page, 'hand up');
    await stage(page, 'play');
    await expect(page.getByTestId('playground')).toHaveAttribute(
      'data-game',
      /skybound|dance-twin/,
    );
    await ready(page);
    await play(page);
    await page.keyboard.press('MediaPlayPause');
    await at('studio-go-on');
    await page.waitForTimeout(600); // the game tells the desk a few times a second
    const before = await played(page);
    await page.waitForTimeout(3000);
    expect(await played(page)).toBe(before);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('studio-paused')).toHaveCount(0);
    await phase(page, 'playing');
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('studio-paused')).toHaveCount(0);
  });
});
