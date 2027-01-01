/**
 * Keeps a whole screen inside the window, so no page ever needs scrolling (owner request
 * 2026-12-23: every page must fit a phone, in landscape and portrait).
 *
 * Layouts are made to fit first (smaller type and spacing on short or narrow screens). This is
 * the safety net on top: when a screen's content still spills over its box, the screen is shrunk
 * with CSS `zoom` until it fits. Zoom keeps every control in the layout, so taps, the remote's
 * focus and screen readers keep working, and nothing is ever cut off. A TV or laptop screen that
 * already fits is left at full size.
 *
 * A page that may be longer than a phone says so in its CSS: `--fit-least: 1` (it is not shrunk, and
 * scrolls by itself). The ring around the chosen button is given a little more for every shrinking,
 * so that it stays at least 3 px wide: take it as `var(--ring, 3px)`.
 */
import type { Directive } from 'vue';

/** Never shrink below this: text would get too small to read. */
export const MIN_FIT_SCALE = 0.45;

/**
 * The largest scale in [min, 1] at which `fits` holds, found by halving the interval.
 * `fits` must be monotonic: true at a scale means true at every smaller scale.
 * Returns `min` when nothing fits, 1 when everything fits as it is.
 */
export function largestFit(
  fits: (scale: number) => boolean,
  min = MIN_FIT_SCALE,
  steps = 7,
): number {
  if (fits(1)) return 1;
  let lo = min;
  let hi = 1;
  for (let i = 0; i < steps; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return Math.floor(lo * 1000) / 1000;
}

/** Content spills out of the element's own box (1 px of rounding allowed). */
export function overflows(el: HTMLElement): boolean {
  if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) return true;
  // Centred content spills over the top and left too, which scroll sizes do not count.
  const box = el.getBoundingClientRect();
  for (const child of el.children) {
    if (!(child instanceof HTMLElement) || child.dataset['fitIgnore'] !== undefined) continue;
    const r = child.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.top < box.top - 1 || r.left < box.left - 1) return true;
  }
  return false;
}

/**
 * A browser cuts the width of a ring down to whole pixels of the screen, after the zoom: 3 px at 0.99
 * are drawn as 2. The small extra keeps it above that edge.
 */
export const ringWidth = (scale: number): string => `${(3.2 / scale).toFixed(2)}px`;

function setScale(el: HTMLElement, scale: number): void {
  el.style.setProperty('zoom', scale === 1 ? '' : String(scale));
  el.style.setProperty('--ring', scale === 1 ? '' : ringWidth(scale));
}

/** The smallest scale this page's own CSS allows at the window's size of now; 0: it says nothing. */
const leastOf = (el: HTMLElement): number =>
  Number.parseFloat(getComputedStyle(el).getPropertyValue('--fit-least')) || 0;

/** Shrinks `el` just enough that nothing spills out of it. Returns the scale used. */
export function fitElement(el: HTMLElement, min = MIN_FIT_SCALE): number {
  if (!el.isConnected || el.clientHeight === 0 || el.clientWidth === 0) return 1;
  const least = Math.max(min, leastOf(el));
  const scale =
    least >= 1
      ? 1
      : largestFit((s) => {
          setScale(el, s);
          return !overflows(el);
        }, least);
  setScale(el, scale);
  el.dataset['fitScale'] = String(scale);
  return scale;
}

interface Fitter {
  readonly stop: () => void;
  readonly refit: () => void;
}

const fitters = new WeakMap<HTMLElement, Fitter>();

/** Fits `el` now and again whenever the window, its size or its content changes. */
export function watchFit(el: HTMLElement, min = MIN_FIT_SCALE): Fitter {
  let frame = 0;
  // Changes within one frame are fitted once. Our own zoom change can report one more resize;
  // fitting again then finds the same scale and changes nothing, so this settles at once.
  const run = (): void => {
    frame = 0;
    fitElement(el, min);
  };
  const refit = (): void => {
    if (!frame) frame = requestAnimationFrame(run);
  };
  // Older browsers and test DOMs without ResizeObserver still refit on window resizes.
  const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refit);
  resize?.observe(el);
  const changes = new MutationObserver(refit);
  changes.observe(el, { childList: true, subtree: true, characterData: true });
  // Pictures (a QR code, a cover) change size when they load.
  el.addEventListener('load', refit, true);
  window.addEventListener('resize', refit);
  // A font can come long after the page: the Tamil letters only load with the first Tamil words.
  void document.fonts?.ready.then(refit);
  document.fonts?.addEventListener?.('loadingdone', refit);
  refit();
  const stop = (): void => {
    if (frame) cancelAnimationFrame(frame);
    resize?.disconnect();
    changes.disconnect();
    el.removeEventListener('load', refit, true);
    window.removeEventListener('resize', refit);
    document.fonts?.removeEventListener?.('loadingdone', refit);
  };
  return { stop, refit };
}

/**
 * `v-fit-screen` on a screen's root (a box with a fixed size, e.g. the whole window): shrinks the
 * screen when its content would not fit. `v-fit-screen="0.6"` sets a different smallest scale.
 */
export const vFitScreen: Directive<HTMLElement, number | undefined> = {
  mounted(el, binding) {
    fitters.set(el, watchFit(el, binding.value ?? MIN_FIT_SCALE));
  },
  updated(el) {
    fitters.get(el)?.refit();
  },
  beforeUnmount(el) {
    fitters.get(el)?.stop();
    fitters.delete(el);
  },
};
