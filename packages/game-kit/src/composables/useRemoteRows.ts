/**
 * A TV remote (or the arrow keys) on a game's own screens: Up and Down move between rows marked
 * `data-row`, Left and Right inside a row, OK presses the focused button. The button marked
 * `data-primary` is where the focus starts. A row entered from above or below goes to its button
 * marked `data-row-here`, else to the one in the same place. A panel marked `data-remote-only`
 * keeps the remote to itself while it is open.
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
        const row = rows[clamp(r + (e.key === 'ArrowUp' ? -1 : 1), rows.length - 1)]!;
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
        next = row ? row[clamp(c + (e.key === 'ArrowLeft' ? -1 : 1), row.length - 1)] : primary();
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
    next?.focus({ preventScroll: true });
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
