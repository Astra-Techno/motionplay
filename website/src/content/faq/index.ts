/**
 * The questions that people ask, each with one answer for the whole site. The page /faq/ shows all of them; another
 * page shows some with `<FaqList :list="asked(lang, 'iphone', 'space')">` and never copies one. The first sentence
 * answers, `more` explains, `link` leads on. What an answer says has to be true today: see the lines of `entries.ts`.
 */
import type { Lang, Local } from '../../i18n';
import { entries } from './entries';

export const topicIds = [
  'general',
  'games',
  'devices',
  'account',
  'privacy',
  'schools',
  'business',
  'licensing',
  'help',
] as const;
export type TopicId = (typeof topicIds)[number];

export interface Asked {
  readonly q: string;
  /** Short and direct. */
  readonly a: string;
  readonly more?: string;
  readonly link?: { readonly to: string; readonly text: string };
}
export interface FaqEntry {
  /** Stands in the address after the #: 4 to 16 letters and hyphens (router.ts), and it stays as it is. */
  readonly id: string;
  readonly topic: TopicId;
  readonly words: Local<Asked>;
}

export const faq: readonly FaqEntry[] = entries;
export type FaqId = (typeof entries)[number]['id'];

/** Some of the questions, in the order in which they are named. */
export const pick = (...ids: FaqId[]): FaqEntry[] => ids.map((id) => faq.find((e) => e.id === id)!);
/** The same in one language, ready for `FaqList`. */
export const asked = (lang: Lang, ...ids: FaqId[]): Asked[] =>
  pick(...ids).map((e) => e.words[lang]);
/** All that the answer says, as the structured data repeats it. */
export const answerOf = (e: Asked): string => (e.more ? `${e.a} ${e.more}` : e.a);

interface FaqPageText {
  readonly title: string;
  readonly lead: string;
  readonly topics: Readonly<Record<TopicId, string>>;
  readonly jump: string;
  readonly find: string;
  readonly hint: string;
  /** {n}: how many questions hold the words. */
  readonly found: readonly [none: string, one: string, many: string];
  readonly end: { readonly title: string; readonly lead: string };
}
export const faqPage: Local<FaqPageText> = {
  en: {
    title: 'Questions about {brand}',
    lead: 'The short answer comes first. What is not ready yet is called that.',
    topics: {
      general: 'The essentials',
      games: 'Games and players',
      devices: 'TV, phone and space',
      account: 'Account and scores',
      privacy: 'Camera and privacy',
      schools: 'Schools',
      business: 'Business and events',
      licensing: 'Commercial use',
      help: 'If something does not work',
    },
    jump: 'Topics',
    find: 'Find a question',
    hint: 'For example: iPhone, space, licence',
    found: ['No question holds these words.', '1 question', '{n} questions'],
    end: {
      title: 'Your question is not here?',
      lead: 'Write to us. You talk directly to the people who build the software.',
    },
  },
  ta: {
    title: '{brand} பற்றிய கேள்விகள்',
    lead: 'சுருக்கமான பதில் முதலில். இன்னும் தயாராகாதவற்றையும் அப்படியே சொல்கிறோம்.',
    topics: {
      general: 'அடிப்படைகள்',
      games: 'விளையாட்டுகளும் விளையாடுபவர்களும்',
      devices: 'டிவி, ஃபோன், இடம்',
      account: 'கணக்கும் புள்ளிகளும்',
      privacy: 'கேமராவும் தனியுரிமையும்',
      schools: 'பள்ளிகள்',
      business: 'தொழிலும் நிகழ்ச்சிகளும்',
      licensing: 'வணிகப் பயன்பாடு',
      help: 'ஏதாவது சரியாக இயங்கவில்லை என்றால்',
    },
    jump: 'தலைப்புகள்',
    find: 'கேள்வியைத் தேட',
    hint: 'எடுத்துக்காட்டாக: iPhone, இடம், உரிமம்',
    found: ['இந்தச் சொற்கள் எந்தக் கேள்வியிலும் இல்லை.', '1 கேள்வி', '{n} கேள்விகள்'],
    end: {
      title: 'உங்கள் கேள்வி இங்கே இல்லையா?',
      lead: 'எங்களுக்கு எழுதுங்கள். மென்பொருளை உருவாக்குபவர்களுடன் நேரடியாகப் பேசலாம்.',
    },
  },
};
