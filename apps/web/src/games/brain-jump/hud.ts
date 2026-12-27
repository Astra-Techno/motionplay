/** What the screens show, and what was picked on the title, remembered on this device. */
import { reactive, watch } from 'vue';
import { picks, type Pick as Topics, type Question } from './content';
import type { Lane } from './choose';
import type { Step } from './lesson';
import type { Language } from './words';

export const hud = reactive({
  step: 'practice' as Step,
  question: null as Question | null,
  /** Place of the question, from 0, and how many there are. */
  at: 0,
  of: 5,
  /** For every question so far: right at once, right with help, or passed over. */
  marks: [] as ('first' | 'helped' | 'skipped')[],
  /** The line Moti shows, by key. */
  line: '',
  /** What stands on the slates, left to right. */
  boards: [] as string[],
  hinted: false,
  lane: 0 as Lane,
  /** 0 to 1 while the hand is held up. */
  hold: 0,
  /** Questions that needed help in the last round. */
  again: [] as Question[],
  firstTry: 0,
  /** The last player has gone: the results make room for the title. */
  rested: false,
  /** Moti can be heard in the picked language. */
  voice: true,
});

/** Buttons on the screen and the remote, for the game to act on. */
export const wishes = {
  answer: () => {},
  repeat: () => {},
  skip: () => {},
};

export interface Settings {
  language: Language;
  pick: Topics;
  /** A jump on the spot answers too. */
  jump: boolean;
}
export const settingsKey = 'brainjump.settings.v1';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
const device = (): Store | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
};
/** Only these choices are kept; nothing about a child ever is. */
export function loadSettings(storage: Store | null = device()): Settings {
  let raw: Partial<Settings> | null = null;
  try {
    raw = JSON.parse(storage?.getItem(settingsKey) ?? 'null') as Partial<Settings> | null;
  } catch {
    /* Something else is stored there. */
  }
  return {
    language: raw?.language === 'en' ? 'en' : 'ta',
    pick: picks.find((p) => p === raw?.pick) ?? 'mixed',
    jump: raw?.jump === true,
  };
}
export const settings = reactive<Settings>(loadSettings());
watch(
  settings,
  (s) => {
    try {
      device()?.setItem(settingsKey, JSON.stringify(s));
    } catch {
      /* Without storage the choice lasts for this visit. */
    }
  },
  { flush: 'sync' },
);
/** Each button steps to the next choice. */
export function change(what: keyof Settings): void {
  if (what === 'language') settings.language = settings.language === 'ta' ? 'en' : 'ta';
  else if (what === 'jump') settings.jump = !settings.jump;
  else settings.pick = picks[(picks.indexOf(settings.pick) + 1) % picks.length]!;
}
