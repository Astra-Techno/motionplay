/** The camera for one part of a page: asks, reports what went wrong, and always lets go of it. */
import { onBeforeUnmount, ref, shallowRef } from 'vue';
import type { BodyWatch, CameraTrouble } from './camera';

export function useCamera() {
  const watch = shallowRef<BodyWatch | null>(null);
  const state = ref<'off' | 'starting' | 'on'>('off');
  const trouble = ref<CameraTrouble | null>(null);
  let turn = 0;

  async function start(): Promise<BodyWatch | null> {
    const mine = ++turn;
    trouble.value = null;
    state.value = 'starting';
    try {
      // The tracker is large: only those who press the button load it.
      const { watchBody } = await import('./camera');
      const w = await watchBody();
      if (mine !== turn) {
        w.stop();
        return null;
      }
      watch.value = w;
      state.value = 'on';
      return w;
    } catch (err) {
      if (mine !== turn) return null;
      console.warn('[camera]', err);
      const known = (err as { trouble?: CameraTrouble }).trouble;
      trouble.value = known ?? 'failed';
      state.value = 'off';
      return null;
    }
  }
  function stop(): void {
    turn++;
    watch.value?.stop();
    watch.value = null;
    state.value = 'off';
  }
  /** Behind another window nobody plays: the camera goes off. */
  const hidden = () => document.hidden && stop();
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', hidden);
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', hidden);
    stop();
  });
  return { watch, state, trouble, start, stop };
}
