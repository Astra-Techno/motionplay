/** How far the camera is with the player, and what is wrong when it takes long (camera play only). */
import { inject, shallowRef, type InjectionKey, type ShallowRef } from 'vue';

export interface CameraHelp {
  /** 0..1 while the player stands still to be measured; null at any other time. */
  readonly progress: number | null;
  /** One plain sentence on what is wrong and what helps, or ''. */
  readonly reason: string;
}

export const noCameraHelp: CameraHelp = Object.freeze({ progress: null, reason: '' });

export const CAMERA_HELP_KEY: InjectionKey<Readonly<ShallowRef<CameraHelp>>> =
  Symbol('camera-help');

export function useCameraHelp(): Readonly<ShallowRef<CameraHelp>> {
  return inject(CAMERA_HELP_KEY, shallowRef(noCameraHelp));
}
