import { expect, test, type Page } from '@playwright/test';

/** The test for two players: two made-up people, sent the way the Android app sends its readings. */
interface Made {
  /** Metres across, as the players see themselves: the left one is negative. */
  x: number;
  shirt: 'red' | 'blue';
  hands?: 'up' | 'aside';
  jump?: boolean;
}
declare global {
  interface Window {
    __people: Made[];
  }
}

async function twoPeople(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__people = [];
    const listeners: ((e: { data: string }) => void)[] = [];
    const tell = (m: object): void =>
      listeners.forEach((listen) => listen({ data: JSON.stringify(m) }));
    /** Torso colours as the app reads them: eight hues, the mix, and how grey. */
    const shirts = {
      red: [1, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.15, 0.15, 0, 0],
      blue: [0, 0, 0, 0, 0, 1, 0, 0, 0.15, 0.25, 0.6, 0, 0],
    };
    const jumps = new Map<Made, number>();
    const body = (p: Made): number[] => {
      const z = 2.5;
      const tall = 1.4;
      if (p.jump && !jumps.has(p)) jumps.set(p, performance.now());
      const since = p.jump ? (performance.now() - jumps.get(p)!) % 1600 : 9999;
      const lift = since < 500 ? 0.35 * Math.sin((since / 500) * Math.PI) : 0;
      const out = Array.from({ length: 33 }, () => [0.5, 0.5, 0, 0]);
      const put = (joint: number, across: number, up: number): void => {
        out[joint] = [
          0.5 + (-p.x + across * tall) / z / (16 / 9) + (Math.random() - 0.5) * 0.002,
          0.5 + (1 - up * tall - lift) / z + (Math.random() - 0.5) * 0.002,
          0,
          0.95,
        ];
      };
      const wrist = p.hands === 'up' ? 1.12 : p.hands === 'aside' ? 0.82 : 0.48;
      const out2 = p.hands === 'aside' ? 0.4 : 0.14;
      put(0, 0, 0.93);
      for (const [side, at] of [
        [1, 0],
        [-1, 1],
      ] as const) {
        put(11 + at, side * 0.115, 0.82);
        put(13 + at, side * (out2 + 0.115) * 0.5, (0.82 + wrist) / 2);
        put(15 + at, side * out2, wrist);
        put(23 + at, side * 0.06, 0.52);
        put(25 + at, side * 0.06, 0.28);
        put(27 + at, side * 0.06, 0.04);
      }
      return out.flat().map((v) => Math.round(v * 1e4) / 1e4);
    };
    let on = false;
    let seq = 0;
    setInterval(() => {
      if (!on) return;
      // Who stands in front hides the other one.
      const seen = window.__people.filter(
        (p, i) => !window.__people.slice(0, i).some((q) => Math.abs(q.x - p.x) < 0.25),
      );
      tell({
        t: 'pose',
        seq: ++seq,
        cap: performance.timeOrigin + performance.now(),
        ms: 20,
        w: 1280,
        h: 720,
        p: seen.map(body),
        ap: seen.map((p) => shirts[p.shirt]),
      });
    }, 50);
    Object.assign(window, {
      MotionPlayNative: {
        addEventListener: (_: string, l: (e: { data: string }) => void) => listeners.push(l),
        postMessage(raw: string) {
          const { t } = JSON.parse(raw) as { t: string };
          if (t === 'stop') on = false;
          if (t !== 'start') return;
          on = true;
          tell({ t: 'status', state: 'running' });
        },
      },
    });
  });
}
const people = (page: Page, now: Made[]) =>
  page.evaluate((all) => void (window.__people = all), now);
/** Both walk past each other, number 1 in front. */
const walkPast = (page: Page, from: Made[], ms: number) =>
  page.evaluate(
    ([from, ms]) =>
      new Promise<void>((done) => {
        const begin = performance.now();
        const step = (): void => {
          const k = Math.min(1, (performance.now() - begin) / ms);
          window.__people = from.map((p) => ({ ...p, x: p.x * (1 - 2 * k) }));
          if (k < 1) setTimeout(step, 20);
          else done();
        };
        step();
      }),
    [from, ms] as const,
  );

test('two people play the test at once, cross, and keep their numbers', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await twoPeople(page);
  await page.goto('/settings');
  await page.getByTestId('settings-tab-players').click();
  await expect(page.getByTestId('settings-lab-two')).toHaveCount(0); // only with the test numbers
  await page.getByTestId('tracking-setting').getByRole('button', { name: 'On' }).click();
  await page.getByTestId('settings-lab-two').click();

  const lab = page.getByTestId('lab-two');
  const line = page.getByTestId('lab-line');
  await expect(page.getByRole('heading', { name: 'Test for two players' })).toBeVisible();
  await expect(line).toContainText('One stands on the left');
  const one: Made = { x: -0.65, shirt: 'red' };
  const two: Made = { x: 0.65, shirt: 'blue' };
  await people(page, [one, two]);
  await expect(line).toContainText('Both raise a hand');
  await people(page, [
    { ...one, hands: 'up' },
    { ...two, hands: 'up' },
  ]);
  await expect(lab).toHaveAttribute('data-phase', 'playing', { timeout: 15_000 });
  await expect(page.getByTestId('lab-id-left')).toContainText('p1');
  await expect(page.getByTestId('lab-id-right')).toContainText('p2');

  // Both move: points on both sides, by hands and by jumps.
  await people(page, [
    { ...one, hands: 'aside', jump: true },
    { ...two, hands: 'aside', jump: true },
  ]);
  const points = async (side: string) =>
    Number(await page.getByTestId(`lab-score-${side}`).textContent());
  for (const hands of ['up', 'aside', 'up', 'aside'] as const) {
    await people(page, [
      { ...one, hands, jump: true },
      { ...two, hands, jump: true },
    ]);
    await page.waitForTimeout(1700);
  }
  expect(await points('left')).toBeGreaterThan(0);
  expect(await points('right')).toBeGreaterThan(0);
  const shots = process.env['LAB_SHOTS'];
  if (shots) await page.screenshot({ path: `${shots}/1-playing.png` });

  // They walk past each other: number 1 stands on the right now, and is still number 1.
  await walkPast(page, [one, two], 1400);
  await expect(page.getByTestId('lab-crossings')).toHaveText('1');
  await expect(page.getByTestId('lab-id-left')).toContainText('p1 · sure');
  await expect(page.getByTestId('lab-id-right')).toContainText('p2 · sure');
  await expect(page.getByTestId('lab-swaps')).toContainText('0 seen, 0 by shirt');
  if (shots) await page.screenshot({ path: `${shots}/2-crossed.png` });

  // One goes: the round waits for them, and goes on with a countdown.
  await people(page, [{ ...two, x: -0.65 }]);
  await expect(line).toContainText('We wait for number 1', { timeout: 10_000 });
  await expect(lab).toHaveAttribute('data-phase', 'paused');
  if (shots) await page.screenshot({ path: `${shots}/3-one-gone.png` });
  await people(page, [
    { ...one, x: 0.65 },
    { ...two, x: -0.65 },
  ]);
  await expect(lab).toHaveAttribute('data-phase', 'playing', { timeout: 15_000 });
  expect(errors).toEqual([]);
});

test('two in the same shirt who cross: the round waits for hands on both sides', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await twoPeople(page);
  await page.goto('/lab/two');
  const lab = page.getByTestId('lab-two');
  const pair = (hands?: 'up'): Made[] => [
    { x: -0.65, shirt: 'red', ...(hands ? { hands } : {}) },
    { x: 0.65, shirt: 'red', ...(hands ? { hands } : {}) },
  ];
  await people(page, pair());
  await expect(page.getByTestId('lab-line')).toContainText('Both raise a hand');
  await page.getByTestId('lab-against').click();
  await page.waitForTimeout(500); // hands that are up already start nothing
  await people(page, pair('up'));
  await expect(lab).toHaveAttribute('data-phase', 'playing', { timeout: 15_000 });
  await walkPast(page, pair(), 1400);
  await expect(lab).toHaveAttribute('data-phase', 'paused');
  await expect(lab).toHaveAttribute('data-wait', 'who');
  await expect(page.getByTestId('lab-line')).toContainText('Who is who?');
  const shots = process.env['LAB_SHOTS'];
  if (shots) await page.screenshot({ path: `${shots}/4-who-is-who.png` });
  await people(page, pair('up'));
  await expect(lab).toHaveAttribute('data-phase', 'playing', { timeout: 15_000 });
  await expect(page.getByTestId('lab-sorted')).toHaveText('1×');
});

test('a hall does not have this page', async ({ page }) => {
  await twoPeople(page);
  await page.addInitScript(() =>
    localStorage.setItem('motionplay.exhibition.v1', JSON.stringify({ on: true })),
  );
  await page.goto('/lab/two');
  await expect(page.getByTestId('lab-two')).toHaveCount(0);
  await expect(page).not.toHaveURL(/lab/);
});
