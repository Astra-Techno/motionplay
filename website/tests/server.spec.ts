/**
 * The website and the server together, as on the hosting: a real enquiry from the form into the
 * database and the dashboard. Needs a server with an EMPTY database that is only for testing:
 *   SITE_SERVER=http://127.0.0.1:8088 SITE_SETUP_KEY=... npx playwright test server
 */
import { expect, test } from '@playwright/test';

const server = process.env.SITE_SERVER;
test.skip(!server, 'SITE_SERVER is not set');
test.describe.configure({ mode: 'serial' });
const [email, password] = ['owner@example.com', 'only-for-this-test-3917'];

test('set up, enquire, answer', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(server + '/admin/?p=setup');
  await page.locator('[name=key]').fill(process.env.SITE_SETUP_KEY ?? '');
  await page.locator('[name=name]').fill('Test owner');
  await page.locator('[name=email]').fill(email);
  await page.locator('[name=new]').fill(password);
  await page.locator('[name=again]').fill(password);
  await page.getByRole('button', { name: 'Set up' }).click();
  await expect(page.getByRole('heading').first()).toBeVisible();

  const faults: string[] = [];
  page.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await page.goto(server + '/ta/business/calculator/');
  await page.getByTestId('price').fill('120');
  await page.getByRole('button', { name: 'விரிவான படிவத்தைப் பயன்படுத்த' }).click();
  await page.locator('[autocomplete=name]').fill('மீனா க');
  await page.locator('#enquiry-phone').fill('+91 98765 43210');
  await page.locator('#enquiry-city').fill('Madurai');
  await page.locator('#enquiry-message').fill('<b>Two stations</b> & a "corner"');
  await page.locator('#enquiry-contactBy').selectOption('whatsapp');
  await page.locator('#enquiry-consent').check();
  await page.waitForTimeout(3200); // Faster than that is no person.
  await page.getByTestId('send').click();
  const reference = await page.getByTestId('reference').innerText();
  expect(reference).toMatch(/^[A-Z]+-\d{4}-[A-Z0-9]{5}$/);
  expect(faults, 'the content policy lets everything through that the page needs').toEqual([]);

  await page.goto(server + '/admin/');
  if (await page.locator('[name=password]').count()) {
    await page.locator('[name=email]').fill(email);
    await page.locator('[name=password]').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
  }
  await page.goto(server + '/admin/?p=leads');
  await expect(page.locator('table.list')).toContainText('மீனா க');
  await page.getByRole('link', { name: 'மீனா க' }).click();
  await expect(page.locator('body')).toContainText(reference);
  await expect(page.locator('body')).toContainText('<b>Two stations</b> & a "corner"');
  await expect(page.locator('body')).toContainText('Madurai');
  await page.locator('select[name=stage]').last().selectOption('contacted');
  if (process.env.SITE_PICTURE) await page.screenshot({ path: process.env.SITE_PICTURE });
});

test('a quick enquiry, and its details afterwards, are one enquiry in the dashboard', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto(server + '/contact/?kind=quote&solution=malls&setup=arena');
  await page.locator('#quick-name').fill('Ravi S');
  await page.locator('#quick-reach').fill('98765 43211');
  await page.locator('#quick-category').selectOption('mall');
  await page.locator('#quick-place').fill('திருச்சி');
  await page.locator('#quick-consent').check();
  await page.waitForTimeout(3200);
  await page.getByTestId('send').click();
  const reference = await page.getByTestId('reference').innerText();

  await page.goto(server + '/admin/');
  await page.locator('[name=email]').fill(email);
  await page.locator('[name=password]').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.goto(server + '/admin/?p=leads&form=quick');
  await expect(page.locator('table.list')).toContainText('திருச்சி');
  await expect(page.locator('table.list .tag')).toHaveText('Quick');
  await page.getByRole('link', { name: 'Ravi S' }).click();
  await expect(page.locator('main')).toContainText('Still open: company, space, budget');
  await expect(page.locator('main')).toContainText('Arena');
  const lead = page.url();

  await page.goto(server + '/contact/');
  await expect(page.getByTestId('quick-sent')).toContainText(reference);
  await page.getByTestId('add-details').click();
  await page.locator('#enquiry-company').fill('Example Mall');
  await page.locator('#enquiry-country').selectOption('IN');
  await page.locator('#enquiry-budget').selectOption('5l_15l');
  await page.locator('#enquiry-contactBy').selectOption('whatsapp');
  await page.getByTestId('send').click();
  await expect(page.getByTestId('reference')).toHaveText(reference);
  await page.goto(lead);
  await expect(page.locator('.tag')).toHaveText('Quick, details added');
  await expect(page.locator('main')).toContainText('Example Mall');
  await expect(page.locator('main')).toContainText(/They added details: .*company.*budget/);
  await expect(page.locator('main')).toContainText('Price');
  await page.goto(server + '/admin/?p=leads&find=Ravi');
  await expect(page.locator('.who')).toHaveCount(1);
});

test('a new name, colour, number and package reach the pages', async ({ page }) => {
  await page.goto(server + '/admin/');
  await page.locator('[name=email]').fill(email);
  await page.locator('[name=password]').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  const change = async (tab: string, name: string, value: string) => {
    await page.goto(`${server}/admin/?p=settings&tab=${tab}`);
    await page.locator(`[name="${name}"]`).fill(value);
    await page.getByRole('button', { name: 'Save' }).first().click();
  };
  await change('brand', 'brand-name', 'Tryname');
  await change('brand', 'brand-colours-accent', '#0F766E');
  await change('contact', 'contact-whatsapp', '919876543210');
  await change('packages', 'station-screen', 'A screen of our own');

  await page.goto(server + '/');
  await expect(page.locator('header')).toContainText('Tryname');
  await expect(page.locator('main')).not.toContainText('MoveNWow');
  await expect(page.locator('footer')).toContainText('Tryname');
  await expect(page.locator('main')).toContainText('A screen of our own');
  const accent = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--blue').trim(),
  );
  expect(accent.toLowerCase()).toBe('#0f766e');
  await page.goto(server + '/contact/');
  await expect(page.locator('a[href^="https://wa.me/919876543210"]').first()).toBeVisible();
  await page.goto(server + '/hardware/');
  await expect(page.locator('main')).toContainText('A screen of our own');

  await change('brand', 'brand-name', 'MoveNWow');
});

test('the weekly challenge asks the server', async ({ page }) => {
  const answers: number[] = [];
  page.on('response', (r) => r.url().includes('/api/top10') && answers.push(r.status()));
  await page.goto(server + '/demos/challenge/');
  await page.waitForTimeout(1500);
  expect(answers[0]).toBe(200);
});

test('accounts show only when config.php opens them', async ({ page, request }) => {
  const said = (await (await request.get(server + '/api/settings')).json()) as {
    accounts?: { on: boolean };
  };
  const faults: string[] = [];
  page.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await page.goto(server + '/account/');
  if (!said.accounts?.on) {
    await expect(page.getByTestId('account-off')).toBeVisible();
    await expect(page.locator('a[href*="/account/"]')).toHaveCount(0);
    expect((await request.get(server + '/api/v1/config')).status()).toBe(503);
    expect(faults).toEqual([]);
    return;
  }
  await expect(page.getByTestId('sign-in')).toBeVisible();
  // Nobody is signed in: the two refusals that say so are the only ones.
  await expect(page.getByTestId('sign-in-form')).toBeVisible();
  expect(faults.filter((f) => !f.includes('401'))).toEqual([]);
  await page.locator('#account-email').fill('nobody@example.com');
  await page.getByTestId('send-code').click();
  // With mail a code is on its way; without it the page says so.
  await expect(page.locator('#account-code, #account-email-fault').first()).toBeVisible();
});

test('private parts stay shut, and other sites cannot send', async ({ request }) => {
  for (const p of ['/find.php', '/.htaccess', '/site-private/config.php', '/assets/'])
    expect([403, 404]).toContain((await request.get(server + p)).status());
  const other = await request.post(server + '/api/enquiries', {
    data: {},
    headers: { Origin: 'https://example.org' },
  });
  expect(other.status()).toBe(403);
});
