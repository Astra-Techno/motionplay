/**
 * Whose goals are counted: the one seam to the players of this device. Until somebody is chosen it is
 * the guest. The profiles call `playsNow(id)` at the start and at every change of player.
 */
import { readonly, shallowRef } from 'vue';

/** The same word as for a guest in the accounts' records (account/progress/locker.ts). */
export const GUEST = 'guest';

const now = shallowRef<string>(GUEST);
/** Reactive. */
export const playerNow = readonly(now);
export function playsNow(playerId: string | null): void {
  now.value = playerId || GUEST;
}
