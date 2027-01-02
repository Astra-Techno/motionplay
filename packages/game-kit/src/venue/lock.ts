/**
 * Keeps visitors on the games. While studio or exhibition mode is on and staff have PINs, every page
 * but the games, the camera choice and the phone's own page asks for a PIN first. One guard for the
 * whole app; the game's menu asks `visitorsOnly` for what it may show.
 */
import { computed, watch } from 'vue';
import type { Router } from 'vue-router';
import { exhibition } from '../exhibition/store';
import { getNativeLink, isNativeApp } from '../input/nativeApp';
import { createAccess, type Access } from './access';
import { desk } from './controller';
import { studio } from './store';

const COPY = 'access';
/** A visitor may be here: the games, and what a camera needs to come back. */
const OPEN = ['game', 'setup', 'camera', 'desk', 'not-found'];

let shared: Access | null = null;
/** The staff of this device. */
export function access(): Access {
  shared ??= createAccess({
    note: (body, who) => desk().note(body, who),
    copy: (record) =>
      void desk()
        .keep.put(COPY, record)
        .catch(() => undefined),
    quietMs: () => studio.quietMinutes * 60_000,
  });
  return shared;
}

/** A studio or a hall with a PIN: whoever stands here now is a visitor until somebody signs in. */
export const visitorsOnly = computed(
  () => (studio.on || exhibition.on) && !access().needsOwner.value && access().who.value === null,
);

let restored: Promise<void> | null = null;
/**
 * The PINs are known: also from their second copy, should the browser's own have been cleared. A
 * storage that does not answer must not keep the app from opening.
 */
export function accessReady(): Promise<void> {
  if (!access().needsOwner.value) return Promise.resolve();
  return (restored ??= Promise.race([
    desk()
      .keep.get(COPY)
      .then((record) => access().restore(record))
      .catch(() => undefined),
    new Promise<void>((done) => setTimeout(done, 3000)),
  ]));
}

const CORNER_PX = 90;
export const CORNER_MS = 3000;
/**
 * The way to the desk on a touch screen: a finger held in the top left corner for three seconds.
 * Nothing is drawn there, and a short tap still reaches what lies under it.
 */
function holdCorner(held: () => void): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const inside = (e: PointerEvent): boolean => e.clientX < CORNER_PX && e.clientY < CORNER_PX;
  const end = (): void => clearTimeout(timer);
  const options = { capture: true, passive: true };
  window.addEventListener(
    'pointerdown',
    (e) => {
      end();
      if (e.isPrimary && inside(e)) timer = setTimeout(held, CORNER_MS);
    },
    options,
  );
  window.addEventListener('pointermove', (e) => void (inside(e) || end()), options);
  for (const event of ['pointerup', 'pointercancel'] as const)
    window.addEventListener(event, end, options);
}

export function guardDesk(router: Router): void {
  // The Back key of a remote or a phone would end a visitor's round and show them the desk's door.
  let back = false;
  router.options.history.listen(() => void (back = true));
  // And on the first page of the Android app it would close the app.
  if (isNativeApp())
    watch(visitorsOnly, (on) => getNativeLink()?.send({ t: 'stay', on }), { immediate: true });
  router.beforeEach(async (to, from) => {
    const pressed = back;
    back = false;
    if (pressed && from.name === 'game' && visitorsOnly.value) return false;
    if (OPEN.includes(String(to.name)) || !(studio.on || exhibition.on)) return true;
    // A studio always has a PIN, so it is worth the wait. A hall may have none and must open at once.
    if (studio.on) await accessReady();
    else void accessReady();
    return visitorsOnly.value ? { name: 'desk', query: { next: to.fullPath } } : true;
  });
  const touched = (): void => shared?.touched();
  for (const event of ['keydown', 'pointerdown', 'pointermove'])
    window.addEventListener(event, touched, { capture: true, passive: true });
  holdCorner(() => {
    const at = router.currentRoute.value;
    if (at.name === 'game' && (studio.on || visitorsOnly.value))
      void router.push({ name: 'desk', query: { back: at.fullPath } });
  });
  setInterval(() => {
    if (!shared) return; // nobody ever opened the desk here
    shared.tick();
    // Signed out on a page that is not for visitors: back behind the PIN.
    const at = router.currentRoute.value;
    if (visitorsOnly.value && at.name && !OPEN.includes(String(at.name)))
      void router.replace({ name: 'desk', query: { next: at.fullPath } });
  }, 5000);
}
