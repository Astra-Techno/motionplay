import type { Local } from '../../i18n';

export const legalIds = ['privacy', 'camera-privacy', 'terms', 'safety'] as const;
export type LegalId = (typeof legalIds)[number];

/** A sentence that holds only while visits are counted (`true`) or only while they are not. */
export interface Counted {
  readonly counted: boolean;
  readonly say: string;
}
/** One piece of a document, in the order it is read. */
export type Block =
  | string
  | { readonly head: string }
  | { readonly list: readonly string[] }
  | { readonly steps: readonly string[] }
  /** To be ticked on paper. */
  | { readonly check: readonly string[] }
  | { readonly rows: readonly (readonly [string, string])[] }
  /** A text that others may take over, with a button that copies it. */
  | { readonly ready: { readonly title: string; readonly text: readonly string[] } }
  /** `account`: only while the server has accounts on. */
  | { readonly go: string; readonly text: string; readonly account?: true }
  /** Who to write to: the address from the settings, or the form while there is none. */
  | { readonly reach: true }
  | Counted
  /** A button that asks again whether visits may be counted. */
  | { readonly choice: string }
  | {
      readonly drawing: 'picture' | 'floor';
      readonly alt: string;
      readonly legend: readonly string[];
    };

export interface LegalText {
  readonly title: string;
  readonly lead: string;
  readonly short: readonly (string | Counted)[];
  /** `id`: 4 to 16 small letters or hyphens, else the router does not scroll there. */
  readonly parts: readonly {
    readonly id: string;
    readonly title: string;
    readonly text: readonly Block[];
    /** Only while visits are counted (settings.analytics). */
    readonly counted?: true;
  }[];
}

/** Each document is loaded with its own page. */
export const legalTexts: Readonly<Record<LegalId, () => Promise<Local<LegalText>>>> = {
  privacy: () => import('./privacy').then((m) => m.privacy),
  'camera-privacy': () => import('./camera').then((m) => m.camera),
  terms: () => import('./terms').then((m) => m.terms),
  safety: () => import('./safety').then((m) => m.safety),
};

/** The date at the top. Change it with every change of a document. */
export const legalDate: Local<string> = { en: 'January 2027', ta: 'ஜனவரி 2027' };

export const legalWords: Local<{
  draft: string;
  date: string;
  short: string;
  contents: string;
  print: string;
  copy: string;
  copied: string;
  notCopied: string;
  write: string;
  others: string;
}> = {
  en: {
    draft: 'Draft. A lawyer still has to review this page.',
    date: 'As of',
    short: 'In short',
    contents: 'Contents',
    print: 'Print this page',
    copy: 'Copy the text',
    copied: 'Copied',
    notCopied: 'Please select the text and copy it by hand',
    write: 'Write to us with the contact form',
    others: 'Related documents',
  },
  ta: {
    draft: 'வரைவு: இந்தப் பக்கத்தை ஒரு வழக்கறிஞர் இன்னும் சரிபார்க்க வேண்டும்.',
    date: 'நிலவரம்:',
    short: 'சுருக்கமாக',
    contents: 'உள்ளடக்கம்',
    print: 'இந்தப் பக்கத்தை அச்சிட',
    copy: 'உரையை நகலெடுக்க',
    copied: 'நகலெடுக்கப்பட்டது',
    notCopied: 'உரையைத் தேர்ந்தெடுத்து நீங்களே நகலெடுக்கவும்',
    write: 'தொடர்புப் படிவம் மூலம் எங்களுக்கு எழுதுங்கள்',
    others: 'தொடர்புடைய ஆவணங்கள்',
  },
};
