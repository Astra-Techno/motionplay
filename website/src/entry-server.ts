/** Used by tools/build.mjs: every page as finished HTML, so it shows at once and can be found. */
import { renderToString } from 'vue/server-renderer';
import { createSite } from './app';
import { headLines, type Dates } from './head';
import { inLang, langOf, langs } from './i18n';
import { forgetStructured } from './seo/collect';
import { closed, indexed } from './seo/indexing';
import { address, settings } from './settings';
export { closed, indexed };
export const training = (): string => settings.seo.training;
export { addresses } from './router';
export { address, inLang, langOf, langs };
export { describe } from './seo/describe';
export { llms } from './seo/llms';
export { sharePictures } from './media';

/** The brand's colours when they are not those of style.css. */
export const colours = (): string =>
  `<style>:root{--blue:${settings.brand.colours.accent};--sky:${settings.brand.colours.accent2}}</style>`;

export async function render(path: string) {
  forgetStructured(path);
  const { app, router } = createSite(true);
  await router.push(path);
  await router.isReady();
  const context: { modules?: Set<string> } = {};
  const page = await renderToString(app, context);
  return {
    page,
    /** After the page, because the page itself gives a part of it. */
    head: (dates: Dates) => headLines(path, dates),
    lang: langOf(path),
    /** The source files it was made of, to find their styles and scripts. */
    parts: [...(context.modules ?? [])],
  };
}
