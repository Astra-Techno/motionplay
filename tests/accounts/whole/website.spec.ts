import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { API, GOOGLE, SITE } from '../addresses';
import { anotherBrowser, ask, asGoogle, siteSignIn, siteToCode } from '../helpers/steps';
import { anotherCode, codeFor, mailsTo, newAddress, tool } from '../helpers/world';

/** The website with its real server, as on the hosting. */

test('a code by e-mail, what the account says, and out again', async ({ page, context }) => {
  const faults: string[] = [];
  page.on('pageerror', (e) => faults.push(e.message));
  const me = newAddress('asha');
  await page.goto(SITE);
  await expect(page.locator('a[href="/account/"]').first()).toBeAttached();
  await siteToCode(page, me);
  const code = await codeFor(me);
  await page.locator('#account-code').fill(anotherCode(code));
  await expect(page.locator('#account-code-fault')).toContainText('Tries left: 4');
  await page.locator('#account-code').fill(code);
  await expect(page.getByTestId('hello')).toBeVisible();

  const you = page.getByTestId('you');
  await you.locator('#you-name').fill('Asha R');
  await you.locator('#you-country').selectOption('IN');
  await you.getByRole('button', { name: 'Save' }).click();
  await expect(you.getByRole('status')).toHaveText('Saved');
  await page.getByTestId('privacy').locator('[name=analytics]').check();
  await expect(page.getByTestId('privacy').getByRole('status')).toHaveText('Saved');
  const { customer } = await ask<{ customer: object }>(context, '/account');
  expect(customer).toMatchObject({
    email: me,
    name: 'Asha R',
    country: 'IN',
    analytics: true,
    marketing: null,
  });

  const players = page.getByTestId('players');
  await players.getByRole('button', { name: 'Add a player' }).click();
  await players.locator('#player-name').fill('Mina');
  await players.locator('#player-age').selectOption('under8');
  await players.getByRole('button', { name: 'Save' }).click();
  await expect(players).toContainText('Mina');
  await page.reload();
  await expect(page.getByTestId('hello')).toContainText('Asha R');
  await expect(players).toContainText('Mina');
  await expect(page.getByTestId('history')).toContainText(/\S/);

  const download = page.waitForEvent('download');
  await page.getByTestId('export').click();
  const all = readFileSync(await (await download).path(), 'utf8');
  for (const word of [me, 'Mina']) expect(all).toContain(word);
  expect(all).not.toMatch(/_hash|token|protected_code/);

  await page.getByTestId('sign-out').click();
  await expect(page.getByTestId('sign-in-form')).toBeVisible();
  const after = await context.request.get(`${API}/account`, { headers: { 'X-Client': 'web' } });
  expect(after.status()).toBe(401);
  expect(faults).toEqual([]);
});

test('in Tamil, also the mail', async ({ page }) => {
  const me = newAddress('selvi');
  await siteSignIn(page, me, 'ta');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ta');
  for (const { subject, words } of mailsTo(me)) expect(subject + words).toMatch(/[\u0b80-\u0bff]/);
});

test('with Google, stopped and then done', async ({ page, context }) => {
  const me = newAddress('ravi', 'gmail.com');
  await page.goto(`${SITE}/account/`);
  await page.getByTestId('google').click();
  await expect(page).toHaveURL(new RegExp(`^${GOOGLE}/auth\\?`));
  await page.locator('#stop').click();
  await expect(page.getByTestId('before')).toContainText('You stopped');
  await page.getByTestId('google').click();
  await asGoogle(page, me);
  await expect(page.getByTestId('hello')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
  const { customer } = await ask<{ customer: object }>(context, '/account');
  expect(customer).toMatchObject({ email: me, providers: ['google'] });
});

test('another device, signed out from here', async ({ page, browser }) => {
  const me = newAddress('divya');
  await siteSignIn(page, me);
  const phone = await anotherBrowser(browser);
  await siteSignIn(phone, me);
  await page.reload();
  const devices = page.getByTestId('devices');
  await expect(devices.getByRole('listitem')).toHaveCount(2);
  const other = devices.getByRole('listitem').nth(1);
  await other.getByRole('button', { name: /^Sign out/ }).click();
  await other.getByRole('button', { name: /^Yes/ }).click();
  await expect(devices.getByRole('listitem')).toHaveCount(1);
  await phone.reload();
  await expect(phone.getByTestId('sign-in-form')).toBeVisible();
  await expect(phone.getByTestId('before')).toContainText(/\S/);
});

test('without a connection it says so, and does not say that nobody is signed in', async ({
  page,
}) => {
  await siteSignIn(page, newAddress('arun'));
  await page.route('**/api/v1/**', (r) => r.abort('internetdisconnected'));
  await page.reload();
  await expect(page.getByTestId('account-away')).toBeVisible();
  await page.unroute('**/api/v1/**');
  await page.getByTestId('account-away').getByRole('button').click();
  await expect(page.getByTestId('hello')).toBeVisible();
});

test('a paused account', async ({ page }) => {
  const me = newAddress('paused');
  await siteSignIn(page, me);
  tool('suspend', me);
  await page.reload();
  await expect(page.getByTestId('before')).toContainText('paused');
  await siteToCode(page, me);
  await page.locator('#account-code').fill(await codeFor(me));
  await expect(page.locator('#account-code-fault')).toContainText('paused');
});

for (const signedIn of [true, false])
  test(`the account is deleted, ${signedIn ? 'signed in' : 'without the app and signed out'}`, async ({
    page,
    browser,
  }) => {
    const me = newAddress('gone');
    await siteSignIn(page, me);
    const there = signedIn ? page : await anotherBrowser(browser);
    await there.goto(`${SITE}/account/delete/`);
    if (signedIn) await expect(there.getByTestId('deletion-in')).toBeVisible();
    else await there.locator('#delete-email').fill(me);
    await there.getByTestId('send-code').click();
    await expect(there.locator('#account-code')).toBeVisible();
    await there.locator('#account-code').fill(await codeFor(me));
    await there.getByTestId('code-go').click();
    expect(tool<{ customers: number }>('left', me).customers, 'the tick was not set').toBe(1);
    await there.locator('#delete-sure').check();
    await there.getByTestId('code-go').click();
    await expect(there.getByTestId('deletion-done')).toBeVisible();
    expect(tool('left', me)).toEqual({ customers: 0, identities: 0, challenges: 0 });
    await page.goto(`${SITE}/account/`);
    await expect(page.getByTestId('sign-in-form')).toBeVisible();
  });
