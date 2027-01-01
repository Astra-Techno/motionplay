/** Connects the idle return (see `idleReturn.ts`) to the app's pages and cameras. */
import { ref } from 'vue';
import type { Router } from 'vue-router';
import type { AppInfo } from '../game/registry';
import { detectWebcam, gameRoute, loadLastSource } from '../input/cameraSource';
import { quickSource } from '../input/cameraState';
import { isNativeApp } from '../input/nativeApp';
import { getActiveConnection } from '../transport/activeConnection';
import { desk } from '../venue/controller';
import { visitorsOnly } from '../venue/lock';
import { studio } from '../venue/store';
import { IdleReturn, type Place } from './idleReturn';
import { rotationOf } from './settings';
import { exhibition } from './store';

/** Seconds until the show goes on by itself, for the home screen; null while it does not. */
export const returnIn = ref<number | null>(null);

const TICK_MS = 1000;
/** A phone that is the camera, and the page that pairs it, must not be sent away. */
const NEVER = ['camera', 'setup'];

/** The address of the show's first game with a camera that is there now, or null. */
export async function showStart(info: Pick<AppInfo, 'games'>): Promise<string | null> {
  const inApp = isNativeApp();
  const source = quickSource({
    inApp,
    link: null,
    webcam: inApp ? null : await detectWebcam(),
    phoneLive: getActiveConnection()?.isLive() ?? false,
    last: loadLastSource(),
  });
  const first = rotationOf(
    exhibition,
    info.games.map((g) => g.id),
  )[0];
  return source && first ? gameRoute(first, source) : null;
}

export function watchForIdle(router: Router, info: Pick<AppInfo, 'games'>): void {
  const idle = new IdleReturn();
  const touched = (): void => idle.touched();
  for (const event of ['keydown', 'pointerdown', 'pointermove'])
    window.addEventListener(event, touched, { capture: true, passive: true });
  let last = performance.now();
  let looking = false;
  setInterval(() => {
    const now = performance.now();
    const dt = Math.min(now - last, 2 * TICK_MS); // a sleeping computer waited for nobody
    last = now;
    const name = String(router.currentRoute.value.name ?? '');
    if (!name) return; // the first page is still on its way: the short wait of a fresh start stays
    // The desk's own door is what a locked station opens with, so it counts as its home screen; the
    // desk itself is never taken away from whoever works there, nor is a second game opened.
    const door = name === 'desk' && visitorsOnly.value && desk().view().game === null;
    const on = exhibition.on || studio.on;
    const place: Place = name === 'home' || door ? 'home' : name === 'game' ? 'game' : 'elsewhere';
    const left = idle.tick(place, on && !NEVER.includes(name) && (name !== 'desk' || door), dt);
    returnIn.value = place === 'home' ? left : null;
    if (left !== 0 || looking) return;
    looking = true;
    void showStart(info)
      .then((to) => {
        // Meanwhile somebody may have pressed a button; without a camera it stays and looks again.
        if (to && (exhibition.on || studio.on) && router.currentRoute.value.name === name)
          void router.replace(to);
      })
      .finally(() => (looking = false));
  }, TICK_MS);
}
