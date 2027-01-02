/**
 * Films and pictures by name (CONTRACTS.md, 5). What is not there yet is answered with undefined,
 * and the page shows the game's cover or leaves the place out.
 */
import { inLang, langOf } from './i18n';
import { settings } from './settings';

const films = import.meta.glob<string>('../media/*.mp4', {
  eager: true,
  import: 'default',
  query: '?url',
});
const pictures = import.meta.glob<string>('../media/*.{webp,jpg}', {
  eager: true,
  import: 'default',
  query: '?url',
});

export const film = (name: string): string | undefined => films[`../media/${name}.mp4`];
export interface Picture {
  readonly src: string;
  /** With the smaller one, for `srcset`. */
  readonly set?: string;
  /** The smaller one, where there is no `srcset`. */
  readonly small?: string;
}
/** `wide`: the width of the large one in pixels, as in the list. */
export function picture(name: string, wide = 2000): Picture | undefined {
  const src = pictures[`../media/${name}.webp`] ?? pictures[`../media/${name}.jpg`];
  if (!src) return undefined;
  const small = pictures[`../media/${name}-800.webp`];
  return small ? { src, small, set: `${small} 800w, ${src} ${wide}w` } : { src };
}
export const hasPicture = (name: string): boolean => picture(name) !== undefined;
const shares = import.meta.glob<string>('../media/share/*.jpg', {
  eager: true,
  import: 'default',
  query: '?url',
});
/** All of them by the names that the dashboard keeps: an address changes with the picture, a name does not. */
export const sharePictures = (): Record<string, string> =>
  Object.fromEntries(
    [...Object.entries(shares), ...Object.entries(pictures)]
      .map(([file, src]) => [/\/media\/(share\/.+|share(?:-.+)?)\.jpg$/.exec(file)?.[1], src])
      .filter(([name]) => name)
      .sort(([a], [b]) => (a! < b! ? -1 : 1)),
  );
/**
 * The picture that chats and social networks show for a page, 1200 x 630 with the name of the page on it, one for
 * each language (tools/media/share.mjs makes them). A page without one gets its industry's, or the front page's.
 */
export function shareName(path: string): string | undefined {
  const lang = langOf(path);
  const name =
    inLang(path, 'en')
      .replace(/^\/|\/$/g, '')
      .replaceAll('/', '--') || 'home';
  const [first, id] = name.split('--');
  return [
    `share/${name}-${lang}`,
    ...(first === 'solutions' ? [`share-${id}`] : []),
    `share/home-${lang}`,
    'share',
  ].find((n) => shareAt(n));
}
const shareAt = (name: string) =>
  shares[`../media/${name}.jpg`] ?? pictures[`../media/${name}.jpg`];
/** Its address, or that of another one that was chosen in the dashboard. */
export const shareImage = (path: string): string | undefined =>
  settings.seo.pages[path]?.image || shareAt(shareName(path) ?? '');

/** Where a wide picture would lose its sides. */
export const uprightScreen = '(max-width: 760px), (max-width: 900px) and (orientation: portrait)';
