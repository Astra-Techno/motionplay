/** What the players chose on the title screen, remembered on this device. */
import { reactive, watch } from 'vue';
import { chooseLanguage, voiceSettings } from '@mp/game-kit';
import type { Language } from './lines';

export type VoiceChoice = Language | 'off';
export interface Settings {
  voice: VoiceChoice;
  /** Players take turns, by name. */
  turns: boolean;
  /** Two teams take turns and add up their scores (then `turns` is off). */
  teams: boolean;
  /** Music during the rally, which grows with it. */
  music: boolean;
  /** Ten seconds of dancing after a round. */
  dance: boolean;
}
export const settingsKey = 'wallvolley.settings.v1';
const defaults: Settings = {
  voice: 'en',
  turns: false,
  teams: false,
  music: true,
  dance: true,
};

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
      turns: raw?.turns === true && raw.teams !== true,
      teams: raw?.teams === true,
      music: raw?.music !== false,
      dance: raw?.dance !== false,
    };
  } catch {
    return { ...defaults };
  }
}

export const settings = reactive<Settings>(loadSettings());
// Moti has one language on this device. Here it can also be off; picking one picks it for all games.
const follow = (): void => {
  if (settings.voice !== 'off') settings.voice = voiceSettings.language;
};
follow();
watch(() => voiceSettings.language, follow, { flush: 'sync' });
watch(
  () => settings.voice,
  (voice) => {
    if (voice !== 'off') chooseLanguage(voice);
  },
  { flush: 'sync' },
);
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
