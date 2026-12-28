/** Used by tools/build.mjs: every page as finished HTML, so it shows at once and can be found. */
import { renderToString } from 'vue/server-renderer';
import { createSite } from './app';
import { headLines } from './head';
import { inLang, langOf } from './site';
export { addresses } from './router';
export { inLang };
export { site } from '../site.config';

export async function render(path: string) {
  const { app, router } = createSite(true);
  await router.push(path);
  await router.isReady();
  return { page: await renderToString(app), head: headLines(path), lang: langOf(path) };
}
