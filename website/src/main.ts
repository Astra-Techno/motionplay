import { createSite } from './app';
import { headFor } from './head';
import { nameToPath, pathToName } from './router';
import { langOf, secret } from './site';
import './style.css';

const { app, router } = createSite(__PRIVATE__);
/** The finished page knows nothing of what a link carries: that comes in right after it. */
let shown = false;

router.afterEach((to) => {
  document.documentElement.lang = langOf(to.path);
  document.title = headFor(to.path).title;
  // The owner's copy is one page without addresses of its own: the place is kept after the #.
  if (__PRIVATE__) {
    const name = pathToName(to.path);
    if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
  } else if (shown) secret.value = to.hash.slice(1);
});
if (__PRIVATE__) {
  void router.push(nameToPath(location.hash.slice(1)));
  addEventListener('hashchange', () => void router.push(nameToPath(location.hash.slice(1))));
}
void router.isReady().then(() => {
  // A server may answer an unknown address with any page: then it is drawn from the beginning.
  if (__PRIVATE__ || router.currentRoute.value.name === 'missing')
    document.querySelector('#app')!.replaceChildren();
  app.mount('#app');
  shown = true;
  if (!__PRIVATE__) secret.value = router.currentRoute.value.hash.slice(1);
});
