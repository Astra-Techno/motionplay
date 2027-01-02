import {
  createMemoryHistory,
  createRouter,
  createWebHistory,
  type RouteLocationNormalized,
  type RouteRecordRaw,
  type Router,
} from 'vue-router';
import { solutionTexts } from './content/solution';
import { experienceIds, experiencePath, playedIds } from './experiences';
import { inLang, langs } from './i18n';
import { guideIds, guidePath } from './guides';
import {
  accountPath,
  appPath,
  deletePath,
  demoIds,
  demoPath,
  faqPath,
  guidesPath,
  paintPath,
  partnerIds,
  partnerPath,
  solutionIds,
  solutionPath,
  tvTestPath,
  type SolutionId,
} from './nav';
import HomePage from './pages/HomePage.vue';

const one = (ids: readonly string[]) => `:id(${ids.join('|')})`;
interface Page {
  readonly path: string;
  readonly name: string;
  readonly component: RouteRecordRaw['component'];
  readonly load?: (to: RouteLocationNormalized) => Promise<void>;
}
const pages: readonly Page[] = [
  { path: '/', name: 'home', component: HomePage },
  { path: '/solutions/', name: 'solutions', component: () => import('./pages/SolutionsPage.vue') },
  {
    path: `/solutions/${one(solutionIds)}/`,
    name: 'solution',
    component: () => import('./pages/SolutionPage.vue'),
    // Its words come before the page is shown, so it never stands there half empty.
    load: async (to) => {
      to.meta.text = await solutionTexts[to.params.id as SolutionId]();
    },
  },
  {
    path: '/experiences/',
    name: 'experiences',
    component: () => import('./pages/ExperiencesPage.vue'),
  },
  {
    path: `/experiences/${one(playedIds)}/`,
    name: 'experience',
    component: () => import('./pages/ExperiencePage.vue'),
  },
  { path: paintPath, name: 'paint', component: () => import('./pages/PaintPage.vue') },
  {
    path: '/technology/',
    name: 'technology',
    component: () => import('./pages/TechnologyPage.vue'),
  },
  { path: '/hardware/', name: 'hardware', component: () => import('./pages/HardwarePage.vue') },
  { path: '/business/', name: 'business', component: () => import('./pages/BusinessPage.vue') },
  {
    path: '/business/calculator/',
    name: 'calculator',
    component: () => import('./pages/CalculatorPage.vue'),
  },
  {
    path: `/business/${one(partnerIds)}/`,
    name: 'partner',
    component: () => import('./pages/PartnerPage.vue'),
  },
  { path: '/about/', name: 'about', component: () => import('./pages/AboutPage.vue') },
  { path: '/contact/', name: 'contact', component: () => import('./pages/ContactPage.vue') },
  { path: '/download/', name: 'download', component: () => import('./pages/DownloadPage.vue') },
  { path: guidesPath, name: 'guides', component: () => import('./pages/GuidesPage.vue') },
  {
    path: `${guidesPath}${one(guideIds)}/`,
    name: 'guide',
    component: () => import('./pages/GuidePage.vue'),
  },
  { path: faqPath, name: 'faq', component: () => import('./pages/FaqPage.vue') },
  // Android never sees this page: the server gives it the app file at /app (see .htaccess).
  { path: appPath, name: 'app', component: () => import('./pages/AppPage.vue') },
  { path: tvTestPath, name: 'tv-test', component: () => import('./pages/TvTestPage.vue') },
  {
    path: `/${one(['privacy', 'camera-privacy', 'terms', 'safety'])}/`,
    name: 'legal',
    component: () => import('./pages/LegalPage.vue'),
  },
  { path: accountPath, name: 'account', component: () => import('./pages/AccountPage.vue') },
  {
    path: deletePath,
    name: 'account-delete',
    component: () => import('./pages/DeleteAccountPage.vue'),
  },
  {
    path: '/demos/dance/',
    name: 'demo-dance',
    component: () => import('./demos/pages/DancePage.vue'),
  },
  {
    path: '/demos/gestures/',
    name: 'demo-gestures',
    component: () => import('./demos/pages/GesturesPage.vue'),
  },
  {
    path: '/demos/challenge/',
    name: 'demo-challenge',
    component: () => import('./demos/pages/WeekPage.vue'),
  },
  {
    path: '/demos/room/',
    name: 'demo-room',
    component: () => import('./demos/pages/RoomPage.vue'),
  },
  {
    path: '/demos/planner/',
    name: 'demo-planner',
    component: () => import('./demos/pages/PlanPage.vue'),
  },
  {
    path: '/demos/class/',
    name: 'demo-class',
    component: () => import('./demos/pages/TeacherPage.vue'),
  },
  {
    path: '/demos/party-page/',
    name: 'demo-party',
    component: () => import('./demos/pages/PartyPage.vue'),
  },
];

/** Every address of the site in English, for the build and the site map. */
export const addresses: readonly string[] = [
  '/',
  '/solutions/',
  ...solutionIds.map(solutionPath),
  '/experiences/',
  ...experienceIds.map(experiencePath),
  '/technology/',
  '/hardware/',
  '/business/',
  '/business/calculator/',
  ...partnerIds.map(partnerPath),
  '/about/',
  '/contact/',
  '/download/',
  guidesPath,
  ...guideIds.map(guidePath),
  faqPath,
  appPath,
  tvTestPath,
  '/privacy/',
  '/camera-privacy/',
  '/terms/',
  '/safety/',
  accountPath,
  deletePath,
  ...demoIds.map(demoPath),
];

export const plain = (path: string): string => inLang(path, 'en');

export function createSiteRouter(memory: boolean): Router {
  const router = createRouter({
    history: memory ? createMemoryHistory() : createWebHistory(),
    routes: [
      ...langs.flatMap((lang) =>
        pages.map(
          ({ load, ...p }) =>
            ({
              ...p,
              meta: { load },
              path: inLang(p.path, lang),
              name: lang === 'en' ? p.name : `${lang}-${p.name}`,
            }) as RouteRecordRaw,
        ),
      ),
      { path: '/:rest(.*)*', name: 'missing', component: () => import('./pages/MissingPage.vue') },
    ],
    scrollBehavior(to, from, saved) {
      if (saved) return saved;
      // The rest of a results page's or a class's link stands after the # too, and is no place.
      if (/^#[a-z-]{4,16}$/.test(to.hash) && document.querySelector(to.hash))
        return { el: to.hash, top: 88 };
      // Another language of the same page: stay where you are.
      if (plain(to.path) === plain(from.path)) return false;
      return { top: 0 };
    },
  });
  // Also from one industry to the next, where the router keeps the page and `beforeEnter` is silent.
  router.beforeResolve((to) => (to.meta.load as Page['load'])?.(to));
  // A part that does not load (the site was renewed meanwhile, or the network was gone): the page is
  // fetched whole, as finished HTML. Never the one that is open already, so it cannot go in circles.
  router.onError((_, to) => {
    if (!memory && to.fullPath !== location.pathname + location.search + location.hash)
      location.assign(to.fullPath);
  });
  return router;
}

/** `/ta/solutions/malls/` as a plain word for an address that has no pages, and back. */
export const pathToName = (path: string): string =>
  path.replace(/^\/|\/$/g, '').replaceAll('/', '--') || 'start';
export function nameToPath(name: string): string {
  if (!/^[a-z0-9-]+$/.test(name) || name === 'start') return '/';
  return `/${name.replaceAll('--', '/')}/`;
}
