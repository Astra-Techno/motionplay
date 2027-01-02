// @vitest-environment jsdom
/** The menu: its shelves, what it offers, and the page itself worked with a remote. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, h, nextTick, type App } from 'vue';
import { RouterView, createMemoryHistory, createRouter, type Router } from 'vue-router';
import { RECENT_KEY } from '../../packages/game-kit/src/game/recent';
import { APP_INFO } from '../../packages/game-kit/src/game/registry';
import { SHELVES, shelvesOf, shelvesOfGame } from '../../packages/game-kit/src/game/shelves';
import type { GameEntry, GameInfo } from '../../packages/game-kit/src/game/types';
import { changeExhibition } from '../../packages/game-kit/src/exhibition/store';
import { chooseLanguage } from '../../packages/game-kit/src/i18n';
import { cameraWords, shelfName } from '../../packages/game-kit/src/pages/homeWords';
import { openGames } from '../../packages/game-kit/src/pages/offered';
import { changeStyle, defaultStyle } from '../../packages/game-kit/src/player/style';
import { profiles } from '../../packages/game-kit/src/profiles/store';
import { studioStore } from '../../packages/game-kit/src/venue/store';

const infos = import.meta.glob<GameInfo>('../../apps/web/src/games/*/info.ts', {
  eager: true,
  import: 'default',
});
const loaded = vi.fn();
const games: GameEntry[] = Object.entries(infos)
  .map(([path, info]) => ({
    ...info,
    id: path.split('/').at(-2)!,
    load: () => {
      loaded();
      return Promise.reject(new Error('the menu loads no game'));
    },
  }))
  .sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
const ids = (list: readonly { id: string }[]) => list.map((g) => g.id);

describe('the shelves', () => {
  it('a game stands on all of its shelves, and an old category still finds one', () => {
    expect(shelvesOfGame({ category: 'entertainment' })).toEqual(['dance']);
    expect(shelvesOfGame({})).toEqual(['quick']);
    expect(shelvesOfGame({ category: 'gaming', shelves: ['sports', 'family'] })).toEqual([
      'sports',
      'family',
    ]);
  });
  it('only shelves with something on them, in one order', () => {
    const made = shelvesOf(games, { recent: ['cricket', 'gone'] });
    expect(ids(made)).toEqual(SHELVES.filter((s) => s !== 'challenges'));
    expect(ids(made.find((s) => s.id === 'recent')!.games)).toEqual(['cricket']);
    expect(ids(shelvesOf([games[0]!]))).toEqual(shelvesOfGame(games[0]!));
    expect(ids(shelvesOf(games, { challenges: true }))).toContain('challenges');
    expect(shelvesOf([], { recent: ['cricket'], challenges: true })).toEqual([]);
  });
  it('every game of the app can be found, and no shelf has more than large cards allow', () => {
    const made = shelvesOf(games);
    for (const g of games)
      expect(
        made.some((s) => s.games.includes(g)),
        g.id,
      ).toBe(true);
    for (const s of made) expect(s.games.length, s.id).toBeLessThanOrEqual(6);
  });
  it('have names in both languages, like the camera', () => {
    for (const s of SHELVES) expect(shelfName(s)).toMatch(/^[A-Z]/);
    chooseLanguage('ta');
    for (const s of SHELVES) expect(shelfName(s)).toMatch(/[\u0b80-\u0bff]/);
    expect(cameraWords('Camera ready')).toMatch(/[\u0b80-\u0bff]/);
    expect(cameraWords('Phone camera: Redmi')).toMatch(/[\u0b80-\u0bff].*Redmi/);
    chooseLanguage('en');
    expect(cameraWords('Camera ready')).toBe('Camera ready');
  });
});

describe('what is offered', () => {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const open = { studio: null, licence: null, account: null };
  it('nothing closed by the studio, its licence or the account', () => {
    expect(openGames(list, open)).toEqual(list);
    expect(ids(openGames(list, { ...open, studio: [] }))).toEqual(['a', 'b', 'c']); // empty: all
    expect(ids(openGames(list, { ...open, studio: ['b', 'c'], licence: ['a', 'b'] }))).toEqual([
      'b',
    ]);
    expect(ids(openGames(list, { ...open, licence: 'all', account: (id) => id !== 'a' }))).toEqual([
      'b',
      'c',
    ]);
  });
});

let app: App | null = null;
let router: Router;
let calm = false;
async function open(): Promise<void> {
  document.body.innerHTML = '<div id="app"></div>';
  const empty = { render: () => h('p', 'there') };
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: () => import('../../packages/game-kit/src/pages/HomePage.vue') },
      { path: '/:any(.*)*', component: empty },
    ],
  });
  await router.push('/');
  app = createApp(h(RouterView));
  app.provide(APP_INFO, { title: 'MotionPlay', tagline: 'You are the controller.', games });
  app.use(router);
  app.mount('#app');
  await vi.waitFor(() => expect(one('home')).not.toBeNull());
  await settle();
}
const settle = async (): Promise<void> => {
  for (let i = 0; i < 4; i++) {
    await nextTick();
    await Promise.resolve();
  }
};
const one = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const at = () => (document.activeElement as HTMLElement).dataset['testid'];
const key = async (...keys: string[]): Promise<void> => {
  for (const k of keys) {
    (document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }),
    );
    await settle();
  }
};
/** jsdom lays nothing out: the column of kinds stands left of the stage, as on a TV. */
function place(): void {
  const box = (left: number, right: number) => () =>
    ({ left, right, top: 0, bottom: 700, width: right - left, height: 700 }) as DOMRect;
  document.querySelector<HTMLElement>('.kinds')!.getBoundingClientRect = box(0, 200);
  document.querySelector<HTMLElement>('.stage')!.getBoundingClientRect = box(240, 1280);
}

describe('the page', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    calm = false;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('reduced-motion') ? calm : false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => {
    app?.unmount();
    app = null;
    changeExhibition({ on: false, mode: 'exhibition' });
    studioStore.set({ on: false, games: [] });
    profiles.forget();
    changeStyle({ ...defaultStyle });
    chooseLanguage('en');
  });

  it('starts on Play; the arrows go to the cards, over to the kinds, and back to their games', async () => {
    await open();
    place();
    expect(at()).toBe('play-button');
    await key('ArrowDown');
    expect(at()).toBe('game-motion-warriors');
    await key('ArrowRight');
    expect(at()).toBe('game-skybound');
    expect(one('chosen-game')!.textContent).toContain('Skybound');
    await key('ArrowLeft', 'ArrowLeft');
    expect(at()).toBe('kind-quick');
    await key('ArrowDown');
    expect(at()).toBe('kind-challenges'); // today's, from progress/HomeToday.vue
    expect(one('shelf-challenges')).not.toBeNull();
    await key('ArrowDown');
    expect(at()).toBe('kind-sports');
    expect(one('shelf-sports')).not.toBeNull();
    // The game above is always one of the shelf's.
    expect(one('chosen-game')!.textContent).toContain('Wall Volley');
    await key('ArrowRight');
    expect(at()).toBe('game-wall-volley');
    await key('ArrowUp');
    expect(at()).toBe('play-button');
    await key('ArrowUp');
    expect(at()).toBe('settings-link');
    await key('ArrowDown');
    expect(at()).toBe('play-button'); // not into the column beside it
    expect(loaded).not.toHaveBeenCalled();
  });

  it('OK on a kind goes on to its games', async () => {
    await open();
    one('kind-learning')!.click();
    await settle();
    expect(at()).toBe('game-brain-jump');
  });

  it('only one shelf’s pictures are on the page, and they wait until they are seen', async () => {
    await open();
    const cards = [...document.querySelectorAll<HTMLImageElement>('.game img')];
    expect(cards).toHaveLength(5);
    for (const img of cards) expect(img.getAttribute('loading')).toBe('lazy');
    expect(document.querySelectorAll('.covers img')).toHaveLength(1);
    expect(one('menu-clip')).toBeNull(); // no game has a true recording yet
  });

  it('nothing moves for whoever asked for calm, on the device or for the player', async () => {
    await open();
    expect(one('home')!.classList.contains('still')).toBe(false);
    changeStyle({ calmEffects: true });
    await settle();
    expect(one('home')!.classList.contains('still')).toBe(true);
    app!.unmount();
    changeStyle({ calmEffects: false });
    calm = true;
    await open();
    expect(one('home')!.classList.contains('still')).toBe(true);
  });

  it('the last game waits beside Play, and under "Recently Played"', async () => {
    localStorage.setItem(RECENT_KEY, JSON.stringify(['brain-jump', 'cricket']));
    sessionStorage.setItem('motionplay.menuGame.v1', 'cricket');
    await open();
    expect(one('go-on')!.textContent).toContain('Play again');
    expect(one('go-on')!.dataset['game']).toBe('brain-jump');
    one('kind-recent')!.click();
    await settle();
    expect(
      ids(
        [...document.querySelectorAll<HTMLElement>('.game')].map((e) => ({
          id: e.dataset['testid']!,
        })),
      ),
    ).toEqual(['game-brain-jump', 'game-cricket']);
  });

  it('says who plays and how hard; the panel changes it at once and closes back to its button', async () => {
    await open();
    expect(one('player-chip')!.textContent).toContain('Guest');
    expect(one('hardness')!.textContent).toContain('The game decides');
    one('hardness')!.click();
    await vi.waitFor(() => expect(at()).toBe('easier-done'));
    one('level-easy')!.click();
    one('easier-seated')!.click();
    await settle();
    one('easier-done')!.click();
    await settle();
    expect(one('easier-panel')).toBeNull();
    expect(at()).toBe('hardness');
    expect(one('hardness')!.textContent).toMatch(/Easy\s*·\s*Sitting down/);
  });

  it('a hall sees no player, no difficulty and nothing that somebody played', async () => {
    localStorage.setItem(RECENT_KEY, JSON.stringify(['brain-jump', 'cricket']));
    changeExhibition({ on: true });
    await open();
    for (const id of ['player-chip', 'hardness', 'go-on', 'kind-recent', 'kind-challenges'])
      expect(one(id), id).toBeNull();
  });

  it('a studio offers only its own games, and says so when there is none', async () => {
    changeExhibition({ on: true, mode: 'studio' });
    studioStore.set({ games: ['cricket', 'brain-jump'] });
    await open();
    expect(one('game-cricket')).not.toBeNull();
    expect(one('game-skybound')).toBeNull();
    expect(one('kind-adventure')).toBeNull();
    studioStore.set({ games: ['gone'] });
    await settle();
    expect(one('no-game')!.textContent).toContain('No game is open');
    expect(one('play-button')).toBeNull();
  });
});
