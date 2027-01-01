import { expect, test } from '@playwright/test';
import { SITE } from '../addresses';
import { DESKTOP, PHONE, TABLET, TV_BROWSER, WIDE, camera, contextOf } from '../helpers/camera';
import { anotherBrowser, siteSignIn, siteToCode } from '../helpers/steps';
import { anotherCode, codeFor, newAddress, tool } from '../helpers/world';

/** Every state of the website's account pages, whole pages: website-<size>-<language>-<screen>.png */
for (const size of [PHONE, WIDE, TABLET, TV_BROWSER, DESKTOP])
  for (const lang of ['en', 'ta'] as const)
    test(`${size.name} ${lang}`, async ({ browser }, info) => {
      test.setTimeout(300_000);
      const page = await anotherBrowser(browser, contextOf(size, lang));
      const shot = camera(page, info, `website-${size.name}-${lang}`, 'page');
      const at = (path: string) => `${SITE}${lang === 'ta' ? '/ta' : ''}${path}`;
      const the = (id: string) => page.getByTestId(id);
      const code = page.locator('#account-code');
      const fault = page.locator('#account-code-fault');
      const offline = (on: boolean) =>
        on
          ? page.route('**/api/v1/**', (r) => r.abort('internetdisconnected'))
          : page.unroute('**/api/v1/**');

      await page.goto(at('/privacy/'));
      await shot('privacy-page');
      await page.goto(at('/account/'));
      await expect(the('google')).toBeVisible();
      await shot('sign-in');
      await page.locator('#account-email').fill('asha@example');
      await the('send-code').click();
      await expect(page.locator('#account-email-fault')).toBeVisible();
      await shot('email-wrong');
      await the('google').click();
      await expect(page.getByRole('heading')).toContainText('only pretends');
      await shot('google-pretended');
      await page.locator('#stop').click();
      await expect(the('before')).toBeVisible();
      await shot('google-stopped');

      const tired = newAddress('a');
      await siteToCode(page, tired, lang);
      const right = await codeFor(tired);
      await shot('otp');
      let said = '';
      for (let i = 0; i < 6; i++) {
        // Other digits each time: the same wrong ones again are not sent by themselves, and cost no try.
        await code.fill(anotherCode(right, i));
        // Each answer says another number of tries, and the last one that there are none.
        await expect(fault).not.toHaveText(said || '-');
        said = await fault.innerText();
        if (i === 0) await shot('otp-wrong');
      }
      await shot('otp-too-many');

      const late = newAddress('b');
      await siteToCode(page, late, lang);
      const old = await codeFor(late);
      tool('expire', late);
      await code.fill(old);
      await expect(fault).toBeVisible();
      await shot('otp-expired');

      const paused = newAddress('c');
      await siteSignIn(page, paused, lang);
      tool('suspend', paused);
      await page.reload();
      await expect(the('before')).toBeVisible();
      await shot('paused');

      const me = newAddress('asha.raman');
      await siteToCode(page, me, lang);
      const mine = await codeFor(me);
      await offline(true);
      await code.fill(mine);
      await expect(fault).toBeVisible();
      await shot('otp-offline');
      await offline(false);
      await the('code-go').click();
      await expect(the('hello')).toBeVisible();

      const phone = await anotherBrowser(browser);
      await siteSignIn(phone, me, lang);
      await phone.context().close();
      const players = the('players');
      for (const [name, avatar, age] of [
        ['Mina', 'owl', 'under8'],
        ['லட்சுமி', 'lotus', '8to12'],
      ] as const) {
        await players.locator('[data-open=new]').click();
        await players.locator('#player-name').fill(name);
        await players.locator('#player-avatar').selectOption(avatar);
        await players.locator('#player-age').selectOption(age);
        if (avatar === 'owl') await shot('player-new');
        await players.locator('button[type=submit]').click();
        await expect(players.getByText(name)).toBeVisible();
      }
      await page.reload();
      await expect(the('devices').getByRole('listitem')).toHaveCount(2);
      await expect(players).toBeVisible();
      await shot('account');
      for (const part of ['devices', 'privacy'] as const) {
        await page.locator(`#${part}`).scrollIntoViewIfNeeded();
        await page.evaluate((id) => document.getElementById(id)?.scrollIntoView(), part);
        await shot(part, false);
      }
      await the('devices').getByRole('listitem').nth(1).locator('.ways button').nth(1).click();
      await shot('device-out-asked', false);

      await offline(true);
      await page.reload();
      await expect(the('account-away')).toBeVisible();
      await shot('offline');
      await offline(false);

      const stranger = await anotherBrowser(browser, contextOf(size, lang));
      await stranger.goto(at('/account/delete/'));
      await expect(stranger.locator('#delete-email')).toBeVisible();
      await camera(stranger, info, `website-${size.name}-${lang}`, 'page')('delete-signed-out');
      await stranger.context().close();

      await page.goto(at('/account/delete/'));
      await expect(the('deletion-in')).toBeVisible();
      await shot('delete');
      await the('send-code').click();
      await expect(code).toBeVisible();
      await code.fill(await codeFor(me));
      await the('code-go').click();
      await expect(page.locator('#delete-sure-fault')).toBeVisible();
      await shot('delete-otp');
      await page.locator('#delete-sure').check();
      await the('code-go').click();
      await expect(the('deletion-done')).toBeVisible();
      await shot('closed');
      await page.context().close();
    });
