/** What was chosen on the start screen, and the learned delay, remembered on this device. */
import { reactive, watch } from 'vue';
import type { BodySide } from '@mp/game-kit';
import { delayStart, type Pace } from './over';

export type HandChoice = BodySide | 'auto';
export interface Settings {
  hand: HandChoice;
  pace: Pace;
  /**
   * What this camera, this TV and the Wi-Fi add to every swing, ms: a slow average over many
   * players. Each player starts from it; what one of them does by habit is theirs alone.
   */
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
/** A hall's visitors choose for themselves only: what the owner chose stays in the storage. */
let visitors = false;
/** The next player finds the game as it is for anybody: their own hand, and the slow ball. */
export function forgetPlayer(): void {
  settings.hand = defaults.hand;
  settings.pace = defaults.pace;
}
export function letVisitorsChoose(on: boolean): void {
  if (on === visitors) return;
  if (on) {
    visitors = true;
    forgetPlayer();
  } else {
    Object.assign(settings, { ...loadSettings(), delay: settings.delay });
    visitors = false;
  }
}
/** One player's delay moves the camera's own a little. */
export function learnDelay(delay: number): void {
  settings.delay += 0.2 * (delay - settings.delay);
}
watch(
  settings,
  (s) => {
    if (visitors) return;
    try {
      device()?.setItem(settingsKey, JSON.stringify(s));
    } catch {
      /* Without storage the choice lasts for this visit. */
    }
  },
  { flush: 'sync' },
);
