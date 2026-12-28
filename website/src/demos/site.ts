/** For the live demonstrations: their own words beside the site's (they are loaded only here). */
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useSite as useAll } from '../site';
import type { Lang } from '../i18n';
import { contactPath } from '../nav';
import { address } from '../settings';
import { en, type Words } from './words/en';
import { ta } from './words/ta';

export { day, named, secret } from '../site';
export const words: Readonly<Record<Lang, Words>> = { en, ta };

export function useSite() {
  const site = useAll();
  return { ...site, t: computed(() => words[site.lang.value]) };
}
/** What a demonstration already knows about the enquiry. */
export interface Known {
  readonly solution?: string;
  readonly message?: string;
}
/** Opens the enquiry form, with what is known already written into it (parts/EnquiryForm.vue). */
export function useBook() {
  const router = useRouter();
  const { to } = useAll();
  return (known: Known = {}) => {
    try {
      const draft = JSON.parse(sessionStorage.getItem('site.enquiry') ?? '{}') as object;
      sessionStorage.setItem('site.enquiry', JSON.stringify({ ...draft, ...known }));
    } catch {
      /* Without storage the form starts empty. */
    }
    void router.push(to(contactPath('demo', known.solution)));
  };
}
/** The site's address, or the one it is looked at now. */
export const here = (): string => address() || location.origin;
