/** Starts a game app: menu, camera choice, phone camera page and one page per game. */
import './zodConfig'; // must stay first
import {
  createApp,
  defineAsyncComponent,
  defineComponent,
  h,
  nextTick,
  watch,
  type Component,
} from 'vue';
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
import { accountsShown, beforeCamera, beforeGame, lookForAccounts } from './account/door';
import { exhibition } from './exhibition/store';
import { APP_INFO, type AppInfo } from './game/registry';
import { showStart, watchForIdle } from './exhibition/showReturn';
import { language } from './i18n';
import { buildNumber } from './pages/rebuild';
import { watchRounds } from './progress/live';
import { playsNow } from './progress/who';
import { currentPlayer, findPlayers, profiles } from './profiles/store';
import { tidyPlayers } from './store/players';
import { setDeskApp } from './venue/controller';
import { guardDesk } from './venue/lock';
import { watchStudio } from './venue/studioMode';
import { labOpen } from './lab/door';
import { studio } from './venue/store';
import DemoSign from './venue/DemoSign.vue';
import HandsLayer from './hands/HandsLayer.vue';
import { voiceOn } from './assistant/settings';
import { commandsEverywhere } from './commands/everywhere';
import { remote } from './store/remote';

export { BRAND } from './brand';
export { gamesFromFolders, type AppInfo } from './game/registry';
export type { GameDefinition, GameEntry, GameInfo } from './game/types';

/** Menu and camera choice flow into each other; browsers without view transitions just switch. */
function addMenuTransitions(router: Router): void {
  const pages: readonly unknown[] = [
    'home',
    'setup',
    'players',
    'settings',
    'exhibition',
    'update',
    'licence',
    'progress',
    'feedback',
  ];
  const isMenu = (r: RouteLocationNormalized): boolean =>
    pages.includes(r.name) || String(r.name ?? '').startsWith('account');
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

const notFound = (to: RouteLocationNormalized) => ({
  name: 'not-found',
  params: { pathMatch: to.path.slice(1).split('/') },
});

/** The account's pages (docs/account-growth-platform/APP_INTEGRATION.md). Without accounts they are not there. */
function accountPage(
  path: string,
  name: string,
  component: () => Promise<unknown>,
  signedIn = false,
): RouteRecordRaw {
  return {
    path,
    name: `account-${name}`,
    component: component as () => Promise<Component>,
    async beforeEnter(to) {
      const there = await lookForAccounts();
      if (!there) return exhibition.on ? '/' : notFound(to);
      const here = await (await import('./account/main')).openAccount();
      if (!here || !accountsShown.value) return '/';
      return !signedIn || here.account.state.signedIn || '/account/sign-in';
    },
  };
}

/**
 * A new page for every game, also when one game follows another at the same address pattern, and
 * when a game that failed is built again.
 */
/** Loaded only where voice control is on. */
const MotiLayer = defineAsyncComponent(() => import('./assistant/MotiLayer.vue'));
/** Never where somebody signs in, pays or works: what is said there is nobody's business. */
const VOICE_PAGES = ['home', 'setup', 'settings', 'game', 'players', 'progress', 'feedback'];

const Root = defineComponent(() => {
  const route = useRoute();
  return () => [
    h(RouterView, {
      key:
        route.name === 'game' ? `game-${String(route.params['id'])}-${buildNumber.value}` : 'page',
    }),
    h(DemoSign),
    h(HandsLayer),
    voiceOn.value && VOICE_PAGES.includes(String(route.name)) ? h(MotiLayer) : null,
  ];
});

/** Names and photos of another evening go soon after the start, and while the app stays open. */
const TIDY_FIRST_MS = 4_000;
const TIDY_EVERY_MS = 30 * 60_000;

export interface GameAppOptions extends AppInfo {
  /** Additional pages of the app. */
  readonly routes?: readonly RouteRecordRaw[];
}

/** Returns the router, for a test. */
export function startGameApp(options: GameAppOptions, selector = '#app'): Router {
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
        // Who is playing? An account's players have a page of their own; a hall has visitors.
        path: '/players',
        name: 'players',
        component: () => import('./profiles/PlayersPage.vue'),
        async beforeEnter() {
          if (exhibition.on) return '/';
          await findPlayers();
          return profiles.byAccount ? '/account/players' : true;
        },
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
        // A test for whoever works on the camera, not a game. Never in a studio or a hall.
        path: '/lab/two',
        name: 'lab-two',
        component: () => import('./lab/TwoPlayersPage.vue'),
        beforeEnter: () => labOpen() || '/',
      },
      {
        // What a player has reached (progress/): a visitor of a hall has nothing there.
        path: '/progress',
        name: 'progress',
        component: () => import('./pages/ProgressPage.vue'),
        beforeEnter: () => (exhibition.on ? '/' : true),
      },
      {
        // Help, and a word to us. Only where a server takes it.
        path: '/feedback',
        name: 'feedback',
        component: () => import('./pages/FeedbackPage.vue'),
        async beforeEnter(to) {
          if (exhibition.on) return '/';
          if (!(await lookForAccounts())) return notFound(to);
          await (await import('./account/main')).openAccount();
          return remote.feedback || '/';
        },
      },
      {
        path: '/play/setup',
        name: 'setup',
        component: () => import('./pages/CameraSetupPage.vue'),
        // With `change` it is the camera that somebody is after, not the game.
        beforeEnter: ({ query }) => {
          const game = query['game'];
          return query['change'] || typeof game !== 'string' ? true : beforeCamera(game);
        },
      },
      {
        path: '/play/:id',
        name: 'game',
        component: () => import('./pages/GamePage.vue'),
        beforeEnter: (to) =>
          options.games.some((g) => g.id === to.params['id'])
            ? beforeGame(String(to.params['id']), to.fullPath)
            : notFound(to),
      },
      accountPage('/account', 'home', () => import('./pages/account/AccountPage.vue'), true),
      accountPage('/account/sign-in', 'sign-in', () => import('./pages/account/SignInPage.vue')),
      accountPage(
        '/account/players',
        'players',
        () => import('./pages/account/PlayersPage.vue'),
        true,
      ),
      accountPage(
        '/account/devices',
        'devices',
        () => import('./pages/account/DevicesPage.vue'),
        true,
      ),
      accountPage('/account/privacy', 'privacy', () => import('./pages/account/PrivacyPage.vue')),
      accountPage(
        '/account/delete',
        'delete',
        () => import('./pages/account/DeletePage.vue'),
        true,
      ),
      accountPage(
        '/account/closed/:game',
        'closed',
        () => import('./pages/account/ClosedPage.vue'),
      ),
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
  commandsEverywhere(router, options.games);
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
  // Goals are counted for whoever plays now.
  watch(() => currentPlayer.id, playsNow, { immediate: true, flush: 'sync' });
  watchRounds(options.games);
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
  return router;
}
