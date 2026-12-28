/**
 * Languages of the site. To add one: a line here, and the same key in every `Local` of
 * `src/content` (the type check lists what is still missing). English has no prefix in addresses.
 */
export const languages = {
  en: { label: 'English', locale: 'en-IN', og: 'en_IN' },
  ta: { label: 'தமிழ்', locale: 'ta-IN', og: 'ta_IN' },
} as const;
export type Lang = keyof typeof languages;
export const langs = Object.keys(languages) as Lang[];
/** The same thing said in every language. */
export type Local<T> = Readonly<Record<Lang, T>>;

const other = langs.filter((l) => l !== 'en').join('|');
const start = new RegExp(`^/(${other})(?=/|$)`);
export const langOf = (path: string): Lang => (start.exec(path)?.[1] as Lang | undefined) ?? 'en';
/** The same page in this language. Every address ends with a slash, as folders on a server do. */
export function inLang(path: string, lang: Lang): string {
  const [, plain = '/', rest = ''] = /^([^?#]*)(.*)$/.exec(path.replace(start, '')) ?? [];
  const whole = (lang === 'en' ? '' : `/${lang}`) + (plain || '/');
  return (whole.endsWith('/') ? whole : whole + '/') + rest;
}
