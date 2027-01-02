/**
 * What the game page tells about a round, for whoever listens. While accounts are off nobody does,
 * and every call here ends at once. Nothing in this file waits, stores or sends.
 */
import type { SessionPhase } from '@mp/motion-core';
import type { RoundLevel } from '../game/types';

export type Controls = 'camera' | 'phone' | 'keyboard';
/** The picture and the camera as the diagnostics have them already. */
export interface Smoothness {
  readonly fps: number;
  readonly processedHz: number;
  readonly inferenceMs: number;
  readonly tier: string;
}
export interface GameNotes {
  loaded(game: string, ms: number): void;
  camera(game: string, controls: Controls, ms: number, failed: string | null): void;
  /** `alone`: the round stopped because nobody was seen. */
  phase(
    game: string,
    now: SessionPhase,
    before: SessionPhase,
    score: number,
    alone: boolean,
    controls: Controls,
    smoothness: Smoothness | null,
    level: RoundLevel | null,
  ): void;
  left(game: string, score: number): void;
  /** The camera or the phone went away by itself. */
  cameraGone(game: string): void;
  /** The game did not open: its picture, or the game itself. */
  error(where: 'stage' | 'game' | 'page', code: string): void;
}

let listener: GameNotes | null = null;
/** Games whose code this page has run: they keep their records in memory from then on. */
const opened = new Set<string>();
let running = false;
let onScreen = false;

export function gameOpened(game: string): void {
  opened.add(game);
  onScreen = true;
}
/** Also between its rounds. */
export const gameOnScreen = (): boolean => onScreen;
export const openedGames = (): ReadonlySet<string> => opened;
/** From the 3-2-1 to the end, pauses included: nothing is sent or asked meanwhile. */
export const roundRuns = (): boolean => running;
export function listenToGames(to: GameNotes | null): void {
  listener = to;
}

export const gameNotes: GameNotes = {
  loaded: (...a) => listener?.loaded(...a),
  camera: (...a) => listener?.camera(...a),
  phase(...a) {
    running = a[1] !== 'ready' && a[1] !== 'finished';
    listener?.phase(...a);
  },
  left(...a) {
    running = onScreen = false;
    listener?.left(...a);
  },
  cameraGone: (...a) => listener?.cameraGone(...a),
  error: (...a) => listener?.error(...a),
};
