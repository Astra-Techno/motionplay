/**
 * The customer's account on the website, with a server that is only played here: hidden while accounts
 * are off, signing in, everything somebody can do with the account, and the deletion.
 */
import { expect, test, type Page, type Request } from '@playwright/test';

type Plain = Record<string, unknown>;
type Answer = readonly [status: number, body: Plain];
interface Asked {
  readonly what: string;
  readonly body: Plain | null;
  readonly head: Record<string, string>;
}
const other = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Sony BRAVIA',
  kind: 'android-tv',
  os: 'Android 12',
  version: '1.4',
  firstSeenAt: '2027-01-01T08:00:00Z',
  lastSeenAt: '2027-01-01T09:00:00Z',
  current: false,
  signedIn: true,
};
const fox = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Kavi',
  avatar: 'fox',
  ageGroup: '8to12',
  lang: null,
  difficulty: null,
  access: { seated: false, lessFlash: false, lessMotion: false, bigText: false },
  createdAt: '2027-01-01T08:00:00Z',
};
const challenge = {
  ok: true,
  challenge: '33333333-3333-4333-8333-333333333333',
  email: 'asha@example.com',
  expiresIn: 300,
  resendIn: 60,
  digits: 6,
};

/** A server with one customer. `says` answers first, for the cases that go wrong. */
async function serve(
  page: Page,
  start: { on?: boolean; signedIn?: boolean; google?: boolean } = {},
  says: (a: Asked, n: number) => Answer | undefined | 'offline' = () => undefined,
) {
  const { on = true, google = true } = start;
  const s = {
    signedIn: start.signedIn ?? false,
    customer: {
      id: '44444444-4444-4444-8444-444444444444',
      email: 'asha@example.com',
      name: 'Asha',
      picture: 'https://lh3.googleusercontent.com/x',
      lang: 'en',
      country: '',
      marketing: null,
      analytics: null,
      createdAt: '2027-01-01T08:00:00Z',
      lastLoginAt: '2027-01-01T08:00:00Z',
      status: 'active',
      providers: ['email'],
      plan: { code: 'free', name: 'Free' },
      badges: ['Founding Member'],
    } as Plain,
    devices: [
      { ...other, id: 'd-here', name: 'Chrome, Linux', kind: 'desktop-browser', current: true },
      { ...other }, // each test renames its own
    ],
    players: [{ ...fox }] as Plain[],
    asked: [] as Asked[],
    /** Everything the page asked another address for. */
    outside: [] as string[],
  };
  page.on('request', (r: Request) => {
    const { hostname, protocol } = new URL(r.url());
    if (/^http/.test(protocol) && hostname !== 'localhost') s.outside.push(r.url());
  });
  await page.route('**/api/settings', (r) =>
    r.fulfill({ json: on ? { accounts: { on: true } } : {} }),
  );
  await page.route('**/api/v1/**', async (route) => {
    const r = route.request();
    const head = r.headers();
    const method = head['x-http-method-override'] ?? r.method();
    const path = new URL(r.url()).pathname.replace('/api/v1', '');
    const one: Asked = {
      what: `${method} ${path}`,
      body: r.postData() ? (r.postDataJSON() as Plain) : null,
      head,
    };
    s.asked.push(one);
    const [status, body] = answer(one);
    if (status === 0) return route.abort();
    await route.fulfill({ status, json: body });
  });
  function answer(a: Asked): Answer {
    const first = says(a, s.asked.filter((x) => x.what === a.what).length);
    if (first === 'offline') return [0, {}];
    if (first) return first;
    const id = a.what.split('/').at(-1);
    switch (a.what) {
      case 'GET /config':
        return [200, { ok: true, signIn: { email: true, googleWeb: google, googleApp: false } }];
      case 'POST /auth/email/request':
      case 'POST /account/delete/request':
        return [200, { ...challenge, email: a.body?.email ?? s.customer.email }];
      case 'POST /auth/email/verify':
        if (a.body?.code !== '123456') return [422, { ok: false, error: 'code_wrong', left: 4 }];
        s.signedIn = true;
        return [200, { ok: true, isNew: false, customer: s.customer }];
      case 'POST /auth/refresh':
        return [401, { ok: false, error: 'signed_out', why: 'gone' }];
      case 'DELETE /account':
        if (a.body?.code !== '123456') return [422, { ok: false, error: 'code_wrong', left: 4 }];
        s.signedIn = false;
        return [200, { ok: true, deleted: true }];
    }
    if (!s.signedIn) return [401, { ok: false, error: 'sign_in' }];
    switch (a.what) {
      case 'POST /auth/logout':
        s.signedIn = false;
        return [200, { ok: true }];
      case 'POST /auth/logout-all':
        s.devices = s.devices.filter((d) => d.current);
        return [200, { ok: true }];
      case 'PATCH /account':
        Object.assign(s.customer, a.body);
        return [200, { ok: true, customer: s.customer }];
      case 'GET /account':
        return [200, { ok: true, customer: s.customer, device: { id: 'd-here' } }];
      case 'GET /account/devices':
        return [200, { ok: true, items: s.devices }];
      case 'GET /account/history':
        return [
          200,
          {
            ok: true,
            items: [{ what: 'registered', words: 'The account was opened', at: fox.createdAt }],
          },
        ];
      case 'GET /account/export':
        return [200, { ok: true, export: { account: s.customer, players: s.players } }];
      case 'GET /profiles':
        return [200, { ok: true, items: s.players, most: 0, avatars: ['fox', 'owl'] }];
      case 'POST /profiles':
        s.players.push({ ...a.body, createdAt: fox.createdAt });
        return [201, { ok: true, player: s.players.at(-1) }];
    }
    if (a.what.startsWith('PATCH /profiles/')) {
      const p = s.players.find((x) => x.id === id)!;
      return [200, { ok: true, player: Object.assign(p, a.body) }];
    }
    if (a.what.startsWith('DELETE /profiles/')) {
      s.players = s.players.filter((x) => x.id !== id);
      return [200, { ok: true, deleted: true }];
    }
    if (a.what.startsWith('PATCH /account/devices/')) {
      const d = s.devices.find((x) => x.id === id)!;
      return [200, { ok: true, device: Object.assign(d, a.body) }];
    }
    if (a.what.startsWith('DELETE /account/devices/')) {
      s.devices = s.devices.filter((x) => x.id !== id);
      return [200, { ok: true }];
    }
    return [404, { ok: false, error: 'not_found' }];
  }
  return { ...s, state: s, of: (what: string) => s.asked.filter((a) => a.what === what) };
}
/** Up to the field for the code. */
async function askCode(page: Page, email = 'asha@example.com') {
  await page.locator('#account-email').fill(email);
  await page.getByTestId('send-code').click();
}
const wide = { width: 1440, height: 900 };

test.describe('while accounts are off', () => {
  test('nothing leads to them and nothing is asked for', async ({ page }) => {
    const s = await serve(page, { on: false });
    await page.setViewportSize(wide);
    for (const path of ['/', '/download/', '/privacy/', '/terms/', '/ta/']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('a[href*="/account/"]')).toHaveCount(0);
      await expect(page.locator('a[href*="/api/"]')).toHaveCount(0);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.burger').click();
    await expect(page.getByTestId('sign-in-menu')).toHaveCount(0);
    expect(s.asked).toEqual([]);
  });

  test('the two pages say so kindly, and keep nothing in the browser', async ({ page }) => {
    const s = await serve(page, { on: false });
    await page.goto('/account/');
    await expect(page.getByTestId('account-off')).toContainText('not open yet');
    await expect(page.getByTestId('account-off')).toContainText('without an account');
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
    await page.goto('/ta/account/');
    await expect(page.getByTestId('account-off')).toContainText('இன்னும் தொடங்கப்படவில்லை');
    await page.goto('/account/delete/');
    await expect(page.getByTestId('deletion-off')).toContainText('nothing to delete');
    await expect(page.locator('main')).toContainText('What is deleted at once');
    expect(s.asked).toEqual([]);
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  });

  test('the finished pages hold no way to sign in, before any script runs', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('http://localhost:4190/');
    await expect(page.locator('a[href*="/account/"]')).toHaveCount(0);
    await page.goto('http://localhost:4190/account/');
    await expect(page.locator('input')).toHaveCount(0);
    await expect(page.locator('main')).toContainText('without one');
    await context.close();
  });

  test('a server that does not answer opens nothing', async ({ page }) => {
    await page.route('**/api/settings', (r) => r.abort());
    await page.goto('/account/');
    await expect(page.getByTestId('account-away')).toBeVisible();
    await expect(page.getByTestId('sign-in')).toHaveCount(0);
  });
});

test('the site map has the deletion and not the account', async ({ request }) => {
  const map = await (await request.get('/sitemap.xml')).text();
  expect(map).toContain('/account/delete/</loc>');
  expect(map).toContain('/ta/account/delete/</loc>');
  expect(map).not.toContain('/account/</loc>');
});

test.describe('signing in', () => {
  test('the header leads there, and a code opens the account', async ({ page }) => {
    const s = await serve(page);
    await page.setViewportSize(wide);
    await page.goto('/');
    await expect(page.getByTestId('sign-in')).toHaveAccessibleName('Sign in');
    await expect(page.locator('footer a[href="/account/delete/"]')).toBeVisible();
    await page.getByTestId('sign-in').click();
    await expect(page).toHaveURL('/account/');
    await askCode(page);
    await expect(page.getByTestId('code-form')).toContainText('asha@example.com');
    const field = page.locator('#account-code');
    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute('autocomplete', 'one-time-code');
    await expect(field).toHaveAttribute('inputmode', 'numeric');
    await expect(page.getByTestId('code-again')).toBeDisabled();
    await expect(page.getByTestId('code-again')).toContainText(/0:5\d|1:00/);
    await field.pressSequentially('123456');
    await expect(page.getByTestId('hello')).toHaveText('Hello Asha');
    await expect(page.locator('h1')).toBeFocused();
    await expect(page.getByTestId('sign-in')).toHaveAccessibleName('Your account');
    await expect(page.getByTestId('plan')).toContainText('No subscription, no card.');

    const sent = s.of('POST /auth/email/request')[0]!;
    expect(sent.body).toEqual({ email: 'asha@example.com', lang: 'en' });
    expect(sent.head).toMatchObject({
      'x-client': 'web',
      'x-device': 'desktop-browser',
      'x-lang': 'en',
    });
    expect(sent.head['x-install']).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4/);
    expect(new Set(s.asked.map((a) => a.head['x-install'])).size).toBe(1);
    expect(s.of('POST /auth/email/verify')[0]!.body).toMatchObject({
      challenge: challenge.challenge,
      code: '123456',
    });
    // The picture from Google is not fetched, and nothing else comes from outside.
    expect(s.outside).toEqual([]);
  });

  test('a code can be pasted with everything around it', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await serve(page);
    await page.goto('/account/');
    await askCode(page);
    await expect(page.locator('#account-code')).toBeFocused();
    await page.evaluate(() => navigator.clipboard.writeText('Your code: 123 456'));
    await page.keyboard.press('ControlOrMeta+v');
    await expect(page.getByTestId('hello')).toBeVisible();
  });

  test('an address with a slip is not sent', async ({ page }) => {
    const s = await serve(page);
    await page.goto('/account/');
    await page.getByTestId('send-code').click();
    await expect(page.locator('#account-email')).toBeFocused();
    await expect(page.locator('#account-email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#account-email')).toHaveAccessibleDescription(
      'Please fill this in.',
    );
    await askCode(page, 'asha@example');
    await expect(page.locator('#account-email')).toHaveAccessibleDescription(/name@example\.com/);
    expect(s.of('POST /auth/email/request')).toEqual([]);
  });

  for (const [code, status, more, words] of [
    ['rate_limited', 429, { retryAfter: 600 }, 'in 10 minutes'],
    ['rate_limited', 429, { retryAfter: 30 }, 'in a minute'],
    ['mail_failed', 503, {}, 'could not be sent'],
    ['mail_off', 503, {}, 'cannot be sent at the moment'],
    ['maintenance', 503, {}, 'working on the server'],
    ['invalid', 422, { fields: { email: 'invalid' } }, 'check the address'],
    ['unavailable', 503, {}, 'did not work just now'],
  ] as const)
    test(`no code: ${code} ${JSON.stringify(more)}`, async ({ page }) => {
      await serve(page, {}, (a) =>
        a.what === 'POST /auth/email/request'
          ? [status, { ok: false, error: code, ...more }]
          : undefined,
      );
      await page.goto('/account/');
      await askCode(page);
      await expect(page.locator('#account-email-fault')).toContainText(words);
      await expect(page.locator('#account-email')).toBeFocused();
      await expect(page.locator('#account-email')).toHaveValue('asha@example.com');
    });

  for (const [code, status, more, words] of [
    ['code_wrong', 422, { left: 2 }, 'Tries left: 2'],
    ['code_expired', 410, {}, 'run out'],
    ['code_used', 410, {}, 'used already'],
    ['too_many_tries', 429, {}, 'ask for a new code'],
    ['suspended', 403, {}, 'paused'],
    ['registration_closed', 403, {}, 'No new accounts'],
  ] as const)
    test(`a code that does not open: ${code}`, async ({ page }) => {
      await serve(page, {}, (a) =>
        a.what === 'POST /auth/email/verify'
          ? [status, { ok: false, error: code, ...more }]
          : undefined,
      );
      await page.goto('/account/');
      await askCode(page);
      await page.locator('#account-code').fill('654321');
      await expect(page.locator('#account-code-fault')).toContainText(words);
      await expect(page.locator('#account-code')).toBeFocused();
      await expect(page.locator('#account-code')).toHaveAttribute('aria-invalid', 'true');
    });

  test('without a connection it says so, and the same code can be tried again', async ({
    page,
  }) => {
    await serve(page, {}, (a, n) =>
      a.what === 'POST /auth/email/verify' && n === 1 ? 'offline' : undefined,
    );
    await page.goto('/account/');
    await askCode(page);
    await page.locator('#account-code').fill('123456');
    await expect(page.locator('#account-code-fault')).toContainText('No connection');
    await page.getByTestId('code-go').click();
    await expect(page.getByTestId('hello')).toBeVisible();
  });

  test('a new code after the wait, and another address', async ({ page }) => {
    await page.clock.install();
    const s = await serve(page);
    await page.goto('/account/');
    await askCode(page);
    await expect(page.getByTestId('code-again')).toBeDisabled();
    await page.clock.fastForward(61_000);
    await expect(page.getByTestId('code-again')).toBeEnabled();
    await page.getByTestId('code-again').click();
    await expect(page.getByTestId('code-again')).toBeDisabled();
    await expect(page.locator('#account-code')).toBeFocused();
    expect(s.of('POST /auth/email/request')).toHaveLength(2);
    await page.clock.fastForward(301_000);
    await expect(page.locator('#account-code-fault')).toContainText('run out');
    await page.getByRole('button', { name: 'Use another address' }).click();
    await expect(page.locator('#account-email')).toBeFocused();
    await expect(page.locator('#account-email')).toHaveValue('asha@example.com');
  });

  test('Google is a plain link to our own server, and only where it is set up', async ({
    page,
  }) => {
    await serve(page);
    await page.goto('/ta/account/');
    const href = (await page.getByTestId('google').getAttribute('href'))!;
    const to = new URL(href, 'http://localhost:4190');
    expect(to.origin + to.pathname).toBe('http://localhost:4190/api/v1/auth/google/web');
    expect(to.searchParams.get('return')).toBe('http://localhost:4190/ta/account/');
    expect(to.searchParams.get('lang')).toBe('ta');
    expect(to.searchParams.get('install')).toMatch(/^[0-9a-f-]{36}$/);
    await page.unrouteAll();
    await serve(page, { google: false });
    await page.goto('/account/');
    await expect(page.locator('#account-email')).toBeVisible();
    await expect(page.getByTestId('google')).toHaveCount(0);
  });

  for (const [how, words] of [
    ['refused', 'did not work'],
    ['cancelled', 'You stopped'],
    ['closed', 'No new accounts'],
    ['suspended', 'paused'],
  ] as const)
    test(`back from Google: ${how}`, async ({ page }) => {
      await serve(page);
      await page.goto(`/account/#signin=${how}`);
      await expect(page.getByTestId('before')).toContainText(words);
      await expect(page).toHaveURL('/account/');
    });

  test('back from Google and signed in', async ({ page }) => {
    await serve(page, { signedIn: true });
    await page.goto('/account/#signin=ok');
    await expect(page.getByTestId('hello')).toBeVisible();
    await expect(page).toHaveURL('/account/');
  });

  test('an address that has an account is proved with a code first', async ({ page }) => {
    const s = await serve(page);
    await page.goto('/account/#signin=prove_email&email=asha%40example.com&link=PROOF');
    await expect(page.getByTestId('before')).toContainText('asha@example.com');
    // The proof does not stay in the address, where it would go along with a copied link.
    await expect(page).toHaveURL('/account/');
    await expect(page.locator('a[href*="PROOF"]')).toHaveCount(0);
    await expect(page.locator('#account-email')).toHaveValue('asha@example.com');
    await page.getByTestId('send-code').click();
    await expect(page.locator('#account-code')).toBeFocused();
    expect(s.of('POST /auth/email/request')[0]!.body).toMatchObject({ link: 'PROOF' });
    await page.getByRole('button', { name: 'Use another address' }).click();
    await askCode(page, 'somebody@example.com');
    await expect(page.locator('#account-code')).toBeFocused();
    expect(s.of('POST /auth/email/request')[1]!.body).not.toHaveProperty('link');
  });

  test('why somebody has to sign in again is said', async ({ page }) => {
    await serve(page, {}, (a) =>
      a.what === 'POST /auth/refresh'
        ? [401, { ok: false, error: 'signed_out', why: 'reused' }]
        : undefined,
    );
    await page.goto('/account/');
    await expect(page.getByTestId('before')).toContainText('used in two places');
  });

  test('a server that fails meanwhile does not say that nobody is signed in', async ({ page }) => {
    let broken = true;
    await serve(page, { signedIn: true }, (a) =>
      broken && a.what === 'GET /account' ? [503, { ok: false, error: 'unavailable' }] : undefined,
    );
    await page.goto('/account/');
    await expect(page.getByTestId('account-away')).toBeVisible();
    broken = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByTestId('hello')).toBeVisible();
  });

  test('two tabs with old cookies ask for new ones once', async ({ context }) => {
    let fresh = false;
    let renewed = 0;
    const tabs = [await context.newPage(), await context.newPage()];
    for (const page of tabs)
      await serve(page, { signedIn: true }, (a) => {
        if (a.what === 'POST /auth/refresh') {
          fresh = true;
          renewed++;
          return [200, { ok: true }];
        }
        return !fresh && a.what !== 'GET /config'
          ? [401, { ok: false, error: 'sign_in' }]
          : undefined;
      });
    await Promise.all(tabs.map((p) => p.goto('/account/')));
    for (const page of tabs) await expect(page.getByTestId('hello')).toBeVisible();
    expect(renewed).toBe(1);
  });
});

test.describe('the account', () => {
  test('name, country and language are kept, and faults stand at their field', async ({ page }) => {
    let refuse = false;
    const s = await serve(page, { signedIn: true }, (a) =>
      refuse && a.what === 'PATCH /account'
        ? [422, { ok: false, error: 'invalid', fields: { name: 'too_long' } }]
        : undefined,
    );
    await page.goto('/account/');
    const you = page.getByTestId('you');
    await you.locator('#you-name').fill('Asha R');
    await you.locator('#you-country').selectOption('IN');
    await you.locator('#you-lang').selectOption('ta');
    await you.getByRole('button', { name: 'Save' }).click();
    await expect(you.getByRole('status')).toHaveText('Saved');
    expect(s.of('PATCH /account')[0]!.body).toEqual({ name: 'Asha R', lang: 'ta', country: 'IN' });
    await expect(page.getByTestId('hello')).toHaveText('Hello Asha R');
    await expect(page.getByTestId('ways')).toHaveText('Code by email');
    refuse = true;
    await you.getByRole('button', { name: 'Save' }).click();
    await expect(you.locator('#you-name')).toHaveAccessibleDescription(/too long/);
  });

  test('players: add, change, delete', async ({ page }) => {
    const s = await serve(page, { signedIn: true });
    await page.goto('/account/');
    const part = page.getByTestId('players');
    await expect(part).toContainText('Kavi');
    await expect(part).toContainText('Fox, 8 to 12');
    await part.getByRole('button', { name: 'Add a player' }).click();
    await expect(part.locator('#player-name')).toBeFocused();
    await part.getByRole('button', { name: 'Save' }).click();
    await expect(part.locator('#player-name')).toHaveAccessibleDescription(/fill this in/);
    await part.locator('#player-name').fill('Mina');
    await part.locator('#player-avatar').selectOption('owl');
    await part.locator('#player-age').selectOption({ label: 'Under 8' });
    // No game reads a player's language, difficulty or aids yet, so nothing is promised.
    await expect(part.locator('select')).toHaveCount(2);
    await expect(part.locator('input[type=checkbox]')).toHaveCount(0);
    await part.getByRole('button', { name: 'Save' }).click();
    await expect(part).toContainText('Owl, Under 8');
    await expect(part.getByRole('button', { name: 'Add a player' })).toBeFocused();
    expect(s.of('POST /profiles')).toHaveLength(1);
    expect(s.of('POST /profiles')[0]!.body).toEqual({
      id: expect.any(String),
      name: 'Mina',
      avatar: 'owl',
      ageGroup: 'under8',
    });
    expect(s.of('POST /profiles')[0]!.body!.id).toMatch(/^[0-9a-f-]{36}$/);

    await part.getByRole('button', { name: 'Change: Kavi' }).click();
    await part.locator('#player-name').fill('Kavin');
    await part.getByRole('button', { name: 'Save' }).click();
    await expect(part.getByRole('button', { name: 'Change: Kavin' })).toBeFocused();

    await part.getByRole('button', { name: 'Delete: Kavin' }).click();
    await expect(part).toContainText('Delete Kavin?');
    await page.keyboard.press('Escape');
    await expect(part.getByRole('button', { name: 'Delete: Kavin' })).toBeFocused();
    expect(s.asked.some((a) => a.what.startsWith('DELETE'))).toBe(false);
    await part.getByRole('button', { name: 'Delete: Kavin' }).click();
    await part.getByRole('button', { name: 'Yes, delete' }).click();
    await expect(part).not.toContainText('Kavin');
    await expect(part).toContainText('Mina');
  });

  test('a player’s name that the server does not take', async ({ page }) => {
    await serve(page, { signedIn: true }, (a) =>
      a.what === 'POST /profiles'
        ? [422, { ok: false, error: 'invalid', fields: { name: 'invalid' } }]
        : undefined,
    );
    await page.goto('/account/');
    const part = page.getByTestId('players');
    await part.getByRole('button', { name: 'Add a player' }).click();
    await part.locator('#player-name').fill('98765 43210');
    await part.getByRole('button', { name: 'Save' }).click();
    await expect(part.locator('#player-fault')).toHaveText('Please check this.');
    await expect(part.locator('#player-name')).toHaveValue('98765 43210');
  });

  test('devices: rename, sign out one, sign out all others', async ({ page }) => {
    const s = await serve(page, { signedIn: true });
    await page.goto('/account/');
    const part = page.getByTestId('devices');
    await expect(part.locator('li').first()).toContainText('This browser');
    await expect(part.getByRole('button', { name: 'Sign out: Chrome, Linux' })).toHaveCount(0);
    await part.getByRole('button', { name: 'Rename: Sony BRAVIA' }).click();
    await part.locator('#device-name').fill('Living room');
    await page.keyboard.press('Enter');
    await expect(part.getByRole('button', { name: 'Rename: Living room' })).toBeFocused();
    await part.getByRole('button', { name: 'Sign out all other devices' }).click();
    await part.getByRole('button', { name: 'Yes, sign out' }).click();
    await expect(part.getByRole('status')).toContainText('All other devices');
    await expect(part).not.toContainText('Living room');
    expect(s.of('POST /auth/logout-all')[0]!.body).toEqual({ keepThis: true });
    await page.unrouteAll();
    const again = await serve(page, { signedIn: true });
    await page.reload();
    await part.getByRole('button', { name: 'Sign out: Sony BRAVIA' }).click();
    await part.getByRole('button', { name: 'Yes, sign out' }).click();
    await expect(part).not.toContainText('Sony BRAVIA');
    expect(again.of(`DELETE /account/devices/${other.id}`)).toHaveLength(1);
  });

  test('choices are off until they are made, and go back when they are not kept', async ({
    page,
  }) => {
    let refuse = false;
    const s = await serve(page, { signedIn: true }, (a) =>
      refuse && a.what === 'PATCH /account' ? 'offline' : undefined,
    );
    await page.goto('/account/');
    const part = page.getByTestId('privacy');
    const [usage, news] = [part.getByLabel('Send usage figures'), part.getByLabel('News by email')];
    await expect(usage).not.toBeChecked();
    await expect(news).not.toBeChecked();
    await usage.check();
    await expect(part.getByRole('status')).toHaveText('Saved');
    expect(s.of('PATCH /account')[0]!.body).toEqual({ analytics: true });
    refuse = true;
    await news.click();
    await expect(part.getByRole('alert')).toContainText('No connection');
    await expect(news).not.toBeChecked();
    await expect(usage).toBeChecked();
  });

  test('history, the file with everything, and signing out', async ({ page }) => {
    const s = await serve(page, { signedIn: true });
    await page.goto('/account/');
    await expect(page.getByTestId('history')).toContainText('The account was opened');
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export').click(),
    ]);
    expect(file.suggestedFilename()).toMatch(/^my-account-\d{4}-\d\d-\d\d\.json$/);
    await page.getByTestId('sign-out').click();
    await expect(page.getByTestId('sign-in-form')).toBeVisible();
    await expect(page.locator('h1')).toBeFocused();
    expect(s.of('POST /auth/logout')).toHaveLength(1);
    await expect(page.locator('main')).not.toContainText('asha@example.com');
  });
});

test.describe('deleting an account', () => {
  test('without being signed in: address, code, tick, done', async ({ page }) => {
    const s = await serve(page);
    await page.goto('/account/delete/');
    await page.locator('#delete-email').fill('asha@example.com');
    await page.getByTestId('send-code').click();
    await expect(page.getByTestId('code-form')).toContainText('asha@example.com');
    await page.locator('#account-code').fill('123456');
    // Nothing that cannot be undone happens by itself.
    await page.waitForTimeout(300);
    expect(s.of('DELETE /account')).toEqual([]);
    await page.getByTestId('code-go').click();
    await expect(page.locator('#delete-sure')).toBeFocused();
    await expect(page.locator('#delete-sure')).toHaveAccessibleDescription(/tick the box/);
    expect(s.of('DELETE /account')).toEqual([]);
    await page.locator('#delete-sure').check();
    await page.getByTestId('code-go').click();
    await expect(page.getByRole('heading', { name: 'The account is deleted' })).toBeFocused();
    expect(s.of('DELETE /account')[0]!.body).toEqual({
      challenge: challenge.challenge,
      code: '123456',
    });
    expect(s.of('POST /account/delete/request')[0]!.body).toEqual({
      lang: 'en',
      email: 'asha@example.com',
    });
    expect(s.of('POST /auth/email/request')).toEqual([]);
    expect(s.outside).toEqual([]);
  });

  test('an address without an account is told so, after the code proved it', async ({ page }) => {
    await serve(page, {}, (a) =>
      a.what === 'DELETE /account' ? [404, { ok: false, error: 'not_found' }] : undefined,
    );
    await page.goto('/account/delete/');
    await page.locator('#delete-email').fill('nobody@example.com');
    await page.getByTestId('send-code').click();
    await page.locator('#account-code').fill('123456');
    await page.locator('#delete-sure').check();
    await page.getByTestId('code-go').click();
    await expect(page.locator('#account-code-fault')).toContainText('no account with this address');
  });

  test('from the account, in Tamil, with a wrong code first', async ({ page }) => {
    const s = await serve(page, { signedIn: true });
    await page.goto('/ta/account/');
    await page.locator('#remove a').click();
    await expect(page).toHaveURL('/ta/account/delete/');
    await expect(page.getByTestId('deletion-in')).toContainText('asha@example.com');
    await page.getByTestId('send-code').click();
    await page.locator('#delete-sure').check();
    await page.locator('#account-code').fill('111111');
    await page.getByTestId('code-go').click();
    await expect(page.locator('#account-code-fault')).toContainText('மீதமுள்ள முயற்சிகள்: 4');
    await page.locator('#account-code').fill('123456');
    await page.getByTestId('code-go').click();
    await expect(page.getByTestId('deletion-done')).toContainText('கணக்கு நீக்கப்பட்டது');
    expect(s.of('POST /account/delete/request')[0]!.body).toEqual({ lang: 'ta' });
    await page.goto('/ta/account/');
    await expect(page.getByTestId('sign-in-form')).toBeVisible();
  });
});

test('everything works with the keyboard alone', async ({ page }) => {
  await serve(page, { google: false });
  await page.setViewportSize(wide);
  await page.goto('/');
  await page.getByTestId('sign-in').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/account/');
  await expect(page.locator('#account-email')).toBeVisible();
  /** Tab until the focus stands there; never more than the page has to offer. */
  const reach = async (what: string) => {
    for (let i = 0; i < 60; i++) {
      if (await page.locator(what).evaluate((e) => e === document.activeElement)) return;
      await page.keyboard.press('Tab');
    }
    throw new Error(`The keyboard does not reach ${what}`);
  };
  await reach('#account-email');
  await page.keyboard.type('asha@example.com');
  await page.keyboard.press('Enter');
  await expect(page.locator('#account-code')).toBeFocused();
  await page.keyboard.type('123456');
  await expect(page.locator('h1')).toBeFocused();
  await reach('[data-open="new"]');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Mina');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-open="new"]')).toBeFocused();
  await expect(page.getByTestId('players')).toContainText('Mina');
});

test('the account fits every width, in both languages, and can be pressed with a finger', async ({
  page,
}) => {
  await serve(page, { signedIn: true });
  for (const path of ['/account/', '/ta/account/', '/account/delete/', '/ta/account/delete/'])
    for (const width of [360, 390, 481, 560, 601, 661, 768, 901, 1024, 1311, 1440, 1512, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await expect(page.locator('[data-testid=players], [data-testid=deletion-in]')).toBeVisible();
      const seen = await page.evaluate(() => {
        const w = document.documentElement.clientWidth;
        const all = [...document.querySelectorAll<HTMLElement>('body *')].filter(
          (e) => e.getClientRects().length && !e.closest('svg, .hide'),
        );
        const box = (e: Element) => e.getBoundingClientRect();
        // The parts of the bar must not lie over each other.
        const bar = [...document.querySelectorAll('.bar > *, .right > *')].filter(
          (e) => box(e).width,
        );
        const over = bar.flatMap((a) =>
          bar
            .filter((b) => a !== b && !a.contains(b) && !b.contains(a))
            .filter((b) => box(a).left < box(b).left && box(a).right > box(b).left + 1)
            .map((b) => `${a.className} over ${b.className}`),
        );
        return {
          wide: all.filter((e) => box(e).right > w + 1 || box(e).left < -1).map((e) => e.className),
          small: all
            .filter(
              (e) =>
                e.closest('main') &&
                e.matches('button, .btn, label.tick, select, input:not([type=checkbox])'),
            )
            .filter((e) => box(e).height < 43.5)
            .map((e) => e.textContent?.trim().slice(0, 30)),
          over,
        };
      });
      expect(seen, `${path} at ${width}`).toEqual({ wide: [], small: [], over: [] });
    }
});

test('the download page says what is free, and offers an account only when there is one', async ({
  page,
}) => {
  await serve(page, { on: false });
  await page.goto('/download/');
  await expect(page.getByTestId('free')).toContainText('No card');
  await expect(page.getByTestId('free')).toContainText('No account needed');
  await expect(page.getByTestId('free')).not.toContainText('optional');
  await page.unrouteAll();
  await serve(page);
  await page.goto('/download/');
  await expect(page.getByTestId('free')).toContainText('An account is optional');
  await expect(page.getByTestId('free').locator('a[href="/account/"]')).toBeVisible();
});
