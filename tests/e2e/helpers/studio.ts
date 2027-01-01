import { expect, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import type { DeskCommand, StationView } from '../../../packages/game-kit/src/venue/types';
import { person, tvApp } from './tv';

/** The address the dev server gives the desk's own module: the same one the page uses. */
const DESK = `/@fs${resolve('packages/game-kit/src/venue/controller.ts')}`;

const at = (id: string, minutes: number, pricePaise: number) => ({
  id,
  name: `${minutes} minutes`,
  minutes,
  pricePaise,
  demo: false,
  active: true,
});
/** A studio with prices, in the app on a TV. What the app writes down itself survives a reload. */
export async function studioApp(
  page: Page,
  over: { studio?: object; show?: object } = {},
): Promise<void> {
  await tvApp(page, 'runs');
  await page.addInitScript(
    ({ studio, show }) => {
      if (localStorage.getItem('motionplay.studio.v1')) return;
      localStorage.setItem('motionplay.studio.v1', JSON.stringify(studio));
      localStorage.setItem('motionplay.exhibition.v1', JSON.stringify(show));
      localStorage.setItem(
        'motionplay.voice.v1',
        JSON.stringify({ language: 'en', volume: 1, subtitles: true }),
      );
    },
    {
      studio: {
        on: true,
        studioName: 'Marina Motion Studio',
        stationId: 'test-station',
        packages: [at('m10', 10, 25000), at('m20', 20, 45000), at('m30', 30, 60000)],
        games: ['cricket', 'dance-twin'],
        ...over.studio,
      },
      show: { on: true, mode: 'studio', demoSeconds: 0, ...over.show },
    },
  );
}
export const game = (id: string): string => `/play/${id}?source=webcam&renderer=webgl&e2e=1`;
export const ready = (page: Page) =>
  expect.poll(() => page.evaluate(() => '__mpBody' in window), { timeout: 60_000 }).toBe(true);
export const phase = (page: Page, now: string | RegExp, timeout = 40_000) =>
  expect(page.getByTestId('playground')).toHaveAttribute('data-session', now, { timeout });
export const stage = (page: Page, now: string, timeout = 20_000) =>
  expect(page.getByTestId('studio')).toHaveAttribute('data-stage', now, { timeout });

/** The operator, as their page would do it. */
export async function order(page: Page, command: DeskCommand): Promise<void> {
  const answer = await page.evaluate(
    async ({ DESK, command }) => {
      const { desk } = (await import(DESK)) as {
        desk(): { run(c: unknown, who: unknown): Promise<{ ok: boolean; why?: string }> };
      };
      return desk().run(command, { role: 'owner', name: 'Test' });
    },
    { DESK, command },
  );
  expect(answer).toEqual({ ok: true });
}
export const begin = (page: Page, alias: string, minutes = 10, greeting = '') =>
  order(page, {
    do: 'start',
    packageId: `m${minutes}`,
    alias,
    greeting,
    pay: { how: 'paid', method: 'cash', reference: '' },
  });
export const station = (page: Page): Promise<StationView> =>
  page.evaluate(async (DESK) => {
    const { desk } = (await import(DESK)) as {
      desk(): { ready: Promise<void>; settled(): Promise<void>; view(): unknown };
    };
    await desk().ready;
    await desk().settled();
    return desk().view() as never;
  }, DESK);
/** What the operator's trail of today holds, by the kind of event. */
export const trail = (page: Page): Promise<string[]> =>
  page.evaluate(async (DESK) => {
    const { desk } = (await import(DESK)) as {
      desk(): { settled(): Promise<void>; trail(d: string): Promise<{ kind: string; why?: string }[]> };
    };
    await desk().settled();
    const d = new Date();
    const two = (n: number) => String(n).padStart(2, '0');
    const day = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
    return (await desk().trail(day)).map((e) => (e.why ? `${e.kind}:${e.why}` : e.kind));
  }, DESK);
/** A short session: the package is as long as a test can wait. */
export const short = (seconds: number) => ({
  packages: [{ ...at('m10', 10, 25000) }],
  seconds,
});

/** A hand goes up until the round begins; a hand counts only once it was down. */
export async function play(page: Page): Promise<void> {
  await expect(async () => {
    await person(page, 'standing');
    await page.waitForTimeout(700);
    await person(page, 'hand up');
    await phase(page, /countdown|playing/, 4000);
  }).toPass({ timeout: 60_000 });
  await person(page, 'standing');
  await phase(page, 'playing');
}
