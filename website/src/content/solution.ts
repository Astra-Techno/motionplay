/** What an industry page holds, in the order it is read. The texts are in solutions/<id>.ts. */
import type { ExperienceId } from '../experiences';
import type { Local } from '../i18n';
import type { SolutionId } from '../nav';

export interface SolutionText {
  readonly hero: { readonly title: string; readonly lead: string; readonly alt: string };
  /** What stands in the way today, in the visitor's words, and what we put there instead. */
  readonly problem: {
    readonly title: string;
    readonly text: string;
    readonly answer: string;
    readonly points: readonly { readonly name: string; readonly text: string }[];
  };
  readonly experiences: {
    readonly title: string;
    /** Why this one fits here, in the order of `solutions[id].experiences`. */
    readonly why: readonly string[];
  };
  /** The proposed installation: equipment, space and running it day by day in one list. */
  readonly setup: {
    readonly title: string;
    readonly text: string;
    readonly alt: string;
    readonly rows: readonly (readonly [string, string])[];
  };
  readonly model: {
    readonly title: string;
    /** That these are proposals, and what the price depends on. Said here only. */
    readonly lead: string;
    readonly rows: readonly (readonly [string, string])[];
  };
  /** Only what the page has not answered already. */
  readonly faq: { readonly title: string; readonly list: readonly { q: string; a: string }[] };
  readonly form: { readonly title: string; readonly lead: string };
}

export interface Solution {
  /** Who they are in the enquiry form. */
  readonly category: string;
  /** The first one stands large, unless it is a cartoon: then all three have the same size. */
  readonly experiences: readonly ExperienceId[];
  readonly config: 'station' | 'arena' | 'mega';
}
export const solutions: Readonly<Record<SolutionId, Solution>> = {
  schools: {
    category: 'school',
    experiences: ['brain-jump', 'wall-volley', 'dance-twin'],
    config: 'station',
  },
  'play-areas': {
    category: 'play_area',
    experiences: ['skybound', 'wall-volley', 'cricket'],
    config: 'station',
  },
  malls: { category: 'mall', experiences: ['cricket', 'dance-twin', 'skybound'], config: 'mega' },
  events: {
    category: 'event_planner',
    experiences: ['cricket', 'dance-studio', 'skybound'],
    config: 'arena',
  },
  corporate: {
    category: 'corporate',
    experiences: ['cricket', 'wall-volley', 'dance-twin'],
    config: 'arena',
  },
  home: {
    category: 'home',
    experiences: ['skybound', 'brain-jump', 'dance-twin'],
    config: 'station',
  },
};

/** One file for each page, loaded with it. */
export const solutionTexts: Readonly<Record<SolutionId, () => Promise<Local<SolutionText>>>> = {
  schools: () => import('./solutions/schools').then((m) => m.schools),
  'play-areas': () => import('./solutions/play-areas').then((m) => m.playAreas),
  malls: () => import('./solutions/malls').then((m) => m.malls),
  events: () => import('./solutions/events').then((m) => m.events),
  corporate: () => import('./solutions/corporate').then((m) => m.corporate),
  home: () => import('./solutions/home').then((m) => m.homeSolution),
};
