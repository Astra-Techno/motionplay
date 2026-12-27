/**
 * What a game's voice says. Every line has a key, which is also the file name of its recording:
 * `apps/web/src/games/<game>/art/voice/<en|ta>/<key>.mp3`. Pure.
 */
export type Language = 'en' | 'ta';
export const localeOf: Readonly<Record<Language, string>> = { en: 'en-IN', ta: 'ta-IN' };

/** How a line should sound, for whoever records it. */
export type Mood = 'warm' | 'excited' | 'encouraging' | 'calm' | 'funny' | 'curious';

export interface VoiceLine {
  readonly en: string;
  readonly ta: string;
  /** What is said, where it differs from what is shown. */
  readonly enSaid?: string;
  readonly taSaid?: string;
  /** English words that stay English in Tamil too ("A for apple"): said in English in both. */
  readonly only?: 'en';
  readonly mood?: Mood;
}
export type VoiceLines<K extends string = string> = Readonly<Record<K, VoiceLine>>;

export const spokenIn = (line: VoiceLine | undefined, language: Language): Language =>
  line?.only ?? language;
export const shownText = (line: VoiceLine, language: Language, name = ''): string =>
  line[language].replace('{name}', name).trim();
export const saidText = (line: VoiceLine, language: Language, name = ''): string =>
  (line[`${language}Said`] ?? line[language]).replace('{name}', name).trim();

export type Clips<K extends string = string> = Readonly<
  Record<Language, Partial<Readonly<Record<K, string>>>>
>;

/** File paths to addresses, by language and line; anything that is not a line is ignored. */
export function readClips<K extends string>(
  found: Readonly<Record<string, string>>,
  lines: Readonly<Record<K, unknown>>,
): Clips<K> {
  const out: Record<Language, Partial<Record<K, string>>> = { en: {}, ta: {} };
  for (const [path, url] of Object.entries(found)) {
    const m = /\/(en|ta)\/(\w+)\.\w+$/.exec(path);
    if (m && Object.hasOwn(lines, m[2]!)) out[m[1] as Language][m[2] as K] = url;
  }
  return out;
}
