/**
 * Motion Warriors overlay state: the one reactive object WarriorHUD.vue
 * renders from, plus the bilingual (English / Tamil) strings it shows.
 *
 * game.ts owns the flow: it writes here with setUi() and receives every
 * button press through ui.onAction. The HUD also applies absolute choices
 * (fighter, arena, difficulty, mode, settings values) to `ui` itself before
 * reporting them, so a control never fights the player's finger while the
 * coordinator catches up; the coordinator then writes the same absolute
 * value, which is a no-op. Nothing here toggles by itself.
 *
 * NOTE: the Tamil strings are plausible but have not had a native-speaker
 * check yet.
 */
import { reactive } from 'vue';
import type { ArenaId, Difficulty, FighterId, GestureKind, Language, MatchState } from './types';

export type Screen =
  | 'attract'
  | 'home'
  | 'select'
  | 'tutorial'
  | 'fight'
  | 'pause'
  | 'results'
  | 'settings'
  | 'training';

export type Mode = 'quick' | 'training' | 'career';

export type UiAction =
  | { type: 'start' }
  | { type: 'mode'; mode: Mode }
  | { type: 'fighter'; id: FighterId }
  | { type: 'arena'; id: ArenaId }
  | { type: 'difficulty'; difficulty: Difficulty }
  | { type: 'begin-fight' }
  | { type: 'tutorial' }
  | { type: 'tutorial-skip' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'rematch' }
  | { type: 'home' }
  | { type: 'settings' }
  /** Absolute value: booleans for toggles, 0..1 for volumes, 'en'|'ta' for language. */
  | { type: 'setting'; key: string; value: boolean | number | string }
  | { type: 'training-start' }
  | { type: 'reset-progress' };

export interface WarriorUiState {
  screen: Screen;
  language: Language;
  mode: Mode;
  playerFighter: FighterId;
  rivalFighter: FighterId;
  arena: ArenaId;
  difficulty: Difficulty;
  seated: boolean;
  reducedFlash: boolean;
  reducedMotion: boolean;
  /** 0..1 */
  musicVolume: number;
  /** 0..1 */
  sfxVolume: number;
  /** 0..1 */
  voiceVolume: number;
  match: MatchState | null;
  /** Big centre words, e.g. "ROUND 2". Already in the chosen language. */
  message: string;
  /** Spoken line shown as a subtitle. Already in the chosen language. */
  subtitle: string;
  tutorialStep: number;
  /** Current tutorial gesture; also the training target. */
  tutorialGesture: GestureKind | null;
  trainingScore: number;
  careerRank: string;
  careerXp: number;
  xpEarned: number;
  unlocked: string[];
  exhibition: boolean;
  trackingLost: boolean;
  countdown: number | null;
  combo: number;
  /** Urgent prompt, e.g. "BLOCK!" / "DUCK!". Already in the chosen language. */
  cue: string;
  onAction: ((action: UiAction) => void) | null;
}

const defaults = (): WarriorUiState => ({
  screen: 'attract',
  language: 'en',
  mode: 'quick',
  playerFighter: 'agni',
  rivalFighter: 'cyber',
  arena: 'temple',
  difficulty: 'beginner',
  seated: false,
  reducedFlash: false,
  reducedMotion: false,
  musicVolume: 0.7,
  sfxVolume: 0.9,
  voiceVolume: 1,
  match: null,
  message: '',
  subtitle: '',
  tutorialStep: 0,
  tutorialGesture: null,
  trainingScore: 0,
  careerRank: 'Rookie',
  careerXp: 0,
  xpEarned: 0,
  unlocked: [],
  exhibition: false,
  trackingLost: false,
  countdown: null,
  combo: 0,
  cue: '',
  onAction: null,
});

export const ui = reactive<WarriorUiState>(defaults());

/**
 * Write a patch, skipping fields that already hold the value. Cue, combo
 * and subtitle are single scalar fields on this one reactive object —
 * there are no per-popup objects to pool — so the allocation/reactivity
 * win is here: repeating the same cue or message never re-triggers the
 * HUD, and callers may write defensively every frame.
 */
export function setUi(patch: Partial<WarriorUiState>): void {
  for (const key of Object.keys(patch) as (keyof WarriorUiState)[]) {
    const value = patch[key];
    if (ui[key] !== value) (ui as Record<string, unknown>)[key] = value;
  }
}

/** Screens with TV-remote rows; during fight/training the arrows are the game's. */
const MENU_SCREENS: ReadonlySet<Screen> = new Set([
  'attract',
  'home',
  'select',
  'tutorial',
  'pause',
  'results',
  'settings',
]);

export const isMenuScreen = (screen: Screen): boolean => MENU_SCREENS.has(screen);

/**
 * Back to defaults. The action handler and exhibition flag survive: they are
 * wiring/environment, not per-match state, and wiping the handler would
 * silently deaden every button.
 */
export function resetUi(): void {
  const { onAction, exhibition } = ui;
  Object.assign(ui, defaults(), { onAction, exhibition });
}

/** The eight gestures in tutorial order. */
export const GESTURE_ORDER: readonly GestureKind[] = [
  'punch-left',
  'punch-right',
  'guard',
  'dodge-left',
  'dodge-right',
  'duck',
  'charge',
  'power',
];

/** Every string the HUD itself owns. Coordinator text (message, cue, subtitle) arrives ready-made. */
export const strings = {
  title: { en: 'MOTION WARRIORS', ta: 'மோஷன் வாரியர்ஸ்' },
  tagline: {
    en: 'No controller. Just you.',
    ta: 'கட்டுப்பாட்டுக் கருவி இல்லை. நீங்களே போதும்.',
  },
  stepIn: {
    en: 'Step in front of the camera and raise a hand',
    ta: 'கேமரா முன் நின்று ஒரு கையை உயர்த்துங்கள்',
  },
  start: { en: 'Start', ta: 'தொடங்கவும்' },
  quickFight: { en: 'Quick Fight', ta: 'விரைவு சண்டை' },
  training: { en: 'Training', ta: 'பயிற்சி' },
  career: { en: 'Career', ta: 'வீரர் பயணம்' },
  tutorial: { en: 'How to play', ta: 'எப்படி விளையாடுவது' },
  settings: { en: 'Settings', ta: 'அமைப்புகள்' },
  chooseFighter: { en: 'Choose your warrior', ta: 'உங்கள் வீரரைத் தேர்ந்தெடுங்கள்' },
  versus: { en: 'You face', ta: 'உங்கள் எதிரி' },
  arena: { en: 'Arena', ta: 'களம்' },
  difficulty: { en: 'Difficulty', ta: 'கடின நிலை' },
  beginFight: { en: 'Begin Fight', ta: 'சண்டையைத் தொடங்கு' },
  home: { en: 'Home', ta: 'முகப்பு' },
  done: { en: 'Done', ta: 'முடிந்தது' },
  power: { en: 'Power', ta: 'சக்தி' },
  speed: { en: 'Speed', ta: 'வேகம்' },
  health: { en: 'Health', ta: 'உயிர்' },
  defence: { en: 'Defence', ta: 'பாதுகாப்பு' },
  stamina: { en: 'Stamina', ta: 'தாங்கும் திறன்' },
  special: { en: 'Special', ta: 'சிறப்பு சக்தி' },
  guardMeter: { en: 'Guard', ta: 'தடுப்பு' },
  round: { en: 'Round', ta: 'சுற்று' },
  combo: { en: 'combo', ta: 'தொடர் தாக்குதல்' },
  pause: { en: 'Pause', ta: 'இடைநிறுத்தம்' },
  paused: { en: 'Paused', ta: 'இடைநிறுத்தப்பட்டது' },
  resume: { en: 'Resume', ta: 'தொடரவும்' },
  rematch: { en: 'Rematch', ta: 'மீண்டும் சண்டை' },
  fight: { en: 'FIGHT!', ta: 'சண்டை!' },
  trackingLost: {
    en: 'I cannot see you — stand in front of the camera',
    ta: 'உங்களைக் காண முடியவில்லை — கேமரா முன் நில்லுங்கள்',
  },
  youWin: { en: 'You win!', ta: 'நீங்கள் வென்றீர்கள்!' },
  rivalWins: { en: 'Your rival wins', ta: 'உங்கள் எதிரி வென்றார்' },
  draw: { en: 'A draw', ta: 'சமநிலை' },
  winner: { en: 'Winner', ta: 'வெற்றியாளர்' },
  accuracy: { en: 'Accuracy', ta: 'துல்லியம்' },
  blocksAndDodges: { en: 'Blocks & dodges', ta: 'தடுப்புகள் & விலகல்கள்' },
  bestCombo: { en: 'Best combo', ta: 'சிறந்த தொடர் தாக்குதல்' },
  hitsLanded: { en: 'Hits landed', ta: 'தாக்கிய அடிகள்' },
  xpEarned: { en: 'XP earned', ta: 'பெற்ற XP' },
  rank: { en: 'Rank', ta: 'நிலை' },
  unlocked: { en: 'Unlocked', ta: 'திறக்கப்பட்டது' },
  skip: { en: 'Skip', ta: 'தவிர்க்கவும்' },
  step: { en: 'Step', ta: 'படி' },
  tryIt: { en: 'Try it now', ta: 'இப்போது முயற்சி செய்யுங்கள்' },
  score: { en: 'Score', ta: 'மதிப்பெண்' },
  trainingTarget: { en: 'Do this move', ta: 'இந்த அசைவைச் செய்யுங்கள்' },
  trainingStart: { en: 'Start training', ta: 'பயிற்சியைத் தொடங்கு' },
  language: { en: 'Language', ta: 'மொழி' },
  seated: { en: 'Seated mode', ta: 'அமர்ந்து விளையாடும் முறை' },
  reducedFlash: { en: 'Reduced flashing', ta: 'ஒளி மின்னல் குறைவு' },
  reducedMotion: { en: 'Reduced motion', ta: 'அசைவு குறைவு' },
  music: { en: 'Music', ta: 'இசை' },
  soundEffects: { en: 'Sound effects', ta: 'ஒலி விளைவுகள்' },
  voice: { en: 'Voice', ta: 'குரல்' },
  resetProgress: { en: 'Reset progress', ta: 'முன்னேற்றத்தை மீட்டமை' },
  resetSure: { en: 'Tap again to reset everything', ta: 'அனைத்தையும் மீட்டமைக்க மீண்டும் தட்டவும்' },
  on: { en: 'On', ta: 'ஆன்' },
  off: { en: 'Off', ta: 'ஆஃப்' },
} as const;

export type StringKey = keyof typeof strings;

export const text = (key: StringKey, language: Language): string => strings[key][language];

export const modeNames: Readonly<Record<Mode, Record<Language, string>>> = {
  quick: strings.quickFight,
  training: strings.training,
  career: strings.career,
};

export const difficultyNames: Readonly<Record<Difficulty, Record<Language, string>>> = {
  kids: { en: 'Kids', ta: 'குழந்தைகள்' },
  beginner: { en: 'Beginner', ta: 'தொடக்க நிலை' },
  normal: { en: 'Normal', ta: 'சாதாரணம்' },
  hard: { en: 'Hard', ta: 'கடினம்' },
  master: { en: 'Master', ta: 'நிபுணர்' },
};

export const gestureNames: Readonly<Record<GestureKind, Record<Language, string>>> = {
  'punch-left': { en: 'Punch left', ta: 'இடது குத்து' },
  'punch-right': { en: 'Punch right', ta: 'வலது குத்து' },
  guard: { en: 'Guard — hands up', ta: 'தடுக்கவும் — கைகளை உயர்த்துங்கள்' },
  'dodge-left': { en: 'Dodge left', ta: 'இடது பக்கம் விலகவும்' },
  'dodge-right': { en: 'Dodge right', ta: 'வலது பக்கம் விலகவும்' },
  duck: { en: 'Duck down', ta: 'குனியவும்' },
  charge: { en: 'Charge your power', ta: 'சக்தியைச் சேமிக்கவும்' },
  power: { en: 'Power move', ta: 'சக்தி தாக்குதல்' },
};
