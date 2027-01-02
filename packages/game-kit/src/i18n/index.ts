/** The kit's words for players, in the device's language (see `language.ts`). */
import { BRAND } from '../brand';
import { en, type TextKey } from './en';
import { language } from './language';
import { ta } from './ta';

export { chooseLanguage, chosenLanguage, language } from './language';
export type { TextKey } from './en';

const tables = { en, ta } as const;
type Params = Readonly<Record<string, string | number>>;

/** Reactive when read in a template or a computed: the words follow the language at once. */
export function t(key: TextKey, params: Params = {}): string {
  const all: Params = { brand: BRAND.name, ...params };
  return tables[language.value][key].replace(/\{(\w+)\}/g, (whole, name: string) =>
    String(all[name] ?? whole),
  );
}

const keyOf = new Map<string, TextKey>((Object.keys(en) as TextKey[]).map((key) => [en[key], key]));
/**
 * Words another part of the kit wrote in English (the camera's own advice and errors), in the
 * player's language. What is not in the table stays as it is.
 */
export function inLanguage(text: string): string {
  const key = keyOf.get(text);
  return key ? t(key) : text;
}

/** One line that carries both languages with it, in the player's language. */
export const inWords = (words: { readonly en: string; readonly ta: string }): string =>
  words[language.value];

/**
 * A game's words, written in English where they are used: `say('Play')` gives the Tamil of its table
 * on a Tamil screen. What the table does not have stays English. Reactive like `t`.
 */
export const withTamil =
  (tamil: Readonly<Record<string, string>>) =>
  (english: string, values: Params = {}): string =>
    (language.value === 'ta' ? (tamil[english] ?? english) : english).replace(
      /\{(\w+)\}/g,
      (whole, name: string) => String(values[name] ?? whole),
    );
