/** Moti's voice on this device: its language, how loud it is, and whether its words are shown. */
import '../zodConfig';
import { watch } from 'vue';
import { z } from 'zod';
import { createStore, defaultStore, readStored, repaired, type Store } from '../store/local';
import type { Language } from './lines';

export const VOICE_KEY = 'motionplay.voice.v1';
export interface VoiceSettings {
  /** Chosen with `chooseLanguage` (i18n), together with what the players read. */
  language: Language;
  /** 0 is silent: the lines are then only shown. */
  volume: number;
  subtitles: boolean;
}
const schema = z.object({
  language: z.enum(['ta', 'en']).catch('ta'),
  volume: z.number().min(0).max(1).catch(1),
  subtitles: z.boolean().catch(true),
});
const defaults: VoiceSettings = { language: 'ta', volume: 1, subtitles: true };

export const loadVoiceSettings = (store: Store | null = defaultStore()): VoiceSettings =>
  repaired(schema, readStored(VOICE_KEY, store) ?? {}, defaults);

const store = createStore<VoiceSettings>(VOICE_KEY, schema, defaults);
export const voiceSettings = store.state;
watch(voiceSettings, () => void store.save(), { flush: 'sync' });
