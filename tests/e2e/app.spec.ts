import { expect, type ConsoleMessage, type Page } from '@playwright/test';
import { test } from './helpers/small';

interface Hook {
  engineKind: string;
  tier: string;
  frames: number;
  state: string;
  physics: boolean;
  orbs: Record<'left' | 'right', { present: boolean; x: number; y: number; scale: number }>;
  diagnostics: {
    cameraHz: number;
    videoWidth: number;
    videoHeight: number;
    orientation: string;
    processedHz: number;
    backend: string;
    tier: string;
    tierReason: string;
    detectTimeouts: number;
    stalled: boolean;
  } | null;
  reach: { phase: string; progress: number; fitted: boolean };
}

const hook = (page: Page): Promise<Hook> =>
  page.evaluate(() => (window as unknown as { __mp: Hook }).__mp as unknown as Hook);

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m: ConsoleMessage) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

test('home renders and the button opens the playground', async ({ page }) => {
  await page.goto('/?renderer=webgl');
  await expect(page.getByTestId('home-title').getByRole('img', { name: 'MoveNWow' })).toBeVisible();
  await expect(page.getByTestId('privacy-note')).toHaveText(
    'Camera pictures stay on your own devices',
  );
  await page.getByTestId('game-skybound').click();
  await expect(page).toHaveURL(/\/play\/setup\?game=skybound$/);
  await expect(page.getByTestId('card-webcam')).toBeVisible();
  await expect(page.getByTestId('card-phone')).toBeVisible();
});

test('the settings are remembered and reachable with a remote', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('motionplay.graphics.v1', '{"mode":"auto"}'));
  await expect(page.getByTestId('play-button')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(page.getByTestId('settings-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('settings')).toBeVisible();
  await expect(page.getByTestId('settings-done')).toBeFocused();
  await expect(page.getByTestId('graphics-auto')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowDown'); // the camera
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('graphics-auto')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('graphics-tv')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('graphics-tv')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('graphics-note')).toContainText('smooth on a TV');
  await page.reload();
  await expect(page.getByTestId('graphics-tv')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('graphics-auto').click();
  await expect(page.getByTestId('graphics-auto')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('settings-done').click();
  await expect(page.getByTestId('home')).toBeVisible();
});

test('one language for the words and for Moti, in every game, and the camera row', async ({
  page,
}) => {
  await page.goto('/settings#camera');
  await expect(page.getByRole('link', { name: 'Choose a camera' })).toBeFocused();
  await expect(page.getByTestId('language-note')).toContainText('Not chosen yet');
  await page.getByTestId('language-ta').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ta');
  await page.goto('/');
  await expect(page.getByTestId('play-button')).toContainText('விளையாடு');
  // A game's own button changes the same setting.
  await page.goto('/play/brain-jump?source=keyboard&renderer=webgl&graphics=tv');
  await page.getByTestId('bj-language').click({ timeout: 60_000 });
  await page.goto('/settings');
  await expect(page.getByTestId('language-en')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('"Forget all players" asks twice and leaves no name behind', async ({ page }) => {
  await page.goto('/settings');
  await page.evaluate(() => {
    const at = Date.now();
    const wear = { shirt: 0, number: 1 };
    const anu = { name: 'Anu', rally: 4, score: 40, rounds: 1, at, wear };
    localStorage.setItem('wallvolley.turns.v1', JSON.stringify({ players: [anu], current: 'Anu' }));
    localStorage.setItem(
      'skybound.party.v1',
      JSON.stringify({
        entries: [{ id: 1, name: 'Anu', score: 9, metres: 9, coins: 1, at, photo: 1 }],
        rounds: 1,
        feedbackUrl: '',
        nextId: 2,
        photos: true,
      }),
    );
    localStorage.setItem('skybound.party.photos.v1', '{"1":"data:image/jpeg;base64,AAAA"}');
  });
  const kept = () => page.evaluate(() => JSON.stringify({ ...localStorage }));
  await page.reload();
  await page.getByTestId('settings-tab-players').click();
  await page.getByTestId('forget-players').click();
  expect(await kept()).toContain('Anu');
  await page.getByTestId('forget-players').click();
  await expect(page.getByTestId('forget-players')).toContainText('forgotten');
  expect(await kept()).not.toMatch(/Anu|base64/);
});

test('unknown route shows not found with a way home', async ({ page }) => {
  await page.goto('/nope');
  await expect(page.getByTestId('not-found')).toBeVisible();
  await page.getByTestId('home-link').click();
  await expect(page.getByTestId('home')).toBeVisible();
});

test('playground (mock) renders frames, and mock hands move the orbs', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/playground?e2e=1&mock=1');
  await page.waitForFunction(() => (window as unknown as { __mp?: Hook }).__mp !== undefined);
  const a = await hook(page);
  expect(['webgpu', 'webgl2']).toContain(a.engineKind);
  await expect(page.getByTestId('hud-engine')).toHaveText(a.engineKind);

  await page.waitForFunction(() => (window as unknown as { __mp: Hook }).__mp.frames > 10);
  const f1 = (await hook(page)).frames;
  await page.waitForFunction((n) => (window as unknown as { __mp: Hook }).__mp.frames > n + 10, f1);

  await page.evaluate(() => {
    const mp = window as unknown as {
      __mp: { setMockHands(h: unknown): void };
    };
    mp.__mp.setMockHands({ left: { x: 300, y: 200 }, right: { x: 980, y: 500 } });
  });
  await page.waitForFunction(() => {
    const o = (window as unknown as { __mp: Hook }).__mp.orbs;
    return o.left.present && Math.abs(o.left.x - 300) < 2 && Math.abs(o.right.y - 500) < 2;
  });
  const first = await hook(page);
  expect(first.orbs.right.x).toBeCloseTo(980, 0);

  await page.evaluate(() => {
    (window as unknown as { __mp: { setMockHands(h: unknown): void } }).__mp.setMockHands({
      left: { x: 700, y: 400, fist: true },
      right: { x: 980, y: 500 },
    });
  });
  await page.waitForFunction(() => {
    const o = (window as unknown as { __mp: Hook }).__mp.orbs;
    return Math.abs(o.left.x - 700) < 2 && o.left.scale > 1.3;
  });
  const moved = await hook(page);
  expect(moved.orbs.left.x).toBeGreaterThan(first.orbs.left.x + 300);
  expect(moved.orbs.left.scale).toBeGreaterThan(moved.orbs.right.scale);
  expect(['high', 'medium', 'low', 'lite']).toContain(moved.tier);
  expect(errors).toEqual([]);
});

test('physics balls load in the playground', async ({ page }) => {
  await page.goto('/playground?e2e=1&mock=1&renderer=webgl');
  await page.waitForFunction(() => ((window as unknown as { __mp?: Hook }).__mp?.frames ?? 0) > 5);
  expect((await hook(page)).engineKind).toBe('webgl2');
  expect((await hook(page)).physics).toBe(true);
});

test('playground with the fake camera runs or shows the no-hands state cleanly', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto('/playground?e2e=1&source=webcam');
  await page.waitForFunction(() => (window as unknown as { __mp?: Hook }).__mp !== undefined);
  await page.waitForFunction(
    () => (window as unknown as { __mp: Hook }).__mp.state === 'running',
    undefined,
    {
      timeout: 45_000,
    },
  );
  // The fake camera shows no hands: the friendly prompt appears.
  await expect(page.getByTestId('status-no-hands')).toBeVisible({ timeout: 10_000 });
  await page.waitForFunction(() => (window as unknown as { __mp: Hook }).__mp.frames > 10);
  await expect(page.getByTestId('hud-tracking')).toBeVisible();
  expect(errors).toEqual([]);
});

test('denied camera shows a friendly error', async ({ browser }) => {
  const context = await browser.newContext({ permissions: [] });
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: () => Promise.reject(new DOMException('denied', 'NotAllowedError')),
    });
  });
  await page.goto('/playground?e2e=1&source=webcam');
  await expect(page.getByTestId('status-error')).toContainText('blocked', { timeout: 20_000 });
  await context.close();
});

test('diagnostics HUD shows camera, tracker and quality numbers, and D toggles it', async ({
  page,
}) => {
  await page.goto('/playground?e2e=1&source=webcam');
  await page.waitForFunction(
    () => (window as unknown as { __mp?: Hook }).__mp?.state === 'running',
    undefined,
    { timeout: 45_000 },
  );
  await expect(page.getByTestId('hud-details')).toBeVisible(); // visible by default
  // Camera frames arrive and the video size/orientation are reported.
  await page.waitForFunction(
    () => ((window as unknown as { __mp: Hook }).__mp.diagnostics?.cameraHz ?? 0) > 0,
    undefined,
    { timeout: 30_000 },
  );
  await expect(page.getByTestId('diag-camera-hz')).toHaveText(/^[1-9]\d*$/);
  await expect(page.getByTestId('diag-video')).toHaveText(/^[1-9]\d*x[1-9]\d*$/);
  await expect(page.getByTestId('diag-orientation')).toHaveText(/^(portrait|landscape)$/);
  await expect(page.getByTestId('diag-backend')).toHaveText(/^(worker|main)$/);
  await expect(page.getByTestId('diag-delegate-choice')).toHaveText(/^(GPU|CPU) by /);
  await expect(page.getByTestId('diag-processed-hz')).toHaveText(/^\d+$/);
  await expect(page.getByTestId('diag-dropped')).toHaveText(/^\d+$/);
  await expect(page.getByTestId('diag-timeouts')).toHaveText(/^\d+$/);
  await expect(page.getByTestId('diag-hands')).toHaveText(/^[0-2]$/);
  await expect(page.getByTestId('diag-tier')).toHaveText(/^(high|medium|low|lite)$/);
  await expect(page.getByTestId('diag-tier-reason')).not.toBeEmpty();
  const d = (await hook(page)).diagnostics!;
  expect(d.videoWidth).toBeGreaterThan(0);
  expect(['portrait', 'landscape']).toContain(d.orientation);
  expect(d.stalled).toBe(false);

  await page.keyboard.press('d');
  await expect(page.getByTestId('hud-details')).toBeHidden();
  await page.getByTestId('hud-toggle').click();
  await expect(page.getByTestId('hud-details')).toBeVisible();
});

test('?delegate=cpu overrides the benchmark and is reported', async ({ page }) => {
  await page.goto('/playground?e2e=1&source=webcam&delegate=cpu');
  await page.waitForFunction(
    () => (window as unknown as { __mp?: Hook }).__mp?.state === 'running',
    undefined,
    { timeout: 45_000 },
  );
  await expect(page.getByTestId('diag-delegate-choice')).toHaveText(/^CPU by override/, {
    timeout: 20_000,
  });
  await expect(page.getByTestId('diag-delegate')).toHaveText('CPU');
});

test('fit to my reach: two-step happy path with mock hands, persisted, and reset', async ({
  page,
}) => {
  await page.goto('/playground?e2e=1&mock=1');
  await page.waitForFunction(() => (window as unknown as { __mp?: Hook }).__mp !== undefined);
  const setHands = (left: [number, number], right: [number, number]): Promise<void> =>
    page.evaluate(
      ([l, r]) =>
        (window as unknown as { __mp: { setMockHands(h: unknown): void } }).__mp.setMockHands({
          left: { x: l[0], y: l[1] },
          right: { x: r[0], y: r[1] },
        }),
      [left, right] as const,
    );
  const key = 'motionplay.reach.v1:mock:playground';
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBeNull();

  await page.getByTestId('reach-button').click();
  await expect(page.getByTestId('reach-panel')).toBeVisible();
  const waitPhase = (phase: string): Promise<unknown> =>
    page.waitForFunction(
      (p) => (window as unknown as { __mp: Hook }).__mp.reach.phase === p,
      phase,
      { timeout: 15_000 },
    );
  // Lead-in: a visible 3-2-1 countdown and a clear instruction; early poses are ignored.
  await expect(page.getByTestId('reach-panel')).toHaveAttribute('data-phase', 'get_ready_high');
  await expect(page.getByTestId('reach-countdown')).toHaveText(/^[123]$/);
  await expect(page.getByTestId('reach-step')).toContainText('UP and OUT, like a big star');
  await expect(page.getByTestId('reach-arrows')).toBeVisible();
  await setHands([600, 360], [680, 360]); // wrong pose during the lead-in: must not count
  await waitPhase('high');
  await expect(page.getByTestId('reach-countdown')).toBeHidden();
  await setHands([120, 90], [1160, 90]); // high and wide
  await expect(page.getByTestId('reach-progress')).toBeVisible();
  await waitPhase('get_ready_low');
  await expect(page.getByTestId('reach-step')).toContainText('DOWN and OUT');
  await waitPhase('low');
  await setHands([120, 630], [1160, 630]); // low and wide
  await waitPhase('done');
  await expect(page.getByTestId('reach-step')).toContainText('All set');
  expect((await hook(page)).reach.fitted).toBe(true);

  const saved = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), key)) as string);
  expect(saved.version).toBe(1);
  expect(saved.hands.left.bounds.maxX).toBeGreaterThan(saved.hands.left.bounds.minX);
  expect(saved.hands.right.bounds.maxY).toBeGreaterThan(saved.hands.right.bounds.minY);

  await page.getByTestId('reach-close').click();
  await expect(page.getByTestId('reach-panel')).toBeHidden();
  await page.getByTestId('reach-reset').click();
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBeNull();
  expect((await hook(page)).reach.fitted).toBe(false);
});

test('fit to my reach fails kindly with a specific tip: small range, then hands not seen', async ({
  page,
}) => {
  await page.goto('/playground?e2e=1&mock=1');
  await page.waitForFunction(() => (window as unknown as { __mp?: Hook }).__mp !== undefined);
  const setHands = (h: unknown): Promise<void> =>
    page.evaluate(
      (hands) =>
        (window as unknown as { __mp: { setMockHands(h: unknown): void } }).__mp.setMockHands(
          hands,
        ),
      h,
    );
  await setHands({ left: { x: 600, y: 360 }, right: { x: 680, y: 360 } });
  await page.getByTestId('reach-button').click();
  await page.waitForFunction(
    () => (window as unknown as { __mp: Hook }).__mp.reach.phase === 'failed',
    undefined,
    { timeout: 20_000 },
  );
  await expect(page.getByTestId('reach-tip')).toContainText('Stretch further');
  await expect(page.getByTestId('reach-retry')).toBeVisible();

  // Try again with only one hand visible: a different tip.
  await setHands({ left: { x: 600, y: 360 } });
  await page.getByTestId('reach-retry').click();
  await expect(page.getByTestId('reach-panel')).toHaveAttribute('data-phase', 'get_ready_high');
  await page.waitForFunction(
    () => (window as unknown as { __mp: Hook }).__mp.reach.phase === 'failed',
    undefined,
    { timeout: 20_000 },
  );
  await expect(page.getByTestId('reach-tip')).toContainText('Step back so both hands are in view');
  await page.getByTestId('reach-close').click();
  await expect(page.getByTestId('reach-panel')).toBeHidden();
});

test('orbs stay fully on screen at every edge and are smaller than before', async ({ page }) => {
  await page.goto('/playground?e2e=1&mock=1&renderer=webgl');
  await page.waitForFunction(() => (window as unknown as { __mp?: Hook }).__mp !== undefined);
  const corners: [number, number][] = [
    [-200, -200],
    [1500, -200],
    [-200, 900],
    [1500, 900],
  ];
  for (const [x, y] of corners) {
    await page.evaluate(
      ([cx, cy]) =>
        (window as unknown as { __mp: { setMockHands(h: unknown): void } }).__mp.setMockHands({
          left: { x: cx, y: cy },
          right: { x: cx, y: cy, fist: true },
        }),
      [x, y] as const,
    );
    await page.waitForFunction(
      () => {
        const o = (window as unknown as { __mp: Hook }).__mp.orbs;
        return o.left.present && o.right.scale > 1.3;
      },
      undefined,
      { timeout: 10_000 },
    );
    const o = (await hook(page)).orbs;
    for (const id of ['left', 'right'] as const) {
      const r = 24 * o[id].scale; // orb radius in logical px (0.3 world units x 80 px)
      expect(o[id].x - r).toBeGreaterThanOrEqual(0);
      expect(o[id].x + r).toBeLessThanOrEqual(1280);
      expect(o[id].y - r).toBeGreaterThanOrEqual(0);
      expect(o[id].y + r).toBeLessThanOrEqual(720);
    }
  }
});

/** What stands on each shelf of the menu. A game may stand on several. */
const SHELVES = {
  quick: ['motion-warriors', 'skybound', 'wall-volley', 'dance-twin', 'cricket'],
  sports: ['wall-volley', 'cricket', 'ring-rivals'],
  adventure: ['motion-warriors', 'skybound', 'ring-rivals'],
  learning: ['brain-jump'],
  dance: ['dance-twin'],
  creativity: ['paint-your-world'],
  relaxation: ['paint-your-world'],
  family: ['skybound', 'wall-volley', 'dance-twin', 'paint-your-world', 'brain-jump'],
} as const;

test('menu: every kind of game and its shelf, walked with a remote, and the choice stays', async ({
  page,
}) => {
  const asked: string[] = [];
  page.on('request', (r) => asked.push(new URL(r.url()).pathname));
  await page.goto('/');
  const chosen = page.getByTestId('chosen-game');
  await expect(page.getByTestId('play-button')).toBeFocused();
  await expect(chosen).toContainText('Motion Warriors');
  // Nobody has played yet: no "Recently Played", and no empty shelf.
  await expect(page.locator('.kind')).toHaveCount(Object.keys(SHELVES).length + 1); // and today's challenges
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('game-motion-warriors')).toBeFocused();
  await page.keyboard.press('ArrowLeft'); // over to the kinds of games
  for (const [shelf, ids] of Object.entries(SHELVES)) {
    await expect(page.getByTestId(`kind-${shelf}`)).toBeFocused();
    const links = page.getByTestId(`shelf-${shelf}`).getByRole('link');
    await expect(links).toHaveCount(ids.length);
    for (const [i, id] of ids.entries())
      await expect(links.nth(i)).toHaveAttribute('data-testid', `game-${id}`);
    await page.keyboard.press('ArrowDown');
    if (shelf !== 'quick') continue;
    await expect(page.getByTestId('kind-challenges')).toBeFocused();
    await expect(page.getByTestId('home-today')).toBeVisible();
    await page.keyboard.press('ArrowDown');
  }
  await expect(page.getByTestId('kind-family')).toBeFocused(); // the last one: stays
  await page.keyboard.press('ArrowRight'); // to the game that is chosen there
  await expect(page.getByTestId('game-paint-your-world')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(chosen).toContainText('Brain Jump');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/play\/setup\?game=brain-jump$/);
  // The menu itself has loaded no game: only what each says about itself.
  const code = asked.filter((p) => /\/games\/[^/]+\/game\.ts$/.test(p));
  expect(code).toEqual([]);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await page.goBack();
  await expect(chosen).toContainText('Brain Jump');
  await expect(page.getByTestId('shelf-family')).toBeVisible();
  await page.getByTestId('play-button').click();
  await expect(page).toHaveURL(/\/play\/setup\?game=brain-jump$/);
});

test('menu: with a known camera Play starts at once, and games played last come back', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('motionplay.cameraSource.v1', '{"source":"webcam"}');
    localStorage.setItem('motionplay.recent.v1', '["brain-jump","gone","cricket"]');
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await expect(page.getByTestId('camera-state')).toHaveText('Camera ready');
  await expect(page.getByTestId('chosen-game')).toContainText('Brain Jump');
  await expect(page.getByTestId('play-button')).toHaveAttribute(
    'href',
    '/play/brain-jump?source=webcam',
  );
  await page.getByTestId('kind-recent').click();
  await expect(page.getByTestId('shelf-recent').getByRole('link')).toHaveCount(2);
  await expect(page.getByTestId('game-cricket')).toHaveAttribute(
    'href',
    '/play/cricket?source=webcam',
  );
  // Another game is chosen: the last one waits beside Play.
  await page.getByTestId('game-cricket').hover();
  await expect(page.getByTestId('go-on')).toContainText('Brain Jump');
  await expect(page.getByTestId('go-on')).toHaveAttribute('href', '/play/brain-jump?source=webcam');
  await page.getByTestId('other-camera').click();
  await expect(page).toHaveURL(/\/play\/setup\?game=cricket&change=1$/);
});

test('players: added with a remote and without typing, each with their own wishes, and gone for good', async ({
  page,
}) => {
  const style = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('motionplay.playStyle.v1') ?? '{}') as object,
    );
  await page.goto('/');
  await expect(page.getByTestId('player-chip')).toHaveText('Guest');
  await page.getByTestId('player-chip').click();
  await expect(page.getByTestId('play-as-guest')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('player-save')).toBeFocused();
  await page.getByTestId('age-preschool').click();
  await page.getByTestId('player-save').press('Enter');
  // Back in the menu as that player, with the calm start of their age.
  await expect(page.getByTestId('player-chip')).toHaveText('Foxy Socks');
  await expect(page.getByTestId('hardness')).toContainText('Easy');
  await expect(page.getByTestId('home')).toHaveClass(/still/);
  expect(await style()).toMatchObject({ level: 'easy', slower: true, calmEffects: true });
  await page.reload();
  await expect(page.getByTestId('player-chip')).toHaveText('Foxy Socks');
  // How hard, from the menu.
  await page.getByTestId('hardness').click();
  await expect(page.getByTestId('easier-done')).toBeFocused();
  await page.getByTestId('level-adaptive').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('easier-panel')).toHaveCount(0);
  await expect(page.getByTestId('hardness')).toBeFocused();
  // The guest's wishes were never touched.
  await page.goto('/players');
  await page.getByTestId('play-as-guest').click();
  await expect(page.getByTestId('hardness')).toContainText('The game decides');
  expect(await style()).toMatchObject({ level: null, slower: false });
  // Removed with a second press: no name, no age, nothing.
  await page.goto('/players');
  await page.getByTestId('players-edit').click();
  await page.getByTestId('player-Foxy Socks').click();
  await page.getByTestId('player-remove').click();
  await page.getByTestId('player-remove').click();
  await expect(page.getByTestId('player-Foxy Socks')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toMatch(
    /Foxy|preschool/,
  );
});

test('players: none in a hall', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'motionplay.exhibition.v1',
      JSON.stringify({ on: true, eventName: 'Expo', demoSeconds: 0 }),
    ),
  );
  await page.goto('/players');
  await expect(page.getByTestId('home')).toBeVisible();
  await expect(page.getByTestId('player-chip')).toHaveCount(0);
  await expect(page.getByTestId('hardness')).toHaveCount(0);
});
