/**
 * Films and pictures by name (CONTRACTS.md, 5). What is not there yet is answered with undefined,
 * and the page shows the game's cover or leaves the place out.
 */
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
export const shareImage = (id?: string): string | undefined =>
  (id && pictures[`../media/share-${id}.jpg`]) || pictures['../media/share.jpg'];

/** Where a wide picture would lose its sides. */
export const uprightScreen = '(max-width: 760px), (max-width: 900px) and (orientation: portrait)';
