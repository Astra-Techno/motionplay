/**
 * What the screens and the canvas share: the open screen, the tools in the player's hands, and the
 * settings of this device. Nothing about a person is ever kept, only how the studio is set up.
 */
import { reactive, watch } from 'vue';
import {
  chooseLanguage,
  chosenLanguage,
  language,
  type BodySide,
  type PlayStyle,
  type SongProblem,
} from '@mp/game-kit';
import type { Activation } from './core/gestures';
import type { Range, ReachBox } from './core/hands';
import type { TemplateId } from './core/templates';
import type { BackgroundId, BrushId, PaintMode, PaletteId, SymmetryKind } from './core/types';

export type Screen =
  | 'welcome'
  | 'modes'
  | 'reach'
  | 'tutorial'
  | 'create'
  | 'finish'
  | 'gallery'
  | 'settings'
  | 'event';
/** Panels of the toolbar; `tools` is the bar alone. */
export type Panel =
  | 'tools'
  | 'brush'
  | 'colour'
  | 'width'
  | 'effects'
  | 'background'
  | 'symmetry'
  | 'clear'
  | 'save'
  | 'exit';

export interface Tools {
  mode: PaintMode;
  brush: BrushId;
  palette: PaletteId;
  /** The other hand's own colours; null follows the first. */
  secondPalette: PaletteId | null;
  width: number;
  /** Beauty mode. */
  effects: boolean;
  background: BackgroundId;
  symmetry: SymmetryKind;
  guides: boolean;
  /** A pattern to trace, in Magic Symmetry. */
  template: TemplateId | null;
  erase: boolean;
  /** One of the mode's own things (a tree, a planet); null paints with the brush. */
  element: string | null;
  /** The mode's place (forest, pond); null is its first. */
  place: string | null;
  canvas: 'flat' | 'immersive';
  depth: 'near' | 'middle' | 'far';
}
export const freshTools = (): Tools => ({
  mode: 'free',
  brush: 'neon',
  palette: 'auto',
  secondPalette: null,
  width: 1,
  effects: true,
  background: 'blue',
  symmetry: 'none',
  guides: false,
  template: null,
  erase: false,
  element: null,
  place: null,
  canvas: 'flat',
  depth: 'middle',
});
export const tools = reactive<Tools>(freshTools());

export type Language = 'en' | 'ta';
export type MotiMood = 'friendly' | 'funny' | 'calm' | 'silent';
export interface Settings {
  language: Language;
  activation: Activation;
  hand: BodySide;
  /** Both hands paint. */
  both: boolean;
  single: boolean;
  range: Range;
  /** Found by moving the hands around; null uses the range. */
  reach: ReachBox | null;
  seated: boolean;
  sensitivity: number;
  /** ms a hand must rest on a button. */
  dwell: number;
  /** Hands apart make the brush larger. */
  stretch: boolean;
  calmMotion: boolean;
  fewerEffects: boolean;
  contrast: boolean;
  music: number;
  sounds: number;
  moti: MotiMood;
  tutorialSeen: boolean;
  /** The reach was found or skipped once: the question does not come back by itself. */
  reachSeen: boolean;
  /** The player's figure of light behind the strokes. */
  outline: boolean;
  /** Modes whose gestures were told already. */
  hinted: PaintMode[];
}
export const defaultSettings: Settings = {
  language: 'en',
  activation: 'continuous',
  hand: 'right',
  both: true,
  single: false,
  range: 'normal',
  reach: null,
  seated: false,
  sensitivity: 1,
  dwell: 900,
  stretch: false,
  calmMotion: false,
  fewerEffects: false,
  contrast: false,
  music: 0.6,
  sounds: 0.8,
  moti: 'friendly',
  tutorialSeen: false,
  reachSeen: false,
  outline: false,
  hinted: [],
};

const allModes: readonly PaintMode[] = ['free', 'living', 'galaxy', 'symmetry', 'celebration'];
const KEY = 'paintworld.settings.v1';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
export const device = (): Store | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
};
const deviceIsCalm = (): boolean =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
const within = (v: unknown, lo: number, hi: number, other: number): number =>
  typeof v === 'number' && v >= lo && v <= hi ? v : other;
const oneOf = <T extends string>(v: unknown, list: readonly T[], other: T): T =>
  list.includes(v as T) ? (v as T) : other;

/** Whatever is stored, only something usable comes out. */
export function readSettings(store: Store | null = device()): Settings {
  let raw: Partial<Settings> = {};
  try {
    raw = (JSON.parse(store?.getItem(KEY) ?? 'null') as Partial<Settings> | null) ?? {};
  } catch {
    /* damaged: start fresh */
  }
  const d = defaultSettings;
  const flag = (k: keyof Settings): boolean =>
    typeof raw[k] === 'boolean' ? (raw[k] as boolean) : (d[k] as boolean);
  const r = raw.reach;
  const reach =
    r &&
    [r.halfWidth, r.top, r.bottom, r.lean].every((n) => Number.isFinite(n)) &&
    r.halfWidth > 0.3
      ? { halfWidth: r.halfWidth, top: r.top, bottom: r.bottom, lean: r.lean }
      : null;
  return {
    language: oneOf(raw.language, ['en', 'ta'], d.language),
    activation: oneOf(raw.activation, ['continuous', 'gesture', 'one-hand'], d.activation),
    hand: oneOf(raw.hand, ['left', 'right'], d.hand),
    both: flag('both'),
    single: flag('single'),
    range: oneOf(raw.range, ['small', 'normal', 'wide'], d.range),
    reach,
    seated: flag('seated'),
    sensitivity: within(raw.sensitivity, 0.6, 1.8, d.sensitivity),
    dwell: within(raw.dwell, 400, 2500, d.dwell),
    stretch: flag('stretch'),
    // Without a choice of their own, the one made for the whole device.
    calmMotion: typeof raw.calmMotion === 'boolean' ? raw.calmMotion : deviceIsCalm(),
    fewerEffects: flag('fewerEffects'),
    contrast: flag('contrast'),
    music: within(raw.music, 0, 1, d.music),
    sounds: within(raw.sounds, 0, 1, d.sounds),
    moti: oneOf(raw.moti, ['friendly', 'funny', 'calm', 'silent'], d.moti),
    tutorialSeen: flag('tutorialSeen'),
    reachSeen: flag('reachSeen'),
    outline: flag('outline'),
    hinted: allModes.filter((m) => Array.isArray(raw.hinted) && raw.hinted.includes(m)),
  };
}
export const settings = reactive<Settings>(readSettings());
// One language for the whole device. What was chosen here before there was one still counts.
if (chosenLanguage.value === null && settings.language === 'ta') chooseLanguage('ta');
settings.language = language.value;
watch(language, (now) => void (settings.language = now), { flush: 'sync' });
watch(
  () => settings.language,
  (now) => chooseLanguage(now),
  { flush: 'sync' },
);
/** What belongs to one body: how far their arms go, the hand they paint with, and their chair. */
export function forgetPainter(style?: Readonly<PlayStyle>): void {
  const { reach, range, hand, seated, reachSeen } = defaultSettings;
  Object.assign(settings, { reach, range, hand, seated, reachSeen });
  if (style) suitPainter(style);
}
/** Another player was chosen in the menu: the calm picture was the last one's wish, too. */
export function anotherPainter(style: Readonly<PlayStyle>): void {
  settings.calmMotion = deviceIsCalm();
  forgetPainter(style);
}
/** The player's wishes for all games, where this one has something for them. */
export function suitPainter(style: Readonly<PlayStyle>): void {
  if (style.seated) settings.seated = true;
  if (style.calmEffects) settings.calmMotion = true;
  if (style.hand !== 'auto') settings.hand = style.hand;
}
watch(
  settings,
  (s) => {
    try {
      device()?.setItem(KEY, JSON.stringify(s));
    } catch {
      /* Without storage the choice lasts for this visit. */
    }
  },
  { flush: 'post' },
);

/** What the screens show. */
export const view = reactive({
  screen: 'welcome' as Screen,
  /** The open toolbar panel; null while painting. */
  panel: null as Panel | null,
  canUndo: false,
  canRedo: false,
  empty: true,
  /** This device can show the deep canvas. */
  canDeep: false,
  /** Something was painted since the picture was last saved or kept. */
  unsaved: false,
  /** Gesture Paint and one-hand control: the brush is down. */
  penOn: true,
  penProgress: 0,
  /** 0..1 of the palms held together. */
  menuProgress: 0,
  /** No body, or the hands can't be seen well enough. */
  lost: false,
  /** Reach finder, 0..1; null while it doesn't run. */
  reach: null as number | null,
  /** A short line for the player, gone by itself. */
  note: '',
  /** Pictures of what each brush draws, made by the brushes themselves. */
  previews: {} as Partial<Record<BrushId, string>>,
  /** Tutorial step, counted from 0. */
  lesson: 0,
  lessonDone: 0,
  saving: false,
  saved: '',
  /** What Moti says right now. */
  moti: '',
  /** Somebody's own song from this device, in place of the studio's music. Never kept or sent. */
  song: {
    /** Its file name; '' plays the studio's music. */
    name: '',
    playing: false,
    loading: false,
    problem: '' as SongProblem | '',
  },
  /** The film of this painting. */
  film: {
    state: 'idle' as 'idle' | 'making' | 'ready' | 'unsupported' | 'failed',
    progress: 0,
    seconds: 0,
    url: '',
  },
  /** Sessions that run by themselves: an event, or the hall mode of the platform. */
  show: {
    on: false,
    held: false,
    state: 'attract' as 'attract' | 'paint' | 'away' | 'reveal',
    /** Whole seconds of the session, and the same as a share; null without an end. */
    left: null as number | null,
    share: 1,
    /** Seconds a left picture stays; null while somebody is there. */
    keep: null as number | null,
    notice: false,
    /** The line for beginners that is due. */
    lesson: null as number | null,
    over: false,
    /** The organiser's own small menu is open. */
    operator: false,
  },
  /** The gallery picture that paints itself again. */
  replaying: null as string | null,
});

/** Half of what is seen of the stage, in units. */
export const stageHalf = reactive({ x: 8, y: 4.5 });

/** A hand or a pointer on the screen, in CSS pixels. Read every frame, so it is not reactive. */
export interface Pointer {
  active: boolean;
  /** 0..1: fades when the camera is not sure. */
  sure: number;
  x: number;
  y: number;
  painting: boolean;
  /** On a button: the brush stays up meanwhile. Written by the screens. */
  over: boolean;
  colour: string;
}
const nowhere = (): Pointer => ({
  active: false,
  sure: 0,
  x: 0,
  y: 0,
  painting: false,
  over: false,
  colour: '#fff',
});
export const pointers: Record<BodySide, Pointer> = { left: nowhere(), right: nowhere() };

export interface PictureOptions {
  /** With the studio's name in the corner. */
  readonly signed?: boolean;
  /** Twice the size where the device can. */
  readonly large?: boolean;
}

/** What the buttons do; the game fills it in while it runs. */
export interface Acts {
  go(screen: Screen): void;
  /** Starts creating in this mode. */
  begin(mode: PaintMode): void;
  openMenu(): void;
  closeMenu(): void;
  undo(): void;
  redo(): void;
  clear(): void;
  finish(): void;
  again(): void;
  savePicture(format: 'png' | 'jpeg', options?: PictureOptions): void;
  /** Into the gallery of this device. */
  keep(): void;
  /** A film of how it was painted, squeezed into so many seconds; 'all' takes as long as it took. */
  makeFilm(seconds: 15 | 30 | 60 | 'all'): void;
  saveFilm(): void;
  /** A gallery picture, once more: to the device's downloads, or painting itself again. */
  download(id: string): void;
  replay(id: string): void;
  stopReplay(): void;
  findReach(): void;
  /** Plays a sound file (or the sound of a video) of this device; see `view.song`. */
  useOwnSong(file: File): void;
  stopOwnSong(): void;
  /** An event: the next visitor finds a clean canvas and nothing of the last one. */
  next(): void;
  startEvent(): void;
  endEvent(): void;
  /** A button was chosen: for the ear. */
  pick(): void;
}
const nothing = (): void => undefined;
export const idleActs: Acts = {
  go: nothing,
  begin: nothing,
  openMenu: nothing,
  closeMenu: nothing,
  undo: nothing,
  redo: nothing,
  clear: nothing,
  finish: nothing,
  again: nothing,
  savePicture: nothing,
  keep: nothing,
  makeFilm: nothing,
  saveFilm: nothing,
  download: nothing,
  replay: nothing,
  stopReplay: nothing,
  findReach: nothing,
  useOwnSong: nothing,
  stopOwnSong: nothing,
  next: nothing,
  startEvent: nothing,
  endEvent: nothing,
  pick: nothing,
};
export const act: Acts = { ...idleActs };
