import { expect, test, type Page } from '@playwright/test';
import { playDesk, startTv, type PlayDesk, type StandInTv } from '../unit/helpers/consoleTv.mjs';

/**
 * The operator's page on a small phone, against a stand-in for the TV that speaks the same protocol
 * (tests/unit/helpers/consoleTv.mjs; ConsoleTest.java holds the real server to the same messages).
 */
test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, permissions: [] });

let tv: StandInTv;
let desk: PlayDesk;
test.beforeEach(async () => {
  desk = playDesk();
  tv = await startTv({ desk: desk.answer });
});
test.afterEach(() => tv.close());

const press = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).click();

async function pair(page: Page, to = tv): Promise<void> {
  await page.goto(to.codeUrl());
  await page.getByLabel('Name of this phone').fill('Anu’s phone');
  await press(page, 'Pair this phone');
  await expect(page.getByRole('textbox', { name: 'PIN' })).toBeFocused();
}
async function signIn(page: Page): Promise<void> {
  await page.getByRole('textbox', { name: 'PIN' }).fill('4711');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Anu: sign out' })).toBeVisible();
}
/** Nothing sticks out to the side, and the stop is on the screen and on top. */
async function fits(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const stop = await page.locator('#stop').boundingBox();
  expect(stop!.y + stop!.height).toBeLessThanOrEqual(640);
  const onTop = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x!, y!)?.id,
    [stop!.x + stop!.width / 2, stop!.y + stop!.height / 2],
  );
  expect(onTop).toBe('stop');
}

test('from the code to a paid session, more time, a break and the end', async ({ page }) => {
  await pair(page);
  expect(page.url(), 'the secret leaves the address at once').toBe(tv.url);
  await page.getByRole('textbox', { name: 'PIN' }).fill('1111');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Not right');
  await fits(page);
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Free' })).toBeVisible();

  await press(page, 'Start a session');
  await press(page, /^20 minutes/);
  await page.getByRole('textbox', { name: 'Nickname' }).fill('Kavi');
  await press(page, 'Next');
  await expect(page.getByText('₹180')).toBeVisible();
  await fits(page);
  await press(page, 'UPI');
  await expect(page.getByRole('heading', { name: 'Kavi' })).toBeVisible();
  await expect(page.locator('[data-clock]')).toHaveText(/^(20:00|19:5\d)$/);
  expect(desk.done[0]).toEqual({
    do: 'start',
    packageId: 'm20',
    alias: 'Kavi',
    pay: { how: 'paid', method: 'upi', reference: '' },
  });
  await fits(page);

  await press(page, '+10 min');
  await press(page, /^10 minutes, for nothing/);
  await press(page, 'Waited too long');
  await expect(page.locator('[data-clock]')).toHaveText(/^(30:00|29:\d\d)$/);
  await press(page, 'Pause');
  await expect(page.getByText('Paused: you stopped it')).toBeVisible();
  await press(page, 'Go on');
  await press(page, 'Change game');
  await press(page, /^Skybound/);
  await expect(page.locator('.game')).toHaveText('Skybound');
  await press(page, 'End session…');
  await press(page, 'They stop here');
  await expect(page.getByRole('heading', { name: 'Free' })).toBeVisible();

  // No PIN and no money of the day is kept on the phone.
  const kept = await page.evaluate(() => JSON.stringify(localStorage));
  // As a word of its own: the keys and the port are chance, and may hold the same figures.
  expect(kept).not.toMatch(/(?<![\w-])(4711|180)(?![\w-])|Kavi/);
  // Nothing of it could be read on the way.
  expect(JSON.stringify(tv.log)).not.toMatch(/4711|Kavi|start/);
});

test('the queue, and a guest who pays nothing', async ({ page }) => {
  await pair(page);
  await signIn(page);
  for (const name of ['Kavi', 'Mani']) {
    await press(page, 'Add');
    await page.getByRole('textbox', { name: 'Nickname' }).fill(name);
    await press(page, 'Next');
    await press(page, 'Not decided yet');
    await expect(page.getByRole('button', { name })).toBeVisible();
  }
  await press(page, 'Mani');
  await press(page, 'Start now');
  await press(page, /^10 minutes/);
  await press(page, 'For nothing…');
  await press(page, 'A guest of the house');
  await expect(page.getByRole('heading', { name: 'Mani' })).toBeVisible();
  expect(desk.done.at(-1)).toMatchObject({
    queueId: 'q1',
    pay: { how: 'free', reason: 'A guest of the house' },
  });
  await expect(page.getByRole('heading', { name: 'Queue (1)' })).toBeVisible();
});

test('stops everything without a PIN and over any question; going on needs one', async ({
  page,
}) => {
  await pair(page); // the question for the PIN is open
  await press(page, 'Stop everything');
  await expect(page.getByRole('heading', { name: 'Everything is stopped' })).toBeVisible();
  expect(desk.emergency).toBe(true);
  await press(page, 'Go on after the stop…');
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Free' })).toBeVisible();
  expect(desk.emergency).toBe(false);
});

test('a bad Wi-Fi: a command counts once, and a stop is not undone by an older one', async ({
  page,
}) => {
  await pair(page);
  await signIn(page);
  // The TV does it, but its answer gets lost.
  let lost = 0;
  await page.route('**/m', async (route) => {
    if (desk.session || lost) return route.fallback();
    const response = await route.fetch();
    if (!desk.session) return route.fulfill({ response });
    lost++;
    return route.abort();
  });
  await press(page, 'Start a session');
  await press(page, /^Free demonstration/);
  await press(page, 'Without a name');
  await expect(page.getByRole('heading', { name: 'No name' })).toBeVisible();
  expect([lost, desk.done.length]).toEqual([1, 1]);

  // "Pause" hangs; the stop goes past it, and the late one changes nothing.
  await page.unrouteAll();
  let hang: (() => void) | null = null;
  await page.route('**/m', async (route) => {
    if (hang || desk.emergency) return route.fallback();
    await new Promise<void>((go) => (hang = go));
    await route.abort().catch(() => undefined);
  });
  await press(page, 'Pause');
  await expect.poll(() => hang !== null).toBe(true);
  await press(page, 'Stop everything');
  await expect(page.locator('#stop')).toHaveText('Go on after the stop…');
  expect(desk.done.map((c) => c['do'])).toEqual(['start', 'emergency']);
  hang!();
  await page.waitForTimeout(1500);
  expect(desk.done.map((c) => c['do'])).toEqual(['start', 'emergency']);
});

test('says when the TV is gone, when its clock is wrong, and when the pairing ended', async ({
  page,
}) => {
  tv.clock = 9 * 3_600_000;
  await pair(page);
  await signIn(page);
  tv.clock = -3_600_000; // the TV got the right time from the internet
  await expect(page.getByRole('heading', { name: 'Free' })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.locator('.trouble')).toHaveCount(0);
  tv.trouble = 'offline';
  await expect(page.locator('.trouble')).toContainText('does not answer', { timeout: 10_000 });
  await expect(page.locator('.now')).toHaveAttribute('data-old', ''); // and can't be pressed
  await press(page, 'Stop everything');
  await expect(page.locator('#toast')).toContainText('did not hear the stop', { timeout: 20_000 });
  tv.trouble = '';
  await expect(page.locator('.trouble')).toHaveCount(0);
  for (const phone of tv.phones.values()) phone.ended = true; // ended at the desk
  await expect(page.locator('.trouble')).toContainText('has ended');
  await press(page, 'Take this TV off my list');
  await expect(page.getByText('This phone is not paired')).toBeVisible();
});

test('two TVs in one list', async ({ page }) => {
  const second = playDesk({ name: 'Station 2' });
  const other = await startTv({ desk: second.answer, name: 'Station 2' });
  try {
    await pair(page, other);
    await signIn(page);
    await pair(page);
    await signIn(page);
    await page.goto(other.url);
    await page.getByText('This phone', { exact: true }).click();
    await press(page, 'Show it in another TV’s page…');
    await page.getByLabel('Number of the other TV').fill(new URL(tv.url).host);
    await press(page, 'Show it there');
    await expect(page).toHaveURL(tv.url);
    await press(page, 'Add it');
    const tabs = page.getByRole('navigation').getByRole('button');
    await expect(tabs).toHaveCount(2);
    await fits(page);
    // The list shows both, and a command goes to the one that is open.
    await press(page, 'Stop Station 2');
    await expect.poll(() => second.emergency).toBe(true);
    expect(desk.emergency).toBe(false);
    await expect(tabs.nth(1)).toContainText('STOPPED');
    await tabs.nth(0).click();
    await expect(page.locator('#stop')).toHaveText('Stop Station 1');
  } finally {
    await other.close();
  }
});

test('a used code and a page without a pairing say what to do', async ({ page }) => {
  await page.goto(tv.url);
  await expect(page.getByText('scan the code there')).toBeVisible();
  await expect(page.locator('#stop')).toBeHidden();
  const used = tv.codeUrl();
  await pair(page);
  await page.goto('about:blank');
  await page.goto(used);
  await press(page, 'Pair this phone');
  await expect(page.locator('#toast')).toContainText('used up or too old');
});
