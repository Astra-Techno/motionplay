// @vitest-environment jsdom
import { beforeAll, expect, it } from 'vitest';
import { createApp, h, type Component } from 'vue';
import { RouterView, createMemoryHistory, createRouter } from 'vue-router';
import { KEYS } from '../../packages/game-kit/src/account/keys';
import { builtInSettings } from '../../packages/game-kit/src/account/settings';

/** What a page of the account listens to goes with it: opened a hundred times, nothing is left over. */
const open = new Set<string>();
let made = 0;
for (const at of [window, document]) {
  const names = new Map<unknown, number>();
  const key = (type: string, what: unknown, how: unknown): string => {
    if (!names.has(what)) names.set(what, ++made);
    return `${at === window ? 'window' : 'document'} ${type} ${names.get(what)} ${how === true || (how as AddEventListenerOptions | undefined)?.capture === true}`;
  };
  type Do = (type: string, what: EventListenerOrEventListenerObject, how?: unknown) => void;
  const add = at.addEventListener.bind(at) as Do;
  const remove = at.removeEventListener.bind(at) as Do;
  at.addEventListener = ((...a: Parameters<Do>) => {
    open.add(key(a[0], a[1], a[2]));
    add(...a);
  }) as Do;
  at.removeEventListener = ((...a: Parameters<Do>) => {
    open.delete(key(a[0], a[1], a[2]));
    remove(...a);
  }) as Do;
}

const customer = {
  id: '55555555-5555-4555-8555-555555555555',
  email: 'family@example.org',
  name: 'Family',
  lang: 'en',
  country: '',
  marketing: null,
  analytics: null,
  providers: ['email'],
  plan: { code: 'free', name: 'Free' },
  badges: [],
};
const says: Record<string, object> = {
  '/config': { settings: builtInSettings, signIn: { email: true }, serverTime: '' },
  '/account': { customer },
  '/entitlements': { games: {}, document: null },
};
const calm = () => new Promise((go) => setTimeout(go, 25));

beforeAll(() => {
  window.matchMedia ??= (() => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
  (globalThis as { __mpAccounts?: object }).__mpAccounts = {
    api: 'https://accounts.example.test/api/v1',
  };
  localStorage.setItem(KEYS.hints, JSON.stringify({ signedIn: true, lang: 'en' }));
  globalThis.fetch = ((url: string) => {
    const path = new URL(url).pathname.replace('/api/v1', '');
    return Promise.resolve(Response.json({ ok: true, ...(says[path] ?? { items: [] }) }));
  }) as typeof fetch;
});

it('pages of the account take their listeners along when they go', async () => {
  const pages = import.meta.glob<{ default: Component }>(
    '../../packages/game-kit/src/pages/account/*Page.vue',
  );
  const { openAccount } = await import('../../packages/game-kit/src/account/main');
  const { APP_INFO } = await import('../../packages/game-kit/src/game/registry');
  const CodeEntry = (await import('../../packages/game-kit/src/account/CodeEntry.vue')).default;
  await openAccount(); // what this one listens to lives as long as the app
  const show = async (page: Component, props: object = {}): Promise<number> => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:rest(.*)*', component: { render: () => h(page, props) } }],
    });
    await router.push('/account');
    const host = document.body.appendChild(document.createElement('div'));
    const app = createApp({ render: () => h(RouterView) });
    app.use(router);
    app.provide(APP_INFO, { title: 'App', tagline: '', games: [] });
    app.mount(host);
    await calm();
    const during = open.size;
    app.unmount();
    host.remove();
    await calm();
    return during;
  };
  const code = { code: '', pad: false, waiting: false, wrong: false, lang: 'en', label: 'Code' };
  const list: [string, Component, object][] = [['CodeEntry', CodeEntry, code]];
  for (const [name, load] of Object.entries(pages))
    list.push([name.split('/').at(-1)!, (await load()).default, {}]);
  expect(list.length).toBeGreaterThan(6);
  for (const [, page, props] of list) await show(page, props); // what is made once for all of them
  const before = [...open].sort();
  for (const [name, page, props] of list) {
    const during = await show(page, props);
    if (name === 'CodeEntry') expect(during).toBeGreaterThan(before.length);
    expect([...open].sort(), name).toEqual(before);
  }
});
