/** What every page needs: the words in the chosen language, and links that stay in it. */
import { computed, inject, ref, type InjectionKey } from 'vue';
import { useRoute } from 'vue-router';
import { en, type Words } from './words/en';
import { ta } from './words/ta';

export type Lang = 'en' | 'ta';
export const words: Readonly<Record<Lang, Words>> = { en, ta };

export const langOf = (path: string): Lang => (/^\/ta(\/|$)/.test(path) ? 'ta' : 'en');
/** The same page in this language. Every address ends with a slash, as folders on a web server do. */
export function inLang(path: string, lang: Lang): string {
  const plain = path.replace(/^\/ta(?=\/|$)/, '') || '/';
  const whole = lang === 'ta' ? '/ta' + plain : plain;
  return whole.endsWith('/') ? whole : whole + '/';
}

export function useSite() {
  const route = useRoute();
  const lang = computed<Lang>(() => langOf(route.path));
  return {
    lang,
    t: computed(() => words[lang.value]),
    /** A link to another page, in the language of this one. */
    to: (path: string) => inLang(path, lang.value),
    other: computed(() => inLang(route.path, lang.value === 'en' ? 'ta' : 'en')),
  };
}

/** What a booking already knows; the rest is asked. */
export interface Booking {
  readonly what?: string;
  readonly people?: number;
  readonly plan?: string;
}
export const BOOK: InjectionKey<(known?: Booking) => void> = Symbol('book');
export const useBook = () => inject(BOOK, () => undefined);

/** The part of a link that is never sent to a server. In the owner's private copy there is none. */
export const secret = ref('');

export function day(date: string | number, lang: Lang): string {
  const d = typeof date === 'number' ? new Date(date) : new Date(date + 'T12:00:00');
  return new Intl.DateTimeFormat(lang === 'ta' ? 'ta-IN' : 'en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}
