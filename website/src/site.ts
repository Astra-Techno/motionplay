/** What every page and part needs: the language, the shared words, and links that stay in it. */
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { counted } from './catalogue';
import { inLang, langOf, languages, type Lang, type Local } from './i18n';
import { named } from './settings';
import { ui } from './words/ui';

export { named };

export function useSite() {
  const route = useRoute();
  const lang = computed<Lang>(() => langOf(route.path));
  return {
    lang,
    ui: computed(() => ui[lang.value]),
    /** The page's own words in the language of the page: `const t = words(content)`. */
    words: <T>(all: Local<T>) => computed(() => all[lang.value]),
    /** The words with the names and numbers of today filled in: `{brand}`, `{company}`, `{games}`. */
    say: (text: string) => counted(named(text), lang.value),
    /** A link to another page, in the language of this one. */
    to: (path: string) => inLang(path, lang.value),
    /** This page in another language, with all that its address carries. */
    as: (other: Lang) => ({
      path: inLang(route.path, other),
      query: route.query,
      hash: route.hash,
    }),
  };
}

/** The part of a link that is never sent to a server. In the owner's private copy there is none. */
export const secret = ref('');

export function day(date: string | number, lang: Lang): string {
  const d = typeof date === 'number' ? new Date(date) : new Date(date + 'T12:00:00');
  return new Intl.DateTimeFormat(languages[lang].locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}
