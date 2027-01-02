/**
 * DEV + `?e2e=1` ONLY, like `gameHook.ts`: the menu's hands without a person in front of a camera.
 * Imported behind `import.meta.env.DEV`, so it is not in production builds.
 */
import type { BodyState } from '@mp/motion-core';
import { usedCamera } from '../hands/live';
import { menuCamera } from '../hands/menuCamera';

export interface MpHandsHook {
  readonly state: string;
  /** As if a game had been played with this camera in this visit. */
  used(source: 'webcam' | 'phone' | null): void;
  /** What the switch on the menu does. */
  toggle(): void;
  /** Replaces parts of what the menu's camera sees; null returns to the camera. */
  setBody(body: Partial<BodyState> | null): void;
}

declare global {
  interface Window {
    __mpHands?: MpHandsHook;
  }
}

export function installHandsHook(): void {
  window.__mpHands = {
    get state() {
      return menuCamera.state.value;
    },
    used: (source) => void (usedCamera.value = source),
    toggle: () => menuCamera.toggle(),
    setBody: (body) => menuCamera.script(body),
  };
}
