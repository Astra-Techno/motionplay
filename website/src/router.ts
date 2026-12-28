import {
  createMemoryHistory,
  createRouter,
  createWebHistory,
  type RouteRecordRaw,
  type Router,
} from 'vue-router';
import { gameIds, placeIds } from './games';
import HomePage from './pages/HomePage.vue';

const pages: readonly (RouteRecordRaw & { path: string; name: string })[] = [
  { path: '/', name: 'home', component: HomePage },
  {
    path: `/games/:id(${gameIds.join('|')})/`,
    name: 'game',
    component: () => import('./pages/GamePage.vue'),
  },
  {
    path: `/for/:id(${placeIds.join('|')})/`,
    name: 'place',
    component: () => import('./pages/PlacePage.vue'),
  },
  { path: '/plan/', name: 'plan', component: () => import('./pages/PlanPage.vue') },
  { path: '/room/', name: 'room', component: () => import('./pages/RoomPage.vue') },
  { path: '/week/', name: 'week', component: () => import('./pages/WeekPage.vue') },
  { path: '/party/', name: 'party', component: () => import('./pages/PartyPage.vue') },
  { path: '/teachers/', name: 'teachers', component: () => import('./pages/TeacherPage.vue') },
  { path: '/privacy/', name: 'privacy', component: () => import('./pages/PrivacyPage.vue') },
];

/** Every address of the site, for the build and the site map. */
export const addresses: readonly string[] = [
  '/',
  ...gameIds.map((id) => `/games/${id}/`),
  ...placeIds.map((id) => `/for/${id}/`),
  '/plan/',
  '/room/',
  '/week/',
  '/party/',
  '/teachers/',
  '/privacy/',
];

export function createSiteRouter(memory: boolean): Router {
  return createRouter({
    history: memory ? createMemoryHistory() : createWebHistory(),
    routes: [
      ...pages,
      ...pages.map((p) => ({ ...p, path: '/ta' + p.path, name: 'ta-' + p.name }) as RouteRecordRaw),
      {
        path: '/:rest(.*)*',
        name: 'missing',
        component: () => import('./pages/MissingPage.vue'),
      },
    ],
    scrollBehavior(to, from, saved) {
      if (saved) return saved;
      // The rest of a party's or a class's link stands after the # too, and is no place on the page.
      if (/^#[a-z]{4,8}$/.test(to.hash) && document.querySelector(to.hash))
        return { el: to.hash, top: 72 };
      // Another language of the same page: stay where you are.
      if (to.path.replace(/^\/ta(?=\/)/, '') === from.path.replace(/^\/ta(?=\/)/, '')) return false;
      return { top: 0 };
    },
  });
}

/** `/ta/games/cricket/` as a plain word for an address that has no pages, and back. */
export const pathToName = (path: string): string =>
  path.replace(/^\/|\/$/g, '').replaceAll('/', '--') || 'start';
export function nameToPath(name: string): string {
  if (!/^[a-z0-9-]+$/.test(name) || name === 'start') return '/';
  return `/${name.replaceAll('--', '/')}/`;
}
