/** The menu's shelves. A game may stand on several; an empty shelf is not shown. Pure. */
import type { GameCategory, GameEntry, ShelfId } from './types';

/** In the order of the menu. `recent` and `challenges` are filled by the menu, not by a game. */
export const SHELVES = [
  'quick',
  'recent',
  'challenges',
  'sports',
  'adventure',
  'learning',
  'dance',
  'creativity',
  'relaxation',
  'family',
] as const satisfies readonly (ShelfId | 'recent' | 'challenges')[];
export type AnyShelf = (typeof SHELVES)[number];

/** Where a game stands that only says its old category. */
const FROM_CATEGORY: Readonly<Record<GameCategory, ShelfId>> = {
  gaming: 'quick',
  learning: 'learning',
  entertainment: 'dance',
  relaxation: 'relaxation',
};
export const shelvesOfGame = (g: Pick<GameEntry, 'shelves' | 'category'>): readonly ShelfId[] =>
  g.shelves?.length ? g.shelves : [FROM_CATEGORY[g.category ?? 'gaming']];

export interface Shelf {
  readonly id: AnyShelf;
  /** Empty only for `challenges`, which shows something else. */
  readonly games: readonly GameEntry[];
}

export function shelvesOf(
  games: readonly GameEntry[],
  more: {
    /** Ids, newest first. */
    readonly recent?: readonly string[];
    readonly challenges?: boolean;
  } = {},
): readonly Shelf[] {
  const on = (id: AnyShelf): readonly GameEntry[] =>
    id === 'recent'
      ? (more.recent ?? []).flatMap((r) => games.find((g) => g.id === r) ?? [])
      : id === 'challenges'
        ? []
        : games.filter((g) => shelvesOfGame(g).includes(id));
  return SHELVES.map((id) => ({ id, games: on(id) })).filter(
    (s) => s.games.length > 0 || (s.id === 'challenges' && !!more.challenges && games.length > 0),
  );
}
