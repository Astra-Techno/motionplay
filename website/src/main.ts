import { nextTick } from 'vue';
import { begin } from './analytics/base';
import { createSite } from './app';
import { langOf } from './i18n';
import { nameToPath, pathToName } from './router';
import { freshen } from './settings';
import { secret } from './site';
import './style.css';

const { app, router } = createSite(__PRIVATE__);
/** The finished page knows nothing of what a link carries: that comes in right after it. */
let shown = false;

router.afterEach((to) => {
  document.documentElement.lang = langOf(to.path);
  // The page that was asked for has its head already; the others' come when needed, once the page is drawn.
  if (__PRIVATE__) void import('./head').then(({ titleOf }) => (document.title = titleOf(to.path)));
  else if (shown)
    void import('./head').then(async ({ applyHead }) => {
      await nextTick();
      if (router.currentRoute.value.path === to.path) applyHead(to.path);
    });
  // The owner's copy is one page without addresses of its own: the place is kept after the #.
  if (__PRIVATE__) {
    const name = pathToName(to.path);
    if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
  } else if (shown) secret.value = to.hash.slice(1);
});
if (__PRIVATE__) {
  void router.push(nameToPath(location.hash.slice(1)));
  // A place on the page: there the # belongs to the page's name.
  addEventListener('click', (e) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    const place = link && document.querySelector(link.hash || '#app');
    if (!place || e.defaultPrevented) return;
    e.preventDefault();
    place.scrollIntoView({ behavior: 'smooth' });
  });
  addEventListener('hashchange', () => void router.push(nameToPath(location.hash.slice(1))));
}
void router.isReady().then(() => {
  // A server may answer an unknown address with any page: then it is drawn from the beginning.
  if (__PRIVATE__ || router.currentRoute.value.name === 'missing')
    document.querySelector('#app')!.replaceChildren();
  app.mount('#app');
  shown = true;
  if (!__PRIVATE__) secret.value = router.currentRoute.value.hash.slice(1);
  void freshen().then(() => begin(router));
});
