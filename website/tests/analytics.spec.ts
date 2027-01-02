/** Visitor statistics: nothing without an ID, nothing before a yes, and nothing about the visitor after it. */
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/** The content policy as the hosting sends it: what it forbids has to fail here too. */
const policy = /Content-Security-Policy "([^"]+)"/.exec(
  readFileSync(new URL('../server/public/.htaccess', import.meta.url), 'utf8'),
)![1]!;
const google =
  /^https:\/\/([\w-]+\.)*(google|googletagmanager|google-analytics|doubleclick)\.[a-z.]+\//;

/** A website with these IDs. Google is played here: no request ever leaves the computer. */
async function open(page: Page, analytics: object | null, path = '/') {
  const asked: string[] = [];
  const faults: string[] = [];
  page.on('console', (m) => /Content Security Policy/i.test(m.text()) && faults.push(m.text()));
  page.on('pageerror', (e) => faults.push(e.message));
  await page.route(google, async (route) => {
    asked.push(route.request().url());
    await route.fulfill({
      contentType: 'text/javascript',
      body: 'window.played = (window.played || 0) + 1',
    });
  });
  await page.route('**/api/settings', (r) => r.fulfill({ json: analytics ? { analytics } : {} }));
  await page.route(
    (url) => url.hostname === 'localhost' && url.pathname.endsWith('/'),
    async (route) => {
      if (route.request().resourceType() !== 'document') return route.fallback();
      const answer = await route.fetch();
      await route.fulfill({
        response: answer,
        headers: { ...answer.headers(), 'content-security-policy': policy },
      });
    },
  );
  await page.goto(path);
  await settled(page);
  return { asked, faults };
}
/** The settings have come and what follows from them has happened. */
const settled = (page: Page) => page.waitForLoadState('networkidle');
const bar = (page: Page) => page.getByTestId('ask');
const allow = async (page: Page) => {
  await page.getByTestId('ask-yes').click();
  await expect.poll(() => named(page, 'page_view')).toHaveLength(1);
};

type Given = Record<string, string>;
/** What was handed to Google's script, as [command, name, values]. */
const layer = (page: Page) =>
  page.evaluate(() =>
    ((window as unknown as { dataLayer?: object[] }).dataLayer ?? []).map(
      (x) =>
        JSON.parse(
          JSON.stringify('length' in x ? Array.from(x as ArrayLike<unknown>) : x),
        ) as unknown,
    ),
  );
const named = async (page: Page, name: string): Promise<Given[]> =>
  (await layer(page)).flatMap((x) =>
    Array.isArray(x)
      ? x[0] === 'event' && x[1] === name
        ? [x[2] as Given]
        : []
      : (x as Given).event === name
        ? [x as Given]
        : [],
  );
/** The press counts, the page stays. */
const stay = (page: Page) =>
  page.evaluate(() =>
    document.addEventListener('click', (e) => {
      if ((e.target as Element).closest('a[href*="wa.me"], a[href$=".apk"]')) e.preventDefault();
    }),
  );
const ga4 = { ga4: 'G-TEST000000' };
const keptAt = (page: Page) => page.evaluate(() => localStorage.getItem('site.statistics'));

test('without an ID: no question, no request, nothing kept', async ({ page, context }) => {
  const { asked, faults } = await open(page, null);
  await page.getByTestId('home-get').click();
  await expect(page).toHaveURL('/download/');
  await settled(page);
  await expect(bar(page)).toHaveCount(0);
  await expect(page.getByTestId('statistics')).toHaveCount(0);
  expect(await layer(page)).toEqual([]);
  expect(await keptAt(page)).toBeNull();
  expect(await context.cookies()).toEqual([]);
  expect([asked, faults]).toEqual([[], []]);
  await page.goto('/privacy/');
  await expect(page.locator('main')).toContainText('no visitor analytics');
  await expect(page.locator('#statistics')).toHaveCount(0);
});

test('with an ID nothing goes out before the answer, nor after a no', async ({ page }) => {
  const { asked, faults } = await open(page, ga4);
  await expect(bar(page)).toBeVisible();
  const [no, yes] = await Promise.all(
    ['ask-no', 'ask-yes'].map((id) =>
      page.getByTestId(id).evaluate((e) => {
        const { color, backgroundColor, borderColor, font } = getComputedStyle(e);
        const { width, height } = e.getBoundingClientRect();
        return { color, backgroundColor, borderColor, font, width, height };
      }),
    ),
  );
  expect(no).toEqual(yes);
  await page.locator('footer').getByRole('link', { name: 'About' }).click();
  await expect(page).toHaveURL('/about/');
  await expect(bar(page)).toBeVisible();
  expect(asked).toEqual([]);
  expect(await layer(page)).toEqual([]);
  await page.getByTestId('ask-no').click();
  await expect(bar(page)).toHaveCount(0);
  await page.reload();
  await settled(page);
  await expect(page.getByTestId('statistics')).toBeVisible();
  await expect(bar(page)).toHaveCount(0);
  expect(await keptAt(page)).toMatch(/^\{"choice":"no","on":"\d{4}-\d\d-\d\d"\}$/);
  expect([asked, faults]).toEqual([[], []]);
});

test('after a yes one script, no advertising, and each page once', async ({ page }) => {
  const { asked, faults } = await open(
    page,
    ga4,
    '/contact/?kind=quote&solution=malls&utm_source=whatsapp&utm_campaign=a@example.com#enquiry',
  );
  await allow(page);
  await expect
    .poll(() => asked)
    .toEqual(['https://www.googletagmanager.com/gtag/js?id=G-TEST000000']);
  const first = (await layer(page)) as [string, string, Given][];
  expect(first[0]).toEqual([
    'consent',
    'default',
    {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
    },
  ]);
  expect(first[1]).toEqual(['consent', 'update', { analytics_storage: 'granted' }]);
  expect(first.find(([c]) => c === 'config')).toEqual([
    'config',
    'G-TEST000000',
    {
      campaign_source: 'whatsapp',
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_expires: 7776000,
      cookie_update: false,
      cookie_domain: 'none',
    },
  ]);
  const origin = new URL(page.url()).origin;
  await page.locator('footer').getByRole('link', { name: 'Technology' }).click();
  await expect.poll(() => named(page, 'page_view')).toHaveLength(2);
  // Another place on the same page is no other page.
  await page.goto('/technology/#top');
  await settled(page);
  const views = await named(page, 'page_view');
  expect(views.map((v) => v.page_location)).toEqual([
    `${origin}/contact/`,
    `${origin}/technology/`,
  ]);
  expect(JSON.stringify(await layer(page))).not.toMatch(/[?#]|@/);
  expect(faults).toEqual([]);
});

test('going from page to page: views, a game, the other language', async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 900 });
  const { asked } = await open(page, ga4);
  await allow(page);
  const origin = new URL(page.url()).origin;
  await page.locator('footer a[href="/experiences/"]').click();
  await page.locator('main a[href="/experiences/skybound/"]').first().click();
  await expect(page).toHaveURL('/experiences/skybound/');
  await expect.poll(() => named(page, 'game_view')).toHaveLength(1);
  await page.locator('header .language').click();
  await expect.poll(() => named(page, 'language_change')).toHaveLength(1);
  const views = await named(page, 'page_view');
  expect(views.map((v) => v.page_location)).toEqual(
    ['/', '/experiences/', '/experiences/skybound/', '/ta/experiences/skybound/'].map(
      (p) => origin + p,
    ),
  );
  expect(views[2]).toMatchObject({ page_referrer: `${origin}/experiences/` });
  expect(views[2]!.page_title).toContain('Skybound');
  expect((await named(page, 'game_view'))[0]).toMatchObject({ game: 'skybound' });
  expect((await named(page, 'language_change'))[0]).toMatchObject({ to: 'ta' });
  expect(asked).toHaveLength(1);
});

test('downloads and WhatsApp, with the place they were pressed in', async ({ page }) => {
  await open(page, ga4);
  await allow(page);
  await page.getByTestId('home-get').click();
  await expect(page).toHaveURL('/download/');
  await stay(page);
  await page.getByTestId('download').click();
  const clicks = await named(page, 'download_click');
  expect(clicks.map((c) => c.place)).toEqual(['home', 'download']);
  const files = await named(page, 'file_download');
  expect(files).toHaveLength(1);
  expect(files[0]).toMatchObject({
    file_name: 'movenwow.apk',
    file_extension: 'apk',
    place: 'download',
  });
  await page.locator('footer a[href="/contact/"]').click();
  await page.locator('main a[href*="wa.me"]').first().click();
  expect((await named(page, 'whatsapp_click')).map((c) => c.place)).toEqual(['contact']);
});

test('an enquiry counts once the server has kept it, and without a word of it', async ({
  page,
}) => {
  let status = 503;
  await page.route('**/api/enquiries', (r) =>
    r.fulfill(
      status === 201
        ? { status, json: { ok: true, reference: 'ENQ-2701-QUICK' } }
        : { status, json: { ok: false, error: 'unavailable' } },
    ),
  );
  await open(page, ga4, '/contact/?kind=demo&solution=malls');
  await allow(page);
  await page.locator('#quick-name').fill('Anitha R');
  await page.locator('#quick-reach').fill('+91 98765 43210');
  await page.locator('#quick-category').selectOption('mall');
  await page.locator('#quick-place').fill('Madurai');
  await page.locator('#quick-consent').check();
  await page.getByTestId('send').click();
  await expect(page.getByTestId('enquiry-failed')).toBeVisible();
  expect(await named(page, 'generate_lead')).toEqual([]);
  status = 201;
  await page.getByTestId('send').click();
  await expect(page.getByTestId('reference')).toBeVisible();
  const [lead, ...more] = await named(page, 'generate_lead');
  expect(more).toEqual([]);
  expect(lead).toMatchObject({ kind: 'demo', solution: 'malls' });
  expect(await named(page, 'demo_request')).toHaveLength(1);
  // The details that follow are no second enquiry.
  await page.getByTestId('add-details').click();
  await page.locator('#enquiry-contactBy').selectOption('phone');
  await page.getByTestId('send').click();
  await expect(page.getByTestId('enquiry-done')).toContainText('details have been added');
  expect(await named(page, 'generate_lead')).toHaveLength(1);
  const all = JSON.stringify(await layer(page));
  for (const word of ['Anitha', '98765', 'Madurai', 'QUICK']) expect(all).not.toContain(word);
});

test('the calculator once for each page, a demonstration when it begins', async ({ page }) => {
  await open(page, ga4, '/business/calculator/');
  await allow(page);
  expect(await named(page, 'calculator_use')).toEqual([]);
  await page.getByTestId('price').fill('50');
  await page.getByTestId('stations').fill('2');
  expect(await named(page, 'calculator_use')).toHaveLength(1);
  expect(JSON.stringify(await named(page, 'calculator_use'))).not.toContain('50');
  await page.goto('/demos/planner/');
  await expect.poll(() => named(page, 'page_view')).toHaveLength(1);
  await page.getByTestId('guests').fill('61');
  await page.getByTestId('hours').selectOption('4');
  await page.getByTestId('send-plan').click();
  await expect(page).toHaveURL(/contact/);
  expect((await named(page, 'demo_start')).map((d) => d.demo)).toEqual(['planner']);
  expect((await named(page, 'demo_complete')).map((d) => d.demo)).toEqual(['planner']);
});

test('a guide counts when it was read, not when it was opened', async ({ page }) => {
  await page.clock.install();
  await open(page, ga4, '/guides/what-is-motion-gaming/');
  await allow(page);
  await page.clock.runFor(40_000);
  expect(await named(page, 'guide_read')).toEqual([]);
  await page.locator('#sources').scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  await page.clock.runFor(2_000);
  await expect.poll(() => named(page, 'guide_read')).toHaveLength(1);
  await page.clock.runFor(60_000);
  expect((await named(page, 'guide_read')).map((g) => g.guide)).toEqual(['what-is-motion-gaming']);
});

test('a yes can be taken back, and the cookies go with it', async ({ page, context }) => {
  const { asked } = await open(page, ga4);
  await allow(page);
  await expect.poll(() => asked.length).toBe(1);
  await page.evaluate(() => {
    document.cookie = '_ga=GA1.1.1.1;path=/';
    document.cookie = '_ga_TEST000000=GS2.1.s1;path=/';
    document.cookie = 'other=1;path=/';
  });
  await page.getByTestId('statistics').click();
  await expect(bar(page)).toBeFocused();
  await expect(bar(page)).toContainText('At the moment you allow it');
  await page.keyboard.press('Escape');
  await expect(bar(page)).toHaveCount(0);
  await expect(page.getByTestId('statistics')).toBeFocused();
  await page.getByTestId('statistics').click();
  const again = page.waitForEvent('load');
  await page.getByTestId('ask-no').click();
  await again;
  await settled(page);
  await expect(bar(page)).toHaveCount(0);
  expect(await layer(page)).toEqual([]);
  expect(await page.evaluate(() => 'played' in window)).toBe(false);
  expect((await context.cookies()).map((c) => c.name)).toEqual(['other']);
  expect(asked).toHaveLength(1);
});

test('after twelve months it is asked again', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('site.statistics', '{"choice":"yes","on":"2020-01-01"}'),
  );
  const { asked } = await open(page, ga4);
  await expect(bar(page)).toBeVisible();
  expect(asked).toEqual([]);
});

for (const path of [
  '/account/',
  '/account/delete/',
  '/demos/class/',
  '/ta/demos/party-page/',
  '/app/?page=1',
  '/app/tv-test/',
])
  test(`nothing at all on ${path}`, async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('new')) localStorage.setItem('site.statistics', '{}');
    });
    const { asked } = await open(page, ga4, path);
    await expect(page.locator('footer')).toBeVisible();
    await expect(bar(page)).toHaveCount(0);
    await expect(page.getByTestId('statistics')).toHaveCount(0);
    expect(await layer(page)).toEqual([]);
    expect(asked).toEqual([]);
  });

test('from a counted page to one that is not: Google’s script does not come along', async ({
  page,
}) => {
  const { asked } = await open(page, ga4, '/download/');
  await allow(page);
  await expect.poll(() => asked.length).toBe(1);
  await page.getByTestId('tv-test-link').click();
  await expect(page).toHaveURL('/app/tv-test/');
  await settled(page);
  expect(await page.evaluate(() => 'played' in window || 'dataLayer' in window)).toBe(false);
  expect(asked).toHaveLength(1);
  // Back again it counts without another question.
  await page.goBack();
  await expect(page).toHaveURL('/download/');
  await expect.poll(() => named(page, 'page_view')).toHaveLength(1);
  await expect(bar(page)).toHaveCount(0);
});

test('a browser that says no for its owner is not asked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });
    localStorage.setItem('site.statistics', '{"choice":"yes","on":"2027-01-01"}');
  });
  const { asked } = await open(page, ga4);
  await expect(page.getByTestId('statistics')).toBeVisible();
  await expect(bar(page)).toHaveCount(0);
  await page.getByTestId('statistics').click();
  await expect(bar(page)).toContainText('asks websites not to follow you');
  await expect(page.getByTestId('ask-yes')).toHaveCount(0);
  await page.getByText('Close', { exact: true }).click();
  await expect(bar(page)).toHaveCount(0);
  expect(asked).toEqual([]);
});

test('with a Tag Manager only that is loaded, and events go to its list', async ({ page }) => {
  const { asked } = await open(page, { ...ga4, gtm: 'GTM-TEST000' });
  await allow(page);
  await expect
    .poll(() => asked)
    .toEqual(['https://www.googletagmanager.com/gtm.js?id=GTM-TEST000']);
  await page.getByTestId('home-get').click();
  expect((await named(page, 'download_click'))[0]).toMatchObject({
    event: 'download_click',
    place: 'home',
  });
  expect(((await layer(page)) as unknown[][]).some((x) => x[0] === 'config')).toBe(false);
});

test('by keyboard, in Tamil, and nothing of the page is hidden behind it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, ga4, '/ta/');
  // A button of the first screen stands where the question would: so it waits.
  await expect(bar(page)).toBeHidden();
  await page.mouse.move(200, 300);
  await page.mouse.wheel(0, 900);
  await expect(bar(page)).toBeVisible();
  await expect(bar(page)).toContainText('வருகை');
  // First the way to the content, then the question, then the menu.
  for (const at of [
    '.skip',
    '[data-testid=ask] a',
    '[data-testid=ask-no]',
    '[data-testid=ask-yes]',
  ]) {
    await page.keyboard.press('Tab');
    await expect(page.locator(at)).toBeFocused();
  }
  const top = (await bar(page).boundingBox())!.y;
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const end = (await page.locator('footer .ways').boundingBox())!;
  expect(end.y + end.height).toBeLessThanOrEqual(top);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(bar(page)).toHaveCount(0);
  await expect(page.locator('#main')).toBeFocused();
});

test('the privacy page says what is counted while there is an ID', async ({ page }) => {
  await open(page, ga4, '/privacy/');
  await expect(page.locator('#statistics')).toContainText('only after you have chosen');
  await expect(page.locator('main')).not.toContainText('no visitor analytics');
  await page.getByTestId('ask-no').click();
  await page.getByRole('button', { name: 'Change my choice' }).click();
  await expect(bar(page)).toBeFocused();
});
