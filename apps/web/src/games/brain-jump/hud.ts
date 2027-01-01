/** What the screens show, and what was picked on the title, remembered on this device. */
import { reactive, watch } from 'vue';
import {
  changeStyle,
  chooseLanguage,
  playStyle,
  voiceSettings,
  type PlayLevel,
} from '@mp/game-kit';
import { holds, reaches, type Hold, type Lane, type Reach } from './choose';
import {
  ages,
  lengths,
  perRound,
  picks,
  topics,
  type Age,
  type Length,
  type Pick as Topics,
  type Question,
  type Topic,
} from './content';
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
  /** The child answers from a chair: picked here, or asked for in every game. */
  sit: false,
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
  /** Questions for this age, or for all. */
  age: Age | 'all';
  /** Topics that a mixed round leaves out. */
  without: Topic[];
  /** A jump on the spot answers too. */
  jump: boolean;
  /** The child sits: the left, the right or both hands answer, without a step. */
  sit: boolean;
  /** How far a step to a side board is, and how long the hand stays up. */
  reach: Reach;
  hold: Hold;
  /** Questions in a round. */
  length: Length;
}
const steps = Object.keys(reaches) as Reach[];
const waits = Object.keys(holds) as Hold[];
const levels = ['all', ...ages] as const;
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
    age: ages.find((a) => a === raw?.age) ?? 'all',
    without: topics.filter((t) => Array.isArray(raw?.without) && raw.without.includes(t)),
    jump: raw?.jump === true,
    sit: raw?.sit === true,
    reach: steps.find((r) => r === raw?.reach) ?? 'normal',
    hold: waits.find((h) => h === raw?.hold) ?? 'normal',
    length: lengths.find((l) => l === raw?.length) ?? perRound,
  };
}
export const settings = reactive<Settings>(loadSettings());
// Moti has one language on this device; the button on this title picks it for all games.
settings.language = voiceSettings.language;
watch(
  () => voiceSettings.language,
  (now) => (settings.language = now),
  { flush: 'sync' },
);
watch(() => settings.language, chooseLanguage, { flush: 'sync' });
/** In a hall a visitor chooses for themselves only: what the grown-up set up stays in the storage. */
let visitors = false;
/** The next one finds the game as the grown-up left it. The language has its own rule. */
export function forgetVisitor(): void {
  if (visitors) Object.assign(settings, loadSettings(), { language: settings.language });
}
export function letVisitorsChoose(on: boolean): void {
  if (!on) forgetVisitor();
  visitors = on;
}
watch(
  settings,
  (s) => {
    if (visitors) return;
    try {
      device()?.setItem(settingsKey, JSON.stringify(s));
    } catch {
      /* Without storage the choice lasts for this visit. */
    }
  },
  { flush: 'sync' },
);
/** Each button steps to the next choice. */
export function change(what: Exclude<keyof Settings, 'without'>): void {
  if (what === 'language') settings.language = settings.language === 'ta' ? 'en' : 'ta';
  else if (what === 'jump') settings.jump = !settings.jump;
  else if (what === 'sit') settings.sit = !settings.sit;
  else if (what === 'age') settings.age = after(levels, settings.age);
  else if (what === 'reach') settings.reach = after(steps, settings.reach);
  else if (what === 'length') settings.length = after(lengths, settings.length);
  else if (what === 'hold') settings.hold = after(waits, settings.hold);
  else settings.pick = after(picks, settings.pick);
}
const after = <T>(list: readonly T[], now: T): T => list[(list.indexOf(now) + 1) % list.length]!;
/** How hard, shared with the other games. Nobody chose: the questions follow the child. */
export const hardness = ['adaptive', 'easy', 'normal', 'advanced'] as const;
export const levelNow = (level: PlayLevel | null = playStyle.level): PlayLevel =>
  level ?? 'adaptive';
export const changeLevel = (): void => void changeStyle({ level: after(hardness, levelNow()) });
/** In or out of the mixed rounds; the last topic stays. */
export function toggleTopic(topic: Topic): void {
  if (settings.without.includes(topic))
    settings.without = settings.without.filter((t) => t !== topic);
  else if (settings.without.length < topics.length - 1)
    settings.without = [...settings.without, topic];
}
