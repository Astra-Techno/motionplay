/** The camera for one part of a page: asks, reports what went wrong, and always lets go of it. */
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import type { BodyWatch, CameraTrouble } from './camera';

/** `away`: switched off because the page was in the background. `lost`: it went off by itself. */
export type Trouble = CameraTrouble | 'away' | 'lost';
/** A short look at another window does not end a round; after this long (ms) the camera goes off. */
const patience = 4000;

export function useCamera() {
  const watch = shallowRef<BodyWatch | null>(null);
  const state = ref<'off' | 'starting' | 'on'>('off');
  const trouble = ref<Trouble | null>(null);
  let running: AbortController | null = null;
  let light: WakeLockSentinel | null = null;

  async function start(): Promise<BodyWatch | null> {
    stop();
    const mine = (running = new AbortController());
    trouble.value = null;
    state.value = 'starting';
    try {
      // The tracker is large: only those who press the button load it.
      const { watchBody } = await import('./camera');
      const w = await watchBody(mine.signal, () => running === mine && stop('lost'));
      if (running !== mine) return null; // already stopped by its signal
      watch.value = w;
      state.value = 'on';
      void stayLit();
      return w;
    } catch (err) {
      if (running !== mine) return null;
      console.warn('[camera]', err);
      stop((err as { trouble?: CameraTrouble }).trouble ?? 'failed');
      return null;
    }
  }
  function stop(why?: Trouble): void {
    running?.abort();
    running = null;
    watch.value = null;
    state.value = 'off';
    void light?.release().catch(() => undefined);
    light = null;
    if (why) trouble.value = why;
  }
  /** Nobody touches the screen while playing: it must not go dark. */
  async function stayLit() {
    const mine = running;
    try {
      const got = await navigator.wakeLock?.request('screen');
      if (running === mine) light = got ?? null;
      else void got?.release();
    } catch {
      /* Not offered, or the battery is low. */
    }
  }

  let since = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const away = () => running && stop('away');
  function visible() {
    clearTimeout(timer);
    if (document.hidden) {
      since = Date.now();
      timer = setTimeout(away, patience);
    } else if (since && Date.now() - since > patience)
      away(); // a phone stops the clocks too
    else if (watch.value) void stayLit(); // the browser took it back
  }
  onMounted(() => {
    document.addEventListener('visibilitychange', visible);
    addEventListener('pagehide', away);
  });
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', visible);
    removeEventListener('pagehide', away);
    clearTimeout(timer);
    stop();
  });
  return { watch, state, trouble, start, stop: () => stop() };
}
export type Camera = ReturnType<typeof useCamera>;
