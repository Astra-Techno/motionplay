/** What a search engine, a link preview and a reader without script get, and what stays right when a page is changed. */
import { expect, test, type Page } from '@playwright/test';

const head = (page: Page) =>
  page.evaluate(() => {
    const of = (q: string, a: string) => document.querySelector(q)?.getAttribute(a) ?? '';
    const data = [...document.querySelectorAll('script[type="application/ld+json"]')];
    return {
      title: document.title,
      about: of('meta[name="description"]', 'content'),
      canonical: of('link[rel="canonical"]', 'href'),
      robots: of('meta[name="robots"]', 'content'),
      picture: of('meta[property="og:image"]', 'content'),
      languages: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(
        (l) => `${l.getAttribute('hreflang')} ${l.getAttribute('href')}`,
      ),
      data: data.map((d) => JSON.parse(d.textContent ?? 'null')),
    };
  });

test('the words are there without script', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL: test.info().project.use.baseURL,
  });
  const page = await context.newPage();
  for (const [address, words] of [
    ['/', 'Your Body Is the Controller.'],
    ['/faq/', 'About 3 by 3 metres of free, dry, level floor'],
    ['/guides/android-tv-motion-gaming-setup/', 'How to install the app on the TV'],
    ['/experiences/ring-rivals/', 'Ring Rivals'],
    ['/ta/guides/what-is-motion-gaming/', 'மூன்று வகைகள்'],
  ] as const) {
    await page.goto(address);
    expect(await page.locator('main').textContent(), address).toContain(words);
  }
  await context.close();
});

test('title, address, languages and data follow a visitor from page to page', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  for (const address of ['/guides/', '/guides/what-is-motion-gaming/', '/']) {
    await page.locator(`main a[href="${address}"], header a[href="${address}"]`).first().click();
    await expect(page).toHaveURL(address);
    await expect.poll(async () => (await head(page)).canonical).toContain(address);
    const walked = await head(page);
    await page.goto(address);
    const opened = await head(page);
    // Dates stand only in the finished page.
    const same = (h: typeof opened) => ({ ...h, data: h.data.length });
    expect(same(walked), address).toEqual(same(opened));
    await page.waitForLoadState('networkidle');
  }
});

test('an address that does not exist is not for search engines', async ({ page }) => {
  await page.goto('/404.html');
  expect((await head(page)).robots).toContain('noindex');
});
