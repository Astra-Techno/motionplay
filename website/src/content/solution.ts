/**
 * The six industry pages. Each has a view of its own (parts/pages/<Name>Page.vue) with its texts in
 * solutions/<id>.ts, because each place asks something else: a school wants to see a lesson, a mall
 * a year, an event the hours of one day.
 */
import { markRaw, type Component } from 'vue';
import type { Local } from '../i18n';
import type { SolutionId } from '../nav';

/** What every industry page has, whatever else it tells. */
export interface PageFrame {
  readonly hero: {
    readonly title: string;
    readonly lead: string;
    readonly alt: string;
    readonly facts: readonly (readonly [string, string])[];
  };
  /** What can be ordered. */
  readonly offers: {
    readonly title: string;
    readonly rows: readonly (readonly [string, string])[];
  };
  /** Only what the page has not answered already. */
  readonly faq: { readonly title: string; readonly list: readonly { q: string; a: string }[] };
  readonly form: { readonly title: string; readonly lead: string };
}
/** Beneath the offers of every page. */
export const offerWords: Local<{ note: string; go: string }> = {
  en: {
    note: 'Proposed offers. Each one is quoted for the place and agreed in writing.',
    go: 'What is ready today',
  },
  ta: {
    note: 'இவை முன்மொழிவுகள். ஒவ்வொரு இடத்திற்கும் தனி விலைப்புள்ளி; எழுத்து வடிவில் ஒப்பந்தம்.',
    go: 'இன்று தயாராக உள்ளவை',
  },
};

const view = (load: () => Promise<{ default: Component }>) => () =>
  load().then((m) => markRaw(m.default));
/** Loaded with the page, before it is shown (router.ts), so it never stands there half empty. */
export const solutionTexts: Readonly<Record<SolutionId, () => Promise<Component>>> = {
  schools: view(() => import('../parts/pages/SchoolsPage.vue')),
  'play-areas': view(() => import('../parts/pages/PlayAreasPage.vue')),
  malls: view(() => import('../parts/pages/MallsPage.vue')),
  events: view(() => import('../parts/pages/EventsPage.vue')),
  corporate: view(() => import('../parts/pages/CorporatePage.vue')),
  home: view(() => import('../parts/pages/FamilyPage.vue')),
};
