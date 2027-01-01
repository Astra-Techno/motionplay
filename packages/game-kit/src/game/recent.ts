/** The games played last on this device, newest first. Only their ids are kept. */
import '../zodConfig';
import { z } from 'zod';
import { defaultStore, readStored, repaired, writeStored, type Store } from '../store/storage';

export const RECENT_KEY = 'motionplay.recent.v1';
const KEEP = 5;

const ids = z.array(z.string());

export const recentGames = (store: Store | null = defaultStore()): readonly string[] =>
  repaired(ids, readStored(RECENT_KEY, store) ?? [], []).slice(0, KEEP);

export function notePlayed(id: string, store: Store | null = defaultStore()): void {
  const rest = recentGames(store).filter((other) => other !== id);
  writeStored(RECENT_KEY, [id, ...rest].slice(0, KEEP), store);
}
