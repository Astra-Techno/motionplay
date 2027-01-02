/**
 * The one language of this device: what the players read, and what Moti speaks, in every game.
 *
 * Until somebody chooses, each part is as it always was: Moti speaks Tamil and the screens are in
 * English, because nobody has checked the kit's Tamil texts yet. A choice, on the Settings page or
 * with a game's own language button, then counts for both and for all games.
 */
import '../zodConfig';
import { computed } from 'vue';
import { z } from 'zod';
import { createStore, readStored, type Store } from '../store/local';
import type { Language } from '../voice/lines';
import { voiceSettings, VOICE_KEY } from '../voice/settings';

export const LANGUAGE_KEY = 'motionplay.language.v1';
const schema = z.object({ language: z.enum(['en', 'ta']).nullable().catch(null) });

/**
 * What somebody chose before there was one setting. Only a choice that differs from what its game
 * started with tells anything; two games that disagree tell nothing.
 */
export function chosenBefore(store?: Store | null): Language | null {
  const of = (key: string, field: string): unknown =>
    (readStored(key, store) as Record<string, unknown> | null)?.[field];
  if (of(VOICE_KEY, 'language') === 'en') return 'en';
  const english = of('brainjump.settings.v1', 'language') === 'en';
  const tamil = of('wallvolley.settings.v1', 'voice') === 'ta';
  return english === tamil ? null : english ? 'en' : 'ta';
}

const store = createStore(LANGUAGE_KEY, schema, { language: null });
if (store.state.language === null) {
  const before = chosenBefore();
  if (before) store.set({ language: before });
}
if (store.state.language) voiceSettings.language = store.state.language;

/** What was chosen, or null while nobody has. */
export const chosenLanguage = computed<Language | null>(() => store.state.language);
/** The language of everything a player reads. */
export const language = computed<Language>(() => store.state.language ?? 'en');

export function chooseLanguage(to: Language): void {
  if (store.state.language !== to) store.set({ language: to });
  if (voiceSettings.language !== to) voiceSettings.language = to;
}
