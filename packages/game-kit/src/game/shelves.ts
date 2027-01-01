/** The menu's shelves: the games by category, in the order of the menu. */
import type { GameCategory, GameEntry } from './types';

export const CATEGORIES: readonly { readonly id: GameCategory; readonly label: string }[] = [
  { id: 'gaming', label: 'Gaming' },
  { id: 'learning', label: 'Learning' },
  { id: 'entertainment', label: 'Entertainment' },
  { id: 'relaxation', label: 'Relaxation & Recreation' },
];

export interface Shelf {
  readonly id: GameCategory;
  readonly label: string;
  readonly games: readonly GameEntry[];
}

export function shelvesOf(games: readonly GameEntry[]): readonly Shelf[] {
  return CATEGORIES.map((c) => ({
    ...c,
    games: games.filter((g) => (g.category ?? 'gaming') === c.id),
  })).filter((s) => s.games.length > 0);
}
