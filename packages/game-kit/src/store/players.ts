/**
 * What a device knows about the people who played on it: names, photos, measured limits, scores.
 * Only a game knows what it keeps, so each brings a small `players.ts` of its own. This is where
 * the organiser clears all of it at once, and where old things go by themselves.
 */
import { clearTally } from '../exhibition/tally';
import type { GameEntry } from '../game/types';
import { profiles } from '../profiles/store';
import { forgetGoals } from '../progress/store';
import { clearBoards } from '../venue/boards';
import { forgetMoments } from '../venue/moments';

/** A game's `players.ts`. */
export interface PlayerRecords {
  /** Forgets everybody: in the storage and in the game's own memory. */
  forget(): void;
  /** Throws away what is too old to keep, such as the photos of another evening. */
  tidy?(nowMs: number): void;
}
export interface PlayerRecordsInfo {
  /** The storage keys it uses, so that nothing is loaded when there is nothing to clear. */
  readonly keys: readonly string[];
  load(): Promise<PlayerRecords>;
}
type WithPlayers = Pick<GameEntry, 'id' | 'players'>;

const stored = (key: string): boolean => {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
};
const remove = (key: string): void => {
  try {
    localStorage.removeItem(key);
  } catch {
    /* blocked storage keeps nothing anyway */
  }
};

/** Everybody, in every game, on the boards, their goals, and the day's numbers. */
export async function forgetPlayers(games: readonly WithPlayers[]): Promise<void> {
  profiles.forget();
  clearTally();
  clearBoards();
  forgetMoments();
  forgetGoals();
  await Promise.all(
    games.map(async ({ id, players }) => {
      if (!players) return;
      try {
        (await players.load()).forget();
      } catch (error) {
        // Names must go even if the game's own code does not come.
        console.error(`[players] ${id}`, error);
        players.keys.forEach(remove);
      }
    }),
  );
}

/** At the start of the app and now and then while it stays open. */
export async function tidyPlayers(games: readonly WithPlayers[], nowMs: number): Promise<void> {
  for (const { id, players } of games) {
    if (!players?.keys.some(stored)) continue;
    try {
      (await players.load()).tidy?.(nowMs);
    } catch (error) {
      console.error(`[players] ${id}`, error);
    }
  }
}
