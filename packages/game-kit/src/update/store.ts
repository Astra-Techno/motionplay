/** The Android app's update, shared by the menu, the settings and the update page. */
import { shallowRef, type ShallowRef } from 'vue';
import { getNativeLink, type UpdateMessage } from '../input/nativeApp';
import type { UpdateAsk } from './words';

const state = shallowRef<UpdateMessage | null>(null);
let listening = false;

/** Null in a browser, and until the app has answered. */
export function useUpdate(): Readonly<ShallowRef<UpdateMessage | null>> {
  if (!listening) {
    const link = getNativeLink();
    if (link) {
      listening = true;
      link.subscribe((m) => {
        if (m.t === 'update') state.value = m;
      });
    }
  }
  return state;
}

/** `look` is for a page that opens: the app asks the internet only now and then. */
export function askUpdate(what: UpdateAsk): void {
  getNativeLink()?.send({ t: 'update', do: what });
}
