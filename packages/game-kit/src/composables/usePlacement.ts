/** Where the player stands in the camera picture, for a game's overlay (camera play only). */
import { inject, shallowRef, type InjectionKey, type ShallowRef } from 'vue';
import type { BodyPlacement } from '@mp/motion-core';

export const PLACEMENT_KEY: InjectionKey<Readonly<ShallowRef<BodyPlacement | null>>> =
  Symbol('placement');

/** Updates with every tracking result; null while nobody is seen and with the keyboard. */
export function usePlacement(): Readonly<ShallowRef<BodyPlacement | null>> {
  return inject(PLACEMENT_KEY, shallowRef(null));
}
