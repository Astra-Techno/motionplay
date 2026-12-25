/**
 * The font for words painted on a canvas (the boards round the field). `CricketHUD.vue` declares
 * it, but a browser loads a font only once some text uses it, so it is asked for here.
 */
export const boardFont = "'CR Display', 'Arial Black', Impact, sans-serif";

export function whenBoardFontReady(paint: () => void): void {
  const fonts = typeof document === 'undefined' ? undefined : document.fonts;
  if (!fonts) return;
  const load = () =>
    fonts
      .load("40px 'CR Display'")
      .then((found) => (found.length ? paint() : undefined))
      .catch(() => undefined);
  void load();
  // The overlay with the font's rule may be mounted just after the ground is built.
  setTimeout(() => void load(), 1500);
}
