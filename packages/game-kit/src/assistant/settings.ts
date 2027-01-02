/** Voice control on this device. Off until somebody switches it on here; nothing else can. */
import '../zodConfig';
import { computed } from 'vue';
import { z } from 'zod';
import { noteUse } from '../store/uses';
import { remote } from '../store/remote';
import { exhibition } from '../exhibition/store';
import { isNativeApp } from '../input/nativeApp';
import { createStore } from '../store/local';
import { studio } from '../venue/store';
import type { Language } from '../voice/lines';

const schema = z.object({
  on: z.boolean().catch(false),
  /** Which language the recogniser listens for; English words in Tamil sentences are fine in both. */
  lang: z.enum(['en', 'ta']).nullable().catch(null),
  /** Moti answers aloud; else the answer is only shown. */
  aloud: z.boolean().catch(true),
});
export interface VoiceControl {
  on: boolean;
  lang: Language | null;
  aloud: boolean;
}
const store = createStore<VoiceControl>('motionplay.voiceControl.v1', schema, {
  on: false,
  lang: null,
  aloud: true,
});
export const voiceControl = store.state;
export const setVoiceControl = (change: Partial<Omit<VoiceControl, 'on'>>): void =>
  void store.set(change);

/** `app`: the device's own recogniser; `browser`: the one of this browser. */
export const voiceEngine = (): 'app' | 'browser' => (isNativeApp() ? 'app' : 'browser');

export function switchVoice(on: boolean, lang: Language): void {
  if (voiceControl.on === on) return;
  store.set({ on });
  noteUse('voice_switched', {
    to: on ? 'on' : 'off',
    lang: voiceControl.lang ?? lang,
    engine: voiceEngine(),
  });
}

/** In a hall or a studio nobody is listened to, and the owner can switch it off for everybody. */
export const voiceAllowed = computed(() => remote.voice && !exhibition.on && !studio.on);
export const voiceOn = computed(() => voiceControl.on && voiceAllowed.value);
