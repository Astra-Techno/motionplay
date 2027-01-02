/**
 * The six industry pages. Each has a view of its own (parts/pages/<Name>Page.vue) with its texts in
 * solutions/<id>.ts, because each place asks something else: a school wants to see a lesson, a mall
 * a year, an event the hours of one day.
 */
import { markRaw, type Component } from 'vue';
import type { CatalogueId } from '../catalogue';
import type { Local } from '../i18n';
import type { SolutionId } from '../nav';
import type { Asked } from './faq';

/** A way to another page: address, its name, what the reader finds there. */
export type PageLink = readonly [to: string, name: string, line: string];
/** A guide under /guides/ that belongs to an industry. */
export interface GuideLink {
  readonly to: string;
  readonly title: string;
  readonly line?: string;
}

/** What every industry page has, whatever else it tells. */
export interface PageFrame {
  readonly hero: {
    readonly title: string;
    readonly lead: string;
    readonly alt: string;
    readonly facts: readonly (readonly [string, string])[];
  };
  /** What stands in the way at such a place, and what the games do about it. */
  readonly needs: { readonly title: string; readonly list: readonly (readonly [string, string])[] };
  /** Further games that fit, beside the ones shown with a film. */
  readonly also: readonly { readonly id: CatalogueId; readonly text: string }[];
  /** Installation and daily work in four steps, then what one should know before deciding. */
  readonly run: {
    readonly title: string;
    readonly steps: readonly (readonly [string, string])[];
    readonly limits: readonly string[];
  };
  readonly related: readonly PageLink[];
  /** Shown above the related pages as soon as there are some. */
  readonly guides?: readonly GuideLink[];
  /** What can be ordered. */
  readonly offers: {
    readonly title: string;
    readonly rows: readonly (readonly [string, string])[];
  };
  /** Only what the page has not answered already. */
  readonly faq: { readonly title: string; readonly list: readonly Asked[] };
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

/** Headings that are the same on every industry page. */
export const frameWords: Local<
  Record<'also' | 'limits' | 'related' | 'guides' | 'hardware', string>
> = {
  en: {
    also: 'Also in the app',
    limits: 'Good to know before you decide',
    related: 'Where to read on',
    guides: 'Guides for this',
    hardware: 'Screens, cameras and floor plans',
  },
  ta: {
    also: 'செயலியில் மேலும்',
    limits: 'முடிவு செய்யும் முன் அறிய வேண்டியவை',
    related: 'மேலும் படிக்க',
    guides: 'இதற்கான வழிகாட்டிகள்',
    hardware: 'திரைகள், கேமராக்கள், தள வரைபடங்கள்',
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
