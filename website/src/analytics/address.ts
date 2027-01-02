/** Addresses as they may go out: never with what stands after ? or #. Pure. */
import { inLang } from '../i18n';
import { isApart } from './base';
import { isWord } from './events';

/** The page's address without everything that somebody could have put into it. */
export const pageAddress = (origin: string, path: string): string =>
  origin + (path.split(/[?#]/)[0] || '/');

/**
 * Where the visitor came from: of another website only its name, of our own the plain page.
 * `known`: an address of ours that exists; anything else could hold anything.
 */
export function cameFrom(
  referrer: string,
  origin: string,
  known: (path: string) => boolean,
): string {
  try {
    const url = new URL(referrer);
    if (!/^https?:$/.test(url.protocol)) return '';
    if (url.origin !== origin) return url.origin + '/';
    return isApart(url.pathname) || !known(url.pathname) ? '' : origin + url.pathname;
  } catch {
    return '';
  }
}

/** The owner's own campaign words from a link (`utm_source=...`), and nothing that is not a short word. */
export function campaign(search: string): Record<string, string> {
  const given = new URLSearchParams(search);
  return Object.fromEntries(
    (['source', 'medium', 'campaign'] as const)
      .map((key) => [
        key === 'campaign' ? 'campaign_name' : `campaign_${key}`,
        given.get(`utm_${key}`)?.trim().toLowerCase().replace(/\s+/g, '-'),
      ])
      .filter((pair): pair is [string, string] => isWord(pair[1])),
  );
}

/** What a link that was pressed means, if anything. `file`: the address of the app from the settings. */
export function meaning(link: string, here: string, file: string): 'page' | 'file' | 'chat' | null {
  try {
    const url = new URL(link, here);
    if (url.hostname === 'wa.me') return 'chat';
    if (file && url.href === new URL(file, here).href) return 'file';
    const now = new URL(here);
    return url.origin === now.origin &&
      inLang(url.pathname, 'en') === '/download/' &&
      url.pathname !== now.pathname
      ? 'page'
      : null;
  } catch {
    return null;
  }
}
