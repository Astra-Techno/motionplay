import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { API, APP, SITE } from '../addresses';
import { totp } from './codes';
import { codeFor, tool } from './world';

/** A browser of somebody else, with nothing in it. */
export async function anotherBrowser(
  browser: Browser,
  options: Parameters<Browser['newContext']>[0] = {},
): Promise<Page> {
  return (await browser.newContext(options)).newPage();
}

// ---- The app.

export async function appToCode(page: Page, address: string): Promise<void> {
  await page.goto(`${APP}/account/sign-in`);
  await page.getByTestId('address-field').fill(address);
  await page.getByTestId('with-email').click();
  await expect(page.getByTestId('code-field')).toBeVisible();
}
export async function appSignIn(page: Page, address: string): Promise<void> {
  await appToCode(page, address);
  await page.getByTestId('code-field').fill(await codeFor(address));
  await expect(page.getByTestId('players')).toBeVisible();
}
export async function appPlayer(page: Page, name: string, avatar = 'fox'): Promise<void> {
  await page.getByTestId('player-add').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId(`avatar-${avatar}`).click();
  await page.getByTestId('player-save').click();
  await expect(page.getByTestId('player-name')).toHaveCount(0);
}
export const appTrouble = (page: Page) => page.getByTestId('sign-in-trouble');

// ---- The website.

export async function siteToCode(page: Page, address: string, lang: 'en' | 'ta' = 'en') {
  await page.goto(`${SITE}${lang === 'ta' ? '/ta' : ''}/account/`);
  await page.locator('#account-email').fill(address);
  await page.getByTestId('send-code').click();
  await expect(page.locator('#account-code')).toBeVisible();
}
export async function siteSignIn(page: Page, address: string, lang: 'en' | 'ta' = 'en') {
  await siteToCode(page, address, lang);
  await page.locator('#account-code').fill(await codeFor(address));
  await expect(page.getByTestId('hello')).toBeVisible();
}

// ---- The server itself, with the cookies of a browser, to see what it really keeps.

export async function ask<T>(context: BrowserContext, path: string): Promise<T> {
  const r = await context.request.get(API + path, { headers: { 'X-Client': 'web' } });
  expect(r.ok(), `GET ${path}: ${r.status()}`).toBe(true);
  return (await r.json()) as T;
}

// ---- The pretended Google.

/** On its page: who somebody is. */
export async function asGoogle(page: Page, address: string): Promise<void> {
  await expect(page.getByRole('heading')).toContainText('only pretends');
  await page.locator('input[name=email]').fill(address);
  await page.locator('#go').click();
}

// ---- The team's dashboard.

export interface Owner {
  readonly email: string;
  readonly password: string;
}
export async function deskSignIn(page: Page, who: Owner): Promise<void> {
  tool('unlimit'); // all the tests sign in from this same computer
  await page.goto(`${SITE}/admin/`);
  await page.locator('[name=email]').fill(who.email);
  await page.locator('[name=password]').fill(who.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('nav[aria-label=Dashboard]')).toBeAttached();
}
/** Sets up the second step as with a phone, and comes back with the key that the phone keeps. */
export async function deskStep(page: Page, who: Owner): Promise<string> {
  await page.goto(`${SITE}/admin/?p=step`);
  const key = await page.locator('.steps code').innerText();
  await page.locator('[name=code]').fill(totp(key));
  await page.locator('[name=old]').fill(who.password);
  await page.getByRole('button', { name: 'Switch it on' }).click();
  await expect(page.getByText('Write down these spare codes now')).toBeVisible();
  return key;
}
/** One page of the menu, pressed there. False: this dashboard has no such page (yet). */
export async function deskOpen(page: Page, words: string): Promise<boolean> {
  await page.goto(`${SITE}/admin/`);
  const line = page.locator('nav[aria-label=Dashboard] a', {
    hasText: new RegExp(`^\\s*${words}\\s*$`),
  });
  if ((await line.count()) === 0) return false;
  if (!(await line.isVisible())) await page.locator('.menu-button').click();
  await line.click();
  await expect(page.locator('main h1').first()).toBeVisible();
  return true;
}
