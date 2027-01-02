/** What visitors do: menus, languages, the enquiry, the calculator. */
import { expect, test, type Page } from '@playwright/test';
import { released } from '../src/catalogue';

/** Opens the detailed form where a page shows the short one, and fills it in. */
async function fill(page: Page) {
  const more = page.getByRole('button', { name: 'Use the detailed form' });
  if (await more.count()) await more.click();
  await page.getByTestId('enquiry').locator('[autocomplete=name]').fill('Anitha R');
  await page.locator('#enquiry-category').selectOption('mall');
  await page.locator('#enquiry-email').fill('anitha@example.com');
  await page.locator('#enquiry-contactBy').selectOption('email');
  await page.locator('#enquiry-consent').check();
}

test('the large menu opens, closes with Escape and leads on', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const button = page.locator('[data-panel=solutions]');
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(button).toBeFocused();
  await button.press('Enter');
  await page.locator('.panel').getByText('Shopping malls').click();
  await expect(page).toHaveURL('/solutions/malls/');
  await expect(page.locator('.panel')).toHaveCount(0);
});

test('from one industry to the next, also with the back button', async ({ page }) => {
  await page.goto('/solutions/schools/');
  const first = await page.locator('h1').innerText();
  await page.locator('footer').getByText('Shopping malls').click();
  await expect(page.locator('h1')).not.toHaveText(first);
  await page.goBack();
  await expect(page.locator('h1')).toHaveText(first);
});

test('the small menu leads on and lets the page scroll again', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.burger').click();
  await page.locator('.small-menu').getByRole('button', { name: 'Business' }).click();
  await page.locator('.small-menu').getByText('Revenue calculator').click();
  await expect(page).toHaveURL('/business/calculator/');
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');
});

test('the other language is the same page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/hardware/');
  await page.locator('header').getByText('தமிழ்').click();
  await expect(page).toHaveURL('/ta/hardware/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ta');
});

test('an enquiry: faults first, then the reference', async ({ page }) => {
  let sent: Record<string, unknown> = {};
  await page.route('**/api/enquiries', async (route) => {
    sent = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ status: 201, json: { ok: true, reference: 'ENQ-2701-7K4QX' } });
  });
  await page.goto('/solutions/malls/');
  await page.getByTestId('send').click();
  await expect(page.locator('#quick-name')).toBeFocused();
  await expect(page.locator('#quick-name')).toHaveAttribute('aria-invalid', 'true');
  expect(sent).toEqual({});
  await fill(page);
  await page.getByTestId('send').click();
  await expect(page.getByTestId('reference')).toHaveText('ENQ-2701-7K4QX');
  expect(sent).toMatchObject({
    kind: 'demo',
    name: 'Anitha R',
    category: 'mall',
    solution: 'malls',
    country: 'IN',
    lang: 'en',
    page: '/solutions/malls/',
    consent: true,
    website: '',
  });
  expect(sent.key).toMatch(/^[0-9a-f-]{36}$/);
});

test('a failed enquiry says so and loses nothing, also after a reload', async ({ page }) => {
  await page.route('**/api/enquiries', (r) =>
    r.fulfill({ status: 503, json: { ok: false, error: 'unavailable' } }),
  );
  await page.goto('/contact/?kind=partnership&solution=operator&form=full');
  await expect(page.locator('input[value=partnership]')).toBeChecked();
  await expect(page.locator('#enquiry-solution')).toHaveValue('operator');
  await fill(page);
  await page.locator('#enquiry-message').fill('Two stations in Madurai');
  await page.getByTestId('send').click();
  await expect(page.getByTestId('enquiry-failed')).toContainText('could not be saved');
  await page.reload();
  await expect(page.locator('#enquiry-message')).toHaveValue('Two stations in Madurai');
  await expect(page.locator('#enquiry-email')).toHaveValue('anitha@example.com');
  await expect(page.locator('#enquiry-consent')).not.toBeChecked();
});

test('the calculation goes with the enquiry', async ({ page }) => {
  let sent: { calculator?: Record<string, Record<string, number>> } = {};
  await page.route('**/api/enquiries', async (route) => {
    sent = route.request().postDataJSON() as typeof sent;
    await route.fulfill({ status: 201, json: { ok: true, reference: 'ENQ-2701-ABCDE' } });
  });
  await page.goto('/business/calculator/');
  const costs = ['rental', 'staff', 'venue', 'software', 'maintenance', 'marketing', 'other'];
  for (const c of costs) await page.getByTestId(c).fill('0');
  await page.getByTestId('other').fill('15000');
  await page.getByTestId('price').fill('50');
  await page.getByTestId('sessionsPerDay').fill('40');
  await page.getByTestId('daysPerMonth').fill('26');
  await page.getByTestId('stations').fill('1');
  await expect(page.getByTestId('result')).toContainText('37,000');
  await fill(page);
  await page.getByTestId('send').click();
  await expect(page.getByTestId('reference')).toBeVisible();
  expect(sent.calculator).toMatchObject({
    model: 'gaming-centre',
    currency: 'INR',
    results: { monthlyRevenue: 52000, monthlySurplus: 37000, annualSurplus: 444000 },
  });
});

test('nothing moves by itself for those who asked for that', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', baseURL });
  const page = await context.newPage();
  await page.goto('/');
  await page.waitForTimeout(800);
  expect(
    await page.evaluate(() => [...document.querySelectorAll('video')].every((v) => v.paused)),
  ).toBe(true);
  await context.close();
});

/** Fills in what is needed. */
async function complete(page: import('@playwright/test').Page, email: string) {
  await page.locator('[autocomplete=name]').fill('Asha');
  await page.locator('#enquiry-category').selectOption('school');
  await page.locator('#enquiry-email').fill(email);
  await page.locator('#enquiry-contactBy').selectOption('email');
  await page.locator('#enquiry-consent').check();
}
type Sent = { key: string; email: string; seconds: number; kind: string };

test('a lost answer: the same enquiry goes again, also after a reload', async ({ page }) => {
  const sent: Sent[] = [];
  await page.route('**/api/enquiries', async (route) => {
    sent.push(route.request().postDataJSON() as Sent);
    if (sent.length < 3) return route.abort();
    await route.fulfill({ status: 200, json: { ok: true, reference: 'ENQ-2612-ABCDE' } });
  });
  await page.goto('/contact/?form=full');
  await complete(page, 'wrong@example.com');
  await page.getByText('Ask for a quotation').click();
  await page.getByTestId('send').click();
  await expect(page.getByTestId('enquiry-failed')).toContainText('do not know whether');
  await page.locator('#enquiry-email').fill('right@example.com');
  await page.getByTestId('send').click();
  await expect.poll(() => sent.length).toBe(2);
  await page.waitForTimeout(3100);
  await page.reload();
  await expect(page.locator('#enquiry-email')).toHaveValue('right@example.com');
  await page.locator('#enquiry-consent').check();
  await page.getByTestId('send').click();
  await expect(page.getByTestId('reference')).toHaveText('ENQ-2612-ABCDE');
  expect(new Set(sent.map((s) => s.key)).size).toBe(1);
  expect(sent[2]).toMatchObject({ email: 'right@example.com', kind: 'quote' });
  expect(sent[2]!.seconds, 'a reload does not make a person look like a robot').toBeGreaterThan(2);
  // The next one is another enquiry.
  await page.getByText('Send another').click();
  await page.locator('#enquiry-consent').check();
  await page.getByTestId('send').click();
  await expect.poll(() => sent.length).toBe(4);
  expect(sent[3]!.key).not.toBe(sent[0]!.key);
});

test('whoever goes on reading while it is sent still gets the reference', async ({ page }) => {
  await page.route('**/api/enquiries', async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.fulfill({ status: 201, json: { ok: true, reference: 'ENQ-2612-LATER' } });
  });
  await page.goto('/contact/?form=full');
  await complete(page, 'asha@example.com');
  await page.getByTestId('send').click();
  await page.locator('footer').getByRole('link', { name: 'Shopping malls' }).click();
  await expect(page.getByTestId('reference')).toHaveText('ENQ-2612-LATER');
});

test('the form works with storage switched off', async ({ page }) => {
  await page.addInitScript(() => {
    for (const k of ['getItem', 'setItem', 'removeItem'] as const)
      Storage.prototype[k] = () => {
        throw new DOMException('blocked', 'SecurityError');
      };
  });
  await page.route('**/api/enquiries', (route) =>
    route.fulfill({ status: 201, json: { ok: true, reference: 'ENQ-2612-NOSTO' } }),
  );
  const faults: string[] = [];
  page.on('pageerror', (e) => faults.push(e.message));
  await page.goto('/contact/?form=full');
  await complete(page, 'asha@example.com');
  await page.getByTestId('send').click();
  await expect(page.getByTestId('enquiry-done')).toBeFocused();
  expect(faults).toEqual([]);
});

test('figures of the calculator stay for the visit', async ({ page }) => {
  await page.goto('/business/calculator/');
  await page.getByTestId('price').fill('777');
  await page.getByTestId('investment').fill('350.000');
  await page.locator('footer').getByRole('link', { name: 'About' }).click();
  await expect(page).toHaveURL(/about/);
  await page.goBack();
  await expect(page.getByTestId('price')).toHaveValue('777');
  await expect(page.getByTestId('investment')).toHaveValue('3,50,000');
});

test('the small menu lets go: turned tablet, same page, keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 834, height: 1194 });
  await page.goto('/technology/');
  const burger = page.locator('.burger');
  const menu = page.locator('.small-menu');
  await burger.click();
  for (let i = 0; i < 16; i++) await page.keyboard.press('Tab');
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('main')))).toBe(false);
  await page.setViewportSize({ width: 1366, height: 1024 });
  await expect(menu).toHaveCount(0);
  await page.setViewportSize({ width: 834, height: 1194 });
  await burger.click();
  await menu.getByRole('link', { name: 'Technology' }).click();
  await expect(menu).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');
});

test('another language keeps what the address carries', async ({ page }) => {
  await page.goto('/contact/?kind=partnership');
  await page.locator('footer').getByRole('link', { name: 'தமிழ்' }).click();
  await expect(page).toHaveURL(/\/ta\/contact\/\?kind=partnership/);
});

test('a part of the site that does not load: the page comes whole', async ({ page }) => {
  await page.goto('/');
  await page.route(/assets\/AboutPage-.*\.js/, (route) => route.abort());
  await page.locator('footer').getByRole('link', { name: 'About' }).click();
  await expect(page).toHaveURL(/\/about\/$/);
  await expect(page.locator('h1')).toBeVisible();
});

test('the short calculator on the home page counts like the full one and hands over', async ({
  page,
}) => {
  await page.goto('/');
  // The example of the plan: 50 a round, 40 rounds, 26 days, 15000 of costs.
  await page.getByTestId('short-price').fill('50');
  await page.getByTestId('short-sessionsPerDay').fill('40');
  await page.getByTestId('short-daysPerMonth').fill('26');
  await page.getByTestId('short-costs').fill('15000');
  await page.getByTestId('short-investment').fill('185000');
  await expect(page.getByTestId('short-revenue')).toHaveText('₹52,000');
  await expect(page.getByTestId('short-surplus')).toHaveText('₹37,000');
  await expect(page.getByTestId('short-payback')).toHaveText('5 months');
  // Costs above the takings are called a shortfall, not a surplus.
  await page.getByTestId('short-costs').fill('60000');
  await expect(page.locator('.result .main')).toContainText('shortfall');
  await page.getByTestId('short-costs').fill('15000');
  await page.getByRole('link', { name: 'Open the complete calculator' }).click();
  await expect(page).toHaveURL(/business\/calculator/);
  await expect(page.getByTestId('price')).toHaveValue('50');
  await expect(page.getByTestId('result')).toContainText('37,000');
  await page.goBack();
  await expect(page.getByTestId('short-surplus')).toHaveText('₹37,000');
  // Another model has its own figures; events are counted by the month.
  await page.getByText('Event rental', { exact: true }).click();
  await expect(page.getByTestId('short-eventsPerMonth')).toBeVisible();
  await expect(page.getByTestId('short-daysPerMonth')).toHaveCount(0);
});

test('the front page says at once what it is, and both ways on lead there', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Your Body Is the Controller.');
  await expect(page.locator('.hero')).toContainText('Move More. Play More. Wow More.');
  await expect(page.locator('.hero .btn').nth(1)).toHaveText('Request a Business Demo');
  await expect(page.locator('.hero .btn').nth(1)).toHaveAttribute('href', '/contact/?kind=demo');
  await expect(page.locator('.hero img')).toHaveAttribute('loading', 'eager');
  const answer = await page.locator('.answer').innerText();
  expect(answer).toMatch(/^MoveNWow is a camera-based motion gaming platform that enables players/);
  for (const g of released) {
    const link = page.locator(`#games a[href="${g.path}"]`);
    await expect(link, g.name).toHaveCount(1);
  }
  await page.getByTestId('home-get').click();
  await expect(page).toHaveURL('/download/');
  await page.goto('/ta/');
  await expect(page.locator('h1')).toHaveText('உங்கள் உடலே கன்ட்ரோலர்.');
});

test('the download shows the version of the newest app, and works without one', async ({
  page,
}) => {
  const button = page.getByTestId('download');
  await page.route('**/api/app', (r) =>
    r.fulfill({ json: { build: 1798738307, size: 47473705, version: '1.10' } }),
  );
  await page.goto('/download/');
  await expect(page.getByTestId('app-version')).toContainText('Version 1.10');
  await expect(page.getByTestId('app-version')).toContainText('31 Dec 2026, 11:01 pm');
  await expect(page.getByTestId('app-version')).toContainText('45 MB');
  await expect(button).toHaveAttribute('href', 'https://movenwow.com/movenwow.apk');
  await expect(page.locator('.stack.get')).toContainText('movenwow.com/app');
  // The structured data names it as well, which no finished page does.
  const data = page.locator('script[type="application/ld+json"]');
  await expect.poll(() => data.textContent()).toContain('"softwareVersion":"1.10"');
  await page.goto('/ta/');
  await page.getByTestId('home-app').scrollIntoViewIfNeeded();
  await expect(page.locator('.free.app')).toContainText('1.10');
  await page.getByTestId('home-app').click();
  await expect(page.getByTestId('app-version')).toContainText('பதிப்பு 1.10');
  // Also after a way within the site, where the head of the page is made anew.
  await expect.poll(() => data.textContent()).toContain('"softwareVersion":"1.10"');
  await expect(data).toHaveCount(1);

  for (const answer of [
    { json: { build: null, size: null, version: null } },
    { json: { build: 'soon', size: 1 } },
    { status: 503, json: { ok: false } },
  ]) {
    await page.unroute('**/api/app');
    await page.route('**/api/app', (r) => r.fulfill(answer));
    await page.goto('/download/');
    await expect(button).toBeVisible();
    await expect(page.getByTestId('app-version')).toHaveText(
      'The button always gives you the newest version.',
    );
    await expect(page.getByTestId('app-version')).not.toContainText(/\d/);
  }

  // The app from before there were numbers: when it was made, and no number for it.
  await page.unroute('**/api/app');
  await page.route('**/api/app', (r) =>
    r.fulfill({ json: { build: 1798738307, size: 47473705, version: null } }),
  );
  await page.goto('/download/');
  await expect(page.getByTestId('app-version')).toContainText('31 Dec 2026, 11:01 pm');
  await expect(page.getByTestId('app-version')).toContainText('newest version');
  await expect(page.getByTestId('app-version')).not.toContainText('Version');
});
