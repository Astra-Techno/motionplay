/** What the visitor chooses on the business, hardware and solutions pages goes on to the enquiry. */
import { expect, test } from '@playwright/test';

test('a business model: its facts, its own calculation, and the enquiry knows it', async ({
  page,
}) => {
  await page.goto('/business/');
  await page.locator('[data-model=distribution]').click();
  await expect(page.locator('[data-model=distribution]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('article h3:visible')).toHaveText('Regional distribution');
  await expect(page.locator('#enquiry')).toContainText('Become a distributor');
});

test('a quotation for the configuration that was chosen', async ({ page }) => {
  await page.goto('/hardware/');
  await page.locator('#arena').getByText('Request a configuration quote').click();
  await expect(page).toHaveURL(/#enquiry$/);
  await expect(page.locator('#enquiry')).toContainText('Arena');
});

test('the list of industries shows the picture of the name that is pointed at', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/solutions/');
  await page.getByRole('link', { name: 'Malls', exact: true }).hover();
  await expect(page.locator('aside img.on')).toHaveAttribute('alt', /mall atrium/);
  await page.getByRole('link', { name: 'Malls', exact: true }).click();
  await expect(page).toHaveURL('/solutions/malls/');
});
