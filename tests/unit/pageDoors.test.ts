// @vitest-environment jsdom
/**
 * Where a visitor of a hall or a studio can get to with an address, a link of the app, or the Back
 * key. The real routes and guards of the app, with plain pages in place of the real ones.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Router } from 'vue-router';
import { nextTick } from 'vue';

const page = vi.hoisted(() => () => ({ default: { render: () => null } }));
vi.mock('../../packages/game-kit/src/pages/GamePage.vue', page);
vi.mock('../../packages/game-kit/src/pages/HomePage.vue', page);
vi.mock('../../packages/game-kit/src/pages/SettingsPage.vue', page);
vi.mock('../../packages/game-kit/src/pages/ExhibitionPage.vue', page);
vi.mock('../../packages/game-kit/src/pages/UpdatePage.vue', page);
vi.mock('../../packages/game-kit/src/pages/LicencePage.vue', page);
vi.mock('../../packages/game-kit/src/pages/ProgressPage.vue', page);
vi.mock('../../packages/game-kit/src/pages/CameraSetupPage.vue', page);
vi.mock('../../packages/game-kit/src/lab/TwoPlayersPage.vue', page);
vi.mock('../../packages/game-kit/src/profiles/PlayersPage.vue', page);
vi.mock('../../packages/game-kit/src/desk/DeskPage.vue', page);
vi.mock('../../packages/game-kit/src/hands/HandsLayer.vue', page);

const sent: Record<string, unknown>[] = [];
let router: Router;
let kit: {
  show: typeof import('../../packages/game-kit/src/exhibition/store');
  lock: typeof import('../../packages/game-kit/src/venue/lock');
  studio: typeof import('../../packages/game-kit/src/venue/store');
};
const settle = async (): Promise<void> => {
  for (let i = 0; i < 6; i++) await new Promise((go) => setTimeout(go, 5));
  await nextTick();
};
const here = (): string => String(router.currentRoute.value.name);
async function go(path: string): Promise<string> {
  await router.push(path).catch(() => undefined);
  return here();
}

/** AccountJson.OFF */
const NO_ACCOUNTS = {
  t: 'account',
  state: 'ready',
  on: false,
  google: false,
  signedIn: false,
  install: '',
  device: { kind: 'other', name: '', os: '' },
  version: '',
  remember: true,
};
const listeners: ((e: { data: string }) => void)[] = [];

beforeAll(async () => {
  window.matchMedia ??= (() => ({ matches: false, addEventListener() {} })) as never;
  // The Android app, which has one camera and no accounts here.
  (window as unknown as Record<string, unknown>)['MotionPlayNative'] = {
    postMessage(raw: string) {
      const m = JSON.parse(raw) as Record<string, unknown>;
      sent.push(m);
      if (m['t'] === 'account' && m['do'] === 'hello')
        for (const l of listeners) l({ data: JSON.stringify(NO_ACCOUNTS) });
    },
    addEventListener: (_: string, l: (e: { data: string }) => void) => listeners.push(l),
  };
  document.body.innerHTML = '<div id="app"></div>';
  const app = await import('../../packages/game-kit/src/app');
  kit = {
    show: await import('../../packages/game-kit/src/exhibition/store'),
    lock: await import('../../packages/game-kit/src/venue/lock'),
    studio: await import('../../packages/game-kit/src/venue/store'),
  };
  router = app.startGameApp({
    title: 'App',
    tagline: '',
    games: [{ id: 'g', title: 'G', description: '', load: () => new Promise(() => {}) }],
  } as never);
  await settle();
});
afterEach(async () => {
  kit.show.changeExhibition({ on: false, mode: 'exhibition' });
  kit.studio.studioStore.set({ on: false });
  await settle();
});

describe('a hall without a PIN', () => {
  it('has no page of the family, whatever address is opened', async () => {
    expect(await go('/players')).toBe('players');
    expect(await go('/progress')).toBe('progress');
    expect(await go('/lab/two')).toBe('lab-two');
    await go('/');
    kit.show.changeExhibition({ on: true });
    for (const path of ['/players', '/progress', '/lab/two', '/account', '/account/sign-in'])
      expect(await go(path), path).toBe('home');
    // The organiser's own pages: without a PIN this device trusts whoever stands at it.
    for (const path of ['/settings', '/exhibition', '/update', '/licence'])
      expect(await go(path), path).not.toBe('home');
  });
});

describe('a hall or a studio with a PIN', () => {
  it('sends a visitor to the door from every page but the games', async () => {
    const staff = kit.lock.access();
    await staff.firstOwner('Owner', '4802');
    staff.signOut();
    for (const studio of [false, true]) {
      if (studio) kit.studio.studioStore.set({ on: true });
      else kit.show.changeExhibition({ on: true });
      await go('/play/g?source=webcam');
      for (const path of [
        '/',
        '/settings',
        '/settings#camera',
        '/players',
        '/progress',
        '/lab/two',
        '/account',
        '/account/sign-in',
        '/account/players',
        '/licence',
        '/update',
        '/exhibition',
      ])
        expect(await go(path), `${path} ${studio}`).toBe('desk');
      expect(await go('/play/g?source=webcam')).toBe('game');
      expect(await go('/play/setup?game=g')).toBe('setup');
      kit.show.changeExhibition({ on: false, mode: 'exhibition' });
      kit.studio.studioStore.set({ on: false });
    }
  });

  it("the Back key ends no visitor's round and does not close the app; staff may use it", async () => {
    await go('/');
    await go('/settings');
    sent.length = 0;
    kit.show.changeExhibition({ on: true });
    await nextTick();
    expect(sent).toContainEqual({ t: 'stay', on: true });
    await go('/play/g?source=webcam');
    window.history.back();
    await settle();
    expect(here()).toBe('game');
    expect(location.pathname).toBe('/play/g');
    // The address still fits the page: a second press changes nothing either.
    window.history.back();
    await settle();
    expect(here()).toBe('game');
    expect(await kit.lock.access().signIn('4802')).toMatchObject({ ok: true });
    await nextTick();
    expect(sent).toContainEqual({ t: 'stay', on: false });
    window.history.back();
    await settle();
    expect(here()).toBe('settings');
    kit.lock.access().signOut();
  });
});
