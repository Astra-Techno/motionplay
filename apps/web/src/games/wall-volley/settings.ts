/** What the players chose on the title screen, remembered on this device. */
import { reactive, watch } from 'vue';
import type { Language } from './lines';

export type VoiceChoice = Language | 'off';
export interface Settings {
  voice: VoiceChoice;
  /** A slow practice before a player's first round. */
  practice: boolean;
  /** Players take turns, by name. */
  turns: boolean;
  /** Ten seconds of dancing after a round. */
  dance: boolean;
}
export const settingsKey = 'wallvolley.settings.v1';
const defaults: Settings = { voice: 'en', practice: true, turns: false, dance: true };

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
    return {
      voice: raw?.voice === 'ta' || raw?.voice === 'off' ? raw.voice : defaults.voice,
      practice: raw?.practice !== false,
      turns: raw?.turns === true,
      dance: raw?.dance !== false,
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
