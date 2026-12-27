/** Moti's voice on this device: its language where a game has no choice of its own, and how loud. */
import { reactive, watch } from 'vue';
import type { Language } from './lines';

export const VOICE_KEY = 'motionplay.voice.v1';
export interface VoiceSettings {
  language: Language;
  /** 0 is silent: the lines are then only shown. */
  volume: number;
  subtitles: boolean;
}
const defaults: VoiceSettings = { language: 'ta', volume: 1, subtitles: true };

interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
const device = (): Store | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
};

export function loadVoiceSettings(store: Store | null = device()): VoiceSettings {
  try {
    const raw = JSON.parse(store?.getItem(VOICE_KEY) ?? 'null') as Partial<VoiceSettings> | null;
    const volume = raw?.volume;
    return {
      language: raw?.language === 'en' ? 'en' : defaults.language,
      volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : defaults.volume,
      subtitles: raw?.subtitles !== false,
    };
  } catch {
    return { ...defaults };
  }
}

export const voiceSettings = reactive<VoiceSettings>(loadVoiceSettings());
watch(
  voiceSettings,
  (s) => {
    try {
      device()?.setItem(VOICE_KEY, JSON.stringify(s));
    } catch {
      /* Without storage the choice lasts for this visit. */
    }
  },
  { flush: 'sync' },
);
