import { expect, type Page } from '@playwright/test';
import { test } from './helpers/small';
import { CODE, FakeAccounts, no } from './helpers/accounts';
import { TV, focused, tvApp, walkAll } from './helpers/tv';

/** Accounts in the app, with a server that is only pretended (helpers/accounts.ts). */

const PHONES = [
  { width: 360, height: 640 },
  { width: 640, height: 360 },
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1920, height: 1080 },
];
const kept = (page: Page): Promise<string[]> =>
  page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('.account.')));
const trouble = (page: Page) => page.getByTestId('sign-in-trouble');

async function toCode(page: Page): Promise<void> {
  await page.goto('/account/sign-in');
  await page.getByTestId('address-field').fill('family@example.org');
  await page.getByTestId('with-email').click();
  await expect(page.getByTestId('sign-in')).toHaveAttribute('data-step', 'code');
}
/** As after the first round that was played to its end. */
async function playedARound(page: Page, lang = 'en'): Promise<void> {
  await page.evaluate((l) => {
    const key = 'motionplay.account.hints.v1';
    const now = JSON.parse(localStorage.getItem(key) ?? '{}') as object;
    localStorage.setItem(key, JSON.stringify({ lang: l, ...now, played: true }));
  }, lang);
  await page.reload();
}
async function signIn(page: Page): Promise<void> {
  await toCode(page);
  await page.getByTestId('code-field').fill(CODE);
  await expect(page.getByTestId('players')).toBeVisible();
}

test.describe('while there is no server address', () => {
  test('nothing is there, nothing is asked, nothing is kept', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (r) => asked.push(new URL(r.url()).pathname));
    await page.goto('/');
    await expect(page.getByTestId('play-button')).toBeFocused();
    await page.waitForTimeout(1000);
    await expect(page.getByTestId('account-chip')).toHaveCount(0);
    await page.goto('/settings');
    await expect(page.getByTestId('settings-done')).toBeVisible();
    await expect(page.getByTestId('settings-account')).toHaveCount(0);
    await page.goto('/play/cricket?source=keyboard&renderer=webgl');
    await expect(page.getByTestId('cricket-start')).toBeVisible({ timeout: 45_000 });
    await page.goto('/account/sign-in');
    await expect(page.getByTestId('sign-in')).toHaveCount(0);
    expect(asked.filter((p) => p.includes('/v1/'))).toEqual([]);
    // The development server hands out every file by its name: only the small check was loaded,
    // and the drawings for whoever plays here without an account.
    const loaded = asked.filter((p) => /\/src\/(pages\/)?account\//.test(p));
    expect([...new Set(loaded.map((p) => p.split('/').at(-1)))].sort()).toEqual([
      'AvatarPicture.vue',
      'avatars.ts',
      'config.ts',
      'door.ts',
      'hooks.ts',
      'keys.ts',
      'shapes.ts',
    ]);
    expect(await kept(page)).toEqual([]);
  });
});

test.describe('a guest', () => {
  test('plays as before, with one small button more', async ({ page }) => {
    const server = await new FakeAccounts().browser(page);
    await page.goto('/');
    await expect(page.getByTestId('play-button')).toBeFocused(); // the games stay first
    await expect(page.getByTestId('account-chip')).toHaveText('Sign in');
    await expect.poll(() => server.paths()).toContain('GET /announcements');
    expect(server.paths()).not.toContain('GET /account');
    await page.getByTestId('account-chip').click();
    await expect(page.getByTestId('all-free')).toContainText('No subscription. No credit card');
    await expect(page.getByTestId('for-adults')).toContainText('for adults');
    await expect(page.getByTestId('with-google')).toHaveCount(0); // the server does not offer it
    await page.getByTestId('no-account').click();
    await expect(page.getByTestId('home')).toBeVisible();
    await page.goto('/play/cricket?source=keyboard&renderer=webgl');
    await expect(page.getByTestId('cricket-start')).toBeVisible({ timeout: 45_000 });
  });

  test('without internet every game still opens', async ({ page }) => {
    const server = await new FakeAccounts().browser(page);
    server.offline = true;
    await page.goto('/');
    await expect(page.getByTestId('account-chip')).toBeVisible();
    await page.goto('/play/cricket?source=keyboard&renderer=webgl');
    await expect(page.getByTestId('cricket-start')).toBeVisible({ timeout: 45_000 });
  });

  test('is asked once about usage figures, after the first finished round', async ({ page }) => {
    const server = await new FakeAccounts().browser(page);
    const figures = () =>
      server.asked
        .filter((a) => a.path === '/analytics/batch')
        .flatMap((a) => a.body['items'] as { type: string }[])
        .map((i) => i.type);
    await page.goto('/');
    await expect.poll(() => server.paths()).toContain('GET /announcements');
    await expect(page.getByTestId('usage-question')).toHaveCount(0);
    await playedARound(page);
    const question = page.getByTestId('usage-question');
    await expect(question).toContainText('No pictures, no names.');
    await expect(page.getByTestId('play-button')).toBeFocused(); // the games stay first
    // Neither answer is made easier than the other.
    const looks = await question.locator('button').evaluateAll((all) =>
      all.map((b) => {
        const { color, backgroundColor, font } = getComputedStyle(b);
        return { color, backgroundColor, font, width: b.getBoundingClientRect().width };
      }),
    );
    expect(looks[1]).toEqual(looks[0]);
    await page.getByTestId('usage-no').click();
    await expect(question).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('account-chip')).toBeVisible();
    await page.waitForTimeout(500);
    await expect(question).toHaveCount(0);
    await page.goto('/account/privacy');
    await expect(page.getByTestId('usage').locator('[aria-pressed=true]')).toHaveText('No');
    await expect(page.getByTestId('pictures-here')).toContainText('never come to us');
    expect(figures()).toEqual([]);
  });

  test('reads everything in Tamil once they choose it', async ({ page }) => {
    await new FakeAccounts().browser(page);
    await page.goto('/account/sign-in');
    await page.getByTestId('lang-ta').click();
    await expect(page.getByTestId('no-account')).toHaveText(/கணக்கு இல்லாமல்/);
    await page.reload();
    await expect(page.getByTestId('sign-in')).toHaveAttribute('lang', 'ta');
  });
});

test.describe('signing in', () => {
  test('with a code, a first player, and back to the games', async ({ page }) => {
    const server = await new FakeAccounts().browser(page);
    await signIn(page);
    await page.getByTestId('player-add').click();
    await page.getByTestId('player-name').fill('Anu');
    await page.getByTestId('avatar-peacock').click();
    await page.getByTestId('player-save').click();
    await expect(page.getByTestId('player-Anu')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('players-home').click();
    await expect(page.getByTestId('account-chip')).toHaveText('Anu');
    expect(server.players[0]).toMatchObject({ name: 'Anu', avatar: 'peacock', ageGroup: null });
    // No address and no token is kept where a script could read it.
    const all = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    expect(all).not.toContain('family@example.org');
    await page.reload();
    await expect(page.getByTestId('account-chip')).toHaveText('Anu');
  });

  test('a code can be pasted with words around it', async ({ page }) => {
    await new FakeAccounts().browser(page);
    await toCode(page);
    await page.getByTestId('code-field').fill('Your code is 123 456');
    await expect(page.getByTestId('players')).toBeVisible();
  });

  test('says in plain words what went wrong', async ({ page }) => {
    const server = await new FakeAccounts().browser(page);
    await page.goto('/account/sign-in');
    await page.getByTestId('address-field').fill('nobody');
    await page.getByTestId('with-email').click();
    await expect(trouble(page)).toContainText('does not look like');

    server.says['POST /auth/email/request'] = () => no(503, 'mail_failed');
    await page.getByTestId('address-field').fill('family@example.org');
    await page.getByTestId('with-email').click();
    await expect(trouble(page)).toContainText('could not be sent');

    server.says['POST /auth/email/request'] = () => no(429, 'rate_limited', { retryAfter: 5 });
    await page.getByTestId('with-email').click();
    await expect(trouble(page)).toContainText('Please wait');
    await expect(trouble(page)).toHaveCount(0, { timeout: 15_000 });

    delete server.says['POST /auth/email/request'];
    await page.getByTestId('with-email').click();
    const code = page.getByTestId('code-field');
    await code.fill('000000');
    await expect(trouble(page)).toContainText('4 tries are left');
    await expect(code).toHaveValue('');
    server.says['POST /auth/email/verify'] = () => no(422, 'code_wrong', { left: 0 });
    await code.fill('000000');
    await expect(trouble(page)).toContainText('can’t be tried again');
    await expect(trouble(page)).not.toContainText('0 tries');
    for (const [status, error, words] of [
      [410, 'code_expired', 'run out'],
      [410, 'code_used', 'used already'],
      [429, 'too_many_tries', 'too often'],
    ] as const) {
      server.says['POST /auth/email/verify'] = () => no(status, error);
      await code.fill('000000');
      await expect(trouble(page)).toContainText(words);
    }
    delete server.says['POST /auth/email/verify'];
    server.offline = true;
    await code.fill(CODE);
    await expect(trouble(page)).toContainText('can’t be reached');
    await expect(page.getByTestId('code-again')).toContainText(/New code in \d+ s/);
  });

  test('back from Google: in, stopped, or one code more', async ({ page }) => {
    const server = await new FakeAccounts().browser(page);
    server.signIn.googleWeb = true;
    await page.goto('/account/sign-in#signin=cancelled');
    await expect(trouble(page)).toContainText('stopped');
    await expect(page).toHaveURL(/\/account\/sign-in$/);
    await expect(page.getByTestId('with-google')).toBeVisible();

    await page.goto('/');
    await page.goto('/account/sign-in#signin=prove_email&email=family%40example.org&link=proof');
    await expect(page.getByTestId('sign-in')).toHaveAttribute('data-step', 'code');
    expect(server.asked.filter((a) => a.path === '/auth/email/request').at(-1)!.body).toMatchObject(
      {
        email: 'family@example.org',
        link: 'proof',
      },
    );

    server.signedIn = true;
    await page.goto('/');
    await page.goto('/account/sign-in#signin=ok');
    await expect(page.getByTestId('players')).toBeVisible();
  });

  test('everybody has to sign in: then that page is the first one', async ({ page }) => {
    const server = await new FakeAccounts().browser(page);
    server.settings = { ...server.settings, login_required: true, guest_play_enabled: false };
    await page.goto('/');
    await expect(page.getByTestId('sign-in')).toBeVisible();
    await expect(page.getByTestId('no-account')).toHaveCount(0);
    await page.goto('/play/cricket?source=keyboard&renderer=webgl');
    await expect(page.getByTestId('game-closed')).toHaveAttribute('data-code', 'sign_in_required');
    await expect(page.getByTestId('closed-sign-in')).toBeFocused();
  });

  test('on a TV with nothing but a remote', async ({ page }) => {
    await page.setViewportSize(TV);
    await tvApp(page, 'runs');
    const server = await new FakeAccounts().app(page);
    await page.goto('/');
    await expect(page.getByTestId('account-chip')).toBeVisible();
    await page.goto('/account/sign-in');
    await expect.poll(() => focused(page)).toBe('address-field');
    await walkAll(page);
    await page.getByTestId('address-field').fill('family@example.org');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('number-pad')).toBeVisible();
    await expect.poll(() => focused(page)).toBe('pad-5');
    await walkAll(page);
    // 1 2 3 4 5 6 with the arrows and OK, from the 5 in the middle.
    await page.getByTestId('pad-5').focus();
    for (const key of [
      ...['ArrowUp', 'ArrowLeft', 'Enter', 'ArrowRight', 'Enter', 'ArrowRight', 'Enter'],
      ...['ArrowDown', 'ArrowLeft', 'ArrowLeft', 'Enter', 'ArrowRight', 'Enter'],
      ...['ArrowRight', 'Enter'],
    ])
      await page.keyboard.press(key);
    await expect(page.getByTestId('players')).toBeVisible();
    expect(server.asked.find((a) => a.path === '/auth/email/verify')!.body).toMatchObject({
      code: CODE,
      device: { name: 'Sony BRAVIA', os: 'Android 12' },
    });
    await walkAll(page);
  });
});

test.describe('signed in', () => {
  test('on a TV: the question about figures, and an address to read instead of a link', async ({
    page,
  }) => {
    await page.setViewportSize(TV);
    await tvApp(page, 'runs');
    const server = await new FakeAccounts().app(page);
    await page.goto('/');
    await expect(page.getByTestId('account-chip')).toBeVisible();
    await toCode(page);
    await page.keyboard.type(CODE); // the number keys of a remote
    await expect(page.getByTestId('players')).toBeVisible();
    await page.goto('/');
    await playedARound(page);
    await expect(page.getByTestId('usage-question')).toBeVisible();
    await walkAll(page);
    await page.getByTestId('usage-yes').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('usage-question')).toHaveCount(0);
    expect(server.customer['analytics']).toBe(true);
    await expect.poll(() => focused(page)).toBe('play-button');
    await page.goto('/account');
    await expect(page.getByTestId('website-address')).toBeVisible();
    await expect(page.getByTestId('website-link')).toHaveCount(0);
    await walkAll(page);
    await page.goto('/account/privacy');
    await expect(page.getByTestId('mail-news')).toBeVisible();
    await walkAll(page);
  });

  test('a career’s achievements stand with the player', async ({ page }) => {
    const server = await new FakeAccounts().browser(page);
    server.addPlayer('Anu');
    await signIn(page);
    await page.getByTestId('player-Anu').click();
    await page.evaluate(() =>
      localStorage.setItem('motionplay.ring-rivals', '{"best":{"crown":90},"beaten":["crown"]}'),
    );
    await page.goto('/');
    await expect.poll(() => server.paths()).toContain('POST /progress/sync');
    const sent = server.asked.find((a) => a.path === '/progress/sync')!.body['achievements'];
    expect((sent as { code: string }[]).map((a) => a.code)).toEqual(['first-robot', 'champion']);
    await page.goto('/account/players');
    await expect(page.getByTestId('achieved')).toContainText('First robot beaten');
    await expect(page.getByTestId('achievements')).toContainText('2');
  });

  test('each player has records of their own, and a guest’s go to whom the family says', async ({
    page,
  }) => {
    const server = await new FakeAccounts().browser(page);
    server.addPlayer('Anu');
    server.addPlayer('Bob', 'owl');
    await page.goto('/');
    await page.evaluate(() => localStorage.setItem('wallvolley.rally.v1', '12'));
    await signIn(page);
    await expect(page.getByTestId('progress-question')).toBeVisible();
    await page.getByTestId('give-Bob').click();
    const rally = () => page.evaluate(() => localStorage.getItem('wallvolley.rally.v1'));
    await expect.poll(rally).toBe('12');
    await page.getByTestId('player-Anu').click();
    await expect.poll(rally).toBeNull();
    await page.getByTestId('player-Bob').click();
    await expect.poll(rally).toBe('12');
    await page.reload();
    await expect(page.getByTestId('progress-question')).toHaveCount(0);
  });

  test('name, country, privacy, and out again', async ({ page }) => {
    const server = await new FakeAccounts().browser(page);
    await signIn(page);
    await page.getByTestId('to-account').click();
    await expect(page.getByTestId('account-plan')).toContainText('Free');
    await page.getByTestId('account-name').fill('The Kumars');
    await page.getByTestId('account-save').click();
    await expect(page.getByTestId('account-save')).toHaveText('Saved');
    await expect(page.getByTestId('website-link')).toHaveAttribute('href', /\/account\/$/);
    await page.getByTestId('account-country').click();
    await page.getByTestId('country-IN').click();
    await expect(page.getByTestId('account-country')).toHaveText('India');
    await page.getByTestId('go-privacy').click();
    // Nobody was asked yet: neither yes nor no is chosen.
    const usage = page.getByTestId('usage');
    await expect(usage.locator('[aria-pressed=true]')).toHaveCount(0);
    await usage.getByRole('button', { name: 'Yes' }).click();
    await expect(usage.locator('[aria-pressed=true]')).toHaveText('Yes');
    expect(server.customer).toMatchObject({ name: 'The Kumars', country: 'IN', analytics: true });
    await page.getByTestId('sign-out').click();
    await expect(page.getByTestId('sign-in')).toBeVisible();
    expect(server.signedIn).toBe(false);
    await page.goto('/');
    await expect(page.getByTestId('account-chip')).toHaveText('Sign in');
  });

  test('a device is renamed, and another one signed out with a second press', async ({ page }) => {
    const server = await new FakeAccounts().browser(page);
    await signIn(page);
    await page.goto('/account/devices');
    const phone = page.getByTestId('device').nth(1);
    await phone.getByTestId('device-rename').click();
    await page.getByTestId('device-name').fill('Kitchen');
    await page.getByTestId('device-save').click();
    await expect.poll(() => server.paths()).toContain('PATCH /account/devices/d2');
    await phone.getByTestId('device-out').click();
    expect(server.paths()).not.toContain('DELETE /account/devices/d2');
    await phone.getByTestId('device-out').click();
    await expect.poll(() => server.paths()).toContain('DELETE /account/devices/d2');
  });

  test('signed out from elsewhere: told once, and the games go on', async ({ page }) => {
    const server = await new FakeAccounts().browser(page);
    await signIn(page);
    server.signedIn = false;
    server.says['POST /auth/refresh'] = () => no(401, 'signed_out', { why: 'device' });
    await page.goto('/account/devices');
    await expect(page.getByTestId('sign-in')).toBeVisible();
    await expect(trouble(page)).toContainText('from another one');
    await page.getByTestId('no-account').click();
    await expect(page.getByTestId('play-button')).toBeVisible();
  });

  test('no connection is no sign-out', async ({ page }) => {
    const server = await new FakeAccounts().browser(page);
    server.addPlayer('Anu');
    await signIn(page);
    await page.getByTestId('player-Anu').click();
    server.offline = true;
    await page.goto('/');
    await expect(page.getByTestId('account-chip')).toHaveText('Anu');
    await page.goto('/account/privacy');
    await page.getByTestId('sign-out').click();
    await expect(page.getByTestId('privacy-trouble')).toContainText('can’t be reached');
    await page.goto('/');
    await expect(page.getByTestId('account-chip')).toHaveText('Anu');
  });

  test('the account is deleted with a code, after plain words about what goes', async ({
    page,
  }) => {
    const server = await new FakeAccounts().browser(page);
    await signIn(page);
    await page.goto('/account/delete');
    await expect(page.getByTestId('delete-keep')).toBeFocused(); // never the other one
    await expect(page.getByTestId('delete-account')).toContainText('Gone at once');
    const send = page.getByTestId('delete-send');
    await expect(send).toHaveAttribute('aria-disabled', 'false');
    await send.click();
    await page.getByTestId('code-field').fill('000000');
    await expect(page.getByTestId('delete-trouble')).toContainText('4 tries');
    await page.getByTestId('code-field').fill(CODE);
    await expect(page.getByTestId('sign-in')).toBeVisible();
    await expect(trouble(page)).toContainText('deleted');
    expect(server.paths()).toContain('DELETE /account');
  });
});

test.describe('the menu and the games', () => {
  test('a game that rests: a calm page, a way back, and nothing to buy', async ({ page }) => {
    const server = await new FakeAccounts().browser(page);
    server.closed = ['cricket'];
    await page.goto('/');
    await expect.poll(() => server.paths()).toContain('GET /entitlements');
    // The menu offers only what opens. Whoever comes by another way is told.
    await expect(page.getByTestId('game-cricket')).toHaveCount(0);
    await expect(page.getByTestId('game-wall-volley')).toBeVisible();
    await page.goto('/play/cricket?source=keyboard&renderer=webgl');
    await expect(page.getByTestId('closed-reason')).toHaveText(
      'This game is resting at the moment.',
    );
    await expect(page.getByTestId('game-closed')).not.toContainText(/buy|subscri|premium|₹/i);
    await expect(page.getByTestId('closed-others')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('home')).toBeVisible();
  });

  test('one announcement, closed for good', async ({ page }) => {
    const server = await new FakeAccounts().browser(page);
    const news = { kind: 'game', words: 'Try it today.', startsAt: '', endsAt: null };
    server.news = [
      { ...news, id: 'n1', title: 'A new game', critical: false },
      { ...news, id: 'n2', title: 'Please update', critical: true },
    ];
    await page.goto('/');
    await expect(page.getByTestId('news')).toContainText('Please update');
    await page.getByTestId('news-close').click();
    await expect(page.getByTestId('news')).toContainText('A new game');
    await page.getByTestId('news-close').click();
    await page.reload();
    await expect(page.getByTestId('account-chip')).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page.getByTestId('news')).toHaveCount(0);
  });

  test('an exhibition has no account, no announcement, no question and asks nobody', async ({
    page,
  }) => {
    const server = await new FakeAccounts().browser(page);
    server.news = [{ id: 'n1', kind: 'game', title: 'A new game', words: '', critical: true }];
    server.closed = ['cricket'];
    await page.addInitScript(() =>
      localStorage.setItem(
        'motionplay.exhibition.v1',
        JSON.stringify({ on: true, eventName: 'Expo', games: ['cricket'], demoSeconds: 0 }),
      ),
    );
    await page.goto('/');
    await expect(page.getByTestId('play-button')).toBeVisible();
    await page.goto('/account/sign-in');
    await expect(page.getByTestId('home')).toBeVisible();
    await page.goto('/play/cricket?source=keyboard&renderer=webgl');
    await expect(page.getByTestId('cricket-start')).toBeVisible({ timeout: 45_000 });
    await expect(page.getByTestId('account-chip')).toHaveCount(0);
    await expect(page.getByTestId('news')).toHaveCount(0);
    expect(server.asked).toEqual([]);
    expect(await kept(page)).toEqual([]);
  });
});

test.describe('every screen fits, in both languages', () => {
  for (const lang of ['en', 'ta'])
    for (const size of PHONES)
      test(`${size.width}x${size.height} ${lang}`, async ({ page }) => {
        await page.setViewportSize(size);
        const server = await new FakeAccounts().browser(page);
        server.customer['lang'] = lang;
        server.signIn.googleWeb = true;
        for (const [name, avatar] of [
          ['Anu', 'fox'],
          ['Venkatesan', 'owl'],
          ['லட்சுமி', 'lotus'],
          ['Bob', 'kite'],
        ] as const)
          server.addPlayer(name, avatar);
        await page.addInitScript((l) => {
          const key = 'motionplay.account.hints.v1';
          if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ lang: l }));
        }, lang);
        const fits = async (name: string): Promise<void> => {
          // The letters first: Tamil ones load with the first Tamil words. The fit follows with the next picture.
          await page.evaluate(() => document.fonts.ready.then(() => undefined));
          await page.waitForTimeout(150);
          const spills = await page.evaluate(() => {
            const main = document.querySelector('main')!;
            // An account page may be longer than a phone: it scrolls by itself, and never to the side.
            const long = getComputedStyle(main).overflowY === 'auto';
            return Array.from(main.querySelectorAll<HTMLElement>('a, button, input, h1, p'))
              .filter((el) => !el.closest('[aria-hidden=true], .spoken'))
              .map((el) => ({ el, r: el.getBoundingClientRect() }))
              .filter(
                ({ r }) =>
                  r.width > 0 &&
                  (r.left < -1 ||
                    r.right > innerWidth + 1 ||
                    (!long && (r.top < -1 || r.bottom > innerHeight + 1))),
              )
              .map(({ el }) => el.dataset['testid'] ?? el.textContent!.trim().slice(0, 30));
          });
          expect(spills, name).toEqual([]);
          const { scale, long } = await page.evaluate(() => {
            const main = document.querySelector<HTMLElement>('main')!;
            return {
              scale: Number(main.dataset['fitScale'] ?? 1),
              long: getComputedStyle(main).overflowY === 'auto',
            };
          });
          expect(scale, `${name}: still readable`).toBeGreaterThanOrEqual(0.6);
          // Full size on a phone, and no scrolling anywhere else.
          if (long) expect(scale, name).toBe(1);
          if (size.width > 640 && size.height > 512) expect(long, name).toBe(false);
        };
        await page.goto('/');
        await playedARound(page, lang);
        await expect(page.getByTestId('usage-question')).toBeVisible();
        await fits('the menu with a question');
        await page.goto('/account/sign-in');
        await expect(page.getByTestId('with-google')).toBeVisible();
        await fits('sign in');
        await page.getByTestId('address-field').fill('family@example.org');
        await page.getByTestId('with-email').click();
        await expect(page.getByTestId('code-field')).toBeVisible();
        await fits('code');
        await page.getByTestId('code-field').fill(CODE);
        await expect(page.getByTestId('player-Anu')).toBeVisible();
        await fits('players');
        await page.getByTestId('player-add').click();
        await fits('a new player');
        for (const path of ['', '/devices', '/privacy', '/delete']) {
          await page.goto(`/account${path}`);
          await expect(page.locator('main h1')).toBeVisible();
          await page.waitForTimeout(300);
          await fits(path || 'account');
        }
        await page.goto('/account');
        await page.getByTestId('account-country').click();
        await fits('countries');
      });
});
