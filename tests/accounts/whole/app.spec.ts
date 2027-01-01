import { expect, test, type Page } from '@playwright/test';
import { API, APP, GOOGLE } from '../addresses';
import { focused, walkAll } from '../../e2e/helpers/tv';
import { RealTvApp } from '../helpers/realApp';
import {
  anotherBrowser,
  appPlayer,
  appSignIn,
  appToCode,
  appTrouble,
  asGoogle,
  ask,
} from '../helpers/steps';
import { anotherCode, codeFor, mailsTo, newAddress, tool } from '../helpers/world';

/** The app with a real account server. It is another address than the server's, as online. */

interface Progress {
  readonly items: readonly {
    readonly game: string;
    readonly data: { readonly best?: Record<string, number> };
  }[];
}
const kept = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key);
const keep = (page: Page, key: string, value: number) =>
  page.evaluate(([k, v]) => localStorage.setItem(k!, v!), [key, String(value)]);
const RALLY = 'wallvolley.rally.v1';
const FAR = 'skybound.distance.v1';
const chip = (page: Page) => page.getByTestId('account-chip');

test('a code by e-mail opens an account, which is still there tomorrow', async ({
  page,
  context,
}) => {
  const me = newAddress('asha');
  await page.goto(APP);
  await expect(chip(page)).toHaveText('Sign in');
  await chip(page).click();
  await expect(page.getByTestId('all-free')).toBeVisible();
  await appToCode(page, me);
  const code = await codeFor(me);

  await page.getByTestId('code-field').fill(anotherCode(code));
  await expect(appTrouble(page)).toContainText('4 tries are left');
  await page.getByTestId('code-field').fill(code);
  await expect(page.getByTestId('players')).toBeVisible();
  await appPlayer(page, 'Anu', 'peacock');
  await expect(page.getByTestId('player-Anu')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('players-home').click();
  await expect(chip(page)).toHaveText('Anu');
  await page.reload();
  await expect(chip(page)).toHaveText('Anu');

  const { customer } = await ask<{ customer: Record<string, unknown> }>(context, '/account');
  expect(customer).toMatchObject({ email: me, providers: ['email'], analytics: null });
  // What signs somebody in lies where no script of any page reads it.
  const cookies = (await context.cookies(API)).filter((c) => c.name.includes('player-'));
  expect(cookies.map((c) => [c.httpOnly, c.sameSite])).toEqual([
    [true, 'Lax'],
    [true, 'Lax'],
  ]);
  const all = await page.evaluate(() => JSON.stringify({ ...localStorage }) + document.cookie);
  expect(all).not.toContain(me);
  for (const c of cookies) expect(all).not.toContain(c.value);
  await expect
    .poll(() => mailsTo(me).map((m) => m.subject))
    .toContainEqual(expect.stringMatching(/^Welcome to /));
});

test('a code that is too old, and too many wrong ones', async ({ page }) => {
  const me = newAddress('late');
  await appToCode(page, me);
  const code = await codeFor(me);
  tool('expire', me);
  await page.getByTestId('code-field').fill(code);
  await expect(appTrouble(page)).toContainText('run out');

  const other = newAddress('guess');
  await page.getByTestId('other-address').click();
  await page.getByTestId('address-field').fill(other);
  await page.getByTestId('with-email').click();
  const right = await codeFor(other);
  // After the last try there is nothing left to count: the words ask for a new code.
  for (const says of ['4 tries', '3 tries', '2 tries', 'One try', 'Please ask for a new one']) {
    await page.getByTestId('code-field').fill(anotherCode(right));
    await expect(appTrouble(page)).toContainText(says);
  }
  await page.getByTestId('code-field').fill(right);
  await expect(appTrouble(page)).toContainText('too often');
  expect(tool<{ customers: number }>('left', other).customers).toBe(0);
});

test.describe('with Google', () => {
  test('in, and the same account the next time', async ({ page, browser }) => {
    const me = newAddress('ravi', 'gmail.com');
    await page.goto(`${APP}/account/sign-in`);
    await page.getByTestId('with-google').click();
    await expect(page).toHaveURL(new RegExp(`^${GOOGLE}/auth\\?`));
    const sent = new URL(page.url()).searchParams;
    expect(sent.get('code_challenge_method')).toBe('S256');
    await asGoogle(page, me);
    await expect(page.getByTestId('players')).toBeVisible();
    expect(new URL(page.url()).hash).toBe('');
    const { customer } = await ask<{ customer: { id: string } }>(page.context(), '/account');
    expect(customer).toMatchObject({ email: me, providers: ['google'], name: 'Test Person' });

    const phone = await anotherBrowser(browser);
    await phone.goto(`${APP}/account/sign-in`);
    await phone.getByTestId('with-google').click();
    await asGoogle(phone, me);
    await expect(phone.getByTestId('players')).toBeVisible();
    const there = await ask<{ customer: { id: string } }>(phone.context(), '/account');
    expect(there.customer.id).toBe(customer.id);
  });

  test('stopped there: back in the app, and nobody is signed in', async ({ page }) => {
    await page.goto(`${APP}/account/sign-in`);
    await page.getByTestId('with-google').click();
    await page.locator('#stop').click();
    await expect(appTrouble(page)).toContainText('stopped');
    await page.getByTestId('no-account').click();
    await expect(chip(page)).toHaveText('Sign in');
  });

  test('an address that Google does not run needs one code, once', async ({ page, browser }) => {
    const me = newAddress('meena');
    await appSignIn(page, me);
    const other = await anotherBrowser(browser);
    await other.goto(`${APP}/account/sign-in`);
    await other.getByTestId('with-google').click();
    await asGoogle(other, me);
    await expect(other.getByTestId('sign-in')).toHaveAttribute('data-step', 'code');
    expect(other.url()).not.toContain('link=');
    await other.getByTestId('code-field').fill(await codeFor(me));
    await expect(other.getByTestId('players')).toBeVisible();
    const { customer } = await ask<{ customer: object }>(other.context(), '/account');
    expect(customer).toMatchObject({ providers: ['email', 'google'] });
  });
});

test('what a guest did goes along, and two browsers join what one player did', async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);
  const me = newAddress('kumar');
  await page.goto(APP);
  await expect(chip(page)).toBeVisible();
  await keep(page, RALLY, 12);
  await page.reload(); // as the next time that somebody opens the app
  await appSignIn(page, me);
  await appPlayer(page, 'Anu');
  await expect(page.getByTestId('progress-question')).toBeVisible();
  await page.getByTestId('give-Anu').click();
  const { items } = await ask<{ items: { id: string }[] }>(page.context(), '/profiles');
  const inCloud = async (p: Page) => {
    const got = await ask<Progress>(p.context(), `/progress?profile=${items[0]!.id}`);
    return Object.fromEntries(got.items.map((i) => [i.game, i.data.best ?? {}]));
  };
  await expect.poll(() => inCloud(page)).toMatchObject({ 'wall-volley': { rally: 12 } });

  const tv = await anotherBrowser(browser);
  await appSignIn(tv, me);
  await tv.getByTestId('player-Anu').click();
  await expect.poll(() => kept(tv, RALLY)).toBe('12');
  // Each goes on without the other: the longer rally here, the longer way there.
  await keep(tv, RALLY, 20);
  await keep(tv, FAR, 300);
  await keep(page, RALLY, 15);
  await page.goto(APP);
  await expect.poll(() => inCloud(page)).toMatchObject({ 'wall-volley': { rally: 15 } });
  await tv.goto(APP);
  const both = { 'wall-volley': { rally: 20 }, skybound: { distance: 300 } };
  await expect.poll(() => inCloud(tv)).toMatchObject(both);
  await page.reload();
  await expect.poll(() => kept(page, RALLY)).toBe('20');
  await expect.poll(() => kept(page, FAR)).toBe('300');
});

test('another device in the list, signed out from here', async ({ page, browser }) => {
  const me = newAddress('divya');
  await appSignIn(page, me);
  const phone = await anotherBrowser(browser);
  await appSignIn(phone, me);
  await page.goto(`${APP}/account/devices`);
  await expect(page.getByTestId('device')).toHaveCount(2);
  await expect(page.getByTestId('device').first()).toContainText('Chrome');
  const other = page.getByTestId('device').filter({ hasNotText: 'This device' });
  await expect(other).toHaveCount(1);
  await other.getByTestId('device-out').click();
  await other.getByTestId('device-out').click(); // asked once more
  await expect(page.getByTestId('device')).toHaveCount(1);

  await phone.goto(`${APP}/account/devices`);
  await expect(phone.getByTestId('sign-in')).toBeVisible();
  await expect(appTrouble(phone)).toContainText('from another one');
  await phone.getByTestId('no-account').click();
  await expect(phone.getByTestId('play-button')).toBeVisible();
  await expect(chip(page)).toHaveCount(0);
  await page.goto(APP);
  await expect(chip(page)).not.toHaveText('Sign in');
});

test('a start without internet: still signed in, and a game opens', async ({ page }) => {
  await appSignIn(page, newAddress('arun'));
  await appPlayer(page, 'Anu');
  await page.route(`${API}/**`, (r) => r.abort('internetdisconnected'));
  await page.goto(APP);
  await expect(chip(page)).toHaveText('Anu');
  await page.goto(`${APP}/play/cricket?source=keyboard&renderer=webgl`);
  await expect(page.getByTestId('cricket-start')).toBeVisible({ timeout: 45_000 });
  await page.goto(`${APP}/account/privacy`);
  await page.getByTestId('sign-out').click();
  await expect(page.getByTestId('privacy-trouble')).toContainText('can’t be reached');
  await page.unroute(`${API}/**`);
  await page.getByTestId('sign-out').click();
  await expect(page.getByTestId('sign-in')).toBeVisible();
});

test('a paused account: out at once, no way in, and back when it is opened again', async ({
  page,
}) => {
  const me = newAddress('paused');
  await appSignIn(page, me);
  tool('suspend', me);
  await page.goto(`${APP}/account/devices`);
  await expect(page.getByTestId('sign-in')).toBeVisible();
  await expect(appTrouble(page)).toContainText('paused');
  await appToCode(page, me);
  await page.getByTestId('code-field').fill(await codeFor(me));
  await expect(appTrouble(page)).toContainText('paused');
  // Playing is not the account's business.
  await page.goto(APP);
  await expect(page.getByTestId('play-button')).toBeVisible();
  tool('restore', me);
  await appSignIn(page, me);
  const subjects = mailsTo(me).map((m) => m.subject);
  expect(subjects.filter((s) => /is paused|is open again/.test(s)).length).toBeGreaterThan(0);
});

test('deleted with a code: nothing is left, and no other device is signed in', async ({
  page,
  browser,
}) => {
  const me = newAddress('gone');
  await appSignIn(page, me);
  await appPlayer(page, 'Anu');
  const phone = await anotherBrowser(browser);
  await appSignIn(phone, me);
  await page.goto(`${APP}/account/delete`);
  await expect(page.getByTestId('delete-send')).toHaveAttribute('aria-disabled', 'false');
  await page.getByTestId('delete-send').click();
  const code = await codeFor(me);
  await page.getByTestId('code-field').fill(anotherCode(code));
  await expect(page.getByTestId('delete-trouble')).toContainText('4 tries');
  expect(tool<{ customers: number }>('left', me).customers).toBe(1);
  await page.getByTestId('code-field').fill(code);
  await expect(page.getByTestId('sign-in')).toBeVisible();
  await expect(appTrouble(page)).toContainText('deleted');
  expect(tool('left', me)).toEqual({ customers: 0, identities: 0, challenges: 0 });
  await phone.goto(`${APP}/account/devices`);
  await expect(phone.getByTestId('sign-in')).toBeVisible();
});

/** The pad: 1 2 3 / 4 5 6 / 7 8 9 / empty 0 delete. Somebody looks where the ring is, and goes on from there. */
async function typeWithRemote(page: Page, code: string): Promise<void> {
  const place = (key: string): readonly [number, number] =>
    key === 'pad-0'
      ? [3, 1]
      : key === 'pad-delete'
        ? [3, 2]
        : [Math.floor((Number(key.slice(4)) - 1) / 3), (Number(key.slice(4)) - 1) % 3];
  for (const digit of code) {
    const [row, column] = place(`pad-${digit}`);
    for (let i = 0; i < 8; i++) {
      const at = (await focused(page)) ?? '';
      if (at === `pad-${digit}`) break;
      expect(at, 'the ring is on the pad').toMatch(/^pad-/);
      const [r, c] = place(at);
      const key =
        r !== row ? (r > row ? 'ArrowUp' : 'ArrowDown') : c > column ? 'ArrowLeft' : 'ArrowRight';
      await page.keyboard.press(key);
    }
    expect(await focused(page)).toBe(`pad-${digit}`);
    await page.keyboard.press('Enter');
  }
}

test('on a TV: the app’s own part signs in, and only a remote is needed', async ({ browser }) => {
  const me = newAddress('sofa');
  const page = await anotherBrowser(browser, {
    viewport: { width: 960, height: 540 },
    deviceScaleFactor: 2,
  });
  const tv = await new RealTvApp().into(page);
  await page.goto(APP);
  await expect(chip(page)).toHaveText('Sign in');
  await page.goto(`${APP}/account/sign-in`);
  await expect(page.getByTestId('with-google')).toBeVisible();
  await walkAll(page);
  await page.getByTestId('address-field').fill(me); // Android's own keyboard does this
  await page.getByTestId('address-field').press('Enter');
  await expect.poll(() => focused(page)).toBe('pad-5');
  await typeWithRemote(page, await codeFor(me));
  await expect(page.getByTestId('players')).toBeVisible();
  await walkAll(page);
  // The keys stay with the app: the page inside never gets to see one.
  expect(tv.told.join()).not.toMatch(/"(tokens|refresh|accessEndsIn)"/);

  await page.goto(`${APP}/account/devices`);
  await expect(page.getByTestId('device')).toContainText('Sony BRAVIA');
  tv.offline = true;
  await page.goto(APP);
  await expect(chip(page)).not.toHaveText('Sign in');
  tv.offline = false;
  tool('suspend', me);
  await page.goto(`${APP}/account/devices`);
  await expect(page.getByTestId('sign-in')).toBeVisible();
  await expect(appTrouble(page)).toContainText('paused');
});
