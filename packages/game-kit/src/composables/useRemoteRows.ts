/**
 * A TV remote (or the arrow keys) on a game's own screens: Up and Down move between rows marked
 * `data-row`, Left and Right inside a row, OK presses the focused button. The button marked
 * `data-primary` is where the focus starts. A row entered from above or below goes to its button
 * marked `data-row-here`, else to the one in the same place. Where two parts marked `data-side` stand
 * beside each other, Left and Right at the end of a row go over to the nearest row of the other one,
 * or to its `data-side-here`. With `data-side="column"` Up and Down stay in their own part, and a row
 * above or below both leads into the one with the main button.
 * A panel marked `data-remote-only` keeps the remote to itself while it is open.
 */
import { nextTick, onBeforeUnmount, onMounted, onUpdated, type Ref } from 'vue';
import { nothingFocused } from './remoteFocus';

const FOCUSABLE =
  'button:not(:disabled), input:not(:disabled):not([hidden]), select:not(:disabled), a[href]';

/** In a text box Up and Down leave it, Left and Right only from its ends (a remote has no Tab). */
function staysInText(box: HTMLInputElement, key: string): boolean {
  // A file picker or a tick box holds no text: the arrows leave it as they leave a button.
  if (!/^(text|search|url|tel|email|number|password)$/.test(box.type)) return false;
  if (key === 'ArrowUp' || key === 'ArrowDown') return false;
  if (key === 'ArrowLeft') return box.selectionStart !== 0 || box.selectionEnd !== 0;
  if (key === 'ArrowRight') return box.selectionEnd !== box.value.length;
  return true;
}

/** The nearest row of the part that stands beside this one, if one does. */
function across(from: HTMLElement, back: boolean): HTMLElement | null {
  const side = from.closest<HTMLElement>('[data-side]');
  const other = back ? side?.previousElementSibling : side?.nextElementSibling;
  if (!side || !(other instanceof HTMLElement) || other.dataset['side'] === undefined) return null;
  const [here, there] = [side.getBoundingClientRect(), other.getBoundingClientRect()];
  // On a phone the parts stand one below the other.
  if (back ? there.right > here.left : there.left < here.right) return null;
  const known = other.querySelector<HTMLElement>('[data-side-here]');
  if (known) return known;
  const middle = (el: HTMLElement): number => {
    const r = el.getBoundingClientRect();
    return r.top + r.height / 2;
  };
  const at = middle(from);
  let best: HTMLElement | null = null;
  let far = Infinity;
  for (const row of other.querySelectorAll<HTMLElement>('[data-row]')) {
    const all = Array.from(row.querySelectorAll<HTMLElement>(FOCUSABLE));
    const to =
      all.find((el) => el.dataset['rowHere'] !== undefined) ??
      (back ? all[all.length - 1] : all[0]);
    const d = Math.abs(middle(row) - at);
    if (to && d < far) [best, far] = [to, d];
  }
  return best;
}

const COLUMN = '[data-side="column"]';
/** The next row up or down for somebody who stands in `rows[at]`; the same one at the end. */
function nextRow(rows: HTMLElement[][], at: number, step: 1 | -1): HTMLElement[] {
  const column = rows[at]![0]!.closest(COLUMN);
  for (let i = at + step; i >= 0 && i < rows.length; i += step) {
    const there = rows[i]![0]!.closest(COLUMN);
    if (!there || there === column || (!column && there.querySelector('[data-primary]')))
      return rows[i]!;
  }
  return rows[at]!;
}

export function useRemoteRows(
  root: Ref<HTMLElement | null>,
  options: {
    /** False while the arrows belong to the game (a round is running). */
    active: () => boolean;
    /** OK with nothing focused presses the main button; off when the kit's keyboard does it. */
    enterPresses: () => boolean;
  },
): { focusPrimary(): void } {
  const panel = () => root.value?.querySelector<HTMLElement>('[data-remote-only]') ?? null;
  const rowsNow = () =>
    Array.from((panel() ?? root.value)?.querySelectorAll<HTMLElement>('[data-row]') ?? [])
      .map((row) => Array.from(row.querySelectorAll<HTMLElement>(FOCUSABLE)))
      .filter((row) => row.length);
  /** A screen without a main button starts at its first one: the remote always has a way in. */
  const primary = () =>
    (panel() ?? root.value)?.querySelector<HTMLElement>('[data-primary]:not(:disabled)') ??
    rowsNow()[0]?.[0] ??
    null;

  function onKey(e: KeyboardEvent): void {
    const el = root.value;
    if (!el || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
    if (!options.active()) return;
    const current = document.activeElement;
    const free = nothingFocused();
    if (current instanceof HTMLInputElement && staysInText(current, e.key)) return;
    if (!free && !el.contains(current)) return;
    const rows = rowsNow();
    const r = rows.findIndex((row) => row.includes(current as HTMLElement));
    const c = r < 0 ? 0 : rows[r]!.indexOf(current as HTMLElement);
    const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
    let next: HTMLElement | null | undefined;
    switch (e.key) {
      case 'ArrowUp':
      case 'ArrowDown': {
        if (r < 0) {
          next = primary();
          break;
        }
        const row = nextRow(rows, r, e.key === 'ArrowUp' ? -1 : 1);
        if (row.includes(current as HTMLElement)) {
          // Above a game's own screen is the kit's menu button (GamePage walks on from there).
          if (e.key === 'ArrowUp' && !panel())
            next = document.querySelector<HTMLElement>('.hud-toggle');
          break;
        }
        next =
          row.find((el) => el.dataset['rowHere'] !== undefined) ?? row[Math.min(c, row.length - 1)];
        break;
      }
      case 'ArrowLeft':
      case 'ArrowRight': {
        const row = rows[r];
        const back = e.key === 'ArrowLeft';
        next = row ? row[clamp(c + (back ? -1 : 1), row.length - 1)] : primary();
        if (row && next === current) next = across(next as HTMLElement, back) ?? next;
        break;
      }
      case 'Enter':
      case 'Select':
        if (!free || !options.enterPresses()) return;
        primary()?.click();
        break;
      default:
        return;
    }
    e.preventDefault();
    e.stopPropagation();
    // Only a page that scrolls by itself may move: the others would slide out of their window.
    next?.focus({ preventScroll: getComputedStyle(el).overflowY !== 'auto' });
  }
  /** The control of this screen that had the focus last. */
  let last: Element | null = null;
  const onFocus = (e: FocusEvent): void => {
    last = e.target instanceof Element && root.value?.contains(e.target) ? e.target : null;
  };
  onMounted(() => {
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('focusin', onFocus);
  });
  // A button that opens another screen goes away with its own: the ring moves on, never vanishes.
  onUpdated(() => {
    if (!last || last.isConnected) return;
    last = null;
    if (options.active() && nothingFocused()) primary()?.focus({ preventScroll: true });
  });
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('focusin', onFocus);
  });

  return {
    focusPrimary: () => void nextTick(() => primary()?.focus({ preventScroll: true })),
  };
}
