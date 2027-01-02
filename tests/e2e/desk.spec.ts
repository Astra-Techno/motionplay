import { readFile } from 'node:fs/promises';
import { expect, type Page } from '@playwright/test';
import { test } from './helpers/small';

/** The studio's desk: from the first PIN to the day's table. Made-up prices; no game is played. */
test.use({ viewport: { width: 1280, height: 720 } });

const OWNER = '480261';
const OPERATOR = '7391';
const DAY = 86_400_000;

async function pin(page: Page, digits: string): Promise<void> {
  await expect(page.getByTestId('pin-pad')).toBeVisible();
  await page.keyboard.type(digits);
  await page.getByTestId('pin-ok').click();
}
async function firstRun(page: Page): Promise<void> {
  await page.goto('/desk');
  await expect(page.getByRole('heading', { name: 'Set up your studio desk' })).toBeVisible();
  await pin(page, OWNER);
  await expect(page.getByText('The same PIN once more')).toBeVisible();
  await pin(page, OWNER);
  await expect(page.getByTestId('now-nobody')).toBeVisible();
}
async function prices(page: Page): Promise<void> {
  await page.getByTestId('tab-settings').click();
  await page.getByTestId('price-m10').fill('150');
  await page.getByTestId('price-m20').fill('250.50');
  await page.getByTestId('price-m20').press('Enter');
  await expect(page.getByTestId('price-m10')).toHaveValue('150');
  await page.getByTestId('studio-on').getByRole('button', { name: 'On', exact: true }).click();
}
async function addOperator(page: Page): Promise<void> {
  await page.getByTestId('tab-settings').click();
  await page.getByTestId('staff-add').click();
  await page.getByTestId('staff-name').fill('Ravi');
  await page.getByTestId('staff-name').blur();
  await pin(page, OPERATOR);
  await expect(page.getByTestId('staff')).toContainText('Ravi');
}
const ready = async (page: Page): Promise<void> => {
  await firstRun(page);
  await prices(page);
  await page.getByTestId('tab-now').click();
};
async function start(page: Page, packageId: string, method = 'cash'): Promise<void> {
  await page.getByTestId('now-start').click();
  await page.getByTestId(`package-${packageId}`).click();
  await page.getByTestId('start-alias').fill('Blue Kite');
  await page.getByTestId(`pay-${method}`).click();
}

test('first run: a PIN, no price of our own, then a paid session by cash', async ({ page }) => {
  await page.goto('/desk');
  await pin(page, '1234');
  await expect(page.getByTestId('door-trouble')).toContainText('too easy');
  await firstRun(page);
  // Nothing can be sold before the owner has said what it costs.
  await page.getByTestId('now-start').click();
  await expect(page.getByTestId('package-m20')).toBeDisabled();
  await expect(page.getByTestId('package-demo')).toBeEnabled();
  await page.getByTestId('ask-close').click();
  await prices(page);
  await page.getByTestId('tab-now').click();
  await start(page, 'm20');
  await page.getByTestId('start-go').click();
  await expect(page.getByTestId('now-session')).toContainText('Blue Kite');
  await expect(page.getByTestId('now-remaining')).toContainText('20:00');
  await page.getByTestId('tab-money').click();
  await expect(page.getByTestId('money-cash')).toHaveText('₹250.50');
  await page.getByTestId('money-open').click();
  await expect(page.getByTestId('receipt')).toContainText('S1-00001');
  const saved = page.waitForEvent('download');
  await page.getByTestId('receipt-save').click();
  expect((await saved).suggestedFilename()).toBe('receipt-S1-00001.png');
});

test('a UPI payment counts only once somebody has seen it', async ({ page }) => {
  await firstRun(page);
  await prices(page);
  await page.getByTestId('upi-id').fill('test.studio@bank');
  await page.getByTestId('upi-id').press('Enter');
  await page.getByTestId('tab-now').click();
  await start(page, 'm10', 'upi');
  await expect(page.getByTestId('upi-qr')).toBeVisible();
  // Whole, and above the buttons, also on a TV's low picture.
  await page.getByTestId('pay-cash').click();
  await page.setViewportSize({ width: 960, height: 540 });
  await page.getByTestId('pay-upi').click();
  await expect
    .poll(async () => {
      const code = await page.getByTestId('upi-qr').boundingBox();
      const head = await page.locator('.ask > header').boundingBox();
      const foot = await page.locator('.ask > footer').boundingBox();
      return code!.y >= head!.y + head!.height && code!.y + code!.height <= foot!.y;
    })
    .toBe(true);
  await page.getByTestId('start-later').click();
  await expect(page.getByTestId('now-unpaid')).toContainText('₹150 not seen yet');
  await page.getByTestId('tab-money').click();
  await expect(page.getByTestId('money-upi')).toHaveText('₹0');
  await expect(page.getByTestId('money-waiting')).toContainText('₹150');
  await page.getByTestId('waiting-open').click();
  await page.getByTestId('charge-confirm').click();
  await page.getByTestId('ask-close').click();
  await expect(page.getByTestId('money-upi')).toHaveText('₹150');
  await expect(page.getByTestId('money-waiting')).toContainText('Nothing is open');
});

test('an operator gives back up to the limit, and sees no totals', async ({ page }) => {
  await ready(page);
  await addOperator(page);
  await page.getByTestId('refund-limit').fill('100');
  await page.getByTestId('refund-limit').press('Enter');
  await page.getByTestId('tab-now').click();
  await start(page, 'm10');
  await page.getByTestId('start-go').click();
  await expect(page.getByTestId('now-session')).toBeVisible();
  await page.getByTestId('desk-lock').click();
  await pin(page, OPERATOR);
  await expect(page.getByTestId('tab-settings')).toHaveCount(0);
  await expect(page.getByTestId('tab-numbers')).toHaveCount(0);
  await page.getByTestId('tab-money').click();
  await expect(page.getByTestId('money-operator')).toBeVisible();
  await expect(page.getByTestId('money-tiles')).toHaveCount(0);
  await page.getByTestId('money-open').click();
  const back = async (amount: string, reason = 'Left early') => {
    await page.getByTestId('charge-refund').click();
    await page.getByTestId('refund-amount').fill(amount);
    if (reason) await page.getByRole('button', { name: reason }).click();
    await page.getByTestId('refund-go').click();
  };
  const dialog = page.getByTestId('charge-dialog');
  await back('100.50');
  await expect(dialog).toContainText('Only the owner can do this.');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await back('100', '');
  await expect(dialog).toContainText('Please say why.');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await back('100');
  await expect(page.getByTestId('receipt')).toContainText('₹100');
});

test('the queue, the next one from it, and the tables of the day', async ({ page }) => {
  await ready(page);
  await page.getByTestId('tab-queue').click();
  for (const name of ['Red Kite', '=Green Deer']) {
    await page.getByTestId('queue-alias').fill(name);
    await page.getByTestId('queue-add').click();
    await expect(page.getByTestId('queue-list')).toContainText(name);
  }
  await page.getByTestId('queue-list').getByLabel('Move up').nth(1).click();
  await expect(page.getByTestId('queue-list').locator('li').first()).toContainText('=Green Deer');
  await page.getByTestId('tab-now').click();
  await page.getByTestId('now-start-next').click();
  await expect(page.getByTestId('start-alias')).toHaveValue('=Green Deer');
  await page.getByTestId('start-go').click();
  await expect(page.getByTestId('now-session')).toContainText('=Green Deer');
  await page.getByTestId('tab-checks').click();
  const file = async (button: string): Promise<[string, string]> => {
    const download = page.waitForEvent('download');
    await page.getByTestId(button).click();
    const got = await download;
    return [got.suggestedFilename(), await readFile(await got.path(), 'utf8')];
  };
  const [name, sessions] = await file('csv-sessions');
  expect(name).toMatch(/^sessions-\d{4}-\d\d-\d\d\.csv$/);
  expect(sessions.startsWith('\uFEFFDate,Station,Player')).toBe(true);
  expect(sessions).toContain(",Station 1,'=Green Deer,10 minutes,no,10,");
  expect((await file('csv-payments'))[1]).toContain('S1-00001,10 minutes,150,0,150,0,150,cash');
  // The copy for another computer names nobody.
  expect((await file('copy-save'))[1]).not.toContain('Deer');
  await page.getByTestId('checks-verify').click();
  await expect(page.getByTestId('checks-whole')).toContainText('The record is whole');
  await expect(page.getByTestId('checks-trail')).toContainText('Money seen: S1-00001, Cash');
});

test('wrong PINs wait longer and longer, also after a reload', async ({ page }) => {
  await page.clock.install();
  await ready(page);
  await page.getByTestId('desk-lock').click();
  for (let i = 1; i <= 5; i++) {
    await expect(page.getByTestId('pin-pad').getByRole('button', { name: '5' })).toBeEnabled();
    await pin(page, '9042');
    if (i < 5) await expect(page.getByTestId('door-trouble')).toBeVisible();
  }
  await expect(page.getByTestId('door-wait')).toContainText('Please wait');
  await page.reload();
  await expect(page.getByTestId('door-wait')).toBeVisible();
  await expect(page.getByTestId('pin-pad').getByRole('button', { name: '5' })).toBeDisabled();
  await page.clock.fastForward(31_000);
  await expect(page.getByTestId('door-wait')).toHaveCount(0);
  await pin(page, OWNER);
  await expect(page.getByTestId('now-nobody')).toBeVisible();
  // Nobody touches it: it signs itself out.
  await page.clock.fastForward(6 * 60_000);
  await expect(page.getByTestId('desk-door')).toBeVisible();
  // Forgotten: today and again tomorrow.
  await page.getByTestId('pin-forgotten').click();
  await page.getByTestId('recovery-ask').click();
  await expect(page.getByTestId('recovery-wait')).toBeVisible();
  await page.clock.setSystemTime(Date.now() + DAY + 15 * 60_000);
  await page.reload();
  await page.getByTestId('pin-forgotten').click();
  await pin(page, '650817');
  await pin(page, '650817');
  await expect(page.getByTestId('now-nobody')).toBeVisible();
});

test('visitors stay with the games', async ({ page }) => {
  test.setTimeout(120_000);
  await ready(page);
  // A hall too: there the letters P, R and N belonged to anybody.
  await page.evaluate(() =>
    localStorage.setItem('motionplay.exhibition.v1', '{"on":true,"games":["cricket"]}'),
  );
  for (const path of ['/', '/settings', '/exhibition', '/update']) {
    await page.goto(path); // a fresh page: nobody is signed in
    await expect(page).toHaveURL(new RegExp(`/desk\\?next=${path.replace('/', '/')}$`));
    await expect(page.getByTestId('desk-door')).toBeVisible();
  }
  await page.goto('/play/cricket?source=keyboard&renderer=webgl');
  await expect(page.getByTestId('playground')).toBeVisible();
  const menu = page.getByRole('button', { name: 'Game controls' });
  await expect(menu).toBeVisible({ timeout: 45_000 });
  await page.keyboard.press('p');
  await page.waitForTimeout(500);
  await expect(page.getByTestId('show-held')).toHaveCount(0);
  await menu.click();
  await expect(page.getByTestId('sound-button')).toBeVisible();
  for (const hidden of ['back-button', 'change-camera', 'show-next-visitor'])
    await expect(page.getByTestId(hidden)).toHaveCount(0);
  await page.getByTestId('staff-link').click();
  await expect(page.getByTestId('desk-door')).toBeVisible();
  await page.getByTestId('door-back').click();
  await expect(page).toHaveURL(/\/play\/cricket/);
  // A finger held in the corner for three seconds opens the same door; a short one does not.
  await page.mouse.move(20, 20);
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
  await page.waitForTimeout(2600);
  await expect(page).toHaveURL(/\/play\/cricket/);
  await page.mouse.down();
  await expect(page.getByTestId('desk-door')).toBeVisible({ timeout: 8000 });
  await page.mouse.up();
  await pin(page, OWNER);
  await expect(page.getByTestId('now-nobody')).toBeVisible();
  // Signed in, the other pages open again.
  await page.getByTestId('desk-home').click();
  await expect(page.getByTestId('home')).toBeVisible();
});

test('a reload in the middle of a session loses nothing', async ({ page }) => {
  await ready(page);
  await start(page, 'm10');
  await page.getByTestId('start-go').click();
  await page.getByTestId('now-pause').click();
  await expect(page.getByTestId('now-state')).toContainText('Paused by staff');
  await page.reload();
  await pin(page, OWNER);
  await expect(page.getByTestId('now-session')).toContainText('Blue Kite');
  await expect(page.getByTestId('now-state')).toContainText('Paused by staff');
  await page.getByTestId('now-resume').click();
  await page.getByTestId('now-extend').click();
  await page.getByRole('button', { name: 'Camera trouble' }).click();
  await page.getByTestId('extend-free-10').click();
  await expect(page.getByTestId('now-remaining')).toContainText('20:00');
  // An emergency stays one until staff say that all is well.
  await page.getByTestId('now-stop').click();
  await expect(page.getByTestId('now-emergency')).toBeVisible();
  await page.reload();
  await pin(page, OWNER);
  await page.getByTestId('emergency-over').click();
  await expect(page.getByTestId('now-emergency')).toHaveCount(0);
  await page.getByTestId('now-end').click();
  await page.getByTestId('end-left').click();
  await expect(page.getByTestId('now-nobody')).toBeVisible();
});

test('the whole flow without any network', async ({ page, context }) => {
  // The pages themselves come from this computer; once they are here, nothing may be asked for.
  await ready(page);
  await page.getByTestId('tab-settings').click();
  await context.setOffline(true);
  const asked: string[] = [];
  page.on('request', (r) => /^https?:/.test(r.url()) && asked.push(r.url()));
  await page.getByTestId('tab-now').click();
  await start(page, 'm10', 'upi');
  await page.getByTestId('start-go').click();
  await expect(page.getByTestId('now-session')).toBeVisible();
  await page.getByTestId('now-end').click();
  await page.getByTestId('end-staff').click();
  await page.getByTestId('tab-money').click();
  await expect(page.getByTestId('money-net')).toHaveText('₹150');
  await page.getByTestId('tab-numbers').click();
  await expect(page.getByTestId('numbers-sessions')).toHaveText('1');
  await page.getByTestId('tab-checks').click();
  await expect(page.getByTestId('checks-trail')).toContainText('Money seen');
  expect(asked).toEqual([]);
});

test('a TV remote reaches everything on the first page and comes back from a question', async ({
  page,
}) => {
  await ready(page);
  await page.getByTestId('now-start').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('start-go')).toBeFocused();
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowUp');
  await expect(page.getByTestId('ask-close')).toBeFocused();
  await expect(page.getByTestId('ask-close')).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('now-start')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(page.getByTestId('tab-now')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('queue-add')).toBeVisible();
});

test('the desk in one window and a second one beside it tell the same', async ({
  page,
  context,
}) => {
  await ready(page);
  const other = await context.newPage();
  await other.goto('/desk');
  await pin(other, OWNER);
  await start(page, 'm10');
  await page.getByTestId('start-go').click();
  await expect(other.getByTestId('now-session')).toContainText('Blue Kite');
  // Both at once: one of them looks again and follows; no entry is lost or written twice.
  await Promise.all([page.getByTestId('now-pause').click(), other.getByTestId('now-stop').click()]);
  for (const window of [page, other])
    await expect(window.getByTestId('now-emergency')).toBeVisible();
  await other.getByTestId('emergency-over').click();
  await expect(page.getByTestId('now-emergency')).toHaveCount(0);
  await page.getByTestId('tab-checks').click();
  await page.getByTestId('checks-verify').click();
  await expect(page.getByTestId('checks-whole')).toContainText('The record is whole');
});
