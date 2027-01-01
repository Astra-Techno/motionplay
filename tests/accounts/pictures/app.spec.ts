import { expect, test } from '@playwright/test';
import { KEYS } from '../../../packages/game-kit/src/account/keys';
import { troubleWords, whyWords } from '../../../packages/game-kit/src/account/words';
import { API, APP } from '../addresses';
import {
  DESKTOP,
  PHONE,
  TABLET,
  TV,
  TV_BROWSER,
  WIDE,
  camera,
  contextOf,
  lendTamil,
} from '../helpers/camera';
import { RealTvApp } from '../helpers/realApp';
import { anotherBrowser, appSignIn } from '../helpers/steps';
import { anotherCode, codeFor, newAddress, tool } from '../helpers/world';

/** Every screen of the app's accounts, as real ones: app-<size>-<language>-<screen>.png */
for (const size of [PHONE, WIDE, TABLET, TV, TV_BROWSER, DESKTOP])
  for (const lang of ['en', 'ta'] as const)
    test(`${size.name} ${lang}`, async ({ browser }, info) => {
      test.setTimeout(300_000);
      const page = await anotherBrowser(browser, contextOf(size, lang));
      await lendTamil(page);
      const native = size.tv ? await new RealTvApp().into(page) : null;
      const shot = camera(page, info, `app-${size.name}-${lang}`, 'app', size.tv);
      const the = (id: string) => page.getByTestId(id);
      const press = (id: string) => (size.tv ? the(id).press('Enter') : the(id).click());
      const type = (code: string) =>
        size.tv ? page.keyboard.type(code, { delay: 30 }) : the('code-field').fill(code);
      const trouble = the('sign-in-trouble');
      const says = (what: Parameters<typeof troubleWords>[0], left?: number) =>
        expect(trouble).toHaveText(troubleWords(what, lang, left === undefined ? {} : { left }));
      const open = async (path: string, what: string): Promise<void> => {
        await page.goto(APP + path);
        await expect(the(what)).toBeVisible();
      };
      /** Six digits are on their way to this address, and the screen asks for them. */
      const toCode = async (address: string): Promise<void> => {
        await open('/account/sign-in', 'address-field');
        await the('address-field').fill(address);
        await press('with-email');
        await expect(the('code-again')).toBeVisible();
      };
      const offline = async (on: boolean): Promise<void> => {
        if (native) native.offline = on;
        else if (on) await page.route(`${API}/**`, (r) => r.abort('internetdisconnected'));
        else await page.unroute(`${API}/**`);
      };

      await open('/', 'news');
      await shot('home-guest');
      await page.evaluate(() => localStorage.setItem('wallvolley.rally.v1', '12')); // a guest has played
      await open('/account/privacy', 'pictures-here');
      await shot('privacy-guest');
      await open('/account/sign-in', 'with-google');
      await expect(the('for-adults')).toBeVisible();
      await shot('sign-in');
      await press('with-google');
      if (native) {
        await expect(the('google-cancel')).toBeVisible();
        await shot('google-waits');
        await press('google-cancel');
      } else {
        await expect(page.getByRole('heading')).toContainText('only pretends');
        await camera(page, info, `app-${size.name}-${lang}`, 'page')('google-pretended');
        await page.locator('#stop').click();
      }
      await says('google_cancelled');
      await shot('google-stopped');

      await open('/account/sign-in', 'address-field');
      await the('address-field').fill('family@example');
      await press('with-email');
      await says('bad_address');
      await shot('email-wrong');
      await offline(true);
      await the('address-field').fill('family@example.org');
      await press('with-email');
      await says('offline');
      await shot('email-offline');
      await offline(false);

      const tired = newAddress('a');
      await toCode(tired);
      const right = await codeFor(tired);
      await shot('otp');
      for (const left of [4, 3, 2, 1, 0]) {
        await type(anotherCode(right));
        await says('code_wrong', left);
        if (left === 4) await shot('otp-wrong');
      }
      await type(right);
      await says('too_many_tries');
      await shot('otp-too-many');

      const late = newAddress('b');
      await toCode(late);
      const old = await codeFor(late);
      tool('expire', late);
      await type(old);
      await says('code_expired');
      await shot('otp-expired');

      const paused = newAddress('c');
      await toCode(paused);
      await type(await codeFor(paused));
      await expect(the('players')).toBeVisible();
      // A request still under way would hear of it on this page, which then goes before it can keep the reason.
      if (native) await native.calm(page);
      else await page.waitForLoadState('networkidle');
      tool('suspend', paused);
      await page.goto(`${APP}/account/devices`);
      await expect(the('sign-in')).toBeVisible();
      await says('suspended');
      await shot('paused');

      const me = newAddress('kumar.family');
      await toCode(me);
      const code = await codeFor(me);
      await offline(true);
      await type(code);
      await says('offline');
      await shot('otp-offline');
      await offline(false);
      await type(size.tv ? '0' : code); // the six digits are still there: one key sends them again
      await expect(the('players')).toBeVisible();
      await shot('players-none');
      await press('player-add');
      await the('player-name').fill('Anu');
      await press('avatar-peacock');
      await shot('player-new');
      await press('player-save');
      await expect(the('progress-question')).toBeVisible();
      await shot('guest-progress');
      await press('give-Anu');
      for (const [name, avatar] of [
        ['Venkatesan', 'owl'],
        ['லட்சுமி', 'lotus'],
        ['Bob', 'kite'],
      ] as const) {
        await press('player-add');
        await the('player-name').fill(name);
        await press(`avatar-${avatar}`);
        await press('player-save');
        await expect(the(`player-${name}`)).toBeVisible();
      }
      await press('player-Anu');
      await shot('players');
      await press('players-edit');
      await press('player-Venkatesan');
      await expect(the('player-remove')).toBeVisible();
      await shot('player-edit');
      await press('player-remove');
      await shot('player-delete-asked');

      const phone = await anotherBrowser(browser);
      await appSignIn(phone, me);
      await phone.context().close();
      await open('/', 'news');
      await expect(the('account-chip')).toHaveText('Anu');
      await shot('home-player');
      // As after a round that was played to its end, and a career in one game: once the announcement is closed, the
      // menu asks about usage figures, and the players' page shows what was achieved.
      await page.evaluate((hints) => {
        const now = JSON.parse(localStorage.getItem(hints) ?? '{}') as object;
        localStorage.setItem(hints, JSON.stringify({ ...now, played: true }));
        const career = { best: { crown: 90 }, beaten: ['crown'] };
        localStorage.setItem('motionplay.ring-rivals', JSON.stringify(career));
      }, KEYS.hints);
      await open('/', 'news');
      await press('news-close');
      await expect(the('usage-question')).toBeVisible();
      await shot('usage-question');
      await press('usage-yes');
      await expect(the('usage-question')).toHaveCount(0);
      await open('/account/players', 'achieved');
      await expect(the('achieved')).toContainText('Anu');
      await shot('players-achieved');
      await open('/play/brain-jump?source=keyboard', 'game-closed');
      await shot('game-rests');
      await open('/account', 'account-plan');
      await expect(the('account-email')).toHaveText(me);
      await shot('account');
      await press('account-country');
      await expect(the('countries')).toBeVisible();
      await shot('countries');
      await open('/account/devices', 'devices');
      await expect(the('device')).toHaveCount(2);
      await shot('devices');
      await the('device').nth(1).getByTestId('device-out').focus();
      await page.keyboard.press('Enter');
      await shot('device-out-asked');
      await open('/account/privacy', 'mail-news');
      await shot('privacy');
      await open('/account/delete', 'delete-send');
      await expect(the('delete-send')).toHaveAttribute('aria-disabled', 'false');
      await shot('delete');
      await press('delete-send');
      await expect(the('delete-account')).toHaveAttribute('data-step', 'code');
      await shot('delete-otp');

      await type(await codeFor(me));
      await expect(the('sign-in')).toBeVisible();
      await expect(trouble).toHaveText(whyWords('deleted', lang));
      await shot('closed');
      await page.context().close();
    });
