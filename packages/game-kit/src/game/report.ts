/**
 * What a round came to, told by the game itself when it is over: one shape for all games, so that
 * progress, challenges and a studio's numbers need not know any game. Kept in memory only, and only
 * the last one. Pure.
 */
import type { PlayLevel } from '../player/style';

/** `left`: nobody came back to it, or it was broken off. `practice`: it never counts. */
export type RoundEnd = 'done' | 'failed' | 'left' | 'practice';

export interface RoundResult {
  /** The game's own name for what was played, like "party" or "chase"; '' if it has one way only. */
  readonly mode: string;
  /** How hard it really was. */
  readonly level: PlayLevel;
  readonly ended: RoundEnd;
  readonly score: number;
  /** The game's own figures. Numbers only: nothing about who played. */
  readonly stats: Readonly<Record<string, number>>;
  /** Played time. Leave it out and the kit's own count is used. */
  readonly seconds?: number;
}
export interface RoundReport extends RoundResult {
  /** The game's id. */
  readonly game: string;
  readonly seconds: number;
}

let last: RoundReport | null = null;
const listeners = new Set<(report: RoundReport) => void>();

export const lastRoundReport = (): RoundReport | null => last;

/** Hears of every round that ends. Returns a function that stops it. */
export function onRoundReport(cb: (report: RoundReport) => void): () => void {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}

/** Only for the kit: games call `game.report`. */
export function noteReport(report: RoundReport): void {
  last = report;
  for (const cb of [...listeners]) {
    try {
      cb(report);
    } catch (error) {
      console.error('[report]', error);
    }
  }
}
