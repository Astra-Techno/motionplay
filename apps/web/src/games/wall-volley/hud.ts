import { reactive } from 'vue';
import type { Pop, Shot } from './rally';
import type { TeamId } from './teams';
import type { CheckStep } from './bodyCheck';
import type { Lesson } from './practice';
import type { Move } from './coach';
import type { VoiceStatus } from './speaker';
import type { Way } from './play';

/** What the overlay shows. The game writes it every frame; Vue only redraws what changed. */
export const hud = reactive({
  score: 0,
  level: 1,
  rally: 0,
  best: 0,
  lives: 3,
  /** Seconds left in the round; null without an end. */
  left: 0 as number | null,
  /** How the round on the screen is played. */
  way: 'rally' as Way,
  /** A word about the arms, for a moment. */
  arms: null as 'useLeft' | 'useRight' | 'rest' | null,
  cueShot: null as Shot | null,
  cueMove: null as 'left' | 'right' | null,
  cueNow: false,
  /** A move the player has not done yet: its cue has a picture. */
  hint: null as Move | null,
  pops: [] as Pop[],
  /** The slow practice before the round; null in the real game. */
  lesson: null as Lesson | null,
  lessonNumber: 0,
  /** The body check before the practice; null when it is not running. */
  check: null as CheckStep | null,
  checkNumber: 0,
  /** How long the pose has been held, 0..1 in tenths. */
  checkHeld: 0,
  /** Seconds left of the dance after a round; null when nobody dances. */
  dance: null as number | null,
  /** How full the dance bar is, 0..1 in hundredths. */
  dancePower: 0,
  /** The bar was full in the last dance. */
  danceStar: false,
  /** Counts powerful hits: each one lights the screen's edge once. */
  impact: 0,
  /** Whose turn is being played ('' when nobody takes turns). */
  player: '',
  /** Which team plays this round, and its round; null without a team battle. */
  team: null as TeamId | null,
  teamRound: 1,
  /** What the chosen voice can do on this device. */
  voice: 'ok' as VoiceStatus,
  /** Speech recognition is there, so a name can be said. */
  canAsk: false,
  // Results.
  bestRally: 0,
  hits: 0,
  perfects: 0,
  smashes: 0,
  targets: 0,
  newBest: false,
});

/** What the screens' buttons ask of the game (set while it runs). */
export const actions = {
  /** The next round begins with the body check and the practice. */
  practise: (): void => {},
  /** Ends the body check or the practice, or the dance. */
  skipPractice: (): void => {},
  /** Ends a practice that has no end of its own. */
  stopFree: (): void => {},
  /** Asks the current player's name out loud. */
  askName: (): void => {},
  /** Says a line in the voice that was just chosen, so it can be heard. */
  tryVoice: (): void => {},
};

/** The best rally under one of the keys of `play.ts`. */
export function loadBest(key: string): number {
  try {
    return Math.max(0, Math.floor(Number(localStorage.getItem(key)) || 0));
  } catch {
    return 0;
  }
}
export function saveBest(key: string, rally: number): void {
  try {
    localStorage.setItem(key, String(rally));
  } catch {
    /* Without storage the best is kept for this visit only. */
  }
}
