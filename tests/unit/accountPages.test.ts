// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, h, nextTick, type Component } from 'vue';
import { RouterView, createMemoryHistory, createRouter } from 'vue-router';
import type { GameEntry } from '../../packages/game-kit/src/game/types';
import { KEYS, type Fields } from '../../packages/game-kit/src/account/keys';
import { builtInSettings } from '../../packages/game-kit/src/account/settings';

/** The account's pages and its corner of the menu, with a pretended server behind `fetch`. */
const API = 'https://accounts.example.test/api/v1';
const ANU = '11111111-1111-4111-8111-111111111111';
const asked: { what: string; body: Fields }[] = [];
let signedIn = false;
let analytics: boolean | null = null;
let offline = false;
let resting: string[] = [];
/** Where the app is now. */
let where = (): string => '';
const customer = (): Fields => ({
  id: '55555555-5555-4555-8555-555555555555',
  email: 'family@example.org',
  name: 'Family',
  lang: 'en',
  country: '',
  marketing: null,
  analytics,
  providers: ['email'],
  plan: { code: 'free', name: 'Free' },
  badges: [],
});
function answer(what: string, body: Fields): Fields | number {
  switch (what) {
    case 'GET /config':
      return { settings: builtInSettings, signIn: { email: true }, serverTime: '' };
    case 'GET /games':
    case 'GET /announcements':
      return { items: [] };
    case 'GET /entitlements':
      return {
        games: Object.fromEntries(
          resting.map((id) => [id, { allowed: false, code: 'disabled', detail: 'switched_off' }]),
        ),
        document: null,
      };
    case 'POST /analytics/batch':
      return { kept: 1 };
    case 'POST /auth/refresh':
      return 401;
  }
  if (!signedIn) return 401;
  switch (what.split('?')[0]) {
    case 'PATCH /account':
      analytics = body['analytics'] as boolean;
      return { customer: customer() };
    case 'GET /account':
      return { customer: customer() };
    case 'POST /auth/logout':
      signedIn = false;
      return {};
    case 'GET /profiles':
      return { items: [{ id: ANU, name: 'Anu', avatar: 'fox', access: {} }], most: 0 };
    case 'POST /progress/sync':
      return { items: body['items'] };
    default:
      return { items: [] };
  }
}

const game = (id: string, title: string) => ({ id, title }) as GameEntry;
let close = (): void => undefined;
/** What this page's account part listens to: the next test is another page. */
let heard: [string, EventListenerOrEventListenerObject][] = [];
let kit: {
  main: typeof import('../../packages/game-kit/src/account/main');
  door: typeof import('../../packages/game-kit/src/account/door');
  hooks: typeof import('../../packages/game-kit/src/account/hooks');
  info: typeof import('../../packages/game-kit/src/game/registry');
  show: typeof import('../../packages/game-kit/src/exhibition/store');
};
const at = (id: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const calm = async (): Promise<void> => {
  for (let i = 0; i < 12; i++) await new Promise((go) => setTimeout(go, 2));
  await nextTick();
};

async function open(page: Component, props: Fields = {}, path = '/'): Promise<void> {
  close();
  const host = document.body.appendChild(document.createElement('div'));
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/:game?', component: { render: () => h(page, props) } },
      { path: '/:rest(.*)*', component: { render: () => h('p') } },
    ],
  });
  await router.push(path);
  where = () => router.currentRoute.value.path;
  const app = createApp({ render: () => h(RouterView) });
  app.use(router);
  app.provide(kit.info.APP_INFO, {
    title: 'App',
    tagline: '',
    games: [game('skybound', 'Skybound'), game('cricket', 'Six Ball Challenge')],
  });
  app.mount(host);
  close = () => {
    app.unmount();
    host.remove();
    close = () => undefined;
  };
  await calm();
}
/** A round of a game, as the game page tells it. */
function round(end: 'finished' | 'ready'): void {
  const { gameNotes, gameOpened } = kit.hooks;
  gameOpened('cricket');
  const phase = (now: 'playing' | 'finished' | 'ready') =>
    gameNotes.phase('cricket', now, 'ready', 5, false, 'camera', null, null);
  phase('playing');
  phase(end);
  gameNotes.left('cricket', 5);
}
const menu = async () =>
  open((await import('../../packages/game-kit/src/account/HomeAccount.vue')).default, {
    game: 'cricket',
    title: 'Six Ball Challenge',
  });

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
});
beforeEach(async () => {
  vi.resetModules();
  localStorage.clear();
  asked.length = 0;
  signedIn = offline = false;
  resting = [];
  analytics = null;
  const listen = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation(
    (
      type: string,
      to: EventListenerOrEventListenerObject,
      how?: AddEventListenerOptions | boolean,
    ) => {
      heard.push([type, to]);
      listen(type, to, how);
    },
  );
  Object.assign(globalThis, { __mpAccounts: { api: API } });
  vi.stubGlobal('fetch', (url: string, init: RequestInit = {}) => {
    if (offline) return Promise.reject(new TypeError('no internet'));
    const head = new Headers(init.headers);
    const method = head.get('X-HTTP-Method-Override') ?? init.method ?? 'GET';
    const what = `${method} ${url.slice(API.length)}`;
    const body = JSON.parse((init.body as string | undefined) ?? '{}') as Fields;
    asked.push({ what, body });
    const said = answer(what, body);
    const [status, rest] =
      typeof said === 'number' ? [said, { ok: false, error: 'sign_in' }] : [200, said];
    return Promise.resolve(
      new Response(JSON.stringify({ ok: status === 200, ...rest }), { status }),
    );
  });
  kit = {
    main: await import('../../packages/game-kit/src/account/main'),
    door: await import('../../packages/game-kit/src/account/door'),
    hooks: await import('../../packages/game-kit/src/account/hooks'),
    info: await import('../../packages/game-kit/src/game/registry'),
    show: await import('../../packages/game-kit/src/exhibition/store'),
  };
});
afterEach(() => {
  close();
  void kit.show.changeExhibition({ on: false });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const [type, to] of heard) window.removeEventListener(type, to);
  heard = [];
});

describe('the question about usage figures on the menu', () => {
  it('comes after the first round played to its end, once, with two answers that look alike', async () => {
    await menu();
    expect(at('account-chip')).not.toBeNull();
    expect(at('usage-question')).toBeNull();
    round('ready'); // left before its end
    await calm();
    expect(at('usage-question')).toBeNull();
    round('finished');
    await calm();
    expect(at('usage-question')!.textContent).toContain('No pictures, no names.');
    const [yes, no] = [at('usage-yes')!, at('usage-no')!];
    expect([yes.tagName, yes.className]).toEqual([no.tagName, no.className]);
    for (const b of [yes, no]) expect(b.dataset['primary']).toBeUndefined();
    no.click();
    await calm();
    expect(at('usage-question')).toBeNull();
    round('finished');
    await menu();
    expect(at('usage-question')).toBeNull();
    await kit.main.useHere().account.send();
    expect(asked.map((a) => a.what)).not.toContain('POST /analytics/batch');
  });

  it('is asked in Tamil where the family reads Tamil', async () => {
    localStorage.setItem(KEYS.hints, JSON.stringify({ lang: 'ta', played: true }));
    await menu();
    expect(at('usage-question')!.getAttribute('lang')).toBe('ta');
    expect(at('usage-yes')!.textContent.trim()).toBe('ஆம்');
  });

  it('reads the language chosen on this device, also where the account has another one', async () => {
    const { chooseLanguage } = await import('../../packages/game-kit/src/i18n');
    localStorage.setItem(KEYS.hints, JSON.stringify({ lang: 'en', played: true }));
    chooseLanguage('ta');
    await menu();
    expect(at('usage-question')!.getAttribute('lang')).toBe('ta');
  });

  it('goes to the account of somebody who is signed in', async () => {
    signedIn = true;
    localStorage.setItem(KEYS.hints, JSON.stringify({ signedIn: true, lang: 'en', played: true }));
    await menu();
    at('usage-yes')!.click();
    await calm();
    expect(asked.find((a) => a.what === 'PATCH /account')!.body).toEqual({ analytics: true });
    expect(at('usage-question')).toBeNull();
  });

  it('is not there in a hall, and not where the team has switched figures off', async () => {
    localStorage.setItem(KEYS.hints, JSON.stringify({ lang: 'en', played: true }));
    await menu();
    expect(at('usage-question')).not.toBeNull();
    void kit.show.changeExhibition({ on: true });
    await calm();
    expect(at('usage-question')).toBeNull();
    void kit.show.changeExhibition({ on: false });
    const { account } = kit.main.useHere();
    account.state.settings = { ...account.state.settings, analytics_enabled: false };
    await calm();
    expect(at('usage-question')).toBeNull();
  });
});

describe('what nobody caught', () => {
  it('is told as one word, after a yes only', async () => {
    await menu();
    const broke = (error: Error | null) =>
      window.dispatchEvent(new ErrorEvent('error', { error, message: 'Anu at home' }));
    broke(new RangeError('Anu at home'));
    const { account } = kit.main.useHere();
    account.setGuestUsage(true);
    broke(new TypeError('Anu at home'));
    broke(null); // a script of somebody else
    kit.hooks.gameNotes.error('stage', 'not_started');
    await account.send();
    const sent = asked.find((a) => a.what === 'POST /analytics/batch')!.body;
    expect((sent['items'] as Fields[]).map((i) => i['data'])).toEqual([
      { where: 'page', code: 'type' },
      { where: 'stage', code: 'not_started' },
    ]);
    expect(JSON.stringify(sent)).not.toContain('Anu');
  });
});

describe('the pages', () => {
  const warned: string[] = [];
  beforeEach(() => {
    warned.length = 0;
    vi.spyOn(console, 'warn').mockImplementation((...a) => void warned.push(a.join(' ')));
  });

  it('signing in says for whom an account is', async () => {
    await kit.main.openAccount();
    await open((await import('../../packages/game-kit/src/pages/account/SignInPage.vue')).default);
    expect(at('for-adults')!.textContent).toContain('for adults');
    expect(warned).toEqual([]);
  });

  it('privacy says where pictures are and leads there, also for a guest', async () => {
    await kit.main.openAccount();
    await open((await import('../../packages/game-kit/src/pages/account/PrivacyPage.vue')).default);
    expect(at('pictures-here')!.textContent).toContain('never come to us');
    expect(at('pictures-skybound')!.getAttribute('href')).toBe('/play/setup?game=skybound');
    expect(at('pictures-cricket')).toBeNull(); // keeps none
    expect(at('sign-out')).toBeNull();
    expect(warned).toEqual([]);
  });

  it('a game that rests says where the pictures it has kept are, if it keeps any', async () => {
    resting = ['skybound', 'cricket'];
    await kit.main.openAccount();
    await calm();
    const page = (await import('../../packages/game-kit/src/pages/account/ClosedPage.vue')).default;
    await open(page, {}, '/skybound');
    expect(at('closed-pictures')!.textContent).toContain('stays on this device');
    await open(page, {}, '/cricket');
    expect(at('closed-reason')).not.toBeNull();
    expect(at('closed-pictures')).toBeNull();
    expect(warned).toEqual([]);
  });

  it('a "no" without internet is a no: shown, kept, and nothing waits any more', async () => {
    signedIn = true;
    analytics = true;
    localStorage.setItem(KEYS.hints, JSON.stringify({ signedIn: true, lang: 'en' }));
    await kit.main.openAccount();
    await open((await import('../../packages/game-kit/src/pages/account/PrivacyPage.vue')).default);
    kit.main.useHere().account.noteOpened();
    expect(localStorage.getItem(KEYS.usage)).not.toBeNull();
    offline = true;
    const [yes, no] = at('usage')!.querySelectorAll('button');
    expect(yes!.getAttribute('aria-pressed')).toBe('true');
    no!.click();
    await calm();
    expect(no!.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem(KEYS.usage)).toBeNull();
  });

  it('the account leads to the website; a TV shows the address to read', async () => {
    signedIn = true;
    localStorage.setItem(KEYS.hints, JSON.stringify({ signedIn: true, lang: 'en' }));
    const here = (await kit.main.openAccount())!;
    const page = (await import('../../packages/game-kit/src/pages/account/AccountPage.vue'))
      .default;
    await open(page);
    expect(at('website-link')!.getAttribute('href')).toBe('https://accounts.example.test/account/');
    expect(at('website-address')).toBeNull();
    Object.assign(here, { tv: true });
    await open(page);
    expect(at('website-address')!.textContent).toBe('accounts.example.test/account');
    expect(at('website-link')).toBeNull();
    expect(warned).toEqual([]);
  });

  it('players stand with what they have achieved', async () => {
    signedIn = true;
    localStorage.setItem(
      KEYS.hints,
      JSON.stringify({ signedIn: true, lang: 'en', player: ANU, played: true }),
    );
    localStorage.setItem(
      KEYS.players,
      JSON.stringify([{ id: ANU, name: 'Anu', avatar: 'fox', access: {} }]),
    );
    await kit.main.openAccount();
    localStorage.setItem('motionplay.ring-rivals', '{"best":{},"beaten":["tinker"]}');
    round('finished');
    await open((await import('../../packages/game-kit/src/pages/account/PlayersPage.vue')).default);
    expect(at('achievements')!.textContent).toBe('★ 1');
    expect(at('achievements')!.getAttribute('aria-label')).toBe('Achievements: 1');
    expect(at('achieved')!.textContent).toBe('Anu has achieved: First robot beaten');
    expect(warned).toEqual([]);
  });
});

describe('the ways between the pages', () => {
  const page = {
    devices: () => import('../../packages/game-kit/src/pages/account/DevicesPage.vue'),
    privacy: () => import('../../packages/game-kit/src/pages/account/PrivacyPage.vue'),
  };
  const asSignedIn = (): void =>
    localStorage.setItem(KEYS.hints, JSON.stringify({ signedIn: true, lang: 'en' }));

  it('signed out from elsewhere while the page was still loading: to the sign-in page', async () => {
    asSignedIn();
    const { account } = (await kit.main.openAccount())!;
    expect(account.state.signedIn).toBe(true); // as the route was asked
    // The server is quicker than the page.
    await vi.waitFor(() => expect(account.state.signedIn).toBe(false));
    await open((await page.devices()).default);
    expect(where()).toBe('/account/sign-in');
  });

  it('signing out on the privacy page leads to the sign-in page, and a guest stays', async () => {
    signedIn = true;
    asSignedIn();
    await kit.main.openAccount();
    await open((await page.privacy()).default);
    offline = true;
    at('sign-out')!.click();
    await calm();
    expect(at('privacy-trouble')!.textContent).toContain('can’t be reached');
    expect(where()).toBe('/');
    offline = false;
    at('sign-out')!.click();
    await calm();
    expect(asked.some((a) => a.what === 'POST /auth/logout')).toBe(true);
    expect(where()).toBe('/account/sign-in');

    await open((await page.privacy()).default);
    expect(where()).toBe('/');
  });

  it('a game that rests says so before anybody is asked for a camera', async () => {
    resting = ['cricket'];
    await kit.main.openAccount();
    await calm();
    expect(await kit.door.beforeCamera('cricket')).toBe('/account/closed/cricket');
    expect(await kit.door.beforeCamera('skybound')).toBe(true);
    expect(await kit.door.beforeGame('cricket', '/play/cricket')).toBe('/account/closed/cricket');
    await kit.show.changeExhibition({ on: true });
    expect(kit.door.beforeCamera('cricket')).toBe(true);
  });
});
