import { expect, test, type Page } from '@playwright/test';
import { person, tvApp } from './helpers/tv';

/**
 * What a player reads on the kit's screens, from a sofa: no smaller than 28 px on a TV of 1080
 * lines, in the app (960x540 CSS pixels, drawn twice as large) and in a browser (1920x1080). And
 * nothing of the kit lies on the words of a game.
 */
const LEAST = 28;
/** The kit's own words in a game; what a game draws itself is the game's business. */
const KIT =
  '.settings-page, .progress-page, .studio, .show-strip, [data-testid=not-found], .hud:not(.collapsed), .banner, .subtitle, .camera-notice, .round, .show-strip, .goodbye, .phone-panel, .rescan, .position-guide, .camera-help, .calibration, .home, .players-page, .setup';

/** Words that are too small, as "words: 21 px" on a picture of 1080 lines. */
const small = (page: Page): Promise<string[]> =>
  page.evaluate(
    ({ kit, least }) => {
      const out = new Set<string>();
      for (const root of document.querySelectorAll(kit)) {
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const text = walk.currentNode.textContent!.trim();
          const el = walk.currentNode.parentElement!;
          // For whoever tests, not for a player: the numbers of the tracker.
          if (!text || !el.getClientRects().length || el.closest('.hud-details')) continue;
          if (getComputedStyle(el).visibility === 'hidden') continue;
          const fit = el.closest<HTMLElement>('[data-fit-scale]')?.dataset['fitScale'] ?? '1';
          const px = (parseFloat(getComputedStyle(el).fontSize) * Number(fit) * 1080) / innerHeight;
          if (px < least - 0.5) out.add(`${text.slice(0, 40)}: ${px.toFixed(1)} px`);
        }
      }
      return [...out];
    },
    { kit: KIT, least: LEAST },
  );

/** Words and buttons of the page under the camera's picture or under the menu button. */
const covered = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const out: string[] = [];
    const over = [
      ...document.querySelectorAll('.camera-sink.setup-preview, .calibration.corner, .hud-toggle'),
    ].map((el) => ({ el, r: el.getBoundingClientRect() }));
    const walk = document.createTreeWalker(
      document.querySelector('.playground')!,
      NodeFilter.SHOW_TEXT,
    );
    while (walk.nextNode()) {
      const text = walk.currentNode.textContent!.trim();
      const el = walk.currentNode.parentElement!;
      if (el.closest('.goodbye')) continue; // lies over everything
      if (el.closest('.calibration')) continue; // the instruction stands on the picture itself
      if (!text || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
        continue;
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      for (const t of range.getClientRects())
        for (const { el: top, r } of over)
          if (
            !top.contains(el) &&
            Math.min(t.right, r.right) - Math.max(t.left, r.left) > 2 &&
            Math.min(t.bottom, r.bottom) - Math.max(t.top, r.top) > 2
          )
            out.push(`"${text.slice(0, 30)}" under ${top.className}`);
    }
    return [...new Set(out)];
  });

async function open(page: Page, game: string, show = false, language = 'en'): Promise<void> {
  await tvApp(page, 'runs');
  await page.addInitScript(
    ({ show, language }) => {
      localStorage.setItem('motionplay.language.v1', JSON.stringify({ language }));
      localStorage.setItem(
        'motionplay.exhibition.v1',
        JSON.stringify({ on: show, eventName: 'Test Expo', demoSeconds: 0, sessionMinutes: 0.02 }),
      );
    },
    { show, language },
  );
  await page.goto(`/play/${game}?source=webcam&renderer=webgl&e2e=1`);
  await expect
    .poll(() => page.evaluate(() => '__mpBody' in window), { timeout: 60_000 })
    .toBe(true);
}
const good = async (page: Page, where: string): Promise<void> => {
  await page.waitForTimeout(500);
  expect.soft(await small(page), `${where}: too small`).toEqual([]);
  if (await page.getByTestId('playground').count())
    expect.soft(await covered(page), `${where}: covered`).toEqual([]);
};
const phase = (page: Page, now: string | RegExp) =>
  expect(page.getByTestId('playground')).toHaveAttribute('data-session', now, { timeout: 40_000 });
/** The app's picture of whoever stands there, for the box in the corner. */
const picture = (page: Page) =>
  expect(page.locator('.camera-sink')).toHaveClass(/setup-preview/, { timeout: 15_000 });

for (const size of [
  { width: 1920, height: 1080 },
  { width: 960, height: 540 },
])
  test.describe(`${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test('home and camera choice', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByTestId('play-button')).toBeVisible();
      await good(page, 'home');
      await page.getByTestId('hardness').click();
      await expect(page.getByTestId('easier-done')).toBeVisible();
      await good(page, 'how hard');
      await page.goto('/players');
      await expect(page.getByTestId('play-as-guest')).toBeVisible();
      await good(page, 'who is playing');
      await page.getByTestId('player-add').click();
      await page.getByTestId('age-seniors').click();
      await good(page, 'a new player');
      await page.goto('/play/setup?game=cricket&change=1');
      await expect(page.getByTestId('card-webcam')).toBeVisible();
      await good(page, 'camera choice');
    });

    test('settings, goals, licence and the hall’s page', async ({ page }) => {
      for (const [path, tabs] of [
        ['/settings', ['settings-tab-general', 'settings-tab-moti', 'settings-tab-players']],
        ['/progress', ['goals-tab-games', 'goals-tab-extras', 'goals-tab-numbers']],
        ['/exhibition', ['tab-show', 'tab-numbers']],
        ['/update', []],
        ['/nothing-here', []],
      ] as const) {
        await page.goto(path);
        await good(page, path);
        for (const tab of tabs) {
          await page.getByTestId(tab).click();
          await good(page, tab);
        }
      }
      await page.goto('/');
      await page.getByTestId('kind-challenges').click();
      await expect(page.getByTestId('home-today')).toBeVisible();
      await good(page, 'today’s challenges');
    });

    test('a camera that stops in a round: its words and its button, and nothing over them', async ({
      page,
    }) => {
      test.setTimeout(180_000);
      await page.addInitScript(() => {
        const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        const tracks: MediaStreamTrack[] = [];
        let plugged = true;
        navigator.mediaDevices.getUserMedia = async (c) => {
          if (!plugged) throw new DOMException('stubbed', 'NotFoundError');
          const stream = await real(c);
          tracks.push(...stream.getVideoTracks());
          return stream;
        };
        Object.assign(window, {
          __unplug: () => {
            plugged = false;
            tracks.at(-1)!.stop();
            tracks.at(-1)!.dispatchEvent(new Event('ended'));
          },
        });
      });
      await page.goto('/play/cricket?source=webcam&renderer=webgl&e2e=1');
      await expect
        .poll(() => page.evaluate(() => '__mpBody' in window), { timeout: 60_000 })
        .toBe(true);
      await expect(page.getByTestId('status-allow')).toHaveCount(0, { timeout: 60_000 });
      await person(page, 'standing');
      await page.waitForTimeout(800);
      await person(page, 'hand up');
      await expect(page.getByTestId('playground')).toHaveAttribute(
        'data-session',
        /countdown|playing/,
        { timeout: 30_000 },
      );
      await page.evaluate(() => (window as unknown as { __unplug(): void }).__unplug());
      const trouble = page.getByTestId('camera-trouble');
      await expect(trouble).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId('cricket-paused')).toHaveCount(0);
      await expect(page.getByTestId('calibration-advice')).toHaveCount(0);
      await good(page, 'camera stopped');
      // The button stands under the words, and it can be pressed.
      const apart = await trouble.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el.firstChild!);
        const button = el.querySelector('button')!.getBoundingClientRect();
        const top = document.elementFromPoint(
          button.left + button.width / 2,
          button.top + button.height / 2,
        );
        return {
          gap: button.top - Math.max(...[...range.getClientRects()].map((r) => r.bottom)),
          pressed: top?.closest('button')?.dataset['testid'],
        };
      });
      expect(apart.gap).toBeGreaterThan(4);
      expect(apart.pressed).toBe('retry-camera');
    });

    test('camera choice and the phone code, in Tamil', async ({ page }) => {
      await page.addInitScript(() =>
        localStorage.setItem('motionplay.language.v1', JSON.stringify({ language: 'ta' })),
      );
      await page.goto('/play/setup?game=cricket&change=1');
      await expect(page.getByTestId('card-webcam')).toContainText(/[\u0b80-\u0bff]/);
      await good(page, 'camera choice');
      await page.getByTestId('card-phone').click();
      await expect(page.getByTestId('phone-pairing')).toHaveAttribute('data-status', 'waiting');
      await good(page, 'phone code');
    });

    for (const game of ['cricket', 'wall-volley', 'brain-jump', 'dance-twin', 'skybound'])
      test(`${game}: title, menu, pause`, async ({ page }) => {
        test.setTimeout(240_000);
        await open(page, game);
        await person(page, 'nobody');
        if (game !== 'skybound') await picture(page); // that title has a place of its own for it
        await good(page, 'nobody there');
        await person(page, 'standing');
        await good(page, 'title');
        const menu = page.getByRole('button', { name: 'Game controls' });
        const box = (await menu.boundingBox())!;
        // One place in every game: bottom right.
        expect(Math.round(size.width - box.x - box.width)).toBe(Math.round(size.width * 0.02));
        expect(Math.round(size.height - box.y - box.height)).toBe(Math.round(size.height * 0.04));
        await menu.click();
        await good(page, 'menu');
        await menu.click();
        await expect(async () => {
          await person(page, 'standing');
          await page.waitForTimeout(700);
          await person(page, 'hand up');
          await expect(page.getByTestId('playground')).toHaveAttribute(
            'data-session',
            /countdown|playing/,
            { timeout: 4000 },
          );
        }).toPass({ timeout: 60_000 });
        await person(page, 'standing');
        await phase(page, 'playing');
        await good(page, 'playing');
        await person(page, 'nobody');
        await phase(page, 'paused');
        await picture(page);
        await expect(page.getByTestId('calibration-advice')).toHaveText('Stand in the centre');
        await good(page, 'paused, nobody there');
      });

    for (const language of ['en', 'ta'])
      test(`in a hall, ${language}: held, and goodbye`, async ({ page }) => {
        test.setTimeout(180_000);
        // A group whose time is over stands before the title: it is thanked at once.
        await page.addInitScript(() =>
          localStorage.setItem(
            'motionplay.playClock.v1',
            JSON.stringify({
              running: true,
              budgetMs: 1000,
              playedMs: 1000,
              overMs: 0,
              session: 1,
              at: Date.now(),
            }),
          ),
        );
        await open(page, 'cricket', true, language);
        await expect(page.getByTestId('goodbye')).toBeVisible({ timeout: 20_000 });
        await good(page, 'goodbye');
        await page.keyboard.press('p');
        await expect(page.getByTestId('show-held')).toBeVisible();
        await good(page, 'held');
        await page.getByTestId('held-go-on').click();
        await expect(page.getByTestId('goodbye')).toHaveCount(0, { timeout: 20_000 });
        await person(page, 'standing');
        await good(page, 'title');
        await page.locator('.hud-toggle').click();
        await good(page, 'menu');
      });
  });
