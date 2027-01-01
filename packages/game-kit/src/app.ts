/** Starts a game app: menu, camera choice, phone camera page and one page per game. */
import './zodConfig'; // must stay first
import { createApp, defineComponent, h, nextTick, watch } from 'vue';
import {
  RouterView,
  createRouter,
  createWebHistory,
  type RouteLocationNormalized,
  type RouteRecordRaw,
  type Router,
  useRoute,
} from 'vue-router';
import { diagLog, initRemoteLog } from './diag/remoteLog';
import { isNativeApp } from './input/nativeApp';
import { APP_INFO, type AppInfo } from './game/registry';
import { showStart, watchForIdle } from './exhibition/showReturn';
import { language } from './i18n';
import { buildNumber } from './pages/rebuild';
import { tidyPlayers } from './store/players';
import { setDeskApp } from './venue/controller';
import { guardDesk } from './venue/lock';
import { watchStudio } from './venue/studioMode';
import { studio } from './venue/store';
import DemoSign from './venue/DemoSign.vue';

export { BRAND } from './brand';
export { gamesFromFolders, type AppInfo } from './game/registry';
export type { GameDefinition, GameEntry, GameInfo } from './game/types';

/** Menu and camera choice flow into each other; browsers without view transitions just switch. */
function addMenuTransitions(router: Router): void {
  const pages: readonly unknown[] = [
    'home',
    'setup',
    'settings',
    'exhibition',
    'update',
    'licence',
  ];
  const isMenu = (r: RouteLocationNormalized): boolean => pages.includes(r.name);
  let shown: (() => void) | null = null;
  router.beforeResolve((to, from) => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isMenu(to) || !isMenu(from) || calm || !document.startViewTransition) return;
    return new Promise<void>((go) => {
      const transition = document.startViewTransition(
        () =>
          new Promise<void>((done) => {
            shown = done;
            go();
          }),
      );
      // Skipped (for example a hidden tab): the page has changed all the same.
      transition.ready.catch(() => undefined);
      transition.finished.catch(() => undefined);
    });
  });
  router.afterEach(() => {
    void nextTick(() => {
      shown?.();
      shown = null;
    });
  });
}

/**
 * A new page for every game, also when one game follows another at the same address pattern, and
 * when a game that failed is built again.
 */
const Root = defineComponent(() => {
  const route = useRoute();
  return () => [
    h(RouterView, {
      key:
        route.name === 'game' ? `game-${String(route.params['id'])}-${buildNumber.value}` : 'page',
    }),
    h(DemoSign),
  ];
});

/** Names and photos of another evening go soon after the start, and while the app stays open. */
const TIDY_FIRST_MS = 4_000;
const TIDY_EVERY_MS = 30 * 60_000;

export interface GameAppOptions extends AppInfo {
  /** Additional pages of the app. */
  readonly routes?: readonly RouteRecordRaw[];
}

export function startGameApp(options: GameAppOptions, selector = '#app'): void {
  if (isNativeApp()) document.documentElement.classList.add('in-app');
  const router = createRouter({
    history: createWebHistory(),
    routes: [
      { path: '/', name: 'home', component: () => import('./pages/HomePage.vue') },
      {
        path: '/settings',
        name: 'settings',
        component: () => import('./pages/SettingsPage.vue'),
      },
      {
        path: '/exhibition',
        name: 'exhibition',
        component: () => import('./pages/ExhibitionPage.vue'),
      },
      {
        // The studio's desk: sessions, queue and money, behind a PIN.
        path: '/desk',
        name: 'desk',
        component: () => import('./desk/DeskPage.vue'),
      },
      {
        path: '/update',
        name: 'update',
        component: () => import('./pages/UpdatePage.vue'),
      },
      {
        path: '/licence',
        name: 'licence',
        component: () => import('./pages/LicencePage.vue'),
      },
      {
        path: '/play/setup',
        name: 'setup',
        component: () => import('./pages/CameraSetupPage.vue'),
      },
      {
        path: '/play/:id',
        name: 'game',
        component: () => import('./pages/GamePage.vue'),
        beforeEnter: (to) =>
          options.games.some((g) => g.id === to.params['id']) || {
            name: 'not-found',
            params: { pathMatch: to.path.slice(1).split('/') },
          },
      },
      {
        // The phone opens this from the QR code (see CAMERA_ROUTE in packages/shared).
        path: '/camera',
        name: 'camera',
        component: () => import('./pages/CameraPage.vue'),
      },
      ...(options.routes ?? []),
      {
        path: '/:pathMatch(.*)*',
        name: 'not-found',
        component: () => import('./pages/NotFoundPage.vue'),
      },
    ],
  });
  addMenuTransitions(router);
  setDeskApp({
    games: () => options.games.map((g) => ({ id: g.id, name: g.title })),
    ...(options.version === undefined ? {} : { app: options.version }),
  });
  guardDesk(router);
  // Diagnostics (only with DIAG_LOG): where each navigation starts, ends or fails.
  router.beforeEach((to) => diagLog('nav_start', { to: to.path }));
  router.afterEach((to, _from, failure) =>
    diagLog('nav_end', { to: to.path, failure: failure ? String(failure.message) : null }),
  );
  router.onError((err: unknown) =>
    diagLog('nav_error', { message: err instanceof Error ? err.message : String(err) }),
  );
  void initRemoteLog(location.pathname.startsWith('/camera') ? 'phone' : 'desktop');
  watchStudio(router, () => showStart(options));
  watchForIdle(router, options);
  const tidy = (): void => void tidyPlayers(options.games, Date.now());
  setTimeout(tidy, TIDY_FIRST_MS);
  setInterval(tidy, TIDY_EVERY_MS);
  // The desk knows the licence, and answers the operator's phone, whatever page is open.
  watch(
    () => studio.on,
    (on) => void (on && import('./venue/deskLinks').then((m) => m.deskLinks())),
    { immediate: true },
  );
  watch(language, (now) => (document.documentElement.lang = now), { immediate: true });
  createApp(Root).provide(APP_INFO, options).use(router).mount(selector);
}
