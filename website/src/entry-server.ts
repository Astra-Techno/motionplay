/** Used by tools/build.mjs: every page as finished HTML, so it shows at once and can be found. */
import { renderToString } from 'vue/server-renderer';
import { createSite } from './app';
import { headLines } from './head';
import { inLang, langOf, langs } from './i18n';
import { address, layOver, safe, settings } from './settings';
export { addresses } from './router';
export { address, inLang, langs };

/** Settings that the admin exported, over those of site.config.ts. */
export function useSettings(given: unknown): void {
  Object.assign(settings, safe(layOver(settings, given)));
}
/** The brand's colours when they are not those of style.css. */
export const colours = (): string =>
  `<style>:root{--blue:${settings.brand.colours.accent};--sky:${settings.brand.colours.accent2}}</style>`;

export async function render(path: string) {
  const { app, router } = createSite(true);
  await router.push(path);
  await router.isReady();
  const context: { modules?: Set<string> } = {};
  const page = await renderToString(app, context);
  return {
    page,
    head: headLines(path),
    lang: langOf(path),
    /** The source files it was made of, to find their styles and scripts. */
    parts: [...(context.modules ?? [])],
  };
}
