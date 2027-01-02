import { expect, type Page } from '@playwright/test';
import { test } from './helpers/small';
import { CODE, FakeAccounts } from './helpers/accounts';
import { ears, pretendEars, say } from './helpers/ears';

/**
 * MoveNWow Connect in a browser: voice control with a microphone that is only pretended, and
 * feedback with a server that is only pretended. What a real recogniser makes of a real voice is a
 * test for real devices (docs/movenwow-connect/PHYSICAL_DEVICE_TEST_REPORT.md).
 */
const card = (page: Page) => page.getByTestId('moti-card');
const session = (page: Page) => page.getByTestId('playground');

test('nobody listens until it is switched on, and the switch says what it means', async ({
  page,
}) => {
  await pretendEars(page, false);
  await page.goto('/');
  await expect(page.getByTestId('play-button')).toBeVisible();
  await page.keyboard.press('v');
  await expect(page.getByTestId('talk-chip')).toHaveCount(0);
  expect(await ears(page, (e) => e.opened)).toBe(0);
  await page.goto('/settings');
  await page.getByTestId('settings-tab-moti').click();
  const row = page.getByTestId('voice-control');
  await expect(row).toContainText('send the sound to their maker');
  await row.getByRole('button', { name: 'On', exact: true }).click();
  await page.getByTestId('voice-ta').click();
  expect(await ears(page, (e) => e.opened)).toBe(0); // switching it on opens nothing either
  await page.getByTestId('voice-try').click();
  await expect(page.getByTestId('mic-open')).toBeVisible();
  expect(await ears(page, (e) => e.lang)).toBe('ta-IN');
  await say(page, 'உதவி');
  await expect(page.getByTestId('moti-words')).toContainText('Next game');
  await row.getByRole('button', { name: 'Off', exact: true }).click();
  await expect(card(page)).toHaveCount(0);
  await page.keyboard.press('v');
  await page.waitForTimeout(300);
  expect(await ears(page, (e) => [e.open, e.opened])).toEqual([0, 1]);
});

test('from the menu into a game, all by voice, in English and Tamil', async ({ page }) => {
  await pretendEars(page);
  await page.goto('/');
  await page.getByTestId('talk-chip').click();
  await expect(page.getByTestId('mic-open')).toBeVisible();
  await say(page, 'next game');
  await expect(page.getByTestId('moti-words')).toBeVisible();
  await expect.poll(() => ears(page, (e) => e.open)).toBe(0);
  // Something the television said.
  await page.keyboard.press('v');
  await say(page, 'and now the weather for tomorrow');
  await expect(page.getByTestId('moti-words')).toContainText("didn't catch");
  await expect(page).toHaveURL(/\/$/);
  await page.keyboard.press('v'); // while he speaks: he makes room
  await expect(page.getByTestId('mic-open')).toBeVisible();
  await page.keyboard.press('v'); // while he listens: he stops
  await expect(card(page)).toHaveCount(0);
  await page.keyboard.press('v');
  await say(page, 'cricket or wall volley');
  await page.getByTestId('moti-option-1').click();
  await expect(page).toHaveURL(/wall-volley/);
  await page.keyboard.press('v');
  await say(page, 'மோதி, கிரிக்கெட் விளையாடலாம்');
  await expect(page).toHaveURL(/cricket/);
  await expect(card(page)).toHaveCount(0, { timeout: 10_000 }); // he goes by himself
  await page.keyboard.press('v');
  await say(page, 'Home போ');
  await expect(page.getByTestId('home')).toBeVisible();
});

test('a round: pause, go on, and a question before it is lost', async ({ page }) => {
  test.setTimeout(150_000);
  await pretendEars(page);
  await page.goto('/play/wall-volley?source=keyboard&renderer=webgl&e2e=1');
  await expect(session(page)).toHaveAttribute('data-session', 'ready', { timeout: 60_000 });
  await expect(page.locator('.game-cover')).toHaveCount(0, { timeout: 60_000 });
  await page.keyboard.press('v');
  await say(page, 'start game');
  await expect(session(page)).toHaveAttribute('data-session', 'playing', { timeout: 40_000 });
  await page.keyboard.press('v');
  await say(page, 'pause');
  await expect(session(page)).toHaveAttribute('data-session', 'paused');
  await expect(page.getByTestId('moti-words')).toContainText('Game paused');
  await page.keyboard.press('Escape');
  await page.keyboard.press('v');
  await say(page, 'go home');
  await expect(card(page)).toHaveAttribute('data-stage', 'confirming');
  await expect(page.getByTestId('moti-no')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('moti-words')).toContainText('we go on');
  await expect(session(page)).toHaveAttribute('data-session', 'paused');
  await page.keyboard.press('Escape');
  await page.keyboard.press('v');
  await say(page, 'continue');
  await expect(session(page)).toHaveAttribute('data-session', 'playing', { timeout: 40_000 });
  await page.keyboard.press('v');
  await say(page, 'go home');
  await expect(card(page)).toHaveAttribute('data-stage', 'confirming');
  await say(page, 'yes');
  await expect(page.getByTestId('home')).toBeVisible();
});

test('a microphone that is not allowed is not asked again and again', async ({ page }) => {
  await pretendEars(page);
  await page.goto('/');
  await ears(page, (e) => void (e.error = 'not-allowed'));
  await page.getByTestId('talk-chip').click();
  await expect(page.getByTestId('moti-words')).toContainText('not allowed');
  await expect(card(page)).toHaveCount(0, { timeout: 12_000 });
  expect(await ears(page, (e) => [e.open, e.opened])).toEqual([0, 1]);
});

test('nobody is listened to in an exhibition', async ({ page }) => {
  await pretendEars(page);
  await page.addInitScript(() =>
    localStorage.setItem('motionplay.exhibition.v1', JSON.stringify({ on: true })),
  );
  await page.goto('/');
  await expect(page.getByTestId('home')).toBeVisible();
  await expect(page.getByTestId('exhibition-link')).toHaveClass(/on/);
  await expect(page.getByTestId('talk-chip')).toHaveCount(0);
  await page.keyboard.press('v');
  await page.waitForTimeout(300);
  expect(await ears(page, (e) => e.opened)).toBe(0);
});

// ---- Feedback

/** As after some finished rounds of earlier visits. */
async function playedBefore(page: Page, rounds: number, askedAt = 0): Promise<void> {
  await page.evaluate(
    ([rounds, askedAt]) =>
      localStorage.setItem('motionplay.account.prompt.v1', JSON.stringify({ rounds, askedAt })),
    [rounds, askedAt] as const,
  );
}
const sentTo = (server: FakeAccounts) =>
  server.asked.filter((a) => a.path === '/feedback').map((a) => a.body);

test('without a server for it there is no feedback page', async ({ page }) => {
  await page.goto('/feedback');
  await expect(page.getByTestId('feedback-page')).toHaveCount(0);
});

test('a problem goes to us without an account, with what they ticked and nothing else', async ({
  page,
}) => {
  const server = await new FakeAccounts().browser(page);
  await page.goto('/settings');
  await page.getByTestId('settings-feedback').click();
  await expect(page.getByTestId('feedback-page')).toBeVisible();
  await page.getByTestId('feedback-send').click();
  await expect(page.getByRole('alert')).toContainText('a few words first');
  await page.getByTestId('about-camera').click();
  await page.getByTestId('feedback-words').fill('It stays black');
  await page.getByTestId('feedback-send').click();
  await expect(page.getByTestId('feedback-sent')).toBeVisible();
  const { id, ...rest } = sentTo(server)[0]!;
  expect(id).toBeTruthy();
  expect(rest).toEqual({ kind: 'problem', category: 'camera', words: 'It stays black' });
  // Without internet it waits, and goes by itself.
  server.offline = true;
  await page.getByTestId('feedback-another').click();
  await page.getByTestId('feedback-words').fill('Second');
  await page.getByTestId('feedback-facts').getByRole('button', { name: 'Yes' }).click();
  await page.getByTestId('feedback-send').click();
  await expect(page.getByTestId('feedback-sent')).toContainText('as soon as there is internet');
  const last = sentTo(server).at(-1)!;
  expect(Object.keys(last['details'] as object)).toEqual(
    expect.arrayContaining(['width', 'height']),
  );
  expect(JSON.stringify(last)).not.toMatch(/mozilla|token|@/i);
});

test('answers stand in the app for whoever signed in', async ({ page }) => {
  const server = await new FakeAccounts().browser(page);
  const id = '66666666-6666-4666-8666-666666666666';
  server.messages = [
    {
      id,
      kind: 'problem',
      category: 'camera',
      game: null,
      rating: null,
      words: 'It stays black',
      state: 'working',
      unread: true,
      at: '2027-01-01T10:00:00Z',
      changedAt: '2027-01-01T11:00:00Z',
      answers: [{ by: 'team', words: 'Please allow the camera.', at: '2027-01-01T11:00:00Z' }],
    },
  ];
  await page.goto('/account/sign-in');
  await page.getByTestId('address-field').fill('family@example.org');
  await page.getByTestId('with-email').click();
  await page.getByTestId('code-field').fill(CODE);
  await expect(page.getByTestId('players')).toBeVisible();
  await page.goto('/feedback');
  await page.getByTestId('feedback-tab-mine').click();
  await expect(page.getByTestId('feedback-tab-mine')).toContainText('(1)');
  await page.getByTestId(`message-${id}`).click();
  await expect(page.getByTestId('feedback-thread')).toContainText('Please allow the camera.');
});

test('the menu asks about a WOW moment after a game, and "Maybe later" is an answer', async ({
  page,
}) => {
  test.setTimeout(270_000);
  const server = await new FakeAccounts().browser(page);
  await page.goto('/');
  await expect(page.getByTestId('account-chip')).toBeVisible();
  // Enough rounds on other days, but nobody has played in this visit.
  await playedBefore(page, 5);
  await page.reload();
  await expect(page.getByTestId('account-chip')).toBeVisible();
  await expect(page.getByTestId('wow-card')).toHaveCount(0);
  // The page is the same one all the time: a visit.
  const round = async (): Promise<void> => {
    await page.evaluate(() => {
      const { state } = history;
      history.pushState(state, '', '/play/skybound?source=keyboard&renderer=webgl');
      dispatchEvent(new PopStateEvent('popstate', { state }));
    });
    await expect(page.locator('.sb')).toHaveAttribute('data-state', 'ready', { timeout: 60_000 });
    expect(await page.getByTestId('wow-card').count()).toBe(0);
    await page.keyboard.press('Enter');
    await expect(session(page)).toHaveAttribute('data-session', 'finished', { timeout: 90_000 });
    await page.getByTestId('back-button').evaluate((b) => (b as HTMLElement).click());
    await expect(page.getByTestId('home')).toBeVisible();
  };
  await page.evaluate(() => localStorage.setItem('motionplay.graphics.v1', '{"mode":"tv"}'));
  await round();
  // One thing at a time: the question about figures has the first turn.
  await page.getByTestId('usage-no').click();
  await expect(page.getByTestId('wow-card')).toHaveCount(0);
  await page.getByTestId('settings-link').click();
  await page.getByTestId('settings-done').click();
  const wow = page.getByTestId('wow-card');
  await expect(wow).toContainText('Did you have a WOW moment?');
  await expect(page.getByTestId('play-button')).toBeFocused(); // the games stay first
  await page.getByTestId('wow-later').click();
  await expect(wow).toHaveCount(0);
  expect(sentTo(server)).toEqual([]);
  await page.getByTestId('settings-link').click();
  await page.getByTestId('settings-done').click();
  await expect(page.getByTestId('account-chip')).toBeVisible();
  await expect(wow).toHaveCount(0);
  // A week later, one press is the whole answer.
  await playedBefore(page, 6, Date.now() - 8 * 86_400_000);
  await round();
  await page.getByTestId('wow-5').click();
  await expect(page.getByTestId('wow-thanks')).toBeVisible();
  await expect.poll(() => sentTo(server).length).toBe(1);
  expect(sentTo(server)[0]).toMatchObject({ kind: 'rating', rating: 5, game: 'skybound' });
});
