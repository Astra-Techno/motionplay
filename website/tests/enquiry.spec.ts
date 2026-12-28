/** The quick enquiry: five answers, the page's context by itself, and details whenever they come. */
import { expect, test, type Page } from '@playwright/test';

type Sent = Record<string, unknown>;
/** A server that keeps everything, and what it was sent. */
async function serve(page: Page, reference = 'ENQ-2701-QUICK'): Promise<Sent[]> {
  const sent: Sent[] = [];
  await page.route('**/api/enquiries', async (route) => {
    sent.push(route.request().postDataJSON() as Sent);
    await route.fulfill({ status: 201, json: { ok: true, reference } });
  });
  return sent;
}
async function quick(page: Page, reach = 'anitha@example.com', place = 'Madurai') {
  await page.locator('#quick-name').fill('Anitha R');
  await page.locator('#quick-reach').fill(reach);
  await page.locator('#quick-category').selectOption('mall');
  await page.locator('#quick-place').fill(place);
  await page.locator('#quick-consent').check();
}

test('five answers are enough, and the page adds what it is about', async ({ page }) => {
  const sent = await serve(page);
  await page.goto('/contact/?kind=quote&solution=malls&setup=arena');
  await expect(page.getByTestId('along')).toContainText('Shopping malls');
  await expect(page.getByTestId('along')).toContainText('Arena');
  await page.getByTestId('send').click();
  await expect(page.locator('#quick-name')).toBeFocused();
  for (const f of ['name', 'reach', 'category', 'place', 'consent'])
    await expect(page.locator(`#quick-${f}`)).toHaveAttribute('aria-invalid', 'true');
  expect(sent).toEqual([]);
  await quick(page, '98765');
  await page.getByTestId('send').click();
  await expect(page.locator('#quick-reach')).toBeFocused();
  await page.locator('#quick-reach').fill('98765 43210');
  await page.getByTestId('send').click();
  await expect(page.getByTestId('reference')).toHaveText('ENQ-2701-QUICK');
  await expect(page.getByTestId('enquiry-done')).toBeFocused();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({
    form: 'quick',
    kind: 'quote',
    name: 'Anitha R',
    phone: '98765 43210',
    email: '',
    category: 'mall',
    city: 'Madurai',
    country: '',
    contactBy: '',
    solution: 'malls',
    setup: 'arena',
    page: '/contact/',
    consent: true,
  });
});

test('details afterwards go to the same enquiry, without typing anything twice', async ({
  page,
}) => {
  const sent = await serve(page);
  await page.goto('/contact/');
  await quick(page, '+91 98765 43210', 'Madurai');
  await page.getByTestId('send').click();
  await page.getByTestId('add-details').click();
  await expect(page.getByTestId('adding')).toContainText('ENQ-2701-QUICK');
  await expect(page.locator('#enquiry-name')).toHaveValue('Anitha R');
  await expect(page.locator('#enquiry-phone')).toHaveValue('+91 98765 43210');
  await expect(page.locator('#enquiry-city')).toHaveValue('Madurai');
  await expect(page.locator('#enquiry-country')).toHaveValue('IN');
  await expect(page.locator('#enquiry-company')).toBeFocused();
  await expect(page.locator('#enquiry-consent')).toBeChecked();
  await page.locator('#enquiry-budget').selectOption('2l_5l');
  await page.locator('#enquiry-message').fill('Two stations');
  await page.locator('#enquiry-contactBy').selectOption('phone');
  await page.reload();
  await expect(page.locator('#enquiry-message')).toHaveValue('Two stations');
  await page.getByTestId('send').click();
  await expect(page.getByTestId('enquiry-done')).toContainText('details have been added');
  expect(sent).toHaveLength(2);
  expect(sent[1]!.key).toBe(sent[0]!.key);
  expect(sent[1]).toMatchObject({ form: 'full', budget: '2l_5l', kind: 'contact' });
  await page.getByText('Send another').click();
  await expect(page.getByTestId('adding')).toHaveCount(0);
  await page.locator('#enquiry-consent').check();
  await page.getByTestId('send').click();
  await expect.poll(() => sent.length).toBe(3);
  expect(sent[2]!.key).not.toBe(sent[0]!.key);
});

test('the details can come later in the visit, or another enquiry instead', async ({ page }) => {
  const sent = await serve(page);
  await page.goto('/contact/');
  await quick(page);
  await page.getByTestId('send').click();
  await expect(page.getByTestId('reference')).toBeVisible();
  await page.locator('footer').getByRole('link', { name: 'About' }).click();
  await expect(page).toHaveURL(/about/);
  await page.goto('/contact/');
  await expect(page.getByTestId('quick-sent')).toContainText('ENQ-2701-QUICK');
  await page.getByText('Send another').click();
  await expect(page.locator('#quick-name')).toHaveValue('Anitha R');
  await page.locator('#quick-consent').check();
  await page.getByTestId('send').click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]!.key).not.toBe(sent[0]!.key);
});

test('from the short form to the detailed one before sending', async ({ page }) => {
  const sent = await serve(page);
  await page.goto('/ta/contact/?solution=events');
  await quick(page, 'anitha@example.com', 'பெர்லின், ஜெர்மனி');
  await page.getByTestId('detailed').click();
  await expect(page.locator('#enquiry-email')).toHaveValue('anitha@example.com');
  await expect(page.locator('#enquiry-country')).toHaveValue('DE');
  await expect(page.locator('#enquiry-solution')).toHaveValue('events');
  await page.locator('#enquiry-contactBy').selectOption('email');
  await page.locator('#enquiry-consent').check();
  await page.getByTestId('send').click();
  await expect(page.getByTestId('reference')).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ form: 'full', lang: 'ta', city: 'பெர்லின்', country: 'DE' });
});

test('a lost answer: the same quick enquiry goes again', async ({ page }) => {
  const sent: Sent[] = [];
  await page.route('**/api/enquiries', async (route) => {
    sent.push(route.request().postDataJSON() as Sent);
    if (sent.length === 1) return route.abort();
    await route.fulfill({ status: 200, json: { ok: true, reference: 'ENQ-2701-AGAIN' } });
  });
  await page.goto('/contact/');
  await quick(page);
  await page.getByTestId('send').click();
  await expect(page.getByTestId('enquiry-failed')).toContainText('do not know whether');
  await page.reload();
  await expect(page.locator('#quick-reach')).toHaveValue('anitha@example.com');
  await expect(page.locator('#quick-place')).toHaveValue('Madurai');
  await page.locator('#quick-consent').check();
  // Twice in a hurry is once.
  await page.getByTestId('send').dblclick();
  await expect(page.getByTestId('reference')).toHaveText('ENQ-2701-AGAIN');
  expect(sent).toHaveLength(2);
  expect(sent[1]!.key).toBe(sent[0]!.key);
});

test('what the server finds wrong stands at its field', async ({ page }) => {
  await page.route('**/api/enquiries', (route) =>
    route.fulfill({
      status: 422,
      json: { ok: false, error: 'invalid', fields: { email: 'invalid', city: 'required' } },
    }),
  );
  await page.goto('/contact/');
  await quick(page);
  await page.getByTestId('send').click();
  await expect(page.locator('#quick-reach')).toBeFocused();
  await expect(page.locator('#quick-reach-fault')).toBeVisible();
  await expect(page.locator('#quick-place-fault')).toBeVisible();
});

test('the quick form works with storage switched off, also on to the details', async ({ page }) => {
  await page.addInitScript(() => {
    for (const k of ['getItem', 'setItem', 'removeItem'] as const)
      Storage.prototype[k] = () => {
        throw new DOMException('blocked', 'SecurityError');
      };
  });
  const sent = await serve(page);
  await page.goto('/contact/');
  await quick(page);
  await page.getByTestId('send').click();
  await page.getByTestId('add-details').click();
  await expect(page.locator('#enquiry-name')).toHaveValue('Anitha R');
  await expect(page.locator('#enquiry-country')).toHaveValue('');
  await page.locator('#enquiry-country').selectOption('IN');
  await page.locator('#enquiry-contactBy').selectOption('email');
  await page.getByTestId('send').click();
  await expect(page.getByTestId('enquiry-done')).toContainText('added');
  expect(sent[1]!.key).toBe(sent[0]!.key);
});

for (const [width, lang] of [
  [360, 'ta'],
  [390, 'en'],
  [768, 'en'],
  [1440, 'ta'],
] as const)
  test(`the quick form fits ${width} px, ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${lang === 'ta' ? '/ta' : ''}/contact/?kind=demo&solution=play-areas`);
    await page.getByTestId('send').click();
    await expect(page.locator('#quick-name-fault')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
    if (process.env.SITE_PICTURES)
      await page
        .getByTestId('quick-enquiry')
        .screenshot({ path: `${process.env.SITE_PICTURES}/quick-${width}-${lang}.png` });
  });
