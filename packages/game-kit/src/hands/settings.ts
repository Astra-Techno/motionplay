/** Whether the screens can be worked with a hand in the air, on this device. */
import '../zodConfig';
import { computed } from 'vue';
import { z } from 'zod';
import { remote } from '../store/remote';
import { createStore } from '../store/local';

const schema = z.object({
  on: z.boolean().catch(true),
  menu: z.boolean().catch(false),
});
const store = createStore('motionplay.hands.v1', schema, { on: true, menu: false });

/**
 * `on`: at all, also between the rounds of a game. `menu`: the Android app opens the camera on its
 * menu; a browser asks anew on every visit and never reads this.
 */
export const handsSettings = store.state;
export const setHands = store.set;
/** Switched on here, and not switched off for everybody by the owner. */
export const handsAllowed = computed(() => handsSettings.on && remote.gestures);
