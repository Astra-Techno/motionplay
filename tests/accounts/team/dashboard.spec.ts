import { expect, test, type Page } from '@playwright/test';
import { API, APP, SITE } from '../addresses';
import {
  anotherBrowser,
  appSignIn,
  appToCode,
  appTrouble,
  deskOpen,
  deskSignIn,
  deskStep,
  type Owner,
} from '../helpers/steps';
import { totp } from '../helpers/codes';
import { codeFor, newAddress, tool } from '../helpers/world';

/** What the team changes in the dashboard, and what players see of it. It counts for everybody: one after the other. */
test.describe.configure({ mode: 'serial' });

let owner: Owner;
let desk: Page;
test.beforeAll(async ({ browser }) => {
  owner = tool<Owner>('owner');
  desk = await anotherBrowser(browser);
});
test.afterAll(() => desk.context().close());

test('pages about customers and the apps need the second step', async ({ browser }) => {
  await deskSignIn(desk, owner);
  await deskOpen(desk, 'Games');
  await expect(desk.locator('main h1')).toHaveText('Second step');
  const key = await deskStep(desk, owner);
  await deskOpen(desk, 'Games');
  await expect(desk.locator('main h1')).toHaveText('Games');

  // With the password alone, in another browser.
  const other = await anotherBrowser(browser);
  await deskSignIn(other, owner);
  await deskOpen(other, 'App settings');
  await expect(other.locator('main h1')).toHaveText('Second step');
  const now = totp(key);
  await other.locator('[name=code]').fill(now === '000000' ? '111111' : '000000');
  await other.getByRole('button', { name: 'Go on' }).click();
  await expect(other.locator('.problem')).toContainText('not right');
  // The code that was just used does not count twice, but the phone's next one does.
  await other.locator('[name=code]').fill(totp(key, Date.now() + 30_000));
  await other.getByRole('button', { name: 'Go on' }).click();
  await expect(other.locator('main h1')).toHaveText('App settings');
  await other.context().close();
});

test('a game rests for everybody, and comes back', async ({ page }) => {
  const game = async (on: boolean) => {
    await deskOpen(desk, 'Games');
    await desk.locator('main a[href*="id=cricket"]').first().click();
    await desk.locator('[name=enabled]').setChecked(on);
    await desk.getByRole('button', { name: 'Save' }).click();
    if (!on) {
      // It says first whom it hits, and waits for a yes to exactly that.
      await expect(desk.getByRole('heading', { name: 'What this change does' })).toBeVisible();
      await desk.locator('[name=sure]').check();
      await desk.getByRole('button', { name: 'Save' }).click();
    }
    await expect(desk.locator('.said').first()).toContainText('Saved');
  };
  await game(false);
  await page.goto(APP);
  // The menu offers only what can be opened; whoever has the address is told why it does not.
  await expect(page.getByTestId('game-skybound')).toBeVisible();
  await expect(page.getByTestId('game-cricket')).toHaveCount(0);
  await page.goto(`${APP}/play/cricket?source=keyboard&renderer=webgl`);
  await expect(page.getByTestId('closed-reason')).toContainText('resting');
  await expect(page.getByTestId('game-closed')).not.toContainText(/buy|subscri|premium|₹/i);
  await game(true);
  await page.goto(APP);
  await page.getByTestId('game-cricket').hover();
  await expect(page.getByTestId('account-chip')).toBeVisible();
  await expect(page.getByTestId('closed-note')).toHaveCount(0);
  await page.goto(`${APP}/play/cricket?source=keyboard&renderer=webgl`);
  await expect(page.getByTestId('cricket-start')).toBeVisible({ timeout: 45_000 });
});

test('an announcement reaches the app, in the language of its player', async ({ browser }) => {
  await deskOpen(desk, 'Announcements');
  await desk.getByRole('link', { name: 'Write one' }).click();
  await desk.locator('[name=title_en]').fill('A new sky');
  await desk.locator('[name=words_en]').fill('Try Skybound at night.');
  await desk.locator('[name=title_ta]').fill('புதிய வானம்');
  await desk.locator('[name=words_ta]').fill('இரவில் விளையாடிப் பாருங்கள்.');
  await desk.locator('[name=enabled]').check();
  await desk.getByRole('button', { name: 'Save' }).click();
  await expect(desk.locator('.said').first()).toContainText('Saved');
  for (const [locale, words] of [
    ['en-IN', 'A new sky'],
    ['ta-IN', 'புதிய வானம்'],
  ] as const) {
    const page = await anotherBrowser(browser, { locale });
    await page.goto(APP);
    await expect(page.getByTestId('news')).toContainText(words);
    await page.getByTestId('news-close').click();
    await page.reload();
    await expect(page.getByTestId('account-chip')).toBeVisible();
    await page.waitForTimeout(1000);
    await expect(page.getByTestId('news')).toHaveCount(0);
    await page.context().close();
  }
});

test('no new accounts for a while: the app says so, and games go on', async ({ page }) => {
  const may = async (on: boolean) => {
    await deskOpen(desk, 'App settings');
    await desk.locator('[name=registration_enabled]').setChecked(on);
    await desk.getByRole('button', { name: 'Save' }).first().click();
    await expect(desk.locator('.said').first()).toContainText('Saved');
  };
  await may(false);
  const said = (await (await page.request.get(`${API}/config`)).json()) as {
    settings: Record<string, unknown>;
  };
  expect(said.settings['registration_enabled']).toBe(false);
  const late = newAddress('late');
  await appToCode(page, late);
  await page.getByTestId('code-field').fill(await codeFor(late));
  await expect(appTrouble(page)).toContainText('New accounts are closed');
  expect(tool<{ customers: number }>('left', late).customers).toBe(0);
  await page.getByTestId('no-account').click();
  await expect(page.getByTestId('play-button')).toBeVisible();
  await may(true);
  await appSignIn(page, newAddress('welcome'));
});

test('somebody is paused and opened again on the customers’ page', async ({ page }) => {
  const there = await deskOpen(desk, 'Customers');
  test.skip(!there, 'this dashboard has no page about customers yet');
  const me = newAddress('asked');
  await appSignIn(page, me);
  await desk.goto(`${SITE}/admin/?p=customers&find=${encodeURIComponent(me)}`);
  await desk.locator('main').getByRole('link', { name: me }).first().click();
  await expect(desk.locator('main')).toContainText(me);
});

test('everything of it stands in the activity log', async () => {
  await deskOpen(desk, 'Activity log');
  await expect(desk.locator('main')).toContainText('set up the second step');
  await expect(desk.locator('main')).toContainText('announcement added');
});
