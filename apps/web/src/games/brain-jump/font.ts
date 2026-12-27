/**
 * Anek Tamil for the screens and for the words painted on the boards. It is asked for here because a
 * browser loads a font only once some text on the page uses it, and the boards are pictures.
 */
import latin from './art/fonts/AnekTamil-Bold-latin.woff2';
import tamil from './art/fonts/AnekTamil-Bold-tamil.woff2';
import title from './art/fonts/LilitaOne-Regular.ttf';

export const boardFont = "'BJ Anek', 'Noto Sans Tamil', 'Arial Black', sans-serif";

let asked: Promise<void> | null = null;
/** Resolves when the letters can be painted, or at once where there are no fonts to load. */
export function fontsReady(): Promise<void> {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts)
    return Promise.resolve();
  asked ??= (async () => {
    const faces = [
      new FontFace('BJ Anek', `url(${latin})`, { weight: '700', unicodeRange: 'U+0020-007E' }),
      new FontFace('BJ Anek', `url(${tamil})`, {
        weight: '700',
        unicodeRange: 'U+0B80-0BFF, U+200C-200D, U+25CC',
      }),
      new FontFace('BJ Lilita', `url(${title})`),
    ];
    for (const face of faces) document.fonts.add(face);
    await Promise.all(faces.map((face) => face.load().catch(() => undefined)));
  })();
  return asked;
}
