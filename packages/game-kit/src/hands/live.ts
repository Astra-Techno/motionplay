/**
 * Where the one layer of the app and the pages meet: the game page lends the body it tracks anyway,
 * and hears of the sign for a pause. Nothing here opens a camera.
 */
import { ref, shallowRef } from 'vue';
import type { BodyState, SessionPhase } from '@mp/motion-core';

/** What the cursor follows. */
export interface HandsFeed {
  body(): BodyState;
  /** False while it is not sure that this is the player. */
  sure(): boolean;
  playerId(): string | null;
  /** Shoulder to wrist in body units, once measured. */
  arm(): number | null;
}

export interface HandsGame extends HandsFeed {
  readonly phase: () => SessionPhase;
  /** The organiser stopped everything. */
  readonly stopped: () => boolean;
  readonly ownHands: boolean;
  readonly pauseSign: boolean;
  /** The forearms were crossed long enough. */
  pause(): void;
}

/** The game page that is open, with a camera; null on every other page and with the keyboard. */
export const handsGame = shallowRef<HandsGame | null>(null);

let pressing = false;
/** True inside a click that a hand made: a page may answer with larger buttons. */
export const pressedByHand = (): boolean => pressing;
export function pressByHand(el: HTMLElement): void {
  pressing = true;
  try {
    el.click();
  } finally {
    pressing = false;
  }
}

/** The camera that ran in this visit, so that the menu may use it again without a question. */
export const usedCamera = ref<'webcam' | 'phone' | null>(null);
