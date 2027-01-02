/**
 * Films and pictures by name (CONTRACTS.md, 5). What is not there yet is answered with undefined,
 * and the page shows the game's cover or leaves the place out.
 */
import { inLang, langOf } from './i18n';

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
/**
 * The picture that chats and social networks show for a page, 1200 x 630 with the name of the page on it, one for
 * each language (tools/media/share.mjs makes them). A page without one gets its industry's, or the front page's.
 */
export function shareImage(path: string): string | undefined {
  const lang = langOf(path);
  const name =
    inLang(path, 'en')
      .replace(/^\/|\/$/g, '')
      .replaceAll('/', '--') || 'home';
  const [first, id] = name.split('--');
  return (
    shares[`../media/share/${name}-${lang}.jpg`] ??
    (first === 'solutions' ? pictures[`../media/share-${id}.jpg`] : undefined) ??
    shares[`../media/share/home-${lang}.jpg`] ??
    pictures['../media/share.jpg']
  );
}

/** Where a wide picture would lose its sides. */
export const uprightScreen = '(max-width: 760px), (max-width: 900px) and (orientation: portrait)';
