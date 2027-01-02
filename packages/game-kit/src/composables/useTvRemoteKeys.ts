/**
 * The TV remote layer (input/tvRemote) for a page: installed once however
 * many pages ask, with the newest page's hooks in charge, and removed when
 * the last page goes. Pages pass only what is theirs — Home the exit
 * confirmation, a game what Back does when no menu is open.
 *
 * The integrator may instead install `installTvRemoteKeys` once at the app
 * root; then this composable is only needed for page-specific hooks, and
 * the two must not both be installed.
 */
import { onBeforeUnmount, onMounted } from 'vue';
import { TV_EXIT_EVENT, installTvRemoteKeys, type TvRemoteOptions } from '../input/tvRemote';

const stack: TvRemoteOptions[] = [];
let uninstall: (() => void) | null = null;

const current = (): TvRemoteOptions => stack[stack.length - 1] ?? {};

export function useTvRemoteKeys(options: TvRemoteOptions = {}): void {
  onMounted(() => {
    stack.push(options);
    uninstall ??= installTvRemoteKeys({
      onBack: () => current().onBack?.(),
      onAction: (action) => current().onAction?.(action),
      onExitRequest: () => {
        const hook = current().onExitRequest;
        if (hook) hook();
        else window.dispatchEvent(new CustomEvent(TV_EXIT_EVENT, { detail: {} }));
      },
      isAtRoot: () => current().isAtRoot?.() ?? location.pathname === '/',
    });
  });
  onBeforeUnmount(() => {
    const i = stack.indexOf(options);
    if (i >= 0) stack.splice(i, 1);
    if (stack.length === 0) {
      uninstall?.();
      uninstall = null;
    }
  });
}
