/** What was chosen on the start screen, and the learned delay, remembered on this device. */
import { reactive, watch } from 'vue';
import type { BodySide } from '@mp/game-kit';
import { delayStart, type Pace } from './over';

export type HandChoice = BodySide | 'auto';
export interface Settings {
  hand: HandChoice;
  pace: Pace;
  /** Learned from the swings of the last test with a camera, ms. */
  delay: number;
}
export const settingsKey = 'cricket.swingtest.v1';
const defaults: Settings = { hand: 'auto', pace: 'slow', delay: delayStart };

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const device = (): Store | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
};

export function loadSettings(storage: Store | null = device()): Settings {
  try {
    const raw = JSON.parse(storage?.getItem(settingsKey) ?? 'null') as Partial<Settings> | null;
    const delay = raw?.delay;
    return {
      hand: raw?.hand === 'left' || raw?.hand === 'right' ? raw.hand : defaults.hand,
      pace: raw?.pace === 'medium' || raw?.pace === 'fast' ? raw.pace : defaults.pace,
      delay: typeof delay === 'number' && delay >= -60 && delay <= 380 ? delay : defaults.delay,
    };
  } catch {
    return { ...defaults };
  }
}

export const settings = reactive<Settings>(loadSettings());
watch(
  settings,
  (s) => {
    try {
      device()?.setItem(settingsKey, JSON.stringify(s));
    } catch {
      /* Without storage the choice lasts for this visit. */
    }
  },
  { flush: 'sync' },
);
