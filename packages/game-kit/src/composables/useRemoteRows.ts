/**
 * A TV remote (or the arrow keys) on a game's own screens: Up and Down move between rows marked
 * `data-row`, Left and Right inside a row, OK presses the focused button. The button marked
 * `data-primary` is where the focus starts. A row entered from above or below goes to its button
 * marked `data-row-here`, else to the one in the same place.
 */
import { nextTick, onBeforeUnmount, onMounted, type Ref } from 'vue';

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]';

export function useRemoteRows(
  root: Ref<HTMLElement | null>,
  options: {
    /** False while the arrows belong to the game (a round is running). */
    active: () => boolean;
    /** OK with nothing focused presses the main button; off when the kit's keyboard does it. */
    enterPresses: () => boolean;
  },
): { focusPrimary(): void } {
  const primary = () => root.value?.querySelector<HTMLElement>('[data-primary]') ?? null;

  function onKey(e: KeyboardEvent): void {
    const el = root.value;
    if (!el || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
    if (!options.active()) return;
    const current = document.activeElement;
    const free = current === null || current === document.body;
    // In a text box only Up and Down leave it (a remote has no Tab key).
    if (current instanceof HTMLInputElement && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    if (!free && !el.contains(current)) return;
    const rows = Array.from(el.querySelectorAll<HTMLElement>('[data-row]'))
      .map((row) => Array.from(row.querySelectorAll<HTMLElement>(FOCUSABLE)))
      .filter((row) => row.length);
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
          if (e.key === 'ArrowUp') next = document.querySelector<HTMLElement>('.hud-toggle');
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
  onMounted(() => window.addEventListener('keydown', onKey, true));
  onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true));

  return {
    focusPrimary: () => void nextTick(() => primary()?.focus({ preventScroll: true })),
  };
}
