import { expect, type Page } from '@playwright/test';
import { test } from './helpers/small';

/**
 * Every screen fits a phone with no scrolling, upright and on its side (owner request
 * 2026-12-23), and every control on it stays inside the window.
 */
const PHONES = [
  { width: 360, height: 640 },
  { width: 640, height: 360 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
];

/** A full board of ten, so the party screens show their tallest layout. */
const SEED_PARTY = `(() => {
  const now = Date.now();
  const names = ['Anu', 'Ravi', 'Meena', 'Karthik', 'Divya', 'Arun', 'Priya', 'Selvam', 'Lakshmi', 'Vijay'];
  const entries = names.map((name, i) => ({ id: i + 1, name, score: 900 - i * 70, metres: 400 - i * 20, coins: 40 - i, at: now - 600000 + i }));
  localStorage.setItem('skybound.party.v1', JSON.stringify({ entries, rounds: 10, feedbackUrl: '', nextId: 11, photos: false }));
})();`;

/** As many players as there is room for. */
const SEED_PLAYERS = `(() => {
  const style = { level: null, noJump: false, noSquat: false, seated: false, slower: false, biggerTargets: false, longerWindows: false, hand: 'auto', calmEffects: false };
  const players = ['fox', 'tiger', 'elephant', 'peacock', 'robot', 'rocket', 'star', 'kite'].map((avatar, i) => ({ id: 'l-seed' + i, name: 'Disco Peacock ' + i, avatar, age: 'kids', style, sound: { on: true, voice: 1 } }));
  localStorage.setItem('motionplay.players.v1', JSON.stringify({ players, now: { kind: 'local', id: 'l-seed3' }, guest: null, account: {}, lastIn: {} }));
})();`;

interface Screen {
  readonly name: string;
  readonly open: (page: Page) => Promise<void>;
}

const GAME = '/play/skybound?source=keyboard&renderer=webgl';

/** Opens Skybound in party mode (the game remembers the mode, so it may already be on). */
async function openParty(page: Page): Promise<void> {
  await page.addInitScript(SEED_PARTY);
  await page.goto(GAME);
  const party = page.getByTestId('sky-party');
  const title = page.getByTestId('party-title');
  await expect(party.or(title)).toBeVisible({ timeout: 30000 });
  if (await party.isVisible()) await party.click();
  await expect(page.getByTestId('party-board')).toContainText('Vijay');
}

type PaintScreen =
  'welcome' | 'modes' | 'menu' | 'brush' | 'colour' | 'save' | 'settings' | 'gallery';
async function openPaint(page: Page, screen: PaintScreen): Promise<void> {
  await page.addInitScript(() =>
    localStorage.setItem('paintworld.settings.v1', '{"tutorialSeen":true,"reachSeen":true}'),
  );
  await page.goto('/play/paint-your-world?source=keyboard&renderer=webgl');
  await expect(page.getByTestId('pw-start')).toBeVisible({ timeout: 30_000 });
  if (screen === 'welcome') return;
  if (screen === 'settings' || screen === 'gallery') {
    await page.getByTestId(`pw-${screen}`).click();
    await expect(page.getByTestId(`pw-${screen}-screen`)).toBeVisible();
    return;
  }
  await page.getByTestId('pw-start').click();
  await expect(page.getByTestId('pw-modes')).toBeVisible();
  if (screen === 'modes') return;
  await page.getByTestId('pw-mode-free').click();
  await page.getByTestId('pw-menu').click();
  await expect(page.getByTestId('pw-tools')).toBeVisible();
  if (screen === 'menu') return;
  await page.getByTestId(`pw-tool-${screen}`).click();
  await expect(page.getByTestId(`pw-panel-${screen}`)).toBeVisible();
}

const SCREENS: readonly Screen[] = [
  {
    name: 'home',
    open: async (page) => {
      await page.goto('/');
      await expect(page.getByTestId('play-button')).toBeVisible();
    },
  },
  ...['creativity', 'family'].map((kind) => ({
    name: `home, ${kind}, in Tamil`,
    open: async (page: Page) => {
      await page.addInitScript(() => {
        localStorage.setItem('motionplay.language.v1', '{"language":"ta"}');
        localStorage.setItem('motionplay.cameraSource.v1', '{"source":"webcam"}');
        localStorage.setItem('motionplay.recent.v1', '["brain-jump","cricket"]');
      });
      await page.goto('/');
      await page.getByTestId(`kind-${kind}`).click();
    },
  })),
  {
    name: 'how hard',
    open: async (page) => {
      await page.goto('/');
      await page.getByTestId('hardness').click();
      await expect(page.getByTestId('easier-done')).toBeVisible();
    },
  },
  {
    name: 'who is playing, all eight',
    open: async (page) => {
      await page.addInitScript(SEED_PLAYERS);
      await page.goto('/players');
      await expect(page.getByTestId('play-as-guest')).toBeVisible();
    },
  },
  {
    name: 'a new player',
    open: async (page) => {
      await page.goto('/players');
      await page.getByTestId('player-add').click();
      await page.getByTestId('age-seniors').click();
    },
  },
  {
    name: 'settings',
    open: async (page) => {
      await page.goto('/settings');
      await expect(page.getByTestId('settings-done')).toBeVisible();
    },
  },
  ...['today', 'games', 'extras', 'numbers'].map((tab) => ({
    name: `goals: ${tab}`,
    open: async (page: Page) => {
      await page.goto('/progress');
      await page.getByTestId(`goals-tab-${tab}`).click();
    },
  })),
  {
    name: 'nothing here',
    open: async (page) => {
      await page.goto('/nothing-here');
      await expect(page.getByTestId('home-link')).toBeFocused();
    },
  },
  {
    name: 'exhibition setup',
    open: async (page) => {
      await page.goto('/exhibition');
      await expect(page.getByTestId('exhibition-start')).toBeVisible();
    },
  },
  {
    name: 'camera choice',
    open: async (page) => {
      await page.goto('/play/setup?game=skybound&change=1');
      await expect(page.getByTestId('card-keyboard')).toBeVisible();
    },
  },
  {
    name: 'camera choice in Tamil',
    open: async (page) => {
      await page.goto('/play/setup');
      await page.evaluate(() =>
        localStorage.setItem('motionplay.language.v1', JSON.stringify({ language: 'ta' })),
      );
      await page.goto('/play/setup?game=skybound&change=1');
      await expect(page.getByTestId('card-webcam')).toContainText(/[\u0b80-\u0bff]/);
    },
  },
  {
    name: 'phone camera page',
    open: async (page) => {
      await page.goto('/camera');
      await expect(page.getByTestId('camera-status')).toBeVisible();
    },
  },
  {
    name: 'Skybound title',
    open: async (page) => {
      await page.goto(GAME);
      await expect(page.getByTestId('sky-start')).toBeVisible({ timeout: 30000 });
    },
  },
  {
    name: 'Wall Volley title',
    open: async (page) => {
      await page.goto('/play/wall-volley?source=keyboard&renderer=webgl');
      await expect(page.getByTestId('wv-start')).toBeVisible({ timeout: 30000 });
    },
  },
  {
    name: 'Six Ball Challenge title',
    open: async (page) => {
      await page.goto('/play/cricket?source=keyboard&renderer=webgl');
      await expect(page.getByTestId('cricket-start')).toBeVisible({ timeout: 30000 });
    },
  },
  {
    name: 'Ring Rivals title',
    open: async (page) => {
      await page.goto('/play/ring-rivals?source=keyboard&renderer=webgl');
      await expect(page.getByTestId('ring-start')).toBeVisible({ timeout: 30000 });
    },
  },
  {
    name: 'Dance Twin title',
    open: async (page) => {
      await page.goto('/play/dance-twin?source=keyboard&renderer=webgl');
      await expect(page.getByTestId('dt-start')).toBeVisible({ timeout: 30000 });
    },
  },
  {
    name: 'Dance Twin studio',
    open: async (page) => {
      await page.goto('/play/dance-twin?source=keyboard&renderer=webgl');
      await page.getByTestId('dt-studio').click({ timeout: 30000 });
      await expect(page.getByTestId('st-record')).toBeVisible();
    },
  },
  {
    name: 'Dance Twin studio question',
    open: async (page) => {
      await page.goto('/play/dance-twin?source=keyboard&renderer=webgl');
      await page.getByTestId('dt-studio').click({ timeout: 30000 });
      await page.getByTestId('st-record').click();
      await expect(page.getByTestId('st-yes')).toBeVisible();
    },
  },
  {
    name: 'Brain Jump title',
    open: async (page) => {
      await page.goto('/play/brain-jump?source=keyboard&renderer=webgl');
      await expect(page.getByTestId('bj-start')).toBeVisible({ timeout: 30000 });
    },
  },
  {
    name: 'Brain Jump for grown-ups',
    open: async (page) => {
      await page.goto('/play/brain-jump?source=keyboard&renderer=webgl');
      await page.getByTestId('bj-grownups').click({ timeout: 30000 });
      await expect(page.getByTestId('bj-setup-done')).toBeFocused();
    },
  },
  ...(['welcome', 'modes', 'menu', 'brush', 'colour', 'save', 'settings', 'gallery'] as const).map(
    (screen) => ({
      name: `Paint Your World ${screen}`,
      open: (page: Page) => openPaint(page, screen),
    }),
  ),
  {
    name: 'party: next player',
    open: openParty,
  },
  {
    name: 'party: settings',
    open: async (page) => {
      await openParty(page);
      await page.getByTestId('party-settings').click();
      await expect(page.getByTestId('party-close')).toBeVisible();
    },
  },
];

/** What spills out of the window: the page's scroll size and any control outside it. */
async function spills(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const doc = document.documentElement;
    if (doc.scrollHeight > innerHeight + 1 || doc.scrollWidth > innerWidth + 1) {
      out.push(`page scrolls: ${doc.scrollWidth}x${doc.scrollHeight}`);
    }
    for (const el of document.querySelectorAll<HTMLElement>('button, a[href], input, select')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) {
        const name = el.dataset['testid'] ?? el.textContent?.trim().slice(0, 30) ?? el.tagName;
        out.push(`${name} at ${Math.round(r.left)},${Math.round(r.top)}`);
      }
    }
    return out;
  });
}

for (const screen of SCREENS) {
  test(`${screen.name} fits a phone without scrolling`, async ({ page }) => {
    test.setTimeout(120_000);
    for (const size of PHONES) {
      await page.setViewportSize(size);
      await screen.open(page);
      // Let the screen settle and shrink to fit (one frame after each change).
      await page.waitForTimeout(600);
      expect(await spills(page), `${size.width}x${size.height}`).toEqual([]);
    }
  });
}

test('a TV-sized window keeps the home screen at full size', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await expect(page.getByTestId('play-button')).toBeVisible();
  await page.waitForTimeout(600);
  await expect(page.getByTestId('home')).toHaveAttribute('data-fit-scale', '1');
});
