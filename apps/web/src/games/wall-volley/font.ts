/**
 * The display font for pictures painted on a canvas (the court's signs, the number on the shirt).
 * The page declares it in `VolleyHUD.vue`, but a browser loads a font only once some text uses it,
 * so the canvases ask for it and paint again when it is there.
 */
export const displayFont = "'WV Lilita', 'Lilita One', 'Arial Black', Impact, sans-serif";

export function whenFontReady(paint: () => void): void {
  const fonts = typeof document === 'undefined' ? undefined : document.fonts;
  if (!fonts) return;
  const load = () =>
    fonts
      .load("40px 'WV Lilita'")
      .then((found) => (found.length ? paint() : undefined))
      .catch(() => undefined);
  void load();
  // The overlay with the font's rule may be mounted just after the court is built.
  setTimeout(() => void load(), 1500);
}
