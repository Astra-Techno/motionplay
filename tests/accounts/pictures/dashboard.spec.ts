import { expect, test } from '@playwright/test';
import { SITE } from '../addresses';
import { DESKTOP, PHONE, TABLET, TV_BROWSER, WIDE, camera, contextOf } from '../helpers/camera';
import { anotherBrowser, deskOpen, deskSignIn, deskStep, type Owner } from '../helpers/steps';
import { tool } from '../helpers/world';

/** The team's dashboard with INVENTED customers and figures. It speaks English: dashboard-<size>-<page>.png */
for (const size of [PHONE, WIDE, TABLET, TV_BROWSER, DESKTOP])
  test(size.name, async ({ browser }, info) => {
    test.setTimeout(300_000);
    const owner = tool<Owner>('owner');
    const page = await anotherBrowser(browser, contextOf(size, 'en'));
    const shot = camera(page, info, `dashboard-${size.name}`, 'page');
    const main = page.locator('main');
    const save = main.getByRole('button', { name: 'Save' }).first();

    /** Closed, a part is not looked at: here with every part of the page opened. */
    const opened = async (name: string): Promise<void> => {
      await main.evaluate((m) => m.querySelectorAll('details').forEach((x) => (x.open = true)));
      await shot(`${name}-opened`);
    };

    await page.goto(`${SITE}/admin/`);
    await shot('sign-in');
    await deskSignIn(page, owner);
    await shot('overview');
    await deskOpen(page, 'Games');
    await expect(main.locator('h1')).toHaveText('Second step');
    await shot('second-step-set-up');
    await deskStep(page, owner);
    await shot('second-step-spare-codes');

    const again = await anotherBrowser(browser, contextOf(size, 'en'));
    await deskSignIn(again, owner);
    await again.goto(`${SITE}/admin/?p=step`);
    await expect(again.getByRole('button', { name: 'Go on' })).toBeVisible();
    await camera(again, info, `dashboard-${size.name}`, 'page')('second-step');
    await again.context().close();

    if (await deskOpen(page, 'Customers')) {
      await shot('customers');
      await main.locator('table a[href*="p=customer"]').first().click();
      await expect(main).toContainText('@example.test');
      await shot('customer');
      await opened('customer');
    } else {
      // Left out only as long as there is no such page at all.
      const there = await page.request.get(`${SITE}/admin/?p=customers`);
      expect(there.status(), 'a page about customers that the menu does not name').toBe(404);
      info.annotations.push({ type: 'left out', description: 'no page about customers yet' });
    }

    expect(await deskOpen(page, 'Games')).toBe(true);
    await shot('games');
    await main.locator('.who a').first().click();
    await expect(page.locator('[name=enabled]')).toBeVisible();
    await shot('game');
    await page.locator('[name=enabled]').uncheck();
    await main.getByRole('button', { name: 'Show what it does first' }).click();
    await expect(page.locator('#effect')).toBeVisible();
    await shot('game-what-it-does');
    for (const [tab, name] of [
      ['Plans', 'plans'],
      ['Groups of customers', 'cohorts'],
    ] as const) {
      await deskOpen(page, 'Games');
      await main.locator('.tabs').getByRole('link', { name: tab }).click();
      await expect(main.locator('h1')).toHaveText(tab);
      await shot(name);
    }
    await main.locator('.who a').first().click();
    await expect(page.locator('[name=badge]')).toBeVisible();
    await shot('cohort');
    await opened('cohort');

    expect(await deskOpen(page, 'App settings')).toBe(true);
    await shot('app-settings');
    // Everybody would have to sign in: it asks first, and here nobody says yes.
    await page.locator('[name=guest_play_enabled]').uncheck();
    await page.locator('[name=login_required]').check();
    await save.click();
    await expect(main.locator('[name=sure]').first()).toBeVisible();
    await shot('app-settings-asked');

    expect(await deskOpen(page, 'Announcements')).toBe(true);
    await shot('news');
    await main.locator('.who a').first().click();
    await expect(page.locator('[name=title_en]')).toBeVisible();
    await shot('news-one');

    expect(await deskOpen(page, 'Figures')).toBe(true);
    await expect(page.locator('.invented')).toBeVisible();
    await shot('figures');
    await opened('figures');

    expect(await deskOpen(page, 'Feedback')).toBe(true);
    await shot('feedback');
    await main.locator('a[href*="p=feedback-item"]', { hasText: 'Invented' }).first().click();
    await expect(main).toContainText('Invented');
    await shot('feedback-one');
    await page.goto(`${SITE}/admin/?p=feedback-figures`);
    await shot('feedback-figures');

    expect(await deskOpen(page, 'Search')).toBe(true);
    await shot('search');
    for (const tab of ['pages', 'guides', 'redirects', 'engines', 'history']) {
      const answer = await page.goto(`${SITE}/admin/?p=search-${tab}`);
      expect(answer?.status(), tab).toBe(200);
      await shot(`search-${tab}`);
    }

    expect(await deskOpen(page, 'Activity log')).toBe(true);
    await shot('activity-log');
    if (size.touch) {
      await page.locator('.menu-button').click();
      await shot('menu', false);
    }
    await page.context().close();
  });
