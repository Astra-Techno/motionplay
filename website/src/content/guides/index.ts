/** What a guide is made of, and where each one is. Each is loaded with its own page. */
import type { Local } from '../../i18n';
import type { GuideId } from '../../guides';

/**
 * Words with ways on in them: `[words](/path/)` leads to a page of ours, `[1]` to the first source of the guide.
 * {brand}, {games} and the like are filled in as everywhere.
 */
export type Rich = string;
export type GuideBlock =
  | Rich
  | { readonly head: string }
  | { readonly list: readonly Rich[] }
  | { readonly steps: readonly Rich[] }
  | {
      readonly table: {
        /** Says what the table compares; stands above it. */
        readonly caption: string;
        readonly head: readonly string[];
        /** The first cell of a row is its name. */
        readonly rows: readonly (readonly Rich[])[];
      };
    }
  /** Something to keep in mind: a limit, a warning. */
  | { readonly note: Rich }
  | {
      readonly picture: {
        readonly name: string;
        readonly alt: string;
        readonly caption?: string;
        /** An invented scene and no real installation. */
        readonly concept?: true;
      };
    }
  /** The one next step, as a button. */
  | { readonly go: string; readonly text: string };

export interface GuideText {
  /** The heading of the page. */
  readonly title: string;
  /** The whole answer in 40 to 70 words, so that nobody has to read on who only wants to know that. */
  readonly answer: readonly Rich[];
  /** Words for the picture at the head. */
  readonly alt: string;
  /** The picture at the head is an invented scene. */
  readonly concept?: true;
  /** Under a headline of its own each; `id`: 4 to 16 small letters or hyphens, the address after the #. */
  readonly parts: readonly {
    readonly id: string;
    readonly title: string;
    readonly text: readonly GuideBlock[];
  }[];
  /** Questions that belong to this subject and are not on /faq/. */
  readonly questions?: readonly { readonly q: string; readonly a: Rich }[];
  /** Pages and guides to go on with. */
  readonly next: readonly (readonly [path: string, name: string, line: string])[];
  /** Everything that did not come from us: who says it, the page, the day it was read. */
  readonly sources?: readonly {
    readonly name: string;
    readonly url: string;
    readonly read: string;
  }[];
}

export const guideTexts: Readonly<Record<GuideId, () => Promise<Local<GuideText>>>> = {
  'what-is-motion-gaming': () => import('./what-is-motion-gaming').then((m) => m.guide),
  'how-to-play-motion-games-on-tv': () =>
    import('./how-to-play-motion-games-on-tv').then((m) => m.guide),
  'motion-gaming-hardware-requirements': () =>
    import('./motion-gaming-hardware-requirements').then((m) => m.guide),
  'android-tv-motion-gaming-setup': () =>
    import('./android-tv-motion-gaming-setup').then((m) => m.guide),
  'use-your-phone-as-a-gaming-camera': () =>
    import('./use-your-phone-as-a-gaming-camera').then((m) => m.guide),
  'camera-tracking-troubleshooting': () =>
    import('./camera-tracking-troubleshooting').then((m) => m.guide),
  'active-indoor-games-for-kids': () =>
    import('./active-indoor-games-for-kids').then((m) => m.guide),
  'movement-based-learning': () => import('./movement-based-learning').then((m) => m.guide),
  'motion-gaming-privacy-and-safety': () =>
    import('./motion-gaming-privacy-and-safety').then((m) => m.guide),
  'motion-gaming-for-events': () => import('./motion-gaming-for-events').then((m) => m.guide),
  'start-a-motion-gaming-business': () =>
    import('./start-a-motion-gaming-business').then((m) => m.guide),
  'kinect-and-nex-playground-alternatives': () =>
    import('./kinect-and-nex-playground-alternatives').then((m) => m.guide),
};
